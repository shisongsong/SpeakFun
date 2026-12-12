import AppKit
import ApplicationServices
import Foundation

final class TextFocusMonitor {
    private static let textRoles: Set<String> = [
        "AXTextField",
        "AXTextArea",
        "AXComboBox",
        "AXSearchField",
        "AXSecureTextField",
    ]

    private let queue = DispatchQueue(label: "com.speakfun.textfocus")
    private var timer: DispatchSourceTimer?
    private var lastState = false
    private var running = false
    private var preparedPIDs = Set<pid_t>()

    var onFocusChange: ((Bool) -> Void)?

    func start() {
        queue.async { [weak self] in
            guard let self, !self.running else { return }
            self.running = true
            let timer = DispatchSource.makeTimerSource(queue: self.queue)
            timer.schedule(
                deadline: .now() + 0.4,
                repeating: 0.4,
                leeway: .milliseconds(120)
            )
            timer.setEventHandler { [weak self] in
                self?.poll()
            }
            timer.resume()
            self.timer = timer
        }
    }

    func stop() {
        queue.async { [weak self] in
            guard let self else { return }
            self.timer?.cancel()
            self.timer = nil
            self.running = false
        }
    }

    private func poll() {
        prepareFrontmostAppIfNeeded()
        let focused = Self.isTextInputFocused()
        guard focused != lastState else { return }
        lastState = focused
        onFocusChange?(focused)
    }

    private func prepareFrontmostAppIfNeeded() {
        guard AXIsProcessTrusted() else { return }
        guard let app = NSWorkspace.shared.frontmostApplication else { return }
        let pid = app.processIdentifier
        guard !preparedPIDs.contains(pid) else { return }
        guard Self.isElectronLike(app) else { return }
        preparedPIDs.insert(pid)
        let appElement = AXUIElementCreateApplication(pid)
        AXUIElementSetMessagingTimeout(appElement, 0.3)
        for name in ["AXManualAccessibility", "AXEnhancedUserInterface"] {
            var settable = DarwinBoolean(false)
            guard
                AXUIElementIsAttributeSettable(appElement, name as CFString, &settable) == .success,
                settable.boolValue
            else { continue }
            _ = AXUIElementSetAttributeValue(appElement, name as CFString, kCFBooleanTrue)
        }
    }

    private static func isElectronLike(_ app: NSRunningApplication) -> Bool {
        let executable = app.executableURL?.path ?? ""
        if executable.contains("Electron") { return true }
        guard let bundle = app.bundleURL else { return false }
        let frameworks = bundle.appendingPathComponent("Contents/Frameworks").path
        guard let names = try? FileManager.default.contentsOfDirectory(atPath: frameworks) else {
            return false
        }
        return names.contains {
            $0.hasPrefix("Electron Framework") || $0.hasPrefix("Chromium Framework")
        }
    }

    static func isTextInputFocused() -> Bool {
        let (element, error) = focusedElementResult()
        if let element {
            return isTextInput(element)
        }
        if error != .apiDisabled,
           let app = NSWorkspace.shared.frontmostApplication,
           let appElement = appFocusedElement(app) {
            return isTextInput(appElement)
        }
        return false
    }

    static func diagnostics() -> [String: Any] {
        var result: [String: Any] = ["trusted": AXIsProcessTrusted()]
        guard AXIsProcessTrusted() else { return result }
        result["frontmostApp"] = frontmostAppInfo()
        let (element, error) = focusedElementResult()
        result["focusedElementError"] = Int(error.rawValue)
        guard let element else {
            result["focusedElement"] = false
            result["appFocusedElement"] = appFocusedInfo()
            return result
        }
        result["focusedElement"] = true

        var info: [String: Any] = [:]
        info["role"] = axString(element, kAXRoleAttribute) ?? ""
        info["subrole"] = axString(element, kAXSubroleAttribute) ?? ""
        info["title"] = axString(element, kAXTitleAttribute) ?? ""
        info["description"] = axString(element, kAXDescriptionAttribute) ?? ""
        info["editable"] = axBool(element, kAXIsEditableAttribute) ?? false
        info["focused"] = axBool(element, kAXFocusedAttribute) ?? false
        info["hasSelectedTextRange"] = attribute(element, kAXSelectedTextRangeAttribute) != nil
        if let value = attribute(element, kAXValueAttribute) as? String {
            info["valueLength"] = value.count
        }
        info["attributes"] = attributeNames(element)
        info["parentRoles"] = parentRoles(element)
        info["detectedTextInput"] = isTextInput(element)
        info["app"] = appInfo(element)
        result["focus"] = info
        return result
    }

    private static func appFocusedInfo() -> [String: Any] {
        guard
            let app = NSWorkspace.shared.frontmostApplication,
            let element = appFocusedElement(app)
        else { return [:] }
        var info: [String: Any] = [:]
        info["role"] = axString(element, kAXRoleAttribute) ?? ""
        info["subrole"] = axString(element, kAXSubroleAttribute) ?? ""
        info["description"] = axString(element, kAXDescriptionAttribute) ?? ""
        info["editable"] = axBool(element, kAXIsEditableAttribute) ?? false
        info["parentRoles"] = parentRoles(element)
        info["detectedTextInput"] = isTextInput(element)
        return info
    }

    private static func appFocusedElement(_ app: NSRunningApplication) -> AXUIElement? {
        let appElement = AXUIElementCreateApplication(app.processIdentifier)
        AXUIElementSetMessagingTimeout(appElement, 0.5)
        guard
            let raw = attribute(appElement, kAXFocusedUIElementAttribute),
            CFGetTypeID(raw) == AXUIElementGetTypeID()
        else { return nil }
        let element = raw as! AXUIElement
        AXUIElementSetMessagingTimeout(element, 0.5)
        return element
    }

