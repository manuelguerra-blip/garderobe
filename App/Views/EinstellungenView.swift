import SwiftUI

struct EinstellungenView: View {
    @EnvironmentObject private var schrank: Schrank
    @State private var abgelehnt = false
    @State private var fragtReset = false

    private var e: Einstellungen { schrank.daten.einstellungen }

    var body: some View {
        NavigationStack {
            Form {
                Section("Jeden Morgen") {
                    Toggle("Outfits als Mitteilung", isOn: Binding(
                        get: { e.mitteilungen },
                        set: { an in schalten(an) }
                    ))
                    if e.mitteilungen {
                        DatePicker("Montag bis Freitag", selection: zeit(\.zeitWoche), displayedComponents: .hourAndMinute)
                        DatePicker("Samstag und Sonntag", selection: zeit(\.zeitWochenende), displayedComponents: .hourAndMinute)
                    }
                    if abgelehnt {
                        Text("Mitteilungen sind für diese App ausgeschaltet. Erlaube sie in den iPhone-Einstellungen unter Garderobe.")
                            .font(.footnote)
                            .foregroundStyle(Color.leise)
                    }
                }
                Section("Wetter") {
                    Toggle("Aktueller Standort", isOn: Binding(
                        get: { e.festerOrt == nil },
                        set: { an in
                            schrank.einstellen { $0.festerOrt = an ? nil : ($0.letzterOrt ?? Ort(name: "Zürich", breite: 47.37, laenge: 8.54)) }
                            Task { await schrank.aktualisieren(erzwingen: true) }
                        }
                    ))
                    if let fest = e.festerOrt {
                        NavigationLink {
                            OrtSuche { o in
                                schrank.einstellen { $0.festerOrt = o }
                                Task { await schrank.aktualisieren(erzwingen: true) }
                            }
                        } label: {
                            LabeledContent("Ort", value: fest.name)
                        }
                    } else if let l = e.letzterOrt {
                        LabeledContent("Zuletzt", value: l.name)
                    }
                }
                Section {
                    Toggle("Farben für Hauttyp 1", isOn: Binding(
                        get: { e.hauttyp1 },
                        set: { an in schrank.einstellen { $0.hauttyp1 = an } }
                    ))
                    Button("Gelerntes zurücksetzen") { fragtReset = true }
                } header: {
                    Text("Stil")
                } footer: {
                    Text("Bevorzugt tiefe, klare Farben nahe am Gesicht und erinnert ab UV-Index 3 an Sonnenschutz.")
                }
                Section {
                    if let a = Unterschrift.ablauf {
                        LabeledContent("Läuft ab am", value: a.formatted(date: .long, time: .shortened))
                    }
                    Link("Wetterdaten von Open-Meteo.com", destination: URL(string: "https://open-meteo.com/")!)
                } header: {
                    Text("App")
                } footer: {
                    Text("Deine Fotos bleiben auf dem iPhone. Du findest sie in der Dateien-App unter Garderobe. Lösche die App nicht, sonst sind sie weg.")
                }
            }
            .navigationTitle("Einstellungen")
            .confirmationDialog("Alle Bewertungen vergessen?", isPresented: $fragtReset, titleVisibility: .visible) {
                Button("Zurücksetzen", role: .destructive) { schrank.lernenZuruecksetzen() }
            }
        }
    }

    private func schalten(_ an: Bool) {
        Task {
            var erlaubt = true
            if an { erlaubt = await Mitteilungen.erlauben() }
            abgelehnt = an && !erlaubt
            schrank.einstellen { $0.mitteilungen = an && erlaubt }
            await schrank.planen()
        }
    }

    private func zeit(_ pfad: WritableKeyPath<Einstellungen, Int>) -> Binding<Date> {
        Binding(
            get: { Calendar.current.startOfDay(for: Tag.datum("2026-01-15")).addingTimeInterval(Double(e[keyPath: pfad]) * 60) },
            set: { neu in
                let c = Calendar.current.dateComponents([.hour, .minute], from: neu)
                schrank.einstellen { $0[keyPath: pfad] = (c.hour ?? 0) * 60 + (c.minute ?? 0) }
                Task { await schrank.planen() }
            }
        )
    }
}
