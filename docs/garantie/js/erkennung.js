// Liest aus dem Text eines Belegs: Händler, Kaufdatum, Produkte, Preise und Garantiedauer.

const zwei = n => String(n).padStart(2, '0');
export const Tag = {
  key: d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`,
  heute: () => Tag.key(new Date()),
  datum: k => { const [j, m, t] = k.split('-').map(Number); return new Date(j, m - 1, t, 12); },
  // 31. Januar plus 1 Monat ist der 28. oder 29. Februar, nicht der 3. März
  plusMonate(k, n) {
    const [j, m, t] = k.split('-').map(Number), ziel = new Date(j, m - 1 + n, 1, 12);
    ziel.setDate(Math.min(t, new Date(ziel.getFullYear(), ziel.getMonth() + 1, 0).getDate()));
    return Tag.key(ziel);
  },
  tage: (a, b) => Math.round((Date.UTC(...teile(b)) - Date.UTC(...teile(a))) / 864e5),
  text: k => `${k.slice(8)}.${k.slice(5, 7)}.${k.slice(0, 4)}`
};
const teile = k => { const [j, m, t] = k.split('-').map(Number); return [j, m - 1, t]; };

const HAENDLER = ['Digitec', 'Galaxus', 'Interdiscount', 'MediaMarkt', 'Media Markt', 'Fust', 'Microspot', 'Brack', 'Melectronics', 'Migros', 'Coop',
  'IKEA', 'Jumbo', 'Hornbach', 'Bauhaus', 'OBI', 'Do it + Garden', 'Micasa', 'Pfister', 'Conforama', 'Livique', 'Lumimart', 'Landi', 'Manor', 'Globus',
  'Apple', 'Amazon', 'Zalando', 'Decathlon', 'SportX', 'Ochsner Sport', 'Transa', 'Bächli', 'Veloplus', 'Canyon', 'Garmin', 'Nespresso', 'Dyson',
  'Swisscom', 'Sunrise', 'Salt', 'mobilezone', 'Steg Electronics', 'Conrad', 'Samsung', 'Sony', 'Bosch', 'Siemens', 'Miele', 'V-Zug', 'Electrolux',
  'Aldi', 'Lidl', 'Denner', 'Otto\'s', 'XXXLutz', 'Apfelkiste', 'FixPart', 'Qualipet', 'Fielmann', 'Visilab', 'McOptic', 'Christ', 'Swatch'];
const MONATE = { jan: 1, feb: 2, mär: 3, mar: 3, mrz: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 };
const ZAHLWORT = { ein: 1, eine: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, zehn: 10, zwölf: 12 };

const GARANTIE = '(?:garantie|gew[äa]hrleistung|warranty|guarantee)';
const DAUER = '(\\d{1,3}|ein|eine|zwei|drei|vier|fünf|sechs|sieben|acht|zehn|zwölf)[\\s-]*(jahre?n?|j\\.|years?|ans?\\b|monate?n?|mt\\.?|mte\\.?|months?|mois)';
const PREIS = /(?:CHF|EUR|Fr\.?|€)?\s*(?<![\d.])(-?\d{1,3}(?:['’`´]\d{3})+|-?\d{1,3}(?:,\d{3})+(?=\.)|-?(?<!\d,)\d+)[.,](\d{2}|[-–—]{1,2})(?=\s|$|[A-Z*])(?!\s?(?:kg|g|mm|cm|m|km|w|wh|kwh|v|a|mah|gb|tb|l|ml|dl|zoll|%)(?![a-zäöü]))/gi;
const KEIN_PRODUKT = /^\W*(vrg|v\.r\.g|inkl|exkl|bar\b|ref\b|aid\b|trx|netto|brutto)|\b(\w*total|\w*summe|gesamt\w*|\w*betrag|zwischen\w*|saldo|mwst|mehrwert\w*|m\.?w\.?st|ust\b|tva\b|vat\b|steuer(betrag|satz)?\b|versand\w*|porto|liefer\w*|fracht|rabatt|gutschein|gutschrift|bezahlt|zahlung\w*|zahlbar|\w*karte\s*(\d|x|\*|$)|twint|visa|mastercard|maestro|postcard|postfinance|rückgeld|retour|rundung\w*|gegeben|entsorgung\w*|recycling\w*|\w*gebühr\w*|iban|konto|punkte|cumulus|superc\w*|anzahlung|skonto|einzelpreis|kasse\b|\w*zuschlag|\w*gewicht)/i;

function datum(j, m, t) {
  j = +j; m = +m; t = +t;
  if (j < 100) j += 2000;
  const d = new Date(j, m - 1, t);
  return j >= 2000 && j < 2100 && d.getMonth() === m - 1 && d.getDate() === t ? Tag.key(new Date(j, m - 1, t, 12)) : null;
}

