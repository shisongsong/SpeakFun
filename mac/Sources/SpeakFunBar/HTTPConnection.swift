import Foundation
import Network

final class HTTPConnection {
    private static let headerLimit = 65_536

    private let connection: NWConnection
    private weak var server: SpeakFunServer?
    private let queue: DispatchQueue
    private var buffer = Data()
    private var handled = false
    private var cancelled = false
    private var timeoutWork: DispatchWorkItem?

    init(connection: NWConnection, server: SpeakFunServer, queue: DispatchQueue) {
        self.connection = connection
        self.server = server
        self.queue = queue
    }

    func start() {
        connection.stateUpdateHandler = { [weak self] state in
            switch state {
            case .failed, .cancelled:
                self?.cancel()
            default:
                break
            }
        }
        connection.start(queue: queue)
        let timeout = DispatchWorkItem { [weak self] in
            self?.cancel()
        }
        timeoutWork = timeout
        queue.asyncAfter(deadline: .now() + 15, execute: timeout)
        receive()
    }

    private func receive() {
        connection.receive(minimumIncompleteLength: 1, maximumLength: 16_384) {
            [weak self] data, _, isComplete, error in
            guard let self, !self.cancelled, !self.handled else { return }
            if let data, !data.isEmpty {
                self.buffer.append(data)
                if self.buffer.count > Self.headerLimit {
                    self.respond(
                        status: 431,
                        reason: "Request Header Fields Too Large",
                        body: Data("请求头过大".utf8),
                        contentType: "text/plain; charset=utf-8"
                    )
                    return
                }
                if self.extractRequest() { return }
            }
            if error != nil || isComplete {
                self.cancel()
                return
            }
            self.receive()
        }
    }

    private func extractRequest() -> Bool {
        guard let range = buffer.range(of: Data("\r\n\r\n".utf8)) else { return false }
        let headerData = buffer.subdata(in: buffer.startIndex..<range.lowerBound)
        let remainder = buffer.subdata(in: range.upperBound..<buffer.endIndex)
        buffer.removeAll(keepingCapacity: false)
        handled = true
        handle(headerData: headerData, remainder: remainder)
        return true
    }

