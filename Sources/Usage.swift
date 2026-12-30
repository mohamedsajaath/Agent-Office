import Foundation

struct Limit: Codable { var label: String; var percent: Double; var resets: Double? }
struct Usage: Codable {
    var limits: [Limit]
    var fetched: Double?   // when Claude Code last saved the limits, ms since 1970
    var today: Int?        // nil until the first count has finished
    var others: [ToolUsage]?  // other tools that keep their limits on this Mac
}
struct ToolUsage: Codable { var name: String; var limits: [Limit]; var fetched: Double?; var plan: String? }

/// Plan limits, from the copy Claude Code keeps in ~/.claude.json. Only the usage entry is used.
final class LimitReader {
    private let path: String
    private var stamp: Date?
    private var saved: (limits: [Limit], fetched: Double?) = ([], nil)
    init(home: String) { path = home + "/.claude.json" }

    func read() -> (limits: [Limit], fetched: Double?) {
        let m = (try? FileManager.default.attributesOfItem(atPath: path))?[.modificationDate] as? Date
        if m == stamp { return saved }
        guard let data = FileManager.default.contents(atPath: path),
              let root = (try? JSONSerialization.jsonObject(with: data)) as? [String: Any] else { return saved } // mid-write: try again next time
        stamp = m
        let c = root["cachedUsageUtilization"] as? [String: Any], u = c?["utilization"] as? [String: Any] ?? [:]
        var out: [Limit] = []
        for l in u["limits"] as? [[String: Any]] ?? [] {
            guard let p = l["percent_precise"] as? Double ?? l["percent"] as? Double else { continue }
            let model = ((l["scope"] as? [String: Any])?["model"] as? [String: Any])?["display_name"] as? String
            let period = l["group"] as? String == "weekly" ? "This week" : "This session"
            out.append(Limit(label: "\(period), \(model ?? "all models")", percent: p, resets: Self.ms(l["resets_at"])))
        }
        if out.isEmpty {
            for (k, name) in [("five_hour", "Last 5 hours"), ("seven_day", "This week, all models")] {
                if let l = u[k] as? [String: Any], let p = l["utilization"] as? Double {
                    out.append(Limit(label: name, percent: p, resets: Self.ms(l["resets_at"])))
                }
            }
        }
        saved = (out, c?["fetchedAtMs"] as? Double)
        return saved
    }

    private static func ms(_ v: Any?) -> Double? {
        guard let s = v as? String else { return nil }
        let f = ISO8601DateFormatter()
        if let d = f.date(from: s) { return d.timeIntervalSince1970 * 1000 }
        f.formatOptions.insert(.withFractionalSeconds)
        return f.date(from: s).map { $0.timeIntervalSince1970 * 1000 }
    }
}

/// Counts tokens used since midnight. Text that Claude re-reads from its cache is left out.
/// Logs are read once from start to end, then only the new part is read.
final class TokenCounter {
    struct Totals { var all = 0; var folder: [String: Int] = [:]; var session: [String: Int] = [:]; var agent: [String: Int] = [:] }
    private struct Entry { var tokens: Int; var folder: String; var session: String; var agent: String? }
    private let root: String
    private var offsets: [String: UInt64] = [:]
    private var entries: [String: Entry] = [:] // by message id: one reply is logged on several lines
    private var day = Date.distantPast
    private var midnight = ""
    private static let marker = Data("\"output_tokens\"".utf8)

    init(home: String) { root = home + "/.claude/projects" }

    /// quick: only the logs of agents that are here now, a few times a minute. Otherwise every log on the Mac.
    func count(quick: [String]? = nil) -> Totals {
        let start = Calendar.current.startOfDay(for: Date())
        if start != day {
            day = start; offsets = [:]; entries = [:]
            let f = ISO8601DateFormatter(); f.formatOptions.insert(.withFractionalSeconds)
            midnight = f.string(from: start)
        }
        for path in quick ?? logs(since: start) { read(path) }
        var t = Totals()
        for e in entries.values {
            t.all += e.tokens; t.folder[e.folder, default: 0] += e.tokens; t.session[e.session, default: 0] += e.tokens
            if let a = e.agent { t.agent[a, default: 0] += e.tokens }
        }
        return t
    }

    /// Session logs and helper logs with something new in them. Session folders can also hold
    /// large unrelated files, so nothing else is searched.
    private func logs(since start: Date) -> [String] {
        let fm = FileManager.default, keys: [URLResourceKey] = [.contentModificationDateKey, .fileSizeKey]
        var out: [String] = []
        func check(_ u: URL) {
            guard u.pathExtension == "jsonl", let v = try? u.resourceValues(forKeys: Set(keys)),
                  let m = v.contentModificationDate, m >= start, UInt64(v.fileSize ?? 0) > offsets[u.path] ?? 0 else { return }
            out.append(u.path)
        }
        for folder in (try? fm.contentsOfDirectory(atPath: root)) ?? [] {
            for item in (try? fm.contentsOfDirectory(at: URL(fileURLWithPath: root + "/" + folder), includingPropertiesForKeys: keys)) ?? [] {
                if item.pathExtension == "jsonl" { check(item); continue }
                guard let e = fm.enumerator(at: item.appendingPathComponent("subagents"), includingPropertiesForKeys: keys) else { continue }
                for case let u as URL in e { check(u) }
            }
        }
        return out
    }

    private func read(_ path: String) {
        let parts = path.dropFirst(root.count + 1).split(separator: "/").map(String.init)
        guard parts.count >= 2, let h = FileHandle(forReadingAtPath: path) else { return }
        defer { try? h.close() }
        let folder = parts[0], session = parts[1].replacingOccurrences(of: ".jsonl", with: "")
        let agent = parts.count > 2 ? String(parts.last!.dropLast(6)) : nil
        var at = offsets[path] ?? 0, rest = Data()
        try? h.seek(toOffset: at)
        while true {
            let more: Bool = autoreleasepool {
                guard let chunk = try? h.read(upToCount: 4 << 20), !chunk.isEmpty else { return false }
                rest.append(chunk)
                guard let end = rest.lastIndex(of: 0x0A) else { return true }
                for line in rest[rest.startIndex...end].split(separator: 0x0A) where line.range(of: Self.marker) != nil {
                    add(line, folder, session, agent)
                }
                at += UInt64(end - rest.startIndex + 1)
                rest = Data(rest[(end + 1)...])
                return true
            }
            if !more { break }
        }
        offsets[path] = at // a half-written last line is read again next time
    }

    private func add(_ line: Data.SubSequence, _ folder: String, _ session: String, _ agent: String?) {
        guard let d = (try? JSONSerialization.jsonObject(with: Data(line))) as? [String: Any],
              d["type"] as? String == "assistant", let time = d["timestamp"] as? String, time >= midnight,
              let m = d["message"] as? [String: Any], let id = m["id"] as? String, let u = m["usage"] as? [String: Any] else { return }
        let n = ["input_tokens", "cache_creation_input_tokens", "output_tokens"].reduce(0) { $0 + (u[$1] as? Int ?? 0) }
        if let old = entries[id] { if n > old.tokens { entries[id]!.tokens = n } } // copies in forked sessions count once
        else { entries[id] = Entry(tokens: n, folder: folder, session: session, agent: agent) }
    }
}
