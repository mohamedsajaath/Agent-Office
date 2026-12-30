import Foundation

/// What an agent was last seen doing, read from the end of its log.
struct Activity {
    var act = "think"
    var text = "Thinking"
    var ended = false        // the last turn finished
    var context: Int?        // tokens in the last request and reply
    var toolPending = false  // a tool call has no result yet
    var steps: [String] = [] // earlier steps, newest first
    var event: Event?
    var since: Double?       // Codex only: when this turn started or ended
    var unreadable = false   // the log has plenty in it, but nothing this app knows
}

/// Reads only the tail of a log, because session logs can exceed 100 MB.
final class TranscriptReader {
    private var cache: [String: (size: UInt64, activity: Activity)] = [:]

    func activity(path: String, codex: Bool = false) -> Activity {
        guard let h = FileHandle(forReadingAtPath: path) else { return Activity() }
        defer { try? h.close() }
        let size = (try? h.seekToEnd()) ?? 0
        if let c = cache[path], c.size == size { return c.activity }
        var window: UInt64 = 256 * 1024
        var result: Activity?
        var context: Int?
        var tail: [Data.SubSequence] = [], total = 0, since: Double?
        while true {
            let start = size > window ? size - window : 0
            try? h.seek(toOffset: start)
            let data = (try? h.readToEnd()) ?? Data()
            var lines = data.split(separator: 0x0A)
            if start > 0, !lines.isEmpty { lines.removeFirst() }
            tail = Array(lines.suffix(80)); total = lines.count
            if codex { since = Self.turnTime(lines) } else { context = Self.context(lines) }
            result = codex ? Self.parseCodex(lines) : Self.parseClaude(lines)
            if result != nil || start == 0 || window >= 8 * 1024 * 1024 { break }
            window *= 4
        }
        var a = result ?? Activity()
        a.unreadable = result == nil && total >= 20
        (a.steps, a.event) = codex ? Self.historyCodex(tail) : Self.history(tail)
        if a.steps.first == a.text { a.steps.removeFirst() }
        a.steps = Array(a.steps.prefix(4))
        if !codex { a.context = context ?? cache[path]?.activity.context }
        if codex { a.since = since ?? cache[path]?.activity.since }
        cache[path] = (size, a)
        return a
    }

    func forget(except live: Set<String>) { cache = cache.filter { live.contains($0.key) } }

    private static func json(_ line: Data.SubSequence) -> [String: Any]? {
        (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any]
    }

    static func context(_ lines: [Data.SubSequence]) -> Int? {
        for line in lines.reversed() {
            guard let d = json(line), d["type"] as? String == "assistant",
                  let u = (d["message"] as? [String: Any])?["usage"] as? [String: Any] else { continue }
            let n = ["input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"].reduce(0) { $0 + (u[$1] as? Int ?? 0) }
            if n > 0 { return n }
        }
        return nil
    }

