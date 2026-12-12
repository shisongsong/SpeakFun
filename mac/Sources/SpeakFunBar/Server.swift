import Foundation
import Network
import SpeakFunCore

protocol SpeakFunServerDelegate: AnyObject {
    func serverDidUpdate(_ snapshot: SpeakFunServer.Snapshot)
}

final class SpeakFunServer {
    struct Snapshot {
        var ready: Bool
        var port: UInt16
        var pairingCode: String
        var devices: [String]
        var webReady: Bool
        var error: String?
    }

    weak var delegate: SpeakFunServerDelegate?
    let webRoot: URL?

    private final class Client {
        let id = UUID()
        let socket: WebSocketConnection
        var name = "手机"
        var paired = false
        var lastSeen = Date()
        var warnedPermission = false

        init(socket: WebSocketConnection) {
            self.socket = socket
        }
    }

    private static let pairingCodeKey = "speakfun.pairingCode.v1"
    private static let hostPlatform = "macOS"

    private let queue = DispatchQueue(label: "com.speakfun.remote.server")
    private let input = InputEngine()
    private let focusMonitor = TextFocusMonitor()
    private var lastTextFocus = false
    private let preferredPort: UInt16
    private let serverName: String
    private var pairingCode: String
    private var actualPort: UInt16
    private var listener: NWListener?
    private var httpConnections: [ObjectIdentifier: HTTPConnection] = [:]
    private var clients: [UUID: Client] = [:]
    private var heartbeat: DispatchSourceTimer?
    private var draggingClientID: UUID?
    private var isReady = false
    private var lastError: String?
    private var stopped = false

    init(preferredPort overridePort: UInt16? = nil) {
        let environment = ProcessInfo.processInfo.environment
        let environmentPort = environment["SPEAKFUN_PORT"].flatMap { UInt16($0) }
        let port = overridePort ?? environmentPort ?? 8765
        let environmentCode = environment["SPEAKFUN_CODE"] ?? ""
        let storedCode = UserDefaults.standard.string(forKey: Self.pairingCodeKey) ?? ""
        let code: String
        if PairingCode.isValid(environmentCode) {
            code = environmentCode
        } else if PairingCode.isValid(storedCode) {
            code = storedCode
        } else {
            code = PairingCode.generate()
            UserDefaults.standard.set(code, forKey: Self.pairingCodeKey)
        }

        self.preferredPort = port
        self.actualPort = port
        self.pairingCode = code
        self.serverName = Host.current().localizedName ?? "Mac"
        self.webRoot = Self.locateWebRoot()
    }

    func snapshot() -> Snapshot {
        queue.sync {
            Snapshot(
                ready: isReady,
                port: actualPort,
                pairingCode: pairingCode,
                devices: pairedDevices(),
                webReady: webRoot != nil,
                error: lastError
            )
        }
    }

    func start() {
        focusMonitor.onFocusChange = { [weak self] focused in
            guard let self else { return }
            self.queue.async {
                self.broadcastTextFocus(focused)
            }
        }
        focusMonitor.start()
        queue.async { [weak self] in
            self?.startAttempt(index: 0)
        }
    }

    func stop() {
        focusMonitor.stop()
        queue.sync {
            stopped = true
            heartbeat?.cancel()
            heartbeat = nil
            listener?.cancel()
            listener = nil
            isReady = false
            if draggingClientID != nil {
                draggingClientID = nil
                input.dragEnd()
            }
            let pending = Array(httpConnections.values)
            httpConnections.removeAll()
            for http in pending {
                http.cancel()
            }
            let current = Array(clients.values)
            clients.removeAll()
            for client in current {
                client.socket.close(code: 1001, reason: "server shutting down")
            }
        }
    }

    func refreshPairingCode() {
        queue.async { [weak self] in
            guard let self else { return }
            self.pairingCode = PairingCode.generate()
            UserDefaults.standard.set(self.pairingCode, forKey: Self.pairingCodeKey)
            self.log("[pair] 配对码已刷新")
            self.publish()
        }
    }

    func releaseHTTPConnection(_ connection: HTTPConnection) {
        httpConnections.removeValue(forKey: ObjectIdentifier(connection))
    }

    func attach(webSocket: WebSocketConnection) {
        queue.async { [weak self] in
            guard let self, !self.stopped else {
                webSocket.close()
                return
            }
            let client = Client(socket: webSocket)
            self.clients[client.id] = client
            webSocket.onText = { [weak self] text in
                self?.handle(text: text, clientID: client.id)
            }
            webSocket.onClose = { [weak self] in
                self?.remove(clientID: client.id, closeSocket: false)
            }
            webSocket.start()
            self.publish()
        }
    }

