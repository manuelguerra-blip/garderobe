import CoreImage
import CoreImage.CIFilterBuiltins
import UIKit
import Vision

/// Macht aus einem Handyfoto ein Shop-Bild: freistellen, Weissabgleich, Belichtung, Schärfe.
/// Alles passiert auf dem iPhone, kein Foto verlässt das Gerät.
enum Bildwerkstatt {
    struct Ergebnis {
        var bild: UIImage
        var farbe: Farbe
        var art: Art?
    }

    enum Fehler: LocalizedError {
        case unlesbar, nichtsGefunden

        var errorDescription: String? {
            switch self {
            case .unlesbar:
                return "Dieses Foto lässt sich nicht öffnen."
            case .nichtsGefunden:
                return "Auf dem Foto ist kein Kleidungsstück erkennbar. Leg es auf einen ruhigen, einfarbigen Untergrund und versuch es nochmals."
            }
        }
    }

    private static let kontext = CIContext()

    static func bearbeiten(_ original: UIImage) async throws -> Ergebnis {
        try await Task.detached(priority: .userInitiated) {
            try freistellen(original)
        }.value
    }

    private static func freistellen(_ original: UIImage) throws -> Ergebnis {
        guard let cg = aufrecht(original, maxKante: 3000).cgImage else { throw Fehler.unlesbar }
        let handler = VNImageRequestHandler(cgImage: cg, options: [:])
        let maske = VNGenerateForegroundInstanceMaskRequest()
        let klassen = VNClassifyImageRequest()
        try handler.perform([maske])
        try? handler.perform([klassen])
        guard let fund = maske.results?.first, !fund.allInstances.isEmpty else {
            throw Fehler.nichtsGefunden
        }
        let puffer = try fund.generateMaskedImage(ofInstances: fund.allInstances, from: handler,
                                                  croppedToInstancesExtent: true)
        var bild = CIImage(cvPixelBuffer: puffer)

        let k = lichtkorrektur(cg)
        let matrix = CIFilter.colorMatrix()
        matrix.inputImage = bild
        matrix.rVector = CIVector(x: k.r, y: 0, z: 0, w: 0)
        matrix.gVector = CIVector(x: 0, y: k.g, z: 0, w: 0)
        matrix.bVector = CIVector(x: 0, y: 0, z: k.b, w: 0)
        matrix.aVector = CIVector(x: 0, y: 0, z: 0, w: 1)
        bild = matrix.outputImage ?? bild

        let rauschen = CIFilter.noiseReduction()
        rauschen.inputImage = bild
        rauschen.noiseLevel = 0.01
        rauschen.sharpness = 0.5
        bild = (rauschen.outputImage ?? bild).cropped(to: bild.extent)

        guard let fertig = kontext.createCGImage(bild, from: bild.extent) else { throw Fehler.unlesbar }
        let ergebnis = skaliert(UIImage(cgImage: fertig), maxKante: 2000)
        return Ergebnis(bild: ergebnis, farbe: hauptfarbe(ergebnis), art: erkannteArt(klassen.results ?? []))
    }

    /// Schätzt Farbstich und Helligkeit am Rand des Fotos. Greift nur bei hellem, neutralem
    /// Untergrund, sonst würde ein Holzboden die Kleiderfarbe verfälschen.
    private static func lichtkorrektur(_ cg: CGImage) -> (r: CGFloat, g: CGFloat, b: CGFloat) {
        let n = 32
        let px = pixel(UIImage(cgImage: cg), kante: n)
        var summe = [0.0, 0.0, 0.0]
        var anzahl = 0.0
        for y in 0..<n {
            for x in 0..<n where x < 2 || y < 2 || x >= n - 2 || y >= n - 2 {
                let i = (y * n + x) * 4
                for c in 0..<3 { summe[c] += Double(px[i + c]) / 255 }
                anzahl += 1
            }
        }
        let m = summe.map { $0 / anzahl }
        let hell = m.max() ?? 0
        let dunkel = m.min() ?? 0
        guard hell > 0.45, hell - dunkel < 0.2 else { return (1, 1, 1) }
        let ziel = min(0.93, hell * 1.35)
        func faktor(_ v: Double) -> CGFloat { CGFloat(min(1.45, max(0.85, ziel / v))) }
        return (faktor(m[0]), faktor(m[1]), faktor(m[2]))
    }

    private static func erkannteArt(_ funde: [VNClassificationObservation]) -> Art? {
        let regeln: [(String, Art)] = [
            ("jean", .jeans), ("denim", .jeans), ("short", .shorts), ("hood", .hoodie), ("sweatshirt", .hoodie),
            ("sweater", .pullover), ("cardigan", .strickjacke), ("raincoat", .regenjacke), ("overcoat", .winterjacke),
            ("coat", .winterjacke), ("blazer", .sakko), ("suit", .sakko), ("jacket", .leichteJacke),
            ("sneaker", .sneaker), ("boot", .stiefel), ("sandal", .sandalen), ("loafer", .lederschuhe),
            ("shoe", .sneaker), ("footwear", .sneaker), ("beanie", .muetze), ("cap", .cap), ("hat", .cap),
            ("scarf", .schal), ("trouser", .chino), ("pants", .chino), ("polo", .polo), ("tshirt", .tshirt),
            ("t_shirt", .tshirt), ("shirt", .tshirt)
        ]
        let sicher = funde.filter { $0.confidence > 0.25 }.sorted { $0.confidence > $1.confidence }
        for f in sicher {
            let woerter = f.identifier.lowercased()
            if let treffer = regeln.first(where: { woerter.hasPrefix($0.0) || woerter.contains("_" + $0.0) }) {
                return treffer.1
            }
        }
        return nil
    }

