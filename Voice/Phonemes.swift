import Foundation

/// Turns English text into the sounds the voice model knows. The model's own dictionary skips every word it lacks
/// (numbers, most plurals, names), so those are worked out here.
final class Phonemes {
    private let words: Data, british: Bool
    private var known: [String: String?] = [:]
    init?(folder: URL, british: Bool) {
        guard let d = try? Data(contentsOf: folder.appendingPathComponent(british ? "lexicon-gb-en.txt" : "lexicon-us-en.txt"), options: .mappedIfSafe) else { return nil }
        words = d; self.british = british
    }

    // Words said differently from how the dictionary lists them, and words of this trade
    private static let mine: [String: String] = [
        "a": "ɐ", "an": "ɐn", "vs": "vˈɜɹsəs", "ok": "ˌOkˈA", "github": "ɡˈɪthˌʌb", "laravel": "lˈɛɹəvˌɛl", "sajaath": "sˈɑʤɑθ", "nginx": "ˈɛnʤɪn ˈɛks", "sql": "sˈikwəl", "mysql": "mˌI sˈikwəl", "json": "ʤˈAsən",
        "npm": "ˌɛnpˌiˈɛm", "async": "ˈAsˌɪŋk", "regex": "ɹˈɛʤˌɛks", "repo": "ɹˈipO", "repos": "ɹˈipOz", "config": "kˈɑnfɪɡ", "auth": "ˈɔθ", "admin": "ˈædmˌɪn", "env": "ˈɛnv", "vite": "vˈit", "vue": "vjˈu", "shopify": "ʃˈɑpəfˌI",
        "wordpress": "wˈɜɹdpɹˌɛs", "todo": "tədˈu", "dmg": "dˌiˌɛmʤˈi", "codex": "kˈOdˌɛks", "gui": "ɡˈui", "ui": "jˌuˈI", "ux": "jˌuˈɛks", "ios": "ˌIˌOˈɛs", "kubernetes": "kˌubəɹnˈɛtiz", "postgres": "pˈOstɡɹˌɛs", "dev": "dˈɛv", "localhost": "lˈOkəlhˌOst",
        "css": "sˌiˌɛsˈɛs", "html": "ˌAʧtˌiˌɛmˈɛl", "php": "pˌiˌAʧpˈi", "api": "ˌApˌiˈI", "apis": "ˌApˌiˈIz", "pdf": "pˌidˌiˈɛf", "url": "jˌuˌɑɹˈɛl", "hr": "ˌAʧˈɑɹ", "id": "ˌIdˈi"]
    private static let letters: [Character: String] = ["a": "ˈA", "b": "bˈi", "c": "sˈi", "d": "dˈi", "e": "ˈi", "f": "ˈɛf", "g": "ʤˈi", "h": "ˈAʧ", "i": "ˈI", "j": "ʤˈA", "k": "kˈA", "l": "ˈɛl", "m": "ˈɛm", "n": "ˈɛn", "o": "ˈO", "p": "pˈi", "q": "kjˈu", "r": "ˈɑɹ", "s": "ˈɛs", "t": "tˈi", "u": "jˈu", "v": "vˈi", "w": "dˈʌbəljˌu", "x": "ˈɛks", "y": "wˈI", "z": "zˈi"]
    // How letters usually sound, longest first, for names nobody has listed
    private static let sounds: [(String, String)] = [("tion", "ʃən"), ("ight", "It"), ("sch", "sk"), ("tch", "ʧ"), ("igh", "I"), ("aa", "ɑ"), ("ai", "A"), ("ay", "A"), ("au", "ɔ"), ("aw", "ɔ"), ("ch", "ʧ"), ("ck", "k"), ("ea", "i"), ("ee", "i"), ("er", "əɹ"), ("ew", "u"), ("ey", "i"), ("gh", "ɡ"), ("ie", "i"), ("kh", "k"), ("kn", "n"), ("ng", "ŋ"), ("oa", "O"), ("oo", "u"), ("ou", "W"), ("ow", "O"), ("oy", "Y"), ("oi", "Y"), ("ph", "f"), ("qu", "kw"), ("sh", "ʃ"), ("th", "θ"), ("wh", "w"), ("wr", "ɹ"), ("zh", "ʒ"),
        ("a", "æ"), ("b", "b"), ("c", "k"), ("d", "d"), ("e", "ɛ"), ("f", "f"), ("g", "ɡ"), ("h", "h"), ("i", "ɪ"), ("j", "ʤ"), ("k", "k"), ("l", "l"), ("m", "m"), ("n", "n"), ("o", "ɑ"), ("p", "p"), ("q", "k"), ("r", "ɹ"), ("s", "s"), ("t", "t"), ("u", "ʌ"), ("v", "v"), ("w", "w"), ("x", "ks"), ("y", "i"), ("z", "z")]
    private static let vowels = Set("AIOQWYaeiouæɐɑɒɔəɛɜɪʊʌᵻ")

