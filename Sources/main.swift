import Cocoa
import WebKit

// Developer options: --dump prints one scan as JSON. --fixture <file> shows saved data.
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

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler {
    private var window: NSWindow!
    private var web: WKWebView!
    private let queue = DispatchQueue(label: "scanner", qos: .utility)
    private let scanner = Scanner()
    private var timer: Timer?
    private var scanning = false
    private var paths = Set<String>()
    private var ports = Set<Int>()

    func applicationDidFinishLaunching(_ n: Notification) {
        buildMenu()
        let cfg = WKWebViewConfiguration()
        cfg.userContentController.add(self, name: "office")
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
        web.loadFileURL(page, allowingReadAccessTo: page.deletingLastPathComponent())
    }

    func webView(_ w: WKWebView, didFinish nav: WKNavigation!) {
        refresh()
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] _ in self?.refresh() }
        if let p = option("--press-port").flatMap(Int.init) { // for tests: presses the port button and prints the address
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { w.evaluateJavaScript("document.querySelector('[data-port=\"\(p)\"]').click()") }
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

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    private func refresh() {
        if scanning { return }
        scanning = true
        queue.async {
            let snap: Snapshot
            if let f = option("--fixture"), let d = FileManager.default.contents(atPath: f),
               let s = try? JSONDecoder().decode(Snapshot.self, from: d) { snap = s } else { snap = self.scanner.scan() }
            let json = String(decoding: (try? JSONEncoder().encode(snap)) ?? Data("null".utf8), as: UTF8.self)
            DispatchQueue.main.async {
                self.scanning = false
                self.paths = Set(snap.projects.map(\.path))
                self.ports = Set(snap.projects.flatMap(\.servers).map(\.port))
                let waiting = snap.agents.filter { $0.status == "waiting" }.count
                NSApp.dockTile.badgeLabel = waiting > 0 ? "\(waiting)" : nil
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
        window.makeKeyAndOrderFront(nil); return true
    }

    @objc private func fitOffice() { web.evaluateJavaScript("window.office.fit()") }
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
        menu("View", [item("Fit Office to Window", #selector(fitOffice), "0"), item("Show or Hide List", #selector(toggleList), "l"),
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