/** Alle Datumsangaben einer Zeile mit Position */
export function datumsangaben(z) {
  const l = [], dazu = (m, k) => k && l.push({ k, von: m.index, bis: m.index + m[0].length });
  for (const m of z.matchAll(/(?<!\d)(\d{1,2})\s?[.\/-]\s?(\d{1,2})\s?[.\/-]\s?(20\d{2}|\d{2})(?!\d)/g)) dazu(m, datum(m[3], m[2], m[1]));
  for (const m of z.matchAll(/(?<!\d)(20\d{2})-(\d{2})-(\d{2})(?!\d)/g)) dazu(m, datum(m[1], m[2], m[3]));
  for (const m of z.matchAll(/(?<!\d)(\d{1,2})\.?\s+([a-zäéû]{3,9})\.?\s+(20\d{2})/gi)) dazu(m, datum(m[3], MONATE[m[2].toLowerCase().slice(0, 3)] || 0, m[1]));
  return l;
}

function monate(z) {
  const rechne = (n, e) => (ZAHLWORT[n.toLowerCase()] || +n) * (/^(j|y|a)/i.test(e) ? 12 : 1);
  const a = z.match(new RegExp(`${DAUER}[^\\d\\n]{0,30}?${GARANTIE}`, 'i')) || z.match(new RegExp(`${GARANTIE}[^\\d\\n]{0,40}?${DAUER}`, 'i'));
  if (!a) return null;
  const n = rechne(a[1], a[2]);
  return n >= 1 && n <= 600 ? n : null;
}
function garantieBis(z) {
  const m = z.match(new RegExp(`${GARANTIE}.{0,25}?\\b(?:bis|ende|endet|ablauf|until|gültig)\\b`, 'i'));
  const alle = datumsangaben(z);
  if (!m) return new RegExp(GARANTIE, 'i').test(z) && alle.length === 2 && alle[1].k > alle[0].k ? alle[1].k : null;
  return alle.find(d => d.von >= m.index + m[0].length - 1)?.k || null;
}

