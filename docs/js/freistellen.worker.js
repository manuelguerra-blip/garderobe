// Freistell-KI in einem eigenen Prozess, damit die App flüssig bleibt.
import * as ort from '../vendor/ort.wasm.min.mjs';

ort.env.wasm.wasmPaths = new URL('../vendor/', import.meta.url).href;
ort.env.wasm.numThreads = 1;
let sitzung;

async function modell() {
  const antwort = await fetch(new URL('../modell/freistellen.onnx', import.meta.url));
  if (!antwort.ok) throw new Error('Modell nicht erreichbar');
  const gesamt = +antwort.headers.get('content-length') || 44342436, teile = [];
  let da = 0, letzte = -1;
  const leser = antwort.body.getReader();
  for (;;) {
    const { done, value } = await leser.read();
    if (done) break;
    teile.push(value);
    da += value.length;
    const p = Math.min(100, Math.round(da / gesamt * 100));
    if (p !== letzte) postMessage({ laden: letzte = p });
  }
  const alles = new Uint8Array(da);
  let o = 0;
  for (const t of teile) { alles.set(t, o); o += t.length; }
  return ort.InferenceSession.create(alles, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
}

onmessage = async ({ data }) => {
  try {
    sitzung ??= modell().catch(e => { sitzung = undefined; throw e; });
    const s = await sitzung;
    postMessage({ rechnen: true });
    const n = 1024, px = data.pixel, ein = new Float32Array(3 * n * n);
    for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) ein[c * n * n + i] = (px[i * 4 + c] - 128) / 256;
    const aus = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', ein, [1, 3, n, n]) });
    const w = aus[s.outputNames[0]].data, maske = new Uint8ClampedArray(n * n);
    for (let i = 0; i < maske.length; i++) maske[i] = w[i] * 255;
    postMessage({ maske }, [maske.buffer]);
  } catch (e) {
    postMessage({ fehler: String(e?.message || e) });
  }
};
