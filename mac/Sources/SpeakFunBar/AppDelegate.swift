import AppKit
import ApplicationServices
import ServiceManagement
import SpeakFunCore

final class AppDelegate: NSObject, NSApplicationDelegate, NSMenuDelegate, SpeakFunServerDelegate {
    private let server: SpeakFunServer
    private var snapshot: SpeakFunServer.Snapshot
    private var statusItem: NSStatusItem!
    private var permissionTimer: Timer?

    override init() {
        let server = SpeakFunServer()
        self.server = server
        self.snapshot = server.snapshot()
        super.init()
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        NSApp.setActivationPolicy(.accessory)
        setupStatusItem()
        server.delegate = self
        server.start()

        let timer = Timer(timeInterval: 3, repeats: true) { [weak self] _ in
            self?.refreshStatusIcon()
        }
        RunLoop.main.add(timer, forMode: .common)
        permissionTimer = timer
        refreshStatusIcon()
        promptAccessibilityIfNeeded()
        ActivationReporter.reportIfNeeded()
    }

    private func promptAccessibilityIfNeeded() {
        guard !InputEngine.isDryRun, !AXIsProcessTrusted() else { return }
        let defaults = UserDefaults.standard
        let key = "speakfun.promptedAccessibility"
        guard !defaults.bool(forKey: key) else { return }
        defaults.set(true, forKey: key)
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
            let options = [
                kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true
            ] as CFDictionary
            AXIsProcessTrustedWithOptions(options)
        }
    }

    func applicationWillTerminate(_ notification: Notification) {
        permissionTimer?.invalidate()
        server.stop()
    }

    private func setupStatusItem() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let button = statusItem.button {
            let image = NSImage(systemSymbolName: "keyboard", accessibilityDescription: "SpeakFun")
            image?.isTemplate = true
            button.image = image
            button.toolTip = L("SpeakFun 手机遥控")
        }
        let menu = NSMenu()
        menu.delegate = self
        menu.autoenablesItems = false
        statusItem.menu = menu
    }

    func menuNeedsUpdate(_ menu: NSMenu) {
        menu.removeAllItems()
        populate(menu)
    }

    private func populate(_ menu: NSMenu) {
        let trusted = AXIsProcessTrusted() || InputEngine.isDryRun

        let headline: String
        if snapshot.ready {
            if snapshot.devices.isEmpty {
                headline = L("SpeakFun · 等待手机连接")
            } else {
                headline = L("SpeakFun · 已连接 %d 台手机", snapshot.devices.count)
            }
        } else if let error = snapshot.error {
            headline = L("SpeakFun · %@", error)
        } else {
            headline = L("SpeakFun · 正在启动…")
        }
        menu.addItem(infoItem(headline, bold: true))

        if snapshot.ready, !snapshot.devices.isEmpty {
            for name in snapshot.devices {
                let item = infoItem(name)
                item.image = NSImage(systemSymbolName: "iphone", accessibilityDescription: nil)
                menu.addItem(item)
            }
        }

        menu.addItem(.separator())

        if snapshot.ready {
            let urlString = connectionURLString()
            let card = PairingCardView(
                code: PairingCode.formatted(snapshot.pairingCode),
                url: urlString
            )
            let cardItem = NSMenuItem()
            cardItem.view = card
            cardItem.isEnabled = false
            menu.addItem(cardItem)
            menu.addItem(.separator())
            menu.addItem(actionItem(L("复制连接链接"), action: #selector(copyLink), image: "link"))
            menu.addItem(actionItem(L("刷新配对码"), action: #selector(refreshCode), image: "arrow.clockwise"))
            menu.addItem(actionItem(L("在浏览器中打开页面"), action: #selector(openInBrowser), image: "safari"))
            menu.addItem(infoItem(L("监听地址 %@", urlString)))
        } else if let error = snapshot.error {
            menu.addItem(infoItem(error))
        } else {
            menu.addItem(infoItem(L("正在启动本地服务…")))
        }

        if !snapshot.webReady {
            menu.addItem(infoItem(L("未找到手机端页面，请先运行 npm run web:build")))
        }

        menu.addItem(.separator())

        if trusted {
            let item = infoItem(L("辅助功能权限已开启"))
            item.image = NSImage(systemSymbolName: "checkmark.circle", accessibilityDescription: nil)
            menu.addItem(item)
        } else {
            let item = actionItem(
                L("开启辅助功能权限…"),
                action: #selector(requestAccessibility),
                image: "exclamationmark.triangle.fill"
            )
            menu.addItem(item)
        }

        let statsItem = actionItem(
            L("发送匿名安装统计"),
            action: #selector(toggleAnonymousStats),
            image: "chart.bar"
        )
        statsItem.state = ActivationReporter.isEnabled ? .on : .off
        statsItem.toolTip = L("只发送随机安装 ID、版本和系统版本；不包含输入内容。")
        menu.addItem(statsItem)

        let loginItem = actionItem(L("开机自启动"), action: #selector(toggleLaunchAtLogin), image: "power")
        loginItem.state = launchAtLoginEnabled ? .on : .off
        menu.addItem(loginItem)

        menu.addItem(.separator())
        menu.addItem(actionItem(L("退出 SpeakFun"), action: #selector(quit), image: "xmark.circle", key: "q"))
    }

    private func infoItem(_ title: String, bold: Bool = false) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: nil, keyEquivalent: "")
        item.isEnabled = false
        if bold {
            item.attributedTitle = NSAttributedString(
                string: title,
                attributes: [.font: NSFont.systemFont(ofSize: 13, weight: .semibold)]
            )
        }
        return item
    }

    private func actionItem(
        _ title: String,
        action: Selector,
        image: String? = nil,
        key: String = ""
    ) -> NSMenuItem {
        let item = NSMenuItem(title: title, action: action, keyEquivalent: key)
        item.target = self
        if let image {
            item.image = NSImage(systemSymbolName: image, accessibilityDescription: nil)
        }
        return item
    }

    private func connectionURLString() -> String {
        let host = LANAddress.ipv4() ?? "127.0.0.1"
        return "http://\(host):\(snapshot.port)/?code=\(snapshot.pairingCode)"
    }

    private func refreshStatusIcon() {
        guard let button = statusItem?.button else { return }
        let trusted = AXIsProcessTrusted() || InputEngine.isDryRun
        let state: String
        if !snapshot.ready {
            state = L("服务未启动")
        } else if snapshot.devices.isEmpty {
            state = L("等待手机连接")
        } else {
            state = L("已连接 %d 台手机", snapshot.devices.count)
        }
        let permission = trusted ? "" : " · \(L("需要辅助功能权限"))"
        button.toolTip = "SpeakFun · \(state)\(permission)"
    }

    func serverDidUpdate(_ snapshot: SpeakFunServer.Snapshot) {
        self.snapshot = snapshot
        refreshStatusIcon()
    }

    @objc private func copyLink() {
        guard snapshot.ready else { return }
        let pasteboard = NSPasteboard.general
        pasteboard.clearContents()
        pasteboard.setString(connectionURLString(), forType: .string)
    }

    @objc private func refreshCode() {
        server.refreshPairingCode()
    }

    @objc private func openInBrowser() {
        guard snapshot.ready, let url = URL(string: connectionURLString()) else { return }
        NSWorkspace.shared.open(url)
    }

    @objc private func requestAccessibility() {
        let options = [
            kAXTrustedCheckOptionPrompt.takeUnretainedValue() as String: true
        ] as CFDictionary
        AXIsProcessTrustedWithOptions(options)
        refreshStatusIcon()
    }

    @objc private func toggleAnonymousStats() {
        ActivationReporter.setEnabled(!ActivationReporter.isEnabled)
    }

    @objc private func toggleLaunchAtLogin() {
        guard Bundle.main.bundleURL.pathExtension == "app" else {
            presentAlert(
                title: L("需要先打包成 App"),
                message: L("请运行 scripts/build-mac.sh，把生成的 SpeakFun.app 放进「应用程序」后再设置开机自启动。")
            )
            return
        }
        do {
            if SMAppService.mainApp.status == .enabled {
                try SMAppService.mainApp.unregister()
            } else {
                try SMAppService.mainApp.register()
            }
        } catch {
            presentAlert(
                title: L("设置开机自启动失败"),
                message: error.localizedDescription
            )
        }
    }

    private var launchAtLoginEnabled: Bool {
        SMAppService.mainApp.status == .enabled
    }

    private func presentAlert(title: String, message: String) {
        NSApp.activate(ignoringOtherApps: true)
        let alert = NSAlert()
        alert.messageText = title
        alert.informativeText = message
        alert.alertStyle = .warning
        alert.addButton(withTitle: L("好"))
        alert.runModal()
    }

    @objc private func quit() {
        NSApp.terminate(nil)
    }
}

final class PairingCardView: NSView {
    init(code: String, url: String) {
        super.init(frame: NSRect(x: 0, y: 0, width: 272, height: 272))
        wantsLayer = true
        layer?.backgroundColor = NSColor.white.cgColor
        layer?.cornerRadius = 16
        layer?.borderWidth = 1.5
        layer?.borderColor = NSColor(calibratedWhite: 0.14, alpha: 1).cgColor
        layer?.masksToBounds = true

        let title = NSTextField(labelWithString: L("扫码或输入配对码"))
        title.font = .systemFont(ofSize: 11, weight: .semibold)
        title.textColor = NSColor(calibratedWhite: 0.38, alpha: 1)
        title.alignment = .center
        title.frame = NSRect(x: 16, y: 244, width: 240, height: 16)
        addSubview(title)

        if let image = QRCode.image(for: url, size: 150) {
            let imageView = NSImageView(frame: NSRect(x: 61, y: 86, width: 150, height: 150))
            imageView.image = image
            imageView.imageScaling = .scaleProportionallyUpOrDown
            addSubview(imageView)
        }

        let codeLabel = NSTextField(labelWithString: code)
        codeLabel.attributedStringValue = NSAttributedString(
            string: code,
            attributes: [
                .font: NSFont.monospacedDigitSystemFont(ofSize: 24, weight: .bold),
                .kern: 2.5,
                .foregroundColor: NSColor(calibratedWhite: 0.11, alpha: 1),
            ]
        )
        codeLabel.alignment = .center
        codeLabel.frame = NSRect(x: 16, y: 44, width: 240, height: 30)
        addSubview(codeLabel)

        let urlLabel = NSTextField(labelWithString: url)
        urlLabel.font = .systemFont(ofSize: 9.5, weight: .medium)
        urlLabel.textColor = NSColor(calibratedWhite: 0.55, alpha: 1)
        urlLabel.alignment = .center
        urlLabel.lineBreakMode = .byTruncatingMiddle
        urlLabel.frame = NSRect(x: 16, y: 22, width: 240, height: 14)
        addSubview(urlLabel)

        let hintLabel = NSTextField(labelWithString: L("同一 Wi-Fi · 无需安装 App"))
        hintLabel.font = .systemFont(ofSize: 9, weight: .regular)
        hintLabel.textColor = NSColor(calibratedWhite: 0.62, alpha: 1)
        hintLabel.alignment = .center
        hintLabel.frame = NSRect(x: 16, y: 8, width: 240, height: 12)
        addSubview(hintLabel)
    }

    required init?(coder: NSCoder) {
        nil
    }
}