    private static let testRun = try! NSRegularExpression(pattern: #"\b((npm|pnpm|yarn|bun|deno)( run)? test|jest|vitest|pytest|phpunit|pest|artisan test|rspec|(cargo|go|swift) test|playwright test|node (--test|\S*test\S*\.[cm]?js))\b"#)
    private static let failure = try! NSRegularExpression(pattern: #"\b[1-9]\d* (failed|failing|failures?|errors?)\b|\bFAIL(ED|URES?)?\b"#)
    private static func has(_ r: NSRegularExpression, _ s: String) -> Bool { r.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil }
    private static func words(_ v: Any?) -> String {
        v as? String ?? (v as? [[String: Any]] ?? []).compactMap { $0["text"] as? String }.joined(separator: "\n")
    }

    /// Earlier steps, and the newest failure or passed test run. A piped test command can hide its result, so its output is checked too.
    static func history(_ lines: [Data.SubSequence]) -> ([String], Event?) {
        var steps: [String] = [], results: [String: (order: Int, failed: Bool, text: String)] = [:], n = 0
        var event: Event?, eventOrder = Int.max
        for line in lines.reversed() {
            guard let d = json(line), let m = d["message"] as? [String: Any] else { continue }
            for b in (m["content"] as? [[String: Any]] ?? []).reversed() {
                if b["type"] as? String == "tool_result", let id = b["tool_use_id"] as? String {
                    n += 1; let text = words(b["content"]), failed = b["is_error"] as? Bool == true
                    results[id] = (n, failed, text)
                    let declined = text.contains("doesn't want to proceed") || text.contains("doesn't want to take this action")
                    if failed && !declined && n < eventOrder { event = Event(id: id, kind: "error"); eventOrder = n }
                }
                if b["type"] as? String == "tool_use", let id = b["id"] as? String {
                    let input = b["input"] as? [String: Any] ?? [:], t = describe(b["name"] as? String ?? "Tool", input).text
                    if steps.last != t && steps.count < 6 { steps.append(t) }
                    if let r = results[id], !r.failed, r.order < eventOrder, let c = input["command"] as? String, has(testRun, c), !has(failure, r.text) {
                        event = Event(id: id, kind: "pass"); eventOrder = r.order
                    }
                }
            }
        }
        return (steps, event)
    }

    private static let turn = Data("\"turn_id\"".utf8)
    static func turnTime(_ lines: [Data.SubSequence]) -> Double? {
        for line in lines.reversed() where line.range(of: turn) != nil {
            guard let p = json(line)?["payload"] as? [String: Any], let t = p["type"] as? String,
                  ["task_started", "task_complete", "turn_aborted"].contains(t) else { continue }
            if let s = (p["completed_at"] ?? p["started_at"]) as? Double { return s * 1000 }
        }
        return nil
    }

    static func historyCodex(_ lines: [Data.SubSequence]) -> ([String], Event?) {
        var steps: [String] = [], event: Event?
        for line in lines.reversed() {
            guard let d = json(line), let p = d["payload"] as? [String: Any], let t = p["type"] as? String else { continue }
            if let a = codexCall(t, p), steps.last != a.text, steps.count < 6 { steps.append(a.text) }
            if event == nil, t == "item_completed", let i = p["item"] as? [String: Any], i["type"] as? String == "CommandExecution",
               let id = i["id"] as? String, let code = i["exit_code"] as? Int {
                let c = (i["command"] as? [String])?.joined(separator: " ") ?? i["command"] as? String ?? ""
                if code != 0 { event = Event(id: id, kind: "error") }
                else if has(testRun, c), !has(failure, words(i["aggregated_output"])) { event = Event(id: id, kind: "pass") }
            }
        }
        return (steps, event)
    }

    /// Codex runs commands through "exec" or a shell, and other tools through a named group.
    static func codexCall(_ t: String, _ p: [String: Any]) -> Activity? {
        if t == "web_search_call" { return Activity(act: "web", text: "Searching the web") }
        guard ["function_call", "custom_tool_call", "local_shell_call"].contains(t) else { return nil }
        let n = p["name"] as? String ?? "shell", group = p["namespace"] as? String ?? ""
        if group.contains("cua") || group.contains("browser") || group.contains("chrome") { return Activity(act: "web", text: "Using an app or browser") }
        if n.contains("patch") { return Activity(act: "edit", text: "Editing files") }
        if n.contains("shell") || n.contains("exec") || n == "write_stdin" { return Activity(act: "run", text: "Running a command") }
        if n == "update_plan" { return Activity(act: "think", text: "Planning") }
        return Activity(act: "tool", text: "Using " + n.replacingOccurrences(of: "_", with: " "))
    }

    static func parseClaude(_ lines: [Data.SubSequence]) -> Activity? {
        var finished = Set<String>()
        for line in lines.reversed() {
            guard let d = json(line), let type = d["type"] as? String,
                  type == "assistant" || type == "user",
                  let m = d["message"] as? [String: Any] else { continue }
            let blocks = m["content"] as? [[String: Any]] ?? []
            if type == "user" {
                let results = blocks.compactMap { $0["tool_use_id"] as? String }
                if results.isEmpty { return Activity() } // a new prompt has just arrived
                finished.formUnion(results)
                continue
            }
            guard let b = blocks.last, let kind = b["type"] as? String else { continue }
            if kind == "tool_use" {
                var a = describe(b["name"] as? String ?? "Tool", b["input"] as? [String: Any] ?? [:])
                a.toolPending = !finished.contains(b["id"] as? String ?? "")
                if !a.toolPending && a.act == "ask" { return Activity() }
                return a
            }
            if kind == "text" {
                let ended = (m["stop_reason"] as? String) == "end_turn"
                return Activity(act: "think", text: ended ? "Finished" : "Writing a reply", ended: ended)
            }
            return Activity()
        }
        return nil
    }

    static func parseCodex(_ lines: [Data.SubSequence]) -> Activity? {
        for line in lines.reversed() {
            guard let d = json(line), let p = d["payload"] as? [String: Any],
                  let t = p["type"] as? String else { continue }
            switch t {
            case "task_complete", "turn_aborted":
                return Activity(text: "Finished", ended: true)
            case "function_call", "custom_tool_call", "local_shell_call", "web_search_call": return codexCall(t, p)
            case "reasoning", "task_started", "user_message": return Activity()
            default: continue
            }
        }
        return nil
    }

    static func describe(_ name: String, _ input: [String: Any]) -> Activity {
        func s(_ k: String) -> String? { (input[k] as? String).flatMap { $0.isEmpty ? nil : $0 } }
        let file = (s("file_path") ?? s("notebook_path")).map { ($0 as NSString).lastPathComponent }
        switch name {
        case "Edit", "MultiEdit", "NotebookEdit": return Activity(act: "edit", text: "Editing " + (file ?? "a file"))
        case "Write": return Activity(act: "edit", text: "Writing " + (file ?? "a file"))
        case "Read": return Activity(act: "read", text: "Reading " + (file ?? "a file"))
        case "Grep", "Glob", "LS", "ToolSearch": return Activity(act: "read", text: "Searching")
        case "Bash", "BashOutput": return Activity(act: "run", text: s("description") ?? "Running a command")
        case "WebSearch": return Activity(act: "web", text: "Searching the web")
        case "WebFetch": return Activity(act: "web", text: "Reading a web page")
        case "Agent", "Task", "Workflow": return Activity(act: "delegate", text: "Briefing: " + (s("description") ?? "helpers"))
        case "AskUserQuestion": return Activity(act: "ask", text: "Has a question for you")
        case "ExitPlanMode": return Activity(act: "ask", text: "Wants you to check a plan")
        case "TodoWrite", "TaskCreate", "TaskUpdate": return Activity(act: "think", text: "Planning")
        default:
            let short = name.components(separatedBy: "__").last ?? name
            let web = name.lowercased().contains("chrome") || name.lowercased().contains("browser")
            return Activity(act: web ? "web" : "tool",
                            text: web ? "Using the browser" : "Using " + short.replacingOccurrences(of: "_", with: " "))
        }
    }
}
