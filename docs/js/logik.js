// Farb- und Outfit-Logik. Läuft komplett auf dem Gerät.

export const BEREICHE = {
  oberteil: 'Oberteile', warm: 'Pullover', jacke: 'Jacken', hose: 'Hosen', schuhe: 'Schuhe', accessoire: 'Accessoires'
};

// Titel, Bereich, Wärme (1 leicht bis 5 sehr warm), Schick (0 sportlich, 1 Alltag, 2 schick)
export const ARTEN = {
  tshirt: ['T-Shirt', 'oberteil', 1, 1], polo: ['Polo', 'oberteil', 1, 1], hemd: ['Hemd', 'oberteil', 2, 2],
  langarm: ['Langarmshirt', 'oberteil', 2, 1], pullover: ['Pullover', 'warm', 3, 1], hoodie: ['Hoodie', 'warm', 3, 0],
  strickjacke: ['Strickjacke', 'warm', 3, 1], leichteJacke: ['Leichte Jacke', 'jacke', 2, 1],
  regenjacke: ['Regenjacke', 'jacke', 2, 1], winterjacke: ['Winterjacke', 'jacke', 5, 1], sakko: ['Sakko', 'jacke', 2, 2],
  jeans: ['Jeans', 'hose', 3, 1], chino: ['Stoffhose', 'hose', 2, 2], jogginghose: ['Jogginghose', 'hose', 2, 0],
  shorts: ['Shorts', 'hose', 1, 1], sneaker: ['Sneaker', 'schuhe', 2, 1], lederschuhe: ['Lederschuhe', 'schuhe', 3, 2],
  stiefel: ['Boots', 'schuhe', 4, 1], sandalen: ['Sandalen', 'schuhe', 1, 1], cap: ['Cap', 'accessoire', 1, 1],
  muetze: ['Mütze', 'accessoire', 4, 1], schal: ['Schal', 'accessoire', 4, 1]
};
export const bereich = t => ARTEN[t.art][1];
export const STUFEN = { schlicht: 'Schlicht', modisch: 'Modisch', mutig: 'Mutig' };
export const ANLAESSE = { arbeit: 'Arbeit', freizeit: 'Freizeit' };

// ---------- Farben ----------
const lchCache = new Map();
export function lch(hex) {
  if (lchCache.has(hex)) return lchCache.get(hex);
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  const A = 500 * (x - y), B = 200 * (y - z);
  let h = Math.atan2(B, A) * 180 / Math.PI;
  if (h < 0) h += 360;
  const v = { l: 116 * y - 16, c: Math.hypot(A, B), h };
  lchCache.set(hex, v);
  return v;
}

export function neutral(hex) {
  const { l, c, h } = lch(hex);
  return c < 14 || (h > 230 && h < 310 && l < 32) || (h > 230 && h < 300 && c < 28) || (h > 50 && h < 100 && c < 26);
}

export function farbname(hex) {
  const { l, c, h } = lch(hex);
  if (l < 16 && c < 14) return 'Schwarz';
  if (c < 9) return l > 90 ? 'Weiss' : l > 65 ? 'Hellgrau' : l > 38 ? 'Grau' : 'Anthrazit';
  if (h < 35 && c > 25 && l < 38) return 'Bordeaux';
  if (h >= 20 && h < 50) return l < 32 ? 'Dunkelbraun' : l < 60 && c < 45 ? 'Braun' : l > 72 ? 'Lachs' : 'Rot';
  if (h >= 50 && h < 80) return l < 45 ? 'Braun' : c < 30 ? 'Beige' : 'Orange';
  if (h >= 80 && h < 108) return c < 28 ? (l > 75 ? 'Creme' : 'Khaki') : l < 55 ? 'Oliv' : 'Gelb';
  if (h >= 108 && h < 135) return l < 55 ? 'Oliv' : 'Hellgrün';
  if (h >= 135 && h < 185) return l < 40 ? 'Dunkelgrün' : 'Grün';
  if (h >= 185 && h < 225) return l < 45 ? 'Petrol' : 'Türkis';
  if (h >= 225 && h < 310) return l < 32 ? 'Dunkelblau' : l > 68 ? 'Hellblau' : 'Blau';
  if (h >= 310 && h < 340) return l < 40 ? 'Aubergine' : 'Violett';
  return l < 38 ? 'Bordeaux' : l > 62 ? 'Rosa' : 'Rot';
}

