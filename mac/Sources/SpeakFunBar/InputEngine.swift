import ApplicationServices
import CoreGraphics
import Foundation
import SpeakFunCore

final class InputEngine {
    static let isDryRun: Bool = {
        let raw = (ProcessInfo.processInfo.environment["SPEAKFUN_DRY_RUN"] ?? "").lowercased()
        return raw == "1" || raw == "true" || raw == "yes"
    }()

    private let source = CGEventSource(stateID: .hidSystemState)
    private var dragging = false

    var isTrusted: Bool {
        AXIsProcessTrusted()
    }

    var isOperational: Bool {
        Self.isDryRun || isTrusted
    }

    func move(dx: Double, dy: Double) {
        let stepX = clamp(dx)
        let stepY = clamp(dy)
        guard stepX != 0 || stepY != 0 else { return }
        guard !Self.isDryRun else { return }
        guard let current = CGEvent(source: nil)?.location else { return }
        let target = CGPoint(x: current.x + stepX, y: current.y + stepY)
        let type: CGEventType = dragging ? .leftMouseDragged : .mouseMoved
        guard
            let event = CGEvent(
                mouseEventSource: source,
                mouseType: type,
                mouseCursorPosition: target,
                mouseButton: .left
            )
        else { return }
        event.post(tap: .cghidEventTap)
    }

    func click(button: String, count: Int) {
        if Self.isDryRun {
            log("click \(button) x\(count)")
            return
        }
        if dragging { dragEnd() }
        let isRight = button == "right"
        let downType: CGEventType = isRight ? .rightMouseDown : .leftMouseDown
        let upType: CGEventType = isRight ? .rightMouseUp : .leftMouseUp
        let mouseButton: CGMouseButton = isRight ? .right : .left
        guard let current = CGEvent(source: nil)?.location else { return }
        let clicks = max(1, min(3, count))
        for index in 1...clicks {
            if
                let down = CGEvent(
                    mouseEventSource: source,
                    mouseType: downType,
                    mouseCursorPosition: current,
                    mouseButton: mouseButton
                )
            {
                down.setIntegerValueField(.mouseEventClickState, value: Int64(index))
                down.post(tap: .cghidEventTap)
            }
            Thread.sleep(forTimeInterval: 0.012)
            if
                let up = CGEvent(
                    mouseEventSource: source,
                    mouseType: upType,
                    mouseCursorPosition: current,
                    mouseButton: mouseButton
                )
            {
                up.setIntegerValueField(.mouseEventClickState, value: Int64(index))
                up.post(tap: .cghidEventTap)
            }
            if index < clicks { Thread.sleep(forTimeInterval: 0.04) }
        }
        log("click \(button) x\(clicks)")
    }

    func dragStart() {
        if Self.isDryRun {
            log("dragStart")
            return
        }
        guard !dragging else { return }
        dragging = true
        guard let current = CGEvent(source: nil)?.location else { return }
        CGEvent(
            mouseEventSource: source,
            mouseType: .leftMouseDown,
            mouseCursorPosition: current,
            mouseButton: .left
        )?.post(tap: .cghidEventTap)
    }

    func dragEnd() {
        if Self.isDryRun {
            log("dragEnd")
            return
        }
        guard dragging else { return }
        dragging = false
        guard let current = CGEvent(source: nil)?.location else { return }
        CGEvent(
            mouseEventSource: source,
            mouseType: .leftMouseUp,
            mouseCursorPosition: current,
            mouseButton: .left
        )?.post(tap: .cghidEventTap)
    }

    func scroll(dx: Double, dy: Double) {
        let stepX = Int32(clamp(dx, limit: 10_000).rounded())
        let stepY = Int32(clamp(dy, limit: 10_000).rounded())
        guard stepX != 0 || stepY != 0 else { return }
        guard !Self.isDryRun else { return }
        guard
            let event = CGEvent(
                scrollWheelEvent2Source: source,
                units: .pixel,
                wheelCount: 2,
                wheel1: stepY,
                wheel2: stepX,
                wheel3: 0
            )
        else { return }
        event.post(tap: .cghidEventTap)
    }

    func type(text: String) {
        let safe = String(text.prefix(4096))
        guard !safe.isEmpty else { return }
        if Self.isDryRun {
            log("text \(String(reflecting: safe))")
            return
        }
        for chunk in TextChunker.chunks(safe, maxUTF16: 20) {
            let units = Array(chunk.utf16)
            guard !units.isEmpty else { continue }
            units.withUnsafeBufferPointer { buffer in
                if
                    let down = CGEvent(
                        keyboardEventSource: source,
                        virtualKey: 0,
                        keyDown: true
                    )
                {
                    down.keyboardSetUnicodeString(
                        stringLength: buffer.count,
                        unicodeString: buffer.baseAddress
                    )
                    down.post(tap: .cghidEventTap)
                }
                if
                    let up = CGEvent(
                        keyboardEventSource: source,
                        virtualKey: 0,
                        keyDown: false
                    )
                {
                    up.keyboardSetUnicodeString(
                        stringLength: buffer.count,
                        unicodeString: buffer.baseAddress
                    )
                    up.post(tap: .cghidEventTap)
                }
            }
        }
        log("text \(String(reflecting: String(safe.prefix(40))))")
    }

    @discardableResult
    func press(name: String, mods: [String]) -> Bool {
        guard let keyCode = KeyMap.keyCode(for: name) else { return false }
        let flags = KeyMap.flags(for: mods)
        if Self.isDryRun {
            log("key \(name) [\(mods.joined(separator: "+"))]")
            return true
        }
        if
            let down = CGEvent(
                keyboardEventSource: source,
                virtualKey: keyCode,
                keyDown: true
            )
        {
            down.flags = flags
            down.post(tap: .cghidEventTap)
        }
        Thread.sleep(forTimeInterval: 0.012)
        if
            let up = CGEvent(
                keyboardEventSource: source,
                virtualKey: keyCode,
                keyDown: false
            )
        {
            up.flags = flags
            up.post(tap: .cghidEventTap)
        }
        log("key \(name) [\(mods.joined(separator: "+"))]")
        return true
    }

    private func clamp(_ value: Double, limit: Double = 1_000) -> Double {
        guard value.isFinite else { return 0 }
        return max(-limit, min(limit, value))
    }

    private func log(_ message: String) {
        guard let data = "[input] \(message)\n".data(using: .utf8) else { return }
        FileHandle.standardOutput.write(data)
    }
}
