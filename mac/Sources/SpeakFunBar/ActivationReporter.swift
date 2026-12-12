import Foundation

enum ActivationReporter {
    private static let enabledKey = "speakfun.anonymousInstallStats"
    private static let installIDKey = "speakfun.installID.v1"
    private static let reportedKey = "speakfun.activationReported.v1"
    private static let endpoint = URL(string: "https://speakfun.openanthropic.com/api/activate")!

    static var isEnabled: Bool {
        UserDefaults.standard.bool(forKey: enabledKey)
    }

    static func setEnabled(_ enabled: Bool) {
        UserDefaults.standard.set(enabled, forKey: enabledKey)
        if enabled {
            reportIfNeeded()
        }
    }

    static func reportIfNeeded() {
        let defaults = UserDefaults.standard
        guard isEnabled, !defaults.bool(forKey: reportedKey) else { return }

        let installID: String
        if let stored = defaults.string(forKey: installIDKey), !stored.isEmpty {
            installID = stored
        } else {
            installID = UUID().uuidString.lowercased()
            defaults.set(installID, forKey: installIDKey)
        }

        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "unknown"
        let build = info?["CFBundleVersion"] as? String ?? "0"
        let os = ProcessInfo.processInfo.operatingSystemVersion
        let payload: [String: Any] = [
            "installId": installID,
            "version": version,
            "build": build,
            "platform": "macOS",
            "osVersion": "\(os.majorVersion).\(os.minorVersion).\(os.patchVersion)",
        ]

        guard let body = try? JSONSerialization.data(withJSONObject: payload) else { return }
        var request = URLRequest(url: endpoint)
        request.httpMethod = "POST"
        request.httpBody = body
        request.timeoutInterval = 8
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("SpeakFun/\(version)", forHTTPHeaderField: "User-Agent")

        URLSession.shared.dataTask(with: request) { _, response, _ in
            guard
                let http = response as? HTTPURLResponse,
                (200..<300).contains(http.statusCode)
            else { return }
            UserDefaults.standard.set(true, forKey: reportedKey)
        }.resume()
    }
}
