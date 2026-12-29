import Foundation

/// What an agent was last seen doing, read from the end of its log.
struct Activity {
    var act = "think"
    var text = "Thinking"
    var ended = false        // the last turn finished
    var context: Int?        // tokens in the last request and reply
    var toolPending = false  // a tool call has no result yet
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
        while true {
            let start = size > window ? size - window : 0
            try? h.seek(toOffset: start)
            let data = (try? h.readToEnd()) ?? Data()
            var lines = data.split(separator: 0x0A)
            if start > 0, !lines.isEmpty { lines.removeFirst() }
            if !codex { context = Self.context(lines) }
            result = codex ? Self.parseCodex(lines) : Self.parseClaude(lines)
            if result != nil || start == 0 || window >= 8 * 1024 * 1024 { break }
            window *= 4
        }
        var a = result ?? Activity()
        if !codex { a.context = context ?? cache[path]?.activity.context }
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
            case "function_call", "custom_tool_call", "local_shell_call":
                let n = p["name"] as? String ?? "shell"
                if n.contains("patch") { return Activity(act: "edit", text: "Editing files") }
                if n.contains("shell") || n.contains("exec") { return Activity(act: "run", text: "Running a command") }
                return Activity(act: "tool", text: "Using " + n)
            case "web_search_call": return Activity(act: "web", text: "Searching the web")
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