    static func hauptfarbe(_ bild: UIImage) -> Farbe {
        Farbe.dominant(rgba: pixel(bild, kante: 80))
    }

    private static func pixel(_ bild: UIImage, kante n: Int) -> [UInt8] {
        var daten = [UInt8](repeating: 0, count: n * n * 4)
        guard let cg = bild.cgImage, let raum = CGColorSpace(name: CGColorSpace.sRGB) else { return daten }
        daten.withUnsafeMutableBytes { p in
            let ctx = CGContext(data: p.baseAddress, width: n, height: n, bitsPerComponent: 8, bytesPerRow: n * 4,
                                space: raum, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
            ctx?.interpolationQuality = .medium
            ctx?.draw(cg, in: CGRect(x: 0, y: 0, width: n, height: n))
        }
        return daten
    }

    private static func format(deckend: Bool) -> UIGraphicsImageRendererFormat {
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1
        f.opaque = deckend
        return f
    }

    private static func aufrecht(_ bild: UIImage, maxKante: CGFloat) -> UIImage {
        let px = CGSize(width: bild.size.width * bild.scale, height: bild.size.height * bild.scale)
        let s = min(1, maxKante / max(px.width, px.height, 1))
        let ziel = CGSize(width: (px.width * s).rounded(), height: (px.height * s).rounded())
        return UIGraphicsImageRenderer(size: ziel, format: format(deckend: true)).image { _ in
            bild.draw(in: CGRect(origin: .zero, size: ziel))
        }
    }

    static func skaliert(_ bild: UIImage, maxKante: CGFloat) -> UIImage {
        let px = CGSize(width: bild.size.width * bild.scale, height: bild.size.height * bild.scale)
        let s = min(1, maxKante / max(px.width, px.height, 1))
        if s == 1 { return bild }
        let ziel = CGSize(width: (px.width * s).rounded(), height: (px.height * s).rounded())
        return UIGraphicsImageRenderer(size: ziel, format: format(deckend: false)).image { _ in
            bild.draw(in: CGRect(origin: .zero, size: ziel))
        }
    }

    static func gedreht(_ bild: UIImage, grad: Double) -> UIImage {
        if grad == 0 { return bild }
        let w = CGFloat(grad * .pi / 180)
        let gross = CGRect(origin: .zero, size: bild.size).applying(CGAffineTransform(rotationAngle: w)).size
        return UIGraphicsImageRenderer(size: gross, format: format(deckend: false)).image { r in
            r.cgContext.translateBy(x: gross.width / 2, y: gross.height / 2)
            r.cgContext.rotate(by: w)
            bild.draw(in: CGRect(x: -bild.size.width / 2, y: -bild.size.height / 2,
                                 width: bild.size.width, height: bild.size.height))
        }
    }

    /// Fertiges Produktfoto im Hochformat mit weichem Schatten, zum Teilen.
    static func shopfoto(_ teil: UIImage) -> UIImage {
        let flaeche = CGSize(width: 1600, height: 2000)
        return UIGraphicsImageRenderer(size: flaeche, format: format(deckend: true)).image { r in
            UIColor(red: 0.953, green: 0.957, blue: 0.957, alpha: 1).setFill()
            r.fill(CGRect(origin: .zero, size: flaeche))
            r.cgContext.setShadow(offset: CGSize(width: 0, height: 22), blur: 60,
                                  color: UIColor.black.withAlphaComponent(0.22).cgColor)
            teil.draw(in: eingepasst(teil.size, in: CGRect(origin: .zero, size: flaeche).insetBy(dx: 150, dy: 190)))
        }
    }

    /// Kleine Collage für die Mitteilung am Morgen.
    static func collage(_ bilder: [UIImage]) -> UIImage {
        let flaeche = CGSize(width: 900, height: 900)
        return UIGraphicsImageRenderer(size: flaeche, format: format(deckend: true)).image { r in
            UIColor(red: 0.953, green: 0.957, blue: 0.957, alpha: 1).setFill()
            r.fill(CGRect(origin: .zero, size: flaeche))
            let spalten = bilder.count > 4 ? 3 : 2
            let zeilen = max(1, Int((Double(bilder.count) / Double(spalten)).rounded(.up)))
            let b = flaeche.width / CGFloat(spalten)
            let h = flaeche.height / CGFloat(zeilen)
            for (i, bild) in bilder.enumerated() {
                let feld = CGRect(x: CGFloat(i % spalten) * b, y: CGFloat(i / spalten) * h, width: b, height: h)
                bild.draw(in: eingepasst(bild.size, in: feld.insetBy(dx: 24, dy: 24)))
            }
        }
    }

    private static func eingepasst(_ s: CGSize, in r: CGRect) -> CGRect {
        let f = min(r.width / max(s.width, 1), r.height / max(s.height, 1))
        let g = CGSize(width: s.width * f, height: s.height * f)
        return CGRect(x: r.midX - g.width / 2, y: r.midY - g.height / 2, width: g.width, height: g.height)
    }
}
