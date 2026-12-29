import Foundation

/// Stellt Outfits zusammen. Läuft komplett auf dem iPhone.
public struct Stilberater: Sendable {
    public var teile: [Teil]
    public var wetter: Wetter
    public var anlass: Anlass
    /// Gelernt aus Daumen hoch/runter
    public var teilWert: [String: Double]
    public var paarWert: [String: Double]
    public var hauttyp1: Bool
    public var runde: Int
    /// In den letzten Tagen eingeplant (zählt halb so stark wie getragen)
    public var kuerzlichGeplant: Set<UUID>
    /// Schon im Koffer: bevorzugt wiederverwenden
    public var imKoffer: Set<UUID>

    public init(teile: [Teil], wetter: Wetter, anlass: Anlass, teilWert: [String: Double] = [:],
                paarWert: [String: Double] = [:], hauttyp1: Bool = true, runde: Int = 0,
                kuerzlichGeplant: Set<UUID> = [], imKoffer: Set<UUID> = []) {
        self.teile = teile
        self.wetter = wetter
        self.anlass = anlass
        self.teilWert = teilWert
        self.paarWert = paarWert
        self.hauttyp1 = hauttyp1
        self.runde = runde
        self.kuerzlichGeplant = kuerzlichGeplant
        self.imKoffer = imKoffer
    }

    struct Kombi {
        var oben: Teil
        var warm: Teil?
        var jacke: Teil?
        var hose: Teil
        var schuhe: Teil?

        var alle: [Teil] {
            var a = [oben]
            if let warm { a.append(warm) }
            if let jacke { a.append(jacke) }
            a.append(hose)
            if let schuhe { a.append(schuhe) }
            return a
        }
    }

    public static func paar(_ a: UUID, _ b: UUID) -> String {
        [a.uuidString, b.uuidString].sorted().joined(separator: "|")
    }

    /// Wie viel Wärme der Oberkörper braucht (Summe der Wärmestufen).
    public var bedarf: Double {
        min(10, max(1, 1 + (24 - wetter.gefuehlt) * 0.28))
    }

    /// Bereiche, die für ein Outfit noch fehlen.
    public static func fehlend(_ teile: [Teil], anlass: Anlass) -> [Bereich] {
        let da = Set(teile.filter { $0.anlaesse.contains(anlass) }.map { $0.art.bereich })
        return [Bereich.oberteil, .hose].filter { !da.contains($0) }
    }

    // MARK: Vorschläge

    public func vorschlaege() -> [Outfit] {
        let kombis = alleKombis()
        guard !kombis.isEmpty else { return [] }
        let speicher = Speicher()
        let basis = kombis.map { grundwert($0, speicher) }
        var benutzt: [UUID: Int] = [:]
        var ergebnis: [Outfit] = []
        for stufe in Stufe.allCases {
            var best = -Double.infinity
            var wahl = 0
            for i in kombis.indices {
                var w = basis[i] + stilwert(kombis[i], stufe)
                for t in kombis[i].alle {
                    guard let n = benutzt[t.id] else { continue }
                    w -= wiederholung(t) * Double(n)
                }
                if w > best {
                    best = w
                    wahl = i
                }
            }
            let k = kombis[wahl]
            for t in k.alle { benutzt[t.id, default: 0] += 1 }
            ergebnis.append(Outfit(stufe: stufe, teile: (k.alle + accessoires()).map { $0.id }))
        }
        return ergebnis
    }

    /// Alternativen für ein Teil, beste zuerst.
    public func alternativen(fuer teil: Teil, in outfit: Outfit) -> [Teil] {
        let passend = teile.filter {
            $0.art.bereich == teil.art.bereich && $0.id != teil.id && !outfit.teile.contains($0.id)
        }
        let rest = teile.filter { outfit.teile.contains($0.id) && $0.id != teil.id }
        let bewertet: [(Teil, Double)] = passend.map { neu in
            var w = einzelwert(neu)
            if let k = kombi(aus: rest + [neu]) {
                w = grundwert(k, Speicher()) + stilwert(k, outfit.stufe)
            }
            if !neu.anlaesse.contains(anlass) { w -= 3 }
            return (neu, w)
        }
        return bewertet.sorted { $0.1 > $1.1 }.map { $0.0 }
    }