    private func handle(headerData: Data, remainder: Data) {
        guard let headerText = String(data: headerData, encoding: .utf8) else {
            respond(
                status: 400,
                reason: "Bad Request",
                body: Data("请求格式不正确".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }
        let lines = headerText.components(separatedBy: "\r\n")
        guard let requestLine = lines.first else {
            respond(
                status: 400,
                reason: "Bad Request",
                body: Data("请求格式不正确".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }
        let parts = requestLine.split(separator: " ", omittingEmptySubsequences: true)
        guard parts.count >= 2 else {
            respond(
                status: 400,
                reason: "Bad Request",
                body: Data("请求格式不正确".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }
        let method = String(parts[0]).uppercased()
        let target = String(parts[1])

        var headers: [String: String] = [:]
        for line in lines.dropFirst() {
            guard let colon = line.firstIndex(of: ":") else { continue }
            let name = line[..<colon].trimmingCharacters(in: .whitespaces).lowercased()
            let value = line[line.index(after: colon)...].trimmingCharacters(in: .whitespaces)
            if !name.isEmpty { headers[name] = value }
        }

        let path = target.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false)
            .first.map(String.init) ?? "/"

        if path == "/ws" {
            guard
                method == "GET",
                headers["upgrade"]?.lowercased() == "websocket",
                let key = headers["sec-websocket-key"],
                !key.isEmpty
            else {
                respond(
                    status: 400,
                    reason: "Bad Request",
                    body: Data("缺少 WebSocket 握手头".utf8),
                    contentType: "text/plain; charset=utf-8"
                )
                return
            }
            upgrade(key: key, remainder: remainder)
            return
        }

        if path == "/__diag" {
            guard method == "GET", isLoopbackClient else {
                respond(
                    status: 404,
                    reason: "Not Found",
                    body: Data("Not found".utf8),
                    contentType: "text/plain; charset=utf-8"
                )
                return
            }
            let payload = TextFocusMonitor.diagnostics()
            let body = (try? JSONSerialization.data(withJSONObject: payload, options: [.sortedKeys]))
                ?? Data("{}".utf8)
            respond(
                status: 200,
                reason: "OK",
                body: body,
                contentType: "application/json; charset=utf-8"
            )
            return
        }

        guard method == "GET" || method == "HEAD" else {
            respond(
                status: 405,
                reason: "Method Not Allowed",
                body: Data("只支持 GET".utf8),
                contentType: "text/plain; charset=utf-8",
                extraHeaders: ["Allow": "GET, HEAD"]
            )
            return
        }
        serve(path: path, headOnly: method == "HEAD")
    }

    private var isLoopbackClient: Bool {
        guard case let .hostPort(host, _) = connection.endpoint else { return false }
        switch host {
        case .ipv4(let address):
            return "\(address)" == "127.0.0.1"
        case .ipv6(let address):
            let text = "\(address)"
            return text == "::1" || text == "0:0:0:0:0:0:0:1"
        case .name(let name, _):
            return name.lowercased() == "localhost"
        @unknown default:
            return false
        }
    }

    private func upgrade(key: String, remainder: Data) {
        guard let accept = WebSocketHandshake.accept(for: key) else {
            respond(
                status: 400,
                reason: "Bad Request",
                body: Data("WebSocket key 不合法".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }
        let response = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: \(accept)\r\n\r\n"
        connection.send(content: Data(response.utf8), completion: .contentProcessed { [weak self] error in
            guard let self else { return }
            if error != nil {
                self.cancel()
                return
            }
            self.connection.stateUpdateHandler = nil
            self.timeoutWork?.cancel()
            guard let server = self.server else {
                self.cancel()
                return
            }
            let socket = WebSocketConnection(
                connection: self.connection,
                initialBuffer: remainder,
                queue: self.queue
            )
            server.attach(webSocket: socket)
            server.releaseHTTPConnection(self)
        })
    }

    private func serve(path: String, headOnly: Bool) {
        guard let webRoot = server?.webRoot else {
            let page = """
            <!doctype html>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width,initial-scale=1">
            <body style="font-family:system-ui;padding:40px;background:#F7F0E4;color:#2B2622">
            <h1>手机端页面还没打包</h1>
            <p>先运行 <code>npm run web:build</code>，或使用 <code>npm run dev</code>。</p>
            </body>
            """
            respond(
                status: 503,
                reason: "Service Unavailable",
                body: Data(page.utf8),
                contentType: "text/html; charset=utf-8"
            )
            return
        }

        guard var decoded = path.removingPercentEncoding, !decoded.contains("\0") else {
            respond(
                status: 400,
                reason: "Bad Request",
                body: Data("路径不合法".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }
        if decoded == "/" { decoded = "/index.html" }

        let root = webRoot.standardizedFileURL
        let relative = String(decoded.drop(while: { $0 == "/" }))
        var fileURL = root.appendingPathComponent(relative).standardizedFileURL
        let rootPath = root.path == "/" ? "/" : root.path + "/"
        guard fileURL.path.hasPrefix(rootPath) else {
            respond(
                status: 403,
                reason: "Forbidden",
                body: Data("Forbidden".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }

        let fileManager = FileManager.default
        var isDirectory: ObjCBool = false
        if !fileManager.fileExists(atPath: fileURL.path, isDirectory: &isDirectory) {
            if fileURL.pathExtension.isEmpty {
                fileURL = root.appendingPathComponent("index.html")
            }
        } else if isDirectory.boolValue {
            fileURL.appendPathComponent("index.html")
        }

        guard
            fileManager.fileExists(atPath: fileURL.path),
            let data = try? Data(contentsOf: fileURL)
        else {
            respond(
                status: 404,
                reason: "Not Found",
                body: Data("Not found".utf8),
                contentType: "text/plain; charset=utf-8"
            )
            return
        }

        respond(
            status: 200,
            reason: "OK",
            body: headOnly ? Data() : data,
            contentType: Self.mimeType(for: fileURL.pathExtension),
            headOnly: headOnly,
            contentLengthOverride: data.count
        )
    }

    private func respond(
        status: Int,
        reason: String,
        body: Data,
        contentType: String,
        extraHeaders: [String: String] = [:],
        headOnly: Bool = false,
        contentLengthOverride: Int? = nil
    ) {
        guard !cancelled else { return }
        let length = contentLengthOverride ?? body.count
        var head = "HTTP/1.1 \(status) \(reason)\r\n"
        head += "Content-Type: \(contentType)\r\n"
        head += "Content-Length: \(length)\r\n"
        head += "Cache-Control: no-cache\r\n"
        head += "Connection: close\r\n"
        for (name, value) in extraHeaders {
            head += "\(name): \(value)\r\n"
        }
        head += "\r\n"

        var payload = Data(head.utf8)
        if !headOnly { payload.append(body) }
        connection.send(content: payload, completion: .contentProcessed { [weak self] _ in
            self?.cancel()
        })
    }

    func cancel() {
        guard !cancelled else { return }
        cancelled = true
        timeoutWork?.cancel()
        timeoutWork = nil
        connection.stateUpdateHandler = nil
        connection.cancel()
        server?.releaseHTTPConnection(self)
    }

    private static func mimeType(for pathExtension: String) -> String {
        switch pathExtension.lowercased() {
        case "html", "htm": return "text/html; charset=utf-8"
        case "js", "mjs": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "webmanifest": return "application/manifest+json"
        case "woff2": return "font/woff2"
        case "woff": return "font/woff"
        case "map": return "application/json; charset=utf-8"
        case "txt": return "text/plain; charset=utf-8"
        default: return "application/octet-stream"
        }
    }
}
