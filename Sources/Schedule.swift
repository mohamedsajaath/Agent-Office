import Foundation

/// When every Claude agent should stop by itself: at a leave time, or when the plan is used up to a chosen point.
struct PauseRules: Codable, Equatable {
    var leave: String?       // "18:30"
    var back: String?        // when to carry on; without it they stay paused until you resume them
    var days = "daily"       // daily | weekdays | once
    var limit: Double?       // percent of the Claude plan
    var set: Double = 0      // when the rules were saved, seconds. A leave time earlier today must not pause at once.
}
struct PauseState: Codable { var rules: PauseRules; var why: String?; var until: Double?; var next: Double? } // times in ms

/// Decides only. It never touches a process, so it can be tested with any clock.
struct PauseClock {
    enum Step: Equatable { case nothing, hold(String), release(String), warn(minutes: Int) }
    var rules = PauseRules() { didSet { if rules != oldValue { skipped = nil; warned = nil } } }
    private(set) var why: String?          // what holds the agents now
    private(set) var until: Date?
    private var key: String?, skipped: String?, warned: String?
    var calendar = Calendar.current

    private static func parts(_ t: String?) -> (Int, Int)? {
        let p = (t ?? "").split(separator: ":").compactMap { Int($0) }
        return p.count == 2 && (0..<24).contains(p[0]) && (0..<60).contains(p[1]) ? (p[0], p[1]) : nil
    }
    private func at(_ t: (Int, Int), _ day: Date) -> Date? { calendar.date(bySettingHour: t.0, minute: t.1, second: 0, of: day) }
    private func works(_ d: Date) -> Bool { rules.days != "weekdays" || !calendar.isDateInWeekend(d) }
    /// Leave times from the week before to the week after, counting only those after the rules were saved.
    private func leaves(_ now: Date) -> [Date] {
        guard let l = Self.parts(rules.leave) else { return [] }
        let set = Date(timeIntervalSince1970: rules.set), first = rules.days == "once" ? set : now
        let all = (-8...8).compactMap { calendar.date(byAdding: .day, value: $0, to: first).flatMap { at(l, $0) } }.filter { $0 > set && works($0) }.sorted()
        return rules.days == "once" ? Array(all.prefix(1)) : all
    }
    func next(after now: Date) -> Date? { leaves(now).first { $0 > now } }
    private func end(of leave: Date) -> Date {
        guard let b = Self.parts(rules.back) else { return leave.addingTimeInterval(12 * 3600) }
        for i in 0...8 { // back to work on a working day
            if let d = calendar.date(byAdding: .day, value: i, to: leave).flatMap({ at(b, $0) }), d > leave, works(d) { return d }
        }
        return leave.addingTimeInterval(12 * 3600)
    }

    mutating func feed(limits: [Limit], now: Date = Date()) -> Step {
        var found: (key: String, why: String, until: Date?)?
        if let l = leaves(now).last(where: { $0 <= now }) {
            let e = end(of: l); if now < e { found = ("leave \(l.timeIntervalSince1970)", "It is past your leave time", rules.back == nil ? nil : e) }
        }
        if found == nil, let max = rules.limit {
            // A limit whose reset time has passed says nothing about now
            let full = limits.filter { $0.percent >= max && ($0.resets ?? .infinity) > now.timeIntervalSince1970 * 1000 }.max { ($0.resets ?? 0) < ($1.resets ?? 0) }
            if let f = full { found = ("limit", "\(f.label) reached \(Int(f.percent.rounded()))%", f.resets.map { Date(timeIntervalSince1970: $0 / 1000) }) }
        }
        if let f = found {
            until = f.until; if skipped == f.key { why = nil; key = nil; return .nothing }
            why = f.why; key = f.key; return .hold(f.why)
        }
        skipped = nil; until = nil
        if let old = key {
            key = nil; let was = why; why = nil; _ = was
            // Without a time to be back, only you start them again
            return old.hasPrefix("leave") && Self.parts(rules.back) == nil && Self.parts(rules.leave) != nil ? .nothing : .release(old.hasPrefix("leave") ? "Back to work" : "The limit has reset")
        }
        if let n = next(after: now), n.timeIntervalSince(now) <= 300, warned != "\(n)" { warned = "\(n)"; return .warn(minutes: max(1, Int((n.timeIntervalSince(now) / 60).rounded(.up)))) }
        return .nothing
    }
    /// You resumed them yourself: leave them alone until this reason has passed.
    mutating func skip() { if let key { skipped = key }; why = nil; key = nil }
    func state(now: Date = Date()) -> PauseState { PauseState(rules: rules, why: why, until: why == nil ? nil : until.map { $0.timeIntervalSince1970 * 1000 }, next: next(after: now).map { $0.timeIntervalSince1970 * 1000 }) }
}
