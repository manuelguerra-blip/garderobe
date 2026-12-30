import test from 'node:test';
import assert from 'node:assert/strict';
import { auslesen, Tag, ende, rest, mailTag } from '../docs/garantie/js/erkennung.js';
const H = '2026-12-30', les = t => auslesen(t, H);

test('Online-Rechnung mit mehreren Produkten und eigener Garantie', () => {
  const r = les(`Digitec Galaxus AG
Pfingstweidstrasse 60b, 8005 Zürich
Rechnung                         Rechnungsnummer: 48201933
Rechnungsdatum: 14.03.2025        Zahlbar bis 13.04.2025
Pos  Artikel                                Menge   Preis CHF
1    Sony WH-1000XM5 Kopfhörer Schwarz        1      299.00
     Garantie: 24 Monate Bring-in
2    Bosch Serie 6 Waschmaschine WGG244       1      1'149.00
     Seriennummer: FD9911-00482
     5 Jahre Garantie
3    HDMI Kabel 2 m                           1      14.90
Versandkosten                                        0.00
Zwischensumme                                        1'462.90
MwSt 8.1%                                            109.62
Total CHF                                            1'462.90`);
  assert.equal(r.haendler, 'Digitec'); assert.equal(r.kauf, '2025-03-14'); assert.equal(r.nr, '48201933');
  assert.deepEqual(r.produkte.map(p => [p.name, p.preis, p.monate, p.grundlage]), [
    ['Sony WH-1000XM5 Kopfhörer Schwarz', 299, 24, 'beleg'], ['Bosch Serie 6 Waschmaschine WGG244', 1149, 60, 'beleg'], ['HDMI Kabel 2 m', 14.9, 24, 'gesetz']]);
  assert.equal(r.produkte[1].serie, 'FD9911-00482');
});
test('Kassenzettel', () => {
  const r = les(`INTERDISCOUNT
Bahnhofstrasse 12
8640 Rapperswil
Philips Airfryer XXL
1 x 249.90            249.90
VRG inkl.               2.30
TOTAL CHF             249.90
TWINT                 249.90
MWST-Nr. CHE-116.311.185
02.11.25 14:37  Kasse 3
Vielen Dank für Ihren Einkauf
Garantie 3 Jahre ab Kaufdatum`);
  assert.equal(r.haendler, 'Interdiscount'); assert.equal(r.kauf, '2025-11-02');
  assert.deepEqual(r.produkte.map(p => [p.name, p.preis, p.monate]), [['Philips Airfryer XXL', 249.9, 36]]);
});
test('Unbekannter Händler, Datum in Worten, Garantie bis', () => {
  const r = les(`Velo Müller GmbH
Seestrasse 4, 8610 Uster
Rechnung Nr. R-2024-118
Uster, 5. Juni 2024
Rennvelo Modell Alpin 54 cm        CHF 2'890.00
Rahmennummer WTU123K4567
Garantie gültig bis 05.06.2030
Gesamtbetrag CHF 2'890.00
Zahlbar bis 5. Juli 2024`);
  assert.equal(r.haendler, 'Velo Müller GmbH'); assert.equal(r.kauf, '2024-06-05');
  assert.equal(r.produkte.length, 1); assert.equal(r.produkte[0].name, 'Rennvelo Modell Alpin 54 cm'); assert.equal(r.produkte[0].bis, '2030-06-05');
});
test('Allgemeine Garantie, Marke im Produkt ist nicht der Händler', () => {
  const r = les(`Elektro Hauser AG\nDatum: 20.01.2026\nMiele Staubsauger Complete C3   389.00\nNespresso Vertuo Pop   99.00\nTotal 488.00\nAuf alle Geräte gewähren wir zwei Jahre Garantie.`);
  assert.equal(r.haendler, 'Elektro Hauser AG'); assert.equal(r.produkte.length, 2); assert(r.produkte.every(p => p.monate === 24 && p.grundlage === 'beleg'));
});
test('Leerer Beleg liefert ein leeres Formular', () => {
  const r = les('unlesbar'); assert.equal(r.kauf, null); assert.equal(r.produkte.length, 1); assert.equal(r.produkte[0].grundlage, 'gesetz');
});
test('Fristen', () => {
  assert.equal(Tag.plusMonate('2025-01-31', 1), '2025-02-28'); assert.equal(Tag.plusMonate('2024-02-29', 24), '2026-02-28');
  const g = { kauf: '2025-03-31', monate: 24 };
  assert.equal(ende(g), '2027-03-31'); assert.equal(mailTag(g), '2027-02-28'); assert.equal(rest(g, H), 91);
  assert.equal(Tag.tage('2026-03-28', '2026-03-30'), 2);
});

