// Holt den Text aus PDF-Rechnungen und Fotos von Quittungen. Alles passiert auf diesem Gerät.
const V = new URL('../vendor/', import.meta.url).href;
const leinwand = (b, h) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(b)), height: Math.max(1, Math.round(h)) });

let pdfjs;
async function pdfOeffnen(puffer) {
  if (!pdfjs) {
    pdfjs = await import('../vendor/pdf/pdf.min.mjs');
    pdfjs.GlobalWorkerOptions.workerSrc = `${V}pdf/pdf.worker.min.mjs`;
  }
  try {
    return await pdfjs.getDocument({ data: new Uint8Array(puffer.slice(0)), isEvalSupported: false, enableXfa: false, standardFontDataUrl: `${V}pdf/standard_fonts/`, wasmUrl: `${V}pdf/wasm/` }).promise;
  } catch (e) {
    throw new Error(e?.name === 'PasswordException' ? 'Dieses PDF ist mit einem Passwort geschützt.' : 'Dieses PDF lässt sich nicht öffnen.');
  }
}
async function seite(pdf, nr, breite) {
  const s = await pdf.getPage(nr), v1 = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: breite / v1.width }), c = leinwand(v.width, v.height);
  await s.render({ canvas: c, canvasContext: c.getContext('2d'), viewport: v }).promise;
  return c;
}
// Textstücke nach ihrer Höhe zu Zeilen zusammensetzen
async function pdfText(s) {
  const { items } = await s.getTextContent(), zeilen = [];
  for (const t of items.filter(t => t.str.trim())) {
    const x = t.transform[4], y = t.transform[5], h = Math.abs(t.height || t.transform[3]) || 10;
    const z = zeilen.find(z => Math.abs(z.y - y) < Math.min(z.h, h) * 0.5);
    if (z) z.t.push({ x, b: t.width, s: t.str }); else zeilen.push({ y, h, t: [{ x, b: t.width, s: t.str }] });
  }
  return zeilen.sort((a, b) => b.y - a.y).map(z => {
    let aus = '', bis = null;
    for (const t of z.t.sort((a, b) => a.x - b.x)) {
      if (bis != null) aus += t.x - bis > z.h * 1.2 ? '   ' : t.x - bis > z.h * 0.12 ? ' ' : '';
      aus += t.s;
      bis = t.x + t.b;
    }
    return aus;
  }).join('\n');
}

export async function fotoLesen(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const i = new Image();
    i.src = url;
    await i.decode();
    const s = Math.min(1, 2200 / Math.max(i.naturalWidth, i.naturalHeight)), c = leinwand(i.naturalWidth * s, i.naturalHeight * s);
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    return c;
  } catch { throw new Error('Dieses Foto lässt sich nicht öffnen.'); } finally { URL.revokeObjectURL(url); }
}

// Schatten und graues Papier ausgleichen: Jeder Punkt wird mit der Helligkeit seiner Umgebung verglichen
function klar(c) {
  const f = Math.max(1, Math.min(2.5, 1500 / Math.min(c.width, c.height))), g = leinwand(c.width * f, c.height * f), x = g.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high';
  x.drawImage(c, 0, 0, g.width, g.height);
  const k = leinwand(g.width / 40, g.height / 40), kx = k.getContext('2d', { willReadFrequently: true });
  kx.imageSmoothingQuality = 'high';
  kx.drawImage(g, 0, 0, k.width, k.height);
  const kd = kx.getImageData(0, 0, k.width, k.height).data, hell = new Float32Array(k.width * k.height);
  for (let y = 0; y < k.height; y++) for (let a = 0; a < k.width; a++) {
    let m = 0;
    for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
      const i = (Math.min(k.height - 1, Math.max(0, y + dy)) * k.width + Math.min(k.width - 1, Math.max(0, a + dx))) * 4;
      m = Math.max(m, 0.3 * kd[i] + 0.59 * kd[i + 1] + 0.11 * kd[i + 2]);
    }
    hell[y * k.width + a] = m;
  }
  const b = x.getImageData(0, 0, g.width, g.height), d = b.data, fx = (k.width - 1) / g.width, fy = (k.height - 1) / g.height;
  for (let y = 0; y < g.height; y++) for (let a = 0; a < g.width; a++) {
    const u = a * fx, v = y * fy, u0 = u | 0, v0 = v | 0, du = u - u0, dv = v - v0, o = v0 * k.width + u0, u1 = Math.min(k.width - 1 - u0, 1), v1 = v0 + 1 < k.height ? k.width : 0;
    const grund = (hell[o] * (1 - du) + hell[o + u1] * du) * (1 - dv) + (hell[o + v1] * (1 - du) + hell[o + v1 + u1] * du) * dv;
    const i = (y * g.width + a) * 4, w = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / Math.max(30, grund);
    d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(1, (w - 0.35) / 0.5)) * 255;
  }
  x.putImageData(b, 0, 0);
  return g;
}

let leser, meldeStand = () => {};
async function erkennen(c, status) {
  meldeStand = m => {
    if (/loading|initializ/.test(m.status)) status('Texterkennung wird geladen');
    else if (m.status === 'recognizing text') status(`Text wird erkannt: ${Math.round(m.progress * 100)} %`);
  };
  leser ??= import('../vendor/ocr/tesseract.esm.min.js').then(async m => {
    const w = await (m.default?.createWorker || m.createWorker)('deu', 1, {
      workerPath: `${V}ocr/worker.min.js`, corePath: `${V}ocr`, langPath: `${V}ocr`, workerBlobURL: false, gzip: true, logger: x => meldeStand(x)
    });
    // Beleg als einen Block lesen, damit Produkt und Preis auf einer Zeile bleiben
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    return w;
  });
  try {
    return (await (await leser).recognize(klar(c))).data.text;
  } catch {
    leser = undefined;
    throw new Error('Die Texterkennung liess sich nicht laden. Prüfe die Internetverbindung.');
  }
}

/** @returns {{text, blob, typ}} Text und die Datei, die aufbewahrt wird */
export async function lesen(datei, status) {
  status('Beleg wird geöffnet');
  if (datei.type === 'application/pdf' || /\.pdf$/i.test(datei.name)) {
    if (datei.size > 15e6) throw new Error('Dieses PDF ist grösser als 15 MB. Bitte verkleinere es zuerst.');
    const puffer = await datei.arrayBuffer(), pdf = await pdfOeffnen(puffer);
    let text = '';
    for (let n = 1; n <= Math.min(pdf.numPages, 6); n++) text += await pdfText(await pdf.getPage(n)) + '\n';
    // Eingescannte PDF enthalten nur Bilder
    if (text.replace(/\s/g, '').length < 40) {
      text = '';
      for (let n = 1; n <= Math.min(pdf.numPages, 3); n++) text += await erkennen(await seite(pdf, n, 1700), status) + '\n';
    }
    return { text, blob: new Blob([puffer], { type: 'application/pdf' }), typ: 'pdf' };
  }
  const c = await fotoLesen(datei), text = await erkennen(c, status);
  return { text, blob: await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.82)), typ: 'jpg' };
}

export async function zeigen(puffer, typ, ziel) {
  if (typ === 'jpg') return ziel.append(await fotoLesen(new Blob([puffer], { type: 'image/jpeg' })));
  const pdf = await pdfOeffnen(puffer);
  for (let n = 1; n <= pdf.numPages; n++) ziel.append(await seite(pdf, n, 1400));
}