    func kombi(aus t: [Teil]) -> Kombi? {
        func erstes(_ b: Bereich) -> Teil? { t.first { $0.art.bereich == b } }
        guard let o = erstes(.oberteil), let h = erstes(.hose) else { return nil }
        return Kombi(oben: o, warm: erstes(.warm), jacke: erstes(.jacke), hose: h, schuhe: erstes(.schuhe))
    }

    func alleKombis() -> [Kombi] {
        let erlaubt = teile.filter { $0.anlaesse.contains(anlass) }
        func beste(_ b: Bereich, _ n: Int) -> [Teil] {
            let kandidaten = erlaubt.filter { $0.art.bereich == b }.map { ($0, einzelwert($0)) }
            return kandidaten.sorted { $0.1 > $1.1 }.prefix(n).map { $0.0 }
        }
        let oben = beste(.oberteil, 10)
        let hosen = beste(.hose, 8)
        let warm: [Teil?] = [nil] + beste(.warm, 7).map { Optional($0) }
        let jacken: [Teil?] = [nil] + beste(.jacke, 5).map { Optional($0) }
        var schuhe: [Teil?] = beste(.schuhe, 5).map { Optional($0) }
        if schuhe.isEmpty { schuhe = [nil] }

        var liste: [Kombi] = []
        for o in oben {
            for h in hosen {
                for w in warm {
                    for j in jacken {
                        for s in schuhe {
                            liste.append(Kombi(oben: o, warm: w, jacke: j, hose: h, schuhe: s))
                        }
                    }
                }
            }
        }
        return liste
    }

    // MARK: Bewertung

    /// Gleichbleibender "Zufall" pro Tag und Teil, damit Vorschläge abwechseln, aber stabil bleiben.
    func zufall(_ id: UUID) -> Double {
        var h: UInt64 = 14695981039346656037
        for byte in "\(wetter.tag)#\(runde)#\(id.uuidString)".utf8 {
            h ^= UInt64(byte)
            h = h &* 1099511628211
        }
        h ^= h >> 32
        return Double(h % 10_000) / 10_000
    }

    func wiederholung(_ t: Teil) -> Double {
        switch t.art.bereich {
        case .oberteil: return 5
        case .warm: return 3
        case .hose: return 2.5
        case .jacke: return 0.5
        case .schuhe: return 0.5
        case .accessoire: return 0
        }
    }

    func einzelwert(_ t: Teil) -> Double {
        var w = zufall(t.id) * (runde == 0 ? 1.2 : 2.5)
        if t.favorit { w += 0.6 }
        w += min(2, max(-2, teilWert[t.id.uuidString] ?? 0))

        // Kürzlich getragen: Oberteile brauchen länger Pause als Jacken und Schuhe
        let pause: Double
        switch t.art.bereich {
        case .oberteil: pause = 7
        case .warm: pause = 5
        case .hose: pause = 3
        default: pause = 1
        }
        if let zuletzt = t.getragen.filter({ $0 < wetter.tag }).max() {
            let tage = Double(Tag.abstand(zuletzt, wetter.tag))
            if tage <= pause { w -= 3 * (1 - (tage - 1) / pause) }
        }
        if kuerzlichGeplant.contains(t.id) && pause > 2 { w -= 1.2 }

        if imKoffer.contains(t.id) {
            switch t.art.bereich {
            case .jacke, .schuhe: w += 4
            case .hose, .warm: w += 2.5
            default: break
            }
        }

        if hauttyp1 && (t.art.bereich == .oberteil || t.art.bereich == .warm) {
            w += t.farbe.hauttyp1 * 0.8
        }

        switch t.art {
        case .shorts:
            if wetter.gefuehltMax < 21 { w -= 6 } else if anlass == .freizeit { w += 1.5 }
        case .sandalen:
            if wetter.gefuehltMax < 22 || wetter.nass { w -= 6 }
        case .stiefel:
            if wetter.gefuehlt > 18 { w -= 3 }
            if wetter.schnee || wetter.gefuehlt < 3 { w += 1.5 }
        default:
            break
        }
        if t.art.bereich == .hose && t.art != .shorts && wetter.gefuehltMax > 28 {
            w -= Double(t.waerme) * 0.4
        }
        if wetter.nass || wetter.schnee {
            if t.art.bereich == .jacke { w += t.regenfest ? 2.5 : -0.8 }
            if t.art.bereich == .schuhe && t.regenfest { w += 1.2 }
        }
        return w
    }

