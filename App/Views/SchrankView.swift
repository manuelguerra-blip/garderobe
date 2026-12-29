import PhotosUI
import SwiftUI

struct TeilKachel: View {
    let teil: Teil

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            TeilBild(id: teil.id)
                .padding(14)
                .frame(maxWidth: .infinity)
                .aspectRatio(0.8, contentMode: .fit)
                .background(Color.flaeche, in: RoundedRectangle(cornerRadius: 16))
                .overlay(alignment: .topTrailing) {
                    if teil.favorit {
                        Image(systemName: "heart.fill")
                            .font(.caption)
                            .foregroundStyle(Color.akzent)
                            .padding(10)
                            .accessibilityLabel("Lieblingsteil")
                    }
                }
            Text(teil.titel)
                .font(.footnote)
                .lineLimit(2)
                .multilineTextAlignment(.leading)
        }
    }
}

struct SchrankView: View {
    @EnvironmentObject private var schrank: Schrank
    @State private var filter: Bereich?
    @State private var fotos: [PhotosPickerItem] = []
    @State private var zeigeFotos = false
    @State private var zeigeKamera = false
    @State private var stapel: Stapel?

    struct Stapel: Identifiable {
        let id = UUID()
        var bilder: [() async -> UIImage?]
    }

    private var sichtbar: [Teil] {
        guard let filter else { return schrank.teile }
        return schrank.teile.filter { $0.art.bereich == filter }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                if schrank.teile.isEmpty {
                    leer
                } else {
                    filterleiste
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 155), spacing: 14)], spacing: 20) {
                        ForEach(sichtbar) { t in
                            NavigationLink(value: t.id) { TeilKachel(teil: t) }
                                .buttonStyle(.plain)
                        }
                    }
                    .padding(20)
                }
            }
            .background(Color.white)
            .navigationTitle("Schrank")
            .navigationDestination(for: UUID.self) { id in
                if let t = schrank.teil(id) { TeilView(teil: t) }
            }
            .toolbar {
                Menu("Kleidungsstück erfassen", systemImage: "plus") { quellen }
            }
            .photosPicker(isPresented: $zeigeFotos, selection: $fotos, maxSelectionCount: 30, matching: .images)
            .onChange(of: fotos) { _, neu in
                guard !neu.isEmpty else { return }
                stapel = Stapel(bilder: neu.map { p in
                    {
                        guard let d = try? await p.loadTransferable(type: Data.self) else { return nil }
                        return UIImage(data: d)
                    }
                })
                fotos = []
            }
            .fullScreenCover(isPresented: $zeigeKamera) {
                Kamera { bild in
                    zeigeKamera = false
                    guard let bild else { return }
                    // Kurz warten, bis die Kamera geschlossen ist
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) {
                        stapel = Stapel(bilder: [{ bild }])
                    }
                }
                .ignoresSafeArea()
            }
            .sheet(item: $stapel) { s in ErfassenView(bilder: s.bilder) }
        }
    }

    @ViewBuilder
    private var quellen: some View {
        if UIImagePickerController.isSourceTypeAvailable(.camera) {
            Button("Foto aufnehmen", systemImage: "camera") { zeigeKamera = true }
        }
        Button("Aus Fotos wählen", systemImage: "photo.on.rectangle") { zeigeFotos = true }
    }

    private var leer: some View {
        VStack(spacing: 20) {
            Leer(symbol: "tshirt", titel: "Dein Schrank ist leer",
                 text: "Leg ein Kleidungsstück glatt auf einen hellen, einfarbigen Untergrund und fotografiere es von oben bei Tageslicht.")
            Menu { quellen } label: { Text("Erstes Teil erfassen") }
                .menuStyle(.button)
                .buttonStyle(HauptKnopf())
        }
        .padding(20)
        .padding(.top, 40)
    }

    private var filterleiste: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                knopf("Alle", schrank.teile.count, nil)
                ForEach(Bereich.allCases, id: \.self) { b in
                    let n = schrank.teile.filter { $0.art.bereich == b }.count
                    if n > 0 { knopf(b.titel, n, b) }
                }
            }
            .padding(.horizontal, 20)
        }
    }

    private func knopf(_ titel: String, _ n: Int, _ b: Bereich?) -> some View {
        Button {
            withAnimation { filter = b }
        } label: {
            Text("\(titel) \(n)")
                .font(.subheadline.weight(filter == b ? .semibold : .regular))
                .monospacedDigit()
                .foregroundStyle(filter == b ? Color.white : Color.tinte)
                .padding(.horizontal, 14)
                .frame(minHeight: 44)
                .background(filter == b ? Color.tinte : Color.flaeche, in: Capsule())
        }
        .accessibilityAddTraits(filter == b ? .isSelected : [])
    }
}

