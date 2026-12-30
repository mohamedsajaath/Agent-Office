import AVFoundation

/// Reads speech bubbles aloud. The natural voices are made on this Mac by a helper program (see Voice/), with no internet.
/// The helper starts when somebody speaks and ends after a quiet minute, which gives its memory back.
/// The voices that come with macOS take over while the Mac is hot or out of memory, or when the voice files are missing.
final class Speaker {
    /// 24 voices for agents, women and men in turn, then the one HR has. The numbers are Kokoro's own.
    static let cast: [Int32] = [3, 16, 2, 14, 21, 26, 9, 18, 1, 25, 5, 13, 7, 15, 20, 24, 4, 12, 23, 27, 0, 17, 8, 11, 22]
    private struct Line { let n: Int32, text: String, voice: Int, at: Date }
    private let engine = AVAudioEngine(), player = AVAudioPlayerNode(), format = AVAudioFormat(standardFormatWithSampleRate: 24000, channels: 1)!
    private var helper: Process?, input: FileHandle?, queue: [Line] = [], now: Line?, playing = 0, made = false, count: Int32 = 0, quiet: Timer?, broken = 0, wired = false
    private var bytes = Data()
    /// For --voice-test: silent, and says what happens.
    var quietTest = false, log: (String) -> Void = { _ in }
    var helperPid: Int32? { helper?.processIdentifier }
    /// True when the Mac has better things to do than making voices.
    var busy: () -> Bool = { false }
    private let program = Bundle.main.bundleURL.appendingPathComponent("Contents/Helpers/AgentVoice"), files = Bundle.main.resourceURL?.appendingPathComponent("Voices")
    private var natural: Bool { broken < 3 && !busy() && FileManager.default.isExecutableFile(atPath: program.path) && files.map { FileManager.default.fileExists(atPath: $0.appendingPathComponent("model.int8.onnx").path) } == true }

    func say(_ text: String, voice n: Int) {
        guard natural else { return plain(text, n) }
        guard queue.count < 2 else { return } // a bubble that is long gone is not read out
        count &+= 1; queue.append(Line(n: count, text: String(text.prefix(240)), voice: n, at: Date())); next()
    }
    func hush() { queue = []; now = nil; playing = 0; if wired { player.stop() }; waiting = 0; synth.stopSpeaking(at: .word) }
    func quit() { hush(); stopHelper() }

    private func next() {
        guard now == nil else { return }
        while let l = queue.first, -l.at.timeIntervalSinceNow > 9 { _ = l; queue.removeFirst() }
        guard !queue.isEmpty else { return rest() }
        quiet?.invalidate(); let l = queue.removeFirst(); if helper == nil { start() }
        guard let input, let d = try? JSONSerialization.data(withJSONObject: ["n": Int(l.n), "voice": Int(Self.cast[l.voice % Self.cast.count]), "speed": [1.05, 1.1, 1.0][l.voice % 3], "text": l.text]) else { return plain(l.text, l.voice) }
        now = l; made = false; playing = 0
        do { try input.write(contentsOf: d + Data("\n".utf8)) } catch { now = nil; plain(l.text, l.voice) }
    }
    private func rest() { quiet?.invalidate(); quiet = Timer.scheduledTimer(withTimeInterval: quietTest ? 4 : 60, repeats: false) { [weak self] _ in self?.stopHelper() } }
    private func stopHelper() { let p = helper; helper = nil; try? input?.close(); input = nil; bytes = Data(); if wired { engine.pause() }; if p?.isRunning == true { p?.terminate() } }

