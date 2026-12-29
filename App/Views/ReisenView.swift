import SwiftUI

struct ReisenView: View {
    @EnvironmentObject private var schrank: Schrank
    @State private var neu = false

    var body: some View {
        NavigationStack {
            Group {
                if schrank.daten.reisen.isEmpty {
                    VStack(spacing: 20) {
                        Leer(symbol: "suitcase", titel: "Keine Reise geplant",
                             text: "Gib Ziel und Datum an. Du bekommst eine Packliste mit möglichst wenig Gepäck und ein Outfit für jeden Tag.")
                        Button("Reise planen") { neu = true }
                            .buttonStyle(HauptKnopf())
                    }
                    .padding(20)
                    .fixedSize(horizontal: false, vertical: true)
                } else {
                    List {
                        ForEach(schrank.daten.reisen) { r in
                            NavigationLink(value: r.id) {
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(r.ort.name).font(.headline)
                                    Text("\(Tag.kurz(r.von)) bis \(Tag.kurz(r.bis))")
                                        .font(.subheadline)
                                        .foregroundStyle(Color.leise)
                                    Text("\(r.liste.filter { $0.gepackt }.count) von \(r.liste.count) gepackt")
                                        .font(.subheadline)
                                        .monospacedDigit()
                                        .foregroundStyle(Color.leise)
                                }
                                .padding(.vertical, 4)
                            }
                        }
                        .onDelete { idx in
                            let weg = idx.map { schrank.daten.reisen[$0] }
                            weg.forEach { schrank.reiseLoeschen($0) }
                        }
                    }
                }
            }
            .navigationTitle("Reisen")
            .navigationDestination(for: UUID.self) { id in
                if let r = schrank.daten.reisen.first(where: { $0.id == id }) { ReiseView(reise: r) }
            }
            .toolbar {
                Button("Reise planen", systemImage: "plus") { neu = true }
            }
            .sheet(isPresented: $neu) { NeueReiseView() }
        }
    }
}

struct NeueReiseView: View {
    @EnvironmentObject private var schrank: Schrank
    @Environment(\.dismiss) private var schliessen
    @State private var ort: Ort?
    @State private var von = Date()
    @State private var bis = Date().addingTimeInterval(3 * 86400)
    @State private var anlass = Anlass.freizeit
    @State private var laedt = false
    @State private var fehler: String?

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    NavigationLink {
                        OrtSuche { ort = $0 }
                    } label: {
                        LabeledContent("Ziel", value: ort?.name ?? "Wählen")
                    }
                    DatePicker("Hinreise", selection: $von, in: Date()..., displayedComponents: .date)
                    DatePicker("Rückreise", selection: $bis, in: von...von.addingTimeInterval(29 * 86400), displayedComponents: .date)
                    Picker("Anlass", selection: $anlass) {
                        ForEach(Anlass.allCases) { Text($0.titel).tag($0) }
                    }
                } footer: {
                    Text("Für Tage, die mehr als zwei Wochen entfernt sind, dient das Wetter vom Vorjahr als Schätzung.")
                }
                if let fehler { Text(fehler).foregroundStyle(.red) }
            }
            .onChange(of: von) { _, neu in
                if bis < neu { bis = neu }
                let spaetestens = neu.addingTimeInterval(29 * 86400)
                if bis > spaetestens { bis = spaetestens }
            }
            .safeAreaInset(edge: .bottom) {
                Button(laedt ? "Koffer wird geplant" : "Packliste erstellen") { planen() }
                    .buttonStyle(HauptKnopf())
                    .disabled(ort == nil || laedt)
                    .padding(20)
            }
            .navigationTitle("Neue Reise")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { schliessen() } }
            }
        }
    }

    private func planen() {
        guard let ort else { return }
        if !Stilberater.fehlend(schrank.teile, anlass: anlass).isEmpty {
            fehler = "Erfasse zuerst mindestens ein Oberteil und eine Hose für \(anlass.titel)."
            return
        }
        laedt = true
        fehler = nil
        Task {
            do {
                try await schrank.reisePlanen(ort, von: Tag.key(von), bis: Tag.key(bis), anlass: anlass)
                schliessen()
            } catch {
                fehler = "Das Wetter für \(ort.name) liess sich nicht laden. Prüfe die Internetverbindung."
            }
            laedt = false
        }
    }
}

struct ReiseView: View {
    @EnvironmentObject private var schrank: Schrank
    @State var reise: Reise
    @State private var neuer = ""

    var body: some View {
        List {
            Section("Packliste") {
                ForEach($reise.liste) { $p in
                    Button {
                        p.gepackt.toggle()
                    } label: {
                        HStack(spacing: 14) {
                            Image(systemName: p.gepackt ? "checkmark.circle.fill" : "circle")
                                .font(.title3)
                                .foregroundStyle(p.gepackt ? Color.akzent : Color.leise)
                            if let id = p.teil { TeilBild(id: id).frame(width: 44, height: 52) }
                            Text(p.titel)
                                .strikethrough(p.gepackt)
                                .foregroundStyle(p.gepackt ? Color.leise : Color.tinte)
                        }
                    }
                    .accessibilityAddTraits(p.gepackt ? .isSelected : [])
                }
                .onDelete { reise.liste.remove(atOffsets: $0) }
                TextField("Weiteres hinzufügen", text: $neuer)
                    .onSubmit {
                        let t = neuer.trimmingCharacters(in: .whitespaces)
                        if !t.isEmpty { reise.liste.append(Packposten(titel: t)) }
                        neuer = ""
                    }
            }
            Section("Outfits") {
                ForEach(reise.plan, id: \.tag) { p in
                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Text(Tag.kurz(p.tag)).font(.headline)
                            Spacer()
                            Label("\(p.wetter.geschaetzt ? "ca. " : "")\(Int(p.wetter.tempMin.rounded()))° bis \(Int(p.wetter.tempMax.rounded()))°",
                                  systemImage: p.wetter.symbol)
                                .font(.subheadline)
                                .monospacedDigit()
                                .foregroundStyle(Color.leise)
                        }
                        if let o = p.outfits.first {
                            HStack(spacing: 8) {
                                ForEach(schrank.teile(o)) { t in
                                    TeilBild(id: t.id).frame(maxWidth: .infinity).accessibilityLabel(t.titel)
                                }
                            }
                            .frame(height: 90)
                        }
                    }
                    .padding(.vertical, 6)
                }
            }
        }
        .navigationTitle(reise.ort.name)
        .navigationBarTitleDisplayMode(.inline)
        .onChange(of: reise) { _, neu in schrank.reiseAendern(neu) }
    }
}