    private func startAttempt(index: Int) {
        guard !stopped else { return }
        guard index < 5 else {
            lastError = L("端口 %d–%d 都被占用", Int(preferredPort), Int(preferredPort) + 4)
            publish()
            return
        }
        let portNumber = UInt16(Int(preferredPort) + index)
        guard let port = NWEndpoint.Port(rawValue: portNumber) else {
            lastError = L("端口不合法")
            publish()
            return
        }

        let parameters = NWParameters.tcp
        parameters.allowLocalEndpointReuse = true
        parameters.acceptLocalOnly = false

        do {
            let listener = try NWListener(using: parameters, on: port)
            self.listener = listener
            listener.stateUpdateHandler = { [weak self, weak listener] state in
                guard let self, let listener, self.listener === listener else { return }
                switch state {
                case .ready:
                    self.isReady = true
                    self.actualPort = listener.port?.rawValue ?? portNumber
                    self.lastError = nil
                    self.startHeartbeat()
                    self.log("[server] 监听 http://0.0.0.0:\(self.actualPort)")
                    self.publish()
                case .failed(let error):
                    self.listener = nil
                    self.isReady = false
                    listener.cancel()
                    if case .posix(let code) = error, code == .EADDRINUSE, index < 4 {
                        self.log("[server] 端口 \(portNumber) 已占用，尝试 \(portNumber + 1)")
                        self.startAttempt(index: index + 1)
                    } else {
                        self.lastError = L("无法启动服务：%@", error.localizedDescription)
                        self.log("[server] \(self.lastError ?? "")")
                        self.publish()
                    }
                default:
                    break
                }
            }
            listener.newConnectionHandler = { [weak self] connection in
                guard let self, !self.stopped else {
                    connection.cancel()
                    return
                }
                let http = HTTPConnection(connection: connection, server: self, queue: self.queue)
                self.httpConnections[ObjectIdentifier(http)] = http
                http.start()
            }
            listener.start(queue: queue)
        } catch {
            lastError = L("无法启动服务：%@", error.localizedDescription)
            publish()
        }
    }