struct Kamera: UIViewControllerRepresentable {
    let fertig: (UIImage?) -> Void

    func makeCoordinator() -> Koordinator { Koordinator(fertig) }

    func makeUIViewController(context: Context) -> UIImagePickerController {
        let c = UIImagePickerController()
        c.sourceType = .camera
        c.delegate = context.coordinator
        return c
    }

    func updateUIViewController(_ c: UIImagePickerController, context: Context) {}

    final class Koordinator: NSObject, UIImagePickerControllerDelegate, UINavigationControllerDelegate {
        let fertig: (UIImage?) -> Void
        init(_ fertig: @escaping (UIImage?) -> Void) { self.fertig = fertig }

        func imagePickerController(_ picker: UIImagePickerController,
                                   didFinishPickingMediaWithInfo info: [UIImagePickerController.InfoKey: Any]) {
            fertig(info[.originalImage] as? UIImage)
        }

        func imagePickerControllerDidCancel(_ picker: UIImagePickerController) { fertig(nil) }
    }
}

/// Geht Foto für Foto durch: aufbereiten, prüfen, sichern.
struct ErfassenView: View {
    @EnvironmentObject private var schrank: Schrank
    @Environment(\.dismiss) private var schliessen
    let bilder: [() async -> UIImage?]
    @State private var index = 0
    @State private var bild: UIImage?
    @State private var grad = 0.0
    @State private var teil = Teil(art: .tshirt, farbe: Farbe(r: 0.5, g: 0.5, b: 0.5))
    @State private var fehler: String?

    var body: some View {
        NavigationStack {
            Group {
                if let fehler {
                    VStack(spacing: 20) {
                        Leer(symbol: "exclamationmark.triangle", titel: "Das hat nicht geklappt", text: fehler)
                        Button(index + 1 < bilder.count ? "Weiter zum nächsten Foto" : "Schliessen") { weiter() }
                            .buttonStyle(HauptKnopf())
                    }
                    .padding(20)
                } else if let bild {
                    Form {
                        Section {
                            Image(uiImage: bild)
                                .resizable()
                                .scaledToFit()
                                .rotationEffect(.degrees(grad))
                                .shadow(color: .black.opacity(0.16), radius: 12, y: 7)
                                .frame(maxWidth: .infinity)
                                .frame(height: 320)
                                .padding(.vertical, 16)
                                .listRowBackground(Color.flaeche)
                                .accessibilityLabel("Freigestelltes Foto")
                            HStack(spacing: 14) {
                                Text("Drehen")
                                Slider(value: $grad, in: -20...20)
                                    .accessibilityLabel("Drehen")
                                Button("Um 90 Grad drehen", systemImage: "rotate.right") {
                                    self.bild = Bildwerkstatt.gedreht(bild, grad: 90)
                                }
                                .labelStyle(.iconOnly)
                                .buttonStyle(.borderless)
                            }
                        }
                        TeilFelder(teil: $teil)
                    }
                    .safeAreaInset(edge: .bottom) {
                        Button(index + 1 < bilder.count ? "Sichern und weiter" : "In den Schrank") { sichern(bild) }
                            .buttonStyle(HauptKnopf())
                            .padding(20)
                            .background(.bar)
                    }
                } else {
                    ProgressView("Foto wird aufbereitet")
                }
            }
            .navigationTitle(bilder.count > 1 ? "Foto \(index + 1) von \(bilder.count)" : "Neues Teil")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Abbrechen") { schliessen() } }
                if bild != nil && index + 1 < bilder.count {
                    ToolbarItem(placement: .primaryAction) { Button("Überspringen") { weiter() } }
                }
            }
        }
        .interactiveDismissDisabled()
        .task(id: index) { await aufbereiten() }
        .onDisappear { Task { await schrank.planen() } }
    }

    private func aufbereiten() async {
        guard index < bilder.count else { return }
        do {
            guard let original = await bilder[index]() else { throw Bildwerkstatt.Fehler.unlesbar }
            let e = try await Bildwerkstatt.bearbeiten(original)
            teil = Teil(art: e.art ?? .tshirt, farbe: e.farbe)
            bild = e.bild
        } catch {
            fehler = error.localizedDescription
        }
    }

    private func sichern(_ bild: UIImage) {
        do {
            try schrank.hinzufuegen(teil, bild: Bildwerkstatt.gedreht(bild, grad: grad))
            weiter()
        } catch {
            fehler = "Das Bild liess sich nicht speichern. Prüfe, ob auf dem iPhone noch Speicherplatz frei ist."
        }
    }

    private func weiter() {
        if index + 1 < bilder.count {
            bild = nil
            fehler = nil
            grad = 0
            index += 1
        } else {
            schliessen()
        }
    }
}

