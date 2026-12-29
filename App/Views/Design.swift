import SwiftUI

extension Color {
    static let flaeche = Color(red: 0.953, green: 0.957, blue: 0.957)
    static let tinte = Color(red: 0.09, green: 0.11, blue: 0.12)
    static let leise = Color(red: 0.38, green: 0.41, blue: 0.42)
    static let akzent = Color(red: 0.06, green: 0.32, blue: 0.33)

    init(_ f: Farbe) {
        self.init(.sRGB, red: f.r, green: f.g, blue: f.b, opacity: 1)
    }
}

/// Freigestelltes Teil mit weichem Schatten
struct TeilBild: View {
    let id: UUID
    var gross = false
    @State private var bild: UIImage?

    var body: some View {
        Group {
            if let bild {
                Image(uiImage: bild)
                    .resizable()
                    .scaledToFit()
                    .shadow(color: .black.opacity(0.16), radius: 9, y: 5)
                    .transition(.opacity)
            } else {
                Color.clear
            }
        }
        .task(id: id) {
            let id = id
            let gross = gross
            let neu = await Task.detached { gross ? Bildspeicher.gross(id) : Bildspeicher.klein(id) }.value
            withAnimation(.easeOut(duration: 0.2)) { bild = neu }
        }
    }
}

struct HauptKnopf: ButtonStyle {
    var aktiv = false
    @Environment(\.isEnabled) private var moeglich

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(aktiv ? Color.akzent : Color.white)
            .frame(maxWidth: .infinity, minHeight: 52)
            .background(aktiv ? Color.akzent.opacity(0.12) : Color.akzent, in: RoundedRectangle(cornerRadius: 14))
            .opacity(moeglich ? (configuration.isPressed ? 0.8 : 1) : 0.4)
    }
}

struct RundKnopf: ButtonStyle {
    var aktiv = false

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body)
            .foregroundStyle(aktiv ? Color.white : Color.tinte)
            .frame(width: 52, height: 52)
            .background(aktiv ? Color.akzent : Color.flaeche, in: RoundedRectangle(cornerRadius: 14))
            .opacity(configuration.isPressed ? 0.7 : 1)
    }
}

struct Leer: View {
    let symbol: String
    let titel: String
    let text: String

    var body: some View {
        ContentUnavailableView {
            Label(titel, systemImage: symbol)
        } description: {
            Text(text)
        }
    }
}

extension Tag {
    static func lang(_ key: String) -> String {
        datum(key).formatted(.dateTime.weekday(.wide).day().month(.wide).locale(Locale(identifier: "de_CH")))
    }

    static func kurz(_ key: String) -> String {
        datum(key).formatted(.dateTime.weekday(.abbreviated).day().month(.abbreviated).locale(Locale(identifier: "de_CH")))
    }
}
