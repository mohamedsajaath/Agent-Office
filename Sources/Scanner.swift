import Foundation
import Darwin

/// Builds a snapshot of running agents and dev servers. It only ever reads.
final class Scanner {
    private let fm = FileManager.default
    private let home: String
    private let reader = TranscriptReader()
    private let thermometer = Thermometer()
    private var transcriptPaths: [String: String] = [:]
    private var codexHeads: [String: (cwd: String, id: String, parent: String?, role: String?)] = [:]
    private let machine = MachineReader()
    private let codexLimits: CodexLimits
    /// For the app only, never sent to the page: process numbers and log files of the Claude agents in the last scan.
    private(set) var pids: [String: Int32] = [:]
    private(set) var logs: [String: String] = [:]
    private(set) var holders: [String: [Int32]] = [:]
    private var issues: [String] = []
    private var serverIssue = false
    private func report(_ s: String) { if !issues.contains(s) { issues.append(s) } }
    private var servers: [(cwd: String, server: Server)] = []
    private var serversCheckedAt = Date.distantPast

    private let serverCommands = ["node", "bun", "deno", "php", "python", "ruby", "go", "java", "nginx",
                                  "uvicorn", "gunicorn", "rails", "puma", "vite", "next-server", "caddy", "cargo", "dotnet"]

    private let limits: LimitReader
    private let counter: TokenCounter
    private let countQueue = DispatchQueue(label: "tokens", qos: .utility)
    private let lock = NSLock()
    private var totals: TokenCounter.Totals?
    private var counting = false
    private var countedAt = Date.distantPast
    private var quickAt = Date.distantPast

    init(home: String = NSHomeDirectory()) {
        self.home = home
        limits = LimitReader(home: home)
        codexLimits = CodexLimits(home: home)
        counter = TokenCounter(home: home)
    }

    /// The first count of the day can take a few seconds, so it never holds up the office.
    private func tokenTotals() -> TokenCounter.Totals? {
        lock.lock(); defer { lock.unlock() }
        // The logs of agents that are here are read every few seconds, every other log on the Mac once a minute.
        let full = -countedAt.timeIntervalSinceNow > 60
        if !counting && (full || -quickAt.timeIntervalSinceNow > 3) {
            counting = true; let here = full ? nil : Array(logs.values)
            countQueue.async {
                let t = self.counter.count(quick: here)
                self.lock.lock(); self.totals = t; self.counting = false; self.quickAt = Date(); if full { self.countedAt = Date() }; self.lock.unlock()
            }
        }
        return totals
    }

    /// For --dump: wait for the count.
    func finishCounting() { _ = tokenTotals(); countQueue.sync {} }

    func scan() -> Snapshot {
        issues = []; pids = [:]; logs = [:]; holders = [:]
        var agents: [Agent] = []
        var projects: [String: Project] = [:]
        func addProject(_ path: String) {
            if projects[path] == nil { projects[path] = Project(id: path, name: displayName(path), path: path) }
        }
        for a in claudeAgents() + codexAgents() { addProject(a.project); agents.append(a) }

        for (cwd, server) in currentServers() {
            // Put a server in the room of the project it belongs to.
            let owner = projects.keys
                .filter { $0 != home && $0 != "/" && (cwd == $0 || cwd.hasPrefix($0 + "/")) }
                .max { $0.count < $1.count } ?? projectRoot(cwd)
            addProject(owner)
            if !projects[owner]!.servers.contains(where: { $0.port == server.port }) {
                projects[owner]!.servers.append(server)
            }
        }
        let tokens = tokenTotals()
        if let tokens {
            for i in agents.indices where agents[i].tool == "Claude" {
                let a = agents[i]
                agents[i].today = (a.kind == "sub" ? tokens.agent[a.id] : tokens.session[a.id]) ?? 0
                if a.kind == "lead", let p = transcriptPaths[a.id] {
                    projects[a.project]!.today = tokens.folder[((p as NSString).deletingLastPathComponent as NSString).lastPathComponent] ?? 0
                }
            }
        }
        let plan = limits.read()
        if serverIssue { report("Can't check for local servers right now") }
        for k in projects.keys { projects[k]!.servers.sort { $0.port < $1.port } }
        return Snapshot(projects: projects.values.sorted { $0.name.lowercased() < $1.name.lowercased() },
                        agents: agents,
                        usage: Usage(limits: plan.limits, fetched: plan.fetched, today: tokens?.all, others: codexLimits.read().map { [$0] }),
                        heat: thermometer.read(), machine: machine.read(), issues: issues)
    }

