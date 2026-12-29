import Foundation
import Darwin

/// Builds a snapshot of running agents and dev servers. It only ever reads.
final class Scanner {
    private let fm = FileManager.default
    private let home: String
    private let reader = TranscriptReader()
    private let thermometer = Thermometer()
    private var transcriptPaths: [String: String] = [:]
    private var codexHeads: [String: (cwd: String, id: String)] = [:]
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

    init(home: String = NSHomeDirectory()) {
        self.home = home
        limits = LimitReader(home: home)
        counter = TokenCounter(home: home)
    }

    /// The first count of the day can take a few seconds, so it never holds up the office.
    private func tokenTotals() -> TokenCounter.Totals? {
        lock.lock(); defer { lock.unlock() }
        if !counting && -countedAt.timeIntervalSinceNow > 10 {
            counting = true
            countQueue.async {
                let t = self.counter.count()
                self.lock.lock(); self.totals = t; self.counting = false; self.countedAt = Date(); self.lock.unlock()
            }
        }
        return totals
    }

    /// For --dump: wait for the count.
    func finishCounting() { _ = tokenTotals(); countQueue.sync {} }

    func scan() -> Snapshot {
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
        for k in projects.keys { projects[k]!.servers.sort { $0.port < $1.port } }
        return Snapshot(projects: projects.values.sorted { $0.name.lowercased() < $1.name.lowercased() },
                        agents: agents,
                        usage: Usage(limits: plan.limits, fetched: plan.fetched, today: tokens?.all),
                        heat: thermometer.read())
    }

    // MARK: Claude Code

    private func claudeAgents() -> [Agent] {
        let dir = home + "/.claude/sessions"
        var out: [Agent] = []
        var seen = Set<String>()
        var live = Set<String>()
        for f in (try? fm.contentsOfDirectory(atPath: dir)) ?? [] where f.hasSuffix(".json") {
            guard let data = fm.contents(atPath: dir + "/" + f),
                  let d = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any],
                  let pid = d["pid"] as? Int, let sid = d["sessionId"] as? String,
                  let cwd = d["cwd"] as? String,
                  isClaude(pid: Int32(pid)), seen.insert(sid).inserted else { continue }
            let started = d["startedAt"] as? Double ?? 0
            let raw = (d["status"] as? String ?? "idle").lowercased()
            let path = transcript(sid)
            var act = Activity()
            if let path { live.insert(path); act = reader.activity(path: path) }

            var status = raw == "idle" ? "idle" : raw.contains("wait") ? "waiting" : "working"
            if status == "working" && act.act == "ask" && act.toolPending { status = "waiting" }
            var text = act.text, kind = act.act
            if status == "idle" { text = "Taking a break"; kind = "rest" }
            if status == "working" && act.ended { text = "Thinking" }
            if status == "waiting" && kind != "ask" { text = "Waiting for you"; kind = "ask" }

            out.append(Agent(id: sid, parent: nil, project: cwd,
                             name: d["name"] as? String ?? "Claude session",
                             kind: "lead", tool: "Claude", type: "", status: status, act: kind, text: text,
                             since: d["statusUpdatedAt"] as? Double ?? started,
                             app: appName(d["entrypoint"] as? String), context: act.context))
            if let path {
                out += subagents(of: sid, project: cwd, transcript: path, startedMs: started, live: &live)
            }
        }
        reader.forget(except: live.union(codexHeads.keys))
        return out
    }

    private func subagents(of sid: String, project: String, transcript: String, startedMs: Double,
                           live: inout Set<String>) -> [Agent] {
        let dir = String(transcript.dropLast(6)) + "/subagents"
        guard let e = fm.enumerator(at: URL(fileURLWithPath: dir),
                                    includingPropertiesForKeys: [.contentModificationDateKey, .creationDateKey]) else { return [] }
        var out: [Agent] = []
        for case let u as URL in e where u.pathExtension == "jsonl" && u.lastPathComponent.hasPrefix("agent-") {
            guard let v = try? u.resourceValues(forKeys: [.contentModificationDateKey, .creationDateKey]),
                  let m = v.contentModificationDate else { continue }
            let age = -m.timeIntervalSinceNow
            if age > 900 || m.timeIntervalSince1970 * 1000 < startedMs { continue }
            let meta = fm.contents(atPath: u.deletingPathExtension().path + ".meta.json")
                .flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] } ?? [:]
            if meta["finished"] as? Bool == true || meta["stoppedByUser"] as? Bool == true { continue }
            live.insert(u.path)
            let a = reader.activity(path: u.path)
            // A quiet log still counts as busy while a long tool call is running.
            if a.ended || (age > 120 && !a.toolPending) { continue }
            let type = meta["agentType"] as? String ?? "agent"
            out.append(Agent(id: u.deletingPathExtension().lastPathComponent, parent: sid, project: project,
                             name: meta["description"] as? String ?? type,
                             kind: "sub", tool: "Claude", type: type, status: "working",
                             act: a.act, text: a.text,
                             since: (v.creationDate ?? m).timeIntervalSince1970 * 1000, app: "", context: a.context))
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
        guard let e = fm.enumerator(at: URL(fileURLWithPath: home + "/.codex/sessions"),
                                    includingPropertiesForKeys: [.contentModificationDateKey]) else { return [] }
        var out: [Agent] = []
        var current = Set<String>()
        for case let u as URL in e where u.pathExtension == "jsonl" {
            guard let m = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate,
                  -m.timeIntervalSinceNow < 900, let head = codexHead(u.path) else { continue }
            current.insert(u.path)
            let a = reader.activity(path: u.path, codex: true)
            out.append(Agent(id: head.id, parent: nil, project: head.cwd, name: "Codex", kind: "lead",
                             tool: "Codex", type: "", status: a.ended ? "idle" : "working",
                             act: a.ended ? "rest" : a.act, text: a.ended ? "Taking a break" : a.text,
                             since: m.timeIntervalSince1970 * 1000, app: "Codex"))
        }
        codexHeads = codexHeads.filter { current.contains($0.key) }
        return out
    }

    private func codexHead(_ path: String) -> (cwd: String, id: String)? {
        if let h = codexHeads[path] { return h }
        guard let h = FileHandle(forReadingAtPath: path) else { return nil }
        defer { try? h.close() }
        guard let data = try? h.read(upToCount: 1 << 20), let line = data.split(separator: 0x0A).first,
              let d = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any],
              let p = d["payload"] as? [String: Any], let cwd = p["cwd"] as? String else { return nil }
        let r = (cwd, p["id"] as? String ?? path)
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
        guard (try? p.run()) != nil else { return [] }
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
