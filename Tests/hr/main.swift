// swiftc $(ls Sources/*.swift | grep -v main.swift) Tests/hr/main.swift -o <file> && <file>
import Foundation
var bad = 0
func check(_ n: String, _ ok: Bool) { if !ok { bad += 1; print("failed:", n) } }
let home = FileManager.default.temporaryDirectory.appendingPathComponent("ao-hr-" + UUID().uuidString).path, log = home + "/s.jsonl"
try! FileManager.default.createDirectory(atPath: home, withIntermediateDirectories: true)
func line(_ who: String, _ type: String, _ t: String) -> String { String(decoding: try! JSONSerialization.data(withJSONObject: ["type": who, "message": ["content": [["type": type, "text": t]]]]), as: UTF8.self) + "\n" }
func write(_ s: String) { if let h = FileHandle(forWritingAtPath: log) { h.seekToEndOfFile(); h.write(Data(s.utf8)); h.closeFile() } else { try! Data(s.utf8).write(to: URL(fileURLWithPath: log)) } }
let a = Agent(id: "a", parent: nil, project: "/p", name: "Fix login", kind: "lead", tool: "Claude", type: "", status: "working", act: "edit", text: "", since: 0, app: "")
let d = HRDesk(home: home); func go() -> [HRNote] { d.collect(["a": log], ["a": a], projects: ["/p": "Shop"]) }
write(line("assistant", "text", "All done.\n\nHR request: Please give me access to the staging logs.") + line("user", "text", "HR complaint: this is from the boss") + line("assistant", "tool_use", "HR idea: inside a tool"))
var n = go(); check("finds the agent's own line", n.count == 1 && n[0].kind == "request" && n[0].text == "Please give me access to the staging logs." && n[0].project == "Shop" && n[0].own)
check("nothing new", go().isEmpty)
write(line("assistant", "text", "**HR idea:** A coffee machine near my desk") + line("assistant", "text", "HR request: Please give me access to the staging logs") + line("assistant", "text", "We talked about HR request: forms today") + line("assistant", "text", "HR idea: <one plain sentence>"))
n = go(); check("bold, once, only at the start of a line", n.map(\.text) == ["A coffee machine near my desk"])
let half = line("assistant", "text", "HR complaint: The tests take ten minutes"); write(String(half.prefix(40))); check("waits for a whole line", go().isEmpty); write(String(half.dropFirst(40))); check("then reads it", go().count == 1)
d.mark(n[0].id, done: true); let again = HRDesk(home: home); check("kept on disk", again.notes.count == 3 && again.notes.filter(\.done).count == 1); check("not told twice after a restart", again.collect(["a": log], ["a": a], projects: [:]).isEmpty)
check("off at first", !d.isOn); d.set(on: true); let rule = home + "/.claude/rules/agent-office-hr.md"; check("on writes one file", d.isOn && FileManager.default.contents(atPath: rule) == Data(HRDesk.prompt.utf8)); d.set(on: false); check("off removes it", !FileManager.default.fileExists(atPath: rule))
try? FileManager.default.removeItem(atPath: home); print("hr test: \(bad) failed"); exit(bad == 0 ? 0 : 1)
