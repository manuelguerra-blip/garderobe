import CoreLocation

/// Fragt den Standort einmalig ab, nur solange die App offen ist.
@MainActor
final class Standort: NSObject, CLLocationManagerDelegate {
    private let manager = CLLocationManager()
    private var warten: CheckedContinuation<CLLocation?, Never>?

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyKilometer
    }

    func abfragen() async -> Ort? {
        guard warten == nil else { return nil }
        let status = manager.authorizationStatus
        if status == .denied || status == .restricted { return nil }
        let ort: CLLocation? = await withCheckedContinuation { c in
            warten = c
            if status == .notDetermined {
                manager.requestWhenInUseAuthorization()
            } else {
                manager.requestLocation()
            }
        }
        guard let ort else { return nil }
        let name = try? await CLGeocoder().reverseGeocodeLocation(ort).first?.locality
        return Ort(name: name ?? "Mein Standort", breite: ort.coordinate.latitude, laenge: ort.coordinate.longitude)
    }

    private func fertig(_ ort: CLLocation?) {
        warten?.resume(returning: ort)
        warten = nil
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor in
            guard self.warten != nil else { return }
            switch status {
            case .authorizedAlways, .authorizedWhenInUse: self.manager.requestLocation()
            case .denied, .restricted: self.fertig(nil)
            default: break
            }
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        let ort = locations.last
        Task { @MainActor in self.fertig(ort) }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        Task { @MainActor in self.fertig(nil) }
    }
}
