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
      if (b && !u.sanft) jetzt[e.u] = Math.max(jetzt[e.u] || 0, wert(u, b));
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
    if (!n || u.sanft) continue;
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

// Kurze Routinen halten den Kater wach, zählen aber nicht als Trainingstag
const voll = trainings => trainings.filter(t => !t.kurz);
export const aktiveTage = (trainings, garmin) => [...new Set([...trainings.map(t => t.datum), ...garmin.filter(a => garminZaehlt(a, trainings)).map(garminTag)])].sort();
export function laune(trainings, garmin, tag = Tag.heute()) {
  const letzter = aktiveTage(trainings, garmin).filter(d => d <= tag).pop(), n = letzter ? Tag.abstand(letzter, tag) : 99;
  return n <= 4 ? 'fit' : n <= 9 ? 'muede' : 'schlaeft';
}

// ---------- Wochenpunkte ----------
// Zählt Einsatz, nicht Kraft: So ist ein Vergleich mit anderen fair. Die Obergrenzen belohnen kein Übertraining.
export function punkte(trainings, garmin, eigene, montag = Tag.montag(Tag.heute())) {
  const ende = Tag.plus(montag, 6), drin = d => d >= montag && d <= ende, t = trainings.filter(x => drin(x.datum));
  const saetze = t.reduce((a, x) => a + x.uebungen.reduce((b, e) => b + (uebung(e.u, eigene).sanft ? 0 : fertig(e).filter(s => !s.warm).length), 0), 0);
  const ausdauer = garmin.filter(a => drin(garminTag(a)) && garminZaehlt(a, trainings)).reduce((a, x) => a + x.dauer_min, 0);
  const alle = rekorde(trainings, eigene), pr = t.reduce((a, x) => a + alle[x.id].length, 0), tage = aktiveTage(voll(t), garmin.filter(a => drin(garminTag(a)))).length;
  const teile = [
    ['Trainingstage', tage, Math.min(4, tage) * 15, 60], ['Sätze', saetze, Math.min(40, saetze), 40],
    ['Minuten Ausdauer', Math.round(ausdauer), Math.min(30, Math.floor(ausdauer / 5)), 30], ['Neue Bestwerte', pr, Math.min(20, pr * 5), 20]
  ];
  return { teile, summe: teile.reduce((a, x) => a + x[2], 0), max: 150, tage };
}

