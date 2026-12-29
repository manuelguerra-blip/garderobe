import Foundation

/// Farbe in sRGB (0...1) mit Umrechnung in den Lab-Farbraum, der dem menschlichen Sehen nahekommt.
public struct Farbe: Codable, Hashable, Sendable {
    public var r: Double
    public var g: Double
    public var b: Double

    public init(r: Double, g: Double, b: Double) {
        self.r = r
        self.g = g
        self.b = b
    }

    public struct Lch: Sendable {
        public var l: Double
        public var c: Double
        public var h: Double
    }

    public var lch: Lch {
        func lin(_ v: Double) -> Double {
            v <= 0.04045 ? v / 12.92 : pow((v + 0.055) / 1.055, 2.4)
        }
        func f(_ t: Double) -> Double {
            t > 0.008856 ? cbrt(t) : (7.787 * t + 16.0 / 116.0)
        }
        let lr = lin(r)
        let lg = lin(g)
        let lb = lin(b)
        let x: Double = (0.4124 * lr + 0.3576 * lg + 0.1805 * lb) / 0.95047
        let y: Double = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb
        let z: Double = (0.0193 * lr + 0.1192 * lg + 0.9505 * lb) / 1.08883
        let fx = f(x)
        let fy = f(y)
        let fz = f(z)
        let l = 116 * fy - 16
        let a = 500 * (fx - fy)
        let bb = 200 * (fy - fz)
        var h = atan2(bb, a) * 180 / Double.pi
        if h < 0 { h += 360 }
        return Lch(l: l, c: (a * a + bb * bb).squareRoot(), h: h)
    }

    /// Schwarz, Weiss, Grau, Beige, Dunkelblau und Jeansblau passen zu fast allem.
    public var istNeutral: Bool {
        let v = lch
        if v.c < 14 { return true }
        if v.h > 230 && v.h < 310 && v.l < 32 { return true }
        if v.h > 230 && v.h < 300 && v.c < 28 { return true }
        if v.h > 50 && v.h < 100 && v.c < 26 { return true }
        return false
    }

    public var name: String {
        let v = lch
        if v.l < 16 && v.c < 14 { return "Schwarz" }
        if v.c < 9 {
            if v.l > 90 { return "Weiss" }
            if v.l > 65 { return "Hellgrau" }
            return v.l > 38 ? "Grau" : "Anthrazit"
        }
        switch v.h {
        case 20..<50:
            if v.l < 32 { return "Dunkelbraun" }
            return v.l < 60 && v.c < 45 ? "Braun" : (v.l > 72 ? "Lachs" : "Rot")
        case 50..<80:
            if v.l < 45 { return "Braun" }
            return v.c < 30 ? "Beige" : "Orange"
        case 80..<108:
            if v.c < 28 { return v.l > 75 ? "Creme" : "Khaki" }
            return v.l < 55 ? "Oliv" : "Gelb"
        case 108..<135:
            return v.l < 55 ? "Oliv" : "Hellgrün"
        case 135..<185:
            return v.l < 40 ? "Dunkelgrün" : "Grün"
        case 185..<225:
            return v.l < 45 ? "Petrol" : "Türkis"
        case 225..<310:
            if v.l < 32 { return "Dunkelblau" }
            return v.l > 68 ? "Hellblau" : "Blau"
        case 310..<340:
            return v.l < 40 ? "Aubergine" : "Violett"
        default:
            if v.l < 38 { return "Bordeaux" }
            return v.l > 62 ? "Rosa" : "Rot"
        }
    }

    /// Wie gut die Farbe nahe am Gesicht zu sehr heller Haut (Hauttyp 1) wirkt: -1 bis 1.
    /// Eine Stilregel, keine Wissenschaft: tiefe, klare Töne geben Kontrast,
    /// sehr helle Gelb- und Beigetöne sowie Neon lassen blass wirken.
    public var hauttyp1: Double {
        let v = lch
        if v.l > 85 && v.c < 7 { return 0.1 }
        if v.h > 40 && v.h < 115 && v.l > 68 { return v.c > 45 ? -1 : -0.6 }
        if v.c > 85 { return -0.7 }
        if v.c >= 9 && v.h >= 135 && v.l < 62 { return 0.8 }
        if v.c >= 9 && (v.h < 25 || v.h > 340) && v.l < 45 { return 0.7 }
        if v.l < 16 { return 0 }
        return 0.25
    }

    /// Häufigste Farbe aus RGBA-Pixeln (Alpha vormultipliziert).
    public static func dominant(rgba: [UInt8]) -> Farbe {
        struct Topf { var n = 0.0; var r = 0.0; var g = 0.0; var b = 0.0 }
        var toepfe: [Int: Topf] = [:]
        var i = 0
        while i + 3 < rgba.count {
            let a = Double(rgba[i + 3])
            if a > 200 {
                let r = min(1, Double(rgba[i]) / a)
                let g = min(1, Double(rgba[i + 1]) / a)
                let b = min(1, Double(rgba[i + 2]) / a)
                let key = Int(r * 5.99) * 36 + Int(g * 5.99) * 6 + Int(b * 5.99)
                var t = toepfe[key] ?? Topf()
                t.n += 1
                t.r += r
                t.g += g
                t.b += b
                toepfe[key] = t
            }
            i += 4
        }
        guard let best = toepfe.values.max(by: { $0.n < $1.n }) else {
            return Farbe(r: 0.5, g: 0.5, b: 0.5)
        }
        return Farbe(r: best.r / best.n, g: best.g / best.n, b: best.b / best.n)
    }
}
