import Foundation

struct ChatLine: Codable { var who: String; var text: String; var at: Double?; var steps: [String]? } // who: you | claude | step
struct ChatThread: Codable { var id: String; var name: String; var folder: String; var at: Double }

/// Shows Claude sessions and talks to them. Every conversation is one real session, so it can be carried on here, in the terminal or in the Claude app.
/// Two programs must never write to one session at once. A session that is open elsewhere is closed there first, when it is idle and you said so.
/// The Claude started here stays open between prompts and ends after a few quiet minutes. Its session is on disk and is simply opened again.
final class ChatDesk {
    struct State: Codable { var id: String; var name: String; var lines: [ChatLine]; var busy: Bool; var error: String?; var live: String?; var partial: String?; var open: Bool; var openBusy: Bool; var queued: String?; var known: Bool }
    private final class Run { let p: Process, input: FileHandle, edits: Bool, folder: String; var busy = true, asked = "", stopped = false, rest = Data(), problem = Data(), quiet: DispatchWorkItem?
        init(_ p: Process, _ i: FileHandle, _ e: Bool, _ f: String) { self.p = p; input = i; edits = e; folder = f } }
    private struct Ask { var folder, name, text: String; var edits, hr, copy: Bool }
    private let store: UserDefaults, home = NSHomeDirectory()
    private var runs: [String: Run] = [:], errors: [String: String] = [:], live: [String: String] = [:], partial: [String: String] = [:], queued: [String: Ask] = [:], closing = Set<String>(), paths: [String: String] = [:]
    private var cache: (path: String, size: UInt64, lines: [ChatLine])?, toldLater = false
    var changed: ((String) -> Void)?, moved: ((String, String) -> Void)?
    /// Every Claude process that has a session open, and the sessions that are working. Set with every scan.
    var holders: [String: [Int32]] = [:], working = Set<String>()
    private(set) var threads: [ChatThread] { get { store.data(forKey: "threads").flatMap { try? JSONDecoder().decode([ChatThread].self, from: $0) } ?? [] } set { store.set(try? JSONEncoder().encode(Array(newValue.sorted { $0.at > $1.at }.prefix(30))), forKey: "threads") } }
    init(store: UserDefaults = .standard) {
        self.store = store
        if let old = store.dictionary(forKey: "copies") as? [String: String] { // up to 2.2 every prompt went to a copy; those become ordinary chats
            for (from, s) in old { if let l = log(of: s), let f = Self.folder(inLog: l) { note(s, name: "Copy from " + (from.hasPrefix("new:") ? (from as NSString).lastPathComponent : (f as NSString).lastPathComponent), folder: f, at: 0) } }
            store.removeObject(forKey: "copies")
        }
    }

    private func log(of session: String) -> String? {
        if let p = paths[session], FileManager.default.fileExists(atPath: p) { return p }
        let root = home + "/.claude/projects"
        let p = ((try? FileManager.default.contentsOfDirectory(atPath: root)) ?? []).lazy.map { "\(root)/\($0)/\(session).jsonl" }.first { FileManager.default.fileExists(atPath: $0) }
        paths[session] = p; return p
    }
    private static func folder(inLog path: String) -> String? {
        guard let h = FileHandle(forReadingAtPath: path) else { return nil }; defer { try? h.close() }
        for l in ((try? h.read(upToCount: 200_000)) ?? Data()).split(separator: 0x0A) { if let c = ((try? JSONSerialization.jsonObject(with: Data(l))) as? [String: Any])?["cwd"] as? String { return c } }; return nil
    }
    private func note(_ id: String, name: String, folder: String, at: Double = Date().timeIntervalSince1970 * 1000) { var t = threads.filter { $0.id != id }; t.append(ChatThread(id: id, name: name, folder: folder, at: at)); threads = t }
    func thread(_ id: String) -> ChatThread? { threads.first { $0.id == id } }
    func has(_ id: String) -> Bool { id.hasPrefix("new:") || log(of: id) != nil }

