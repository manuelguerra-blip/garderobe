import { ARTEN, BEREICHE, ANLAESSE, STUFEN, Tag, bereich, titel, farbname, berater, kofferPlanen, fehlend, paar, wettertext, hinweis, nass, schnee } from './logik.js';
import { grafikUrl } from './grafik.js';
import { aufbereiten, studio, alsJpeg } from './bild.js';
import { holen, setzen, bildHolen, bildSetzen, bildLoeschen, allesLeeren, zuBase64, vonBase64, Sicherung } from './speicher.js';
import { vorhersage, orte, reisewetter, standort } from './wetter.js';

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, z => `&#${z.charCodeAt(0)};`);
const rund = Math.round;

// ---------- Zustand ----------
const LEER = () => ({
  v: 1, teile: [], plaene: {}, teilWert: {}, paarWert: {}, bewertet: {}, reisen: [],
  einst: { look: 'grafik', haut: true, ort: null, letzterOrt: null }
});
let D = LEER();
let sich = null; // { repo, token, sha, bilder, zuletzt, offen }
let ansicht = 'heute', tag = Tag.heute(), stufe = 'schlicht', filter = '', reiseId = null, reiseTeil = 'liste';
let wetterLaedt = false, wetterFehler = false, wetterStand = 0, sichText = '', sichFehler = null, sichLaeuft = false;

const teil = id => D.teile.find(t => t.id === id);
const istIos = /iPhone|iPad/.test(navigator.userAgent);
const alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

let schreibt = Promise.resolve(), uhr;
function merken() {
  const stand = structuredClone(D);
  schreibt = schreibt.then(() => setzen('daten', stand)).catch(() => melden('Speichern nicht möglich. Ist auf dem iPhone noch Platz frei?'));
  if (sich) {
    sich.offen = true;
    setzen('sicherung', sich);
    clearTimeout(uhr);
    uhr = setTimeout(() => sichern(), 6000);
  }
}

// ---------- Symbole ----------
const P = {
  heute: '<path d="M3 18h18M6 14a6 6 0 0 1 12 0M12 3v2.5M4.2 6.8 6 8.6M19.8 6.8 18 8.6M8 21.5h8"/>',
  schrank: '<path d="M12 9.5 3.2 16.4c-1 .8-.5 2.1.8 2.1h16c1.300 0 1.800-1.300.8-2.100L12 9.500V8.200a2.600 2.600 0 1 0-2.600-2.600"/>',
  reisen: '<rect x="4" y="8" width="16" height="12" rx="2.500"/><path d="M9 8V5.500A1.500 1.500 0 0 1 10.500 4h3A1.500 1.500 0 0 1 15 5.500V8M9 12v4M15 12v4"/>',
  mehr: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', zu: '<path d="m6 6 12 12M18 6 6 18"/>', ok: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  neu: '<path d="M20 11a8 8 0 0 0-14.500-3.500L4 9M4 4.500V9h4.500M4 13a8 8 0 0 0 14.500 3.500L20 15M20 19.500V15h-4.500"/>',
  hoch: '<path d="M7.500 10.500v9M7.500 10.500 11 4c1.500 0 2.500 1 2.500 2.500v3H18a2 2 0 0 1 2 2.300l-1 6a2 2 0 0 1-2 1.700H4v-9z"/>',
  runter: '<g transform="rotate(180 12 12)"><path d="M7.500 10.500v9M7.500 10.500 11 4c1.500 0 2.500 1 2.500 2.500v3H18a2 2 0 0 1 2 2.300l-1 6a2 2 0 0 1-2 1.700H4v-9z"/></g>',
  herz: '<path d="M12 20S4 15 4 9.300A4.200 4.200 0 0 1 12 7.500a4.200 4.200 0 0 1 8 1.800C20 15 12 20 12 20z"/>',
  zurueck: '<path d="m14.500 5-7 7 7 7"/>', drehen: '<path d="M20 11a8 8 0 1 0-2.300 6.600M20 5v6h-6"/>',
  sonne: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2.200M12 19.300v2.200M2.500 12h2.200M19.300 12h2.200M5.300 5.300l1.500 1.500M17.200 17.200l1.500 1.500M18.700 5.300l-1.500 1.500M6.800 17.200l-1.500 1.500"/>',
  wolke: '<path d="M7 18.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600-.8A4.400 4.400 0 0 1 17 18.500z"/>',
  regen: '<path d="M7 14.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600-.8A4.400 4.400 0 0 1 17 14.500zM8 18l-1 3M12.500 18l-1 3M17 18l-1 3"/>',
  schnee: '<path d="M7 14.500a4 4 0 0 1-.4-8 5.500 5.500 0 0 1 10.600-.8A4.400 4.400 0 0 1 17 14.500zM8 18.500h.01M12 20.500h.01M16 18.500h.01"/>',
  ort: '<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'
};
const i = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
const wsym = w => i(schnee(w) ? 'schnee' : w.code >= 51 ? 'regen' : w.code <= 1 ? 'sonne' : 'wolke');

// ---------- Bilder ----------
const urls = new Map();
async function fotoUrl(id) {
  if (!urls.has(id)) {
    const b = await bildHolen(id);
    if (!b) return null;
    urls.set(id, URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })));
  }
  return urls.get(id);
}
function urlWeg(id) { URL.revokeObjectURL(urls.get(id)); urls.delete(id); }
// Studio-Fotos werden nach dem Zeichnen nachgeladen, bis dahin steht die Grafik da
const img = (t, alt = '') => {
  const foto = D.einst.look === 'foto' && t.foto;
  return `<img src="${foto && urls.has(t.id) ? urls.get(t.id) : grafikUrl(t)}" ${foto && !urls.has(t.id) ? `data-foto="${t.id}"` : ''} alt="${esc(alt)}" draggable="false">`;
};
async function fotosNachladen(in_ = document) {
  for (const e of in_.querySelectorAll('img[data-foto]')) {
    const u = await fotoUrl(e.dataset.foto);
    if (u) e.src = u;
    e.removeAttribute('data-foto');
  }
}

// ---------- Wetter und Tagespläne ----------
// Um 5 Uhr beginnt der neue Outfit-Tag: Ab dann zählt nur eine Vorhersage, die nach 5 Uhr geladen wurde.
const TAGESBEGINN = 5;
const nachFuenf = () => new Date().getHours() >= TAGESBEGINN;
const frisch = () => !nachFuenf() || (D.wetterZeit || 0) >= new Date().setHours(TAGESBEGINN, 0, 0, 0);
const ort = () => D.einst.ort || D.einst.letzterOrt;
const neuerPlan = (w, anlass, runde = 0, geplant) => ({
  tag: w.tag, wetter: w, anlass, runde,
  outfits: berater({ teile: D.teile, wetter: w, anlass, teilWert: D.teilWert, paarWert: D.paarWert, haut: D.einst.haut, runde, geplant }).vorschlaege()
});