    /// Zwischenspeicher, damit auch ein grosser Schrank schnell durchgerechnet ist.
    final class Speicher {
        struct Paar: Hashable { var a: UUID; var b: UUID }
        var einzel: [UUID: Double] = [:]
        var paare: [Paar: Double] = [:]
    }

    func paarbewertung(_ a: Teil, _ b: Teil) -> Double {
        let gelernt = paarWert.isEmpty ? 0 : (paarWert[Stilberater.paar(a.id, b.id)] ?? 0)
        return harmonie(a.farbe, b.farbe) * 0.7 + min(2, max(-3, gelernt))
    }

    func grundwert(_ k: Kombi, _ speicher: Speicher) -> Double {
        var w = 0.0
        let alle = k.alle
        for t in alle {
            if let v = speicher.einzel[t.id] {
                w += v
            } else {
                let v = einzelwert(t)
                speicher.einzel[t.id] = v
                w += v
            }
        }

        // Wärme muss zum Wetter passen
        let summe = Double(k.oben.waerme + (k.warm?.waerme ?? 0) + (k.jacke?.waerme ?? 0))
        let differenz = summe - bedarf
        w -= abs(differenz) * (differenz < 0 ? 2.2 : 1.3)
        // Nicht jedes zusätzliche Teil soll automatisch Punkte bringen
        if k.warm != nil { w -= 1 }
        if k.jacke != nil { w -= 1 }
        if k.jacke == nil && (wetter.gefuehlt < 12 || wetter.nass) { w -= 4 }

        // Sportlich und schick nicht wild mischen
        let schick = alle.map { $0.art.schick }
        if let a = schick.min(), let b = schick.max(), b - a > 1 { w -= 1.5 }

        // Farben und gelernte Paare
        for i in alle.indices {
            for j in alle.indices where j > i {
                let key = Speicher.Paar(a: alle[i].id, b: alle[j].id)
                if let v = speicher.paare[key] {
                    w += v
                } else {
                    let v = paarbewertung(alle[i], alle[j])
                    speicher.paare[key] = v
                    w += v
                }
            }
        }
        return w
    }

    /// -1 (beisst sich) bis 1 (passt sehr gut)
    public func harmonie(_ a: Farbe, _ b: Farbe) -> Double {
        if a.istNeutral && b.istNeutral {
            let d = abs(a.lch.l - b.lch.l)
            return d > 25 ? 0.7 : 0.4
        }
        if a.istNeutral || b.istNeutral { return 0.6 }
        var d = abs(a.lch.h - b.lch.h)
        if d > 180 { d = 360 - d }
        if d < 30 { return 0.7 }
        if d > 150 { return 0.3 }
        return d < 60 ? 0 : -1
    }

