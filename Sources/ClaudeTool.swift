import Foundation

/// Runs the user's own "claude" command. Apart from the browser on your desk, it is the only thing here that reaches the internet, and only through Claude Code itself.
enum ClaudeTool {
    static let desk = NSHomeDirectory() + "/Library/Application Support/Agent Office/desk" // where the usage check runs, so it never shows up as an agent
    static var path: String? {
        let h = NSHomeDirectory(), fm = FileManager.default
        return [h + "/.local/bin/claude", "/opt/homebrew/bin/claude", "/usr/local/bin/claude", h + "/.claude/local/claude"].first { fm.isExecutableFile(atPath: $0) }
    }
    static func process(_ args: [String], in folder: String) -> Process? {
        guard let path else { return nil }
        let p = Process(), h = NSHomeDirectory(); p.executableURL = URL(fileURLWithPath: path); p.arguments = args; p.currentDirectoryURL = URL(fileURLWithPath: folder)
        var env = ProcessInfo.processInfo.environment.filter { !$0.key.hasPrefix("CLAUDE") }
        env["PATH"] = [h + "/.local/bin", "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin", "/bin", "/usr/sbin", "/sbin", env["PATH"] ?? ""].joined(separator: ":")
        p.environment = env; return p
    }
}

/// Asks Claude Code for fresh plan limits with its own /usage command. That sends no prompt and uses none of the plan.
final class LimitRefresher {
    private var running = false, tried = Date.distantPast
    /// The answer lands in ~/.claude.json, which LimitReader already watches.
    func refresh(fetched: Double?, asked: Bool, done: @escaping () -> Void) {
        let age = fetched.map { Date().timeIntervalSince1970 - $0 / 1000 } ?? .infinity
        guard !running, -tried.timeIntervalSinceNow > (asked ? 15 : 300), asked || age > 300 else { return done() }
        try? FileManager.default.createDirectory(atPath: ClaudeTool.desk, withIntermediateDirectories: true)
        guard let p = ClaudeTool.process(["-p", "/usage", "--safe-mode", "--no-session-persistence", "--permission-prompts", "none"], in: ClaudeTool.desk) else { return done() }
        running = true; tried = Date(); p.standardInput = FileHandle.nullDevice; p.standardOutput = FileHandle.nullDevice; p.standardError = FileHandle.nullDevice; p.qualityOfService = .utility
        p.terminationHandler = { _ in DispatchQueue.main.async { self.running = false; done() } }
        do { try p.run() } catch { running = false; done(); return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 60) { if p.isRunning { p.terminate() } }
    }
}

/// Codex writes its limits into its own session logs after every reply.
final class CodexLimits {
    private let root: String
    private var at = Date.distantPast, saved: ToolUsage?
    init(home: String) { root = home + "/.codex/sessions" }
    func read() -> ToolUsage? {
        if -at.timeIntervalSinceNow < 8 { return saved }
        at = Date(); var logs: [(Date, URL)] = []
        guard let e = FileManager.default.enumerator(at: URL(fileURLWithPath: root), includingPropertiesForKeys: [.contentModificationDateKey]) else { return saved }
        for case let u as URL in e where u.pathExtension == "jsonl" { if let m = (try? u.resourceValues(forKeys: [.contentModificationDateKey]))?.contentModificationDate { logs.append((m, u)) } }
        for (m, u) in logs.sorted(by: { $0.0 > $1.0 }).prefix(4) {
            guard let h = try? FileHandle(forReadingFrom: u) else { continue }; defer { try? h.close() }
            let size = (try? h.seekToEnd()) ?? 0; try? h.seek(toOffset: size > 1 << 20 ? size - 1 << 20 : 0)
            for line in ((try? h.readToEnd()) ?? Data()).split(separator: 0x0A).reversed() where line.range(of: Data("\"rate_limits\"".utf8)) != nil {
                guard let d = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any], let r = (d["payload"] as? [String: Any])?["rate_limits"] as? [String: Any] else { continue }
                let l = Self.limits(r); if l.isEmpty { continue }
                saved = ToolUsage(name: "Codex", limits: l, fetched: m.timeIntervalSince1970 * 1000, plan: r["plan_type"] as? String); return saved
            }
        }
        return saved
    }
    static func limits(_ r: [String: Any]) -> [Limit] {
        ["primary", "secondary"].compactMap { k in
            guard let l = r[k] as? [String: Any], let p = l["used_percent"] as? Double else { return nil }
            let m = l["window_minutes"] as? Int ?? 0
            let name = m >= 40000 ? "This month" : m >= 10000 ? "This week" : m >= 1440 ? "\(m / 1440) days" : m >= 60 ? "\(m / 60) hours" : "Now"
            return Limit(label: name, percent: p, resets: (l["resets_at"] as? Double).map { $0 * 1000 })
        }
    }
}
