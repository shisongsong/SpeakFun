import CryptoKit
import Foundation
import Network

enum WebSocketHandshake {
    private static let guid = "258EAFA5-E914-47DA-95CA-C5AB0DC85B11"

    static func accept(for key: String) -> String? {
        guard !key.isEmpty else { return nil }
        let digest = Insecure.SHA1.hash(data: Data((key + guid).utf8))
        return Data(digest).base64EncodedString()
    }
}

final class WebSocketConnection {
    private static let maxFrameSize = 1_048_576

    private let connection: NWConnection
    private let queue: DispatchQueue
    private var buffer: [UInt8]
    private var fragments: [UInt8] = []
    private var fragmentOpcode: UInt8?
    private var closing = false
    private var closed = false

    var onText: ((String) -> Void)?
    var onClose: (() -> Void)?

    init(connection: NWConnection, initialBuffer: Data = Data(), queue: DispatchQueue) {
        self.connection = connection
        self.queue = queue
        self.buffer = Array(initialBuffer)
    }

    func start() {
        guard !closed, !closing else { return }
        receive()
    }

    func send(_ text: String) {
        guard !closed, !closing, let data = text.data(using: .utf8) else { return }
        sendFrame(opcode: 0x1, payload: Array(data))
    }

    func close(code: UInt16 = 1000, reason: String = "") {
        guard !closed, !closing else { return }
        closing = true
        var payload: [UInt8] = [UInt8(code >> 8), UInt8(code & 0xFF)]
        payload.append(contentsOf: Array(reason.utf8.prefix(120)))
        let frame = makeFrame(opcode: 0x8, payload: payload, mask: false)
        connection.send(content: Data(frame), completion: .contentProcessed { [weak self] _ in
            self?.finish()
        })
    }

    private func receive() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 1 << 16) {
            [weak self] data, _, isComplete, error in
            guard let self, !self.closed, !self.closing else { return }
            if let data, !data.isEmpty {
                self.buffer.append(contentsOf: data)
                self.processBuffer()
            }
            if let error {
                self.finish(error: error)
                return
            }
            if isComplete {
                self.finish()
                return
            }
            if !self.closed, !self.closing {
                self.receive()
            }
        }
    }

    private func processBuffer() {
        while !closed, !closing {
            guard buffer.count >= 2 else { return }
            let first = buffer[0]
            let second = buffer[1]
            let isFinal = first & 0x80 != 0
            let opcode = first & 0x0F
            let masked = second & 0x80 != 0
            guard masked else {
                close(code: 1002, reason: "client frames must be masked")
                return
            }

            var payloadLength = Int(second & 0x7F)
            var headerLength = 2
            if payloadLength == 126 {
                guard buffer.count >= 4 else { return }
                payloadLength = Int(buffer[2]) << 8 | Int(buffer[3])
                headerLength = 4
            } else if payloadLength == 127 {
                guard buffer.count >= 10 else { return }
                var length: UInt64 = 0
                for index in 2..<10 {
                    length = (length << 8) | UInt64(buffer[index])
                }
                guard length <= UInt64(Self.maxFrameSize) else {
                    close(code: 1009, reason: "frame too large")
                    return
                }
                payloadLength = Int(length)
                headerLength = 10
            }
            guard payloadLength <= Self.maxFrameSize else {
                close(code: 1009, reason: "frame too large")
                return
            }
            let totalLength = headerLength + 4 + payloadLength
            guard buffer.count >= totalLength else { return }

            let mask = Array(buffer[(headerLength)..<(headerLength + 4)])
            var payload = Array(buffer[(headerLength + 4)..<totalLength])
            for index in 0..<payload.count {
                payload[index] ^= mask[index % 4]
            }
            buffer.removeFirst(totalLength)

            if opcode >= 0x8 {
                guard isFinal, payload.count <= 125 else {
                    close(code: 1002, reason: "invalid control frame")
                    return
                }
                handleControlFrame(opcode: opcode, payload: payload)
                continue
            }

            handleDataFrame(opcode: opcode, isFinal: isFinal, payload: payload)
        }
    }

    private func handleControlFrame(opcode: UInt8, payload: [UInt8]) {
        switch opcode {
        case 0x8:
            close(code: 1000, reason: "")
        case 0x9:
            let frame = makeFrame(opcode: 0xA, payload: payload, mask: false)
            connection.send(content: Data(frame), completion: .contentProcessed { _ in })
        case 0xA:
            break
        default:
            close(code: 1002, reason: "unsupported opcode")
        }
    }

    private func handleDataFrame(opcode: UInt8, isFinal: Bool, payload: [UInt8]) {
        switch opcode {
        case 0x1, 0x2:
            guard fragmentOpcode == nil else {
                close(code: 1002, reason: "unexpected fragment")
                return
            }
            if isFinal {
                deliver(opcode: opcode, payload: payload)
            } else {
                fragmentOpcode = opcode
                fragments = payload
            }
        case 0x0:
            guard let original = fragmentOpcode else {
                close(code: 1002, reason: "unexpected continuation")
                return
            }
            guard fragments.count + payload.count <= Self.maxFrameSize else {
                close(code: 1009, reason: "message too large")
                return
            }
            fragments.append(contentsOf: payload)
            if isFinal {
                let data = fragments
                fragmentOpcode = nil
                fragments = []
                deliver(opcode: original, payload: data)
            }
        default:
            close(code: 1002, reason: "unsupported opcode")
        }
    }

    private func deliver(opcode: UInt8, payload: [UInt8]) {
        guard opcode == 0x1 else {
            close(code: 1003, reason: "text frames only")
            return
        }
        guard let text = String(bytes: payload, encoding: .utf8) else {
            close(code: 1007, reason: "invalid utf-8")
            return
        }
        onText?(text)
    }

    private func makeFrame(opcode: UInt8, payload: [UInt8], mask: Bool) -> [UInt8] {
        var frame: [UInt8] = [0x80 | opcode]
        let maskBit: UInt8 = mask ? 0x80 : 0
        let count = payload.count
        if count < 126 {
            frame.append(maskBit | UInt8(count))
        } else if count <= 0xFFFF {
            frame.append(maskBit | 126)
            frame.append(UInt8((count >> 8) & 0xFF))
            frame.append(UInt8(count & 0xFF))
        } else {
            frame.append(maskBit | 127)
            var length = UInt64(count)
            var bytes = [UInt8](repeating: 0, count: 8)
            for index in (0..<8).reversed() {
                bytes[index] = UInt8(length & 0xFF)
                length >>= 8
            }
            frame.append(contentsOf: bytes)
        }
        if mask {
            let key: [UInt8] = [
                UInt8.random(in: 0...255), UInt8.random(in: 0...255),
                UInt8.random(in: 0...255), UInt8.random(in: 0...255),
            ]
            frame.append(contentsOf: key)
            for (index, byte) in payload.enumerated() {
                frame.append(byte ^ key[index % 4])
            }
        } else {
            frame.append(contentsOf: payload)
        }
        return frame
    }

    private func sendFrame(opcode: UInt8, payload: [UInt8]) {
        let frame = makeFrame(opcode: opcode, payload: payload, mask: false)
        connection.send(content: Data(frame), completion: .contentProcessed { _ in })
    }

    private func finish(error: NWError? = nil) {
        guard !closed else { return }
        closed = true
        connection.stateUpdateHandler = nil
        connection.cancel()
        let handler = onClose
        onText = nil
        onClose = nil
        handler?()
    }
}
