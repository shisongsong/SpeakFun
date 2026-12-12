import Foundation

public enum ClientMessage: Equatable {
    case hello(code: String, name: String)
    case ping(t: Double)
    case move(dx: Double, dy: Double)
    case click(button: String, count: Int)
    case dragStart
    case dragEnd
    case scroll(dx: Double, dy: Double)
    case text(String)
    case key(name: String, mods: [String])
}

public enum MessageParseError: Error, Equatable, CustomStringConvertible {
    case invalidJSON
    case notAnObject
    case missingType
    case unknownType(String)
    case invalidField(String)

    public var description: String {
        switch self {
        case .invalidJSON: return "消息不是合法 JSON"
        case .notAnObject: return "消息必须是 JSON 对象"
        case .missingType: return "消息缺少 type"
        case .unknownType(let type): return "未知消息类型：\(type)"
        case .invalidField(let field): return "消息字段不合法：\(field)"
        }
    }
}

public enum MessageParser {
    public static func parse(_ data: Data) -> Result<ClientMessage, MessageParseError> {
        guard let object = try? JSONSerialization.jsonObject(with: data) else {
            return .failure(.invalidJSON)
        }
        guard let dict = object as? [String: Any] else {
            return .failure(.notAnObject)
        }
        guard let type = dict["type"] as? String else {
            return .failure(.missingType)
        }

        switch type {
        case "hello":
            guard let code = dict["code"] as? String else {
                return .failure(.invalidField("code"))
            }
            let name = (dict["name"] as? String).flatMap { $0.isEmpty ? nil : $0 } ?? "手机"
            return .success(.hello(code: code, name: String(name.prefix(40))))
        case "ping":
            return .success(.ping(t: number(dict["t"]) ?? 0))
        case "move":
            guard let dx = number(dict["dx"]), let dy = number(dict["dy"]) else {
                return .failure(.invalidField("dx/dy"))
            }
            return .success(.move(dx: dx, dy: dy))
        case "click":
            let button = (dict["button"] as? String) ?? "left"
            guard button == "left" || button == "right" else {
                return .failure(.invalidField("button"))
            }
            let count = Int(number(dict["count"]) ?? 1)
            return .success(.click(button: button, count: max(1, min(count, 3))))
        case "dragStart":
            return .success(.dragStart)
        case "dragEnd":
            return .success(.dragEnd)
        case "scroll":
            guard let dx = number(dict["dx"]), let dy = number(dict["dy"]) else {
                return .failure(.invalidField("dx/dy"))
            }
            return .success(.scroll(dx: dx, dy: dy))
        case "text":
            guard let text = dict["text"] as? String else {
                return .failure(.invalidField("text"))
            }
            guard !text.isEmpty else {
                return .failure(.invalidField("text"))
            }
            return .success(.text(text))
        case "key":
            guard let name = dict["name"] as? String, !name.isEmpty else {
                return .failure(.invalidField("name"))
            }
            let mods = (dict["mods"] as? [Any])?.compactMap { $0 as? String } ?? []
            return .success(.key(name: name, mods: mods))
        default:
            return .failure(.unknownType(type))
        }
    }

    private static func number(_ value: Any?) -> Double? {
        if let number = value as? NSNumber {
            return number.doubleValue
        }
        if let number = value as? Double {
            return number
        }
        if let number = value as? Int {
            return Double(number)
        }
        return nil
    }
}

public enum ServerMessage {
    case hello(
        ok: Bool,
        serverName: String?,
        deviceCount: Int,
        error: String?,
        errorCode: String?,
        platform: String
    )
    case pong(t: Double)
    case status(deviceCount: Int)
    case textFocus(focused: Bool)
    case error(String, code: String?)

    public func jsonString() -> String {
        var dict: [String: Any] = [:]
        switch self {
        case .hello(let ok, let serverName, let deviceCount, let error, let errorCode, let platform):
            dict["type"] = "hello"
            dict["ok"] = ok
            dict["deviceCount"] = deviceCount
            dict["platform"] = platform
            if let serverName { dict["serverName"] = serverName }
            if let error { dict["error"] = error }
            if let errorCode { dict["errorCode"] = errorCode }
        case .pong(let t):
            dict["type"] = "pong"
            dict["t"] = t
        case .status(let deviceCount):
            dict["type"] = "status"
            dict["deviceCount"] = deviceCount
        case .textFocus(let focused):
            dict["type"] = "textFocus"
            dict["focused"] = focused
        case .error(let message, let code):
            dict["type"] = "error"
            dict["message"] = message
            if let code { dict["code"] = code }
        }
        guard
            let data = try? JSONSerialization.data(withJSONObject: dict),
            let string = String(data: data, encoding: .utf8)
        else {
            return "{\"type\":\"error\",\"message\":\"encode failed\"}"
        }
        return string
    }
}