    // MARK: Claude Code

    private func claudeAgents() -> [Agent] {
        let dir = home + "/.claude/sessions"
        var out: [Agent] = []
        var seen = Set<String>()
        var live = Set<String>()
        let files = try? fm.contentsOfDirectory(atPath: dir)
        if files == nil && fm.fileExists(atPath: home + "/.claude/projects") { report("Can't read Claude Code right now") }
        for f in files ?? [] where f.hasSuffix(".json") {
            let d = fm.contents(atPath: dir + "/" + f).flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] }
            guard let d, let pid = d["pid"] as? Int, let sid = d["sessionId"] as? String, let cwd = d["cwd"] as? String, d["status"] is String || d["status"] == nil else {
                // Files are rewritten often, so only a file that stays unreadable counts, and only while its Claude runs.
                let pid = d?["pid"] as? Int ?? Int(f.dropLast(5))
                if let pid, let p = Int32(exactly: pid), isClaude(pid: p), age(dir + "/" + f) > 5 { report("Can't read some Claude Code agents. An update may have changed its files") }
                continue
            }
            if cwd == ClaudeTool.desk { continue } // this app asking for the plan limits
            guard let p = Int32(exactly: pid), isClaude(pid: p) else { continue }
            holders[sid, default: []].append(p); if !seen.insert(sid).inserted { continue }
            pids[sid] = p; let paused = Pauser.isPaused(p)
            let started = d["startedAt"] as? Double ?? 0
            let raw = (d["status"] as? String ?? "idle").lowercased()
            let path = transcript(sid)
            var act = Activity()
            if let path { logs[sid] = path; live.insert(path); act = reader.activity(path: path) }
            if act.unreadable { report("Can't tell what some Claude Code agents are doing") }

            var status = raw == "idle" ? "idle" : raw.contains("wait") ? "waiting" : "working"
            if status == "working" && act.act == "ask" && act.toolPending { status = "waiting" }
            var text = act.text, kind = act.act
            if status == "idle" { text = "Taking a break"; kind = "rest" }
            if status == "working" && act.ended { text = "Thinking" }
            if status == "waiting" && kind != "ask" { text = "Waiting for you"; kind = "ask" }

