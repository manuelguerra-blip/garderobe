// swift-tools-version:5.9
// Nur für die automatischen Tests der Outfit-Logik. Die App selbst wird über project.yml gebaut.
import PackageDescription

let package = Package(
    name: "Logic",
    platforms: [.macOS(.v14)],
    targets: [
        .target(name: "Logic", path: "App/Logic"),
        .testTarget(name: "LogicTests", dependencies: ["Logic"], path: "Tests/LogicTests")
    ]
)
