// swiftc Sources/Model.swift Sources/Usage.swift Sources/Thermal.swift Sources/Machine.swift Sources/Schedule.swift Tests/pause/main.swift -o <file> && <file>
import Foundation
var bad = 0
func check(_ n: String, _ ok: Bool) { if !ok { bad += 1; print("failed:", n) } }
var cal = Calendar(identifier: .gregorian); cal.timeZone = TimeZone(identifier: "Asia/Colombo")!
func t(_ day: Int, _ h: Int, _ m: Int = 0) -> Date { cal.date(from: DateComponents(year: 2026, month: 12, day: day, hour: h, minute: m))! } // 28 December 2026 is a Monday
func clock(_ leave: String?, _ back: String?, _ days: String = "daily", limit: Double? = nil, set: Date) -> PauseClock { var c = PauseClock(); c.calendar = cal; c.rules = PauseRules(leave: leave, back: back, days: days, limit: limit, set: set.timeIntervalSince1970); return c }
func held(_ s: PauseClock.Step) -> Bool { if case .hold = s { return true }; return false }
func free(_ s: PauseClock.Step) -> Bool { if case .release = s { return true }; return false }

var c = clock("18:00", "08:00", set: t(28, 12))
check("before leaving", c.feed(limits: [], now: t(28, 17)) == .nothing)
check("warns once", c.feed(limits: [], now: t(28, 17, 56)) == .warn(minutes: 4) && c.feed(limits: [], now: t(28, 17, 57)) == .nothing)
check("holds from the leave time", held(c.feed(limits: [], now: t(28, 18))) && held(c.feed(limits: [], now: t(29, 7, 59))))
check("carries on in the morning, once", free(c.feed(limits: [], now: t(29, 8))) && c.feed(limits: [], now: t(29, 8, 1)) == .nothing)
check("again the next evening", held(c.feed(limits: [], now: t(29, 18, 1))))
c.skip(); check("resumed by hand stays resumed", c.feed(limits: [], now: t(29, 19)) == .nothing && c.state(now: t(29, 19)).why == nil)
check("until the next evening", c.feed(limits: [], now: t(30, 9)) == .nothing && held(c.feed(limits: [], now: t(30, 18, 5))))

c = clock("18:00", "08:00", set: t(28, 22)); check("saved after today's leave time", c.feed(limits: [], now: t(28, 22, 1)) == .nothing && c.next(after: t(28, 22, 1)) == t(29, 18))
c = clock("18:00", nil, set: t(28, 12)); check("no time back: held", held(c.feed(limits: [], now: t(28, 18))))
check("no time back: never started by itself", c.feed(limits: [], now: t(29, 9)) == .nothing)
c = clock("18:00", "08:00", "once", set: t(28, 12)); check("once", held(c.feed(limits: [], now: t(28, 19))) && free(c.feed(limits: [], now: t(29, 8))) && c.feed(limits: [], now: t(29, 19)) == .nothing && c.next(after: t(29, 9)) == nil)
c = clock("18:00", "08:00", "weekdays", set: t(28, 12)); let fri = cal.date(byAdding: .day, value: 4, to: t(28, 18, 1))!
check("Friday to Monday", held(c.feed(limits: [], now: fri)) && held(c.feed(limits: [], now: fri.addingTimeInterval(86400 * 2))) && free(c.feed(limits: [], now: fri.addingTimeInterval(86400 * 2 + 3600 * 14))))
c = clock("23:30", "23:45", set: t(28, 12)); check("a short break", held(c.feed(limits: [], now: t(28, 23, 40))) && free(c.feed(limits: [], now: t(28, 23, 45))))
c = clock("nonsense", nil, set: t(28, 12)); check("a broken time does nothing", c.feed(limits: [], now: t(29, 12)) == .nothing)

func lim(_ p: Double, _ d: Date?) -> [Limit] { [Limit(label: "This week", percent: p, resets: d.map { $0.timeIntervalSince1970 * 1000 })] }
c = clock(nil, nil, limit: 80, set: t(28, 12))
check("below the limit", c.feed(limits: lim(79, t(30, 12)), now: t(28, 13)) == .nothing)
check("at the limit", held(c.feed(limits: lim(80, t(30, 12)), now: t(28, 13))) && c.state(now: t(28, 13)).until == t(30, 12).timeIntervalSince1970 * 1000)
check("after the reset, though the old number is still there", free(c.feed(limits: lim(80, t(30, 12)), now: t(30, 12, 1))))
check("again when full again", held(c.feed(limits: lim(91, t(31, 12)), now: t(30, 20))))
c.skip(); check("limit skipped by hand", c.feed(limits: lim(95, t(31, 12)), now: t(30, 21)) == .nothing)
c = clock("18:00", "08:00", limit: 80, set: t(28, 12)); _ = c.feed(limits: [], now: t(28, 19)); check("limit still holds after the leave", held(c.feed(limits: lim(85, t(30, 12)), now: t(29, 8, 1))))
c.rules = PauseRules(); check("rules turned off lets them go", free(c.feed(limits: lim(85, t(30, 12)), now: t(29, 9))))
print("\(bad) failed"); exit(bad == 0 ? 0 : 1)