            if paused { status = "idle"; text = "Paused by you"; kind = "rest" }
            out.append(Agent(id: sid, parent: nil, project: cwd,
                             name: d["name"] as? String ?? "Claude session",
                             kind: "lead", tool: "Claude", type: "", status: status, act: kind, text: text,
                             since: d["statusUpdatedAt"] as? Double ?? started,
                             app: appName(d["entrypoint"] as? String), context: act.context,
                             steps: act.steps, wrote: path.flatMap(written), event: act.event, paused: paused ? true : nil))
            if let path {
                var team = subagents(of: sid, project: cwd, transcript: path, startedMs: started, live: &live)
                if paused { for i in team.indices { team[i].status = "idle"; team[i].text = "Paused with its lead"; team[i].act = "rest"; team[i].paused = true } }
                out += team
            }
        }
        reader.forget(except: live.union(codexHeads.keys))
        return out
    }

    /// Helper logs written to lately. The folder can hold hundreds of finished ones, so it is only searched every 4 seconds.
    private var helperCache: [String: (at: Date, recent: [String])] = [:]
    private func helperLogs(_ dir: String) -> [URL] {
        if let c = helperCache[dir], -c.at.timeIntervalSinceNow < 3.5 { return c.recent.map { URL(fileURLWithPath: $0) } }
        var recent: [String] = []
        if let e = fm.enumerator(at: URL(fileURLWithPath: dir), includingPropertiesForKeys: [.contentModificationDateKey]) {
            for case let u as URL in e where u.pathExtension == "jsonl" && u.lastPathComponent.hasPrefix("agent-") {
                if let m = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate, -m.timeIntervalSinceNow < 900 { recent.append(u.path) }
            }
        }
        helperCache[dir] = (Date(), recent)
        return recent.map { URL(fileURLWithPath: $0) }
    }

    private func subagents(of sid: String, project: String, transcript: String, startedMs: Double,
                           live: inout Set<String>) -> [Agent] {
        let dir = String(transcript.dropLast(6)) + "/subagents"
        var out: [Agent] = []
        for u in helperLogs(dir) {
            guard let v = try? u.resourceValues(forKeys: [.contentModificationDateKey, .creationDateKey]),
                  let m = v.contentModificationDate else { continue }
            let age = -m.timeIntervalSinceNow
            if age > 900 || m.timeIntervalSince1970 * 1000 < startedMs { continue }
            let meta = fm.contents(atPath: u.deletingPathExtension().path + ".meta.json")
                .flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] } ?? [:]
            if meta["finished"] as? Bool == true || meta["stoppedByUser"] as? Bool == true { continue }
            live.insert(u.path); logs[u.deletingPathExtension().lastPathComponent] = u.path
            let a = reader.activity(path: u.path)
            // A quiet log still counts as busy while a long tool call is running.
            if a.ended || (age > 120 && !a.toolPending) { continue }
            let type = meta["agentType"] as? String ?? "agent"
            out.append(Agent(id: u.deletingPathExtension().lastPathComponent, parent: sid, project: project,
                             name: meta["description"] as? String ?? type,
                             kind: "sub", tool: "Claude", type: type, status: "working",
                             act: a.act, text: a.text,
                             since: (v.creationDate ?? m).timeIntervalSince1970 * 1000, app: "", context: a.context,
                             steps: a.steps, wrote: m.timeIntervalSince1970 * 1000, event: a.event))
        }
        return out.sorted { $0.since < $1.since }
    }

    private func transcript(_ sid: String) -> String? {
        if let p = transcriptPaths[sid] { return p }
        let root = home + "/.claude/projects"
        for d in (try? fm.contentsOfDirectory(atPath: root)) ?? [] {
            let p = "\(root)/\(d)/\(sid).jsonl"
            if fm.fileExists(atPath: p) { transcriptPaths[sid] = p; return p }
        }
        return nil
    }

    private func modified(_ path: String) -> Date? { (try? fm.attributesOfItem(atPath: path))?[.modificationDate] as? Date }
    private func age(_ path: String) -> Double { modified(path).map { -$0.timeIntervalSinceNow } ?? 0 }
    private func written(_ path: String) -> Double? { modified(path).map { $0.timeIntervalSince1970 * 1000 } }

    /// Guards against a leftover session file whose process number was reused.
    private func isClaude(pid: Int32) -> Bool {
        var buf = [CChar](repeating: 0, count: 4096)
        guard proc_pidpath(pid, &buf, UInt32(buf.count)) > 0 else { return false }
        let p = String(cString: buf).lowercased()
        return p.contains("claude") || p.hasSuffix("/node") || p.hasSuffix("/bun")
    }

    private func appName(_ e: String?) -> String {
        switch e {
        case "claude-desktop": return "Claude app"
        case "claude-vscode": return "VS Code"
        case "cli": return "Terminal"
        default: return e ?? ""
        }
    }

    // MARK: Codex

    private func codexAgents() -> [Agent] {
        let root = home + "/.codex/sessions"
        guard fm.fileExists(atPath: root) else { return [] }
        guard (try? fm.contentsOfDirectory(atPath: root)) != nil,
              let e = fm.enumerator(at: URL(fileURLWithPath: root), includingPropertiesForKeys: [.contentModificationDateKey]) else {
            report("Can't read Codex right now"); return []
        }
        var out: [Agent] = []
        var current = Set<String>()
        for case let u as URL in e where u.pathExtension == "jsonl" {
            guard let m = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate,
                  -m.timeIntervalSinceNow < 900 else { continue }
            guard let head = codexHead(u.path) else {
                if -m.timeIntervalSinceNow > 5 { report("Can't read Codex right now") }
                continue
            }
            current.insert(u.path)
            if head.role == "guardian" { continue } // Codex's own safety check, not somebody at work
            let a = reader.activity(path: u.path, codex: true)
            if a.unreadable { report("Can't tell what Codex is doing") }
            if head.parent != nil && a.ended { continue }
            out.append(Agent(id: head.id, parent: head.parent, project: head.cwd, name: head.parent == nil ? "Codex" : "Codex helper", kind: head.parent == nil ? "lead" : "sub",
                             tool: "Codex", type: head.role ?? "", status: a.ended ? "idle" : "working",
                             act: a.ended ? "rest" : a.act, text: a.ended ? "Taking a break" : a.text,
                             since: a.since ?? m.timeIntervalSince1970 * 1000, app: "Codex",
                             steps: a.steps, wrote: m.timeIntervalSince1970 * 1000, event: a.event))
        }
        // A helper whose main session is not here stands on its own, or it would be missing from the list.
        let leads = Set(out.filter { $0.kind == "lead" }.map(\.id))
        for i in out.indices where out[i].kind == "sub" && !leads.contains(out[i].parent ?? "") { out[i].kind = "lead"; out[i].parent = nil }
        codexHeads = codexHeads.filter { current.contains($0.key) }
        return out
    }

    private func codexHead(_ path: String) -> (cwd: String, id: String, parent: String?, role: String?)? {
        if let h = codexHeads[path] { return h }
        guard let h = FileHandle(forReadingAtPath: path) else { return nil }
        defer { try? h.close() }
        guard let data = try? h.read(upToCount: 1 << 20), let line = data.split(separator: 0x0A).first,
              let d = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any],
              let p = d["payload"] as? [String: Any], let cwd = p["cwd"] as? String else { return nil }
        // "source" is a word for a main session, and {"subagent": ...} for one started by another.
        let sub = (p["source"] as? [String: Any])?["subagent"]
        let role = (sub as? [String: Any])?["other"] as? String ?? sub as? String
        let r = (cwd, p["id"] as? String ?? path, sub == nil ? nil : p["parent_thread_id"] as? String ?? "", role)
        codexHeads[path] = r
        return r
    }

    // MARK: Dev servers

    private func currentServers() -> [(cwd: String, server: Server)] {
        if -serversCheckedAt.timeIntervalSinceNow < 10 { return servers }
        serversCheckedAt = Date()
        var found: [(pid: String, cmd: String, port: Int)] = []
        var pid = "", cmd = ""
        for l in lsof(["-nP", "-iTCP", "-sTCP:LISTEN", "-a", "-u", NSUserName(), "-Fpcn"]) {
            let v = String(l.dropFirst())
            switch l.first {
            case "p": pid = v
            case "c": cmd = v
            case "n":
                let c = cmd.lowercased()
                if serverCommands.contains(where: { c == $0 || c.hasPrefix($0 + "3") || c.hasPrefix($0 + "-") || c.hasPrefix($0 + ".") || c.hasPrefix($0 + "8") }),
                   let port = Int(v.split(separator: ":").last ?? "") { found.append((pid, cmd, port)) }
            default: break
            }
        }
        guard !found.isEmpty else { servers = []; return [] }
        var cwds: [String: String] = [:]
        pid = ""
        for l in lsof(["-a", "-d", "cwd", "-p", Set(found.map(\.pid)).joined(separator: ","), "-Fpn"]) {
            if l.first == "p" { pid = String(l.dropFirst()) }
            if l.first == "n" { cwds[pid] = String(l.dropFirst()) }
        }
        servers = found.compactMap { f in
            guard let c = cwds[f.pid], c.hasPrefix(home + "/"), !c.hasPrefix(home + "/Library/"),
                  !c.contains("/.") else { return nil }
            return (c, Server(port: f.port, cmd: f.cmd))
        }
        return servers
    }

    private func lsof(_ args: [String]) -> [String] {
        let p = Process(), pipe = Pipe()
        p.executableURL = URL(fileURLWithPath: "/usr/sbin/lsof")
        p.arguments = args
        p.standardOutput = pipe
        p.standardError = FileHandle.nullDevice
        guard (try? p.run()) != nil else { serverIssue = true; return [] }
        serverIssue = false
        let data = pipe.fileHandleForReading.readDataToEndOfFile()
        p.waitUntilExit()
        return String(decoding: data, as: UTF8.self).split(separator: "\n").map(String.init)
    }

    // MARK: Names

    private func projectRoot(_ path: String) -> String {
        var p = path
        while p != home && p != "/" && !p.isEmpty {
            if fm.fileExists(atPath: p + "/.git") { return p }
            p = (p as NSString).deletingLastPathComponent
        }
        return path
    }

    private func displayName(_ path: String) -> String {
        if path == home { return "Home folder" }
        if path.contains("/scratch-workspaces/") { return "No folder" }
        let n = (path as NSString).lastPathComponent
        return n.isEmpty ? path : n
    }
}