    private func startHeartbeat() {
        guard heartbeat == nil else { return }
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now() + 5, repeating: 5, leeway: .seconds(1))
        timer.setEventHandler { [weak self] in
            self?.sweepClients()
        }
        timer.resume()
        heartbeat = timer
    }

    private func sweepClients() {
        let now = Date()
        let expired = clients.values
            .filter { now.timeIntervalSince($0.lastSeen) > 15 }
            .map { $0.id }
        guard !expired.isEmpty else { return }
        var removedPaired = false
        for id in expired {
            if let client = clients.removeValue(forKey: id) {
                if draggingClientID == id {
                    draggingClientID = nil
                    input.dragEnd()
                }
                if client.paired {
                    removedPaired = true
                    self.log("[pair] \(client.name) 心跳超时")
                }
                client.socket.close(code: 4000, reason: "heartbeat timeout")
            }
        }
        guard removedPaired else { return }
        broadcastStatus()
        publish()
    }

    private func handle(text: String, clientID: UUID) {
        guard let client = clients[clientID] else { return }
        client.lastSeen = Date()

        switch MessageParser.parse(Data(text.utf8)) {
        case .failure(let error):
            send(.error(error.description, code: "invalidMessage"), to: client)
        case .success(let message):
            switch message {
            case .hello(let code, let name):
                handleHello(client: client, code: code, name: name)
            case .ping(let time):
                guard client.paired else {
                    send(.error(L("请先完成配对"), code: "notPaired"), to: client)
                    return
                }
                send(.pong(t: time), to: client)
            default:
                guard client.paired else {
                    send(.error(L("请先完成配对"), code: "notPaired"), to: client)
                    return
                }
                guard input.isOperational else {
                    if !client.warnedPermission {
                        client.warnedPermission = true
                        send(
                            .error(
                                L("SpeakFun 还没有辅助功能权限，请在 Mac 菜单栏里开启"),
                                code: "missingAccessibility"
                            ),
                            to: client
                        )
                    }
                    return
                }
                apply(message, client: client)
            }
        }
    }

    private func handleHello(client: Client, code: String, name: String) {
        guard code == pairingCode else {
            send(
                .hello(
                    ok: false,
                    serverName: nil,
                    deviceCount: pairedDevices().count,
                    error: L("配对码不正确，请查看 Mac 菜单栏上的配对码"),
                    errorCode: "invalidCode",
                    platform: Self.hostPlatform
                ),
                to: client
            )
            client.socket.close(code: 4001, reason: "invalid pairing code")
            return
        }

        if !client.paired {
            client.paired = true
            client.name = name
            self.log("[pair] \(name) 已连接（共 \(pairedDevices().count) 台）")
        }

        send(
            .hello(
                ok: true,
                serverName: serverName,
                deviceCount: pairedDevices().count,
                error: nil,
                errorCode: nil,
                platform: Self.hostPlatform
            ),
            to: client
        )
        send(.textFocus(focused: lastTextFocus), to: client)
        broadcastStatus()
        publish()
    }

    private func broadcastTextFocus(_ focused: Bool) {
        guard focused != lastTextFocus else { return }
        lastTextFocus = focused
        log("[focus] 光标\(focused ? "进入" : "离开")输入框")
        for client in clients.values where client.paired {
            send(.textFocus(focused: focused), to: client)
        }
    }

    private func apply(_ message: ClientMessage, client: Client) {
        switch message {
        case .hello, .ping:
            break
        case .move(let dx, let dy):
            input.move(dx: dx, dy: dy)
        case .click(let button, let count):
            draggingClientID = nil
            input.click(button: button, count: count)
        case .dragStart:
            draggingClientID = client.id
            input.dragStart()
        case .dragEnd:
            draggingClientID = nil
            input.dragEnd()
        case .scroll(let dx, let dy):
            input.scroll(dx: dx, dy: dy)
        case .text(let text):
            input.type(text: text)
        case .key(let name, let mods):
            if !input.press(name: name, mods: mods) {
                send(.error(L("不支持的按键：%@", name), code: "unsupportedKey"), to: client)
            }
        }
    }

    private func send(_ message: ServerMessage, to client: Client) {
        client.socket.send(message.jsonString())
    }

    private func broadcastStatus() {
        let count = pairedDevices().count
        for client in clients.values where client.paired {
            send(.status(deviceCount: count), to: client)
        }
    }

    private func remove(clientID: UUID, closeSocket: Bool) {
        guard let client = clients.removeValue(forKey: clientID) else { return }
        if closeSocket { client.socket.close() }
        if draggingClientID == clientID {
            draggingClientID = nil
            input.dragEnd()
        }
        guard client.paired else { return }
        self.log("[pair] \(client.name) 已断开（剩余 \(pairedDevices().count) 台）")
        broadcastStatus()
        publish()
    }

    private func pairedDevices() -> [String] {
        clients.values.filter { $0.paired }.map { $0.name }.sorted()
    }

    private func publish() {
        let snapshot = Snapshot(
            ready: isReady,
            port: actualPort,
            pairingCode: pairingCode,
            devices: pairedDevices(),
            webReady: webRoot != nil,
            error: lastError
        )
        DispatchQueue.main.async { [weak self] in
            self?.delegate?.serverDidUpdate(snapshot)
        }
    }

    private func log(_ message: String) {
        guard let data = (message + "\n").data(using: .utf8) else { return }
        FileHandle.standardOutput.write(data)
    }

    private static func locateWebRoot() -> URL? {
        let fileManager = FileManager.default

        func valid(_ url: URL) -> URL? {
            let index = url.appendingPathComponent("index.html")
            var isDirectory: ObjCBool = false
            guard fileManager.fileExists(atPath: index.path, isDirectory: &isDirectory) else {
                return nil
            }
            return isDirectory.boolValue ? nil : url
        }

        if
            let raw = ProcessInfo.processInfo.environment["SPEAKFUN_WEB_ROOT"],
            let url = valid(URL(fileURLWithPath: raw, isDirectory: true))
        {
            return url
        }
        if
            let resources = Bundle.main.resourceURL,
            let url = valid(resources.appendingPathComponent("web", isDirectory: true))
        {
            return url
        }

        let current = URL(fileURLWithPath: fileManager.currentDirectoryPath, isDirectory: true)
        let candidates = [
            current.appendingPathComponent("frontend/dist", isDirectory: true),
            current.appendingPathComponent("../frontend/dist", isDirectory: true),
            current.appendingPathComponent("dist/web", isDirectory: true),
        ]
        for candidate in candidates {
            if let url = valid(candidate.standardizedFileURL) {
                return url
            }
        }
        return nil
    }
}
