import { UEBUNGEN, MUSKELN, PLAENE, ALTEPLAENE, HINWEIS } from './uebungen.js';
import { Tag, uebung as uebungVon, fertig, wert, besterSatz, satzText, EINHEIT, zahl, volumen, verlauf, rekorde, form, rang, laune, punkte, serie, abzeichen, garminZaehlt, zeile, zielText, vorgabe, minuten, vorschlag } from './logik.js';
import { kater } from './kater.js';
import { holen, setzen, Sicherung } from './speicher.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, z => `&#${z.charCodeAt(0)};`);
const LEER = () => ({ v: 1, trainings: [], plaene: null, eigene: [], laufend: null, einst: { ziel: 3, pause: 90 } });
const P = {
  kater: '<path d="M5 10V4l4 3a9 9 0 0 1 6 0l4-3v6a7.500 7.500 0 1 1-14 0zM9 12.500v.5M15 12.500v.5M11 16l1 .7 1-.7"/>', training: '<path d="M3 9.500v5M6 7v10M18 7v10M21 9.500v5M6 12h12"/>',
  verlauf: '<path d="M4 4v16h16M8 15l3.500-4 3 2.500L19 8"/>', mehr: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  zu: '<path d="m6 6 12 12M18 6 6 18"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', wenden: '<path d="M4 9a8 8 0 0 1 14-2l2 2M20 4v5h-5M20 15a8 8 0 0 1-14 2l-2-2M4 20v-5h5"/>',
  punkte: '<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3"/>', plus: '<path d="M12 5v14M5 12h14"/>', zurueck: '<path d="m14.500 5-7 7 7 7"/>'
};
const i = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

let D = LEER(), G = { aktivitaeten: [], tage: [] }, sich = null, ansicht = 'kater', hinten = false, zeigeUebung = null, zeigeTraining = null, liste = 'trainings';
let sichFehler = null, sichLaeuft = false, uhr, schreibt = Promise.resolve();
const U = id => uebungVon(id, D.eigene), plaene = () => [...(D.plaene || []).filter(p => !ALTEPLAENE.includes(p.id)).map(p => ({ gruppe: 'Eigene Pläne', ...p })), ...PLAENE].filter(p => !D.aus?.includes(p.id));
// Sätze und Wiederholungen aus dem Programm, auch wenn eine Übung einzeln dazukommt
const ZIELE = {}; PLAENE.forEach(p => p.uebungen.map(zeile).forEach(z => { ZIELE[z.u] ??= z; }));
const istIos = /iPhone|iPad/.test(navigator.userAgent), alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function merken() {
  const stand = structuredClone(D);
  schreibt = schreibt.then(() => setzen('daten', stand)).catch(() => melden('Speichern nicht möglich. Ist auf dem iPhone noch Platz frei?'));
  if (!sich) return;
  sich.offen = true;
  setzen('sicherung', sich);
  clearTimeout(uhr);
  uhr = setTimeout(() => sichern(), 8000);
}