function planen(wetter) {
  const heute = Tag.heute(), geplant = new Set();
  for (const w of wetter ?? Object.values(D.plaene).map(p => p.wetter).sort((a, b) => a.tag < b.tag ? -1 : 1)) {
    if (w.tag < heute) continue;
    const alt = D.plaene[w.tag];
    // Die Vorschläge von heute (ab 5 Uhr) und eigene Änderungen bleiben stehen
    if (alt?.outfits.length && (alt.fix || alt.gesehen === heute && w.tag === heute)) alt.wetter = w;
    else D.plaene[w.tag] = neuerPlan(w, alt?.anlass || (Tag.wochenende(w.tag) ? 'freizeit' : 'arbeit'), alt?.runde, geplant);
    D.plaene[w.tag].outfits[0]?.teile.forEach(id => geplant.add(id));
  }
  for (const k of Object.keys(D.plaene)) if (k < Tag.plus(heute, -30)) delete D.plaene[k];
  merken();
}

async function wetterHolen(erzwingen) {
  if (wetterLaedt || (!erzwingen && frisch() && Date.now() - wetterStand < 18e5)) return;
  wetterLaedt = true;
  if (ansicht === 'heute' && (!D.plaene[Tag.heute()] || !frisch())) zeichnen();
  if (!D.einst.ort) {
    const o = await standort();
    if (o) D.einst.letzterOrt = o;
  }
  if (ort()) {
    try {
      const w = await vorhersage(ort());
      wetterStand = D.wetterZeit = Date.now();
      wetterFehler = false;
      planen(w);
    } catch { wetterFehler = true; }
  }
  wetterLaedt = false;
  if (ansicht === 'heute') zeichnen();
}

