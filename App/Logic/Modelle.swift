import Foundation

public enum Bereich: String, Codable, CaseIterable, Sendable {
    case oberteil, warm, jacke, hose, schuhe, accessoire

    public var titel: String {
        switch self {
        case .oberteil: return "Oberteile"
        case .warm: return "Pullover"
        case .jacke: return "Jacken"
        case .hose: return "Hosen"
        case .schuhe: return "Schuhe"
        case .accessoire: return "Accessoires"
        }
    }
}

public enum Art: String, Codable, CaseIterable, Identifiable, Sendable {
    case tshirt, polo, hemd, langarm
    case pullover, hoodie, strickjacke
    case leichteJacke, regenjacke, winterjacke, sakko
    case jeans, chino, jogginghose, shorts
    case sneaker, lederschuhe, stiefel, sandalen
    case cap, muetze, schal, sonstiges

    public var id: String { rawValue }

    public var titel: String {
        switch self {
        case .tshirt: return "T-Shirt"
        case .polo: return "Polo"
        case .hemd: return "Hemd"
        case .langarm: return "Langarmshirt"
        case .pullover: return "Pullover"
        case .hoodie: return "Hoodie"
        case .strickjacke: return "Strickjacke"
        case .leichteJacke: return "Leichte Jacke"
        case .regenjacke: return "Regenjacke"
        case .winterjacke: return "Winterjacke"
        case .sakko: return "Sakko"
        case .jeans: return "Jeans"
        case .chino: return "Chino / Stoffhose"
        case .jogginghose: return "Jogginghose"
        case .shorts: return "Shorts"
        case .sneaker: return "Sneaker"
        case .lederschuhe: return "Lederschuhe"
        case .stiefel: return "Boots"
        case .sandalen: return "Sandalen"
        case .cap: return "Cap"
        case .muetze: return "Mütze"
        case .schal: return "Schal"
        case .sonstiges: return "Sonstiges"
        }
    }

    public var bereich: Bereich {
        switch self {
        case .tshirt, .polo, .hemd, .langarm: return .oberteil
        case .pullover, .hoodie, .strickjacke: return .warm
        case .leichteJacke, .regenjacke, .winterjacke, .sakko: return .jacke
        case .jeans, .chino, .jogginghose, .shorts: return .hose
        case .sneaker, .lederschuhe, .stiefel, .sandalen: return .schuhe
        case .cap, .muetze, .schal, .sonstiges: return .accessoire
        }
    }

    /// 1 = sehr leicht, 5 = sehr warm
    public var waerme: Int {
        switch self {
        case .tshirt, .polo, .shorts, .sandalen, .cap, .sonstiges: return 1
        case .hemd, .langarm, .leichteJacke, .regenjacke, .sakko, .sneaker, .chino, .jogginghose: return 2
        case .pullover, .hoodie, .strickjacke, .jeans, .lederschuhe: return 3
        case .stiefel, .muetze, .schal: return 4
        case .winterjacke: return 5
        }
    }

    /// 0 = sportlich, 1 = Alltag, 2 = schick
    public var schick: Int {
        switch self {
        case .jogginghose, .hoodie: return 0
        case .hemd, .sakko, .lederschuhe, .chino: return 2
        default: return 1
        }
    }
}

public enum Anlass: String, Codable, CaseIterable, Identifiable, Sendable {
    case arbeit, freizeit
    public var id: String { rawValue }
    public var titel: String { self == .arbeit ? "Arbeit" : "Freizeit" }
}

public enum Stufe: String, Codable, CaseIterable, Identifiable, Sendable {
    case schlicht, modisch, mutig
    public var id: String { rawValue }
    public var titel: String {
        switch self {
        case .schlicht: return "Schlicht"
        case .modisch: return "Modisch"
        case .mutig: return "Mutig"
        }
    }
}

public struct Teil: Codable, Identifiable, Hashable, Sendable {
    public var id: UUID
    public var name: String
    public var art: Art
    public var farbe: Farbe
    public var waerme: Int
    public var gemustert: Bool
    public var regenfest: Bool
    public var anlaesse: Set<Anlass>
    public var favorit: Bool
    public var erfasst: Date
    /// Tage im Format yyyy-MM-dd
    public var getragen: [String]

    public init(id: UUID = UUID(), name: String = "", art: Art, farbe: Farbe, waerme: Int? = nil,
                gemustert: Bool = false, regenfest: Bool? = nil,
                anlaesse: Set<Anlass> = Set(Anlass.allCases), favorit: Bool = false,
                erfasst: Date = Date(), getragen: [String] = []) {
        self.id = id
        self.name = name
        self.art = art
        self.farbe = farbe
        self.waerme = waerme ?? art.waerme
        self.gemustert = gemustert
        self.regenfest = regenfest ?? (art == .regenjacke)
        self.anlaesse = anlaesse
        self.favorit = favorit
        self.erfasst = erfasst
        self.getragen = getragen
    }

    public var titel: String {
        name.isEmpty ? "\(art.titel) \(farbe.name)" : name
    }
}

public struct Wetter: Codable, Hashable, Sendable {
    public var tag: String
    public var tempMin: Double
    public var tempMax: Double
    public var gefuehltMin: Double
    public var gefuehltMax: Double
    /// 0...100
    public var regen: Double
    public var wind: Double
    public var uv: Double
    public var code: Int
    /// true = Vorjahreswerte statt Vorhersage
    public var geschaetzt: Bool

