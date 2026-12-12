import XCTest
@testable import SpeakFunCore

final class SpeakFunCoreTests: XCTestCase {
    private func parse(_ json: String) -> Result<ClientMessage, MessageParseError> {
        MessageParser.parse(Data(json.utf8))
    }

    func testParsesHello() throws {
        let result = parse(#"{"type":"hello","code":"123456","name":"iPhone"}"#)
        XCTAssertEqual(try result.get(), .hello(code: "123456", name: "iPhone"))
    }

    func testParsesHelloWithoutName() throws {
        let result = parse(#"{"type":"hello","code":"123456"}"#)
        XCTAssertEqual(try result.get(), .hello(code: "123456", name: "手机"))
    }

    func testParsesMoveAndScroll() throws {
        XCTAssertEqual(try parse(#"{"type":"move","dx":1.5,"dy":-2}"#).get(), .move(dx: 1.5, dy: -2))
        XCTAssertEqual(try parse(#"{"type":"scroll","dx":-4,"dy":8}"#).get(), .scroll(dx: -4, dy: 8))
    }

    func testParsesClickAndClampsCount() throws {
        XCTAssertEqual(try parse(#"{"type":"click","button":"right","count":9}"#).get(), .click(button: "right", count: 3))
        XCTAssertEqual(try parse(#"{"type":"click","button":"left","count":2}"#).get(), .click(button: "left", count: 2))
    }

    func testRejectsInvalidButton() {
        XCTAssertThrowsError(try parse(#"{"type":"click","button":"middle"}"#).get())
    }

    func testParsesTextAndKeys() throws {
        XCTAssertEqual(try parse(#"{"type":"text","text":"你好 Mac 👋"}"#).get(), .text("你好 Mac 👋"))
        XCTAssertEqual(
            try parse(#"{"type":"key","name":"c","mods":["cmd","shift"]}"#).get(),
            .key(name: "c", mods: ["cmd", "shift"])
        )
    }

    func testRejectsUnknownAndMalformed() {
        XCTAssertEqual(parse(#"{"type":"dance"}"#), .failure(.unknownType("dance")))
        XCTAssertEqual(parse("not json"), .failure(.invalidJSON))
        XCTAssertEqual(parse(#"[]"#), .failure(.notAnObject))
        XCTAssertEqual(parse(#"{"type":1}"#), .failure(.missingType))
    }

    func testKeyMap() {
        XCTAssertEqual(KeyMap.keyCode(for: "escape"), 53)
        XCTAssertEqual(KeyMap.keyCode(for: "Esc"), 53)
        XCTAssertEqual(KeyMap.keyCode(for: "arrowup"), 126)
        XCTAssertEqual(KeyMap.keyCode(for: "enter"), 36)
        XCTAssertEqual(KeyMap.keyCode(for: "C"), 8)
        XCTAssertEqual(KeyMap.keyCode(for: "5"), 23)
        XCTAssertNil(KeyMap.keyCode(for: "f13"))
    }

    func testModifierFlags() {
        let flags = KeyMap.flags(for: ["cmd", "opt", "ctrl", "shift"])
        XCTAssertTrue(flags.contains(.maskCommand))
        XCTAssertTrue(flags.contains(.maskAlternate))
        XCTAssertTrue(flags.contains(.maskControl))
        XCTAssertTrue(flags.contains(.maskShift))
        XCTAssertTrue(KeyMap.flags(for: ["unknown"]).isEmpty)
    }

    func testTextChunkerKeepsCharactersIntact() {
        let text = "你好，Mac。这里有一段中文、ABC 和 emoji 👨‍👩‍👧‍👦。"
        let chunks = TextChunker.chunks(text, maxUTF16: 10)
        XCTAssertEqual(chunks.joined(), text)
        for chunk in chunks.dropLast() {
            if chunk.count > 1 {
                XCTAssertLessThanOrEqual(chunk.utf16.count, 10)
            }
        }
    }

    func testPairingCode() {
        let code = PairingCode.generate()
        XCTAssertEqual(code.count, 6)
        XCTAssertTrue(PairingCode.isValid(code))
        XCTAssertEqual(PairingCode.formatted("123456"), "123 456")
        XCTAssertFalse(PairingCode.isValid("12a456"))
    }

    func testServerMessageEncoding() throws {
        let hello = ServerMessage.hello(
            ok: true,
            serverName: "Mac",
            deviceCount: 2,
            error: nil,
            errorCode: nil,
            platform: "macOS"
        ).jsonString()
        let dict = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(hello.utf8)) as? [String: Any])
        XCTAssertEqual(dict["type"] as? String, "hello")
        XCTAssertEqual(dict["ok"] as? Bool, true)
        XCTAssertEqual(dict["serverName"] as? String, "Mac")
        XCTAssertEqual(dict["deviceCount"] as? Int, 2)
        XCTAssertEqual(dict["platform"] as? String, "macOS")
        XCTAssertNil(dict["session"])

        let status = ServerMessage.status(deviceCount: 1).jsonString()
        let statusDict = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(status.utf8)) as? [String: Any])
        XCTAssertEqual(statusDict["deviceCount"] as? Int, 1)
        XCTAssertNil(statusDict["devices"])

        let focus = ServerMessage.textFocus(focused: true).jsonString()
        let focusDict = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(focus.utf8)) as? [String: Any])
        XCTAssertEqual(focusDict["type"] as? String, "textFocus")
        XCTAssertEqual(focusDict["focused"] as? Bool, true)

        let failure = ServerMessage.hello(
            ok: false,
            serverName: nil,
            deviceCount: 0,
            error: "bad",
            errorCode: "invalidCode",
            platform: "macOS"
        ).jsonString()
        let failureDict = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(failure.utf8)) as? [String: Any])
        XCTAssertEqual(failureDict["ok"] as? Bool, false)
        XCTAssertEqual(failureDict["errorCode"] as? String, "invalidCode")

        let warning = ServerMessage.error("permission", code: "missingAccessibility").jsonString()
        let warningDict = try XCTUnwrap(try JSONSerialization.jsonObject(with: Data(warning.utf8)) as? [String: Any])
        XCTAssertEqual(warningDict["code"] as? String, "missingAccessibility")
        XCTAssertEqual(warningDict["message"] as? String, "permission")
    }
}
