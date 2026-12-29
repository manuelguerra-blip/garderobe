import BackgroundTasks
import SwiftUI

@main
struct GarderobeApp: App {
    @StateObject private var schrank = Schrank.shared
    @Environment(\.scenePhase) private var phase

    var body: some Scene {
        WindowGroup {
            HauptView()
                .environmentObject(schrank)
                .preferredColorScheme(.light)
                .tint(Color.akzent)
        }
        .onChange(of: phase) { _, neu in
            if neu == .active && !istBeispiel { Task { await schrank.aktualisieren() } }
            if neu == .background { hintergrundPlanen() }
        }
        .backgroundTask(.appRefresh("app.garderobe.wetter")) {
            await hintergrundPlanen()
            await Schrank.shared.aktualisieren(standortAbfragen: false, erzwingen: true)
        }
    }

    private var istBeispiel: Bool { ProcessInfo.processInfo.arguments.contains("-beispiel") }

    /// Bittet iOS, das Wetter kurz vor der Morgenmitteilung aufzufrischen. iOS entscheidet, ob es klappt.
    @MainActor
    private func hintergrundPlanen() {
        let e = Schrank.shared.daten.einstellungen
        for versatz in 0...1 {
            let tag = Tag.plus(Tag.key(Date()), versatz)
            let start = Calendar.current.startOfDay(for: Tag.datum(tag))
            let ziel = start.addingTimeInterval(Double(e.uhrzeit(tag) - 90) * 60)
            guard ziel > Date() else { continue }
            let anfrage = BGAppRefreshTaskRequest(identifier: "app.garderobe.wetter")
            anfrage.earliestBeginDate = ziel
            try? BGTaskScheduler.shared.submit(anfrage)
            return
        }
    }
}

struct HauptView: View {
    @EnvironmentObject private var schrank: Schrank
    @State private var reiter = 0

    var body: some View {
        TabView(selection: $reiter) {
            HeuteView(zumSchrank: { reiter = 1 })
                .tabItem { Label("Heute", systemImage: "sun.horizon") }
                .tag(0)
            SchrankView()
                .tabItem { Label("Schrank", systemImage: "tshirt") }
                .tag(1)
            ReisenView()
                .tabItem { Label("Reisen", systemImage: "suitcase") }
                .tag(2)
            EinstellungenView()
                .tabItem { Label("Einstellungen", systemImage: "gearshape") }
                .tag(3)
        }
        .foregroundStyle(Color.tinte)
        #if DEBUG
        .task {
            let a = ProcessInfo.processInfo.arguments
            guard let i = a.firstIndex(of: "-beispiel") else { return }
            await Beispiel.laden(schrank)
            if i + 1 < a.count, let n = Int(a[i + 1]) { reiter = n }
        }
        #endif
    }
}
