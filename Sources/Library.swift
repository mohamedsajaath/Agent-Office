import Foundation

/// One project folder on this Mac, for the library in the office.
struct Book: Codable {
    var path: String, name: String, shelf: String, kind: String
    var about: String?, run: String?, worked: Double, claude: Bool
}

/// Finds project folders. Desktop, Documents and Downloads are left out, so macOS never has to ask for access to them.
final class Library {
    private let home: String, fm = FileManager.default
    init(home: String = NSHomeDirectory()) { self.home = home }
    private static let skipHome: Set<String> = ["Applications", "Desktop", "Documents", "Downloads", "Library", "Movies", "Music", "Pictures", "Public"]
    private static let skip: Set<String> = ["node_modules", "vendor", "dist", "build", "Pods", "venv", "__pycache__", "backups", "backup"]

    private static let vague: Set<String> = ["source", "src", "html", "theme", "app", "website", "web", "www", "code", "client", "server", "frontend", "backend", "project", "practice", "player", "untitled folder"]

    func books() -> [Book] {
        let known = Set(((fm.contents(atPath: home + "/.claude.json").flatMap { (try? JSONSerialization.jsonObject(with: $0)) as? [String: Any] })?["projects"] as? [String: Any] ?? [:]).keys)
        var out: [Book] = []
        /// True when this folder or something in it is a project.
        @discardableResult func look(_ dir: String, _ depth: Int) -> Bool {
            guard let names = try? fm.contentsOfDirectory(atPath: dir) else { return false }
            let has = Set(names)
            if depth > 0, let k = kind(dir, has) { out.append(book(dir, has, k, known)); return true }
            var found = false
            if depth < 6 { for n in names where !n.hasPrefix(".") && !n.hasPrefix("_") && !Self.skip.contains(n) && !(depth == 0 && Self.skipHome.contains(n)) {
                let p = dir + "/" + n; var isDir: ObjCBool = false
                if !n.contains(".app"), fm.fileExists(atPath: p, isDirectory: &isDir), isDir.boolValue, (try? fm.attributesOfItem(atPath: p))?[.type] as? FileAttributeType != .typeSymbolicLink { found = look(p, depth + 1) || found }
            } }
            if !found, depth > 1, known.contains(dir) { out.append(book(dir, has, "Folder", known)); return true } // Claude has worked here
            return found
        }
        look(home, 0)
        return out.sorted { $0.worked > $1.worked }
    }
    private func kind(_ dir: String, _ has: Set<String>) -> String? {
        if has.contains("artisan") { return "Laravel" }
        if has.contains("wp-config.php") || has.contains("wp-content") { return "WordPress" }
        if has.contains("sections") && has.contains("templates") && (has.contains("layout") || has.contains("snippets")) { return "Shopify theme" }
        if let p = package(dir, has) {
            let d = Set(((p["dependencies"] as? [String: Any]) ?? [:]).keys).union(((p["devDependencies"] as? [String: Any]) ?? [:]).keys)
            for (k, n) in [("next", "Next.js"), ("@shopify/hydrogen", "Hydrogen"), ("electron", "Electron"), ("@tauri-apps/api", "Tauri"), ("@shopify/shopify-app-remix", "Shopify app"), ("vue", "Vue"), ("react", "React"), ("svelte", "Svelte")] where d.contains(k) { return n }
            return "Node.js"
        }
        if has.contains("Package.swift") || has.contains(where: { $0.hasSuffix(".xcodeproj") }) || (has.contains("Sources") && has.contains("build.sh")) { return "Swift" }
        if has.contains("composer.json") { return "PHP" }
        if has.contains("pyproject.toml") || has.contains("requirements.txt") { return "Python" }
        if has.contains("Cargo.toml") { return "Rust" }
        if has.contains("manifest.json") && has.contains(where: { $0.hasPrefix("background") || $0.hasPrefix("popup") || $0.hasPrefix("content") }) { return "Browser extension" }
        if has.contains("index.html") { return "Website" }
        return has.contains(".git") ? "Code" : nil
    }
    private func package(_ dir: String, _ has: Set<String>) -> [String: Any]? {
        guard has.contains("package.json"), let d = fm.contents(atPath: dir + "/package.json") else { return nil }
        return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
    }
    private func book(_ dir: String, _ has: Set<String>, _ kind: String, _ known: Set<String>) -> Book {
        let parts = dir.dropFirst(home.count + 1).split(separator: "/").map(String.init), pkg = package(dir, has)
        // ~/Work/Products/X stands on the shelf "Products"
        let shelf = parts.count >= 3 ? parts[1] : parts.count == 2 ? parts[0] : "Home"
        var times = [dir] + [".git/index", ".git/HEAD", "package.json", "index.html", "src", "app", "Sources", "sections"].map { dir + "/" + $0 }
        let log = home + "/.claude/projects/" + String(dir.unicodeScalars.map { CharacterSet.alphanumerics.contains($0) && $0.isASCII ? Character($0) : "-" })
        let claude = fm.fileExists(atPath: log); if claude { times.append(log) }
        let worked = times.compactMap { (try? fm.attributesOfItem(atPath: $0))?[.modificationDate] as? Date }.max() ?? .distantPast
        // "source" or "Theme" alone says nothing, so the folder above it goes in front
        var name = parts.last ?? dir
        if parts.count > 2, Self.vague.contains(name.lowercased()) { name = parts[parts.count - 2] + " " + name }
        return Book(path: dir, name: name, shelf: shelf, kind: kind, about: about(dir, has, pkg), run: Self.command(kind, has, pkg), worked: max(0, worked.timeIntervalSince1970 * 1000), claude: claude || known.contains(dir))
    }
    static let website = "python3 -m http.server"
    /// How to start it on this Mac. Shopify themes have none, because that would upload to a shop.
    static func command(_ kind: String, _ has: Set<String>, _ pkg: [String: Any]?) -> String? {
        if kind == "Laravel" { return "php artisan serve" }
        if kind == "Shopify theme" || kind == "Shopify app" { return nil }
        if let s = pkg?["scripts"] as? [String: String], let n = ["dev", "start"].first(where: { s[$0] != nil }), !(s[n] ?? "").contains("shopify") {
            let tool = has.contains("pnpm-lock.yaml") ? "pnpm" : has.contains("yarn.lock") ? "yarn" : has.contains("bun.lockb") || has.contains("bun.lock") ? "bun" : "npm"
            return (has.contains("node_modules") ? "" : tool + " install && ") + tool + " run " + n
        }
        return has.contains("index.html") ? website : nil
    }
    private func about(_ dir: String, _ has: Set<String>, _ pkg: [String: Any]?) -> String? {
        if let d = pkg?["description"] as? String, d.count > 8 { return String(d.prefix(160)) }
        guard let r = ["README.md", "readme.md", "Readme.md"].first(where: has.contains), let h = FileHandle(forReadingAtPath: dir + "/" + r) else { return nil }; defer { try? h.close() }
        let text = String(decoding: (try? h.read(upToCount: 4000)) ?? Data(), as: UTF8.self)
        return text.split(separator: "\n").map { $0.trimmingCharacters(in: .whitespaces) }.first { $0.count > 24 && !"#<![-|>*`=".contains($0.first!) }.map { String($0.replacingOccurrences(of: "**", with: "").replacingOccurrences(of: "`", with: "").replacingOccurrences(of: #"\[([^\]]*)\]\([^)]*\)"#, with: "$1", options: .regularExpression).prefix(160)) }
    }
}
