import { UEBUNGEN, MUSKELN } from './uebungen.js';

const zwei = n => String(n).padStart(2, '0');
export const Tag = {
  key: d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`,
  heute: () => Tag.key(new Date()),
  datum: k => { const [j, m, t] = k.split('-').map(Number); return new Date(j, m - 1, t, 12); },
  plus(k, n) { const d = Tag.datum(k); d.setDate(d.getDate() + n); return Tag.key(d); },
  abstand: (a, b) => Math.round((Tag.datum(b) - Tag.datum(a)) / 864e5),
  montag: k => Tag.plus(k, -((Tag.datum(k).getDay() + 6) % 7)),
  kurz: k => Tag.datum(k).toLocaleDateString('de-CH', { day: 'numeric', month: 'short' }),
  lang: k => Tag.datum(k).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' })
};

export const uebung = (id, eigene = []) => UEBUNGEN[id] || eigene.find(u => u.id === id) || { id, name: 'Gelöschte Übung', art: 'g', haupt: 'bauch', neben: [] };
export const fertig = e => e.saetze.filter(s => s.ok);

// ---------- Leistung ----------
// Geschätztes Maximum für eine Wiederholung (Formel von Epley). Über 12 Wiederholungen wird sie ungenau.
export const maximum = s => s.wdh > 0 && s.kg > 0 ? (s.wdh === 1 ? s.kg : s.kg * (1 + Math.min(12, s.wdh) / 30)) : 0;
export const wert = (u, s) => u.art === 'z' ? s.sek || 0 : u.art === 'k' ? (s.wdh || 0) + (s.kg || 0) * 0.5 : maximum(s);
export const EINHEIT = { g: 'kg', k: 'Wdh.', z: 's' };
export const besterSatz = (u, saetze) => saetze.reduce((b, s) => wert(u, s) > wert(u, b || {}) ? s : b, null);
export const satzText = (u, s) => u.art === 'z' ? `${s.sek} s` : u.art === 'k' ? `${s.wdh}${s.kg ? ` (+${zahl(s.kg)} kg)` : ''}` : `${zahl(s.kg)} kg × ${s.wdh}`;
export const zahl = (n, k = 1) => (Math.round(n * 10 ** k) / 10 ** k).toLocaleString('de-CH', { maximumFractionDigits: k });
export const volumen = t => t.uebungen.reduce((a, e) => a + fertig(e).reduce((b, s) => b + (s.kg || 0) * (s.wdh || 0), 0), 0);

// Alle früheren Einheiten einer Übung, älteste zuerst
export const verlauf = (trainings, id) => trainings.flatMap(t => {
  const saetze = t.uebungen.filter(e => e.u === id).flatMap(fertig);
  return saetze.length ? [{ t, datum: t.datum, saetze }] : [];
}).sort((a, b) => a.t.start - b.t.start);

// Bestwerte pro Training: nur, wenn es die Übung vorher schon gab
export function rekorde(trainings, eigene) {
  const best = {}, aus = {};
  for (const t of [...trainings].sort((a, b) => a.start - b.start)) {
    aus[t.id] = [];
    const jetzt = {};
    for (const e of t.uebungen) {
      const u = uebung(e.u, eigene), b = besterSatz(u, fertig(e));
      if (b) jetzt[e.u] = Math.max(jetzt[e.u] || 0, wert(u, b));
    }
    for (const [id, w] of Object.entries(jetzt)) {
      if (best[id] && w > best[id] * 1.001) aus[t.id].push(id);
      best[id] = Math.max(best[id] || 0, w);
    }
  }
  return aus;
}

// ---------- Muskeln des Katers ----------
// Garmin-Sportarten: Reiz pro 30 Minuten, gerechnet in Sätzen
const SPORT = {
  rad: { beine: 3, po: 1.5, waden: 1 }, lauf: { beine: 2.5, waden: 3, po: 2, bauch: 0.5 }, tennis: { beine: 2, waden: 1.5, schultern: 1, bauch: 1, trizeps: 0.5 },
  schwimmen: { ruecken: 3, schultern: 3, brust: 1.5, trizeps: 1.5, bauch: 1 }, wandern: { beine: 2, po: 2, waden: 1.5 },
  kraft: Object.fromEntries(Object.keys(MUSKELN).map(m => [m, 1.2])), andere: { beine: 1, bauch: 0.5 }
};
export function sportart(typ = '') {
  if (/cycl|bik|ride/.test(typ)) return 'rad';
  if (/run|treadmill/.test(typ)) return 'lauf';
  if (/tennis|squash|badminton|padel/.test(typ)) return 'tennis';
  if (/swim/.test(typ)) return 'schwimmen';
  if (/hik|mountaineer|ski|snowshoe/.test(typ)) return 'wandern';
  if (/strength/.test(typ)) return 'kraft';
  if (/breath|yoga|meditation|walk/.test(typ)) return null;
  return 'andere';
}
const garminTag = a => a.start.slice(0, 10);

// Ein Training auf der Uhr und in der App ist dasselbe: Die App weiss mehr, darum zählt nur sie.
export const garminZaehlt = (a, trainings) => {
  const s = sportart(a.typ);
  return s && a.dauer_min >= 8 && !(s === 'kraft' && trainings.some(t => t.datum === garminTag(a)));
};

function reize(trainings, garmin, eigene) {
  const l = [];
  for (const t of trainings) for (const e of t.uebungen) {
    const u = uebung(e.u, eigene), n = fertig(e).filter(s => !s.warm).length;
    if (!n) continue;
    l.push([t.datum, u.haupt, n]);
    for (const m of u.neben) l.push([t.datum, m, n * 0.4]);
  }
  for (const a of garmin) if (garminZaehlt(a, trainings)) {
    for (const [m, n] of Object.entries(SPORT[sportart(a.typ)])) l.push([garminTag(a), m, n * Math.min(a.dauer_min, 120) / 30]);
  }
  return l;
}

/**
 * Form jedes Muskels von 0 bis 100. Rund 10 Sätze pro Woche halten ihn bei etwa 90.
 * Ohne Training sinkt die Form langsam: Eine Woche Pause kostet wenig, nach drei Wochen ist etwa die Hälfte weg.
 */
export function form(trainings, garmin, eigene, tag = Tag.heute()) {
  const summe = Object.fromEntries(Object.keys(MUSKELN).map(m => [m, 0]));
  for (const [d, m, n] of reize(trainings, garmin, eigene)) {
    const alter = Tag.abstand(d, tag);
    if (alter >= 0 && alter < 200) summe[m] += n * Math.exp(-alter / 21);
  }
  return Object.fromEntries(Object.entries(summe).map(([m, s]) => [m, 100 * (1 - Math.exp(-s / 13))]));
}
export const schnitt = f => Object.values(f).reduce((a, b) => a + b, 0) / Object.keys(f).length;
export const RAENGE = [[0, 'Sofatiger'], [12, 'Stubentiger'], [28, 'Streuner'], [45, 'Jagdkater'], [62, 'Kraftkater'], [80, 'Löwenherz']];
export const rang = f => { const s = schnitt(f), i = RAENGE.findLastIndex(r => s >= r[0]); return { name: RAENGE[i][1], naechster: RAENGE[i + 1]?.[1], fehlt: RAENGE[i + 1] ? Math.ceil(RAENGE[i + 1][0] - s) : 0 }; };

export const aktiveTage = (trainings, garmin) => [...new Set([...trainings.map(t => t.datum), ...garmin.filter(a => garminZaehlt(a, trainings)).map(garminTag)])].sort();
export function laune(trainings, garmin, tag = Tag.heute()) {
  const letzter = aktiveTage(trainings, garmin).filter(d => d <= tag).pop(), n = letzter ? Tag.abstand(letzter, tag) : 99;
  return n <= 4 ? 'fit' : n <= 9 ? 'muede' : 'schlaeft';
}

// ---------- Wochenpunkte ----------
// Zählt Einsatz, nicht Kraft: So ist ein Vergleich mit anderen fair. Die Obergrenzen belohnen kein Übertraining.
export function punkte(trainings, garmin, eigene, montag = Tag.montag(Tag.heute())) {
  const ende = Tag.plus(montag, 6), drin = d => d >= montag && d <= ende, t = trainings.filter(x => drin(x.datum));
  const saetze = t.reduce((a, x) => a + x.uebungen.reduce((b, e) => b + fertig(e).filter(s => !s.warm).length, 0), 0);
  const ausdauer = garmin.filter(a => drin(garminTag(a)) && garminZaehlt(a, trainings)).reduce((a, x) => a + x.dauer_min, 0);
  const alle = rekorde(trainings, eigene), pr = t.reduce((a, x) => a + alle[x.id].length, 0), tage = aktiveTage(t, garmin.filter(a => drin(garminTag(a)))).length;
  const teile = [
    ['Trainingstage', tage, Math.min(4, tage) * 15, 60], ['Sätze', saetze, Math.min(40, saetze), 40],
    ['Minuten Ausdauer', Math.round(ausdauer), Math.min(30, Math.floor(ausdauer / 5)), 30], ['Neue Bestwerte', pr, Math.min(20, pr * 5), 20]
  ];
  return { teile, summe: teile.reduce((a, x) => a + x[2], 0), max: 150, tage };
}

// Wochen in Folge, in denen das Ziel erreicht wurde. Die laufende Woche zählt, sobald sie geschafft ist.
export function serie(trainings, garmin, ziel, tag = Tag.heute()) {
  const w = {};
  for (const d of aktiveTage(trainings, garmin)) w[Tag.montag(d)] = (w[Tag.montag(d)] || 0) + 1;
  let m = Tag.montag(tag), n = 0;
  if ((w[m] || 0) >= ziel) n++;
  for (m = Tag.plus(m, -7); (w[m] || 0) >= ziel; m = Tag.plus(m, -7)) n++;
  return n;
}

export function abzeichen(trainings, garmin, eigene, ziel) {
  const v = trainings.reduce((a, t) => a + volumen(t), 0) / 1000, pr = Object.values(rekorde(trainings, eigene)).flat().length, f = form(trainings, garmin, eigene), s = serie(trainings, garmin, ziel);
  return [
    ['Erste Kralle', 'Erstes Training erfasst', trainings.length, 1], ['Stammgast', '25 Trainings', trainings.length, 25], ['Kleinwagen', '1 Tonne bewegt', v, 1],
    ['Elefant', '6 Tonnen bewegt', v, 6], ['Blauwal', '150 Tonnen bewegt', v, 150], ['Überflieger', '10 Bestwerte', pr, 10],
    ['Dranbleiber', '4 Wochen Ziel erreicht', s, 4], ['Rundum stark', 'Alle Muskeln über 50', Math.min(...Object.values(f)), 50]
  ].map(([name, text, ist, soll]) => ({ name, text, ist: Math.min(ist, soll), soll, da: ist >= soll }));
}
