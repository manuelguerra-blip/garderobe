import UIKit
import UserNotifications

enum Mitteilungen {
    static func erlauben() async -> Bool {
        (try? await UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound])) ?? false
    }

    /// Plant die nächsten Morgen vor. Funktioniert dadurch auch ohne Internet.
    static func planen(plaene: [Tagesplan], teile: [Teil], einstellungen e: Einstellungen) async {
        let zentrale = UNUserNotificationCenter.current()
        let alte = await zentrale.pendingNotificationRequests().map { $0.identifier }
        zentrale.removePendingNotificationRequests(withIdentifiers: alte.filter { $0.hasPrefix("tag-") })

        if e.mitteilungen {
            for (i, p) in plaene.enumerated() where !p.outfits.isEmpty {
                let zeit = e.uhrzeit(p.tag)
                var c = teileDatum(p.tag)
                c.hour = zeit / 60
                c.minute = zeit % 60
                guard let datum = Calendar.current.date(from: c), datum > Date() else { continue }
                let inhalt = UNMutableNotificationContent()
                inhalt.title = "\(Int(p.wetter.tempMin.rounded()))° bis \(Int(p.wetter.tempMax.rounded()))°, \(p.wetter.text)"
                inhalt.body = "Deine 3 Outfits sind bereit. " + p.outfits.prefix(1).map { o in
                    let namen = o.teile.compactMap { id in teile.first { $0.id == id }?.titel }
                    return "\(o.stufe.titel): " + namen.joined(separator: ", ")
                }.joined()
                inhalt.sound = .default
                if i < 3, let bild = collage(p) { inhalt.attachments = [bild] }
                let ausloeser = UNCalendarNotificationTrigger(dateMatching: c, repeats: false)
                try? await zentrale.add(UNNotificationRequest(identifier: "tag-" + p.tag, content: inhalt, trigger: ausloeser))
            }
        }
        await verlaengernErinnern(zentrale)
    }

    private static func teileDatum(_ tag: String) -> DateComponents {
        let p = tag.split(separator: "-").compactMap { Int($0) }
        return DateComponents(year: p[0], month: p[1], day: p[2])
    }

    private static func collage(_ p: Tagesplan) -> UNNotificationAttachment? {
        guard let o = p.outfits.first else { return nil }
        let bilder = o.teile.compactMap { Bildspeicher.klein($0) }
        guard !bilder.isEmpty, let daten = Bildwerkstatt.collage(bilder).jpegData(compressionQuality: 0.85) else { return nil }
        let url = FileManager.default.temporaryDirectory.appending(path: UUID().uuidString + ".jpg")
        guard (try? daten.write(to: url)) != nil else { return nil }
        return try? UNNotificationAttachment(identifier: p.tag, url: url)
    }

    /// Erinnert 2 Tage vor Ablauf der Gratis-Unterschrift ans Verlängern.
    private static func verlaengernErinnern(_ zentrale: UNUserNotificationCenter) async {
        zentrale.removePendingNotificationRequests(withIdentifiers: ["ablauf"])
        guard let ablauf = Unterschrift.ablauf else { return }
        let datum = ablauf.addingTimeInterval(-2 * 86400)
        guard datum > Date() else { return }
        let inhalt = UNMutableNotificationContent()
        inhalt.title = "Garderobe verlängern"
        inhalt.body = "Die App läuft in 2 Tagen ab. Öffne SideStore und tippe auf «Aktualisieren»."
        inhalt.sound = .default
        let c = Calendar.current.dateComponents([.year, .month, .day, .hour, .minute], from: datum)
        let ausloeser = UNCalendarNotificationTrigger(dateMatching: c, repeats: false)
        try? await zentrale.add(UNNotificationRequest(identifier: "ablauf", content: inhalt, trigger: ausloeser))
    }
}

/// Liest das Ablaufdatum der Installation aus dem mitgelieferten Profil.
enum Unterschrift {
    static let ablauf: Date? = {
        guard let url = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision"),
              let daten = try? Data(contentsOf: url),
              let a = daten.range(of: Data("<plist".utf8)),
              let b = daten.range(of: Data("</plist>".utf8)),
              let plist = try? PropertyListSerialization.propertyList(
                from: daten.subdata(in: a.lowerBound..<b.upperBound), format: nil) as? [String: Any]
        else { return nil }
        return plist["ExpirationDate"] as? Date
    }()
}
