import Foundation

/// Wetterdaten von open-meteo.com (gratis, ohne Konto, Lizenz CC BY 4.0).
enum Wetterdienst {
    private struct Antwort: Decodable {
        struct Stunden: Decodable {
            var time: [String]
            var temperature_2m: [Double?]
            var apparent_temperature: [Double?]
            var weather_code: [Double?]?
            var wind_speed_10m: [Double?]?
            var precipitation_probability: [Double?]?
            var precipitation: [Double?]?
            var uv_index: [Double?]?
        }
        var hourly: Stunden
    }

    private struct Orte: Decodable {
        struct Treffer: Decodable {
            var name: String
            var latitude: Double
            var longitude: Double
            var country: String?
            var admin1: String?
        }
        var results: [Treffer]?
    }

    static func suchen(_ text: String) async throws -> [Ort] {
        var c = URLComponents(string: "https://geocoding-api.open-meteo.com/v1/search")!
        c.queryItems = [.init(name: "name", value: text), .init(name: "count", value: "8"),
                        .init(name: "language", value: "de")]
        let (daten, _) = try await URLSession.shared.data(from: c.url!)
        let orte = try JSONDecoder().decode(Orte.self, from: daten).results ?? []
        return orte.map { t in
            let zusatz = [t.admin1, t.country].compactMap { $0 }.joined(separator: ", ")
            return Ort(name: zusatz.isEmpty ? t.name : "\(t.name), \(zusatz)", breite: t.latitude, laenge: t.longitude)
        }
    }

    static func vorhersage(_ ort: Ort, tage: Int = 8) async throws -> [Wetter] {
        try await laden("https://api.open-meteo.com/v1/forecast", ort: ort, extra: [
            .init(name: "hourly", value: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation_probability,uv_index"),
            .init(name: "forecast_days", value: String(tage))
        ])
    }

    /// Vorhersage, soweit vorhanden; danach Werte vom gleichen Datum im Vorjahr als Schätzung.
    static func reise(_ ort: Ort, von: String, bis: String) async throws -> [Wetter] {
        let tage = Tag.liste(von, bis)
        let alle = try await vorhersage(ort, tage: 16)
        var ergebnis = alle.filter { tage.contains($0.tag) }
        let fehlend = tage.filter { t in !ergebnis.contains { $0.tag == t } }
        if let a = fehlend.first, let b = fehlend.last {
            // Genau 364 Tage zurück: gleicher Wochentag, sicher schon im Archiv
            let archiv = try await laden("https://archive-api.open-meteo.com/v1/archive", ort: ort, extra: [
                .init(name: "hourly", value: "temperature_2m,apparent_temperature,weather_code,wind_speed_10m,precipitation"),
                .init(name: "start_date", value: Tag.plus(a, -364)),
                .init(name: "end_date", value: Tag.plus(b, -364))
            ])
            for var w in archiv {
                w.tag = Tag.plus(w.tag, 364)
                w.geschaetzt = true
                if fehlend.contains(w.tag) { ergebnis.append(w) }
            }
        }
        return ergebnis.sorted { $0.tag < $1.tag }
    }

    private static func laden(_ basis: String, ort: Ort, extra: [URLQueryItem]) async throws -> [Wetter] {
        var c = URLComponents(string: basis)!
        // Auf rund 1 km gerundet: genau genug fürs Wetter, schont die Privatsphäre
        c.queryItems = [.init(name: "latitude", value: String(format: "%.2f", ort.breite)),
                        .init(name: "longitude", value: String(format: "%.2f", ort.laenge)),
                        .init(name: "timezone", value: "auto")] + extra
        var anfrage = URLRequest(url: c.url!)
        anfrage.timeoutInterval = 20
        let (daten, antwort) = try await URLSession.shared.data(for: anfrage)
        guard (antwort as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return auswerten(try JSONDecoder().decode(Antwort.self, from: daten).hourly)
    }

    /// Fasst die Stunden von 7 bis 21 Uhr zu einem Tag zusammen.
    private static func auswerten(_ s: Antwort.Stunden) -> [Wetter] {
        var tage: [String: [Int]] = [:]
        for (i, zeit) in s.time.enumerated() {
            guard let stunde = Int(zeit.dropFirst(11).prefix(2)), (7...21).contains(stunde) else { continue }
            tage[String(zeit.prefix(10)), default: []].append(i)
        }
        func werte(_ a: [Double?]?, _ idx: [Int]) -> [Double] {
            guard let a else { return [] }
            return idx.compactMap { $0 < a.count ? a[$0] : nil }
        }
        return tage.keys.sorted().compactMap { tag -> Wetter? in
            let idx = tage[tag] ?? []
            let t = werte(s.temperature_2m, idx)
            let g = werte(s.apparent_temperature, idx)
            guard let tMin = t.min(), let tMax = t.max(), let gMin = g.min(), let gMax = g.max() else { return nil }
            var regen = werte(s.precipitation_probability, idx).max() ?? 0
            let menge = werte(s.precipitation, idx).reduce(0, +)
            if s.precipitation_probability == nil { regen = menge > 1 ? 70 : (menge > 0.2 ? 40 : 10) }
            let codes = werte(s.weather_code, idx).map { Int($0) }
            return Wetter(tag: tag, tempMin: tMin, tempMax: tMax, gefuehltMin: gMin, gefuehltMax: gMax, regen: regen,
                          wind: werte(s.wind_speed_10m, idx).max() ?? 0, uv: werte(s.uv_index, idx).max() ?? 0,
                          code: typisch(codes))
        }
    }

    /// Niederschlag zählt ab drei Stunden, sonst gewinnt der häufigste Zustand.
    private static func typisch(_ codes: [Int]) -> Int {
        let nass = codes.filter { $0 >= 51 }
        let quelle = nass.count >= 3 ? nass : codes.filter { $0 < 51 }
        var zahl: [Int: Int] = [:]
        for c in quelle { zahl[c, default: 0] += 1 }
        return zahl.max { ($0.value, $0.key) < ($1.value, $1.key) }?.key ?? codes.first ?? 3
    }
}