test('Spalten mit Artikelnummer, umgebrochener Name, Garantie als Zeitraum', () => {
  const r = les(`Digitec Galaxus AG   www.digitec.ch
Bestell- / Rechnungsdatum   09.09.2025   Max Muster
Beschreibung   Artikelnummer   Versand   Menge   MwSt. Preis exkl. Preis inkl. Betrag exkl.   Betrag inkl.
Garmin Venu 3 (45 mm, Polymer, ohne   37810504   10.09.2025   1   8.10%   301.57   326.00   301.57   326.00
SIM)
24 Monate Garantie (10.09.2025 - 10.09.2027)
USB C Kabel (0.50 m, 100 W)   54691621   12.09.2025   1   8.10%   12.67   13.70   12.67   13.70
Mindermengenzuschlag   12.09.2025   1   8.10%   4.53   4.90   4.53   4.90
Gesamtbetrag   318.77   344.60
09.09.2025 Zahlung geleistet   -344.60`);
  assert.equal(r.kauf, '2025-09-09');
  assert.deepEqual(r.produkte.map(p => [p.name, p.preis, p.bis]), [['Garmin Venu 3 (45 mm, Polymer, ohne SIM)', 326, '2027-09-10'], ['USB C Kabel (0.50 m, 100 W)', 13.7, null]]);
});
test('Name über der Preiszeile, Nummern und Gewichte sind keine Produkte', () => {
  const r = les(`FixPart B.V.\nKvK: 731.974.16\nRechnungsdatum:   19. Januar 2026\nPos.   Artikelnummer Beschreibung   Anz.   Gesamt\nAPPLE AIRPODS PRO 3\n1   2283904   1   8.10%   169.00 CHF   169.00 CHF\nSeriennummer: SH920ABCDE1\nEinzelgewicht   0.09 Kg`);
  assert.deepEqual(r.produkte.map(p => [p.name, p.preis, p.serie]), [['APPLE AIRPODS PRO 3', 169, 'SH920ABCDE1']]);
});

test('E-Mail als PDF: Komma als Tausendertrennung, Name über zwei Zeilen', () => {
  const r = les(`Bettenhaus Muster GmbH\nGesendet:   Samstag, 5. September 2026 13:03\nMicrosoft Office v erhindert.\nClassic Boxspringbett Ash Grey\ngetrennt mit Matratzen × 1   CHF 5,528.00\nFix-Molton DreamStyle × 1   CHF 145.00\nZwischensumme   CHF 5,673.00`);
  assert.equal(r.kauf, '2026-09-05');
  assert.deepEqual(r.produkte.map(p => [p.name, p.preis]), [['Classic Boxspringbett Ash Grey getrennt mit Matratzen', 5528], ['Fix-Molton DreamStyle', 145]]);
});

test('Belegnummer: nur echte Nummern', async () => {
  const { nummer } = await import('../docs/garantie/js/erkennung.js');
  assert.equal(nummer('Kaufbeleg / Rechnung Auftrag 213367000\nAuftragsnummer Galaxus\nRechnungsnummer\nMwSt-Nr. CHE-109'), '213367000');
  assert.equal(nummer('Rechnungsnummer   Onlinebestellnummer\nCH   B001260000200000   341700000'), 'B001260000200000');
  assert.equal(nummer('Bestellung Nr.: 1118900000'), '1118900000');
  assert.equal(nummer('BESTELLUNG #44000'), '44000');
  assert.equal(nummer('Auftragsnummer Galaxus'), '');
});
