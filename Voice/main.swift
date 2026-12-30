import Foundation

// The voices of Agent Office: Kokoro, run on this Mac by sherpa-onnx. A program of its own, so all of its memory comes back when it ends.
// In: one JSON object a line, {"n": 1, "voice": 3, "speed": 1.0, "text": "Hello"}. Out: for each sentence n, the number of samples, then the samples (Int32, Int32, Float...). A count of 0 ends n.
let folder = URL(fileURLWithPath: CommandLine.arguments.dropFirst().first ?? ".")
struct Ask: Decodable { var n: Int32; var voice: Int32; var speed: Float; var text: String }
signal(SIGPIPE, SIG_DFL)
let output = dup(1); dup2(2, 1) // the engine may print; that must not end up between the samples
func send(_ d: Data) { d.withUnsafeBytes { b in var at = 0; while at < b.count { let k = write(output, b.baseAddress! + at, b.count - at); if k <= 0 { exit(1) }; at += k } } }

var keep: [UnsafeMutablePointer<CChar>] = []
func c(_ s: String) -> UnsafePointer<CChar> { let p = strdup(s)!; keep.append(p); return UnsafePointer(p) }
var cfg = SherpaOnnxOfflineTtsConfig()
cfg.model.kokoro.model = c(folder.appendingPathComponent("model.int8.onnx").path); cfg.model.kokoro.voices = c(folder.appendingPathComponent("voices.bin").path)
cfg.model.kokoro.tokens = c(folder.appendingPathComponent("tokens.txt").path); cfg.model.kokoro.length_scale = 1
cfg.model.kokoro.lexicon = c(folder.appendingPathComponent("lexicon-us-en.txt").path); cfg.model.kokoro.lang = c("en-us")
cfg.model.num_threads = 1; cfg.model.provider = c("cpu"); cfg.max_num_sentences = 1; cfg.silence_scale = 0.2 // one thread was the fastest and the coolest on an M3
if CommandLine.arguments.contains("--say") { // for tests: shows the sounds and makes none
    for b in [false, true] { if let p = Phonemes(folder: folder, british: b) { FileHandle.standardError.write(Data((p.sentences(CommandLine.arguments.last!).joined(separator: " | ") + "\n").utf8)) } }; exit(0)
}
guard let tts = SherpaOnnxCreateOfflineTts(&cfg) else { exit(2) }
var books: [Bool: Phonemes] = [:]
while let line = readLine() {
    guard let a = try? JSONDecoder().decode(Ask.self, from: Data(line.utf8)) else { continue }
    let british = (20...27).contains(a.voice); if books[british] == nil { books[british] = Phonemes(folder: folder, british: british) }
    for s in books[british]?.sentences(a.text) ?? [] {
        let points = s.unicodeScalars.map { Int32($0.value) }, len = [Int32(points.count)]
        points.withUnsafeBufferPointer { p in len.withUnsafeBufferPointer { l in
            var g = SherpaOnnxGenerationConfig(); g.sid = a.voice; g.speed = a.speed; g.silence_scale = 0.2; g.phoneme_codepoints = p.baseAddress; g.phoneme_codepoints_lens = l.baseAddress; g.phoneme_codepoints_num_sentences = 1
            guard let out = SherpaOnnxOfflineTtsGenerateWithConfig(tts, "", &g, nil, nil) else { return }
            if out.pointee.n > 0, let f = out.pointee.samples { var d = Data(); withUnsafeBytes(of: a.n) { d.append(contentsOf: $0) }; withUnsafeBytes(of: out.pointee.n) { d.append(contentsOf: $0) }; d.append(UnsafeBufferPointer(start: f, count: Int(out.pointee.n))); send(d) }
            SherpaOnnxDestroyOfflineTtsGeneratedAudio(out)
        } }
    }
    var end = Data(); withUnsafeBytes(of: a.n) { end.append(contentsOf: $0) }; end.append(contentsOf: [0, 0, 0, 0]); send(end)
}
