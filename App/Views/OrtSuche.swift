import SwiftUI

struct OrtSuche: View {
    @Environment(\.dismiss) private var schliessen
    let gewaehlt: (Ort) -> Void
    @State private var text = ""
    @State private var treffer: [Ort] = []
    @State private var meldung: String?

    var body: some View {
        List {
            if let meldung { Text(meldung).foregroundStyle(Color.leise) }
            ForEach(treffer, id: \.self) { o in
                Button(o.name) {
                    gewaehlt(o)
                    schliessen()
                }
                .foregroundStyle(Color.tinte)
            }
        }
        .searchable(text: $text, placement: .navigationBarDrawer(displayMode: .always), prompt: "Stadt oder Ort")
        .navigationTitle("Ort wählen")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: text) {
            let suche = text.trimmingCharacters(in: .whitespaces)
            guard suche.count > 1 else {
                treffer = []
                meldung = nil
                return
            }
            try? await Task.sleep(for: .milliseconds(300))
            if Task.isCancelled { return }
            do {
                let neu = try await Wetterdienst.suchen(suche)
                if Task.isCancelled { return }
                treffer = neu
                meldung = neu.isEmpty ? "Kein Ort mit diesem Namen gefunden." : nil
            } catch {
                if !Task.isCancelled { meldung = "Die Suche braucht eine Internetverbindung." }
            }
        }
    }
}