    private func listed(_ w: String) -> String? {
        if let k = known[w] { return k }
        let key = Data("\n\(w) ".utf8); var out: String?
        if let r = words.range(of: key) { let end = words[r.upperBound...].firstIndex(of: 0x0A) ?? words.endIndex; out = String(decoding: words[r.upperBound..<end], as: UTF8.self).filter { !$0.isWhitespace } }
        known[w] = out; return out
    }
    private func plural(_ base: String) -> String { base + (base.last.map { "szʃʒʧʤ".contains($0) } == true ? "ᵻz" : base.last.map { "ptkfθ".contains($0) } == true ? "s" : "z") }
    private func past(_ base: String) -> String { base + (base.last.map { "td".contains($0) } == true ? "ᵻd" : base.last.map { "pkfθsʃʧ".contains($0) } == true ? "t" : "d") }
    /// A listed word, or one with an ordinary ending: plurals, -ed, -ing, -er, 's.
    private func plain(_ w: String) -> String? {
        if let m = Self.mine[w] ?? listed(w) { return m }
        func base(_ n: Int) -> String? { // tries the stem as it is, with its e back, and without a doubled letter
            let s = String(w.dropLast(n)); guard s.count > 2 else { return nil }
            return Self.mine[s] ?? listed(s) ?? listed(s + "e") ?? (s.last == s.dropLast().last ? listed(String(s.dropLast())) : nil) ?? (s.last == "i" ? listed(s.dropLast() + "y") : nil)
        }
        if w.hasSuffix("'s"), let b = Self.mine[String(w.dropLast(2))] ?? listed(String(w.dropLast(2))) { return plural(b) }
        if w.hasSuffix("s"), !w.hasSuffix("ss"), let b = Self.mine[String(w.dropLast())] ?? listed(String(w.dropLast())) { return plural(b) }
        if w.hasSuffix("es"), let b = base(2) { return plural(b) }
        if w.hasSuffix("ed"), let b = base(2) { return past(b) }
        if w.hasSuffix("ing"), let b = base(3) { return b + "ɪŋ" }
        if w.hasSuffix("er"), let b = base(2) { return b + "əɹ" }
        if w.hasSuffix("ly"), let b = base(2) { return b + "li" }
        return nil
    }
    func word(_ raw: String) -> String {
        let w = raw.lowercased(), shout = raw.count > 1 && raw.count < 5 && raw == raw.uppercased()
        if let m = Self.mine[w] { return m }
        if shout, w.allSatisfy({ Self.letters[$0] != nil }), listed(w) == nil || !w.contains(where: { "aeiouy".contains($0) }) { return spell(w) }
        if let p = plain(w) { return p }
        let c = Array(w.filter { Self.letters[$0] != nil }); if c.isEmpty { return "" }
        if !c.contains(where: { "aeiouy".contains($0) }) { return spell(String(c)) }
        if c.count > 4 { for i in (2...(c.count - 3)).reversed() { // two words in one: webhook, aistore
            let a = String(c[..<i]), b = String(c[i...]); if i == 2, !["ai", "my", "go", "up", "on", "re", "un"].contains(a) { continue }
            if let x = plain(a), let y = plain(b) { return x + y.replacingOccurrences(of: "ˈ", with: "ˌ") }
        } }
        var out = "", i = 0, stressed = false
        while i < c.count {
            if i > 0, i == c.count - 1, c[i] == "e" { break } // a silent e
            if i > 0, c[i] == c[i - 1], !"aeo".contains(c[i]) { i += 1; continue }
            let (k, v) = Self.sounds.first { String(c[i..<min(c.count, i + $0.0.count)]) == $0.0 } ?? (String(c[i]), "")
            if !stressed, v.first.map({ Self.vowels.contains($0) }) == true { out += "ˈ"; stressed = true }
            out += i + k.count == c.count && k == "a" ? "ə" : i + k.count == c.count && k == "o" ? "O" : v; i += k.count
        }
        return out
    }
    private func spell(_ w: String) -> String { w.compactMap { Self.letters[$0] }.joined() }