    /// Other programs that have this session open.
    private func others(_ id: String) -> [Int32] { (holders[id] ?? []).filter { $0 != runs[id]?.p.processIdentifier && kill($0, 0) == 0 } }
    func state(_ id: String) -> State {
        let r = runs[id], open = !others(id).isEmpty; var lines = id.hasPrefix("new:") ? [] : log(of: id).map(read) ?? [], p = partial[id]
        if let q = r?.busy == true ? r?.asked : nil, lines.last(where: { $0.who == "you" })?.text != q { lines.append(ChatLine(who: "you", text: q)) }
        if let t = p?.trimmingCharacters(in: .whitespacesAndNewlines), t.isEmpty || lines.last(where: { $0.who == "claude" })?.text.hasPrefix(t) == true { p = nil }
        return State(id: id, name: thread(id)?.name ?? "", lines: lines, busy: r?.busy == true || closing.contains(id), error: errors[id], live: closing.contains(id) ? "Closing it in the other app" : live[id], partial: p, open: open, openBusy: open && working.contains(id), queued: queued[id]?.text, known: thread(id) != nil)
    }
    func stop(_ id: String) { if queued.removeValue(forKey: id) != nil { changed?(id); return }; runs[id]?.stopped = true; runs[id]?.p.interrupt() }
    func stopAll() { for r in runs.values { r.busy ? r.p.interrupt() : try? r.input.close() } }

    /// id is a session, or "new:<folder>" to start one there. edits: Claude may change files. Anything else that needs permission is refused.
    /// way: "same" carries the session on, "take" also closes it where it is open, "copy" starts a new session that knows this one.
    func send(_ id: String, folder: String, name: String, text: String, edits: Bool, hr: Bool = false, way: String = "same") {
        guard runs[id]?.busy != true, queued[id] == nil, !closing.contains(id) else { return }
        let a = Ask(folder: folder, name: name, text: text, edits: edits, hr: hr, copy: way == "copy" && !id.hasPrefix("new:")); errors[id] = nil
        if a.copy || others(id).isEmpty { return begin(id, a) }
        guard way == "take" else { errors[id] = "This session is open in another app."; changed?(id); return }
        queued[id] = a; deliver()
    }
    /// Sends what waits for a session to be idle. Runs with every scan.
    func deliver() {
        for (id, a) in queued {
            let o = others(id); if o.isEmpty { queued[id] = nil; begin(id, a); continue }
            guard !working.contains(id) else { changed?(id); continue }
            let mine = o.filter { Self.idle($0, id) }; if mine.count < o.count { changed?(id); continue } // it started again a moment ago
            queued[id] = nil; closing.insert(id); if let r = runs[id] { runs[id] = nil; try? r.input.close() }
            for p in mine { kill(p, SIGCONT); kill(p, SIGTERM) }
            wait(id, a, mine, 40); changed?(id)
        }
    }
    private func wait(_ id: String, _ a: Ask, _ p: [Int32], _ left: Int) {
        if !p.contains(where: { kill($0, 0) == 0 }) { closing.remove(id); begin(id, a); return }
        if left == 0 { closing.remove(id); errors[id] = "The other app did not let go of this session. Close it there, then send again."; changed?(id); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.2) { self.wait(id, a, p, left - 1) }
    }
    /// Claude Code's own note about this process, read right before it is closed.
    static func idle(_ pid: Int32, _ session: String) -> Bool {
        guard let b = Pauser.info(pid), b.pbi_uid == getuid(), let d = FileManager.default.contents(atPath: NSHomeDirectory() + "/.claude/sessions/\(pid).json").flatMap({ (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] }) else { return false }
        return d["sessionId"] as? String == session && (d["status"] as? String ?? "idle") == "idle"
    }