struct TeilFelder: View {
    @Binding var teil: Teil

    var body: some View {
        Section {
            Picker("Art", selection: $teil.art) {
                ForEach(Bereich.allCases, id: \.self) { b in
                    Section(b.titel) {
                        ForEach(Art.allCases.filter { $0.bereich == b }) { Text($0.titel).tag($0) }
                    }
                }
            }
            .onChange(of: teil.art) { _, neu in
                teil.waerme = neu.waerme
                teil.regenfest = neu == .regenjacke
            }
            ColorPicker("Farbe: \(teil.farbe.name)", selection: farbe, supportsOpacity: false)
            TextField("Eigener Name (freiwillig)", text: $teil.name)
        }
        Section("Tragen") {
            Picker("Wärme", selection: $teil.waerme) {
                Text("Sehr leicht").tag(1)
                Text("Leicht").tag(2)
                Text("Mittel").tag(3)
                Text("Warm").tag(4)
                Text("Sehr warm").tag(5)
            }
            ForEach(Anlass.allCases) { a in
                Toggle(a.titel, isOn: Binding(
                    get: { teil.anlaesse.contains(a) },
                    set: { an in
                        if an { teil.anlaesse.insert(a) } else { teil.anlaesse.remove(a) }
                    }
                ))
            }
            Toggle("Gemustert", isOn: $teil.gemustert)
            if teil.art.bereich == .jacke || teil.art.bereich == .schuhe {
                Toggle("Regenfest", isOn: $teil.regenfest)
            }
            Toggle("Lieblingsteil", isOn: $teil.favorit)
        }
    }

    private var farbe: Binding<Color> {
        Binding(
            get: { Color(teil.farbe) },
            set: { neu in
                var r: CGFloat = 0
                var g: CGFloat = 0
                var b: CGFloat = 0
                var a: CGFloat = 0
                if UIColor(neu).getRed(&r, green: &g, blue: &b, alpha: &a) {
                    teil.farbe = Farbe(r: min(1, max(0, Double(r))), g: min(1, max(0, Double(g))), b: min(1, max(0, Double(b))))
                }
            }
        )
    }
}

struct TeilView: View {
    @EnvironmentObject private var schrank: Schrank
    @Environment(\.dismiss) private var schliessen
    @State var teil: Teil
    @State private var foto: ShopFoto?
    @State private var fragtLoeschen = false

    var body: some View {
        Form {
            Section {
                TeilBild(id: teil.id, gross: true)
                    .frame(maxWidth: .infinity)
                    .frame(height: 360)
                    .padding(.vertical, 16)
                    .listRowBackground(Color.flaeche)
            }
            Section {
                LabeledContent("Getragen", value: teil.getragen.isEmpty ? "Noch nie" : "\(teil.getragen.count) Mal")
                if let z = teil.getragen.max() { LabeledContent("Zuletzt", value: Tag.lang(z)) }
            }
            TeilFelder(teil: $teil)
            Section {
                Button("Aus dem Schrank löschen", role: .destructive) { fragtLoeschen = true }
            }
        }
        .navigationTitle(teil.titel)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if let foto {
                ShareLink(item: foto, preview: SharePreview(teil.titel, image: Image(uiImage: foto.bild)))
            }
        }
        .confirmationDialog("Dieses Teil löschen?", isPresented: $fragtLoeschen, titleVisibility: .visible) {
            Button("Löschen", role: .destructive) {
                schrank.loeschen(teil)
                schliessen()
            }
        } message: {
            Text("Das Foto und alle Angaben werden endgültig entfernt.")
        }
        .task {
            let id = teil.id
            foto = await Task.detached {
                Bildspeicher.gross(id).map { ShopFoto(bild: Bildwerkstatt.shopfoto($0)) }
            }.value
        }
        .onChange(of: teil) { _, neu in schrank.aendern(neu) }
    }
}

struct ShopFoto: Transferable, @unchecked Sendable {
    let bild: UIImage

    static var transferRepresentation: some TransferRepresentation {
        DataRepresentation(exportedContentType: .jpeg) { f in
            f.bild.jpegData(compressionQuality: 0.92) ?? Data()
        }
    }
}
