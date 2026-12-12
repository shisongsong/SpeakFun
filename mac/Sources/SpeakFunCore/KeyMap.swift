import CoreGraphics

public enum SpecialKey: String, CaseIterable {
    case enter
    case tab
    case escape
    case backspace
    case delete
    case space
    case arrowup
    case arrowdown
    case arrowleft
    case arrowright
    case home
    case end
    case pageup
    case pagedown

    public var keyCode: CGKeyCode {
        switch self {
        case .enter: return 36
        case .tab: return 48
        case .escape: return 53
        case .backspace: return 51
        case .delete: return 117
        case .space: return 49
        case .arrowup: return 126
        case .arrowdown: return 125
        case .arrowleft: return 123
        case .arrowright: return 124
        case .home: return 115
        case .end: return 119
        case .pageup: return 116
        case .pagedown: return 121
        }
    }
}

public enum KeyMap {
    private static let characterCodes: [Character: CGKeyCode] = [
        "a": 0, "s": 1, "d": 2, "f": 3, "h": 4, "g": 5,
        "z": 6, "x": 7, "c": 8, "v": 9, "b": 11, "q": 12,
        "w": 13, "e": 14, "r": 15, "y": 16, "t": 17,
        "1": 18, "2": 19, "3": 20, "4": 21, "6": 22,
        "5": 23, "9": 25, "7": 26, "8": 28, "0": 29,
        "o": 31, "u": 32, "i": 34, "p": 35,
        "l": 37, "j": 38, "k": 40,
        "n": 45, "m": 46,
        "=": 24, "-": 27, "]": 30, "[": 33, "'": 39,
        ";": 41, "\\": 42, ",": 43, "/": 44, ".": 47, "`": 50,
    ]

    public static func keyCode(for name: String) -> CGKeyCode? {
        let normalized = name.lowercased()
        if let special = SpecialKey(rawValue: normalized) {
            return special.keyCode
        }
        if normalized == "esc" { return SpecialKey.escape.keyCode }
        if normalized == "return" { return SpecialKey.enter.keyCode }
        if normalized == "del" { return SpecialKey.delete.keyCode }
        guard normalized.count == 1, let character = normalized.first else {
            return nil
        }
        return characterCodes[character]
    }

    public static func flags(for mods: [String]) -> CGEventFlags {
        var flags: CGEventFlags = []
        for mod in mods {
            switch mod.lowercased() {
            case "cmd", "command", "meta": flags.insert(.maskCommand)
            case "opt", "option", "alt": flags.insert(.maskAlternate)
            case "ctrl", "control": flags.insert(.maskControl)
            case "shift": flags.insert(.maskShift)
            default: break
            }
        }
        return flags
    }
}