    private func begin(_ id: String, _ a: Ask) {
        if !a.copy, let r = runs[id] {
            if r.p.isRunning, r.edits == a.edits, r.folder == a.folder { return write(r, id, a) }
            runs[id] = nil; try? r.input.close(); closing.insert(id); return wait(id, a, [r.p.processIdentifier], 40)
        }
        var args = ["-p", "--input-format", "stream-json", "--output-format", "stream-json", "--include-partial-messages", "--verbose", "--permission-prompts", "none", "--permission-mode", a.edits ? "acceptEdits" : "manual"]
        if a.hr { args += ["--append-system-prompt", HRDesk.prompt] }
        if !id.hasPrefix("new:") { args += ["--resume", id] + (a.copy ? ["--fork-session"] : []) }
        guard let p = ClaudeTool.process(args, in: a.folder) else { errors[id] = "The claude command was not found on this Mac. Install Claude Code for the terminal first."; changed?(id); return }
        let input = Pipe(), out = Pipe(), err = Pipe(); p.standardInput = input; p.standardOutput = out; p.standardError = err
        let r = Run(p, input.fileHandleForWriting, a.edits, a.folder)
        err.fileHandleForReading.readabilityHandler = { h in let d = h.availableData; if d.isEmpty { h.readabilityHandler = nil } else { DispatchQueue.main.async { r.problem.append(d) } } }
        out.fileHandleForReading.readabilityHandler = { h in
            let d = h.availableData; if d.isEmpty { h.readabilityHandler = nil; return }
            DispatchQueue.main.async {
                r.rest.append(d)
                while let n = r.rest.firstIndex(of: 0x0A) { let l = Data(r.rest[r.rest.startIndex..<n]); r.rest = Data(r.rest[(n + 1)...]); self.event(r, a, l) }
            }
        }
        p.terminationHandler = { p in DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
            guard let id = self.key(r) else { return }; self.runs[id] = nil; self.live[id] = nil; self.partial[id] = nil; r.quiet?.cancel()
            if r.busy, !r.stopped, self.errors[id] == nil { let t = String(decoding: r.problem, as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines); self.errors[id] = t.isEmpty ? "Claude stopped early (code \(p.terminationStatus))." : String(t.suffix(300)) }
            self.changed?(id)
        } }
        signal(SIGPIPE, SIG_IGN) // Claude may stop before it has read the prompt
        do { try p.run() } catch { errors[id] = "Claude could not start: \(error.localizedDescription)"; changed?(id); return }
        runs[id] = r; write(r, id, a)
    }
    private func key(_ r: Run) -> String? { runs.first { $0.value === r }?.key }
    private func write(_ r: Run, _ id: String, _ a: Ask) {
        r.busy = true; r.stopped = false; r.asked = a.text; r.quiet?.cancel(); live[id] = "Thinking"; partial[id] = nil; kill(r.p.processIdentifier, SIGCONT)
        if !id.hasPrefix("new:"), !a.copy { note(id, name: a.name, folder: a.folder) }
        let d = (try? JSONSerialization.data(withJSONObject: ["type": "user", "message": ["role": "user", "content": [["type": "text", "text": a.text]]]])) ?? Data()
        DispatchQueue.global().async { try? r.input.write(contentsOf: d + Data("\n".utf8)) }
        changed?(id)
    }
    private func event(_ r: Run, _ a: Ask, _ line: Data) {
        guard var id = key(r), let d = (try? JSONSerialization.jsonObject(with: line)) as? [String: Any], let type = d["type"] as? String else { return }
        if d["parent_tool_use_id"] is String { return } // a helper talking to Claude, not to you
        switch type {
        case "system":
            guard d["subtype"] as? String == "init", let s = d["session_id"] as? String, s != id else { return }
            // A new session, or a copy, now has a name of its own. The chat moves there.
            let old = id; id = s; runs[old] = nil; runs[s] = r; live[s] = live.removeValue(forKey: old); partial[s] = partial.removeValue(forKey: old)
            let first = a.text.split(separator: "\n").first.map(String.init) ?? a.text; note(s, name: a.copy ? "Copy of " + a.name : first.count > 60 ? first.prefix(58) + "…" : first, folder: a.folder); moved?(old, s)
        case "stream_event":
            guard let e = d["event"] as? [String: Any] else { return }
            if e["type"] as? String == "message_start" { partial[id] = nil }
            if let t = (e["delta"] as? [String: Any])?["text"] as? String { partial[id, default: ""] += t; live[id] = "Writing" }
            return soon(id)
        case "assistant":
            if let b = ((d["message"] as? [String: Any])?["content"] as? [[String: Any]])?.last { live[id] = b["type"] as? String == "tool_use" ? TranscriptReader.describe(b["name"] as? String ?? "Tool", b["input"] as? [String: Any] ?? [:]).text : live[id] }
        case "result":
            r.busy = false; live[id] = nil
            if r.stopped { errors[id] = nil } else if d["is_error"] as? Bool == true { errors[id] = (d["result"] as? String) ?? "Claude reported a problem." }
            else if let n = (d["permission_denials"] as? [Any])?.count, n > 0 { errors[id] = "\(n) step\(n == 1 ? " needed" : "s needed") permission and \(n == 1 ? "was" : "were") skipped. Turn on “May change files”, or do it in the Claude app." }
            let q = DispatchWorkItem { [weak self] in guard let self, let id = self.key(r), !r.busy else { return }; self.runs[id] = nil; try? r.input.close(); self.changed?(id) }
            r.quiet = q; DispatchQueue.main.asyncAfter(deadline: .now() + 240, execute: q)
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { self.partial[id] = nil; self.changed?(id) } // the log is written by now
        default: return
        }
        changed?(id)
    }
    /// Text arrives in tiny pieces; ten times a second is enough for the screen.
    private func soon(_ id: String) {
        if toldLater { return }; toldLater = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.1) { self.toldLater = false; self.changed?(id) }
    }

    /// The end of the conversation, without tool output and the notes that programs add.
    func read(_ path: String) -> [ChatLine] {
        guard let h = FileHandle(forReadingAtPath: path) else { return [] }; defer { try? h.close() }
        let size = (try? h.seekToEnd()) ?? 0; if let c = cache, c.path == path, c.size == size { return c.lines }
        var window: UInt64 = 512 * 1024, out: [ChatLine] = []
        while true {
            let start = size > window ? size - window : 0; try? h.seek(toOffset: start)
            var l = ((try? h.readToEnd()) ?? Data()).split(separator: 0x0A); if start > 0, !l.isEmpty { l.removeFirst() }
            out = Self.parse(l); if start == 0 || out.filter({ $0.who != "step" }).count >= 12 || window >= 8 << 20 { break }; window *= 4
        }
        out = Array(out.suffix(80)); cache = (path, size, out); return out
    }
    static func parse(_ lines: [Data.SubSequence]) -> [ChatLine] {
        var out: [ChatLine] = []; let f = ISO8601DateFormatter(); f.formatOptions.insert(.withFractionalSeconds)
        func add(_ who: String, _ t: String, _ at: Double?) {
            let t = t.trimmingCharacters(in: .whitespacesAndNewlines); if t.isEmpty { return }
            if who == "step", out.last?.who == "step" { out[out.count - 1].text = t; out[out.count - 1].steps?.append(String(t.prefix(200))) } else { out.append(ChatLine(who: who, text: String(t.prefix(20000)), at: at, steps: who == "step" ? [String(t.prefix(200))] : nil)) }
        }
        for line in lines {
            guard let d = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any], let type = d["type"] as? String, type == "user" || type == "assistant",
                  d["isMeta"] as? Bool != true, d["isCompactSummary"] as? Bool != true, let m = d["message"] as? [String: Any] else { continue }
            let at = (d["timestamp"] as? String).flatMap(f.date).map { $0.timeIntervalSince1970 * 1000 }
            let blocks = m["content"] as? [[String: Any]] ?? (m["content"] as? String).map { [["type": "text", "text": $0]] } ?? []
            for b in blocks {
                if b["type"] as? String == "text", let t = b["text"] as? String {
                    if type == "assistant" { add("claude", t, at); continue }
                    let clean = strip(t); if !clean.isEmpty { add("you", clean, at) }
                } else if b["type"] as? String == "tool_use" { add("step", TranscriptReader.describe(b["name"] as? String ?? "Tool", b["input"] as? [String: Any] ?? [:]).text, at) }
            }
        }
        return out
    }
    private static let notes = try! NSRegularExpression(pattern: #"<(system-reminder|command-[a-z]+|local-command-[a-z]+|task-notification|ide_[a-z_]+|agent-message)\b[^>]*>[\s\S]*?</\1[^>]*>"#)
    static func strip(_ t: String) -> String {
        let s = notes.stringByReplacingMatches(in: t, range: NSRange(t.startIndex..., in: t), withTemplate: "").trimmingCharacters(in: .whitespacesAndNewlines)
        return s.hasPrefix("[SYSTEM NOTIFICATION") || s.hasPrefix("Caveat:") || s.hasPrefix("This session is being continued") ? "" : s
    }
}
