import Cocoa
import ServiceManagement
import UserNotifications

/// Sends notifications, following the switches in the menu.
final class Notifier: NSObject, UNUserNotificationCenterDelegate {
    var onClick: (String) -> Void = { _ in }
    private(set) var denied = false
    private let center = UNUserNotificationCenter.current()
    static let labels: [Alert.Kind: String] = [.needs: "When an agent needs you", .finished: "When an agent finishes", .quiet: "When an agent goes quiet"]

    func start() {
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound]) { [weak self] _, _ in self?.check() }
    }
    func check() { center.getNotificationSettings { s in DispatchQueue.main.async { self.denied = s.authorizationStatus == .denied } } }

    static func isOn(_ k: Alert.Kind) -> Bool { UserDefaults.standard.object(forKey: "notify-" + k.rawValue) as? Bool ?? true }
    static func toggle(_ k: Alert.Kind) { UserDefaults.standard.set(!isOn(k), forKey: "notify-" + k.rawValue) }

    func send(_ a: Alert) {
        let c = UNMutableNotificationContent()
        c.title = a.title; c.body = a.body; c.userInfo = ["agent": a.agent]; c.threadIdentifier = a.agent
        if a.kind == .needs { c.sound = .default }
        center.add(UNNotificationRequest(identifier: a.kind.rawValue + "|" + a.agent, content: c, trigger: nil))
    }
    func note(_ title: String, _ body: String, id: String = "pause") {
        let c = UNMutableNotificationContent(); c.title = title; c.body = body; c.threadIdentifier = id
        center.add(UNNotificationRequest(identifier: id, content: c, trigger: nil))
    }
    /// Takes "needs you" away once the agent has its answer.
    func clear(waiting: Set<String>) {
        center.getDeliveredNotifications { d in
            let old = d.map(\.request.identifier).filter { $0.hasPrefix("needs|") && !waiting.contains(String($0.dropFirst(6))) }
            if !old.isEmpty { self.center.removeDeliveredNotifications(withIdentifiers: old) }
        }
    }
    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse, withCompletionHandler done: @escaping () -> Void) {
        let id = r.notification.request.content.userInfo["agent"] as? String
        DispatchQueue.main.async { if let id { self.onClick(id) }; done() }
    }
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification, withCompletionHandler done: @escaping (UNNotificationPresentationOptions) -> Void) {
        done([.banner, .list, .sound])
    }
}

/// The small item in the menu bar.
final class MenuBarItem: NSObject, NSMenuDelegate {
    var openOffice: () -> Void = {}, openAgent: (String) -> Void = { _ in }, pauseAll: (Bool) -> Void = { _ in }
    private weak var notifier: Notifier?
    private var item: NSStatusItem?
    private var snap = Snapshot(projects: [], agents: [], usage: nil, heat: nil)
    private var names: [String: String] = [:]