    private static func swap(_ s: String, _ pattern: String, _ f: ([String]) -> String) -> String {
        let r = try! NSRegularExpression(pattern: pattern), n = s as NSString; var out = "", at = 0
        for m in r.matches(in: s, range: NSRange(location: 0, length: n.length)) {
            out += n.substring(with: NSRange(location: at, length: m.range.location - at)); at = m.range.location + m.range.length
            out += f((0..<m.numberOfRanges).map { m.range(at: $0).location == NSNotFound ? "" : n.substring(with: m.range(at: $0)) })
        }
        return out + n.substring(from: at)
    }
    private static let speller: NumberFormatter = { let f = NumberFormatter(); f.numberStyle = .spellOut; f.locale = Locale(identifier: "en_US"); return f }()
    static func number(_ s: String) -> String {
        let p = s.split(separator: ".", omittingEmptySubsequences: false); guard let n = Int(p[0]), p[0].count < 13 else { return s.map { $0 == "." ? "point" : number(String($0)) }.joined(separator: " ") }
        return (speller.string(from: NSNumber(value: n)) ?? "").replacingOccurrences(of: "-", with: " ") + p.dropFirst().map { " point " + $0.compactMap { Int(String($0)) }.map { speller.string(from: NSNumber(value: $0)) ?? "" }.joined(separator: " ") }.joined()
    }
    /// Written text as it is said: "68°C" becomes "sixty eight degrees".
    static func spoken(_ t: String) -> String {
        var s = t.replacingOccurrences(of: "’", with: "'").replacingOccurrences(of: "–", with: ", ").replacingOccurrences(of: "—", with: ", ")
        s = swap(s, #"https?://\S+"#) { _ in "a link" }
        s = swap(s, #"(\d),(\d{3})"#) { $0[1] + $0[2] }
        s = swap(s, #"\$(\d+(?:\.\d+)?)"#) { $0[1] + " dollars" }
        s = swap(s, #"(\d+):(\d\d)\b"#) { $0[1] + ($0[2] == "00" ? " o'clock" : " " + ($0[2].hasPrefix("0") ? "oh " : "") + String(Int($0[2]) ?? 0)) }
        s = swap(s, #"(\d)\s?°\s?[CF]?"#) { $0[1] + " degrees " }; s = swap(s, #"(\d)\s?%"#) { $0[1] + " percent" }
        s = swap(s, #"(\d)([kKM])\b"#) { $0[1] + ($0[2] == "M" ? " million" : " thousand") }
        s = swap(s, #"(\d)(GB|MB|KB|ms)\b"#) { $0[1] + " " + ["GB": "gigabytes", "MB": "megabytes", "KB": "kilobytes", "ms": "milliseconds"][$0[2]]! }
        s = swap(s, #"([a-z])([A-Z][a-z])"#) { $0[1] + " " + $0[2] }
        s = swap(s, #"\d+(?:\.\d+)*"#) { " " + number($0[0]) + " " }
        for (a, b) in [("&", " and "), ("+", " plus "), ("@", " at "), ("=", " equals ")] { s = s.replacingOccurrences(of: a, with: b) }
        return s
    }
    /// One entry for each sentence, so that the first can play while the rest are made.
    func sentences(_ text: String) -> [String] {
        var parts: [(String, Bool)] = [], out: [String] = [], w = "" // (word or mark, is a word)
        func flush() { let t = w.trimmingCharacters(in: CharacterSet(charactersIn: "'")); if !t.isEmpty { parts.append((t, true)) }; w = "" }
        for c in Self.spoken(text) + "\n" { if c.isLetter || c == "'" { w.append(c) } else { flush(); if ".,!?;:…\n".contains(c) { parts.append((c == "\n" ? "." : String(c), false)) } } }
        var line = ""
        for (i, p) in parts.enumerated() {
            if !p.1 { if line.isEmpty || ".,!?;:…".contains(line.last!) { continue }; line += p.0; if ".!?".contains(p.0) { out.append(line); line = "" }; continue }
            var s = word(p.0); let next = i + 1 < parts.count && parts[i + 1].1 ? word(parts[i + 1].0).first { $0 != "ˈ" && $0 != "ˌ" } : nil, open = next.map { Self.vowels.contains($0) } ?? false
            if p.0.lowercased() == "the" { s = open ? "ði" : "ðə" } else if p.0.lowercased() == "to", next != nil { s = open ? "tʊ" : "tə" }
            if british { s = s.replacingOccurrences(of: "O", with: "Q") }
            if !s.isEmpty { line += (line.isEmpty ? "" : " ") + s }
        }
        return out.filter { $0.contains(where: \.isLetter) }
    }
}