// Stilregel für sehr helle Haut: tiefe, klare Töne nahe am Gesicht. -1 bis 1
export function hauttyp1(hex) {
  const { l, c, h } = lch(hex);
  if (l > 85 && c < 7) return 0.1;
  if (h > 40 && h < 115 && l > 68) return c > 45 ? -1 : -0.6;
  if (c > 85) return -0.7;
  if (c >= 9 && h >= 135 && l < 62) return 0.8;
  if (c >= 9 && (h < 25 || h > 340) && l < 45) return 0.7;
  return l < 16 ? 0 : 0.25;
}

function harmonie(a, b) {
  const na = neutral(a), nb = neutral(b);
  if (na && nb) return Math.abs(lch(a).l - lch(b).l) > 25 ? 0.7 : 0.4;
  if (na || nb) return 0.6;
  let d = Math.abs(lch(a).h - lch(b).h);
  if (d > 180) d = 360 - d;
  return d < 30 ? 0.7 : d > 150 ? 0.3 : d < 60 ? 0 : -1;
}

export const titel = t => t.name || `${ARTEN[t.art][0]} ${farbname(t.farbe)}`;

// ---------- Tage als "yyyy-mm-dd" ----------
const zwei = n => String(n).padStart(2, '0');
export const Tag = {
  key: d => `${d.getFullYear()}-${zwei(d.getMonth() + 1)}-${zwei(d.getDate())}`,
  datum: k => { const [j, m, t] = k.split('-').map(Number); return new Date(j, m - 1, t, 12); },
  plus(k, n) { const d = Tag.datum(k); d.setDate(d.getDate() + n); return Tag.key(d); },
  abstand: (a, b) => Math.round((Tag.datum(b) - Tag.datum(a)) / 864e5),
  wochenende: k => [0, 6].includes(Tag.datum(k).getDay()),
  liste: (a, b) => Array.from({ length: Math.max(0, Tag.abstand(a, b)) + 1 }, (_, i) => Tag.plus(a, i)),
  heute: () => Tag.key(new Date()),
  lang: k => Tag.datum(k).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }),
  kurz: k => Tag.datum(k).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'short' })
};

// ---------- Wetter ----------
export const nass = w => w.regen >= 45;
export const schnee = w => (w.code >= 71 && w.code <= 77) || w.code === 85 || w.code === 86;
export const gefuehlt = w => (w.gMin + w.gMax) / 2;
export function wettertext(w) {
  const c = w.code;
  if (c === 0) return 'Sonnig';
  if (c <= 2) return 'Teils bewölkt';
  if (c === 3) return 'Bewölkt';
  if (c <= 48) return 'Nebel';
  if (c <= 57) return 'Nieselregen';
  if (schnee(w)) return 'Schnee';
  if (c <= 82) return 'Regen';
  return 'Gewitter';
}
export function hinweis(w, haut) {
  if (schnee(w)) return 'Schnee möglich: Schuhe mit gutem Profil nehmen.';
  if (nass(w)) return `Regen wahrscheinlich (${Math.round(w.regen)} %): Schirm einpacken.`;
  if (haut && w.uv >= 3) return `UV-Index ${Math.round(w.uv)}: Sonnencreme und Kopfbedeckung nicht vergessen.`;
  if (w.gMax - w.gMin > 11) return 'Grosse Temperaturunterschiede: Schichten helfen.';
  if (w.wind > 40) return 'Es wird windig.';
  return '';
}

// ---------- Outfits ----------
export const paar = (a, b) => [a, b].sort().join('|');
export const fehlend = (teile, anlass) => ['oberteil', 'hose']
  .filter(b => !teile.some(t => bereich(t) === b && t.anlaesse.includes(anlass)));

const grenze = (v, a, b) => Math.min(b, Math.max(a, v));
const PAUSE = { oberteil: 7, warm: 5, hose: 3, jacke: 1, schuhe: 1, accessoire: 1 };
const WIEDER = { oberteil: 5, warm: 3, hose: 2.5, jacke: 0.5, schuhe: 0.5, accessoire: 0 };