    public init(tag: String, tempMin: Double, tempMax: Double, gefuehltMin: Double, gefuehltMax: Double,
                regen: Double, wind: Double, uv: Double, code: Int, geschaetzt: Bool = false) {
        self.tag = tag
        self.tempMin = tempMin
        self.tempMax = tempMax
        self.gefuehltMin = gefuehltMin
        self.gefuehltMax = gefuehltMax
        self.regen = regen
        self.wind = wind
        self.uv = uv
        self.code = code
        self.geschaetzt = geschaetzt
    }

    public var gefuehlt: Double { (gefuehltMin + gefuehltMax) / 2 }
    public var nass: Bool { regen >= 45 }
    public var schnee: Bool { (71...77).contains(code) || code == 85 || code == 86 }

    public var text: String {
        switch code {
        case 0: return "Sonnig"
        case 1, 2: return "Teils bewölkt"
        case 3: return "Bewölkt"
        case 45, 48: return "Nebel"
        case 51...57: return "Nieselregen"
        case 61...67, 80...82: return "Regen"
        case 71...77, 85, 86: return "Schnee"
        case 95...99: return "Gewitter"
        default: return "Wechselhaft"
        }
    }

    public var symbol: String {
        switch code {
        case 0: return "sun.max"
        case 1, 2: return "cloud.sun"
        case 3: return "cloud"
        case 45, 48: return "cloud.fog"
        case 51...57: return "cloud.drizzle"
        case 61...67, 80...82: return "cloud.rain"
        case 71...77, 85, 86: return "cloud.snow"
        case 95...99: return "cloud.bolt.rain"
        default: return "cloud.sun"
        }
    }
}

public struct Outfit: Codable, Identifiable, Hashable, Sendable {
    public var id: UUID
    public var stufe: Stufe
    public var teile: [UUID]

    public init(id: UUID = UUID(), stufe: Stufe, teile: [UUID]) {
        self.id = id
        self.stufe = stufe
        self.teile = teile
    }
}

public struct Tagesplan: Codable, Hashable, Sendable {
    public var tag: String
    public var anlass: Anlass
    public var outfits: [Outfit]
    public var wetter: Wetter
    /// Zählt hoch, wenn neue Vorschläge gewünscht wurden
    public var runde: Int
    /// Vom Nutzer angepasst: nicht mehr automatisch überschreiben
    public var fixiert: Bool

    public init(tag: String, anlass: Anlass, outfits: [Outfit], wetter: Wetter, runde: Int = 0, fixiert: Bool = false) {
        self.tag = tag
        self.anlass = anlass
        self.outfits = outfits
        self.wetter = wetter
        self.runde = runde
        self.fixiert = fixiert
    }
}

public struct Ort: Codable, Hashable, Sendable {
    public var name: String
    public var breite: Double
    public var laenge: Double

    public init(name: String, breite: Double, laenge: Double) {
        self.name = name
        self.breite = breite
        self.laenge = laenge
    }
}

public struct Packposten: Codable, Identifiable, Hashable, Sendable {
    public var id: UUID
    public var titel: String
    public var teil: UUID?
    public var gepackt: Bool

    public init(id: UUID = UUID(), titel: String, teil: UUID? = nil, gepackt: Bool = false) {
        self.id = id
        self.titel = titel
        self.teil = teil
        self.gepackt = gepackt
    }
}

public struct Reise: Codable, Identifiable, Hashable, Sendable {
    public var id: UUID
    public var ort: Ort
    public var von: String
    public var bis: String
    public var anlass: Anlass
    public var plan: [Tagesplan]
    public var liste: [Packposten]

    public init(id: UUID = UUID(), ort: Ort, von: String, bis: String, anlass: Anlass,
                plan: [Tagesplan], liste: [Packposten]) {
        self.id = id
        self.ort = ort
        self.von = von
        self.bis = bis
        self.anlass = anlass
        self.plan = plan
        self.liste = liste
    }
}

/// Tage als Text "yyyy-MM-dd", damit Zeitzonen nichts verschieben.
public enum Tag {
    static var kalender: Calendar {
        var k = Calendar(identifier: .gregorian)
        k.timeZone = .current
        return k
    }

    public static func key(_ d: Date) -> String {
        let c = kalender.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    public static func datum(_ key: String) -> Date {
        let p = key.split(separator: "-").compactMap { Int($0) }
        guard p.count == 3 else { return Date() }
        return kalender.date(from: DateComponents(year: p[0], month: p[1], day: p[2], hour: 12)) ?? Date()
    }

    public static func plus(_ key: String, _ tage: Int) -> String {
        self.key(kalender.date(byAdding: .day, value: tage, to: datum(key)) ?? Date())
    }

    public static func abstand(_ von: String, _ bis: String) -> Int {
        let s = datum(bis).timeIntervalSince(datum(von))
        return Int((s / 86400).rounded())
    }

    public static func istWochenende(_ key: String) -> Bool {
        let w = kalender.component(.weekday, from: datum(key))
        return w == 1 || w == 7
    }

    public static func liste(_ von: String, _ bis: String) -> [String] {
        let n = max(0, abstand(von, bis))
        return (0...n).map { plus(von, $0) }
    }
}
