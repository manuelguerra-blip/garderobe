#if DEBUG
import SwiftUI

/// Beispielschrank nur für die automatischen Bildschirmfotos. Nicht in der fertigen App enthalten.
@MainActor
enum Beispiel {
    static func laden(_ schrank: Schrank) async {
        let liste: [(Art, Farbe)] = [
            (.tshirt, Farbe(r: 0.95, g: 0.95, b: 0.94)), (.tshirt, Farbe(r: 0.09, g: 0.33, b: 0.24)),
            (.langarm, Farbe(r: 0.12, g: 0.17, b: 0.32)), (.hemd, Farbe(r: 0.62, g: 0.74, b: 0.88)),
            (.pullover, Farbe(r: 0.42, g: 0.10, b: 0.17)), (.pullover, Farbe(r: 0.55, g: 0.56, b: 0.58)),
            (.hoodie, Farbe(r: 0.10, g: 0.36, b: 0.42)), (.winterjacke, Farbe(r: 0.11, g: 0.14, b: 0.22)),
            (.regenjacke, Farbe(r: 0.20, g: 0.32, b: 0.26)), (.jeans, Farbe(r: 0.18, g: 0.25, b: 0.40)),
            (.chino, Farbe(r: 0.30, g: 0.30, b: 0.31)), (.jeans, Farbe(r: 0.09, g: 0.09, b: 0.10)),
            (.sneaker, Farbe(r: 0.92, g: 0.92, b: 0.92)), (.stiefel, Farbe(r: 0.32, g: 0.20, b: 0.13)),
            (.muetze, Farbe(r: 0.45, g: 0.46, b: 0.48))
        ]
        var d = Daten()
        for (art, farbe) in liste {
            let t = Teil(art: art, farbe: farbe)
            try? Bildspeicher.sichern(zeichnen(art, UIColor(Color(farbe))), id: t.id)
            d.teile.append(t)
        }
        d.einstellungen.festerOrt = Ort(name: "Zürich, Schweiz", breite: 47.37, laenge: 8.54)
        d.einstellungen.mitteilungen = true
        let heute = Tag.key(Date())
        var w: [Wetter] = []
        for i in 0..<8 {
            let nass = i % 3 == 1
            let tief = Double(1 + i % 3)
            let hoch = Double(7 + i % 4)
            w.append(Wetter(tag: Tag.plus(heute, i), tempMin: tief, tempMax: hoch, gefuehltMin: tief - 3,
                            gefuehltMax: hoch - 2, regen: nass ? 80 : 10, wind: 12, uv: 1, code: nass ? 61 : 2))
        }
        await schrank.beispiel(d, wetter: w)
        let e = Kofferplaner.planen(teile: d.teile, wetter: Array(w.prefix(4)), anlass: .freizeit, teilWert: [:],
                                    paarWert: [:], hauttyp1: true)
        d = schrank.daten
        d.reisen = [Reise(ort: Ort(name: "Hamburg, Deutschland", breite: 53.55, laenge: 9.99), von: heute,
                          bis: Tag.plus(heute, 3), anlass: .freizeit, plan: e.plan, liste: e.liste)]
        await schrank.beispiel(d, wetter: w)
    }

    private static func zeichnen(_ art: Art, _ farbe: UIColor) -> UIImage {
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1
        f.opaque = false
        let g = CGSize(width: 600, height: 700)
        return UIGraphicsImageRenderer(size: g, format: f).image { _ in
            farbe.setFill()
            let p = UIBezierPath()
            func zug(_ punkte: [(CGFloat, CGFloat)]) {
                p.move(to: CGPoint(x: punkte[0].0, y: punkte[0].1))
                for q in punkte.dropFirst() { p.addLine(to: CGPoint(x: q.0, y: q.1)) }
                p.close()
            }
            switch art.bereich {
            case .hose:
                zug([(170, 20), (430, 20), (480, 680), (340, 680), (300, 200), (260, 680), (120, 680)])
            case .schuhe:
                zug([(60, 300), (190, 300), (300, 400), (520, 440), (550, 520), (60, 520)])
            case .accessoire:
                p.append(UIBezierPath(roundedRect: CGRect(x: 120, y: 200, width: 360, height: 300), cornerRadius: 140))
            case .oberteil where art == .tshirt:
                zug([(200, 40), (400, 40), (590, 170), (510, 290), (440, 240), (440, 660), (160, 660), (160, 240), (90, 290), (10, 170)])
            default:
                zug([(200, 40), (400, 40), (520, 140), (590, 600), (500, 620), (440, 280), (440, 660), (160, 660), (160, 280), (100, 620), (10, 600), (80, 140)])
            }
            p.lineJoinStyle = .round
            p.fill()
        }
    }
}
#endif
