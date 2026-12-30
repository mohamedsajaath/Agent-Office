import AppKit
import WebKit
import ScreenCaptureKit

/// The computer on your desk: a browser inside the office, or a live picture of one window of this Mac.
/// Nothing of it exists until you open it, and closing it ends the page, the picture and the memory they used.
final class DeskScreen: NSView, WKNavigationDelegate, WKUIDelegate, NSTextFieldDelegate {
    private let bar = NSView(), stage = NSView(), address = NSTextField(), note = NSTextField(wrappingLabelWithString: "")
    private var page: WKWebView?, stream: AnyObject?, watching: [NSKeyValueObservation] = [], small = false, moved = false, grab: NSPoint?
    private var back: NSButton!, again: NSButton!, size: NSButton!
    var closed: (() -> Void)?, muted = false // muted is for tests
    private static let ink = NSColor(red: 0.957, green: 0.937, blue: 0.902, alpha: 1), lime = NSColor(red: 0.757, green: 1, blue: 0.447, alpha: 1), dark = NSColor(red: 0.078, green: 0.078, blue: 0.071, alpha: 1)

    init(in host: NSView) {
        super.init(frame: .zero); wantsLayer = true
        layer?.backgroundColor = Self.dark.cgColor; layer?.cornerRadius = 20; layer?.cornerCurve = .continuous; layer?.masksToBounds = true; layer?.borderWidth = 1; layer?.borderColor = NSColor.white.withAlphaComponent(0.16).cgColor
        back = button("chevron.left", "Back", #selector(goBack)); again = button("arrow.clockwise", "Load again", #selector(reload)); size = button("arrow.down.right.and.arrow.up.left", "Small", #selector(resizeIt))
        address.placeholderString = "Search or type an address"; address.font = .systemFont(ofSize: 13); address.textColor = Self.ink; address.isBordered = false; address.drawsBackground = false; address.focusRingType = .none; address.delegate = self; address.cell?.isScrollable = true; address.cell?.wraps = false; address.setAccessibilityLabel("Address")
        let box = NSView(); box.wantsLayer = true; box.layer?.backgroundColor = NSColor.white.withAlphaComponent(0.08).cgColor; box.layer?.cornerRadius = 14; box.addSubview(address); address.translatesAutoresizingMaskIntoConstraints = false
        NSLayoutConstraint.activate([address.leadingAnchor.constraint(equalTo: box.leadingAnchor, constant: 12), address.trailingAnchor.constraint(equalTo: box.trailingAnchor, constant: -12), address.centerYAnchor.constraint(equalTo: box.centerYAnchor), box.heightAnchor.constraint(equalToConstant: 28)])
        let row = NSStackView(views: [back, again, box, button("play.rectangle", "YouTube", #selector(youtube)), button("macwindow", "Show a window of this Mac", #selector(chooseWindow)), size, button("xmark", "Close", #selector(close))]); row.spacing = 4
        for v in [bar, stage, row, note] { v.translatesAutoresizingMaskIntoConstraints = false }
        addSubview(stage); addSubview(bar); bar.addSubview(row); stage.wantsLayer = true; stage.layer?.backgroundColor = NSColor.black.cgColor
        note.textColor = Self.ink; note.font = .systemFont(ofSize: 14); note.alignment = .center; note.isHidden = true; stage.addSubview(note)
        NSLayoutConstraint.activate([bar.topAnchor.constraint(equalTo: topAnchor), bar.leadingAnchor.constraint(equalTo: leadingAnchor), bar.trailingAnchor.constraint(equalTo: trailingAnchor), bar.heightAnchor.constraint(equalToConstant: 44),
            row.leadingAnchor.constraint(equalTo: bar.leadingAnchor, constant: 10), row.trailingAnchor.constraint(equalTo: bar.trailingAnchor, constant: -10), row.centerYAnchor.constraint(equalTo: bar.centerYAnchor),
            stage.topAnchor.constraint(equalTo: bar.bottomAnchor), stage.leadingAnchor.constraint(equalTo: leadingAnchor), stage.trailingAnchor.constraint(equalTo: trailingAnchor), stage.bottomAnchor.constraint(equalTo: bottomAnchor),
            note.centerXAnchor.constraint(equalTo: stage.centerXAnchor), note.centerYAnchor.constraint(equalTo: stage.centerYAnchor), note.widthAnchor.constraint(lessThanOrEqualTo: stage.widthAnchor, constant: -40)])
        host.addSubview(self); place(); postsFrameChangedNotifications = true; host.postsFrameChangedNotifications = true
        NotificationCenter.default.addObserver(self, selector: #selector(place), name: NSView.frameDidChangeNotification, object: host)
        setAccessibilityLabel("Your computer")
    }
    required init?(coder: NSCoder) { fatalError() }
    private func button(_ symbol: String, _ label: String, _ action: Selector) -> NSButton {
        let b = NSButton(image: NSImage(systemSymbolName: symbol, accessibilityDescription: label) ?? NSImage(), target: self, action: action); b.isBordered = false; b.contentTintColor = Self.ink; b.toolTip = label; b.setAccessibilityLabel(label)
        b.widthAnchor.constraint(equalToConstant: 32).isActive = true; b.heightAnchor.constraint(equalToConstant: 32).isActive = true; return b
    }

    // MARK: Where it stands

    /// Large: over the office. Small: in the corner, so you can walk around while it plays. Drag the bar to move it.
    @objc private func place() {
        guard let s = superview?.bounds else { return }
        let w = small ? min(440, s.width - 28) : max(480, min(s.width - 28 - (s.width > 1100 ? 322 : 0), 1200)), h = min(s.height - 88, w * 9 / 16 + 44), up = superview?.isFlipped == true
        var o = moved ? frame.origin : NSPoint(x: 14, y: up ? 14 : s.height - h - 14)
        o.x = max(0, min(o.x, s.width - w)); o.y = max(0, min(o.y, s.height - h)); frame = NSRect(origin: o, size: NSSize(width: w, height: h)); fitPicture()
    }
    @objc private func resizeIt() { small.toggle(); moved = false; place(); size.image = NSImage(systemSymbolName: small ? "arrow.up.left.and.arrow.down.right" : "arrow.down.right.and.arrow.up.left", accessibilityDescription: nil); size.toolTip = small ? "Large" : "Small"; size.setAccessibilityLabel(size.toolTip) }
    override func mouseDown(with e: NSEvent) { let p = convert(e.locationInWindow, from: nil); grab = bar.frame.contains(p) ? superview?.convert(e.locationInWindow, from: nil) : nil }
    override func mouseDragged(with e: NSEvent) { guard let g = grab, let p = superview?.convert(e.locationInWindow, from: nil) else { return }; moved = true; setFrameOrigin(NSPoint(x: frame.minX + p.x - g.x, y: frame.minY + p.y - g.y)); grab = p; place() }
    override func mouseUp(with e: NSEvent) { grab = nil }
    override func scrollWheel(with e: NSEvent) {} // must not zoom the office behind it

    // MARK: The browser

    func open(_ url: URL) {
        endStream()
        if page == nil {
            let c = WKWebViewConfiguration(); c.applicationNameForUserAgent = "Version/18.6 Safari/605.1.15"; c.preferences.isElementFullscreenEnabled = true
            if muted { c.userContentController.addUserScript(WKUserScript(source: "setInterval(()=>document.querySelectorAll('video,audio').forEach(v=>v.muted=true),50)", injectionTime: .atDocumentStart, forMainFrameOnly: false)); c.mediaTypesRequiringUserActionForPlayback = [] }
            let w = WKWebView(frame: stage.bounds, configuration: c); w.autoresizingMask = [.width, .height]; w.navigationDelegate = self; w.uiDelegate = self; w.allowsBackForwardNavigationGestures = true; stage.addSubview(w, positioned: .below, relativeTo: note); page = w
            watching = [w.observe(\.url) { [weak self] w, _ in self?.told(w) }, w.observe(\.canGoBack) { [weak self] w, _ in self?.told(w) }]
        }
        note.isHidden = true; page?.load(URLRequest(url: url)); page.map { _ = window?.makeFirstResponder($0) }
    }
    private func told(_ w: WKWebView) { back.isEnabled = w.canGoBack; if address.currentEditor() == nil { address.stringValue = w.url?.absoluteString.replacingOccurrences(of: "https://", with: "") ?? "" } }
    @objc private func goBack() { page?.goBack() }
    @objc private func reload() { page?.url == nil ? youtube() : (_ = page?.reload()) }
    @objc func youtube() { open(URL(string: "https://www.youtube.com/")!) }
    /// An address, or words to look for: on YouTube while YouTube is open, otherwise on Google.
    static func target(_ typed: String, on host: String?) -> URL? {
        let t = typed.trimmingCharacters(in: .whitespacesAndNewlines); if t.isEmpty { return nil }
        if t.range(of: "^https?://", options: [.regularExpression, .caseInsensitive]) != nil { return URL(string: t) }
        if t.range(of: #"^(localhost|127\.0\.0\.1)(:\d+)?(/\S*)?$"#, options: .regularExpression) != nil { return URL(string: "http://" + t) }
        if t.range(of: #"^[\w-]+(\.[\w-]+)*\.[A-Za-z]{2,}(:\d+)?([/?#]\S*)?$"#, options: .regularExpression) != nil { return URL(string: "https://" + t) }
        let tube = host == nil || host!.hasSuffix("youtube.com"); var c = URLComponents(string: tube ? "https://www.youtube.com/results" : "https://www.google.com/search")!; c.queryItems = [URLQueryItem(name: tube ? "search_query" : "q", value: t)]; return c.url
    }
    func control(_ c: NSControl, textView: NSTextView, doCommandBy s: Selector) -> Bool {
        if s == #selector(cancelOperation(_:)) { window?.makeFirstResponder(page); return true }
        guard s == #selector(insertNewline(_:)) else { return false }
        if let u = Self.target(address.stringValue, on: page?.url?.host) { window?.makeFirstResponder(nil); open(u) }; return true
    }
    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction, decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) { decisionHandler(["https", "http", "about", "blob", "data"].contains(a.request.url?.scheme?.lowercased() ?? "") ? .allow : .cancel) } // never opens other apps or files
    func webView(_ w: WKWebView, decidePolicyFor r: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) { decisionHandler(r.canShowMIMEType ? .allow : .cancel) } // no downloads
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? { if a.targetFrame == nil { w.load(a.request) }; return nil }
    func webView(_ w: WKWebView, requestMediaCapturePermissionFor o: WKSecurityOrigin, initiatedByFrame f: WKFrameInfo, type: WKMediaCaptureType, decisionHandler: @escaping (WKPermissionDecision) -> Void) { decisionHandler(.deny) }
    func webView(_ w: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { let e = e as NSError; if e.code == NSURLErrorCancelled || e.code == 102 { return }; say(e.localizedDescription) }
    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { say("The page stopped. Press the round arrow to load it again.") }
    private func say(_ t: String) { note.stringValue = t; note.isHidden = false }

    // MARK: A window of this Mac

    @objc private func chooseWindow() { showWindow(choosing: true) }
    private func showWindow(choosing: Bool) {
        guard #available(macOS 14, *) else { say("Showing a window needs macOS 14 or later."); return }
        dropPage(); endStream(); address.stringValue = ""; say("Choose a window in the panel that macOS shows.")
        let s = WindowStream(); stream = s
        s.picture = { [weak self] p, size in guard let self else { return }; self.note.isHidden = true; self.shape = size; self.frames += 1; self.picture.contents = p; if self.picture.superlayer == nil { self.stage.layer?.addSublayer(self.picture) }; self.fitPicture() }
        s.ended = { [weak self] why in self?.picture.removeFromSuperlayer(); self?.say(why) }
        if choosing { s.choose() }
    }
    private let picture = CALayer(); private var shape = CGSize.zero, frames = 0
    var pictures: String { "\(frames) pictures, \(Int(shape.width))x\(Int(shape.height)), on screen \(picture.superlayer != nil && picture.contents != nil), message \(note.isHidden ? "none" : note.stringValue)" }
    private func fitPicture() { CATransaction.begin(); CATransaction.setDisableActions(true); picture.contentsGravity = .resizeAspect; picture.frame = stage.bounds; CATransaction.commit() }
    override func layout() { super.layout(); fitPicture() }
    private func endStream() { if #available(macOS 14, *) { (stream as? WindowStream)?.end() }; stream = nil; picture.contents = nil; picture.removeFromSuperlayer() }
    private func dropPage() {
        let pid = pagePid; watching = []; page?.stopLoading(); page?.navigationDelegate = nil; page?.uiDelegate = nil; page?.removeFromSuperview(); page = nil
        // WebKit keeps the program behind a closed page for reuse, with all of its memory. This one is ours alone, so it ends too.
        if let pid, pid != officePid { DispatchQueue.main.asyncAfter(deadline: .now() + 1) { if Pauser.info(pid)?.pbi_uid == getuid(), Self.isPage(pid) { kill(pid, SIGTERM) } } }
    }
    private static func number(_ w: WKWebView?) -> Int32? { guard let w, w.responds(to: NSSelectorFromString("_webProcessIdentifier")), let n = w.value(forKey: "_webProcessIdentifier") as? NSNumber, n.int32Value > 1 else { return nil }; return n.int32Value }
    var pagePid: Int32? { Self.number(page) }
    private var officePid: Int32? { Self.number(superview as? WKWebView) }
    private static func isPage(_ pid: Int32) -> Bool { var b = [CChar](repeating: 0, count: 4096); return proc_pidpath(pid, &b, 4096) > 0 && String(cString: b).contains("com.apple.WebKit.WebContent") }

    @objc func close() { dropPage(); endStream(); NotificationCenter.default.removeObserver(self); removeFromSuperview(); closed?() }

    /// For --screen-test
    func check(_ js: String, _ done: @escaping (Any?) -> Void) { page?.evaluateJavaScript(js) { r, _ in done(r) } }
    func photo(_ done: @escaping (NSImage?) -> Void) { page?.takeSnapshot(with: nil) { i, _ in done(i) } }
    @available(macOS 14, *) func show(_ f: SCContentFilter, choosing: Bool) { showWindow(choosing: choosing); (stream as? WindowStream)?.start(f) }
}

/// A live picture of one window. You choose it in macOS's own panel, so the app sees that window and nothing else.
@available(macOS 14, *)
final class WindowStream: NSObject, SCStreamOutput, SCStreamDelegate, SCContentSharingPickerObserver {
    var picture: ((Any, CGSize) -> Void)?, ended: ((String) -> Void)?
    private var stream: SCStream?, over = false
    private let picker = SCContentSharingPicker.shared, queue = DispatchQueue(label: "window picture", qos: .userInitiated)
    func choose() {
        var c = SCContentSharingPickerConfiguration(); c.allowedPickerModes = [.singleWindow]; c.excludedBundleIDs = [Bundle.main.bundleIdentifier ?? ""]
        picker.defaultConfiguration = c; picker.add(self); picker.isActive = true; picker.present(using: .window)
    }
    func start(_ f: SCContentFilter) {
        let c = SCStreamConfiguration(), k = CGFloat(f.pointPixelScale), w = f.contentRect.width * k, h = f.contentRect.height * k, s = min(1, 1600 / max(w, 1)) // enough for the desk, light on an 8 GB Mac
        c.width = max(2, Int(w * s)); c.height = max(2, Int(h * s)); c.minimumFrameInterval = CMTime(value: 1, timescale: 24); c.queueDepth = 3; c.showsCursor = true; c.capturesAudio = false // you already hear it from its own app
        let old = stream; let n = SCStream(filter: f, configuration: c, delegate: self); stream = n; old?.stopCapture { _ in }
        do { try n.addStreamOutput(self, type: .screen, sampleHandlerQueue: queue) } catch { return fail(error.localizedDescription) }
        n.startCapture { [weak self] e in if let e { DispatchQueue.main.async { self?.fail(e.localizedDescription) } } }
    }
    func end() { over = true; stream?.stopCapture { _ in }; stream = nil; picker.remove(self); picker.isActive = false }
    private func fail(_ why: String) { if over { return }; end(); ended?(why) }

    func stream(_ s: SCStream, didOutputSampleBuffer b: CMSampleBuffer, of type: SCStreamOutputType) {
        guard type == .screen, let i = (CMSampleBufferGetSampleAttachmentsArray(b, createIfNecessary: false) as? [[SCStreamFrameInfo: Any]])?.first, i[.status] as? Int == SCFrameStatus.complete.rawValue, let p = CMSampleBufferGetImageBuffer(b), let f = CVPixelBufferGetIOSurface(p)?.takeUnretainedValue() else { return }
        let size = CGSize(width: CVPixelBufferGetWidth(p), height: CVPixelBufferGetHeight(p)); DispatchQueue.main.async { if !self.over { self.picture?(f, size) } }
    }
    func stream(_ s: SCStream, didStopWithError e: Error) { DispatchQueue.main.async { if s === self.stream { self.fail("The window closed or macOS stopped showing it.") } } }
    func contentSharingPicker(_ p: SCContentSharingPicker, didUpdateWith f: SCContentFilter, for s: SCStream?) { DispatchQueue.main.async { if !self.over { self.start(f) } } }
    func contentSharingPicker(_ p: SCContentSharingPicker, didCancelFor s: SCStream?) { DispatchQueue.main.async { if self.stream == nil { self.fail("No window chosen. Press the window button to choose one.") } } }
    func contentSharingPickerStartDidFailWithError(_ e: Error) { DispatchQueue.main.async { self.fail(e.localizedDescription) } }
}