    private static func frontmostAppInfo() -> [String: Any] {
        guard let app = NSWorkspace.shared.frontmostApplication else { return [:] }
        let pid = app.processIdentifier
        let appElement = AXUIElementCreateApplication(pid)
        AXUIElementSetMessagingTimeout(appElement, 0.5)
        let names = attributeNames(appElement)
        let executable = app.executableURL?.path ?? ""
        var info: [String: Any] = [
            "pid": Int(pid),
            "name": app.localizedName ?? "",
            "bundleId": app.bundleIdentifier ?? "",
            "executable": app.executableURL?.lastPathComponent ?? "",
            "isElectron": executable.contains("Electron")
                || (app.bundleURL?.path.contains("Electron") ?? false),
            "attributes": names,
        ]
        for name in ["AXEnhancedUserInterface", "AXManualAccessibility"] {
            var settable = DarwinBoolean(false)
            let error = AXUIElementIsAttributeSettable(
                appElement,
                name as CFString,
                &settable
            )
            info["\(name)Present"] = names.contains(name)
            info["\(name)Settable"] = error == .success && settable.boolValue
        }
        var children: CFTypeRef?
        if AXUIElementCopyAttributeValue(appElement, kAXChildrenAttribute as CFString, &children) == .success {
            info["childrenCount"] = (children as? [AXUIElement])?.count ?? 0
        }
        return info
    }

    private static func focusedElementResult() -> (AXUIElement?, AXError) {
        guard AXIsProcessTrusted() else { return (nil, .apiDisabled) }
        let systemWide = AXUIElementCreateSystemWide()
        AXUIElementSetMessagingTimeout(systemWide, 0.3)
        var raw: CFTypeRef?
        let error = AXUIElementCopyAttributeValue(
            systemWide,
            kAXFocusedUIElementAttribute as CFString,
            &raw
        )
        guard
            error == .success,
            let raw,
            CFGetTypeID(raw) == AXUIElementGetTypeID()
        else { return (nil, error) }
        let element = raw as! AXUIElement
        AXUIElementSetMessagingTimeout(element, 0.3)
        return (element, .success)
    }

    private static func isTextInput(_ element: AXUIElement) -> Bool {
        if let role = attribute(element, kAXRoleAttribute) as? String {
            if textRoles.contains(role) {
                if role == "AXComboBox" {
                    return attribute(element, kAXIsEditableAttribute) as? Bool ?? true
                }
                return true
            }
        }
        if let editable = attribute(element, kAXIsEditableAttribute) as? Bool, editable {
            return true
        }
        return false
    }

    private static func parentRoles(_ element: AXUIElement) -> [String] {
        var roles: [String] = []
        var current: AXUIElement? = element
        for _ in 0..<10 {
            guard let node = current else { break }
            if let role = axString(node, kAXRoleAttribute), !role.isEmpty {
                roles.append(role)
            }
            guard
                let raw = attribute(node, kAXParentAttribute),
                CFGetTypeID(raw) == AXUIElementGetTypeID()
            else { break }
            current = (raw as! AXUIElement)
        }
        return roles
    }

    private static func appInfo(_ element: AXUIElement) -> [String: Any] {
        var pid: pid_t = 0
        guard AXUIElementGetPid(element, &pid) == .success, pid > 0 else { return [:] }
        var info: [String: Any] = ["pid": Int(pid)]
        guard let app = NSRunningApplication(processIdentifier: pid) else { return info }
        let executable = app.executableURL?.path ?? ""
        info["name"] = app.localizedName ?? ""
        info["bundleId"] = app.bundleIdentifier ?? ""
        info["executable"] = app.executableURL?.lastPathComponent ?? ""
        info["path"] = app.bundleURL?.path ?? ""
        info["isElectron"] = executable.contains("Electron")
            || (app.bundleURL?.path.contains("Electron") ?? false)

        let appElement = AXUIElementCreateApplication(pid)
        AXUIElementSetMessagingTimeout(appElement, 0.3)
        let names = attributeNames(appElement)
        for attributeName in ["AXEnhancedUserInterface", "AXManualAccessibility"] {
            var settable = DarwinBoolean(false)
            let error = AXUIElementIsAttributeSettable(
                appElement,
                attributeName as CFString,
                &settable
            )
            info["\(attributeName)Present"] = names.contains(attributeName)
            info["\(attributeName)Settable"] = error == .success && settable.boolValue
            if let value = attribute(appElement, attributeName) as? Bool {
                info["\(attributeName)Value"] = value
            }
        }
        return info
    }

    private static func attributeNames(_ element: AXUIElement) -> [String] {
        var names: CFArray?
        guard
            AXUIElementCopyAttributeNames(element, &names) == .success,
            let list = names as? [String]
        else { return [] }
        return list
    }

    private static func axString(_ element: AXUIElement, _ name: String) -> String? {
        attribute(element, name) as? String
    }

    private static func axBool(_ element: AXUIElement, _ name: String) -> Bool? {
        attribute(element, name) as? Bool
    }

    private static func attribute(_ element: AXUIElement, _ name: String) -> CFTypeRef? {
        var value: CFTypeRef?
        guard AXUIElementCopyAttributeValue(element, name as CFString, &value) == .success else {
            return nil
        }
        return value
    }
}