function haendler(zeilen) {
  const ganz = zeilen.join('\n');
  let best = null;
  for (const h of HAENDLER) {
    const m = ganz.match(new RegExp(`(?<![\\wäöü])${h.replace(/[+.]/g, '\\$&').replace(/ /g, '\\s*')}(?![a-zäöü])`, 'i'));
    if (!m) continue;
    const nr = ganz.slice(0, m.index).split('\n').length - 1;
    // Marken stehen oft beim Produkt. Als Händler zählen sie nur im Briefkopf oder mit Firmenform oder Webadresse.
    const z = zeilen[nr], firma = /\b(AG|GmbH|SA|Sàrl|Genossenschaft|Inc|Ltd)\b|www\.|\.ch\b|\.com\b/i.test(z);
    if (preise(z).length && !firma) continue;
    if (nr > 6 && !firma) continue;
    if (!best || nr < best.nr) best = { nr, name: h.replace('Media Markt', 'MediaMarkt') };
  }
  if (best) return best.name;
  for (const z of zeilen.slice(0, 25)) {
    const m = z.match(/([A-ZÄÖÜ][\wäöüéè&+.' -]{1,40}?\s(?:AG|GmbH|SA|Sàrl|KG|OHG|S\.A\.|Inc\.?|Ltd\.?))(?=\s|,|$)/);
    if (m && !/^(es|die|der|das|alle|für)\s/i.test(m[1])) return m[1].replace(/\s+/g, ' ').trim();
  }
  const w = ganz.match(/(?:www\.|https?:\/\/(?:www\.)?|@)([a-z0-9-]{3,30})\.(?:ch|com|de|shop|swiss|li|at)\b/i);
  if (w && !/gmail|bluewin|hotmail|outlook|gmx|icloud|swissonline/i.test(w[1])) return w[1][0].toUpperCase() + w[1].slice(1);
  return zeilen.slice(0, 4).find(z => /[a-zäöü]{3}/i.test(z) && !/\d{3}|rechnung|quittung|beleg/i.test(z))?.trim().slice(0, 50) || '';
}

function kaufdatum(zeilen, heute) {
  let best = null;
  zeilen.forEach((z, i) => {
    for (const d of datumsangaben(z)) {
      if (d.k > heute) continue;
      const vor = z.slice(Math.max(0, d.von - 34), d.von), oben = zeilen[i - 1] || '';
      let p = 10 - Math.min(9, i / 6);
      if (/kaufdatum|rechnungsdatum|verkaufsdatum|belegdatum|quittungsdatum|date of purchase|invoice date/i.test(vor)) p += 30;
      else if (/bestelldatum|bestellt am|auftragsdatum|lieferdatum|geliefert/i.test(vor)) p += 18;
      else if (/datum|date|vom|\bam\b/i.test(vor)) p += 14;
      else if (/rechnungsdatum|kaufdatum|datum/i.test(oben)) p += 10;
      if (/\d{1,2}:\d{2}/.test(z)) p += 9;
      if (new RegExp(`zahlbar|fällig|valuta|geburt|gültig|ablauf|exp|${GARANTIE}|\\bbis\\b`, 'i').test(vor)) p -= 40;
      if (!best || p > best.p) best = { p, k: d.k };
    }
  });
  return best && best.p > -10 ? best.k : null;
}

const preise = z => [...z.matchAll(PREIS)].map(m => ({ wert: +(m[1].replace(/['’`´ ,]/g, '') + '.' + (/\d/.test(m[2]) ? m[2] : '00')), von: m.index }));

const putzen = z => z
  .replace(/\s\d{7,}(?=\s|$)/g, ' ')                                                // Artikelnummer mitten im Text
  .replace(/[|_*•]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.:;-]+|[\s,:;]+$/g, '').trim()
  .replace(/^[a-zäöü](?=[a-zäöü])/, x => x.toUpperCase());                       // «iPhone» bleibt klein
// Bei Tabellen mit Spalten: die Spalte mit dem meisten Text, ohne Artikelnummern, Mengen, Daten und Preise
function ausSpalten(z) {
  const l = z.split(/\s{2,}/).map(x => x.trim()).filter(x => x && !/^[\W\d]*$/.test(x) && !/^[A-Z]{1,5}-?[\d/-]{3,}$/.test(x)
    && !/^\d+\s*(x|×|stk\.?|stück|pcs|pack)$/i.test(x) && !/^(CHF|EUR|Fr\.?)?\s*[\d'’.,]+\s*(CHF|EUR|%)?$/i.test(x) && !/^(CHF|EUR|Fr\.?)$/i.test(x) && !datumsangaben(x).length);
  const n = x => (x.match(/[a-zäöüéè]/gi) || []).length;
  return l.sort((a, b) => n(b) - n(a))[0] || '';
}
function name(z) {
  const spalten = z.trim().split(/\s{2,}/).length > 1;
  // Eine 1 am Ende ist die Menge. «AirPods Pro 3» behält seine Zahl
  return putzen((spalten ? ausSpalten(z).replace(/\s1$/, '') : z.replace(/\s+\d{1,3}\s*(?:x|×|stk\.?|stück|pcs)\s*$/i, ''))
    .replace(/^\s*(?:pos\.?\s*)?\d{1,3}[.)]?\s+(?=\S)/i, '')                       // Positionsnummer
    .replace(/^\s*(?:\d{1,3}\s*)?(?:x|×|stk\.?|stück|pcs)\s+/i, '')                // Menge vorne
    .replace(/^\s*(?:art(?:ikel)?\.?-?\s*(?:nr\.?)?:?\s*)?(?=[\d.-]*\d{4})[\d.-]{5,}\s+/i, ''));  // Artikelnummer
}
const istName = n => (n.match(/[a-zäöüéè]/gi) || []).length >= 4 && !KEIN_PRODUKT.test(n);

const kuerzen = n => n.length <= 100 ? n : n.slice(0, 100).replace(/\s+\S*$/, '').replace(/[\s,–-]+(\d+)?$/, '');

function produkte(zeilen) {
  const l = [];
  let zuEnde = false;
  zeilen.forEach((z, i) => {
    if (l.length && /^\s*(total|gesamt\w*|rechnungstotal|zu bezahlen|summe\w*|zwischensumme|steuersatz)(?![a-zäöü])/i.test(z)) zuEnde = true;
    const p = preise(z);
    if (zuEnde || !p.length || KEIN_PRODUKT.test(z.slice(0, p[0].von)) || /\b(total|mwst)\b/i.test(z)) return;
    const wert = p.at(-1).wert;
    if (wert <= 0) return;
    let n = name(z), von = i;
    // Einspaltige Zeile vom Kassenzettel: alles vor dem Preis
    if (z.trim().split(/\s{2,}/).length < 2) n = name(z.slice(0, p[0].von).replace(/\b(CHF|EUR|Fr\.?)\s*$/i, ''));
    // Manchmal steht der Name eine Zeile über Menge und Preis
    if (!istName(n) && i && !preise(zeilen[i - 1]).length) { n = putzen(zeilen[i - 1].trim().split(/\s{2,}/)[0]); von = i - 1; }
    if (!istName(n) || datumsangaben(n).length) return;
    // Beginnt der Name klein, gehört die Zeile darüber dazu
    if (von === i && i && /^[a-zäöü]{3}/.test(z.trim()) && !preise(zeilen[i - 1]).length) { n = putzen(`${zeilen[i - 1].trim()} ${z.trim().split(/\s{2,}/)[0]}`); von = i - 1; }
    n = n.replace(/\s*[×x]\s*\d*$/, '');
    const naechste = zeilen[i + 1] || '', frei = !preise(naechste).length && !KEIN_PRODUKT.test(naechste);
    // Umgebrochene Namen: offene Klammer oder Bindestrich am Zeilenende
    if (frei && (n.split('(').length > n.split(')').length && naechste.includes(')') || /[-–]$/.test(n))) n = putzen(`${n} ${naechste.trim().split(/\s{2,}/)[0]}`.replace(/- (?=\S)/, m => /\d- $/.test(n + ' ') ? '-' : m));
    // Nur ein Modellcode wie «L C1E - HL-LU»: Die Bezeichnung folgt darunter
    else if (frei && !/[a-zäöü]{4}/i.test(n) && /^[a-zäöü]{4}/i.test(naechste.trim())) n = `${putzen(naechste.trim().split(/\s{2,}/)[0])} ${n}`;
    l.push({ name: kuerzen(n), preis: wert, von, bis: i });
  });
  return l;
}

// Rechnungs- oder Auftragsnummer: immer mit Ziffern, sonst ist es nur die nächste Beschriftung.
// Digitec Galaxus schreibt «Rechnung Auftrag 123», MediaMarkt setzt die Nummer unter die Beschriftung.
export const nummer = text => (text.match(/rechnung[ \t]+auftrag[ \t]+(\d{5,})/i)
  || text.match(/(?:rechnungs?|beleg|quittungs?|auftrags?|bestell(?:ung)?)[ \t-]*(?:nr\.?|nummer|no\.?)[ \t:.#]*((?=[A-Z\/-]*\d)[A-Z0-9][A-Z0-9\/-]{3,20})/i)
  || text.match(/rechnungsnummer[^\n]*\n[^\n]*?\b([A-Z]{0,3}\d{6,})\b/i)
  || text.match(/bestellung[ \t]*#[ \t]*(\d{4,})/i))?.[1] || '';

/**
 * @param {string} text Text des Belegs
 * @returns {{haendler, kauf, nr, produkte: [{name, preis, monate, bis, grundlage, serie}]}}
 */
export function auslesen(text, heute = Tag.heute()) {
  // Hinweise von Outlook für blockierte Bilder in ausgedruckten E-Mails
  text = text.replace(/Das automatische Herunterladen dieses Bilds aus|dem Internet wurde aus Datenschutzgründen v ?on|Microsoft Office v ?erhindert\./g, '');
  const zeilen = text.split(/\r?\n/).map(z => z.replace(/\t/g, '  ').trimEnd()).filter(z => z.trim());
  const kauf = kaufdatum(zeilen, heute), l = produkte(zeilen);
  const angabe = z => ({ monate: monate(z), bis: garantieBis(z), serie: z.match(/(?:s\/n|serien?-?\s?(?:nr\.?|nummer)|serial(?:\s?(?:no\.?|number))?|imei)[\s:.#]*([A-Z0-9][A-Z0-9\/-]{5,24})/i)?.[1] || '' });
  // Angaben direkt beim Produkt gelten nur für dieses, alle anderen für den ganzen Beleg
  const eigene = new Set();
  for (const [n, p] of l.entries()) {
    const ende = Math.min(l[n + 1]?.von ?? Infinity, p.bis + 5);
    for (let i = p.von; i < Math.min(ende, zeilen.length); i++) {
      if (i > p.bis && /^\s*(total|zwischen|subtotal|summe|mwst|versand)/i.test(zeilen[i])) break;
      const a = angabe(zeilen[i]);
      if (a.monate || a.bis || a.serie) eigene.add(i);
      p.monate ||= a.monate; p.bisDatum ||= a.bis; p.serie ||= a.serie;
    }
  }
  const allg = { monate: null, bis: null, serie: '' };
  zeilen.forEach((z, i) => {
    if (eigene.has(i)) return;
    const a = angabe(z);
    allg.monate ||= a.monate; allg.bis ||= a.bis; allg.serie ||= a.serie;
  });
  const fertig = p => {
    const bis = p.bisDatum || (p.monate ? null : allg.bis), m = p.monate || allg.monate;
    return { name: p.name, preis: p.preis, serie: p.serie || (l.length < 2 ? allg.serie : ''), monate: m || 24, bis, grundlage: bis || m ? 'beleg' : 'gesetz' };
  };
  const nr = nummer(text);
  return { haendler: haendler(zeilen), kauf, nr, produkte: (l.length ? l : [{ name: '', preis: null }]).map(fertig) };
}

// ---------- Fristen ----------
export const ende = g => g.bis || Tag.plusMonate(g.kauf, g.monate);
export const rest = (g, heute = Tag.heute()) => Tag.tage(heute, ende(g));
export const mailTag = g => Tag.plusMonate(ende(g), -1);
