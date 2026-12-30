import test from 'node:test';
import assert from 'node:assert/strict';
import { berater, kofferPlanen, farbname, neutral, Tag, ARTEN, bereich } from '../docs/js/logik.js';
import { tage } from '../docs/js/wetter.js';

const F = { weiss: '#f5f5f2', navy: '#1a2447', gruen: '#145938', rot: '#bf1f24', grau: '#808080' };
const w = (t, x = {}) => ({ tag: '2026-12-30', tMin: t - 3, tMax: t + 3, gMin: t - 3, gMax: t + 3, regen: 0, wind: 5, uv: 0, code: 1, ...x });
const schrank = 'tshirt weiss,tshirt navy,tshirt gruen,tshirt rot,hemd weiss,langarm grau,pullover gruen,pullover grau,hoodie rot,winterjacke navy,regenjacke gruen,leichteJacke grau,jeans navy,chino grau,jeans grau,shorts navy,sneaker weiss,stiefel navy,muetze grau,cap navy'
  .split(',').map((z, i) => { const [art, f] = z.split(' '); return { id: `t${i}`, art, farbe: F[f], muster: 'uni', waerme: ARTEN[art][2], regenfest: art === 'regenjacke', anlaesse: ['arbeit', 'freizeit'], getragen: [] }; });
const teil = id => schrank.find(t => t.id === id);
const los = (wetter, x = {}) => berater({ teile: schrank, wetter, anlass: 'arbeit', ...x }).vorschlaege();
const arten = o => o.teile.map(id => teil(id).art);

test('drei verschiedene Vorschläge', () => {
  const o = los(w(8));
  assert.deepEqual(o.map(x => x.stufe), ['schlicht', 'modisch', 'mutig']);
  assert.equal(new Set(o.map(x => x.teile[0])).size, 3);
});
test('Kälte: Winterjacke und Mütze, keine Shorts', () => los(w(-3)).forEach(o => {
  assert(arten(o).includes('winterjacke')); assert(arten(o).includes('muetze')); assert(!arten(o).includes('shorts'));
}));
test('Hitze: keine Jacke, Cap gegen Sonne', () => los(w(29, { uv: 7 }), { anlass: 'freizeit' }).forEach(o => {
  const b = o.teile.map(id => bereich(teil(id)));
  assert(!b.includes('jacke')); assert(!b.includes('warm')); assert(arten(o).includes('cap'));
}));
test('Regen: Regenjacke', () => assert(arten(los(w(13, { regen: 90, code: 61 }))[0]).includes('regenjacke')));
test('Getragenes pausiert', () => {
  const erstes = los(w(8))[0].teile[0], s = schrank.map(t => t.id === erstes ? { ...t, getragen: ['2026-12-29'] } : t);
  assert.notEqual(los(w(8), { teile: s })[0].teile[0], erstes);
});
test('Leerer Schrank', () => assert.deepEqual(los(w(8), { teile: [] }), []));
test('Koffer: fünf Tage, ein Paar Schuhe', () => {
  const r = kofferPlanen({ teile: schrank, wetter: Tag.liste('2027-01-04', '2027-01-08').map(tag => w(6, { tag })), anlass: 'freizeit' });
  assert.equal(r.plan.length, 5);
  assert.equal(r.liste.filter(p => p.teil && bereich(teil(p.teil)) === 'schuhe').length, 1);
});
test('Farben und Tage', () => {
  assert.equal(farbname(F.weiss), 'Weiss'); assert.equal(farbname(F.navy), 'Dunkelblau'); assert(neutral(F.navy)); assert(!neutral(F.rot));
  assert.equal(Tag.plus('2026-12-31', 1), '2027-01-01'); assert.equal(Tag.abstand('2026-03-28', '2026-03-30'), 2);
});
test('Wetterstunden werden zum Tag', () => {
  const time = Array.from({ length: 24 }, (_, h) => `2026-12-30T${String(h).padStart(2, '0')}:00`), v = f => time.map((_, h) => f(h));
  const [t] = tage({ time, temperature_2m: v(h => h), apparent_temperature: v(h => h - 2), weather_code: v(h => h > 16 ? 61 : 2), precipitation_probability: v(h => h > 16 ? 80 : null) });
  assert.equal(t.tMin, 7); assert.equal(t.tMax, 21); assert.equal(t.regen, 80); assert.equal(t.code, 61);
});
test('Schnell genug mit 160 Teilen', () => {
  const viele = Array.from({ length: 8 }, (_, n) => schrank.map(t => ({ ...t, id: `${t.id}-${n}` }))).flat(), s = performance.now();
  los(w(8), { teile: viele });
  assert(performance.now() - s < 500);
});