    init(notifier: Notifier?) { self.notifier = notifier }
    func show() {
        let i = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength), m = NSMenu()
        i.button?.image = NSImage(systemSymbolName: "person.2.fill", accessibilityDescription: "Agent Office")
        i.button?.imagePosition = .imageLeading
        i.button?.font = .monospacedDigitSystemFont(ofSize: NSFont.systemFontSize(for: .small) + 1, weight: .medium)
        m.delegate = self; i.menu = m; item = i
    }
    func update(_ s: Snapshot, names: [String: String]) {
        snap = s; self.names = names
        let t = " " + title(); if item?.button?.title != t { item?.button?.title = t }
    }
    func title() -> String {
        let w = snap.agents.filter { $0.status == "waiting" }.count
        let c = snap.heat?.chip.map { " · \(Int($0.rounded()))°" } ?? ""
        return (w > 0 ? "\(w) waiting" : "\(snap.agents.count)") + c
    }

    func menuNeedsUpdate(_ m: NSMenu) { notifier?.check(); fill(m) }
    func fill(_ m: NSMenu) {
        m.removeAllItems()
        func add(_ t: String, _ a: Selector? = nil, on: Bool = false, id: String? = nil, to menu: NSMenu? = nil) {
            let i = NSMenuItem(title: t, action: a, keyEquivalent: ""); i.target = a == nil ? nil : self; i.state = on ? .on : .off; i.representedObject = id
            (menu ?? m).addItem(i)
        }
        let n = { (s: String) in self.snap.agents.filter { $0.status == s }.count }
        add(snap.agents.isEmpty ? "No agents running" : "\(snap.agents.count) agent\(snap.agents.count == 1 ? "" : "s"): \(n("working")) working, \(n("idle")) on a break")
        if let h = snap.heat { add("Mac " + (h.chip.map { "\(Int($0.rounded()))°C, " } ?? "") + ["normal", "warm", "hot", "very hot"][min(3, max(0, h.level))]) }
        for l in snap.usage?.limits ?? [] where (l.resets ?? .infinity) > Date().timeIntervalSince1970 * 1000 { add("\(l.label): \(Int(l.percent.rounded()))% used") }
        for p in snap.issues ?? [] { add(p) }
        let waiting = snap.agents.filter { $0.status == "waiting" }
        if !waiting.isEmpty {
            m.addItem(.separator()); add("Needs you")
            for a in waiting { add(String((names[a.id] ?? a.name).prefix(50)), #selector(goAgent(_:)), id: a.id) }
        }
        m.addItem(.separator()); add("Open Agent Office", #selector(open))
        if let w = snap.pause?.why { add("Paused: \(w)") }
        let claude = snap.agents.filter { $0.tool == "Claude" }
        if claude.contains(where: { $0.status == "working" }) { add("Pause All Claude Agents", #selector(pauseThem)) }
        if claude.contains(where: { $0.paused == true }) { add("Resume All Claude Agents", #selector(resumeThem)) }
        let sub = NSMenu(), holder = NSMenuItem(title: "Notifications", action: nil, keyEquivalent: "")
        if notifier?.denied == true { add("Turned off in System Settings. Open Settings…", #selector(settings), to: sub); sub.addItem(.separator()) }
        for k in Alert.Kind.allCases { add(Notifier.labels[k]!, #selector(flip(_:)), on: Notifier.isOn(k), id: k.rawValue, to: sub) }
        holder.submenu = sub; m.addItem(holder)
        add("Open at Login", #selector(login), on: SMAppService.mainApp.status == .enabled)
        m.addItem(.separator())
        m.addItem(NSMenuItem(title: "Quit Agent Office", action: #selector(NSApplication.terminate(_:)), keyEquivalent: ""))
    }

    @objc private func open() { openOffice() }
    @objc private func pauseThem() { pauseAll(true) }
    @objc private func resumeThem() { pauseAll(false) }
    @objc private func goAgent(_ i: NSMenuItem) { if let id = i.representedObject as? String { openAgent(id) } }
    @objc private func flip(_ i: NSMenuItem) { if let k = (i.representedObject as? String).flatMap(Alert.Kind.init) { Notifier.toggle(k) } }
    @objc private func settings() { NSWorkspace.shared.open(URL(string: "x-apple.systempreferences:com.apple.Notifications-Settings.extension")!) }
    @objc private func login() {
        let s = SMAppService.mainApp
        func say(_ t: String, _ d: String) { let a = NSAlert(); a.messageText = t; a.informativeText = d; NSApp.activate(ignoringOtherApps: true); a.runModal() }
        do {
            if s.status == .enabled { try s.unregister(); return }
            guard Bundle.main.bundlePath.contains("/Applications/") else { return say("Move Agent Office to Applications first", "Then open it from there and turn this on again.") }
            try s.register()
            if s.status == .requiresApproval { SMAppService.openSystemSettingsLoginItems() }
        } catch { say("Couldn't change Open at Login", error.localizedDescription) }
    }
}
