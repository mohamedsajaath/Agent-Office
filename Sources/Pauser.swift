import Foundation
import Darwin

/// Freezes an agent's process and wakes it again, the way Control-Z does in a terminal. Nothing is lost: it carries on where it stopped.
/// Everything this app paused is woken when it quits, or the next time it opens if it could not.
final class Pauser {
    private let store = UserDefaults.standard, key = "paused"
    private var mine: [String: Double] { // process number -> when that process started, so a reused number is never touched
        get { store.dictionary(forKey: key) as? [String: Double] ?? [:] } set { store.set(newValue, forKey: key) }
    }
    static func info(_ pid: Int32) -> proc_bsdinfo? {
        var b = proc_bsdinfo(); let n = Int32(MemoryLayout<proc_bsdinfo>.size)
        return proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, &b, n) == n ? b : nil
    }
    static func isPaused(_ pid: Int32) -> Bool { info(pid)?.pbi_status == UInt32(SSTOP) }
    private static func started(_ b: proc_bsdinfo) -> Double { Double(b.pbi_start_tvsec) + Double(b.pbi_start_tvusec) / 1e6 }

    /// The caller has checked that this is one of the user's own Claude sessions in the current scan.
    func set(_ pid: Int32, paused: Bool) -> Bool {
        guard pid > 1, pid != getpid(), let b = Self.info(pid), b.pbi_uid == getuid(), kill(pid, paused ? SIGSTOP : SIGCONT) == 0 else { return false }
        mine[String(pid)] = paused ? Self.started(b) : nil; return true
    }
    /// Agents that this app paused, not ones stopped in a terminal.
    func isMine(_ pid: Int32) -> Bool { mine[String(pid)] != nil }
    func wakeAll() {
        for (p, t) in mine { if let pid = Int32(p), let b = Self.info(pid), abs(Self.started(b) - t) < 1 { kill(pid, SIGCONT) } }
        mine = [:]
    }
}
