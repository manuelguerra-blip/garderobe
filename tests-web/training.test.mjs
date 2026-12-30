import test from 'node:test';
import assert from 'node:assert/strict';
import { UEBUNGEN, MUSKELN, PLAENE } from '../docs/training/js/uebungen.js';
import { Tag, maximum, rekorde, form, laune, punkte, serie, garminZaehlt, verlauf, sportart, volumen } from '../docs/training/js/logik.js';

const satz = (kg, wdh, ok = true) => ({ kg, wdh, ok });
let nr = 0;
const training = (datum, uebungen) => ({ id: `t${++nr}`, name: 'T', datum, start: Tag.datum(datum).getTime() + nr, ende: 0, uebungen: Object.entries(uebungen).map(([u, saetze]) => ({ u, saetze })) });
const drei = (kg = 50, wdh = 10) => [satz(kg, wdh), satz(kg, wdh), satz(kg, wdh)];
const garmin = (start, typ, dauer_min) => ({ start: `${start} 18:00:00`, typ, dauer_min });

test('Alle Übungen und Pläne sind gültig', () => {
  for (const u of Object.values(UEBUNGEN)) for (const m of [u.haupt, ...u.neben]) assert.ok(MUSKELN[m], `${u.name}: ${m}`);
  for (const p of PLAENE) for (const u of p.uebungen) assert.ok(UEBUNGEN[u], u);
});
test('Maximum nach Epley', () => {
  assert.equal(maximum(satz(100, 1)), 100);
  assert.equal(Math.round(maximum(satz(60, 10))), 80);
  assert.equal(maximum(satz(null, 10)), 0);
});
test('Rekorde: das erste Mal zählt nicht, gleich viel zählt nicht, mehr zählt', () => {
  const a = training('2026-12-01', { bankdruecken: drei(50) }), b = training('2026-12-03', { bankdruecken: drei(50) }), c = training('2026-12-05', { bankdruecken: drei(55) });
  const r = rekorde([c, a, b], []);
  assert.deepEqual([r[a.id], r[b.id], r[c.id]], [[], [], ['bankdruecken']]);
});
test('Der Kater wächst nur an den trainierten Stellen', () => {
  const f = form([training('2026-12-20', { bankdruecken: drei() })], [], [], '2026-12-20');
  assert.ok(f.brust > f.trizeps && f.trizeps > 0);
  assert.equal(f.beine, 0);
});
test('Er baut sanft ab und nie unter null', () => {
  const t = Array.from({ length: 12 }, (_, k) => training(Tag.plus('2026-12-01', -k * 3), { bankdruecken: [...drei(), ...drei()] })), an = d => form(t, [], [], d).brust;
  assert.ok(an('2026-12-01') > 85);
  assert.ok(an('2026-12-01') - an('2026-12-08') < 10);
  assert.ok(an('2027-01-05') < an('2026-12-08') - 20);
  assert.ok(an('2027-06-01') >= 0);
});
test('Nicht abgehakte und aufgewärmte Sätze geben keine Form', () => {
  assert.equal(form([training('2026-12-20', { bankdruecken: [satz(50, 10, false), { ...satz(20, 10), warm: true }] })], [], [], '2026-12-20').brust, 0);
});
test('Garmin: Velo stärkt die Beine, Krafttraining zählt nicht doppelt', () => {
  assert.ok(form([], [garmin('2026-12-20', 'indoor_cycling', 40)], [], '2026-12-20').beine > 15);
  const t = [training('2026-12-20', { bankdruecken: drei() })];
  assert.equal(garminZaehlt(garmin('2026-12-20', 'strength_training', 60), t), false);
  assert.equal(garminZaehlt(garmin('2026-12-21', 'strength_training', 60), t), true);
  assert.equal(sportart('breathwork'), null);
});
test('Laune nach Pausentagen', () => {
  const t = [training('2026-12-10', { plank: [{ sek: 60, ok: true }] })];
  assert.deepEqual(['2026-12-14', '2026-12-15', '2026-12-20'].map(d => laune(t, [], d)), ['fit', 'muede', 'schlaeft']);
});
test('Wochenpunkte haben Obergrenzen', () => {
  const t = Array.from({ length: 7 }, (_, k) => training(Tag.plus('2026-12-21', k), { bankdruecken: Array.from({ length: 20 }, () => satz(50 + k * 5, 10)) }));
  const p = punkte(t, [garmin('2026-12-22', 'running', 600)], [], '2026-12-21');
  assert.equal(p.summe, 150);
  assert.equal(punkte(t, [], [], '2026-12-14').summe, 0);
});
test('Serie zählt Wochen in Folge, die laufende Woche bricht sie nicht', () => {
  const tage = ['2026-12-07', '2026-12-09', '2026-12-14', '2026-12-16', '2026-12-28'];
  const t = tage.map(d => training(d, { bankdruecken: drei() }));
  assert.equal(serie(t, [], 2, '2026-12-22'), 2);
  assert.equal(serie(t, [], 2, '2026-12-30'), 0);
});
test('Verlauf und Volumen zählen nur abgehakte Sätze', () => {
  const t = training('2026-12-20', { bankdruecken: [satz(50, 10), satz(50, 10, false)] });
  assert.equal(volumen(t), 500);
  assert.equal(verlauf([t], 'bankdruecken')[0].saetze.length, 1);
});
