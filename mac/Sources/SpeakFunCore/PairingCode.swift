import Foundation

public enum PairingCode {
    public static func generate(length: Int = 6) -> String {
        guard length > 0 else { return "" }
        return (0..<length).map { _ in String(Int.random(in: 0...9)) }.joined()
    }

    public static func isValid(_ code: String) -> Bool {
        code.count == 6 && code.allSatisfy { $0.isNumber }
    }

    public static func formatted(_ code: String) -> String {
        guard code.count == 6 else { return code }
        return "\(code.prefix(3)) \(code.suffix(3))"
    }
}

public enum TextChunker {
    public static func chunks(_ text: String, maxUTF16: Int = 20) -> [String] {
        guard !text.isEmpty, maxUTF16 > 0 else { return [] }
        var chunks: [String] = []
        var current = String()
        var units = 0

        for character in text {
            let characterUnits = character.unicodeScalars.reduce(0) { $0 + $1.utf16.count }
            if units + characterUnits > maxUTF16 && !current.isEmpty {
                chunks.append(current)
                current = ""
                units = 0
            }
            current.append(character)
            units += characterUnits
        }

        if !current.isEmpty {
            chunks.append(current)
        }
        return chunks
    }
}
