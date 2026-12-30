// Vom Handyfoto zum einheitlichen Produktbild. Kein Foto verlässt dabei das Gerät.

export const GRUND = '#f0f2f2';
let worker;

const leinwand = (b, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(b)), height: Math.max(1, Math.round(h)) });
const stift = c => c.getContext('2d', { willReadFrequently: true });

async function lesen(datei) {
  const url = URL.createObjectURL(datei);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = leinwand(img.naturalWidth * s, img.naturalHeight * s);
    stift(c).drawImage(img, 0, 0, c.width, c.height);
    return c;
  } catch {
    throw new Error('Dieses Foto lässt sich nicht öffnen.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function maskieren(c, status) {
  const n = 1024, k = leinwand(n, n);
  stift(k).drawImage(c, 0, 0, n, n);
  const pixel = stift(k).getImageData(0, 0, n, n).data;
  worker ??= new Worker(new URL('./freistellen.worker.js', import.meta.url), { type: 'module' });
  return new Promise((ok, nein) => {
    const aus = m => { worker?.terminate(); worker = undefined; nein(new Error(m)); };
    worker.onerror = () => aus('Die Bildbearbeitung liess sich nicht starten. Prüfe die Internetverbindung und versuch es nochmals.');
    worker.onmessage = ({ data }) => {
      if (data.laden != null) status(`Bildbearbeitung wird einmalig geladen: ${data.laden} %`);
      else if (data.rechnen) status('Hintergrund wird entfernt');
      else if (data.maske) ok(data.maske);
      else aus('Die Bildbearbeitung hat nicht geklappt. Prüfe die Internetverbindung und versuch es nochmals.');
    };
    worker.postMessage({ pixel }, [pixel.buffer]);
  });
}

// Entfernt kleine Flecken neben dem Kleidungsstück. Gibt den Rahmen zurück.
function saeubern(m, n) {
  const marke = new Int32Array(n * n), gruppen = [], stapel = new Int32Array(n * n);
  for (let s = 0; s < m.length; s++) {
    if (m[s] < 100 || marke[s]) continue;
    const g = { nr: gruppen.length + 1, n: 0, x0: n, y0: n, x1: 0, y1: 0 };
    let p = 0;
    stapel[p++] = s;
    marke[s] = g.nr;
    while (p) {
      const i = stapel[--p], x = i % n, y = (i / n) | 0;
      g.n++;
      g.x0 = Math.min(g.x0, x); g.x1 = Math.max(g.x1, x); g.y0 = Math.min(g.y0, y); g.y1 = Math.max(g.y1, y);
      for (const j of [x > 0 ? i - 1 : -1, x < n - 1 ? i + 1 : -1, i - n, i + n]) {
        if (j >= 0 && j < m.length && !marke[j] && m[j] >= 100) { marke[j] = g.nr; stapel[p++] = j; }
      }
    }
    gruppen.push(g);
  }
  const max = Math.max(0, ...gruppen.map(g => g.n));
  if (max < n * n * 0.01) return null;
  const gut = gruppen.filter(g => g.n > max * 0.12), nr = new Set(gut.map(g => g.nr));
  for (let i = 0; i < m.length; i++) if (marke[i] && !nr.has(marke[i])) m[i] = 0;
  return {
    x0: Math.min(...gut.map(g => g.x0)), y0: Math.min(...gut.map(g => g.y0)),
    x1: Math.max(...gut.map(g => g.x1)), y1: Math.max(...gut.map(g => g.y1))
  };
}

// Farbstich und Helligkeit am Bildrand schätzen. Nur bei hellem, neutralem Untergrund.
function licht(c) {
  const k = leinwand(32, 32);
  stift(k).drawImage(c, 0, 0, 32, 32);
  const d = stift(k).getImageData(0, 0, 32, 32).data, s = [0, 0, 0];
  let n = 0;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    if (x > 1 && y > 1 && x < 30 && y < 30) continue;
    for (let i = 0; i < 3; i++) s[i] += d[(y * 32 + x) * 4 + i] / 255;
    n++;
  }
  const m = s.map(v => v / n), oben = Math.max(...m);
  if (oben < 0.45) return [1, 1, 1];
  // Farbstich nur bei fast grauem Untergrund korrigieren, Helligkeit nur sanft: die echte Farbe zählt
  const auf = Math.min(1.15, Math.max(1, 0.93 / oben)), grau = oben - Math.min(...m) < 0.1;
  return m.map(v => auf * (grau ? Math.min(1.12, oben / v) : 1));
}