// ---------- Sicherung und Garmin ----------
async function sichern(erzwingen) {
  if (!sich || sichLaeuft) return;
  sichLaeuft = true;
  clearTimeout(uhr);
  const stand = structuredClone(D), vorher = JSON.stringify(D);
  try { await new Sicherung(sich).sichern(stand, erzwingen); sichFehler = null; } catch (e) { sichFehler = e; sich.offen = true; await setzen('sicherung', sich); }
  sichLaeuft = false;
  sichZeigen();
  if (!sichFehler && JSON.stringify(D) !== vorher) merken();
}
const sichStatus = () => sichLaeuft ? 'Wird gesichert' : sichFehler ? sichFehler.message : sich?.offen ? 'Neue Trainings werden gleich gesichert.'
  : sich?.zuletzt ? `Zuletzt gesichert: ${new Date(sich.zuletzt).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Noch nicht gesichert';
function sichZeigen() {
  const e = $('#sichstatus');
  if (!e) return;
  e.textContent = sichStatus();
  e.className = sichFehler ? 'fehler' : 'leise';
  $('#konflikt').hidden = sichFehler?.art !== 'konflikt';
}
async function uebernehmen(daten) {
  if (!Array.isArray(daten?.trainings)) throw new Error('Diese Datei ist keine Sicherung von Muskelkater.');
  const l = LEER();
  D = { ...l, ...daten, einst: { ...l.einst, ...daten.einst } };
  await setzen('daten', structuredClone(D));
}
async function zurueckholen() {
  const r = await new Sicherung(sich).laden();
  if (!r) return;
  await uebernehmen(r.daten);
  Object.assign(sich, { sha: r.sha, zuletzt: Date.now(), offen: false });
  await setzen('sicherung', sich);
  sichFehler = null;
}
// Nur bekannte Felder übernehmen, Werte prüfen
async function garminUebernehmen(j) {
  if (!Array.isArray(j?.aktivitaeten)) throw new Error('Diese Datei enthält keine Garmin-Daten.');
  const z = v => Number.isFinite(+v) && v != null ? +v : null;
  G = {
    stand: j.stand || null,
    aktivitaeten: j.aktivitaeten.filter(a => /^\d{4}-\d{2}-\d{2}/.test(a.start)).map(a => ({ id: a.id, name: String(a.name || '').replace(/\u200b/g, ''), typ: String(a.typ || ''), start: a.start, dauer_min: z(a.dauer_min) || 0, distanz_km: z(a.distanz_km), hf_avg: z(a.hf_avg), kalorien: z(a.kalorien) })),
    startwerte: Object.fromEntries(Object.entries(j.startwerte || {}).filter(([k, v]) => UEBUNGEN[k] && z(v) > 0).map(([k, v]) => [k, +v])),
    tage: (j.tage || []).filter(t => /^\d{4}-\d{2}-\d{2}$/.test(t.datum)).map(t => ({ datum: t.datum, schritte: z(t.schritte), ruhepuls: z(t.ruhepuls), schlaf_h: z(t.schlaf_h), bb_max: z(t.bb_max) }))
  };
  await setzen('garmin', G);
}
async function garminHolen() {
  if (!sich) return;
  try {
    const j = await new Sicherung(sich).garmin();
    if (j && j.stand !== G.stand) { await garminUebernehmen(j); if (ansicht !== 'training' && !blatt.open) zeichnen(); }
  } catch { /* beim nächsten Öffnen erneut */ }
}

// ---------- Helfer ----------
let mUhr;
function melden(t) { const m = $('#meldung'); m.textContent = t; m.classList.add('da'); clearTimeout(mUhr); mUhr = setTimeout(() => m.classList.remove('da'), 3200); }
const blatt = $('#blatt');
function oeffnen(kopf, inhalt) {
  blatt.innerHTML = `<div class="blattkopf"><h2 id="blatttitel">${esc(kopf)}</h2><button class="rund" data-a="zu" aria-label="Schliessen">${i('zu')}</button></div><div class="blattinhalt">${inhalt}</div>`;
  blatt.setAttribute('aria-labelledby', 'blatttitel');
  if (!blatt.open) blatt.showModal();
  blatt.scrollTop = 0;
}
const druck = (an, attr, text, k = 'chip') => `<button class="${k}" aria-pressed="${!!an}" ${attr}>${text}</button>`;
const fragen = (kopf, text, knopf, aktion, v = '') => oeffnen(kopf, `<p style="margin-bottom:20px">${text}</p><button class="knopf" data-a="${aktion}" data-v="${v}">${knopf}</button><button class="knopf zweit" data-a="zu">Abbrechen</button>`);
const dauer = t => { const m = Math.max(1, Math.round((t.ende - t.start) / 6e4)); return m < 60 ? `${m} Min.` : `${Math.floor(m / 60)} Std. ${m % 60 ? `${m % 60} Min.` : ''}`; };
const masse = (text, rechts, p) => `<div class="mass"><span>${text}</span><span>${rechts}</span><div class="leiste"><i style="width:${Math.max(p > 0 ? 2 : 0, Math.min(100, p))}%"></i></div></div>`;

// Linien- oder Balkendiagramm für eine Reihe. Antippen zeigt den Wert.
function diagramm(daten, { balken = false, einheit = '' } = {}) {
  const B = 340, H = 170, l = 38, r = 12, o = 26, u = 24, w = daten.map(d => d.y), hoch = Math.max(...w), tief = balken ? 0 : Math.min(...w);
  const luft = balken ? 0 : Math.max((hoch - tief) * 0.15, hoch * 0.03, 1), roh = (hoch + luft - Math.max(0, tief - luft)) / 3 || 1, zehner = 10 ** Math.floor(Math.log10(roh)), schritt = [1, 2, 2.5, 5, 10].find(x => x * zehner >= roh) * zehner;
  const min = Math.floor(Math.max(0, tief - luft) / schritt) * schritt, max = Math.max(min + schritt, Math.ceil((hoch + luft) / schritt) * schritt);
  const y = v => H - u - (v - min) / (max - min) * (H - o - u), n = daten.length, x = k => balken ? l + (k + 0.5) * (B - l - r) / n : n === 1 ? (l + B - r) / 2 : l + 6 + k * (B - l - r - 12) / (n - 1);
  const linien = []; for (let v = min; v <= max + schritt / 2; v += schritt) linien.push(`<path d="M${l} ${y(v)}H${B - r}" stroke="var(--linie)"/><text x="${l - 7}" y="${y(v) + 4}" text-anchor="end">${zahl(v)}</text>`);
  const bb = Math.min(24, (B - l - r) / n - 6);
  const marken = balken ? daten.map((d, k) => { const h = y(min) - y(d.y); return h > 0 ? `<path d="M${x(k) - bb / 2} ${y(min)}v${-Math.max(0, h - 4)}q0 -4 4 -4h${bb - 8}q4 0 4 4v${Math.max(0, h - 4)}z" fill="var(--teal)" opacity="${k === n - 1 ? 1 : 0.6}"/>` : ''; }).join('')
    : `<path d="${daten.map((d, k) => `${k ? 'L' : 'M'}${x(k)} ${y(d.y)}`).join('')}" fill="none" stroke="var(--teal)" stroke-width="2" stroke-linejoin="round"/>` + daten.map((d, k) => n <= 14 || k === n - 1 ? `<circle cx="${x(k)}" cy="${y(d.y)}" r="4.500" fill="var(--teal)" stroke="var(--flaeche)" stroke-width="2"/>` : '').join('');
  const zeige = [...new Set(balken ? [0, Math.floor((n - 1) / 2), n - 1] : n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, n - 1])];
  return `<div class="diagramm" data-punkte='${esc(JSON.stringify(daten.map((d, k) => [x(k) / B, `${zahl(d.y)}${einheit && ` ${einheit}`}`, d.text])))}'><svg viewBox="0 0 ${B} ${H}" role="img" aria-label="Verlauf, letzter Wert ${zahl(w.at(-1))} ${einheit}">${linien.join('')}${marken}${zeige.map(k => `<text x="${x(k)}" y="${H - 5}" text-anchor="${k === 0 && !balken && n > 1 ? 'start' : k === n - 1 && !balken && n > 1 ? 'end' : 'middle'}">${esc(daten[k].x)}</text>`).join('')}</svg><div class="tipp" hidden></div></div>`;
}
document.addEventListener('pointerdown', tippen); document.addEventListener('pointermove', tippen);
function tippen(e) {
  const d = e.target.closest?.('.diagramm');
  document.querySelectorAll('.tipp').forEach(t => { if (t.parentElement !== d) t.hidden = true; });
  if (!d) return;
  const r = d.getBoundingClientRect(), p = JSON.parse(d.dataset.punkte), wo = (e.clientX - r.left) / r.width, n = p.reduce((a, b) => Math.abs(b[0] - wo) < Math.abs(a[0] - wo) ? b : a), t = d.querySelector('.tipp');
  t.hidden = false;
  t.innerHTML = `<b>${esc(n[1])}</b><br>${esc(n[2])}`;
  t.style.left = `${Math.min(80, Math.max(20, n[0] * 100))}%`;
}

// ---------- Ansichten ----------
const homeHinweis = () => istIos && !alsApp ? '<div class="karte" style="margin-bottom:16px"><b>Zuerst auf den Home-Bildschirm legen</b><p class="klein leise">Tippe in Safari auf «Teilen» und dann auf «Zum Home-Bildschirm». Öffne die App danach immer dort. Trainings, die du hier im Browser erfasst, erscheinen dort nicht.</p></div>' : '';
const trainingZeile = (t, pr) => `<button class="zeile" data-a="training" data-v="${t.id}"><span><b>${esc(t.name)}</b><br><span class="leise klein">${esc(Tag.lang(t.datum))}, ${dauer(t)}</span></span><span class="rechts">${volumen(t) ? `${zahl(volumen(t), 0)} kg` : `${t.uebungen.reduce((a, e) => a + fertig(e).length, 0)} Sätze`}${pr?.length ? `<br><span class="marke">${pr.length} ${pr.length === 1 ? 'Bestwert' : 'Bestwerte'}</span>` : ''}</span></button>`;

const SEITEN = {
  kater() {
    const f = form(D.trainings, G.aktivitaeten, D.eigene), l = laune(D.trainings, G.aktivitaeten), r = rang(f), p = punkte(D.trainings, G.aktivitaeten, D.eigene), s = serie(D.trainings, G.aktivitaeten, D.einst.ziel);
    const vor = form(D.trainings, G.aktivitaeten, D.eigene, Tag.plus(Tag.heute(), -7)), tag = [...G.tage].sort((a, b) => a.datum < b.datum ? 1 : -1).find(t => t.schritte > 0 && t.datum < Tag.heute());
    const spruch = !D.trainings.length && !G.aktivitaeten.length ? 'Dein Kater wartet auf das erste Training.' : l === 'fit' ? (r.naechster ? `Noch ${r.fehlt} ${r.fehlt === 1 ? 'Punkt' : 'Punkte'} Form bis ${r.naechster}` : 'Höchster Rang erreicht') : l === 'muede' ? 'Er wird langsam träge. Ein kurzes Training weckt ihn.' : 'Er schläft. Weck ihn mit einem Training.';
    return `${homeHinweis()}<div class="buehne">${kater(f, l, hinten)}<button class="rund" data-a="wenden" aria-label="Kater umdrehen">${i('wenden')}</button></div>
      <div class="rang"><b>${r.name}</b><p class="leise">${spruch}</p></div>
      <button class="knopf" data-a="seite" data-v="training">${D.laufend ? 'Training fortsetzen' : 'Training starten'}</button>
      <section class="block"><h2>Diese Woche</h2><div class="karte"><div class="punkte"><b>${p.summe}</b><span class="leise">von ${p.max} Punkten</span></div>${p.teile.map(([n, ist, pkt, max]) => masse(`${n}: ${ist}`, `${pkt} / ${max}`, pkt / max * 100)).join('')}</div>
        <p class="leise klein" style="margin-top:10px">Ziel: ${p.tage} von ${D.einst.ziel} Trainingstagen${s ? `. Serie: ${s} ${s === 1 ? 'Woche' : 'Wochen'} in Folge` : ''}</p></section>
      <section class="block"><h2>Form der Muskeln</h2><div class="karte" style="padding-top:5px">${Object.entries(MUSKELN).map(([k, n]) => { const d = Math.round(f[k]) - Math.round(vor[k]); return masse(n, `${Math.round(f[k])}${d ? ` (${d > 0 ? '+' : '−'}${Math.abs(d)})` : ''}`, f[k]); }).join('')}</div><p class="leise klein" style="margin-top:10px">In Klammern: Veränderung in 7 Tagen. Ruhetage gehören dazu, eine Woche Pause kostet nur wenig.</p></section>
      ${tag ? `<section class="block"><h2>Garmin, ${esc(Tag.kurz(tag.datum))}</h2><div class="zahlen"><div><b>${zahl(tag.schritte, 0)}</b><span>Schritte</span></div><div><b>${tag.schlaf_h ? zahl(tag.schlaf_h) : '–'} h</b><span>Schlaf</span></div><div><b>${tag.ruhepuls ?? '–'}</b><span>Ruhepuls</span></div></div></section>` : ''}
      <section class="block"><h2>Abzeichen</h2><div class="orden">${abzeichen(D.trainings, G.aktivitaeten, D.eigene, D.einst.ziel).map(a => `<div class="${a.da ? 'da' : ''}"><b>${a.name}</b><span>${a.text}</span>${a.da ? 'Geschafft' : `<div class="leiste"><i style="width:${a.ist / a.soll * 100}%"></i></div>`}</div>`).join('')}</div></section>`;
  },

  training() {
    if (D.laufend) return laufendes();
    const letzte = [...D.trainings].sort((a, b) => b.start - a.start)[0];
    const gruppen = [...new Set(plaene().map(p => p.gruppe))];
    return `<div class="kopf"><h1>Training</h1></div><button class="knopf" data-a="heute">Vorschlag für heute</button><button class="knopf zweit" data-a="start">Leeres Training starten</button>${letzte ? `<button class="knopf zweit" data-a="wieder" data-v="${letzte.id}">Letztes wiederholen: ${esc(letzte.name)}</button>` : ''}
      ${gruppen.map(g => `<section class="block"><h2>${esc(g)}</h2>${plaene().filter(p => p.gruppe === g).map(p => `<button class="zeile" data-a="plan" data-v="${p.id}"><span><b>${esc(p.name)}</b><br><span class="leise klein">${p.uebungen.map(x => esc(U(zeile(x).u).name)).join(', ')}</span></span><span class="rechts leise klein">${minuten(p)} Min.</span></button>`).join('')}</section>`).join('')}`;
  },

  verlauf() {
    if (zeigeUebung) return uebungSeite(zeigeUebung);
    const pr = rekorde(D.trainings, D.eigene), t = [...D.trainings].sort((a, b) => b.start - a.start), m = Tag.montag(Tag.heute());
    const wochen = Array.from({ length: 8 }, (_, k) => { const w = Tag.plus(m, (k - 7) * 7); return { x: Tag.kurz(w), y: punkte(D.trainings, G.aktivitaeten, D.eigene, w).summe, text: `Woche ab ${Tag.kurz(w)}` }; });
    const gemacht = [...new Set(t.flatMap(x => x.uebungen.filter(e => fertig(e).length).map(e => e.u)))], g = G.aktivitaeten.filter(a => garminZaehlt(a, D.trainings));
    const alle = [...t.map(x => [x.start, trainingZeile(x, pr[x.id])]), ...g.map(a => [new Date(a.start.replace(' ', 'T')).getTime(), `<div class="zeile"><span><b>${esc(a.name || a.typ)}</b><br><span class="leise klein">${esc(Tag.lang(a.start.slice(0, 10)))}, Garmin</span></span><span class="rechts">${Math.round(a.dauer_min)} Min.${a.distanz_km > 0.5 ? `<br><span class="leise klein">${zahl(a.distanz_km)} km</span>` : ''}</span></div>`])].sort((a, b) => b[0] - a[0]);
    return `<div class="kopf"><h1>Verlauf</h1></div>${alle.length ? `<h2 style="margin-bottom:10px">Wochenpunkte</h2><div class="karte" style="margin-bottom:22px">${diagramm(wochen, { balken: true, einheit: 'Punkte' })}</div>
      <div class="wahl" role="group" aria-label="Ansicht">${druck(liste === 'trainings', 'data-a="liste" data-v="trainings"', 'Trainings', '')}${druck(liste === 'uebungen', 'data-a="liste" data-v="uebungen"', 'Übungen', '')}</div>${liste === 'trainings' ? alle.slice(0, 80).map(x => x[1]).join('')
        : gemacht.length ? gemacht.map(id => { const v = verlauf(D.trainings, id), u = U(id), b = besterSatz(u, v.flatMap(x => x.saetze)); return `<button class="zeile" data-a="uebung" data-v="${id}"><span><b>${esc(u.name)}</b><br><span class="leise klein">${v.length} Mal, zuletzt ${esc(Tag.kurz(v.at(-1).datum))}</span></span><span class="rechts">${b ? satzText(u, b) : ''}<br><span class="leise klein">Bestwert</span></span></button>`; }).join('') : '<p class="leise">Noch keine Übungen erfasst.</p>'}`
      : '<div class="leer"><h2>Noch kein Training</h2><p>Nach dem ersten Training siehst du hier Verlauf, Vergleiche und Bestwerte.</p><button class="knopf" data-a="seite" data-v="training">Training starten</button></div>'}`;
  },

  mehr() {
    return `<div class="kopf"><h1>Einstellungen</h1></div>
      <label class="feld">Trainingstage pro Woche (Ziel)<select data-c="ziel">${[1, 2, 3, 4, 5, 6].map(n => `<option ${n === D.einst.ziel ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
      <label class="feld">Pause, wenn der Plan keine vorgibt<select data-c="pause">${[[0, 'Kein Timer'], [45, '45 Sekunden'], [60, '1 Minute'], [90, '1½ Minuten'], [120, '2 Minuten'], [180, '3 Minuten']].map(([v, t]) => `<option value="${v}" ${v === D.einst.pause ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <section class="block"><h2>Sicherung</h2>${sich ? `<p id="sichstatus" class="${sichFehler ? 'fehler' : 'leise'}">${esc(sichStatus())}</p><div id="konflikt" ${sichFehler?.art === 'konflikt' ? '' : 'hidden'}><p style="margin:12px 0">Vielleicht hast du die App auch auf einem anderen Gerät benutzt. Welcher Stand soll gelten?</p><button class="knopf" data-a="fern">Stand aus der Sicherung laden</button><button class="knopf zweit" data-a="lokal">Stand von diesem Gerät behalten</button></div>
        <p style="margin-top:14px"><button class="knopf zweit" data-a="jetzt">Jetzt sichern</button><button class="knopf zweit" data-a="verbindung">Verbindung ändern</button></p>` : '<p class="leise" style="margin-bottom:14px">Sichert jedes Training automatisch in deine private GitHub-Ablage. Auf einem neuen iPhone holst du alles zurück.</p><button class="knopf" data-a="verbindung">Automatische Sicherung einrichten</button>'}
        <p style="margin-top:10px"><button class="knopf zweit" data-a="datei">Sicherungsdatei speichern</button><label class="knopf zweit">Sicherungsdatei laden<input type="file" accept=".json,application/json" data-c="datei"></label></p></section>
      <section class="block"><h2>Garmin</h2><p class="leise" style="margin-bottom:14px">${G.aktivitaeten.length ? `${G.aktivitaeten.length} Aktivitäten geladen${G.stand ? `, Stand ${esc(Tag.kurz(G.stand.slice(0, 10)))}` : ''}.` : 'Noch keine Garmin-Daten geladen.'} Velo, Laufen und Tennis zählen für Kater und Punkte mit. Krafttraining von der Uhr zählt nur, wenn du an dem Tag nichts in der App erfasst hast.</p><label class="knopf zweit">Garmin-Datei laden<input type="file" accept=".json,application/json" data-c="garmin"></label></section>
      ${homeHinweis() ? `<section class="block">${homeHinweis()}</section>` : ''}<p class="leise klein" style="margin-top:28px">Die Form des Katers ist ein Spielwert und keine medizinische Messung. Bei Schmerzen pausieren.</p>`;
  }
};

// ---------- Laufendes Training ----------
const vorher = id => verlauf(D.trainings, id).at(-1)?.saetze || [];
function laufendes() {
  const t = D.laufend;
  return `<div class="kopf"><div><h1>${esc(t.name)}</h1><p class="leise" id="zeit"></p></div><button class="rund" data-a="trainingmehr" aria-label="Training bearbeiten">${i('punkte')}</button></div>
    ${t.uebungen.map((e, n) => {
      const u = U(e.u), alt = vorher(e.u), eins = u.art === 'z', b = besterSatz(u, verlauf(D.trainings, e.u).flatMap(v => v.saetze));
      return `<article class="uebung"><header><button data-a="uebung" data-v="${e.u}"><b>${esc(u.name)}</b><span class="leise klein">${e.ziel ? `${zielText(u, e.ziel)}, Pause ${e.ziel.pause} s` : MUSKELN[u.haupt]}${b && !u.sanft ? `. Bestwert ${satzText(u, b)}` : ''}</span></button><button class="rund" data-a="uebungmehr" data-v="${n}" aria-label="${esc(u.name)} bearbeiten">${i('punkte')}</button></header>${HINWEIS[e.u] || e.vor?.grund ? `<p class="klein tippzeile">${[e.vor?.grund, HINWEIS[e.u]].filter(Boolean).map(esc).join(' ')}</p>` : ''}
        <div class="satz titel ${eins ? 'eins' : ''}"><span></span><span>Letztes Mal</span>${eins ? '<span>Sekunden</span>' : `<span>${u.art === 'k' ? '+ kg' : 'kg'}</span><span>Wdh.</span>`}<span></span></div>
        ${e.saetze.map((s, k) => {
          const v = alt[k], w = { ...v, ...e.vor }, feld = (f, platz, m) => `<input data-n="${n}" data-k="${k}" data-f="${f}" inputmode="${m}" value="${s[f] ?? ''}" placeholder="${platz ?? ''}" aria-label="Satz ${k + 1}, ${{ kg: 'Kilogramm', wdh: 'Wiederholungen', sek: 'Sekunden' }[f]}" autocomplete="off">`;
          return `<div class="satz ${eins ? 'eins' : ''} ${s.ok ? 'ok' : ''}"><button data-a="warm" data-v="${n},${k}" aria-label="Satz ${k + 1}${s.warm ? ', Aufwärmsatz' : ''}, antippen zum Wechseln">${s.warm ? 'A' : k + 1}</button><span class="vor">${v ? satzText(u, v) : '–'}</span>${eins ? feld('sek', w.sek, 'numeric') : feld('kg', w.kg ?? (u.art === 'k' ? 0 : ''), 'decimal') + feld('wdh', w.wdh, 'numeric')}<button class="haken" data-a="ok" data-v="${n},${k}" aria-pressed="${!!s.ok}" aria-label="Satz ${k + 1} erledigt">${i('ok')}</button></div>`;
        }).join('')}<button class="dazu" data-a="satz" data-v="${n}">Satz hinzufügen</button></article>`;
    }).join('') || '<p class="leise" style="margin:24px 0">Füge deine erste Übung hinzu.</p>'}
    <button class="knopf zweit" data-a="waehlen">Übung hinzufügen</button><button class="knopf" data-a="fertig">Training beenden</button>`;
}
const neuerSatz = (id, k) => ({ kg: null, wdh: null, sek: null, ok: false, warm: !!vorher(id)[k]?.warm });
function neueUebung(x, leicht) {
  let z = zeile(x);
  if (!z.s && ZIELE[z.u]) z = ZIELE[z.u];
  const id = z.u, n = z.s || Math.max(1, Math.min(8, vorher(id).length || 3)), vor = vorgabe(U(id), z, verlauf(D.trainings, id).filter(v => !v.t.leicht).at(-1), G.startwerte?.[id], { leicht });
  return { u: id, ...(z.s && { ziel: z, vor }), saetze: Array.from({ length: n }, (_, k) => neuerSatz(id, k)) };
}
function starten(name, liste, { kurz, leicht } = {}) {
  D.laufend = { id: crypto.randomUUID(), name, start: Date.now(), ...(kurz && { kurz }), ...(leicht && { leicht }), uebungen: liste.map(x => neueUebung(x, leicht)) };
  ansicht = 'training';
  merken();
  zeichnen(true);
  wach();
}
let sperre;
async function wach() { try { if (D.laufend && document.visibilityState === 'visible') sperre = await navigator.wakeLock?.request('screen'); } catch { /* nicht unterstützt */ } }

// Pausentimer: rechnet mit der Uhrzeit, damit er auch nach einem Appwechsel stimmt
let pauseBis = 0, ton;
function pause(s) { pauseBis = s ? Date.now() + s * 1000 : 0; takt(); }
function piep() {
  try { [0, 0.22].forEach(v => { const o = ton.createOscillator(), g = ton.createGain(); o.connect(g).connect(ton.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.25, ton.currentTime + v); g.gain.exponentialRampToValueAtTime(0.001, ton.currentTime + v + 0.18); o.start(ton.currentTime + v); o.stop(ton.currentTime + v + 0.2); }); } catch { /* ohne Ton */ }
}
function takt() {
  const p = $('#pause'), rest = Math.ceil((pauseBis - Date.now()) / 1000), an = pauseBis && rest > 0 && D.laufend && ansicht === 'training';
  if (pauseBis && rest <= 0) { if (rest > -3) piep(); pauseBis = 0; }
  p.hidden = !an;
  document.body.classList.toggle('pausiert', !!an);
  if (an) {
    if (!p.firstChild) p.innerHTML = '<b></b><button data-a="mehrpause">+15 s</button><button data-a="keinepause">Weiter</button>';
    p.firstChild.innerHTML = `${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')}<small>Pause</small>`;
  }
  const z = $('#zeit');
  if (z && D.laufend) { const m = Math.floor((Date.now() - D.laufend.start) / 6e4); z.textContent = `Seit ${m} ${m === 1 ? 'Minute' : 'Minuten'}`; }
}
setInterval(takt, 500);

// ---------- Übung im Detail ----------
function uebungSeite(id) {
  const u = U(id), v = verlauf(D.trainings, id), daten = v.map(x => ({ x: Tag.kurz(x.datum), y: wert(u, besterSatz(u, x.saetze) || {}), text: `${satzText(u, besterSatz(u, x.saetze) || x.saetze[0])}, ${Tag.kurz(x.datum)}` })).filter(d => d.y > 0).slice(-30);
  const erst = daten[0]?.y, jetzt = daten.at(-1)?.y, p = erst ? Math.round((jetzt / erst - 1) * 100) : 0;
  return `<div class="kopf"><button class="rund" data-a="uebungzu" aria-label="Zurück">${i('zurueck')}</button><h2 style="flex:1">${esc(u.name)}</h2></div><p class="leise" style="margin-bottom:16px">${[u.haupt, ...u.neben].map(m => MUSKELN[m]).join(', ')}</p>${HINWEIS[id] ? `<p style="margin-bottom:18px">${esc(HINWEIS[id])}</p>` : ''}
    ${daten.length ? `<h2 style="margin-bottom:4px">${{ g: 'Geschätztes Maximum', k: 'Beste Wiederholungen', z: 'Längste Zeit' }[u.art]}</h2><p class="leise klein" style="margin-bottom:10px">${daten.length > 1 ? `${p >= 0 ? '+' : '−'}${Math.abs(p)} % seit ${esc(daten[0].x.replace(/\.$/, ''))}. ` : ''}${u.art === 'g' ? 'Berechnet aus Gewicht und Wiederholungen, damit verschiedene Sätze vergleichbar sind.' : u.art === 'k' ? 'Zusatzgewicht zählt mit.' : ''}</p>
    <div class="karte">${diagramm(daten, { einheit: EINHEIT[u.art] })}</div><section class="block"><h2>Alle Einheiten</h2>${[...v].reverse().map(x => `<div class="zeile"><span>${esc(Tag.lang(x.datum))}</span><span class="rechts">${x.saetze.map(s => satzText(u, s)).join('<br>')}</span></div>`).join('')}</section>` : '<p class="leise">Noch keine Werte. Nach dem ersten Training erscheint hier dein Verlauf.</p>'}`;
}

function zeichnen(nachOben) {
  const s = $('#seite'), y = scrollY;
  s.innerHTML = SEITEN[ansicht]();
  $('#leiste').innerHTML = [['kater', 'Kater'], ['training', 'Training'], ['verlauf', 'Verlauf'], ['mehr', 'Einstellungen']].map(([k, v]) => `<button data-a="seite" data-v="${k}" ${k === ansicht ? 'aria-current="page"' : ''}>${i(k)}${v}</button>`).join('');
  scrollTo(0, nachOben ? 0 : y);
  takt();
}

// ---------- Übung wählen ----------
let wahlFilter = '', wahlSuche = '';
function waehlen() {
  const f = wahlSuche.toLowerCase(), l = [...D.eigene, ...Object.values(UEBUNGEN)].filter(u => (!wahlFilter || u.haupt === wahlFilter) && u.name.toLowerCase().includes(f)), zuletzt = [...new Set([...D.trainings].reverse().flatMap(t => t.uebungen.map(e => e.u)))];
  l.sort((a, b) => (zuletzt.indexOf(a.id) + 1 || 999) - (zuletzt.indexOf(b.id) + 1 || 999) || a.name.localeCompare(b.name, 'de'));
  return l.map(u => `<button class="zeile" data-a="dazu" data-v="${u.id}"><span><b>${esc(u.name)}</b><br><span class="leise klein">${MUSKELN[u.haupt]}</span></span></button>`).join('') + `<button class="knopf zweit" style="margin-top:16px" data-a="eigene">Eigene Übung anlegen</button>`;
}
const chips = () => druck(!wahlFilter, 'data-a="wfilter" data-v=""', 'Alle') + Object.entries(MUSKELN).map(([k, v]) => druck(wahlFilter === k, `data-a="wfilter" data-v="${k}"`, v)).join('');

function verbindung() {
  const user = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '', repo = sich?.repo || (user ? `${user}/fitness-daten` : '');
  oeffnen('Automatische Sicherung', `<ol><li><a href="https://github.com/new?name=fitness-daten&visibility=private" target="_blank" rel="noopener">Neue Ablage erstellen</a>: Name <b>fitness-daten</b>, unbedingt <b>Private</b> wählen.</li>
    <li><a href="https://github.com/settings/personal-access-tokens/new?name=Muskelkater&description=Fitness-App&contents=write" target="_blank" rel="noopener">Schlüssel erstellen</a>: bei «Repository access» <b>Only select repositories</b> und <b>fitness-daten</b> wählen. Bei «Permissions» muss <b>Contents: Read and write</b> stehen. Als Ablaufdatum das längste wählen.</li><li>Den Schlüssel kopieren und hier einsetzen.</li></ol>
    <label class="feld">Ablage<input id="srepo" value="${esc(repo)}" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="name/fitness-daten"></label><label class="feld">Schlüssel<input id="stoken" type="password" autocomplete="off" placeholder="github_pat_…"></label>
    <p class="leise klein" style="margin-bottom:14px">Der Schlüssel bleibt auf diesem Gerät und gilt nur für diese eine Ablage.</p><p id="sinfo" class="fehler" role="status" style="margin-bottom:12px"></p><button class="knopf" data-a="verbinden">Verbinden</button>${sich ? '<button class="knopf weg" data-a="trennen">Verbindung auf diesem Gerät entfernen</button>' : ''}`);
}
async function verbinden(b) {
  const repo = $('#srepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), gleich = sich?.repo === repo ? sich : null, token = $('#stoken').value.trim() || gleich?.token || '';
  const sage = (t, f = true) => { const e = $('#sinfo'); if (e) { e.textContent = t; e.className = f ? 'fehler' : 'leise'; } };
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return sage('Der Name der Ablage braucht die Form name/fitness-daten.');
  if (!token) return sage('Bitte setze den Schlüssel ein.');
  b.disabled = true;
  sage('Verbindung wird geprüft', false);
  const vorher = sich, probe = { repo, token, sha: gleich?.sha || null, zuletzt: gleich?.zuletzt || null, offen: true };
  try {
    const s = new Sicherung(probe);
    await s.pruefen();
    const fern = await s.hatStand();
    sich = probe;
    sichFehler = null;
    if (fern && !D.trainings.length && !D.laufend) { await zurueckholen(); melden(`${D.trainings.length} Trainings zurückgeholt`); } else { await setzen('sicherung', sich); await sichern(); }
    await garminHolen();
    blatt.close();
    zeichnen(true);
  } catch (e) { sich = vorher; b.disabled = false; sage(e.message); }
}

// ---------- Plan und Vorschlag ----------
let gewaehlt = null;
const heute = { energie: 'normal', zeit: 60, ort: 'studio' };
function planZeigen(plan, r = {}) {
  gewaehlt = { plan, leicht: r.leicht };
  oeffnen(plan.name, `${r.grund ? `<p style="margin-bottom:10px">${esc(r.grund)}</p>` : ''}<p class="leise klein" style="margin-bottom:8px">Etwa ${minuten(plan)} Minuten. ${plan.kurz ? 'Ruhig atmen, nichts darf schmerzen.' : 'Zuerst 5 Minuten locker aufwärmen. Vor der ersten schweren Übung 1 bis 2 leichte Sätze machen.'}</p>${plan.uebungen.map(x => {
    const e = neueUebung(x, r.leicht), u = U(e.u), v = e.vor || {};
    return `<div class="zeile"><span><b>${esc(u.name)}</b><br><span class="leise klein">${e.ziel ? `Pause ${e.ziel.pause} s` : MUSKELN[u.haupt]}</span></span><span class="rechts">${e.ziel ? zielText(u, e.ziel) : ''}${v.kg ? `<br><span class="leise klein">${zahl(v.kg)} kg</span>` : ''}</span></div>`;
  }).join('')}<div style="margin-top:20px"><button class="knopf" data-a="planstart">Training starten</button>${r.grund ? '<button class="knopf zweit" data-a="heute">Zurück</button>' : `<button class="knopf weg" data-a="planweg" data-v="${plan.id}">Plan ausblenden</button>`}</div>`);
}
function heuteZeigen() {
  const reihe = (k, l) => `<div class="reihe umbruch">${l.map(([v, t]) => druck(heute[k] === v, `data-a="hwahl" data-v="${k},${v}"`, t)).join('')}</div>`;
  oeffnen('Vorschlag für heute', `<h3>Body Battery</h3>${reihe('energie', [['voll', 'Über 60'], ['normal', '50 bis 60'], ['tief', '40 bis 50'], ['leer', 'Unter 40']])}<h3>Zeit</h3>${reihe('zeit', [[30, '30 Min.'], [45, '45 Min.'], [60, '60 Min.']])}<h3>Ort</h3>${reihe('ort', [['studio', 'Fitnesscenter'], ['daheim', 'Zuhause']])}<button class="knopf" style="margin-top:14px" data-a="hzeigen">Vorschlag zeigen</button>`);
}

// ---------- Aktionen ----------
const L = v => { const [n, k] = v.split(',').map(Number); return [D.laufend.uebungen[n], n, k]; };
let ladeDatei = null;
const A = {
  seite(v) { ansicht = v; zeigeUebung = null; zeichnen(true); $('#seite').focus({ preventScroll: true }); },
  zu: () => blatt.close(),
  wenden() { hinten = !hinten; zeichnen(); },
  liste(v) { liste = v; zeichnen(); },
  start: () => starten('Training', []),
  plan: v => planZeigen(plaene().find(x => x.id === v)),
  planstart() { blatt.close(); starten(gewaehlt.plan.name.replace(/^[GPF]: /, ''), gewaehlt.plan.uebungen, { kurz: gewaehlt.plan.kurz, leicht: gewaehlt.leicht }); },
  planweg(v) { if (PLAENE.some(p => p.id === v)) D.aus = [...(D.aus || []), v]; else D.plaene = D.plaene.filter(p => p.id !== v); merken(); blatt.close(); zeichnen(); },
  heute: () => heuteZeigen(),
  hwahl(v) { const [k, w] = v.split(','); heute[k] = k === 'zeit' ? +w : w; heuteZeigen(); },
  hzeigen() { const r = vorschlag(PLAENE, D.trainings, G.aktivitaeten, D.eigene, heute); planZeigen(r.plan, r); },
  wieder(v) { const t = D.trainings.find(x => x.id === v); if (blatt.open) blatt.close(); starten(t.name, t.uebungen.map(e => e.u)); },
  ok(v) {
    const [e, , k] = L(v), s = e.saetze[k], u = U(e.u), alt = { ...vorher(e.u)[k], ...e.vor };
    if (!s.ok) {
      // Leere Felder übernehmen den grauen Wert
      if (u.art === 'z') s.sek ??= alt?.sek ?? null;
      else { s.kg ??= alt?.kg ?? (u.art === 'k' ? 0 : null); s.wdh ??= alt?.wdh ?? null; }
      if (u.art === 'z' ? !s.sek : !s.wdh || s.kg == null) return melden(u.art === 'z' ? 'Trage zuerst die Sekunden ein.' : s.kg == null ? 'Trage zuerst das Gewicht ein.' : 'Trage zuerst die Wiederholungen ein.');
      const best = Math.max(0, ...verlauf(D.trainings, e.u).flatMap(x => x.saetze).map(x => wert(u, x)), ...e.saetze.filter(x => x.ok).map(x => wert(u, x)));
      s.ok = true;
      if (!u.sanft && vorher(e.u).length && wert(u, s) > best * 1.001) melden(`Neuer Bestwert: ${satzText(u, s)}`);
      try { ton ??= new (window.AudioContext || window.webkitAudioContext)(); ton.resume(); } catch { /* ohne Ton */ }
      pause(D.einst.pause && (e.ziel?.pause || D.einst.pause));
    } else s.ok = false;
    merken();
    zeichnen();
  },
  warm(v) { const [e, , k] = L(v); e.saetze[k].warm = !e.saetze[k].warm; merken(); zeichnen(); },
  satz(v) { const e = D.laufend.uebungen[v], l = e.saetze.at(-1); e.saetze.push({ ...neuerSatz(e.u, e.saetze.length), kg: l?.kg ?? null, wdh: l?.wdh ?? null, sek: l?.sek ?? null }); merken(); zeichnen(); },
  mehrpause() { pauseBis += 15000; takt(); }, keinepause: () => pause(0),
  uebungmehr(v) { const e = D.laufend.uebungen[v]; oeffnen(U(e.u).name, `${+v ? `<button class="knopf zweit" data-a="hoch" data-v="${v}">Nach oben schieben</button>` : ''}${e.saetze.length > 1 ? `<button class="knopf zweit" data-a="satzweg" data-v="${v}">Letzten Satz entfernen</button>` : ''}<button class="knopf weg" data-a="uebungweg" data-v="${v}">Übung aus dem Training entfernen</button>`); },
  hoch(v) { const l = D.laufend.uebungen; [l[v - 1], l[v]] = [l[v], l[v - 1]]; merken(); blatt.close(); zeichnen(); },
  satzweg(v) { D.laufend.uebungen[v].saetze.pop(); merken(); blatt.close(); zeichnen(); },
  uebungweg(v) { D.laufend.uebungen.splice(v, 1); merken(); blatt.close(); zeichnen(); },
  waehlen() { wahlFilter = ''; wahlSuche = ''; oeffnen('Übung wählen', `<label class="feld">Suchen<input data-e="wahl" type="search" enterkeyhint="search"></label><div class="reihe" id="chips">${chips()}</div><div id="wahl">${waehlen()}</div>`); },
  wfilter(v) { wahlFilter = v; $('#chips').innerHTML = chips(); $('#wahl').innerHTML = waehlen(); },
  dazu(v) { D.laufend.uebungen.push(neueUebung(v)); merken(); blatt.close(); zeichnen(); $('#seite').querySelectorAll('.uebung')[D.laufend.uebungen.length - 1]?.scrollIntoView({ block: 'center' }); },
  eigene() { oeffnen('Eigene Übung', `<label class="feld">Name<input id="ename" maxlength="60" value="${esc(wahlSuche)}"></label><label class="feld">Was wird gezählt?<select id="eart"><option value="g">Gewicht und Wiederholungen</option><option value="k">Wiederholungen mit Körpergewicht</option><option value="z">Zeit</option></select></label><label class="feld">Hauptmuskel<select id="ehaupt">${Object.entries(MUSKELN).map(([k, v]) => `<option value="${k}" ${k === wahlFilter ? 'selected' : ''}>${v}</option>`).join('')}</select></label><p id="efehler" class="fehler" role="alert"></p><button class="knopf" data-a="eigeneok">Anlegen</button>`); },
  eigeneok() { const name = $('#ename').value.trim(); if (!name) { $('#efehler').textContent = 'Bitte gib der Übung einen Namen.'; return; } const u = { id: `e-${crypto.randomUUID()}`, name, art: $('#eart').value, haupt: $('#ehaupt').value, neben: [] }; D.eigene.push(u); A.dazu(u.id); },
  trainingmehr: () => oeffnen('Training bearbeiten', `<label class="feld">Name<input data-e="tname" value="${esc(D.laufend.name)}" maxlength="50"></label><button class="knopf zweit" data-a="alsplan">Als Plan speichern</button><button class="knopf weg" data-a="verwerfen">Training verwerfen</button>`),
  alsplan() { const t = D.laufend; if (!t.uebungen.length) return; D.plaene = [...(D.plaene || []), { id: crypto.randomUUID(), name: t.name, uebungen: t.uebungen.map(e => e.ziel || e.u) }]; merken(); blatt.close(); zeichnen(); melden('Plan gespeichert'); },
  verwerfen: () => fragen('Training verwerfen?', 'Alle Sätze dieses Trainings gehen verloren.', 'Verwerfen', 'verwerfenja'),
  verwerfenja() { D.laufend = null; pause(0); sperre?.release?.(); merken(); blatt.close(); zeichnen(true); },
  fertig() {
    const t = D.laufend, n = t.uebungen.reduce((a, e) => a + fertig(e).length, 0), offen = t.uebungen.reduce((a, e) => a + e.saetze.length, 0) - n;
    if (!n) return melden('Hake zuerst mindestens einen Satz ab.');
    if (offen) return fragen('Training beenden?', `${offen} ${offen === 1 ? 'Satz ist' : 'Sätze sind'} nicht abgehakt und ${offen === 1 ? 'wird' : 'werden'} nicht gespeichert.`, 'Beenden', 'fertigja');
    A.fertigja();
  },
  fertigja() {
    const { laufend: t } = D, alt = form(D.trainings, G.aktivitaeten, D.eigene), max = t.start + 4 * 36e5;
    const neu = { id: t.id, name: t.name, ...(t.kurz && { kurz: true }), ...(t.leicht && { leicht: true }), start: t.start, ende: Math.min(Date.now(), max), datum: Tag.key(new Date(t.start)), uebungen: t.uebungen.map(e => ({ u: e.u, saetze: fertig(e).map(({ kg, wdh, sek, warm }) => ({ ...(kg != null && { kg }), ...(wdh != null && { wdh }), ...(sek != null && { sek }), ...(warm && { warm }), ok: true })) })).filter(e => e.saetze.length) };
    D.trainings.push(neu);
    D.laufend = null;
    pause(0);
    sperre?.release?.();
    navigator.storage?.persist?.();
    merken();
    ansicht = 'kater';
    zeichnen(true);
    const jetzt = form(D.trainings, G.aktivitaeten, D.eigene), pr = rekorde(D.trainings, D.eigene)[neu.id], plus = Object.keys(MUSKELN).map(m => [m, Math.round(jetzt[m]) - Math.round(alt[m])]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]);
    oeffnen('Stark, geschafft!', `<div style="height:230px;margin-bottom:8px">${kater(jetzt, 'fit').replace('<svg ', '<svg style="display:block;width:100%;height:100%" ')}</div><div class="zahlen" style="margin-bottom:20px"><div><b>${dauer(neu)}</b><span>Dauer</span></div><div><b>${neu.uebungen.reduce((a, e) => a + e.saetze.length, 0)}</b><span>Sätze</span></div><div><b>${zahl(volumen(neu), 0)}</b><span>kg bewegt</span></div></div>
      ${pr.length ? `<h3 class="marke" style="font-size:17px">Neue Bestwerte</h3>${pr.map(id => { const u = U(id); return `<div class="zeile"><span>${esc(u.name)}</span><span class="rechts">${satzText(u, besterSatz(u, neu.uebungen.filter(e => e.u === id).flatMap(e => e.saetze)))}</span></div>`; }).join('')}<br>` : ''}
      ${plus.length ? `<h3>Dein Kater ist gewachsen</h3>${plus.map(([m, n]) => `<div class="zeile"><span>${MUSKELN[m]}</span><span class="rechts">+${n}</span></div>`).join('')}` : ''}<button class="knopf" style="margin-top:20px" data-a="zu">Weiter</button>`);
  },
  training(v) {
    const t = D.trainings.find(x => x.id === v), pr = rekorde(D.trainings, D.eigene)[v], g = G.aktivitaeten.find(a => a.start.slice(0, 10) === t.datum && /strength/.test(a.typ));
    oeffnen(t.name, `<p class="leise" style="margin-bottom:14px">${esc(Tag.lang(t.datum))}, ${dauer(t)}${volumen(t) ? `, ${zahl(volumen(t), 0)} kg bewegt` : ''}${g ? `<br>Garmin: Puls ${g.hf_avg}, ${g.kalorien} kcal` : ''}</p>${t.uebungen.map(e => { const u = U(e.u); return `<div class="zeile"><span><b>${esc(u.name)}</b>${pr.includes(e.u) ? '<br><span class="marke">Bestwert</span>' : ''}</span><span class="rechts">${e.saetze.map(s => satzText(u, s)).join('<br>')}</span></div>`; }).join('')}<div style="margin-top:20px">${D.laufend ? '' : `<button class="knopf" data-a="wieder" data-v="${v}">Nochmals trainieren</button>`}<button class="knopf weg" data-a="trainingweg" data-v="${v}">Training löschen</button></div>`);
  },
  trainingweg: v => fragen('Training löschen?', 'Das Training verschwindet aus Verlauf, Vergleichen und Sicherung.', 'Löschen', 'trainingwegja', v),
  trainingwegja(v) { D.trainings = D.trainings.filter(t => t.id !== v); merken(); blatt.close(); zeichnen(); },
  uebung(v) { von = ansicht; zeigeUebung = v; ansicht = 'verlauf'; zeichnen(true); },
  uebungzu() { zeigeUebung = null; ansicht = von; zeichnen(true); },
  verbindung, verbinden: (v, b) => verbinden(b),
  async trennen() { sich = null; sichFehler = null; clearTimeout(uhr); await setzen('sicherung', null); blatt.close(); zeichnen(); },
  jetzt: () => sichern(),
  lokal: () => fragen('Stand von diesem Gerät behalten?', 'Der andere Stand in der Sicherung wird ersetzt.', 'Ersetzen', 'lokalja'), lokalja() { blatt.close(); sichern(true); },
  fern: () => fragen('Stand aus der Sicherung laden?', 'Alle Trainings auf diesem Gerät werden ersetzt.', 'Laden', 'fernja'),
  async fernja() { try { await zurueckholen(); melden('Sicherung geladen'); } catch (e) { sichFehler = e; } blatt.close(); zeichnen(); },
  datei() {
    const f = new File([JSON.stringify({ muskelkater: 1, daten: D })], `Muskelkater Sicherung ${Tag.heute()}.json`, { type: 'application/json' });
    if (istIos && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  },
  async dateija() { try { await uebernehmen(ladeDatei.daten); merken(); melden('Sicherungsdatei geladen'); } catch (e) { melden(e.message); } ladeDatei = null; blatt.close(); zeichnen(); }
};
let von = 'verlauf';

document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b); });
document.addEventListener('input', e => {
  const x = e.target, { n, k, f } = x.dataset;
  if (x.dataset.e === 'wahl') { wahlSuche = x.value.trim(); $('#wahl').innerHTML = waehlen(); }
  if (x.dataset.e === 'tname') { D.laufend.name = x.value.trim() || 'Training'; merken(); }
  if (f && D.laufend) {
    const v = parseFloat(x.value.replace(',', '.'));
    D.laufend.uebungen[n].saetze[k][f] = Number.isFinite(v) && v >= 0 && v < 2000 ? (f === 'kg' ? v : Math.round(v)) : null;
    merken();
  }
});
blatt.addEventListener('close', () => { if (ansicht === 'training' && D.laufend) zeichnen(); });
document.addEventListener('change', async e => {
  const x = e.target, c = x.dataset.c;
  if (c === 'ziel' || c === 'pause') { D.einst[c] = +x.value; merken(); }
  if ((c === 'datei' || c === 'garmin') && x.files[0]) {
    try {
      const j = JSON.parse(await x.files[0].text());
      if (c === 'garmin') { await garminUebernehmen(j); zeichnen(); melden(`${G.aktivitaeten.length} Garmin-Aktivitäten geladen`); } else {
        if (!j.muskelkater) throw new Error('Diese Datei ist keine Sicherung von Muskelkater.');
        ladeDatei = j;
        fragen('Sicherungsdatei laden?', 'Alle Trainings auf diesem Gerät werden durch die Datei ersetzt.', 'Laden', 'dateija');
      }
    } catch (f) { melden(f instanceof SyntaxError ? 'Diese Datei lässt sich nicht lesen.' : f.message); }
    x.value = '';
  }
});
document.addEventListener('focusin', e => { if (e.target.dataset?.f) e.target.select(); });
document.addEventListener('visibilitychange', () => {
  if (sich?.offen) sichern();
  if (document.visibilityState !== 'visible') return;
  wach();
  garminHolen();
  if (ansicht === 'kater' && !blatt.open) zeichnen();
});
addEventListener('online', () => { if (sich?.offen) sichern(); });

try {
  const d = await holen('daten'), l = LEER();
  if (d) D = { ...l, ...d, einst: { ...l.einst, ...d.einst } };
  G = await holen('garmin') || G;
  sich = await holen('sicherung') || null;
} catch { melden('Der Speicher ist nicht verfügbar. Ist der private Modus eingeschaltet?'); }
if (D.laufend) { ansicht = 'training'; wach(); }
zeichnen();
if (sich?.offen) sichern();
garminHolen();
navigator.serviceWorker?.register('sw.js').catch(() => {});