// ---------- Sicherung ----------
async function sichern(erzwingen) {
  if (!sich || sichLaeuft) return;
  sichLaeuft = true;
  clearTimeout(uhr);
  const stand = structuredClone(D), vorher = JSON.stringify(D);
  try {
    await new Sicherung(sich).sichern(stand, erzwingen, t => { sichText = t; sichZeigen(); });
    sichFehler = null;
  } catch (e) {
    sichFehler = e;
    sich.offen = true;
    await setzen('sicherung', sich);
  }
  sichLaeuft = false;
  sichText = '';
  sichZeigen();
  if (!sichFehler && JSON.stringify(D) !== vorher) merken();
}
function sichStatus() {
  if (sichLaeuft) return sichText || 'Wird gesichert';
  if (sichFehler) return sichFehler.message;
  if (sich?.offen) return 'Neue Änderungen werden gleich gesichert.';
  return sich?.zuletzt ? `Zuletzt gesichert: ${new Date(sich.zuletzt).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Noch nicht gesichert';
}
function sichZeigen() {
  const e = $('#sichstatus');
  if (!e) return;
  e.textContent = sichStatus();
  e.className = sichFehler ? 'fehler' : 'leise';
  $('#konflikt').hidden = sichFehler?.art !== 'konflikt';
}
async function uebernehmen(daten, bilder) {
  if (!Array.isArray(daten?.teile) || !daten.einst) throw new Error('Diese Datei ist keine Sicherung von Garderobe.');
  // Nur bekannte Arten und gültige Farben übernehmen
  const farbe = f => /^#[0-9a-f]{6}$/i.test(f);
  daten.teile = daten.teile.filter(t => ARTEN[t.art] && farbe(t.farbe) && /^[\w-]+$/.test(t.id));
  for (const t of daten.teile) if (t.farbe2 && !farbe(t.farbe2)) t.farbe2 = null;
  await allesLeeren();
  for (const [id, b] of bilder) await bildSetzen(id, b);
  [...urls.keys()].forEach(urlWeg);
  D = { ...LEER(), ...daten, einst: { ...LEER().einst, ...daten.einst } };
  await setzen('daten', structuredClone(D));
}
async function zurueckholen(status) {
  const s = new Sicherung(sich), r = await s.laden(status);
  if (!r) return false;
  await uebernehmen(r.daten, r.bilder);
  Object.assign(sich, { sha: r.sha, bilder: r.shas, zuletzt: Date.now(), offen: false });
  await setzen('sicherung', sich);
  sichFehler = null;
  return true;
}

// ---------- Kleine Helfer ----------
let mUhr;
function melden(t) {
  const m = $('#meldung');
  m.textContent = t;
  m.classList.add('da');
  clearTimeout(mUhr);
  mUhr = setTimeout(() => m.classList.remove('da'), 3200);
}
const blatt = $('#blatt');
function oeffnen(kopf, inhalt) {
  blatt.innerHTML = `<div class="blattkopf"><h2 id="blatttitel">${esc(kopf)}</h2><button class="rund" data-a="zu" aria-label="Schliessen">${i('zu')}</button></div><div class="blattinhalt">${inhalt}</div>`;
  blatt.setAttribute('aria-labelledby', 'blatttitel');
  if (!blatt.open) blatt.showModal();
  blatt.scrollTop = 0;
  fotosNachladen(blatt);
}
const schliessen = () => { warteschlange = []; lauf++; if (blatt.open) blatt.close(); };
blatt.addEventListener('close', () => { warteschlange = []; lauf++; E = null; });
const druck = (an, attr, text, k = 'chip') => `<button class="${k}" aria-pressed="${!!an}" ${attr}>${text}</button>`;
const leer = (sym, h, p, knopf = '') => `<div class="leer">${i(sym)}<h2>${h}</h2><p>${p}</p>${knopf}</div>`;
const schalter = (text, name, an) => `<label class="zeile"><span>${text}</span><input type="checkbox" data-c="${name}" ${an ? 'checked' : ''}></label>`;
const fotoKnopf = (text, k = '') => `<label class="knopf ${k}">${text}<input type="file" accept="image/*" multiple data-c="fotos"></label>`;

// ---------- Ansichten ----------
const SEITEN = {
  heute() {
    const heute = Tag.heute();
    if (tag < heute) tag = heute;
    const tage = Object.keys(D.plaene).filter(k => k >= heute).sort(), p = D.plaene[tag];
    const kopf = `<div class="kopf"><h1>${tag === heute ? 'Heute' : esc(Tag.lang(tag))}</h1>${p?.outfits.length ? `<button class="rund" data-a="neu" aria-label="Neue Vorschläge">${i('neu')}</button>` : ''}</div>`;
    if (!D.teile.length) return kopf + leer('schrank', 'Willkommen in deiner Garderobe', 'Erfasse zuerst ein paar Kleidungsstücke. Ab einem Oberteil und einer Hose bekommst du jeden Tag drei Outfits passend zum Wetter.', (istIos && !alsApp ? homeHinweis() : '') + '<button class="knopf" data-a="erfassen">Erstes Teil erfassen</button><button class="knopf zweit" data-a="sicherung">Sicherung zurückholen</button>');
    if (wetterLaedt && tag === heute && !frisch()) return kopf + '<div class="warten"><div class="kreis"></div><p>Deine drei Outfits für heute werden zusammengestellt</p></div>';
    if (!p) {
      if (wetterLaedt) return kopf + '<div class="warten"><div class="kreis"></div><p>Wetter wird geladen</p></div>';
      return kopf + leer('ort', 'Wetter fehlt', ort() ? 'Das Wetter liess sich nicht laden. Prüfe die Internetverbindung.' : 'Erlaube den Standort oder wähle einen festen Ort.',
        '<button class="knopf" data-a="wetter">Nochmals versuchen</button><button class="knopf zweit" data-a="ortwahl">Ort wählen</button>');
    }
    if (tag === heute && p.outfits.length && p.gesehen !== heute && nachFuenf() && frisch()) { p.gesehen = heute; merken(); }
    const w = p.wetter, tipp = hinweis(w, D.einst.haut), f = fehlend(D.teile, p.anlass);
    return kopf + `<div class="reihe">${tage.map(t => druck(t === tag, `data-a="tag" data-v="${t}"`, t === heute ? 'Heute' : esc(Tag.kurz(t)))).join('')}</div>
      <div class="wetter">${wsym(w)}<b>${rund(w.tMin)}° bis ${rund(w.tMax)}°</b><span class="leise klein">${wettertext(w)}, gefühlt ${rund(w.gMin)}° bis ${rund(w.gMax)}°</span>${tipp ? `<span class="tipp">${tipp}</span>` : ''}${wetterFehler ? '<span class="tipp leise">Ohne Internet: Das ist die letzte bekannte Vorhersage.</span>' : ''}</div>
      <div class="wahl" role="group" aria-label="Anlass">${Object.entries(ANLAESSE).map(([k, v]) => druck(p.anlass === k, `data-a="anlass" data-v="${k}"`, v, '')).join('')}</div>` +
      (p.outfits.length ? `<div class="stufen" role="group" aria-label="Stil">${p.outfits.map(o => druck(o.stufe === stufe, `data-a="stufe" data-v="${o.stufe}"`, STUFEN[o.stufe], '')).join('')}</div>
      <div class="outfits">${p.outfits.map(outfitKarte).join('')}</div>`
        : leer('schrank', 'Noch kein Outfit möglich', `Für ${ANLAESSE[p.anlass]} fehlen noch: ${f.map(b => BEREICHE[b]).join(' und ')}.`, '<button class="knopf" data-a="erfassen">Teil erfassen</button>'));
  },

  schrank() {
    const l = D.teile.filter(t => !filter || bereich(t) === filter), n = b => D.teile.filter(t => bereich(t) === b).length;
    return `<div class="kopf"><h1>Schrank</h1><button class="rund" data-a="erfassen" aria-label="Kleidungsstück erfassen">${i('plus')}</button></div>` +
      (D.teile.length ? `<div class="wahl" role="group" aria-label="Darstellung">${druck(D.einst.look === 'grafik', 'data-a="look" data-v="grafik"', 'Grafik', '')}${druck(D.einst.look === 'foto', 'data-a="look" data-v="foto"', 'Studio-Foto', '')}</div>
      <div class="reihe">${druck(!filter, 'data-a="filter" data-v=""', `Alle ${D.teile.length}`)}${Object.keys(BEREICHE).filter(n).map(b => druck(filter === b, `data-a="filter" data-v="${b}"`, `${BEREICHE[b]} ${n(b)}`)).join('')}</div>
      <div class="gitter">${l.map(t => kachel(t, 'data-a="bearbeiten"')).join('')}</div>`
        : leer('schrank', 'Dein Schrank ist leer', 'Leg ein Kleidungsstück glatt auf einen einfarbigen Untergrund und fotografiere es von oben bei Tageslicht. Oder erfasse es ganz ohne Foto.', '<button class="knopf" data-a="erfassen">Erstes Teil erfassen</button>'));
  },

  reisen() {
    const r = D.reisen.find(x => x.id === reiseId);
    if (r) return reiseSeite(r);
    return `<div class="kopf"><h1>Reisen</h1><button class="rund" data-a="reiseneu" aria-label="Reise planen">${i('plus')}</button></div>` +
      (D.reisen.length ? D.reisen.map(x => `<button class="zeile" data-a="reise" data-v="${x.id}"><span><b>${esc(x.ort.name)}</b><br><span class="leise klein">${esc(Tag.kurz(x.von))} bis ${esc(Tag.kurz(x.bis))}, ${x.liste.filter(q => q.ok).length} von ${x.liste.length} gepackt</span></span></button>`).join('')
        : leer('reisen', 'Keine Reise geplant', 'Gib Ziel und Datum an. Du bekommst eine Packliste mit wenig Gepäck und ein Outfit für jeden Tag.', '<button class="knopf" data-a="reiseneu">Reise planen</button>'));
  },

  mehr() {
    const e = D.einst;
    return `<div class="kopf"><h1>Einstellungen</h1></div>
    <section><h2>Sicherung</h2>${sich ? `<p id="sichstatus" class="${sichFehler ? 'fehler' : 'leise'}">${esc(sichStatus())}</p>
      <div id="konflikt" ${sichFehler?.art === 'konflikt' ? '' : 'hidden'}><p class="block">Vielleicht hast du Garderobe auch auf einem anderen Gerät benutzt. Welcher Stand soll gelten?</p><button class="knopf" data-a="fern">Stand aus der Sicherung laden</button><button class="knopf zweit" data-a="lokal">Stand von diesem Gerät behalten</button></div>
      <p style="margin-top:14px"><button class="knopf zweit" data-a="jetztsichern">Jetzt sichern</button><button class="knopf zweit" data-a="sicherung">Verbindung ändern</button></p>`
      : `<p class="leise" style="margin:6px 0 14px">Sichert Kleider, Bilder und Reisen automatisch in deine private GitHub-Ablage. Auf einem neuen iPhone holst du alles mit einem Tippen zurück.</p><button class="knopf" data-a="sicherung">Automatische Sicherung einrichten</button>`}
      <details style="margin-top:14px"><summary>Sicherungsdatei von Hand</summary><p style="margin-bottom:14px"><button class="knopf zweit" data-a="datei">Sicherungsdatei speichern</button></p><p style="margin-bottom:18px"><label class="knopf zweit">Sicherungsdatei laden<input type="file" accept=".json,application/json" data-c="dateiladen"></label></p></details></section>
    <section class="block"><h2>Wetter und Stil</h2>${schalter('Aktueller Standort', 'gps', !e.ort)}
      ${e.ort ? `<button class="zeile" data-a="ortwahl"><span>Ort</span><span class="leise">${esc(e.ort.name)}</span></button>` : ''}
      ${schalter('Farben für Hauttyp 1', 'haut', e.haut)}<p class="leise klein">Bevorzugt tiefe, klare Farben nahe am Gesicht und erinnert ab UV-Index 3 an Sonnenschutz.</p>
      <button class="zeile" data-a="vergessen"><span>Gelernte Vorlieben zurücksetzen</span></button></section>
    ${istIos && !alsApp ? `<section class="block">${homeHinweis()}</section>` : ''}
    <p class="leise klein">Wetter: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Freistellen: <a href="modell/HINWEIS.md" target="_blank" rel="noopener">IMG.LY, AGPL-3.0</a>. Deine Fotos werden nur auf diesem Gerät bearbeitet.</p>`;
  }
};

const homeHinweis = () => `<div style="background:var(--zart);border-radius:16px;padding:16px;margin-bottom:18px;text-align:left"><b>Zuerst auf den Home-Bildschirm legen</b><p class="klein" style="margin:4px 0 0;color:inherit;max-width:none">Tippe in Safari auf «Teilen» und dann auf «Zum Home-Bildschirm». Öffne Garderobe danach immer dort. Kleider, die du hier im Browser erfasst, erscheinen dort nicht.</p></div>`;
const kachel = (t, attr, an) => `<button class="kachel" ${attr} data-v="${t.id}" ${an == null ? '' : `aria-pressed="${an}"`}>${img(t)}${t.favorit ? `<i class="herz" title="Lieblingsteil">${i('herz')}</i>` : ''}<span>${esc(titel(t))}</span></button>`;

const RANG = { jacke: 0, warm: 1, oberteil: 2 };
const getragen = (k, o) => o.teile.length > 0 && o.teile.every(id => teil(id)?.getragen.includes(k));
function outfitKarte(o) {
  const l = o.teile.map(teil).filter(Boolean), an = getragen(tag, o), note = D.bewertet[o.id];
  const oben = l.filter(t => bereich(t) in RANG).sort((a, b) => RANG[bereich(a)] - RANG[bereich(b)]);
  const unten = l.filter(t => ['hose', 'schuhe'].includes(bereich(t))), extra = l.filter(t => bereich(t) === 'accessoire');
  const feld = t => `<button data-a="tauschen" data-o="${o.id}" data-v="${t.id}" aria-label="${esc(titel(t))} tauschen">${img(t)}</button>`;
  return `<article class="outfit" data-stufe="${o.stufe}" aria-label="${STUFEN[o.stufe]}"><div class="brett"><div>${oben.map(feld).join('')}</div><div>${unten.map(feld).join('')}${extra.length ? `<div class="neben">${extra.map(feld).join('')}</div>` : ''}</div></div>
    <p>${l.map(t => esc(titel(t))).join(', ')}</p>
    <div class="tun"><button class="knopf ${an ? 'an' : ''}" data-a="tragen" data-v="${o.id}" aria-pressed="${an}">${an ? i('ok') + 'Ausgewählt' : 'Das ziehe ich an'}</button>
    <button class="rund" data-a="gut" data-v="${o.id}" aria-label="Gefällt mir" aria-pressed="${note === true}">${i('hoch')}</button><button class="rund" data-a="schlecht" data-v="${o.id}" aria-label="Gefällt mir nicht" aria-pressed="${note === false}">${i('runter')}</button></div></article>`;
}

function reiseSeite(r) {
  return `<div class="kopf"><button class="rund" data-a="reise" data-v="" aria-label="Zurück zu allen Reisen">${i('zurueck')}</button><h2 style="flex:1">${esc(r.ort.name)}</h2></div>
    <div class="wahl" role="group" aria-label="Ansicht">${druck(reiseTeil === 'liste', 'data-a="reiseteil" data-v="liste"', 'Packliste', '')}${druck(reiseTeil === 'plan', 'data-a="reiseteil" data-v="plan"', 'Outfits', '')}</div>` +
    (reiseTeil === 'liste' ? r.liste.map(q => {
      const t = teil(q.teil);
      return q.teil && !t ? '' : `<button class="zeile posten" data-a="packen" data-v="${q.id}" aria-pressed="${q.ok}"><span class="haken">${q.ok ? i('ok') : ''}</span>${t ? img(t) : ''}<span>${esc(t ? titel(t) : q.text)}</span></button>`;
    }).join('') + `<label class="feld">Weiteres hinzufügen<input data-c="posten" enterkeyhint="done" maxlength="80"></label><button class="knopf weg" data-a="reiseweg">Reise löschen</button>`
      : r.plan.map(p => `<h3>${esc(Tag.kurz(p.tag))}</h3><span class="leise klein">${p.wetter.geschaetzt ? 'Schätzung aus dem Vorjahr: ' : ''}${rund(p.wetter.tMin)}° bis ${rund(p.wetter.tMax)}°, ${wettertext(p.wetter)}</span><div class="tagoutfit">${p.teile.map(teil).filter(Boolean).map(t => img(t, titel(t))).join('')}</div>`).join(''));
}

function zeichnen(nachOben) {
  const s = $('#seite'), y = scrollY;
  s.innerHTML = SEITEN[ansicht]();
  $('#leiste').innerHTML = [['heute', 'Heute'], ['schrank', 'Schrank'], ['reisen', 'Reisen'], ['mehr', 'Einstellungen']]
    .map(([k, v]) => `<button data-a="seite" data-v="${k}" ${k === ansicht ? 'aria-current="page"' : ''}>${i(k)}${v}</button>`).join('');
  scrollTo(0, nachOben ? 0 : y);
  const o = $('.outfits');
  if (o) {
    const zu = o.querySelector(`[data-stufe=${stufe}]`);
    if (zu) o.scrollLeft = zu.offsetLeft - o.firstElementChild.offsetLeft;
    o.addEventListener('scroll', () => {
      const n = [...o.children][rund(o.scrollLeft / (o.firstElementChild.offsetWidth + 12))]?.dataset.stufe;
      if (n && n !== stufe) {
        stufe = n;
        document.querySelectorAll('.stufen button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === n));
      }
    }, { passive: true });
  }
  fotosNachladen(s);
}

// ---------- Erfassen und Bearbeiten ----------
let warteschlange = [], gesamt = 0, lauf = 0, E = null; // E: Entwurf { t, cutout, grad, neu, vorschau }
const neuesTeil = x => ({
  id: crypto.randomUUID(), name: '', art: 'tshirt', farbe: '#24365e', farbe2: null, muster: 'uni', waerme: 1, regenfest: false,
  anlaesse: Object.keys(ANLAESSE), favorit: false, foto: false, getragen: [], ...x
});

function erfassenStart() {
  oeffnen('Kleidungsstück erfassen', `<p class="leise" style="margin-bottom:18px">Mehrere Fotos auf einmal sind möglich, am besten bis zu 20. Ein Kleidungsstück pro Foto.</p>
    ${fotoKnopf('Foto aufnehmen oder wählen')}<button class="knopf zweit" data-a="ohnefoto">Ohne Foto erfassen</button>
    <p class="leise klein" style="margin-top:16px">Beim ersten Foto wird die Bildbearbeitung geladen (rund 60 MB). Nimm dafür am besten WLAN.</p>`);
}

async function naechstes() {
  const datei = warteschlange.shift();
  if (!datei) { blatt.close(); zeichnen(); return; }
  const nr = gesamt - warteschlange.length, mein = ++lauf, kopf = gesamt > 1 ? `Foto ${nr} von ${gesamt}` : 'Neues Teil';
  oeffnen(kopf, '<div class="warten"><div class="kreis"></div><p id="stand" role="status">Foto wird geöffnet</p></div>');
  try {
    const r = await aufbereiten(datei, t => { if (mein === lauf && $('#stand')) $('#stand').textContent = t; });
    if (mein !== lauf) return;
    E = { neu: true, kopf, cutout: r.bild, grad: 0, t: neuesTeil({ art: r.art, farbe: r.farbe, farbe2: r.farbe2, waerme: ARTEN[r.art][2], foto: true }) };
    formular();
  } catch (e) {
    if (mein !== lauf) return;
    oeffnen(kopf, leer('schrank', 'Das hat nicht geklappt', esc(e.message), `<button class="knopf" data-a="weiter">${warteschlange.length ? 'Weiter zum nächsten Foto' : 'Schliessen'}</button><button class="knopf zweit" data-a="ohnefoto">Ohne Foto erfassen</button>`));
  }
}

const vorschauFoto = () => studio(E.cutout, E.grad).toDataURL('image/jpeg', 0.8);
function formular() {
  const { t } = E, wahl = (n, o) => `<select data-e="${n}">${o.map(([v, x]) => `<option value="${v}" ${String(t[n]) === String(v) ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
  const foto = t.foto && D.einst.look === 'foto', y = blatt.scrollTop;
  oeffnen(E.kopf, `<img class="vorschau" id="vorschau" alt="Vorschau">
    ${t.foto ? `<div class="wahl" role="group" aria-label="Darstellung">${druck(!foto, 'data-a="elook" data-v="grafik"', 'Grafik', '')}${druck(foto, 'data-a="elook" data-v="foto"', 'Studio-Foto', '')}</div>` : ''}
    ${foto && E.cutout ? `<div class="zeile"><span>Drehen</span><input type="range" min="-20" max="20" step="1" value="${E.grad % 90}" data-e="grad" aria-label="Drehen"><button class="rund" data-a="dreh" aria-label="Um 90 Grad drehen">${i('drehen')}</button></div>` : ''}
    <h2 style="margin:16px 0 10px">Was ist es?</h2><div class="reihe">${Object.entries(ARTEN).map(([k, v]) => `<button class="kachel" style="flex:0 0 84px" data-a="art" data-v="${k}" aria-pressed="${t.art === k}"><img src="${grafikUrl({ ...t, art: k })}" alt=""><span style="font-size:13px;text-align:center">${v[0]}</span></button>`).join('')}</div>
    <label class="zeile"><span>Farbe: <span id="fname">${farbname(t.farbe)}</span></span><input type="color" value="${t.farbe}" data-e="farbe"></label>
    <label class="zeile"><span>Muster</span>${wahl('muster', [['uni', 'Einfarbig'], ['streifen', 'Streifen'], ['karo', 'Karo'], ['punkte', 'Gemustert']])}</label>
    ${t.muster !== 'uni' ? `<label class="zeile"><span>Zweite Farbe</span><input type="color" value="${t.farbe2 || '#ffffff'}" data-e="farbe2"></label>` : ''}
    <label class="zeile"><span>Wärme</span>${wahl('waerme', [[1, 'Sehr leicht'], [2, 'Leicht'], [3, 'Mittel'], [4, 'Warm'], [5, 'Sehr warm']])}</label>
    ${Object.entries(ANLAESSE).map(([k, v]) => `<label class="zeile"><span>Für ${v}</span><input type="checkbox" data-e="anlass" value="${k}" ${t.anlaesse.includes(k) ? 'checked' : ''}></label>`).join('')}
    ${['jacke', 'schuhe'].includes(bereich(t)) ? `<label class="zeile"><span>Regenfest</span><input type="checkbox" data-e="regenfest" ${t.regenfest ? 'checked' : ''}></label>` : ''}
    <label class="zeile"><span>Lieblingsteil</span><input type="checkbox" data-e="favorit" ${t.favorit ? 'checked' : ''}></label>
    <label class="feld">Eigener Name (freiwillig)<input data-e="name" value="${esc(t.name)}" maxlength="60" placeholder="${esc(titel({ ...t, name: '' }))}"></label>
    ${E.neu ? '' : `<p class="leise klein" style="margin-bottom:14px">${t.getragen.length ? `${t.getragen.length} Mal getragen, zuletzt am ${esc(Tag.lang([...t.getragen].sort().pop()))}` : 'Noch nie getragen'}</p>`}
    <button class="knopf" data-a="sichernteil">${E.neu ? (warteschlange.length ? 'In den Schrank und weiter' : 'In den Schrank') : 'Änderungen sichern'}</button>
    ${E.neu ? (warteschlange.length ? '<button class="knopf zweit" data-a="weiter">Überspringen</button>' : '') : '<button class="knopf weg" data-a="loeschen">Aus dem Schrank löschen</button>'}`);
  blatt.scrollTop = E.gezeigt ? y : 0;
  E.gezeigt = true;
  const l = blatt.querySelector('.reihe'), a = l.querySelector('[aria-pressed=true]');
  l.scrollLeft = a.offsetLeft - l.clientWidth / 2 + 42;
  vorschau();
}
async function vorschau() {
  const e = $('#vorschau');
  if (!e) return;
  e.src = E.t.foto && D.einst.look === 'foto' ? (E.cutout ? vorschauFoto() : await fotoUrl(E.t.id) || grafikUrl(E.t)) : grafikUrl(E.t);
}

async function teilSichern(knopf) {
  knopf.disabled = true;
  const { t } = E;
  if (!t.anlaesse.length) t.anlaesse = Object.keys(ANLAESSE);
  try {
    if (E.cutout) await bildSetzen(t.id, await (await alsJpeg(studio(E.cutout, E.grad))).arrayBuffer());
  } catch {
    knopf.disabled = false;
    knopf.insertAdjacentHTML('beforebegin', '<p class="fehler" style="margin-bottom:10px">Das Bild liess sich nicht speichern. Prüfe, ob auf dem iPhone noch Platz frei ist.</p>');
    return;
  }
  if (E.neu) D.teile.unshift(t);
  else D.teile[D.teile.findIndex(x => x.id === t.id)] = t;
  navigator.storage?.persist?.();
  planen();
  wetterHolen();
  if (E.neu) return naechstes();
  blatt.close();
  zeichnen();
}

// ---------- Lernen und Tragen ----------
function lernen(o, s) {
  // Die Kombination zählt mehr als das einzelne Teil
  o.teile.forEach((a, n) => {
    D.teilWert[a] = (D.teilWert[a] || 0) + 0.15 * s;
    for (const b of o.teile.slice(n + 1)) D.paarWert[paar(a, b)] = (D.paarWert[paar(a, b)] || 0) + 0.4 * s;
  });
}
function bewerten(id, gut) {
  const o = D.plaene[tag].outfits.find(x => x.id === id), vorher = D.bewertet[id];
  if (vorher != null) lernen(o, vorher ? -1 : 1);
  if (vorher === gut) delete D.bewertet[id];
  else { D.bewertet[id] = gut; lernen(o, gut ? 1 : -1); }
  merken();
  zeichnen();
}
function tragen(o, an) {
  for (const t of D.teile) {
    t.getragen = t.getragen.filter(d => d !== tag);
    if (an && o.teile.includes(t.id)) t.getragen.push(tag);
  }
  D.plaene[tag].fix = true;
}

// ---------- Sicherung einrichten ----------
function sicherungBlatt(fehler = '') {
  const user = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '', repo = sich?.repo || (user ? `${user}/garderobe-daten` : '');
  const schluessel = 'https://github.com/settings/personal-access-tokens/new?name=Garderobe&description=Sicherung+der+Garderobe-App&contents=write';
  oeffnen('Automatische Sicherung', `<ol style="margin:0 0 18px"><li><a href="https://github.com/new?name=garderobe-daten&visibility=private" target="_blank" rel="noopener">Neue Ablage erstellen</a>: Name <b>garderobe-daten</b>, unbedingt <b>Private</b> wählen.</li>
    <li><a href="${schluessel}" target="_blank" rel="noopener">Schlüssel erstellen</a>: bei «Repository access» <b>Only select repositories</b> und dann <b>garderobe-daten</b> wählen. Bei «Permissions» muss <b>Contents: Read and write</b> stehen. Als Ablaufdatum das längste wählen.</li><li>Den Schlüssel kopieren und hier einsetzen.</li></ol>
    <label class="feld">Ablage<input id="srepo" value="${esc(repo)}" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="name/garderobe-daten"></label>
    <label class="feld">Schlüssel<input id="stoken" type="password" autocomplete="off" placeholder="github_pat_…"></label>
    <p class="leise klein" style="margin-bottom:14px">Der Schlüssel bleibt auf diesem Gerät und gilt nur für diese eine Ablage. Bewahre ihn auch in deinem Passwort-Manager auf.</p>
    <p id="sinfo" class="fehler" role="status" style="margin-bottom:12px">${esc(fehler)}</p><button class="knopf" data-a="verbinden">Verbinden</button>${sich ? '<button class="knopf weg" data-a="trennen">Verbindung auf diesem Gerät entfernen</button>' : ''}`);
}
async function verbinden(knopf) {
  const repo = $('#srepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), token = $('#stoken').value.trim() || (sich?.repo === repo ? sich.token : '');
  const sage = (t, f = true) => { const e = $('#sinfo'); if (e) { e.textContent = t; e.className = f ? 'fehler' : 'leise'; } };
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return sage('Der Name der Ablage braucht die Form name/garderobe-daten.');
  if (!token) return sage('Bitte setze den Schlüssel ein.');
  knopf.disabled = true;
  sage('Verbindung wird geprüft', false);
  const vorher = sich, gleich = sich?.repo === repo ? sich : null, probe = { repo, token, sha: gleich?.sha || null, bilder: gleich?.bilder || {}, zuletzt: gleich?.zuletzt || null, offen: true };
  try {
    const s = new Sicherung(probe);
    await s.pruefen();
    const fern = await s.hatStand();
    sich = probe;
    if (fern && !D.teile.length) {
      await zurueckholen(t => sage(t, false));
      blatt.close();
      ansicht = 'schrank';
      zeichnen(true);
      melden(`${D.teile.length} Kleidungsstücke zurückgeholt`);
      wetterHolen(true);
      return;
    }
    await setzen('sicherung', sich);
    sichFehler = null;
    blatt.close();
    ansicht = 'mehr';
    zeichnen(true);
    await sichern(); // Liegt schon ein Stand dort, fragt die Seite, welcher gelten soll
  } catch (e) {
    sich = vorher;
    knopf.disabled = false;
    sage(e.message);
  }
}

// ---------- Aktionen ----------
const ortBlatt = ziel => { ortZiel = ziel; oeffnen('Ort wählen', '<label class="feld">Stadt oder Ort<input data-e="ortsuche" autocomplete="off" enterkeyhint="search"></label><div id="treffer"></div>'); $('[data-e=ortsuche]').focus(); };
let ortZiel = 'einst', reiseNeu = null, treffer = [], suchUhr, T = null;

function reiseBlatt(fehler = '') {
  oeffnen('Reise planen', `<button class="zeile" data-a="ziel"><span>Ziel</span><span class="leise">${esc(reiseNeu.ort?.name || 'Wählen')}</span></button>
    <label class="zeile"><span>Hinreise</span><input type="date" data-e="von" value="${reiseNeu.von}" min="${Tag.heute()}"></label>
    <label class="zeile"><span>Rückreise</span><input type="date" data-e="bis" value="${reiseNeu.bis}" min="${reiseNeu.von}" max="${Tag.plus(reiseNeu.von, 29)}"></label>
    <div class="wahl" style="margin-top:16px" role="group" aria-label="Anlass">${Object.entries(ANLAESSE).map(([k, v]) => druck(reiseNeu.anlass === k, `data-a="reiseanlass" data-v="${k}"`, v, '')).join('')}</div>
    <p class="leise klein">Für Tage, die mehr als zwei Wochen entfernt sind, dient das Wetter vom Vorjahr als Schätzung.</p><p class="fehler" role="status" style="margin:12px 0">${esc(fehler)}</p><button class="knopf" data-a="reiseplanen" ${reiseNeu.ort ? '' : 'disabled'}>Packliste erstellen</button>`);
}
const fragen = (kopf, text, knopf, aktion) => oeffnen(kopf, `<p style="margin-bottom:20px">${text}</p><button class="knopf" style="background:var(--rot)" data-a="${aktion}">${knopf}</button><button class="knopf zweit" data-a="zu">Abbrechen</button>`);
const outfit = id => D.plaene[tag].outfits.find(o => o.id === id);

const A = {
  seite(v) { ansicht = v; if (v === 'reisen') reiseId = null; zeichnen(true); $('#seite').focus({ preventScroll: true }); },
  zu: schliessen,
  tag(v) { tag = v; stufe = 'schlicht'; zeichnen(); },
  stufe(v) { const o = $('.outfits'), z = o.querySelector(`[data-stufe=${v}]`); o.scrollTo({ left: z.offsetLeft - o.firstElementChild.offsetLeft, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); },
  anlass(v) { const p = D.plaene[tag]; if (p.anlass === v) return; D.plaene[tag] = { ...neuerPlan(p.wetter, v, p.runde), fix: true }; merken(); zeichnen(); },
  neu() { const p = D.plaene[tag]; D.plaene[tag] = { ...neuerPlan(p.wetter, p.anlass, p.runde + 1), fix: true }; merken(); zeichnen(); melden('Drei neue Vorschläge'); },
  tragen(v) { const o = outfit(v); tragen(o, !getragen(tag, o)); merken(); zeichnen(); },
  gut: v => bewerten(v, true), schlecht: v => bewerten(v, false),
  tauschen(v, b) {
    const o = outfit(b.dataset.o), t = teil(v), p = D.plaene[tag];
    const l = berater({ teile: D.teile, wetter: p.wetter, anlass: p.anlass, teilWert: D.teilWert, paarWert: D.paarWert, haut: D.einst.haut, runde: p.runde }).alternativen(t, o);
    T = { o, t };
    oeffnen(`${ARTEN[t.art][0]} tauschen`, l.length ? `<p class="leise" style="margin-bottom:14px">Am besten passende zuerst</p><div class="gitter eng">${l.map(x => kachel(x, 'data-a="gegen"')).join('')}</div>` : leer('schrank', 'Nichts zum Tauschen', `Du hast noch kein anderes Teil aus dem Bereich ${BEREICHE[bereich(t)]}.`));
  },
  gegen(v) {
    const { o, t } = T, war = getragen(tag, o);
    o.teile[o.teile.indexOf(t.id)] = v;
    o.id = crypto.randomUUID(); // neue Kombination, neue Bewertung
    if (war) tragen(o, true);
    D.plaene[tag].fix = true;
    merken();
    blatt.close();
    zeichnen();
  },
  wetter: () => wetterHolen(true),
  ortwahl: () => ortBlatt('einst'), ziel: () => ortBlatt('reise'),
  ort(v) {
    if (ortZiel === 'reise') { reiseNeu.ort = treffer[v]; return reiseBlatt(); }
    D.einst.ort = treffer[v];
    merken();
    blatt.close();
    zeichnen();
    wetterHolen(true);
  },
  look(v) { D.einst.look = v; merken(); zeichnen(); },
  elook(v) { D.einst.look = v; merken(); formular(); },
  filter(v) { filter = v; zeichnen(); },
  erfassen: erfassenStart,
  ohnefoto() { warteschlange = []; E = { neu: true, kopf: 'Neues Teil', t: neuesTeil() }; formular(); },
  bearbeiten(v) { E = { neu: false, kopf: titel(teil(v)), t: structuredClone(teil(v)) }; formular(); },
  art(v) { Object.assign(E.t, { art: v, waerme: ARTEN[v][2], regenfest: v === 'regenjacke' }); formular(); },
  dreh() { E.grad = (E.grad + 90) % 360; vorschau(); },
  weiter: () => naechstes(),
  sichernteil: (v, b) => teilSichern(b),
  loeschen: () => fragen('Dieses Teil löschen?', 'Bild und Angaben werden entfernt, auch aus der Sicherung.', 'Löschen', 'wirklichweg'),
  async wirklichweg() {
    const { id } = E.t;
    D.teile = D.teile.filter(t => t.id !== id);
    for (const [k, p] of Object.entries(D.plaene)) if (p.outfits.some(o => o.teile.includes(id))) { p.outfits = []; delete p.fix; if (k < Tag.heute()) delete D.plaene[k]; }
    await bildLoeschen(id);
    urlWeg(id);
    planen();
    blatt.close();
    zeichnen();
  },
  reiseneu() { const h = Tag.heute(); reiseNeu = { ort: null, von: Tag.plus(h, 1), bis: Tag.plus(h, 4), anlass: 'freizeit' }; reiseBlatt(); },
  reiseanlass(v) { reiseNeu.anlass = v; reiseBlatt(); },
  async reiseplanen(v, b) {
    const n = reiseNeu, f = fehlend(D.teile, n.anlass);
    if (f.length) return reiseBlatt(`Für ${ANLAESSE[n.anlass]} fehlen noch: ${f.map(x => BEREICHE[x]).join(' und ')}.`);
    b.disabled = true;
    b.textContent = 'Koffer wird geplant';
    try {
      const w = await reisewetter(n.ort, n.von, n.bis);
      const r = { id: crypto.randomUUID(), ...n, ...kofferPlanen({ teile: D.teile, wetter: w, anlass: n.anlass, teilWert: D.teilWert, paarWert: D.paarWert, haut: D.einst.haut }) };
      D.reisen.push(r);
      D.reisen.sort((a, c) => a.von < c.von ? -1 : 1);
      merken();
      if (blatt.open) blatt.close();
      ansicht = 'reisen'; reiseId = r.id; reiseTeil = 'liste';
      zeichnen(true);
    } catch { reiseBlatt('Das Wetter für dieses Ziel liess sich nicht laden. Prüfe die Internetverbindung.'); }
  },
  reise(v) { reiseId = v; reiseTeil = 'liste'; zeichnen(true); },
  reiseteil(v) { reiseTeil = v; zeichnen(); },
  packen(v) { const q = D.reisen.find(r => r.id === reiseId).liste.find(x => x.id === v); q.ok = !q.ok; merken(); zeichnen(); },
  reiseweg: () => fragen('Diese Reise löschen?', 'Packliste und Tagesoutfits werden entfernt. Deine Kleider bleiben im Schrank.', 'Reise löschen', 'reisewirklichweg'),
  reisewirklichweg() { D.reisen = D.reisen.filter(r => r.id !== reiseId); reiseId = null; merken(); blatt.close(); zeichnen(true); },
  vergessen: () => fragen('Gelernte Vorlieben zurücksetzen?', 'Alle Bewertungen mit Daumen hoch und runter werden vergessen.', 'Zurücksetzen', 'wirklichvergessen'),
  wirklichvergessen() { D.teilWert = {}; D.paarWert = {}; D.bewertet = {}; merken(); blatt.close(); melden('Vorlieben zurückgesetzt'); },
  sicherung: () => sicherungBlatt(),
  verbinden: (v, b) => verbinden(b),
  async trennen() { sich = null; sichFehler = null; clearTimeout(uhr); await setzen('sicherung', null); blatt.close(); zeichnen(); },
  jetztsichern: () => sichern(),
  lokal: () => fragen('Stand von diesem Gerät behalten?', 'Der andere Stand in der Sicherung wird durch den von diesem Gerät ersetzt.', 'Ersetzen', 'lokalja'),
  lokalja() { blatt.close(); sichern(true); },
  fern: () => fragen('Stand aus der Sicherung laden?', 'Kleider und Bilder auf diesem Gerät werden durch die Sicherung ersetzt.', 'Laden', 'fernja'),
  async fernja() {
    oeffnen('Sicherung wird geladen', '<div class="warten"><div class="kreis"></div><p id="stand" role="status">Verbindung wird aufgebaut</p></div>');
    try { await zurueckholen(t => { if ($('#stand')) $('#stand').textContent = t; }); melden('Sicherung geladen'); } catch (e) { sichFehler = e; }
    blatt.close();
    zeichnen();
  },
  async datei(v, b) {
    b.disabled = true;
    const bilder = {};
    for (const t of D.teile) if (t.foto) { const p = await bildHolen(t.id); if (p) bilder[t.id] = zuBase64(p); }
    const f = new File([JSON.stringify({ garderobe: 1, daten: D, bilder })], `Garderobe Sicherung ${Tag.heute()}.json`, { type: 'application/json' });
    b.disabled = false;
    if (istIos && navigator.canShare?.({ files: [f] })) return navigator.share({ files: [f] }).catch(() => {});
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  },
  async dateija() {
    try { await uebernehmen(ladeDatei.daten, Object.entries(ladeDatei.bilder || {}).map(([id, b]) => [id, vonBase64(b)])); if (sich) merken(); melden('Sicherungsdatei geladen'); } catch (e) { melden(e.message); }
    ladeDatei = null;
    blatt.close();
    zeichnen();
  }
};
let ladeDatei = null;

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b);
  else if (e.target === blatt && !E?.gezeigt) schliessen();
});

document.addEventListener('change', async e => {
  const x = e.target, c = x.dataset.c, f = x.dataset.e;
  if (c === 'fotos' && x.files.length) { warteschlange = [...x.files]; gesamt = warteschlange.length; naechstes(); }
  if (c === 'haut') { D.einst.haut = x.checked; planen(); }
  if (c === 'gps') {
    if (!x.checked && !D.einst.letzterOrt) { x.checked = true; return ortBlatt('einst'); }
    D.einst.ort = x.checked ? null : D.einst.letzterOrt;
    merken();
    zeichnen();
    if (!x.checked) ortBlatt('einst');
    else wetterHolen(true);
  }
  if (c === 'posten' && x.value.trim()) { D.reisen.find(r => r.id === reiseId).liste.push({ id: crypto.randomUUID(), text: x.value.trim(), teil: null, ok: false }); merken(); zeichnen(); }
  if (c === 'dateiladen' && x.files[0]) {
    try {
      ladeDatei = JSON.parse(await x.files[0].text());
      if (!ladeDatei.garderobe) throw 0;
      fragen('Sicherungsdatei laden?', 'Kleider und Bilder auf diesem Gerät werden durch die Datei ersetzt.', 'Laden', 'dateija');
    } catch { melden('Diese Datei ist keine Sicherung von Garderobe.'); }
    x.value = '';
  }
  if (f === 'muster') { E.t.muster = x.value; formular(); }
  if (f === 'waerme') E.t.waerme = +x.value;
  if (f === 'regenfest' || f === 'favorit') E.t[f] = x.checked;
  if (f === 'anlass') E.t.anlaesse = x.checked ? [...E.t.anlaesse, x.value] : E.t.anlaesse.filter(a => a !== x.value);
  if (f === 'von' && x.value) { reiseNeu.von = x.value; if (reiseNeu.bis < x.value) reiseNeu.bis = x.value; if (Tag.abstand(x.value, reiseNeu.bis) > 29) reiseNeu.bis = Tag.plus(x.value, 29); reiseBlatt(); }
  if (f === 'bis' && x.value) reiseNeu.bis = x.value < reiseNeu.von ? reiseNeu.von : x.value > Tag.plus(reiseNeu.von, 29) ? Tag.plus(reiseNeu.von, 29) : x.value;
});

document.addEventListener('input', e => {
  const x = e.target, f = x.dataset.e;
  if (f === 'name') E.t.name = x.value.trim();
  if (f === 'farbe' || f === 'farbe2') { E.t[f] = x.value; $('#fname').textContent = farbname(E.t.farbe); vorschau(); }
  if (f === 'grad') { E.grad = Math.round(E.grad / 90) * 90 + +x.value; vorschau(); }
  if (f === 'ortsuche') {
    clearTimeout(suchUhr);
    const q = x.value.trim();
    suchUhr = setTimeout(async () => {
      if (q.length < 2) return;
      let html;
      try {
        treffer = await orte(q);
        html = treffer.map((o, n) => `<button class="zeile" data-a="ort" data-v="${n}">${esc(o.name)}</button>`).join('') || '<p class="leise">Kein Ort mit diesem Namen gefunden.</p>';
      } catch { html = '<p class="fehler">Die Suche braucht eine Internetverbindung.</p>'; }
      if ($('#treffer') && $('[data-e=ortsuche]').value.trim() === q) $('#treffer').innerHTML = html;
    }, 300);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { if (sich?.offen) sichern(); return; }
  if (tag < Tag.heute()) { tag = Tag.heute(); if (ansicht === 'heute') zeichnen(); }
  wetterHolen();
  if (sich?.offen) sichern();
});
// Bleibt die App über Nacht offen, kommen die neuen Outfits von selbst
setInterval(() => {
  if (document.visibilityState !== 'visible' || blatt.open || !D.teile.length) return;
  if (tag < Tag.heute()) { tag = Tag.heute(); if (ansicht === 'heute') zeichnen(); }
  if (!frisch()) wetterHolen();
}, 6e4);
addEventListener('online', () => { wetterHolen(wetterFehler); if (sich?.offen) sichern(); });

// ---------- Start ----------
try {
  const d = await holen('daten');
  if (d) D = { ...LEER(), ...d, einst: { ...LEER().einst, ...d.einst } };
  sich = await holen('sicherung') || null;
} catch { melden('Der Speicher ist nicht verfügbar. Ist der private Modus eingeschaltet?'); }
zeichnen();
if (D.teile.length) wetterHolen();
if (sich?.offen) sichern();
navigator.serviceWorker?.register('sw.js').catch(() => {});