// Weichzeichner über Summen, Laufzeit unabhängig vom Radius
function weich(q, b, h, r) {
  const t = new Float32Array(q.length), z = new Float32Array(q.length);
  for (let y = 0; y < h; y++) {
    let s = 0;
    for (let x = -r; x < b; x++) {
      if (x + r < b) s += q[y * b + x + r];
      if (x - r - 1 >= 0) s -= q[y * b + x - r - 1];
      if (x >= 0) t[y * b + x] = s;
    }
  }
  for (let x = 0; x < b; x++) {
    let s = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h) s += t[(y + r) * b + x];
      if (y - r - 1 >= 0) s -= t[(y - r - 1) * b + x];
      if (y >= 0) z[y * b + x] = s;
    }
  }
  return z;
}

// Studio-Licht: gleicht Schatten und Falten aus, behält Farbe, Muster und Stoffstruktur.
function ausleuchten(bild, faktor) {
  const { data: d, width: b, height: h } = bild, n = b * h;
  const hell = new Float32Array(n), da = new Float32Array(n);
  let summe = 0, anzahl = 0;
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) d[i * 4 + c] *= faktor[c];
    if (d[i * 4 + 3] > 128) {
      da[i] = 1;
      hell[i] = (0.3 * d[i * 4] + 0.59 * d[i * 4 + 1] + 0.11 * d[i * 4 + 2]) / 255;
      summe += hell[i];
      anzahl++;
    }
  }
  const mittel = summe / Math.max(1, anzahl), kante = Math.max(b, h);
  const mische = r => {
    const w = weich(hell, b, h, r), g = weich(da, b, h, r);
    for (let i = 0; i < n; i++) w[i] = g[i] > 0 ? w[i] / g[i] : mittel;
    return w;
  };
  const gross = mische(Math.round(kante * 0.09)), mitte = mische(Math.round(kante * 0.02));
  for (let i = 0; i < n; i++) {
    if (!d[i * 4 + 3]) continue;
    // Grosse Schatten stark, mittlere Falten nur bei kleinem Unterschied: echte Muster bleiben stehen
    let f = ((mittel + 0.04) / (gross[i] + 0.04)) ** 0.45;
    const falte = (mitte[i] + 0.04) / (gross[i] + 0.04), abw = Math.abs(Math.log(falte));
    f *= falte ** (-0.55 * Math.max(0, 1 - abw / 0.35));
    f = Math.min(1.6, Math.max(0.65, f));
    for (let c = 0; c < 3; c++) d[i * 4 + c] *= f;
  }
}

const hex = v => '#' + v.map(x => Math.round(Math.min(255, x)).toString(16).padStart(2, '0')).join('');