// Wochen in Folge, in denen das Ziel erreicht wurde. Die laufende Woche zählt, sobald sie geschafft ist.
export function serie(trainings, garmin, ziel, tag = Tag.heute()) {
  const w = {};
  for (const d of aktiveTage(voll(trainings), garmin)) w[Tag.montag(d)] = (w[Tag.montag(d)] || 0) + 1;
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

// ---------- Trainingsplan ----------
export const zeile = z => Array.isArray(z) ? { u: z[0], s: z[1], von: z[2], bis: z[3], pause: z[4] } : typeof z === 'string' ? { u: z } : z;
export const zielText = (u, z) => z.s ? `${z.s} × ${z.von}–${z.bis}${u.art === 'z' ? ' s' : ''}` : '';
const runden = kg => kg >= 20 ? Math.round(kg / 2.5) * 2.5 : Math.max(1, Math.round(kg));

/**
 * Vorgabe für heute. Zuerst mehr Wiederholungen, dann mehr Gewicht: Erst wenn alle Sätze das obere Ende
 * erreichen, steigt das Gewicht. Nach drei Wochen Pause oder an müden Tagen wird es leichter.
 */
export function vorgabe(u, z, letzte, start, { leicht = false, tag = Tag.heute() } = {}) {
  const alt = letzte?.saetze.filter(s => !s.warm) || [], lang = letzte && Tag.abstand(letzte.datum, tag) > 21;
  if (!z.von) return {};
  if (u.art !== 'g') {
    const f = u.art === 'z' ? 'sek' : 'wdh', plus = u.art === 'z' ? 5 : 1, min = alt.length ? Math.min(...alt.map(s => s[f] || 0)) : 0;
    return { [f]: !min || lang || leicht ? z.von : Math.max(z.von, Math.min(z.bis, min + plus)), ...(u.art === 'k' && { kg: alt.at(-1)?.kg || 0 }) };
  }
  if (!alt.length) return start ? { kg: runden(start * (leicht ? 0.8 : 0.9)), wdh: z.von, grund: `Zum Einstieg etwas leichter als deine ${zahl(start)} kg.` } : { wdh: z.von, grund: 'Wähle ein Gewicht, bei dem am Schluss noch 2 Wiederholungen möglich wären.' };
  const kg = Math.max(...alt.map(s => s.kg || 0)), wdh = Math.min(...alt.filter(s => s.kg === kg).map(s => s.wdh));
  if (leicht) return { kg: runden(kg * 0.85), wdh: z.von, grund: 'Heute leichter, weil deine Energie tief ist.' };
  if (lang) return { kg: runden(kg * 0.9), wdh: z.von, grund: 'Nach der langen Pause etwas leichter.' };
  if (alt.length >= z.s && alt.every(s => s.kg === kg && s.wdh >= z.bis)) {
    const neu = kg + (['hipthrust', 'beinpresse'].includes(u.id) ? 5 : kg >= 20 ? 2.5 : 1);
    return { kg: neu, wdh: z.von, grund: `Mehr Gewicht: Letztes Mal hast du alle Sätze mit ${z.bis} geschafft.` };
  }
  return { kg, wdh: Math.max(z.von, Math.min(z.bis, wdh + 1)), grund: `Gleiches Gewicht, bis alle Sätze ${z.bis} Wiederholungen haben.` };
}

export const minuten = p => Math.round((p.kurz ? 0 : 5) + p.uebungen.map(zeile).reduce((a, z) => a + (z.s || 3) * (45 + (z.pause || 60)) / 60 + 0.5, 0));

/** Wählt das Training für heute: wenig trainierte Muskeln zuerst, was gestern dran war, darf ruhen. */
export function vorschlag(plaene, trainings, garmin, eigene, { energie = 'normal', zeit = 60, ort = 'studio', tag = Tag.heute() } = {}) {
  const hol = id => plaene.find(p => p.id === id);
  if (energie === 'leer') return { plan: hol('becken'), leicht: true, grund: 'Deine Energie ist sehr tief. Heute reicht die kurze Becken-Routine oder ein Spaziergang.' };
  const f = form(trainings, garmin, eigene, tag), frisch = {};
  for (const [d, m, n] of reize(trainings, garmin, eigene)) { const a = Tag.abstand(d, tag); if (a >= 0 && a <= 1) frisch[m] = (frisch[m] || 0) + n; }
  const muede = Object.keys(frisch).filter(m => frisch[m] >= 3), muskeln = p => [...new Set(p.uebungen.map(z => uebung(zeile(z).u, eigene)).filter(u => !u.sanft).map(u => u.haupt))];
  const letztes = verlauf(trainings, 'hipthrust').at(-1), seitG = letztes ? Tag.abstand(letztes.datum, tag) : 10;
  const note = p => { const m = muskeln(p); return m.reduce((a, x) => a + 100 - f[x] - (muede.includes(x) ? 80 : 0), 0) / m.length + (p.id === 'g' ? Math.min(20, seitG * 3) : 0); };
  const plan = ort === 'daheim' ? hol('zuhause') : ['g', 'p', 'f'].map(hol).sort((a, b) => note(b) - note(a))[0];
  let rest = zeit - 5;
  const uebungen = plan.uebungen.map(zeile).map(z => energie === 'tief' ? { ...z, s: Math.max(2, z.s - 1), pause: z.pause + 30 } : z).filter((z, k) => { const m = z.s * (45 + z.pause) / 60 + 0.5; rest -= m; return k < 3 || rest >= 0; });
  const schwach = muskeln(plan).sort((a, b) => f[a] - f[b])[0], ruhe = muede.filter(m => !muskeln(plan).includes(m)).map(m => MUSKELN[m]);
  return {
    plan: { ...plan, uebungen }, leicht: energie === 'tief',
    grund: `${ort === 'daheim' ? 'Ganzer Körper ohne Geräte.' : `${MUSKELN[schwach]} ${['schultern', 'waden', 'beine'].includes(schwach) ? 'brauchen' : 'braucht'} gerade am meisten Training.`}${ort !== 'daheim' && ruhe.length ? ` Heute dürfen ruhen: ${ruhe.slice(0, 3).join(', ')}.` : ''}${energie === 'tief' ? ' Weil deine Energie tief ist, gibt es weniger Sätze, weniger Gewicht und längere Pausen.' : ''}`
  };
}
