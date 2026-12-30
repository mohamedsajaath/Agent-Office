import Cocoa
import WebKit
import ScreenCaptureKit

// Developer options: --dump prints one scan as JSON. --fixture <file> shows saved data.
// --save <file> keeps the office's own save there. Without it, --fixture and other tests save nothing.
// --menu-test prints the menu bar item. --hidden-test reports what the page is told when it is covered.
// --snapshot <png> [--size WxH] [--after seconds] saves a picture of the window and quits.
let args = CommandLine.arguments
func option(_ n: String) -> String? {
    args.firstIndex(of: n).flatMap { $0 + 1 < args.count ? args[$0 + 1] : nil }
}

if args.contains("--dump") {
    let enc = JSONEncoder(); enc.outputFormatting = [.prettyPrinted, .sortedKeys, .withoutEscapingSlashes]
    let scanner = Scanner(home: option("--home") ?? NSHomeDirectory())
    scanner.finishCounting()
    print(String(decoding: try! enc.encode(scanner.scan()), as: UTF8.self))
    exit(0)
}
if args.contains("--library") { // prints the project library
    let enc = JSONEncoder(); enc.outputFormatting = [.prettyPrinted, .withoutEscapingSlashes]
    print(String(decoding: try! enc.encode(Library(home: option("--home") ?? NSHomeDirectory()).books()), as: UTF8.self)); exit(0)
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var web: WKWebView!
    private let queue = DispatchQueue(label: "scanner", qos: .utility)
    private let scanner = Scanner()
    private var timer: Timer?
    private var scanning = false
    private var paths = Set<String>()
    private var ports = Set<Int>()
    private var pids: [String: Int32] = [:]
    private var logs: [String: String] = [:]
    private var agents: [String: Agent] = [:]
    private var fetched: Double?
    private var clock = PauseClock()
    private var held = Set<String>()    // agents the schedule paused
    private var books: [String: Book] = [:]
    private var chatting: String?       // the conversation on screen
    private var deskScreen: DeskScreen?
    private var strained = false        // hot, or out of memory
    private lazy var speaker = Speaker()
    private lazy var hr = HRDesk(off: testing)
    private let chat = ChatDesk(), pauser = Pauser(), refresher = LimitRefresher()
    /// Tests must not ask for permission, add a menu bar item or touch the real save.
    private let testing = ["--fixture", "--snapshot", "--press-port", "--walk-test", "--menu-test", "--hidden-test", "--voice-test", "--screen-test"].contains { args.contains($0) }
    private lazy var save = SaveFile(path: option("--save"), off: testing)
    private lazy var notifier: Notifier? = testing ? nil : Notifier()
    private lazy var menuBar = MenuBarItem(notifier: notifier)
    private var alerter = Alerter()
    private var ready = false        // the page has loaded and has its save
    private var toShow: String?      // agent to go to once it is
    private var told: (hidden: Bool, saving: Bool)?
    private var awake: NSObjectProtocol?

    /// Speaks at volume 0 and prints what happened, then waits for the helper to end by itself.
    private func voiceTest() {
        let t = Date(), s = speaker; setvbuf(stdout, nil, _IONBF, 0); s.quietTest = true; s.log = { print(String(format: "%5.1f ", -t.timeIntervalSinceNow) + $0) }
        s.busy = { true }; s.say("Too hot", voice: 0); s.busy = { false }
        s.say("Morning! The checkout page is 80% done.", voice: 0); s.say("HR here. Two agents want a word.", voice: 24); s.say("One line too many, for now.", voice: 1); s.say("This one is dropped.", voice: 2)
        DispatchQueue.main.asyncAfter(deadline: .now() + 11) { s.log("hush in the middle"); s.say("A long line that will be cut off, because somebody pressed the button.", voice: 3); DispatchQueue.main.asyncAfter(deadline: .now() + 1) { s.hush(); s.say("Bye!", voice: 3) } }
        for k in [6.0, 14, 24] { DispatchQueue.main.asyncAfter(deadline: .now() + k) { s.log("helper " + (s.helperPid.map { (Shell.read("/bin/ps", ["-o", "rss=", "-p", "\($0)"]) ?? "").trimmingCharacters(in: .whitespacesAndNewlines) + " KB" } ?? "has ended")); if k == 24 { exit(0) } } }
    }

    func applicationDidFinishLaunching(_ n: Notification) {
        if args.contains("--voice-test") { return voiceTest() }
        buildMenu()
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(self, name: "office")
        cfg.mediaTypesRequiringUserActionForPlayback = [] // the meeting bell may ring without a click
        chat.changed = { [weak self] id in self?.tellChat(id) }
        chat.moved = { [weak self] old, new in guard let self else { return }; if self.chatting == old { self.chatting = new; self.tell("chatMoved", ["from": old, "to": new]) }; self.tellThreads() }
        speaker.busy = { [weak self] in self?.strained ?? false }
        if !testing {
            pauser.wakeAll() // anything left paused by a crash
            if let r = UserDefaults.standard.data(forKey: "pauseRules").flatMap({ try? JSONDecoder().decode(PauseRules.self, from: $0) }) { clock.rules = r }
        }
        var size = NSSize(width: 1360, height: 860)
        if let s = option("--size")?.split(separator: "x").compactMap({ Double($0) }), s.count == 2 {
            size = NSSize(width: s[0], height: s[1])
        }
        web = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: cfg)
        web.navigationDelegate = self
        window = NSWindow(contentRect: web.frame, styleMask: [.titled, .closable, .miniaturizable, .resizable],
                          backing: .buffered, defer: false)
        window.title = "Agent Office"
        window.minSize = NSSize(width: 760, height: 520)
        window.backgroundColor = NSColor(red: 0.051, green: 0.051, blue: 0.047, alpha: 1)
        window.titlebarAppearsTransparent = true
        window.appearance = NSAppearance(named: .darkAqua)
        window.contentView = web
        window.isReleasedWhenClosed = false
        window.center()
        if option("--snapshot") == nil { window.setFrameAutosaveName("Office") }
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        let page = Bundle.main.url(forResource: "office", withExtension: "html")!
        window.makeFirstResponder(web)
        menuBar.openOffice = { [weak self] in self?.showWindow() }
        menuBar.openAgent = { [weak self] in self?.show(agent: $0) }
        menuBar.pauseAll = { [weak self] in self?.pause("all", $0) }
        notifier?.onClick = { [weak self] in self?.show(agent: $0) }
        notifier?.start()
        if !testing {
            menuBar.show()
            // Without this, macOS slows the app when it is out of sight and alerts come late. The Mac can still sleep.
            awake = ProcessInfo.processInfo.beginActivity(options: .userInitiatedAllowingIdleSystemSleep, reason: "Watching for agents that need you")
        }
        for (name, from) in [(NSWindow.didChangeOcclusionStateNotification, window as Any?), (.NSProcessInfoPowerStateDidChange, nil)] {
            NotificationCenter.default.addObserver(self, selector: #selector(powerChanged), name: name, object: from)
        }
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
        ready = false
        w.callAsyncJavaScript("window.office.restore?.(data)", arguments: ["data": save.load()], in: nil, in: .page) { [weak self] r in
            if case .failure(let e) = r { NSLog("Restoring the office failed: \(e)") }
            guard let self else { return }
            self.ready = true; self.told = nil; self.tellPower(); self.refresh(); self.tell("hr", json: self.hr.state)
            if let a = self.toShow { self.toShow = nil; self.show(agent: a) }
        }
        if let p = option("--press-port").flatMap(Int.init) { // for tests: presses the port button and prints the address
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { w.evaluateJavaScript("document.querySelector('[data-port=\"\(p)\"]').click()") }
        }
        if args.contains("--screen-test") { DispatchQueue.main.asyncAfter(deadline: .now() + 3) { self.screenTest() } }
        if args.contains("--menu-test") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                let m = NSMenu(); self.menuBar.fill(m); print("[\(self.menuBar.title())]")
                for i in m.items { print(i.isSeparatorItem ? "---" : (i.state == .on ? "✓ " : "  ") + i.title); i.submenu?.items.forEach { print("     ", $0.state == .on ? "✓" : " ", $0.title) } }
                exit(0)
            }
        }
        if args.contains("--hidden-test") {
            let stay = Double(option("--hidden-test") ?? "") ?? 2 // how long it stays closed, to measure it
            let say = { (t: String) in print(t, "| told page:", self.told.map { "hidden \($0.hidden), saving \($0.saving)" } ?? "nothing", "| scan every", self.timer?.timeInterval ?? 0, "s") }
            DispatchQueue.main.asyncAfter(deadline: .now() + 2) { say("open"); self.window.orderOut(nil) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 2 + stay) { say("closed"); self.showWindow() }
            DispatchQueue.main.asyncAfter(deadline: .now() + 4 + stay) { say("open again"); exit(0) }
        }
        if args.contains("--walk-test") { // holds the left arrow for a second through the window, as a real key press would
            func key(_ type: NSEvent.EventType) {
                let c = String(UnicodeScalar(NSLeftArrowFunctionKey)!)
                if let e = NSEvent.keyEvent(with: type, location: .zero, modifierFlags: [.function, .numericPad], timestamp: ProcessInfo.processInfo.systemUptime,
                                            windowNumber: window.windowNumber, context: nil, characters: c, charactersIgnoringModifiers: c, isARepeat: false, keyCode: 123) { window.sendEvent(e) }
            }
            let say = { w.evaluateJavaScript("['x ' + Math.round(office.you.x), 'seated ' + office.you.seated, 'focus ' + document.hasFocus(), document.visibilityState, 'last frame ' + Math.round(performance.now() - last) + ' ms ago', 'held ' + [...held]].join(', ')") { r, _ in print("you:", r ?? "?", "| key window:", self.window.isKeyWindow, "visible:", self.window.occlusionState.contains(.visible)) } }
            DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { say(); key(.keyDown) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 3.5) { key(.keyUp); say() }
        }
        if let out = option("--snapshot") {
            DispatchQueue.main.asyncAfter(deadline: .now() + (Double(option("--after") ?? "") ?? 5)) { self.snapshot(out) }
        }
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { ready = false; w.reload() }

    // MARK: Out of sight

    @objc private func powerChanged() { DispatchQueue.main.async { self.tellPower() } } // may arrive on another thread
    private func tellPower() {
        let hidden = !window.occlusionState.contains(.visible), saving = ProcessInfo.processInfo.isLowPowerModeEnabled
        if let told, told == (hidden, saving) { return }
        let shown = told?.hidden == true && !hidden
        told = (hidden, saving)
        let every = hidden ? 5.0 : saving ? 4 : 2
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: every, repeats: true) { [weak self] _ in self?.refresh() }
        timer?.tolerance = every / 5
        guard ready else { return }
        web.callAsyncJavaScript("window.office.power?.(hidden, saving)", arguments: ["hidden": hidden, "saving": saving], in: nil, in: .page)
        if shown { refresh() }
    }

    private func showWindow() {
        if window.isMiniaturized { window.deminiaturize(nil) }
        NSApp.activate(ignoringOtherApps: true); window.makeKeyAndOrderFront(nil)
    }
    private func show(agent id: String) {
        showWindow()
        guard ready else { toShow = id; return }
        web.callAsyncJavaScript("window.office.goto?.(id)", arguments: ["id": id], in: nil, in: .page)
    }
    private var inFront: Bool { NSApp.isActive && window.isKeyWindow && window.occlusionState.contains(.visible) }

    private func refresh() {
        if scanning { return }
        scanning = true
        queue.async {
            var snap: Snapshot
            if let f = option("--fixture"), let d = FileManager.default.contents(atPath: f),
               let s = try? JSONDecoder().decode(Snapshot.self, from: d) { snap = s } else { snap = self.scanner.scan() }
            let pids = self.scanner.pids, logs = self.scanner.logs, holders = self.scanner.holders, names = Dictionary(snap.projects.map { ($0.id, $0.name) }, uniquingKeysWith: { a, _ in a })
            let news = self.testing ? [] : self.hr.collect(logs, Dictionary(snap.agents.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a }), projects: names)
            DispatchQueue.main.async {
                self.scanning = false
                self.pids = pids; self.logs = logs; self.strained = (snap.machine?.memLevel ?? 0) >= 2 || (snap.heat?.chip ?? 0) >= 90
                self.chat.holders = holders; self.chat.working = Set(snap.agents.filter { $0.status != "idle" }.map { $0.parent ?? $0.id }); self.chat.deliver(); self.agents = Dictionary(snap.agents.map { ($0.id, $0) }, uniquingKeysWith: { a, _ in a }); self.fetched = snap.usage?.fetched
                if !self.testing, self.clock.rules.limit != nil || self.told.map({ !$0.hidden && !$0.saving }) ?? false, (snap.heat?.level ?? 0) < 2, snap.agents.contains(where: { $0.tool == "Claude" && $0.status == "working" }) { self.refresher.refresh(fetched: self.fetched, asked: false) {} }
                if let c = self.chatting { self.tellChat(c) }
                if !news.isEmpty { self.hrArrived(news) }
                if !self.testing { self.followRules(snap); snap.pause = self.clock.state() }
                if let p = self.save.problem { snap.issues = (snap.issues ?? []) + [p] }
                let json = String(decoding: (try? JSONEncoder().encode(snap)) ?? Data("null".utf8), as: UTF8.self)
                self.menuBar.update(snap, names: self.save.names)
                let alerts = self.alerter.feed(snap, names: self.save.names)
                if !self.inFront { for a in alerts where Notifier.isOn(a.kind) { self.notifier?.send(a) } }
                self.notifier?.clear(waiting: Set(snap.agents.filter { $0.status == "waiting" }.map(\.id)))
                self.paths = Set(snap.projects.map(\.path))
                self.ports = Set(snap.projects.flatMap(\.servers).map(\.port))
                let waiting = snap.agents.filter { $0.status == "waiting" }.count
                NSApp.dockTile.badgeLabel = waiting > 0 ? "\(waiting)" : nil
                guard self.ready else { return }
                self.web.callAsyncJavaScript("window.office.update(JSON.parse(data))", arguments: ["data": json],
                                             in: nil, in: .page) { r in
                    if case .failure(let e) = r { NSLog("Office update failed: \(e)") }
                }
            }
        }
    }

    /// The page may only ask to show a project folder, or open a local server, that is in the current scan.
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        guard let d = m.body as? [String: String] else { return }
        if d["type"] == "reveal", let p = d["path"], paths.contains(p) {
            NSWorkspace.shared.activateFileViewerSelecting([URL(fileURLWithPath: p)])
        } else if d["type"] == "open", let port = Int(d["port"] ?? ""), ports.contains(port),
                  let url = URL(string: "http://localhost:\(port)") {
            if args.contains("--press-port") { print("would open \(url)"); return }
            NSWorkspace.shared.open(url)
        } else if d["type"] == "save", let j = d["json"] {
            save.store(j)
        } else if d["type"] == "speak", let t = d["text"], let v = Int(d["voice"] ?? ""), v >= 0 { speaker.say(t, voice: v)
        } else if d["type"] == "hush" { speaker.hush()
        } else if d["type"] == "limits" { refresher.refresh(fetched: fetched, asked: true) { [weak self] in self?.tell("limitsDone", [:]); self?.refresh() }
        } else if d["type"] == "pause" || d["type"] == "resume" { pause(d["id"] ?? "", d["type"] == "pause")
        } else if d["type"] == "rules" { setRules(d)
        } else if d["type"] == "hr" { hrAction(d)
        } else if d["type"] == "library" { openLibrary()
        } else if d["type"] == "book", let b = books[d["path"] ?? ""] { use(b, d["how"] ?? "")
        } else if d["type"] == "computer" { openComputer()
        } else if d["type"] == "chat" { chatAction(d) }
    }

    private func tell(_ name: String, _ arguments: [String: Any]) {
        guard ready else { return }
        web.callAsyncJavaScript("window.office.\(name)?.(\(arguments.keys.sorted().joined(separator: ", ")))", arguments: arguments, in: nil, in: .page)
    }
    private func tell<V: Encodable>(_ name: String, json v: V) { tell(name, ["data": String(decoding: (try? JSONEncoder().encode(v)) ?? Data("null".utf8), as: UTF8.self)]) }

    // MARK: Pausing. Helpers live inside their lead's process, so only a main session can be paused.

    private func pause(_ id: String, _ on: Bool) {
        guard !testing else { return }
        let who = id == "all" ? on ? busy() : agents.values.filter { $0.tool == "Claude" && $0.kind == "lead" && $0.paused == true }.map(\.id) : [id]
        let done = who.filter { freeze($0, on) }.count
        if !on { clock.skip(); held.subtract(who) }
        tell("pauseDone", ["count": done, "on": on, "tried": who.count]); refresh()
    }
    private func freeze(_ id: String, _ on: Bool) -> Bool { pids[id].map { pauser.set($0, paused: on) } ?? false }
    /// Main Claude sessions that are working, or whose helpers are.
    private func busy() -> [String] {
        let leads = Set(agents.values.filter { $0.status == "working" && $0.tool == "Claude" }.map { $0.parent ?? $0.id })
        return agents.values.filter { $0.kind == "lead" && $0.tool == "Claude" && $0.paused != true && leads.contains($0.id) }.map(\.id)
    }
    /// The leave time and the limit. Runs with every scan, also when the window is closed.
    private func followRules(_ s: Snapshot) {
        switch clock.feed(limits: s.usage?.limits ?? []) {
        case .hold(let why):
            let now = busy().filter { freeze($0, true) }; if now.isEmpty { return }
            if held.isEmpty { notifier?.note("Agents paused", "\(why). \(now.count) agent\(now.count == 1 ? "" : "s") stopped where \(now.count == 1 ? "it was" : "they were")") }
            held.formUnion(now)
        case .release(let why):
            let back = held.filter { id in pids[id].map { pauser.isMine($0) } ?? false }.filter { freeze($0, false) }; held = []
            if !back.isEmpty { notifier?.note("Agents are working again", "\(why). \(back.count) agent\(back.count == 1 ? "" : "s") carried on") }
        case .warn(let m): if !busy().isEmpty { notifier?.note("Agents pause in \(m) minute\(m == 1 ? "" : "s")", "Your leave time is near. Change it in Agent Office if you need longer") }
        case .nothing: break
        }
    }
    private func setRules(_ d: [String: String]) {
        let old = clock.rules
        var r = PauseRules(leave: d["leave"].flatMap { $0.isEmpty ? nil : $0 }, back: d["back"].flatMap { $0.isEmpty ? nil : $0 }, days: ["daily", "weekdays", "once"].first { $0 == d["days"] } ?? "daily",
                           limit: Double(d["limit"] ?? "").map { min(100, max(5, $0)) }, set: Date().timeIntervalSince1970)
        if r.leave == old.leave && r.back == old.back && r.days == old.days { r.set = old.set } // only the limit changed
        clock.rules = r; if !testing { UserDefaults.standard.set(try? JSONEncoder().encode(r), forKey: "pauseRules") }
        refresh()
    }

    // MARK: The computer on your desk

    private func openComputer() {
        if let s = deskScreen { return s.close() } // the same click closes it
        let s = DeskScreen(in: web); deskScreen = s; s.muted = testing; tell("computer", ["on": true])
        s.closed = { [weak self] in guard let self else { return }; self.deskScreen = nil; self.window.makeFirstResponder(self.web); self.tell("computer", ["on": false]) }
        s.youtube()
    }
    /// Plays a video without sound, photographs it, closes it, and prints what happened.
    private func screenTest() {
        func memory(_ p: Int32?) -> String { guard let p else { return "no page" }; let r = (Shell.read("/bin/ps", ["-o", "rss=", "-p", "\(p)"]) ?? "").trimmingCharacters(in: .whitespacesAndNewlines); return r.isEmpty ? "gone" : "\((Int(r) ?? 0) / 1024) MB" }
        var pid: Int32?; setvbuf(stdout, nil, _IONBF, 0); web.evaluateJavaScript("tellApp({type:'computer'})")
        func at(_ t: Double, _ f: @escaping () -> Void) { DispatchQueue.main.asyncAfter(deadline: .now() + t, execute: f) }
        at(6) { self.deskScreen?.check("location.host + ' | ' + document.title + ' | videos listed ' + document.querySelectorAll('ytd-rich-item-renderer').length") { print("home:", $0 ?? "nothing") } ; self.deskScreen?.open(DeskScreen.target(option("--screen-test") ?? "https://www.youtube.com/watch?v=aqz-KE-bpKQ", on: nil)!) }
        for k in [14.0, 17, 20] { at(k) { self.deskScreen?.check("(v=>v?document.title+' | at '+v.currentTime.toFixed(1)+' s, '+v.videoWidth+'x'+v.videoHeight+', paused '+v.paused+', muted '+v.muted:'no video')(document.querySelector('video'))") { print("video:", $0 ?? "nothing") } } }
        at(21) { pid = self.deskScreen?.pagePid; print("page uses", memory(pid)); self.deskScreen?.photo { i in if let t = i?.tiffRepresentation, let b = NSBitmapImageRep(data: t) { try? b.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: (option("--photo") ?? NSTemporaryDirectory() + "ao-screen.png"))); print("photo", (option("--photo") ?? NSTemporaryDirectory() + "ao-screen.png")) } } }
        at(23) { // the live picture, with this app's own window: that needs no permission and no choosing
            guard #available(macOS 14.4, *) else { return }
            SCShareableContent.getCurrentProcessShareableContent { c, e in DispatchQueue.main.async {
                guard let w = c?.windows.first(where: { $0.windowID == CGWindowID(self.window.windowNumber) }) else { return print("no window", e?.localizedDescription ?? "") }
                self.deskScreen?.show(SCContentFilter(desktopIndependentWindow: w), choosing: false)
            } }
        }
        at(27) { print("live picture:", self.deskScreen?.pictures ?? "none"); print("page after switching:", memory(pid)) }
        at(28) { self.web.evaluateJavaScript("deskOn") { r, _ in print("laptop lit:", r ?? "?") }; self.deskScreen?.close() }
        at(33) { self.web.evaluateJavaScript("deskOn") { r, _ in print("closed, laptop lit:", r ?? "?", "page:", memory(pid)); self.web.evaluateJavaScript("bots.size") { r, _ in print("office still alive:", r ?? "NO"); exit(0) } } }
    }

    // MARK: Conversations

    private func tellChat(_ id: String) { if id == chatting { tell("chat", json: chat.state(id)) } }
    private func folder(_ id: String) -> String? {
        if id.hasPrefix("new:") { let p = String(id.dropFirst(4)); return books[p] != nil || paths.contains(p) ? p : nil }
        if let a = agents[id], a.tool == "Claude", a.kind == "lead" { return a.project }
        return chat.thread(id)?.folder
    }
    private func tellThreads() { tell("chatList", json: chat.threads.filter { chat.has($0.id) }) }
    private func chatAction(_ d: [String: String]) {
        if d["how"] == "list" { return tellThreads() }
        guard let id = d["id"], let how = d["how"] else { return }
        switch how {
        case "open": chatting = id; tellChat(id)
        case "close": chatting = nil
        case "send": if let f = folder(id), let t = d["text"]?.trimmingCharacters(in: .whitespacesAndNewlines), !t.isEmpty { chat.send(id, folder: f, name: agents[id].map { save.names[id] ?? $0.name } ?? chat.thread(id)?.name ?? "Claude session", text: t, edits: d["edits"] == "yes", hr: hr.isOn, way: d["way"] ?? "same") }
        case "stop": chat.stop(id)
        case "link": if let u = URL(string: d["url"] ?? ""), ["https", "http"].contains(u.scheme?.lowercased() ?? "") { NSWorkspace.shared.open(u) }
        case "copy": NSPasteboard.general.clearContents(); NSPasteboard.general.setString(d["text"] ?? "", forType: .string)
        case "claude": // the original can only be written to in its own app, so the text goes on the clipboard
            if let t = d["text"], !t.isEmpty { NSPasteboard.general.clearContents(); NSPasteboard.general.setString(t, forType: .string) }
            if let u = NSWorkspace.shared.urlForApplication(withBundleIdentifier: "com.anthropic.claudefordesktop") { NSWorkspace.shared.openApplication(at: u, configuration: NSWorkspace.OpenConfiguration()) }
        default: break
        }
    }

    // MARK: HR

    private func hrArrived(_ n: [HRNote]) {
        tell("hr", json: hr.state); guard !inFront, let one = n.last else { return }
        let verb = ["complaint": "has a complaint", "request": "asks for something", "idea": "has an idea"][one.kind] ?? "wrote"
        notifier?.note(n.count == 1 ? "HR: \(save.names[one.agent] ?? one.name) \(verb)" : "HR has \(n.count) new messages", one.text, id: "hr")
    }
    private func hrAction(_ d: [String: String]) {
        switch d["how"] {
        case "ask" where !testing: hr.ask(logs, Array(agents.values), projects: Dictionary(uniqueKeysWithValues: agents.values.map { ($0.project, ($0.project as NSString).lastPathComponent) }.reduce(into: [:]) { $0[$1.0] = $1.1 }.map { ($0.key, $0.value) })) { [weak self] n in
            guard let self else { return }; self.tell("hr", json: self.hr.state); if !n.isEmpty { self.hrArrived(n) } }
        case "on" where !testing: hr.set(on: true)
        case "off" where !testing: hr.set(on: false)
        case "done", "open": hr.mark(d["id"] ?? "", done: d["how"] == "done")
        default: break
        }
        tell("hr", json: hr.state)
    }

    // MARK: Project library

    private func openLibrary() {
        DispatchQueue.global(qos: .userInitiated).async {
            let b = option("--fixture") != nil ? [] : Library().books()
            DispatchQueue.main.async { self.books = Dictionary(b.map { ($0.path, $0) }, uniquingKeysWith: { a, _ in a }); self.tell("library", json: b) }
        }
    }
    private func use(_ b: Book, _ how: String) {
        let url = URL(fileURLWithPath: b.path)
        if how == "finder" { NSWorkspace.shared.activateFileViewerSelecting([url]) }
        if how == "code", let app = ["com.microsoft.VSCode", "com.todesktop.230313mzl4w4u92", "com.apple.dt.Xcode"].lazy.compactMap({ NSWorkspace.shared.urlForApplication(withBundleIdentifier: $0) }).first {
            NSWorkspace.shared.open([url], withApplicationAt: app, configuration: NSWorkspace.OpenConfiguration())
        }
        // Opens Terminal, so you can see what it does and stop it with Control-C.
        if how == "run", var run = b.run {
            // A plain website: serve it to this Mac only, on the first free port, and show it
            if run == Library.website { run = "p=8100; while nc -z 127.0.0.1 $p 2>/dev/null; do ((p++)); done; (sleep 1; open http://localhost:$p) & \(run) $p --bind 127.0.0.1" }
            let quoted = "'" + b.path.replacingOccurrences(of: "'", with: "'\\''") + "'", file = NSTemporaryDirectory() + "agent-office-run-\(UUID().uuidString.prefix(8)).command"
            let text = "#!/bin/zsh -l\nrm -f \"$0\"\ncd \(quoted) || exit 1\nclear\necho \"Starting it with: \(b.run!)\"\necho \"Press Control-C to stop it.\"\necho\n\(run)\n"
            if (try? text.write(toFile: file, atomically: true, encoding: .utf8)) != nil, chmod(file, 0o700) == 0 { NSWorkspace.shared.open(URL(fileURLWithPath: file)) }
        }
    }

    private func snapshot(_ out: String) {
        web.takeSnapshot(with: nil) { img, err in
            if let t = img?.tiffRepresentation, let png = NSBitmapImageRep(data: t)?.representation(using: .png, properties: [:]) {
                try? png.write(to: URL(fileURLWithPath: out))
            } else { NSLog("Snapshot failed: \(String(describing: err))") }
            exit(0)
        }
    }

    func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows v: Bool) -> Bool {
        showWindow(); return true
    }

    /// Gives the page a moment to hand over anything it has not saved yet.
    func applicationShouldTerminate(_ s: NSApplication) -> NSApplication.TerminateReply {
        if !testing { pauser.wakeAll() }; chat.stopAll(); speaker.quit()
        guard ready else { return .terminateNow }
        ready = false
        var done = false
        let end = { if !done { done = true; s.reply(toApplicationShouldTerminate: true) } }
        web.callAsyncJavaScript("window.saveNow?.()", arguments: [:], in: nil, in: .page) { _ in end() }
        // The menu loop runs in its own mode while quitting, so the time limit has to run in every mode.
        let limit = Timer(timeInterval: 1, repeats: false) { _ in end() }
        RunLoop.main.add(limit, forMode: .common)
        return .terminateLater
    }

    @objc private func fitOffice() { web.evaluateJavaScript("window.office.fit()") }
    @objc private func openBook() { showWindow(); web.evaluateJavaScript("window.office.book?.('you')") }
    @objc private func toggleList() { web.evaluateJavaScript("window.office.toggleList()") }

    private func buildMenu() {
        let bar = NSMenu()
        func menu(_ t: String, _ items: [NSMenuItem]) {
            let i = NSMenuItem(), m = NSMenu(title: t)
            items.forEach(m.addItem); i.submenu = m; bar.addItem(i)
        }
        func item(_ t: String, _ a: Selector, _ k: String) -> NSMenuItem { NSMenuItem(title: t, action: a, keyEquivalent: k) }
        menu("Agent Office", [item("About Agent Office", #selector(NSApplication.orderFrontStandardAboutPanel(_:)), ""), .separator(),
                              item("Hide Agent Office", #selector(NSApplication.hide(_:)), "h"),
                              item("Quit Agent Office", #selector(NSApplication.terminate(_:)), "q")])
        // Needed for typing, copying and pasting in the page's own text fields
        menu("Edit", [item("Undo", Selector(("undo:")), "z"), .separator(), item("Cut", #selector(NSText.cut(_:)), "x"), item("Copy", #selector(NSText.copy(_:)), "c"),
                      item("Paste", #selector(NSText.paste(_:)), "v"), item("Select All", #selector(NSText.selectAll(_:)), "a")])
        menu("View", [item("Fit Office to Window", #selector(fitOffice), "0"), item("Show or Hide List", #selector(toggleList), "l"), item("Office Book", #selector(openBook), "b"),
                      item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f")])
        menu("Window", [item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"),
                        item("Close", #selector(NSWindow.performClose(_:)), "w")])
        NSApp.mainMenu = bar
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(.regular)
app.run()