    private func start() {
        guard let files else { return }
        let p = Process(), i = Pipe(), o = Pipe(); p.executableURL = program; p.arguments = [files.path]; p.standardInput = i; p.standardOutput = o; p.standardError = FileHandle.nullDevice; p.qualityOfService = .userInitiated
        signal(SIGPIPE, SIG_IGN); bytes = Data()
        o.fileHandleForReading.readabilityHandler = { [weak self, weak p] h in let d = h.availableData; if d.isEmpty { h.readabilityHandler = nil; return }; DispatchQueue.main.async { if let self, self.helper === p { self.bytes.append(d); self.unpack() } } }
        p.terminationHandler = { [weak self] p in DispatchQueue.main.async { guard let self, self.helper === p else { return }; self.broken += 1; self.helper = nil; self.input = nil; if let l = self.now { self.now = nil; self.plain(l.text, l.voice) } } } // it ended by itself
        do { try p.run(); helper = p; input = i.fileHandleForWriting } catch { broken = 3 }
    }
    /// Each sentence: the line it belongs to, the number of samples, the samples. No samples means that the line is complete.
    private func unpack() {
        while bytes.count >= 8 {
            let head = bytes.prefix(8).withUnsafeBytes { ($0.loadUnaligned(as: Int32.self), $0.loadUnaligned(fromByteOffset: 4, as: Int32.self)) }, n = Int(head.1), size = 8 + n * 4
            guard n >= 0, n < 24000 * 120 else { return stopHelper() }; if bytes.count < size { return }
            let sound = Data(bytes.dropFirst(8).prefix(n * 4)); bytes = Data(bytes.dropFirst(size))
            guard head.0 == now?.n else { continue } // hushed in the meantime
            if n == 0 { made = true; broken = 0; finish() } else { play(sound, n) }
        }
    }
    private func play(_ d: Data, _ n: Int) {
        guard let b = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(n)), let to = b.floatChannelData?[0] else { return }
        b.frameLength = AVAudioFrameCount(n); d.withUnsafeBytes { to.update(from: $0.bindMemory(to: Float.self).baseAddress!, count: n) }
        if !wired { engine.attach(player); engine.connect(player, to: engine.mainMixerNode, format: format); player.volume = quietTest ? 0 : 0.85; wired = true }
        if !engine.isRunning { do { try engine.start() } catch { return } }
        let line = now?.n; playing += 1; log(String(format: "playing %.1f s", Double(n) / 24000))
        player.scheduleBuffer(b, completionCallbackType: .dataPlayedBack) { [weak self] _ in DispatchQueue.main.async { guard let self, self.now?.n == line else { return }; self.playing -= 1; self.finish() } }
        player.play()
    }
    private func finish() { if made, playing <= 0 { log("line done"); now = nil; next() } }

    // MARK: The voices that come with macOS

    private let synth = AVSpeechSynthesizer()
    private var waiting = 0
    // Natural voices only; the joke voices (bells, robots, whispers) would be tiring all day.
    private static let jokes: Set<String> = ["Albert", "Bad News", "Bahh", "Bells", "Boing", "Bubbles", "Cellos", "Good News", "Jester", "Organ", "Superstar", "Trinoids", "Whisper", "Wobble", "Zarvox"]
    static let voices: [AVSpeechSynthesisVoice] = {
        var seen = Set<String>()
        return AVSpeechSynthesisVoice.speechVoices().filter { v in
            v.language.hasPrefix("en") && !jokes.contains { v.name.hasPrefix($0) } && seen.insert(v.name + v.language).inserted
        }.sorted { ($0.name, $0.language) < ($1.name, $1.language) }
    }()
    private func plain(_ text: String, _ n: Int) {
        log("macOS voice"); if quietTest { return }
        guard !Self.voices.isEmpty, waiting < 2 || !synth.isSpeaking else { return }
        if !synth.isSpeaking { waiting = 0 }
        waiting += 1
        let u = AVSpeechUtterance(string: String(text.prefix(240))), v = Self.voices
        u.voice = v[n % v.count]; u.pitchMultiplier = [1, 0.86, 1.16][(n / v.count + n / 8) % 3]; u.rate = AVSpeechUtteranceDefaultSpeechRate * [1.04, 1.1, 0.98][n % 3]; u.volume = 0.8
        synth.speak(u)
    }
}