export function berater({ teile, wetter: w, anlass, teilWert = {}, paarWert = {}, haut = true, runde = 0,
  geplant = new Set(), koffer = new Set() }) {
  const g = gefuehlt(w);
  const bedarf = grenze(1 + (24 - g) * 0.28, 1, 10);
  const einzelSpeicher = new Map(), paarSpeicher = new Map();

  // Gleichbleibender "Zufall" pro Tag und Teil: abwechslungsreich, aber stabil
  function zufall(id) {
    let h = 2166136261;
    for (const z of `${w.tag}#${runde}#${id}`) h = Math.imul(h ^ z.charCodeAt(0), 16777619);
    h ^= h >>> 15;
    return ((h >>> 0) % 10000) / 10000;
  }

  function einzelwert(t) {
    if (einzelSpeicher.has(t.id)) return einzelSpeicher.get(t.id);
    const b = bereich(t);
    let v = zufall(t.id) * (runde ? 2.5 : 1.2) + (t.favorit ? 0.6 : 0) + grenze(teilWert[t.id] || 0, -2, 2);
    const zuletzt = t.getragen.filter(d => d < w.tag).sort().pop();
    if (zuletzt) {
      const tage = Tag.abstand(zuletzt, w.tag);
      if (tage <= PAUSE[b]) v -= 3 * (1 - (tage - 1) / PAUSE[b]);
    }
    if (geplant.has(t.id) && PAUSE[b] > 2) v -= 1.2;
    if (koffer.has(t.id)) v += b === 'jacke' || b === 'schuhe' ? 4 : b === 'hose' || b === 'warm' ? 2.5 : 0;
    if (haut && (b === 'oberteil' || b === 'warm')) v += hauttyp1(t.farbe) * 0.8;
    if (t.art === 'shorts') v += w.gMax < 21 ? -6 : anlass === 'freizeit' ? 1.5 : 0;
    if (t.art === 'sandalen' && (w.gMax < 22 || nass(w))) v -= 6;
    if (t.art === 'stiefel') v += g > 18 ? -3 : schnee(w) || g < 3 ? 1.5 : 0;
    if (b === 'hose' && t.art !== 'shorts' && w.gMax > 28) v -= t.waerme * 0.4;
    if (nass(w) || schnee(w)) {
      if (b === 'jacke') v += t.regenfest ? 2.5 : -0.8;
      if (b === 'schuhe' && t.regenfest) v += 1.2;
    }
    einzelSpeicher.set(t.id, v);
    return v;
  }

  function paarwert(a, b) {
    const k = a.id + b.id;
    if (!paarSpeicher.has(k)) {
      paarSpeicher.set(k, harmonie(a.farbe, b.farbe) * 0.7 + grenze(paarWert[paar(a.id, b.id)] || 0, -3, 2));
    }
    return paarSpeicher.get(k);
  }

  function grundwert(k) {
    const alle = k.alle;
    let v = 0;
    for (const t of alle) v += einzelwert(t);
    const d = k.oben.waerme + (k.warm?.waerme || 0) + (k.jacke?.waerme || 0) - bedarf;
    v -= Math.abs(d) * (d < 0 ? 2.2 : 1.3);
    if (k.warm) v -= 1;
    if (k.jacke) v -= 1;
    else if (g < 12 || nass(w)) v -= 4;
    const s = alle.map(t => ARTEN[t.art][3]);
    if (Math.max(...s) - Math.min(...s) > 1) v -= 1.5;
    for (let i = 0; i < alle.length; i++) for (let j = i + 1; j < alle.length; j++) v += paarwert(alle[i], alle[j]);
    return v;
  }

  function stilwert(k, stufe) {
    let akzente = 0, muster = 0;
    for (const t of k.alle) {
      if (!neutral(t.farbe)) akzente++;
      if (t.muster !== 'uni') muster++;
    }
    if (stufe === 'schlicht') return -1.4 * (akzente + muster);
    if (stufe === 'modisch') {
      return (akzente === 1 ? 1.6 : akzente > 2 ? -2 : 0) + (k.warm ? 0.4 : 0) - (muster > 1 ? 2 : 0)
        + (Math.abs(lch(k.oben.farbe).l - lch(k.hose.farbe).l) > 30 ? 0.8 : 0);
    }
    return ([-2, 1.5, 2.8][akzente] ?? 1.5) + (muster === 1 ? 1.5 : muster > 2 ? -1.5 : 0);
  }

  const kombi = (oben, warm, jacke, hose, schuhe) =>
    ({ oben, warm, jacke, hose, schuhe, alle: [oben, warm, jacke, hose, schuhe].filter(Boolean) });

  function kombis() {
    const da = teile.filter(t => t.anlaesse.includes(anlass));
    const beste = (b, n) => da.filter(t => bereich(t) === b).sort((x, y) => einzelwert(y) - einzelwert(x)).slice(0, n);
    const schuhe = beste('schuhe', 5), liste = [];
    if (!schuhe.length) schuhe.push(null);
    const warm = [null, ...beste('warm', 7)], jacken = [null, ...beste('jacke', 5)], hosen = beste('hose', 8);
    for (const o of beste('oberteil', 10)) for (const h of hosen) for (const p of warm) for (const j of jacken)
      for (const s of schuhe) liste.push(kombi(o, p, j, h, s));
    return liste;
  }

  function accessoires() {
    const bestes = a => teile.filter(t => t.art === a && t.anlaesse.includes(anlass))
      .sort((x, y) => einzelwert(y) - einzelwert(x))[0];
    return [g < 4 && bestes('muetze'), g < 6 && bestes('schal'), w.uv >= 3 && g > 10 && bestes('cap')].filter(Boolean);
  }

  return {
    vorschlaege() {
      const alle = kombis();
      if (!alle.length) return [];
      const basis = alle.map(grundwert), benutzt = new Map();
      return Object.keys(STUFEN).map(stufe => {
        let best = -Infinity, wahl;
        alle.forEach((k, i) => {
          let v = basis[i] + stilwert(k, stufe);
          for (const t of k.alle) v -= WIEDER[bereich(t)] * (benutzt.get(t.id) || 0);
          if (v > best) { best = v; wahl = k; }
        });
        for (const t of wahl.alle) benutzt.set(t.id, (benutzt.get(t.id) || 0) + 1);
        return { id: crypto.randomUUID(), stufe, teile: [...wahl.alle, ...accessoires()].map(t => t.id) };
      });
    },
    alternativen(teil, outfit) {
      const rest = teile.filter(t => outfit.teile.includes(t.id) && t.id !== teil.id);
      return teile.filter(t => bereich(t) === bereich(teil) && !outfit.teile.includes(t.id)).map(neu => {
        const f = b => [...rest, neu].find(t => bereich(t) === b);
        const k = f('oberteil') && f('hose') ? kombi(f('oberteil'), f('warm'), f('jacke'), f('hose'), f('schuhe')) : null;
        const v = (k ? grundwert(k) + stilwert(k, outfit.stufe) : einzelwert(neu)) - (neu.anlaesse.includes(anlass) ? 0 : 3);
        return [neu, v];
      }).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    }
  };
}

// Reise mit möglichst wenig Gepäck
export function kofferPlanen({ teile, wetter, ...rest }) {
  const arbeit = teile.map(t => ({ ...t, getragen: [...t.getragen] })), koffer = new Set(), plan = [];
  for (const w of wetter) {
    const o = berater({ teile: arbeit, wetter: w, koffer, ...rest }).vorschlaege()[0];
    if (!o) continue;
    plan.push({ tag: w.tag, wetter: w, teile: o.teile });
    for (const id of o.teile) {
      koffer.add(id);
      const t = arbeit.find(x => x.id === id);
      if (bereich(t) === 'oberteil') t.getragen.push(w.tag);
    }
  }
  const n = Math.max(1, wetter.length);
  const extra = [`Unterwäsche × ${n + 1}`, `Socken × ${n + 1}`, 'Schlafsachen', 'Necessaire', 'Ladekabel', 'Ausweis'];
  if (wetter.some(nass)) extra.push('Schirm');
  if (wetter.some(w => w.uv >= 3)) extra.push('Sonnencreme');
  const posten = (text, teil) => ({ id: crypto.randomUUID(), text, teil, ok: false });
  return { plan, liste: [...[...koffer].map(id => posten('', id)), ...extra.map(x => posten(x))] };
}
