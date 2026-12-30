import test from 'node:test';
import assert from 'node:assert/strict';
import { UEBUNGEN, MUSKELN, PLAENE } from '../docs/training/js/uebungen.js';
import { zeile as zeileVon, Tag, maximum, rekorde, form, laune, punkte, serie, garminZaehlt, verlauf, sportart, volumen } from '../docs/training/js/logik.js';

const satz = (kg, wdh, ok = true) => ({ kg, wdh, ok });
let nr = 0;
const training = (datum, uebungen) => ({ id: `t${++nr}`, name: 'T', datum, start: Tag.datum(datum).getTime() + nr, ende: 0, uebungen: Object.entries(uebungen).map(([u, saetze]) => ({ u, saetze })) });
const drei = (kg = 50, wdh = 10) => [satz(kg, wdh), satz(kg, wdh), satz(kg, wdh)];
const garmin = (start, typ, dauer_min) => ({ start: `${start} 18:00:00`, typ, dauer_min });

test('Alle Übungen und Pläne sind gültig', () => {
  for (const u of Object.values(UEBUNGEN)) for (const m of [u.haupt, ...u.neben]) assert.ok(MUSKELN[m], `${u.name}: ${m}`);
  for (const p of PLAENE) for (const u of p.uebungen) assert.ok(UEBUNGEN[zeileVon(u).u], String(u));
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

const { vorgabe, vorschlag, zeile, minuten } = await import('../docs/training/js/logik.js');
const Z = { u: 'hipthrust', s: 3, von: 8, bis: 12, pause: 120 }, HT = UEBUNGEN.hipthrust, tag = '2026-12-30';
const letzte = (datum, ...s) => ({ datum, saetze: s.map(([kg, wdh]) => satz(kg, wdh)) });
test('Vorgabe: erst Wiederholungen, dann Gewicht', () => {
  assert.deepEqual([65, 11], (({ kg, wdh }) => [kg, wdh])(vorgabe(HT, Z, letzte('2026-12-27', [65, 12], [65, 11], [65, 10]), 0, { tag })));
  assert.deepEqual([70, 8], (({ kg, wdh }) => [kg, wdh])(vorgabe(HT, Z, letzte('2026-12-27', [65, 12], [65, 12], [65, 12]), 0, { tag })));
  assert.equal(vorgabe(HT, Z, letzte('2026-12-27', [65, 12], [65, 12]), 0, { tag }).kg, 65);
});
test('Vorgabe: leichter nach Pause, bei tiefer Energie und beim Einstieg', () => {
  const v = letzte('2026-11-27', [65, 12], [65, 12], [65, 12]);
  assert.equal(vorgabe(HT, Z, v, 0, { tag }).kg, 57.5);
  assert.ok(vorgabe(HT, Z, letzte('2026-12-27', [65, 12], [65, 12], [65, 12]), 0, { tag, leicht: true }).kg < 65);
  assert.equal(vorgabe(HT, Z, null, 65, { tag }).kg, 57.5);
  assert.equal(vorgabe(HT, Z, null, 0, { tag }).kg, undefined);
});
test('Kein Plan enthält Kreuzheben, Hip Thrust und Pull-Through sind immer in G', () => {
  for (const p of PLAENE) for (const z of p.uebungen) assert.ok(!['rdl', 'kreuzheben'].includes(zeile(z).u));
  const g = PLAENE.find(p => p.id === 'g').uebungen.map(z => zeile(z).u);
  assert.ok(g.includes('hipthrust') && g.includes('pullthrough'));
});
test('Vorschlag: was gestern dran war, ruht. Kurze Zeit gibt kürzeres Training', () => {
  const plan = id => PLAENE.find(p => p.id === id).uebungen.map(zeile), mach = (id, d) => training(d, Object.fromEntries(plan(id).map(z => [z.u, drei()])));
  const o = { tag };
  for (const id of ['g', 'p', 'f']) assert.notEqual(vorschlag(PLAENE, [mach(id, '2026-12-29')], [], [], o).plan.id, id);
  const dreiTage = [mach('g', '2026-12-25'), mach('p', '2026-12-27'), mach('f', '2026-12-29')];
  assert.equal(vorschlag(PLAENE, dreiTage, [], [], o).plan.id === 'f', false);
  for (const zeit of [30, 45, 60]) for (const e of ['voll', 'tief']) assert.ok(minuten(vorschlag(PLAENE, [], [], [], { ...o, zeit, energie: e }).plan) <= zeit + 3, `${zeit} ${e}`);
  assert.ok(vorschlag(PLAENE, [], [], [], { ...o, zeit: 30 }).plan.uebungen.length >= 3);
  assert.equal(vorschlag(PLAENE, [], [], [], { ...o, energie: 'leer' }).plan.id, 'becken');
  assert.equal(vorschlag(PLAENE, [], [], [], { ...o, ort: 'daheim' }).plan.id, 'zuhause');
});
test('Becken-Routine: kein Trainingstag, Beckenkippen kein Muskelreiz', () => {
  const t = { ...training('2026-12-29', { beckenkippen: [{ wdh: 12, ok: true }], glutebridge: [{ wdh: 12, ok: true }] }), kurz: true };
  const p = punkte([t], [], [], '2026-12-28');
  assert.equal(p.tage, 0);
  assert.equal(p.summe, 1);
  assert.equal(laune([t], [], tag), 'fit');
});
