import XCTest
@testable import Logic

final class LogicTests: XCTestCase {
    let weiss = Farbe(r: 0.96, g: 0.96, b: 0.95)
    let navy = Farbe(r: 0.10, g: 0.14, b: 0.28)
    let gruen = Farbe(r: 0.08, g: 0.35, b: 0.22)
    let rot = Farbe(r: 0.75, g: 0.12, b: 0.14)
    let grau = Farbe(r: 0.5, g: 0.5, b: 0.5)

    func wetter(_ t: Double, regen: Double = 0, uv: Double = 0, tag: String = "2026-12-30") -> Wetter {
        Wetter(tag: tag, tempMin: t - 3, tempMax: t + 3, gefuehltMin: t - 3, gefuehltMax: t + 3,
               regen: regen, wind: 5, uv: uv, code: regen > 50 ? 61 : 1)
    }

    lazy var schrank: [Teil] = festeIds([
        Teil(art: .tshirt, farbe: weiss), Teil(art: .tshirt, farbe: navy), Teil(art: .tshirt, farbe: gruen),
        Teil(art: .tshirt, farbe: rot), Teil(art: .hemd, farbe: weiss), Teil(art: .langarm, farbe: grau),
        Teil(art: .pullover, farbe: gruen), Teil(art: .pullover, farbe: grau), Teil(art: .hoodie, farbe: rot),
        Teil(art: .winterjacke, farbe: navy), Teil(art: .regenjacke, farbe: gruen), Teil(art: .leichteJacke, farbe: grau),
        Teil(art: .jeans, farbe: navy), Teil(art: .chino, farbe: grau), Teil(art: .jeans, farbe: grau),
        Teil(art: .shorts, farbe: navy), Teil(art: .sneaker, farbe: weiss), Teil(art: .stiefel, farbe: navy),
        Teil(art: .muetze, farbe: grau), Teil(art: .cap, farbe: navy)
    ])

    /// Feste IDs, damit die Tests jedes Mal gleich ablaufen
    func festeIds(_ t: [Teil]) -> [Teil] {
        t.enumerated().map { i, teil in
            var neu = teil
            neu.id = UUID(uuidString: String(format: "00000000-0000-0000-0000-%012d", i + 1))!
            return neu
        }
    }

    func arten(_ o: Outfit) -> [Art] { o.teile.compactMap { id in schrank.first { $0.id == id }?.art } }

    func testDreiVerschiedeneVorschlaege() {
        let o = Stilberater(teile: schrank, wetter: wetter(8), anlass: .arbeit).vorschlaege()
        XCTAssertEqual(o.map { $0.stufe }, [.schlicht, .modisch, .mutig])
        XCTAssertEqual(Set(o.map { $0.teile[0] }).count, 3, "Jede Variante braucht ein anderes Oberteil")
    }

    func testKaltHeisstJackeUndMuetze() {
        for o in Stilberater(teile: schrank, wetter: wetter(-3), anlass: .arbeit).vorschlaege() {
            XCTAssertTrue(arten(o).contains(.winterjacke))
            XCTAssertTrue(arten(o).contains(.muetze))
            XCTAssertFalse(arten(o).contains(.shorts))
        }
    }

    func testHeissHeisstKeineJacke() {
        for o in Stilberater(teile: schrank, wetter: wetter(29, uv: 7), anlass: .freizeit).vorschlaege() {
            let b = Set(arten(o).map { $0.bereich })
            XCTAssertFalse(b.contains(.jacke))
            XCTAssertFalse(b.contains(.warm))
            XCTAssertTrue(arten(o).contains(.cap))
        }
    }

    func testRegenHeisstRegenjacke() {
        let o = Stilberater(teile: schrank, wetter: wetter(13, regen: 90), anlass: .arbeit).vorschlaege()
        XCTAssertTrue(arten(o[0]).contains(.regenjacke))
    }

    func testGetragenesWirdPausiert() {
        var s = schrank
        let erstes = Stilberater(teile: s, wetter: wetter(8), anlass: .arbeit).vorschlaege()[0].teile[0]
        let i = s.firstIndex { $0.id == erstes }!
        s[i].getragen = ["2026-12-29"]
        let neu = Stilberater(teile: s, wetter: wetter(8), anlass: .arbeit).vorschlaege()[0].teile[0]
        XCTAssertNotEqual(erstes, neu)
    }

    func testFeedbackWirkt() {
        let erstes = Stilberater(teile: schrank, wetter: wetter(8), anlass: .arbeit).vorschlaege()[0].teile[0]
        let o = Stilberater(teile: schrank, wetter: wetter(8), anlass: .arbeit, teilWert: [erstes.uuidString: -2],
                            hauttyp1: false).vorschlaege()
        XCTAssertNotEqual(o[0].teile[0], erstes)
    }

    func testLeererSchrank() {
        XCTAssertTrue(Stilberater(teile: [], wetter: wetter(8), anlass: .arbeit).vorschlaege().isEmpty)
        XCTAssertEqual(Stilberater.fehlend([], anlass: .arbeit), [.oberteil, .hose])
    }

    func testKoffer() {
        let tage = Tag.liste("2027-01-04", "2027-01-08").map { wetter(6, tag: $0) }
        XCTAssertEqual(tage.count, 5)
        let e = Kofferplaner.planen(teile: schrank, wetter: tage, anlass: .freizeit, teilWert: [:], paarWert: [:], hauttyp1: true)
        XCTAssertEqual(e.plan.count, 5)
        let schuhe = e.liste.compactMap { p in schrank.first { $0.id == p.teil } }.filter { $0.art.bereich == .schuhe }
        XCTAssertEqual(schuhe.count, 1, "Ein Paar Schuhe reicht")
    }

    func testFarben() {
        XCTAssertEqual(weiss.name, "Weiss")
        XCTAssertEqual(navy.name, "Dunkelblau")
        XCTAssertTrue(navy.istNeutral)
        XCTAssertFalse(rot.istNeutral)
        XCTAssertEqual(Farbe.dominant(rgba: [255, 0, 0, 255, 255, 0, 0, 255, 0, 0, 255, 255]).r, 1, accuracy: 0.01)
    }

    func testTage() {
        XCTAssertEqual(Tag.plus("2026-12-31", 1), "2027-01-01")
        XCTAssertEqual(Tag.abstand("2026-03-28", "2026-03-30"), 2)
        XCTAssertTrue(Tag.istWochenende("2027-01-02"))
    }

    func testTempoMitGrossemSchrank() {
        var viele: [Teil] = []
        for _ in 0..<8 { viele += schrank.map { Teil(art: $0.art, farbe: $0.farbe) } }
        let start = Date()
        _ = Stilberater(teile: viele, wetter: wetter(8), anlass: .arbeit).vorschlaege()
        print("Dauer mit \(viele.count) Teilen:", Date().timeIntervalSince(start))
    }
}
