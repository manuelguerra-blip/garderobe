import SwiftUI

struct Einstellungen: Codable, Hashable {
    /// Minuten seit Mitternacht
    var zeitWoche = 6 * 60
    var zeitWochenende = 10 * 60
    var mitteilungen = false
    var hauttyp1 = true
    /// nil = automatisch über den Standort
    var festerOrt: Ort?
    var letzterOrt: Ort?

    var ort: Ort? { festerOrt ?? letzterOrt }

    func uhrzeit(_ tag: String) -> Int { Tag.istWochenende(tag) ? zeitWochenende : zeitWoche }
}

struct Daten: Codable {
    var teile: [Teil] = []
    var plaene: [String: Tagesplan] = [:]
    var teilWert: [String: Double] = [:]
    var paarWert: [String: Double] = [:]
    /// Outfit-ID zu true (gefällt) / false (gefällt nicht)
    var bewertet: [String: Bool] = [:]
    var reisen: [Reise] = []
    var einstellungen = Einstellungen()
}

/// Hält alle Daten der App und speichert sie als eine Datei auf dem iPhone.
@MainActor
final class Schrank: ObservableObject {
    static let shared = Schrank()

    @Published private(set) var daten = Daten()
    @Published var wetterFehler = false
    @Published var laedt = false

    private var wetter: [Wetter] = []
    private var geladen: Date?
    private let standort = Standort()
    private let datei = URL.documentsDirectory.appending(path: "garderobe.json")

    init() {
        guard let d = try? Data(contentsOf: datei) else { return }
        if let gelesen = try? JSONDecoder().decode(Daten.self, from: d) {
            daten = gelesen
        } else {
            // Unlesbare Datei nie überschreiben, sondern zur Seite legen
            let sicherung = URL.documentsDirectory.appending(path: "garderobe-sicherung-\(Int(Date().timeIntervalSince1970)).json")
            try? FileManager.default.copyItem(at: datei, to: sicherung)
        }
    }

    var teile: [Teil] { daten.teile }
    var heute: String { Tag.key(Date()) }

    func teil(_ id: UUID) -> Teil? { daten.teile.first { $0.id == id } }
    func teile(_ o: Outfit) -> [Teil] { o.teile.compactMap { teil($0) } }

    private func sichern() {
        guard let d = try? JSONEncoder().encode(daten) else { return }
        try? d.write(to: datei, options: .atomic)
    }

    // MARK: Teile

    func hinzufuegen(_ t: Teil, bild: UIImage) throws {
        try Bildspeicher.sichern(bild, id: t.id)
        daten.teile.insert(t, at: 0)
        sichern()
    }

    func aendern(_ t: Teil) {
        guard let i = daten.teile.firstIndex(where: { $0.id == t.id }), daten.teile[i] != t else { return }
        daten.teile[i] = t
        sichern()
    }

    func loeschen(_ t: Teil) {
        daten.teile.removeAll { $0.id == t.id }
        Bildspeicher.loeschen(t.id)
        for (k, p) in daten.plaene where p.tag >= heute && p.outfits.contains(where: { $0.teile.contains(t.id) }) {
            daten.plaene[k] = nil
        }
        sichern()
        Task { await planen() }
    }

    // MARK: Wetter und Tagespläne

    func aktualisieren(standortAbfragen: Bool = true, erzwingen: Bool = false) async {
        if laedt { return }
        laedt = true
        defer { laedt = false }
        if standortAbfragen && daten.einstellungen.festerOrt == nil, let o = await standort.abfragen() {
            daten.einstellungen.letzterOrt = o
            sichern()
        }
        let frisch = geladen.map { Date().timeIntervalSince($0) < 1800 } ?? false
        if let ort = daten.einstellungen.ort, erzwingen || !frisch {
            do {
                wetter = try await Wetterdienst.vorhersage(ort)
                geladen = Date()
                wetterFehler = false
            } catch {
                wetterFehler = true
            }
        }
        await planen()
    }

    /// Berechnet Outfits für die kommenden Tage. Der heutige Plan bleibt nach der Morgenmitteilung stehen.
    func planen() async {
        let jetzt = Calendar.current.dateComponents([.hour, .minute], from: Date())
        let minuten = (jetzt.hour ?? 0) * 60 + (jetzt.minute ?? 0)
        var kuerzlich: Set<UUID> = []
        for w in wetter where w.tag >= heute {
            let alt = daten.plaene[w.tag]
            let behalten: Bool
            if let alt, !alt.outfits.isEmpty {
                behalten = alt.fixiert || (w.tag == heute && minuten >= daten.einstellungen.uhrzeit(heute))
            } else {
                behalten = false
            }
            if behalten {
                daten.plaene[w.tag]?.wetter = w
            } else {
                let anlass = alt?.anlass ?? (Tag.istWochenende(w.tag) ? .freizeit : .arbeit)
                daten.plaene[w.tag] = await berechnen(w, anlass: anlass, runde: alt?.runde ?? 0, kuerzlich: kuerzlich)
            }
            if let o = daten.plaene[w.tag]?.outfits.first { kuerzlich.formUnion(o.teile) }
        }
        let grenze = Tag.plus(heute, -60)
        daten.plaene = daten.plaene.filter { $0.key >= grenze }
        sichern()
        let kommende = daten.plaene.values.filter { $0.tag >= heute }.sorted { $0.tag < $1.tag }
        await Mitteilungen.planen(plaene: kommende, teile: daten.teile, einstellungen: daten.einstellungen)
    }

    private func berater(_ w: Wetter, _ anlass: Anlass, _ runde: Int, _ kuerzlich: Set<UUID> = []) -> Stilberater {
        Stilberater(teile: daten.teile, wetter: w, anlass: anlass, teilWert: daten.teilWert, paarWert: daten.paarWert,
                    hauttyp1: daten.einstellungen.hauttyp1, runde: runde, kuerzlichGeplant: kuerzlich)
    }

