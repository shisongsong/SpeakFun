// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "SpeakFunBar",
    platforms: [.macOS(.v13)],
    targets: [
        .target(name: "SpeakFunCore"),
        .executableTarget(
            name: "SpeakFunBar",
            dependencies: ["SpeakFunCore"]
        ),
        .testTarget(
            name: "SpeakFunCoreTests",
            dependencies: ["SpeakFunCore"]
        ),
    ]
)
