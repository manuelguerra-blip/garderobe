import SwiftUI

struct HeuteView: View {
    @EnvironmentObject private var schrank: Schrank
    var zumSchrank: () -> Void
    @State private var tag = Tag.key(Date())
    @State private var stufe: Stufe? = .schlicht
    @State private var tausch: Tausch?

    struct Tausch: Identifiable {
        let id = UUID()
        var outfit: Outfit
        var teil: Teil
    }

    private var plan: Tagesplan? { schrank.daten.plaene[tag] }
    private var tage: [String] {
        schrank.daten.plaene.keys.filter { $0 >= schrank.heute }.sorted()
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 20) {
                    if tage.count > 1 { tagesleiste }
                    if let plan {
                        WetterZeile(wetter: plan.wetter, hauttyp1: schrank.daten.einstellungen.hauttyp1)
                            .padding(.horizontal, 20)
                        anlasswahl(plan)
                        if plan.outfits.isEmpty {
                            fehlt(plan.anlass)
                        } else {
                            outfits(plan)
                        }
                    } else {
                        ohneWetter
                    }
                }
                .padding(.bottom, 24)
            }
            .background(Color.white)
            .navigationTitle(tag == schrank.heute ? "Heute" : Tag.lang(tag))
            .refreshable { await schrank.aktualisieren(erzwingen: true) }
            .toolbar {
                if let plan, !plan.outfits.isEmpty {
                    Button("Neue Vorschläge", systemImage: "arrow.triangle.2.circlepath") {
                        Task { await schrank.neueVorschlaege(tag) }
                    }
                }
            }
            .sheet(item: $tausch) { t in
                TauschView(tag: tag, outfit: t.outfit, teil: t.teil)
                    .presentationDetents([.medium, .large])
            }
            .onReceive(NotificationCenter.default.publisher(for: UIApplication.didBecomeActiveNotification)) { _ in
                if tag < schrank.heute { tag = schrank.heute }
            }
        }
    }

    private var tagesleiste: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(tage, id: \.self) { t in
                    Button {
                        tag = t
                    } label: {
                        Text(t == schrank.heute ? "Heute" : Tag.kurz(t))
                            .font(.subheadline.weight(t == tag ? .semibold : .regular))
                            .foregroundStyle(t == tag ? Color.white : Color.tinte)
                            .padding(.horizontal, 14)
                            .frame(minHeight: 44)
                            .background(t == tag ? Color.tinte : Color.flaeche, in: Capsule())
                    }
                    .accessibilityAddTraits(t == tag ? .isSelected : [])
                }
            }
            .padding(.horizontal, 20)
        }
    }

    private func anlasswahl(_ plan: Tagesplan) -> some View {
        Picker("Anlass", selection: Binding(
            get: { plan.anlass },
            set: { neu in Task { await schrank.anlassWechseln(tag, neu) } }
        )) {
            ForEach(Anlass.allCases) { Text($0.titel).tag($0) }
        }
        .pickerStyle(.segmented)
        .padding(.horizontal, 20)
    }

    private func outfits(_ plan: Tagesplan) -> some View {
        VStack(spacing: 16) {
            HStack(spacing: 24) {
                ForEach(plan.outfits) { o in
                    Button {
                        withAnimation { stufe = o.stufe }
                    } label: {
                        VStack(spacing: 6) {
                            Text(o.stufe.titel)
                                .font(.headline)
                                .foregroundStyle(stufe == o.stufe ? Color.tinte : Color.leise)
                            Capsule()
                                .fill(stufe == o.stufe ? Color.akzent : Color.clear)
                                .frame(height: 3)
                        }
                        .fixedSize()
                        .frame(minHeight: 44)
                    }
                    .accessibilityAddTraits(stufe == o.stufe ? .isSelected : [])
                }
                Spacer()
            }
            .padding(.horizontal, 20)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(alignment: .top, spacing: 12) {
                    ForEach(plan.outfits, id: \.stufe) { o in
                        OutfitKarte(tag: tag, outfit: o) { teil in tausch = Tausch(outfit: o, teil: teil) }
                            .containerRelativeFrame(.horizontal)
                            .id(o.stufe)
                    }
                }
                .scrollTargetLayout()
            }
            .contentMargins(.horizontal, 20, for: .scrollContent)
            .scrollTargetBehavior(.viewAligned)
            .scrollPosition(id: $stufe)
        }
    }

    private func fehlt(_ anlass: Anlass) -> some View {
        let f = Stilberater.fehlend(schrank.teile, anlass: anlass).map { $0.titel }
        return VStack(spacing: 20) {
            Leer(symbol: "tshirt", titel: "Noch kein Outfit möglich",
                 text: "Für \(anlass.titel) fehlen noch: \(f.joined(separator: " und ")). Je mehr Teile du erfasst, desto besser werden die Vorschläge.")
            Button("Kleider erfassen", action: zumSchrank).buttonStyle(HauptKnopf())
        }
        .padding(20)
    }

    @ViewBuilder
    private var ohneWetter: some View {
        if schrank.laedt {
            ProgressView("Wetter wird geladen").frame(maxWidth: .infinity, minHeight: 300)
        } else {
            VStack(spacing: 20) {
                Leer(symbol: "location.slash", titel: "Wetter fehlt",
                     text: schrank.daten.einstellungen.ort == nil
                        ? "Erlaube den Standort oder wähle in den Einstellungen einen festen Ort."
                        : "Das Wetter liess sich nicht laden. Prüfe die Internetverbindung.")
                Button("Nochmals versuchen") { Task { await schrank.aktualisieren(erzwingen: true) } }
                    .buttonStyle(HauptKnopf())
            }
            .padding(20)
        }
    }
}

