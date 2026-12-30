import Foundation

struct Alert: Equatable {
    enum Kind: String, CaseIterable { case needs, finished, quiet }
    var kind: Kind; var agent: String; var title: String; var body: String
}

/// Decides when to send a notification, by comparing each scan with the ones before it.
/// A change must show in two scans in a row, so a prompt that is answered at once stays silent.
struct Alerter {
    static let finishAfter = 60.0, quietAfter = 600.0
    private struct Seen { var status: String; var scans = 1; var told = false; var busySince: Double?; var quietTold = false }
    private var seen: [String: Seen] = [:]
    private var started = false

    mutating func feed(_ s: Snapshot, names: [String: String] = [:], now: Double = Date().timeIntervalSince1970 * 1000) -> [Alert] {
        var out: [Alert] = [], next: [String: Seen] = [:]
        let parents = Set(s.agents.compactMap(\.parent))
        for a in s.agents where a.kind == "lead" {
            if a.paused == true { next[a.id] = seen[a.id] ?? Seen(status: a.status, told: true); continue } // paused is not finished, and not stuck
            let place = s.projects.first { $0.id == a.project }?.name ?? "", name = names[a.id] ?? a.name
            var x: Seen
            if var old = seen[a.id] {
                if old.status == a.status { old.scans += 1 } else { old.status = a.status; old.scans = 1; old.told = false; old.quietTold = false }
                x = old
            } else { x = Seen(status: a.status, told: !started) } // nothing on the first scan
            if a.status == "working" && x.busySince == nil { x.busySince = min(a.since, now) }
            if x.scans >= 2 && !x.told {
                x.told = true
                if a.status == "waiting" { out.append(Alert(kind: .needs, agent: a.id, title: "\(name) needs you", body: place.isEmpty ? a.text : "\(a.text). \(place)")) }
                if a.status == "idle", let b = x.busySince {
                    let secs = (min(a.since > b ? a.since : now, now) - b) / 1000
                    if secs >= Self.finishAfter { out.append(Alert(kind: .finished, agent: a.id, title: "\(name) has finished", body: "\(place.isEmpty ? "Worked" : place + ", worked") for \(Self.length(secs))")) }
                }
            }
            if a.status == "idle" && x.told { x.busySince = nil }
            // A lead is naturally quiet while its helpers work.
            if a.status == "working", let w = a.wrote {
                let still = (now - max(w, a.since)) / 1000
                if still < Self.quietAfter { x.quietTold = false }
                else if parents.contains(a.id) { }
                else if !x.quietTold {
                    x.quietTold = true
                    if started { out.append(Alert(kind: .quiet, agent: a.id, title: "\(name) has gone quiet", body: "Nothing new for \(Self.length(still)). It may be stuck, or running something long")) }
                }
            }
            next[a.id] = x
        }
        seen = next; started = true
        return out
    }

    static func length(_ secs: Double) -> String {
        let m = max(1, Int(secs / 60)), h = m / 60
        return h == 0 ? "\(m) minute\(m == 1 ? "" : "s")" : "\(h) hour\(h == 1 ? "" : "s")" + (m % 60 == 0 ? "" : " \(m % 60) min")
    }
}
