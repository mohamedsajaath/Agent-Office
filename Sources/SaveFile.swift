import Foundation

/// The office's own save: coins, badges, names and looks. This is the only file the app writes.
final class SaveFile {
    let url: URL?
    private(set) var names: [String: String] = [:]
    private(set) var problem: String?
    private var blocked = false // the file is there but cannot be read, so it must not be replaced

    init(path: String?, off: Bool) {
        if let path { url = URL(fileURLWithPath: path) }
        else if off { url = nil }
        else { url = FileManager.default.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support/Agent Office/save.json") }
    }

    /// The saved text, or "" for a fresh start. A damaged file is kept beside the new one.
    func load() -> String {
        guard let url, FileManager.default.fileExists(atPath: url.path) else { return "" }
        guard let d = try? Data(contentsOf: url) else { blocked = true; problem = "Can't read your saved office. Changes won't be kept"; return "" }
        if note(d) { return String(decoding: d, as: UTF8.self) }
        let f = DateFormatter(); f.locale = Locale(identifier: "en_US_POSIX"); f.dateFormat = "yyyy-MM-dd-HHmmss"
        let aside = url.deletingLastPathComponent().appendingPathComponent("save-damaged-\(f.string(from: Date())).json")
        do { try FileManager.default.moveItem(at: url, to: aside); problem = "Your saved office was damaged. A copy was kept and a new one started" }
        catch { blocked = true; problem = "Can't read your saved office. Changes won't be kept" }
        return ""
    }

    func store(_ json: String) {
        guard let url, !blocked, json.utf8.count < 2_000_000, note(Data(json.utf8)) else { return }
        do {
            try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            try Data(json.utf8).write(to: url, options: .atomic)
            if problem == Self.failed { problem = nil }
        } catch { problem = Self.failed }
    }
    private static let failed = "Can't save your office right now"

    private func note(_ d: Data) -> Bool {
        guard let o = (try? JSONSerialization.jsonObject(with: d)) as? [String: Any] else { return false }
        names = (o["names"] as? [String: Any] ?? [:]).compactMapValues { ($0 as? String).flatMap { $0.isEmpty ? nil : $0 } }
        return true
    }
}