struct WetterZeile: View {
    let wetter: Wetter
    let hauttyp1: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 14) {
                Image(systemName: wetter.symbol)
                    .font(.system(size: 34, weight: .light))
                    .foregroundStyle(Color.akzent)
                    .frame(width: 48)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(Int(wetter.tempMin.rounded()))° bis \(Int(wetter.tempMax.rounded()))°")
                        .font(.title2.weight(.semibold))
                        .monospacedDigit()
                    Text("\(wetter.text), gefühlt \(Int(wetter.gefuehltMin.rounded()))° bis \(Int(wetter.gefuehltMax.rounded()))°")
                        .font(.subheadline)
                        .foregroundStyle(Color.leise)
                }
            }
            if let h = Stilberater.hinweis(wetter, hauttyp1: hauttyp1) {
                Text(h).font(.subheadline)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

/// Das Outfit ausgelegt wie auf einem Bett: oben Oberkörper, unten Hose und Schuhe.
struct OutfitKarte: View {
    @EnvironmentObject private var schrank: Schrank
    let tag: String
    let outfit: Outfit
    let tauschen: (Teil) -> Void

    var body: some View {
        let teile = schrank.teile(outfit)
        let oben = teile.filter { [.jacke, .warm, .oberteil].contains($0.art.bereich) }
            .sorted { rang($0) < rang($1) }
        let unten = teile.filter { [.hose, .schuhe].contains($0.art.bereich) }
        let extra = teile.filter { $0.art.bereich == .accessoire }
        let getragen = schrank.istGetragen(tag, outfit)
        let note = schrank.bewertung(outfit)

        VStack(spacing: 14) {
            VStack(spacing: 14) {
                HStack(spacing: 10) { ForEach(oben) { feld($0) } }
                    .frame(height: 210)
                HStack(spacing: 10) {
                    ForEach(unten) { feld($0) }
                    if !extra.isEmpty {
                        VStack(spacing: 10) { ForEach(extra) { feld($0) } }
                    }
                }
                .frame(height: 210)
            }
            .padding(18)
            .background(Color.flaeche, in: RoundedRectangle(cornerRadius: 22))

            Text(teile.map { $0.titel }.joined(separator: ", "))
                .font(.subheadline)
                .foregroundStyle(Color.leise)
                .frame(maxWidth: .infinity, alignment: .leading)
                .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 10) {
                Button {
                    withAnimation { schrank.tragen(tag, outfit) }
                } label: {
                    Label(getragen ? "Ausgewählt" : "Das ziehe ich an", systemImage: getragen ? "checkmark" : "hanger")
                }
                .buttonStyle(HauptKnopf(aktiv: getragen))
                .sensoryFeedback(.success, trigger: getragen)

                Button("Gefällt mir", systemImage: note == true ? "hand.thumbsup.fill" : "hand.thumbsup") {
                    schrank.bewerten(outfit, gut: true)
                }
                .labelStyle(.iconOnly)
                .buttonStyle(RundKnopf(aktiv: note == true))
                Button("Gefällt mir nicht", systemImage: note == false ? "hand.thumbsdown.fill" : "hand.thumbsdown") {
                    schrank.bewerten(outfit, gut: false)
                }
                .labelStyle(.iconOnly)
                .buttonStyle(RundKnopf(aktiv: note == false))
            }
        }
    }

    private func rang(_ t: Teil) -> Int {
        switch t.art.bereich {
        case .jacke: return 0
        case .warm: return 1
        default: return 2
        }
    }

    private func feld(_ t: Teil) -> some View {
        Button { tauschen(t) } label: {
            TeilBild(id: t.id)
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(t.titel)
        .accessibilityHint("Tippen, um dieses Teil zu tauschen")
    }
}

struct TauschView: View {
    @EnvironmentObject private var schrank: Schrank
    @Environment(\.dismiss) private var schliessen
    let tag: String
    let outfit: Outfit
    let teil: Teil
    @State private var auswahl: [Teil] = []

    var body: some View {
        NavigationStack {
            Group {
                if auswahl.isEmpty {
                    Leer(symbol: "arrow.left.arrow.right", titel: "Nichts zum Tauschen",
                         text: "Du hast noch kein anderes Teil aus dem Bereich \(teil.art.bereich.titel) erfasst.")
                } else {
                    ScrollView {
                        LazyVGrid(columns: [GridItem(.adaptive(minimum: 105), spacing: 12)], spacing: 16) {
                            ForEach(auswahl) { t in
                                Button {
                                    withAnimation { schrank.tauschen(tag, outfit, teil, gegen: t) }
                                    schliessen()
                                } label: {
                                    TeilKachel(teil: t)
                                }
                                .buttonStyle(.plain)
                            }
                        }
                        .padding(20)
                    }
                }
            }
            .navigationTitle("\(teil.art.titel) tauschen")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { schliessen() } }
            }
        }
        .task { auswahl = schrank.alternativen(tag, outfit, teil) }
    }
}
