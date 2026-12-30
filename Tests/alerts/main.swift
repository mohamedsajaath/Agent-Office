// swiftc Sources/Model.swift Sources/Usage.swift Sources/Thermal.swift Sources/Machine.swift Sources/Schedule.swift Sources/Alerts.swift Sources/SaveFile.swift Tests/alerts/main.swift -o <file> && <file>
import Foundation
var bad = 0
func check(_ n: String, _ ok: Bool) { if !ok { bad += 1; print("failed:", n) } }
func snap(_ status: String, since: Double = 0, wrote: Double? = nil, helper: Bool = false) -> Snapshot {
    var a = Agent(id: "a", parent: nil, project: "/p", name: "Fix login", kind: "lead", tool: "Claude", type: "", status: status, act: "ask", text: "Has a question for you", since: since, app: "")
    a.wrote = wrote; var h = a; h.id = "h"; h.parent = "a"; h.kind = "sub"
    return Snapshot(projects: [Project(id: "/p", name: "Shop", path: "/p")], agents: helper ? [a, h] : [a])
}
func run(_ s: [(Snapshot, Double)], names: [String: String] = [:]) -> [Alert] { var x = Alerter(); return s.flatMap { x.feed($0.0, names: names, now: $0.1 * 1000) } }
check("first scan is silent", run([(snap("waiting"), 1), (snap("waiting"), 3), (snap("waiting"), 5)]).isEmpty)
check("needs you, once", run([(snap("working"), 1), (snap("waiting"), 3), (snap("waiting"), 5), (snap("waiting"), 7)]).map(\.kind) == [.needs])
check("answered at once", run([(snap("working"), 1), (snap("waiting"), 3), (snap("working"), 5), (snap("working"), 7)]).isEmpty)
check("asks twice", run([(snap("working"), 1), (snap("waiting"), 3), (snap("waiting"), 5), (snap("working"), 7), (snap("waiting"), 9), (snap("waiting"), 11)]).count == 2)
check("nickname", run([(snap("working"), 1), (snap("waiting"), 3), (snap("waiting"), 5)], names: ["a": "Bob"]).first?.title == "Bob needs you")
let t = 1000.0 * 1000
let done = run([(snap("working", since: t), 1000), (snap("working", since: t), 1100), (snap("idle", since: t + 300_000), 1301), (snap("idle", since: t + 300_000), 1303), (snap("idle", since: t + 300_000), 1305)])
check("finished, once", done.map(\.kind) == [.finished] && done[0].body == "Shop, worked for 5 minutes")
check("short work is silent", run([(snap("working", since: t), 1000), (snap("idle", since: t + 30_000), 1031), (snap("idle", since: t + 30_000), 1033)]).isEmpty)
check("a pause for you is part of the work", run([(snap("idle", since: 1), 990), (snap("working", since: t), 1000), (snap("waiting", since: t + 50_000), 1050), (snap("working", since: t + 55_000), 1055), (snap("idle", since: t + 90_000), 1090), (snap("idle", since: t + 90_000), 1092)]).map(\.kind) == [.finished])
check("quiet, once", run([(snap("working", since: t, wrote: t), 1000), (snap("working", since: t, wrote: t), 1601), (snap("working", since: t, wrote: t), 1700)]).map(\.kind) == [.quiet])
func asleep(_ s: Snapshot) -> Snapshot { var s = s; s.agents[0].paused = true; return s }
check("paused is not finished or quiet", run([(snap("working", since: t, wrote: t), 1000), (asleep(snap("idle", since: t, wrote: t)), 1300), (asleep(snap("idle", since: t, wrote: t)), 1302), (asleep(snap("idle", since: t, wrote: t)), 9000), (snap("working", since: 9001 * 1000, wrote: 9001 * 1000), 9002)]).isEmpty)
check("quiet with helpers", run([(snap("working", since: t, wrote: t, helper: true), 1000), (snap("working", since: t, wrote: t, helper: true), 1700)]).isEmpty)

let dir = FileManager.default.temporaryDirectory.appendingPathComponent("ao-save-" + UUID().uuidString), file = dir.appendingPathComponent("deep/save.json").path
var s = SaveFile(path: file, off: false)
check("nothing saved yet", s.load() == "")
s.store("{\"coins\":4,\"names\":{\"a\":\"Bob\",\"b\":\"\"}}"); s.store("not json")
s = SaveFile(path: file, off: false)
check("comes back", s.load().contains("\"coins\":4") && s.names == ["a": "Bob"])
try! Data("{broken".utf8).write(to: URL(fileURLWithPath: file)); s = SaveFile(path: file, off: false)
check("damaged file is kept aside", s.load() == "" && s.problem != nil && (try! FileManager.default.contentsOfDirectory(atPath: dir.path + "/deep")).contains { $0.hasPrefix("save-damaged-") })
s.store("{\"coins\":1}"); check("saves again after damage", s.load().contains("1"))
try! FileManager.default.setAttributes([.posixPermissions: 0], ofItemAtPath: file); s = SaveFile(path: file, off: false); _ = s.load(); s.store("{\"coins\":9}")
try! FileManager.default.setAttributes([.posixPermissions: 0o600], ofItemAtPath: file)
check("a locked file is not replaced", String(decoding: FileManager.default.contents(atPath: file)!, as: UTF8.self) == "{\"coins\":1}")
check("tests save nothing", SaveFile(path: nil, off: true).url == nil)
try? FileManager.default.removeItem(at: dir)
print("alerts and save test: \(bad) failed"); exit(bad == 0 ? 0 : 1)
