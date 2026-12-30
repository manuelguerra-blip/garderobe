# Garderobe

**Web-App:** https://manuelguerra-blip.github.io/garderobe/ (Ordner `docs`, Lizenz AGPL-3.0, Tests: `node --test tests-web/logik.test.mjs`)

**Garantie-App:** https://manuelguerra-blip.github.io/garderobe/garantie/ (Ordner `docs/garantie`, Tests: `node --test tests-web/garantie.test.mjs`)

Der Rest dieser Seite beschreibt die native iPhone-App.

Eine iPhone-App, die deinen Kleiderschrank kennt und dir jeden Morgen drei Outfits passend zum Wetter vorschlägt.

- **Fotos freistellen:** Hintergrund weg, Licht korrigiert, weicher Schatten. Alles auf dem iPhone, gratis.
- **Drei Outfits pro Tag:** schlicht, modisch und mutig, für Arbeit oder Freizeit.
- **Lernt mit:** Daumen hoch oder runter beeinflusst die nächsten Vorschläge, Getragenes pausiert.
- **Koffer packen:** Packliste und Tagesoutfits für Reisen.

Fotos und Kleiderdaten bleiben auf dem iPhone. Übertragen wird nur der auf rund 1 km gerundete Ort an
[Open-Meteo](https://open-meteo.com/), das die Wetterdaten liefert (CC BY 4.0).

## Installieren

Jede Änderung am Code baut unter «Actions» automatisch eine neue Version. Die fertige `Garderobe.ipa` liegt unter «Releases».
Sie ist nicht unterschrieben und braucht ein Werkzeug wie SideStore oder Sideloadly.

Quelle für SideStore: `https://github.com/manuelguerra-blip/garderobe/releases/latest/download/apps.json`

## Aufbau

- `App/Logic`: Outfit- und Farblogik, getestet mit `swift test`
- `App/Services`: Fotos, Wetter, Mitteilungen, Speicher
- `App/Views`: Oberfläche in SwiftUI
- `project.yml`: Projektbeschreibung für XcodeGen
