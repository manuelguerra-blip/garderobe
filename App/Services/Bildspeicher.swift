import UIKit

/// Legt freigestellte Bilder im Dokumente-Ordner ab (sichtbar in der Dateien-App, Teil des iCloud-Backups).
enum Bildspeicher {
    private static let cache = NSCache<NSString, UIImage>()

    static var ordner: URL {
        let u = URL.documentsDirectory.appending(path: "Bilder", directoryHint: .isDirectory)
        try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
        return u
    }

    private static func url(_ id: UUID, klein: Bool) -> URL {
        ordner.appending(path: id.uuidString + (klein ? "-klein.png" : ".png"))
    }

    static func sichern(_ bild: UIImage, id: UUID) throws {
        let klein = Bildwerkstatt.skaliert(bild, maxKante: 700)
        guard let a = bild.pngData(), let b = klein.pngData() else { throw Bildwerkstatt.Fehler.unlesbar }
        try a.write(to: url(id, klein: false), options: .atomic)
        try b.write(to: url(id, klein: true), options: .atomic)
        cache.setObject(klein, forKey: id.uuidString as NSString)
    }

    static func klein(_ id: UUID) -> UIImage? {
        let key = id.uuidString as NSString
        if let b = cache.object(forKey: key) { return b }
        guard let b = UIImage(contentsOfFile: url(id, klein: true).path)?.preparingForDisplay() else { return nil }
        cache.setObject(b, forKey: key)
        return b
    }

    static func gross(_ id: UUID) -> UIImage? {
        UIImage(contentsOfFile: url(id, klein: false).path)
    }

    static func loeschen(_ id: UUID) {
        cache.removeObject(forKey: id.uuidString as NSString)
        try? FileManager.default.removeItem(at: url(id, klein: false))
        try? FileManager.default.removeItem(at: url(id, klein: true))
    }
}