function farben(c) {
  const k = leinwand(90, 90);
  stift(k).drawImage(c, 0, 0, 90, 90);
  const d = stift(k).getImageData(0, 0, 90, 90).data, toepfe = new Map();
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 230) continue;
    const key = (d[i] / 43 | 0) * 36 + (d[i + 1] / 43 | 0) * 6 + (d[i + 2] / 43 | 0);
    const t = toepfe.get(key) || [0, 0, 0, 0];
    t[0]++;
    for (let j = 0; j < 3; j++) t[j + 1] += d[i + j];
    toepfe.set(key, t);
    n++;
  }
  const l = [...toepfe.values()].sort((a, b) => b[0] - a[0]).map(t => ({ n: t[0] / n, v: [t[1] / t[0], t[2] / t[0], t[3] / t[0]] }));
  if (!l.length) return ['#808080', null];
  // Nachbarfarben zusammenfassen, damit Schatten nicht als eigene Farbe zählen
  const weit = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]));
  const nah = l.filter(x => weit(x.v, l[0].v) < 48), g = nah.reduce((s, x) => s + x.n, 0);
  const haupt = [0, 1, 2].map(i => nah.reduce((s, x) => s + x.v[i] * x.n, 0) / g);
  const zweite = l.find(x => weit(x.v, haupt) > 85 && x.n > 0.1);
  return [hex(haupt), zweite ? hex(zweite.v) : null];
}

export async function aufbereiten(datei, status) {
  status('Foto wird geöffnet');
  const c = await lesen(datei);
  const n = 1024, m = await maskieren(c, status);
  status('Licht und Falten werden ausgeglichen');
  await new Promise(r => setTimeout(r, 30));
  const r = saeubern(m, n);
  if (!r) throw new Error('Auf dem Foto ist kein Kleidungsstück erkennbar. Leg es auf einen ruhigen, einfarbigen Untergrund und versuch es nochmals.');
  const mk = leinwand(n, n), md = new ImageData(n, n);
  for (let i = 0; i < m.length; i++) {
    const t = Math.min(1, Math.max(0, (m[i] / 255 - 0.35) / 0.5));
    md.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t);
  }
  stift(mk).putImageData(md, 0, 0);
  const faktor = licht(c), sx = c.width / n, sy = c.height / n;
  const x = Math.max(0, r.x0 - 4) * sx, y = Math.max(0, r.y0 - 4) * sy;
  const b = Math.min(n, r.x1 + 5) * sx - x, h = Math.min(n, r.y1 + 5) * sy - y;
  const aus = leinwand(b, h), s = stift(aus);
  s.imageSmoothingQuality = 'high';
  s.drawImage(mk, x / sx, y / sy, b / sx, h / sy, 0, 0, aus.width, aus.height);
  s.globalCompositeOperation = 'source-in';
  s.drawImage(c, x, y, b, h, 0, 0, aus.width, aus.height);
  s.globalCompositeOperation = 'source-over';
  const bild = s.getImageData(0, 0, aus.width, aus.height);
  ausleuchten(bild, faktor);
  s.putImageData(bild, 0, 0);
  const [farbe, farbe2] = farben(aus), v = aus.height / aus.width;
  return { bild: aus, farbe, farbe2, art: v > 1.45 ? 'jeans' : v < 0.72 ? 'sneaker' : 'tshirt' };
}

// Gleiche Fläche, gleicher Rand, gleicher Schatten für alle Teile
export function studio(cutout, grad = 0) {
  const w = grad * Math.PI / 180, cos = Math.abs(Math.cos(w)), sin = Math.abs(Math.sin(w));
  const b = cutout.width * cos + cutout.height * sin, h = cutout.width * sin + cutout.height * cos;
  const f = Math.min(860 / b, 1010 / h), c = leinwand(1000, 1200), s = stift(c);
  s.fillStyle = GRUND;
  s.fillRect(0, 0, 1000, 1200);
  s.imageSmoothingQuality = 'high';
  s.shadowColor = 'rgba(10,16,20,.24)';
  s.shadowBlur = 38;
  s.shadowOffsetY = 16;
  s.translate(500, 592);
  s.rotate(w);
  s.scale(f, f);
  s.drawImage(cutout, -cutout.width / 2, -cutout.height / 2);
  return c;
}

export const alsJpeg = c => new Promise((ok, nein) => c.toBlob(b => b ? ok(b) : nein(new Error('Das Bild liess sich nicht speichern.')), 'image/jpeg', 0.88));