    private func berechnen(_ w: Wetter, anlass: Anlass, runde: Int, kuerzlich: Set<UUID> = []) async -> Tagesplan {
        let b = berater(w, anlass, runde, kuerzlich)
        let outfits = await Task.detached(priority: .userInitiated) { b.vorschlaege() }.value
        return Tagesplan(tag: w.tag, anlass: anlass, outfits: outfits, wetter: w, runde: runde)
    }

    func anlassWechseln(_ tag: String, _ anlass: Anlass) async {
        guard let p = daten.plaene[tag], p.anlass != anlass else { return }
        var neu = await berechnen(p.wetter, anlass: anlass, runde: p.runde)
        neu.fixiert = true
        daten.plaene[tag] = neu
        sichern()
    }

    func neueVorschlaege(_ tag: String) async {
        guard let p = daten.plaene[tag] else { return }
        var neu = await berechnen(p.wetter, anlass: p.anlass, runde: p.runde + 1)
        neu.fixiert = true
        daten.plaene[tag] = neu
        sichern()
    }

    func alternativen(_ tag: String, _ outfit: Outfit, _ t: Teil) -> [Teil] {
        guard let p = daten.plaene[tag] else { return [] }
        return berater(p.wetter, p.anlass, p.runde).alternativen(fuer: t, in: outfit)
    }

    func tauschen(_ tag: String, _ outfit: Outfit, _ alt: Teil, gegen neu: Teil) {
        guard var p = daten.plaene[tag], let i = p.outfits.firstIndex(where: { $0.id == outfit.id }),
              let j = p.outfits[i].teile.firstIndex(of: alt.id) else { return }
        let warGetragen = istGetragen(tag, outfit)
        if warGetragen { tragen(tag, outfit) }
        p = daten.plaene[tag] ?? p
        p.outfits[i].teile[j] = neu.id
        p.outfits[i].id = UUID() // neue Kombination, neue Bewertung
        p.fixiert = true
        daten.plaene[tag] = p
        if warGetragen { tragen(tag, p.outfits[i]) }
        sichern()
    }

    // MARK: Tragen und Lernen

    func istGetragen(_ tag: String, _ o: Outfit) -> Bool {
        let t = teile(o)
        return !t.isEmpty && t.allSatisfy { $0.getragen.contains(tag) }
    }

    /// Schaltet um: getragen / nicht getragen. Pro Tag gilt ein Outfit.
    func tragen(_ tag: String, _ o: Outfit) {
        let schon = istGetragen(tag, o)
        for i in daten.teile.indices {
            daten.teile[i].getragen.removeAll { $0 == tag }
            if !schon && o.teile.contains(daten.teile[i].id) { daten.teile[i].getragen.append(tag) }
        }
        daten.plaene[tag]?.fixiert = true
        sichern()
    }

    func bewertung(_ o: Outfit) -> Bool? { daten.bewertet[o.id.uuidString] }

    func bewerten(_ o: Outfit, gut: Bool) {
        let key = o.id.uuidString
        let vorher = daten.bewertet[key]
        if let vorher { lernen(o, gut: vorher, faktor: -1) }
        if vorher == gut {
            daten.bewertet[key] = nil
        } else {
            daten.bewertet[key] = gut
            lernen(o, gut: gut, faktor: 1)
        }
        sichern()
    }

    /// Die Kombination zählt mehr als das einzelne Teil: Ein gutes Hemd kann in einem schlechten Outfit stecken.
    private func lernen(_ o: Outfit, gut: Bool, faktor: Double) {
        let s = (gut ? 1.0 : -1.0) * faktor
        for (i, a) in o.teile.enumerated() {
            daten.teilWert[a.uuidString, default: 0] += 0.15 * s
            for b in o.teile.dropFirst(i + 1) {
                daten.paarWert[Stilberater.paar(a, b), default: 0] += 0.4 * s
            }
        }
    }

    func lernenZuruecksetzen() {
        daten.teilWert = [:]
        daten.paarWert = [:]
        daten.bewertet = [:]
        sichern()
    }

    // MARK: Reisen

    func reisePlanen(_ ort: Ort, von: String, bis: String, anlass: Anlass) async throws {
        let w = try await Wetterdienst.reise(ort, von: von, bis: bis)
        let teile = daten.teile
        let tw = daten.teilWert
        let pw = daten.paarWert
        let haut = daten.einstellungen.hauttyp1
        let e = await Task.detached(priority: .userInitiated) {
            Kofferplaner.planen(teile: teile, wetter: w, anlass: anlass, teilWert: tw, paarWert: pw, hauttyp1: haut)
        }.value
        daten.reisen.append(Reise(ort: ort, von: von, bis: bis, anlass: anlass, plan: e.plan, liste: e.liste))
        daten.reisen.sort { $0.von < $1.von }
        sichern()
    }

    func reiseAendern(_ r: Reise) {
        guard let i = daten.reisen.firstIndex(where: { $0.id == r.id }) else { return }
        daten.reisen[i] = r
        sichern()
    }

    func reiseLoeschen(_ r: Reise) {
        daten.reisen.removeAll { $0.id == r.id }
        sichern()
    }

    // MARK: Einstellungen

    func einstellen(_ aenderung: (inout Einstellungen) -> Void) {
        aenderung(&daten.einstellungen)
        sichern()
    }

    #if DEBUG
    /// Nur für die automatischen Bildschirmfotos
    func beispiel(_ d: Daten, wetter w: [Wetter]) async {
        daten = d
        wetter = w
        geladen = Date()
        await planen()
    }
    #endif
}