    func stilwert(_ k: Kombi, _ stufe: Stufe) -> Double {
        let alle = k.alle
        let akzente = alle.filter { !$0.farbe.istNeutral }.count
        let muster = alle.filter { $0.gemustert }.count
        let kontrast = abs(k.oben.farbe.lch.l - k.hose.farbe.lch.l)
        var w = 0.0
        switch stufe {
        case .schlicht:
            w -= Double(akzente) * 1.4
            w -= Double(muster) * 1.4
        case .modisch:
            if akzente == 1 { w += 1.6 }
            if akzente > 2 { w -= 2 }
            if kontrast > 30 { w += 0.8 }
            if k.warm != nil { w += 0.4 }
            if muster > 1 { w -= 2 }
        case .mutig:
            switch akzente {
            case 0: w -= 2
            case 1: w += 1.5
            case 2: w += 2.8
            default: w += 1.5
            }
            if muster == 1 { w += 1.5 }
            if muster > 2 { w -= 1.5 }
        }
        return w
    }

    func accessoires() -> [Teil] {
        let da = teile.filter { $0.art.bereich == .accessoire && $0.anlaesse.contains(anlass) }
        func bestes(_ a: Art) -> Teil? {
            da.filter { $0.art == a }.max { einzelwert($0) < einzelwert($1) }
        }
        var a: [Teil] = []
        if wetter.gefuehlt < 4, let m = bestes(.muetze) { a.append(m) }
        if wetter.gefuehlt < 6, let s = bestes(.schal) { a.append(s) }
        if wetter.uv >= 3, wetter.gefuehlt > 10, let c = bestes(.cap) { a.append(c) }
        return a
    }

    // MARK: Hinweise

    public static func hinweis(_ w: Wetter, hauttyp1: Bool) -> String? {
        if w.schnee { return "Schnee möglich: Schuhe mit gutem Profil nehmen." }
        if w.nass { return "Regen wahrscheinlich (\(Int(w.regen)) %): Schirm einpacken." }
        if hauttyp1 && w.uv >= 3 {
            return "UV-Index \(Int(w.uv.rounded())): Sonnencreme und Kopfbedeckung nicht vergessen."
        }
        if w.gefuehltMax - w.gefuehltMin > 11 { return "Grosse Temperaturunterschiede: Schichten helfen." }
        if w.wind > 40 { return "Es wird windig." }
        return nil
    }
}

/// Plant eine Reise mit möglichst wenig Gepäck.
public enum Kofferplaner {
    public static func planen(teile: [Teil], wetter: [Wetter], anlass: Anlass, teilWert: [String: Double],
                              paarWert: [String: Double], hauttyp1: Bool) -> (plan: [Tagesplan], liste: [Packposten]) {
        var koffer: Set<UUID> = []
        var reihenfolge: [UUID] = []
        var plan: [Tagesplan] = []
        var arbeitsteile = teile
        for w in wetter {
            let berater = Stilberater(teile: arbeitsteile, wetter: w, anlass: anlass, teilWert: teilWert,
                                      paarWert: paarWert, hauttyp1: hauttyp1, imKoffer: koffer)
            guard let o = berater.vorschlaege().first else { continue }
            plan.append(Tagesplan(tag: w.tag, anlass: anlass, outfits: [o], wetter: w))
            for id in o.teile {
                if koffer.insert(id).inserted { reihenfolge.append(id) }
                if let i = arbeitsteile.firstIndex(where: { $0.id == id }),
                   arbeitsteile[i].art.bereich == .oberteil {
                    arbeitsteile[i].getragen.append(w.tag)
                }
            }
        }
        let tage = max(1, wetter.count)
        var liste: [Packposten] = []
        for id in reihenfolge {
            if let t = teile.first(where: { $0.id == id }) {
                liste.append(Packposten(titel: t.titel, teil: id))
            }
        }
        var extras = ["Unterwäsche × \(tage + 1)", "Socken × \(tage + 1)", "Schlafsachen",
                      "Necessaire", "Ladekabel", "Ausweis"]
        if wetter.contains(where: { $0.nass }) { extras.append("Schirm") }
        if wetter.contains(where: { $0.uv >= 3 }) { extras.append("Sonnencreme") }
        liste += extras.map { Packposten(titel: $0) }
        return (plan, liste)
    }
}
