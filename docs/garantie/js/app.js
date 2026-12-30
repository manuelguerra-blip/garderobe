import { Tag, auslesen, ende, rest, mailTag } from './erkennung.js';
import { lesen, zeigen } from './beleg.js';
import { holen, setzen, belegHolen, belegSetzen, belegLoeschen, allesLeeren, zuBase64, vonBase64, Sicherung } from './speicher.js';

const ROT_AB = 100;
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, z => `&#${z.charCodeAt(0)};`);
const zahl = n => n.toLocaleString('de-CH');
const geld = n => `CHF ${n.toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const LEER = () => ({ v: 1, garantien: [] });
const P = {
  mehr: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', zu: '<path d="m6 6 12 12M18 6 6 18"/>',
  beleg: '<path d="M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500L6 21zM9 8h6M9 12h6M9 16h3"/>', plus: '<path d="M12 5v14M5 12h14"/>'
};
const i = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

let D = LEER(), sich = null, suche = '', sichText = '', sichFehler = null, sichLaeuft = false, uhr, schreibt = Promise.resolve(), nurHeute = Tag.heute();
const istIos = /iPhone|iPad/.test(navigator.userAgent), alsApp = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const finde = id => D.garantien.find(g => g.id === id);

function merken() {
  for (const g of D.garantien) { g.ende = ende(g); g.mailTag = mailTag(g); } // braucht der E-Mail-Ablauf
  const stand = structuredClone(D);
  schreibt = schreibt.then(() => setzen('daten', stand)).catch(() => melden('Speichern nicht möglich. Ist auf dem iPhone noch Platz frei?'));
  if (!sich) return;
  sich.offen = true;
  setzen('sicherung', sich);
  clearTimeout(uhr);
  uhr = setTimeout(() => sichern(), 4000);
}
async function belegAufraeumen(id) {
  if (id && !D.garantien.some(g => g.beleg?.id === id)) await belegLoeschen(id);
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
  if (!blatt.open) zeichnen();
  if (!sichFehler && JSON.stringify(D) !== vorher) merken();
}
const sichStatus = () => sichLaeuft ? sichText || 'Wird gesichert' : sichFehler ? sichFehler.message : sich?.offen ? 'Neue Änderungen werden gleich gesichert.'
  : sich?.zuletzt ? `Zuletzt gesichert: ${new Date(sich.zuletzt).toLocaleString('de-CH', { dateStyle: 'medium', timeStyle: 'short' })}` : 'Noch nicht gesichert';
function sichZeigen() {
  const e = $('#sichstatus');
  if (!e) return;
  e.textContent = sichStatus();
  e.className = sichFehler ? 'fehler' : 'leise';
  $('#konflikt').hidden = sichFehler?.art !== 'konflikt';
}
async function uebernehmen(daten, belege) {
  const tag = k => /^\d{4}-\d{2}-\d{2}$/.test(k);
  if (!Array.isArray(daten?.garantien)) throw new Error('Diese Datei ist keine Sicherung der Garantie-App.');
  daten.garantien = daten.garantien.filter(g => /^[\w-]+$/.test(g.id) && tag(g.kauf) && (tag(g.bis) || +g.monate > 0) && (!g.beleg || /^[\w-]+$/.test(g.beleg.id)));
  await allesLeeren();
  for (const [id, b] of belege) await belegSetzen(id, b);
  D = { ...LEER(), ...daten };
  await setzen('daten', structuredClone(D));
}
async function zurueckholen(status) {
  const r = await new Sicherung(sich).laden(status);
  if (!r) return;
  await uebernehmen(r.daten, r.belege);
  Object.assign(sich, { sha: r.sha, zuletzt: Date.now(), offen: false });
  await setzen('sicherung', sich);
  sichFehler = null;
}

// ---------- Helfer ----------
let mUhr;
function melden(t) {
  $('#meldung').textContent = t;
  $('#meldung').classList.add('da');
  clearTimeout(mUhr);
  mUhr = setTimeout(() => $('#meldung').classList.remove('da'), 3200);
}
const blatt = $('#blatt');
let warteschlange = [], gesamt = 0, lauf = 0, E = null; // E: Entwurf { id?, haendler, kauf, produkte, beleg, puffer }
function oeffnen(kopf, inhalt, y = 0) {
  blatt.innerHTML = `<div class="blattkopf"><h2 id="blatttitel">${esc(kopf)}</h2><button class="rund" data-a="zu" aria-label="Schliessen">${i('zu')}</button></div><div class="blattinhalt">${inhalt}</div>`;
  blatt.setAttribute('aria-labelledby', 'blatttitel');
  if (!blatt.open) blatt.showModal();
  blatt.scrollTop = y;
}
blatt.addEventListener('close', () => { warteschlange = []; lauf++; E = null; blatt.innerHTML = ''; });
const warten = t => `<div class="warten"><div class="kreis"></div><p id="stand" role="status">${t}</p></div>`;
const stand = t => { if ($('#stand')) $('#stand').textContent = t; };
const belegKnopf = (text, k = '') => `<label class="knopf ${k}">${text}<input type="file" accept="image/*,application/pdf,.pdf" multiple data-c="belege"></label>`;
const homeHinweis = () => istIos && !alsApp ? '<div class="hinweis"><b>Zuerst auf den Home-Bildschirm legen</b><span>Tippe in Safari auf «Teilen» und dann auf «Zum Home-Bildschirm». Öffne die App danach immer dort. Was du hier im Browser erfasst, erscheint dort nicht.</span></div>' : '';

// ---------- Übersicht ----------
function tageText(n) {
  if (n < 0) return ['aus', 'Abgelaufen', ''];
  return [n <= ROT_AB ? 'rot' : '', zahl(n), n === 1 ? 'Tag' : 'Tage'];
}
function karte(g) {
  const n = rest(g), [k, t, e] = tageText(n), dauer = Math.max(1, Tag.tage(g.kauf, ende(g)));
  return `<button class="garantie" data-a="zeigen" data-v="${g.id}"><span class="was"><b>${esc(g.produkt)}</b><span>${esc(g.haendler || 'Händler unbekannt')}</span><span>bis ${Tag.text(ende(g))}</span></span>
    <span class="zahl ${k}"><b>${t}</b>${e && `<span>${e}</span>`}</span>${n >= 0 ? `<span class="balken ${k}" aria-hidden="true"><i style="width:${Math.min(100, Math.max(1.5, n / dauer * 100))}%"></i></span>` : ''}</button>`;
}
function zeichnen() {
  const s = $('#seite'), da = D.garantien.filter(g => !g.weg);
  if (!da.length && !D.garantien.length) {
    s.innerHTML = `<div class="kopf"><h1>Garantien</h1><button class="rund" data-a="mehr" aria-label="Einstellungen">${i('mehr')}</button></div>
      <div class="leer">${i('beleg')}<h2>Nie mehr eine Garantie verpassen</h2><p>Fotografiere eine Quittung oder wähle eine PDF-Rechnung. Produkt, Händler und Garantiedauer werden automatisch ausgelesen.</p>${homeHinweis()}${belegKnopf('Ersten Beleg hinzufügen')}<button class="knopf zweit" data-a="vonhand">Ohne Beleg eintragen</button><button class="knopf zweit" data-a="verbindung">Sicherung zurückholen</button></div>`;
    return;
  }
  const aktiv = da.filter(g => rest(g) >= 0), bald = aktiv.filter(g => rest(g) <= ROT_AB), wert = aktiv.reduce((a, g) => a + (g.preis || 0), 0);
  s.innerHTML = `<div class="kopf"><h1>Garantien</h1><button class="rund" data-a="mehr" aria-label="Einstellungen">${i('mehr')}</button></div>
    <p class="bilanz"><b>${aktiv.length}</b> aktiv${bald.length ? `, <b>${bald.length}</b> ${bald.length === 1 ? 'läuft' : 'laufen'} bald ab` : ''}${wert ? `, Kaufwert <b>${geld(wert)}</b>` : ''}</p>
    ${homeHinweis()}${sichFehler ? `<button class="hinweis" data-a="mehr"><b>Sicherung prüfen</b><span>${esc(sichFehler.message)}</span></button>` : !sich?.mail ? '<button class="hinweis" data-a="verbindung"><b>E-Mail-Erinnerung einrichten</b><span>Damit du einen Monat vor Ablauf eine E-Mail bekommst. Deine Belege werden dabei gleich gesichert.</span></button>' : ''}
    <input class="suche" type="search" placeholder="Produkt oder Händler suchen" aria-label="Produkt oder Händler suchen" value="${esc(suche)}" enterkeyhint="search"><div id="liste"></div>
    <div class="unten">${belegKnopf(`${i('plus')}Beleg hinzufügen`)}</div>`;
  liste();
}
function liste() {
  const q = suche.toLowerCase().split(/\s+/).filter(Boolean), passt = g => q.every(w => `${g.produkt} ${g.haendler} ${g.notiz || ''} ${g.serie || ''}`.toLowerCase().includes(w));
  const l = D.garantien.filter(passt).sort((a, b) => ende(a) < ende(b) ? -1 : 1), da = l.filter(g => !g.weg);
  const bald = da.filter(g => rest(g) >= 0 && rest(g) <= ROT_AB), spaeter = da.filter(g => rest(g) > ROT_AB), aus = da.filter(g => rest(g) < 0).reverse(), weg = l.filter(g => g.weg);
  const gruppe = (t, x) => x.length ? `<section class="gruppe"><h2>${t}</h2>${x.map(karte).join('')}</section>` : '';
  const zu = (t, x) => x.length ? `<details class="gruppe" ${q.length ? 'open' : ''}><summary>${t} (${x.length})</summary>${x.map(karte).join('')}</details>` : '';
  $('#liste').innerHTML = gruppe('Läuft bald ab', bald) + gruppe(bald.length ? 'Läuft noch länger' : 'Aktiv', spaeter) + zu('Abgelaufen', aus) + zu('Nicht mehr in Besitz', weg)
    || '<p class="leise" style="margin-top:28px">Nichts gefunden.</p>';
}

// ---------- Belege erfassen ----------
async function naechster() {
  const datei = warteschlange.shift();
  if (!datei) { blatt.close(); zeichnen(); return; }
  const mein = ++lauf, kopf = gesamt > 1 ? `Beleg ${gesamt - warteschlange.length} von ${gesamt}` : 'Neuer Beleg';
  oeffnen(kopf, warten('Beleg wird geöffnet'));
  try {
    const b = await lesen(datei, t => mein === lauf && stand(t));
    if (mein !== lauf) return;
    const r = auslesen(b.text), mehrere = r.produkte.length > 1, teuer = r.produkte.some(p => p.preis >= 30);
    E = {
      kopf, haendler: r.haendler, kauf: r.kauf || '', nr: r.nr, puffer: await b.blob.arrayBuffer(), beleg: { id: crypto.randomUUID(), typ: b.typ },
      // Bei mehreren Positionen sind Kleinigkeiten zuerst abgewählt
      produkte: r.produkte.map(p => ({ an: !mehrere || !teuer || p.preis >= 30, produkt: p.name, preis: p.preis, monate: p.monate, bis: p.bis, serie: p.serie, grundlage: p.grundlage }))
    };
    formular();
  } catch (e) {
    if (mein !== lauf) return;
    oeffnen(kopf, `<div class="leer">${i('beleg')}<h2>Das hat nicht geklappt</h2><p>${esc(e.message)}</p>${warteschlange.length ? '<button class="knopf" data-a="weiter">Weiter zum nächsten Beleg</button>' : belegKnopf('Anderen Beleg wählen')}<button class="knopf zweit" data-a="vonhand">Von Hand eintragen</button></div>`);
  }
}

const DAUERN = [6, 12, 24, 36, 48, 60, 72, 84, 120, 180, 240, 300];
const dauerText = m => m % 12 ? `${m} ${m === 1 ? 'Monat' : 'Monate'}` : `${m / 12} ${m === 12 ? 'Jahr' : 'Jahre'}`;
function produktFelder(p, n) {
  const viele = E.produkte.length > 1, w = p.bis != null ? 'datum' : p.monate;
  const kopf = viele ? `<label class="wahl"><input type="checkbox" data-n="${n}" data-e="an" ${p.an ? 'checked' : ''}><span>${esc(p.produkt || `Produkt ${n + 1}`)}</span></label>` : '';
  if (viele && !p.an) return `<div class="produkt nein">${kopf}</div>`;
  const inhalt = `${kopf}<label class="feld">Produkt<input data-n="${n}" data-e="produkt" value="${esc(p.produkt)}" maxlength="120"></label>
    <div class="zwei"><label class="feld">Garantie<select data-n="${n}" data-e="dauer">${[...new Set([...DAUERN, p.monate])].sort((a, b) => a - b).map(m => `<option value="${m}" ${w === m ? 'selected' : ''}>${dauerText(m)}</option>`).join('')}<option value="datum" ${w === 'datum' ? 'selected' : ''}>Bis Datum</option></select></label>
    ${w === 'datum' ? `<label class="feld">Gültig bis<input type="date" data-n="${n}" data-e="bis" value="${p.bis || ''}"></label>` : `<label class="feld">Preis in CHF<input inputmode="decimal" data-n="${n}" data-e="preis" value="${p.preis ? p.preis.toFixed(2) : ''}"></label>`}</div>
    ${p.grundlage === 'gesetz' ? '<p class="notiz">Auf dem Beleg steht keine Garantiedauer. Darum sind 2 Jahre eingesetzt, die übliche gesetzliche Frist in der Schweiz. Gibt der Händler oder Hersteller etwas anderes an, passe es an.</p>' : ''}
    <label class="feld">Seriennummer (freiwillig)<input data-n="${n}" data-e="serie" value="${esc(p.serie)}" maxlength="60" autocapitalize="characters" autocorrect="off" spellcheck="false"></label>
    ${E.id ? `<label class="feld">Notiz<textarea data-n="${n}" data-e="notiz" maxlength="1000">${esc(p.notiz)}</textarea></label>` : ''}`;
  return viele ? `<div class="produkt">${inhalt}</div>` : inhalt;
}
function formular(y = 0) {
  const n = E.produkte.filter(p => p.an).length;
  oeffnen(E.kopf, `${E.puffer ? '<p class="leise" style="margin-bottom:16px">Kurz prüfen, dann sichern.</p>' : ''}<div class="zwei"><label class="feld">Händler<input data-e="haendler" value="${esc(E.haendler)}" maxlength="80"></label>
    <label class="feld">Kaufdatum<input type="date" data-e="kauf" value="${E.kauf}" max="${Tag.heute()}"></label></div>
    ${E.produkte.length > 1 ? '<h2 style="margin:6px 0 12px">Welche Produkte merken?</h2>' : ''}${E.produkte.map(produktFelder).join('')}
    ${E.id ? '' : '<button class="knopf zweit" data-a="produktmehr" style="margin-bottom:12px">Weiteres Produkt auf diesem Beleg</button>'}
    <p id="ffehler" class="fehler" role="alert" style="margin-bottom:12px"></p>
    <button class="knopf" data-a="speichern">${E.id ? 'Änderungen sichern' : `${n > 1 ? `${n} Produkte sichern` : 'Sichern'}${warteschlange.length ? ' und weiter' : ''}`}</button>
    ${warteschlange.length ? '<button class="knopf zweit" data-a="weiter">Diesen Beleg überspringen</button>' : ''}
    ${E.puffer ? '<h2 style="margin:28px 0 12px">Beleg</h2><div id="beleg"></div>' : ''}`, y);
  if (E.puffer) belegZeichnen(E.puffer, E.beleg.typ);
}
async function belegZeichnen(puffer, typ) {
  const ziel = document.createElement('div');
  try { await zeigen(puffer, typ, ziel); } catch (e) { ziel.innerHTML = `<p class="fehler">${esc(e.message)}</p>`; }
  $('#beleg')?.replaceChildren(...ziel.childNodes);
}
async function speichern(b) {
  const an = E.produkte.filter(p => p.an), fehler = (t, e, n) => {
    $('#ffehler').textContent = t;
    const f = blatt.querySelector(`[data-e="${e}"]${n == null ? '' : `[data-n="${n}"]`}`);
    f?.closest('.feld')?.classList.add('fehlt');
    f?.focus();
  };
  blatt.querySelectorAll('.fehlt').forEach(x => x.classList.remove('fehlt'));
  if (!E.kauf || E.kauf > Tag.heute()) return fehler('Bitte gib das Kaufdatum ein.', 'kauf');
  if (!an.length) return fehler('Wähle mindestens ein Produkt aus.', 'an', 0);
  for (const p of an) {
    const n = E.produkte.indexOf(p);
    if (!p.produkt.trim()) return fehler('Bitte gib dem Produkt einen Namen.', 'produkt', n);
    if (p.bis != null && (!p.bis || p.bis < E.kauf)) return fehler('Das Ende der Garantie muss nach dem Kaufdatum liegen.', 'bis', n);
  }
  b.disabled = true;
  try { if (E.puffer) await belegSetzen(E.beleg.id, E.puffer); } catch {
    b.disabled = false;
    return fehler('Der Beleg liess sich nicht speichern. Prüfe, ob auf dem iPhone noch Platz frei ist.', '');
  }
  const felder = p => ({ produkt: p.produkt.trim(), haendler: E.haendler.trim(), kauf: E.kauf, monate: p.monate, bis: p.bis || null, preis: p.preis || null, serie: p.serie.trim(), notiz: (p.notiz || '').trim(), grundlage: p.grundlage });
  if (E.id) Object.assign(finde(E.id), felder(an[0]));
  else D.garantien.push(...an.map(p => ({ id: crypto.randomUUID(), ...felder(p), nr: E.nr || '', beleg: E.puffer ? E.beleg : null, weg: false })));
  navigator.storage?.persist?.();
  const id = E.id;
  merken();
  if (id) { zeichnen(); return A.zeigen(id); }
  melden(an.length > 1 ? `${an.length} Garantien gesichert` : `Garantie bis ${Tag.text(ende(D.garantien.at(-1)))} gesichert`);
  naechster();
}

// ---------- Einstellungen ----------
function verbindung() {
  const user = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '', repo = sich?.repo || (user ? `${user}/garantie-daten` : '');
  oeffnen('E-Mail und Sicherung', `<p class="leise" style="margin-bottom:14px">Deine Belege kommen in eine private Ablage auf GitHub. Dort wird jeden Morgen geprüft, was in einem Monat abläuft. Die E-Mail geht an die Adresse deines GitHub-Kontos.</p>
    <ol><li><a href="https://github.com/new?name=garantie-daten&visibility=private" target="_blank" rel="noopener">Neue Ablage erstellen</a>: Name <b>garantie-daten</b>, unbedingt <b>Private</b> wählen.</li>
    <li><a href="https://github.com/settings/personal-access-tokens/new?name=Garantie&description=Garantie-App&contents=write&workflows=write" target="_blank" rel="noopener">Schlüssel erstellen</a>: bei «Repository access» <b>Only select repositories</b> und <b>garantie-daten</b> wählen. Bei «Permissions» müssen <b>Contents</b> und <b>Workflows</b> auf <b>Read and write</b> stehen. Als Ablaufdatum das längste wählen.</li><li>Den Schlüssel kopieren und hier einsetzen.</li></ol>
    <label class="feld">Ablage<input id="srepo" value="${esc(repo)}" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="name/garantie-daten"></label>
    <label class="feld">Schlüssel<input id="stoken" type="password" autocomplete="off" placeholder="github_pat_…"></label>
    <p class="leise klein" style="margin-bottom:14px">Der Schlüssel bleibt auf diesem Gerät und gilt nur für diese eine Ablage. Bewahre ihn auch in deinem Passwort-Manager auf.</p>
    <p id="sinfo" class="fehler" role="status" style="margin-bottom:12px"></p><button class="knopf" data-a="verbinden">Verbinden</button>${sich ? '<button class="knopf weg" data-a="trennen">Verbindung auf diesem Gerät entfernen</button>' : ''}`);
}
async function verbinden(b) {
  const repo = $('#srepo').value.trim().replace(/^https:\/\/github\.com\//, '').replace(/\/$/, ''), token = $('#stoken').value.trim() || (sich?.repo === repo ? sich.token : '');
  const sage = (t, f = true) => { const e = $('#sinfo'); if (e) { e.textContent = t; e.className = f ? 'fehler' : 'leise'; } };
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) return sage('Der Name der Ablage braucht die Form name/garantie-daten.');
  if (!token) return sage('Bitte setze den Schlüssel ein.');
  b.disabled = true;
  sage('Verbindung wird geprüft', false);
  const vorher = sich, gleich = sich?.repo === repo ? sich : null, probe = { repo, token, sha: gleich?.sha || null, zuletzt: gleich?.zuletzt || null, offen: true, mail: false };
  try {
    const s = new Sicherung(probe);
    await s.pruefen();
    const fern = await s.hatStand();
    sage('E-Mail-Erinnerung wird eingerichtet', false);
    await s.mailEinrichten();
    sich = probe;
    sichFehler = null;
    if (fern && !D.garantien.length) await zurueckholen(t => sage(t, false));
    else { await setzen('sicherung', sich); await sichern(); }
    zeichnen();
    A.mehr();
    if (!sichFehler) melden(fern && D.garantien.length ? `${D.garantien.length} Garantien geladen` : 'Verbunden');
  } catch (e) {
    sich = vorher;
    b.disabled = false;
    sage(e.message);
  }
}
const fragen = (kopf, text, knopf, aktion, v = '') => oeffnen(kopf, `<p style="margin-bottom:20px">${text}</p><button class="knopf rot" data-a="${aktion}" data-v="${v}">${knopf}</button><button class="knopf zweit" data-a="zu">Abbrechen</button>`);

function fallText(g) {
  return `Guten Tag

Am ${Tag.text(g.kauf)} habe ich bei Ihnen folgendes Produkt gekauft:

Produkt: ${g.produkt}${g.serie ? `\nSeriennummer: ${g.serie}` : ''}${g.nr ? `\nRechnungsnummer: ${g.nr}` : ''}

Leider hat es einen Mangel:
[Bitte beschreiben, was nicht funktioniert und seit wann]

Die Garantie läuft bis ${Tag.text(ende(g))}. Ich bitte Sie um eine kostenlose Reparatur oder einen Ersatz. Den Kaufbeleg finden Sie im Anhang.

Bitte teilen Sie mir mit, wie wir weiter vorgehen.

Freundliche Grüsse`;
}
async function belegDatei(g) {
  const b = g.beleg && await belegHolen(g.beleg.id);
  return b && new File([b], `Beleg ${g.produkt.replace(/[^\wäöüÄÖÜ .-]/g, '').slice(0, 50).trim()}.${g.beleg.typ}`, { type: g.beleg.typ === 'pdf' ? 'application/pdf' : 'image/jpeg' });
}
function herunterladen(f) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
}
async function teilen(daten) {
  if (navigator.canShare?.(daten)) return navigator.share(daten).catch(() => {});
  daten.files?.forEach(herunterladen);
}
let ladeDatei = null, fallDatei = null;

const A = {
  zu: () => blatt.close(),
  zeigen(v) {
    const g = finde(v), n = rest(g), [k, t, e] = tageText(n), z = (a, b) => b ? `<div><dt>${a}</dt><dd>${b}</dd></div>` : '';
    oeffnen(g.produkt, `<p class="gross ${k}"><b>${t}</b>${e && `<span>${e} Garantie</span>`}</p><dl>${z('Händler', esc(g.haendler))}${z('Garantie bis', Tag.text(ende(g)))}${z('Gekauft am', Tag.text(g.kauf))}${n >= 0 && !g.weg ? z('E-Mail', sich?.mail ? `ab ${Tag.text(mailTag(g))}` : 'noch nicht eingerichtet') : ''}${z('Preis', g.preis && geld(g.preis))}${z('Seriennummer', esc(g.serie))}${z('Rechnungsnummer', esc(g.nr))}${z('Notiz', esc(g.notiz))}${g.grundlage === 'gesetz' ? z('Grundlage', 'Angenommene 2 Jahre, nicht vom Beleg') : ''}</dl>
      ${n >= 0 ? `<button class="knopf" data-a="fall" data-v="${v}">Garantiefall melden</button>` : ''}${g.beleg ? `<button class="knopf zweit" data-a="belegzeigen" data-v="${v}">Beleg ansehen</button>` : ''}<button class="knopf zweit" data-a="bearbeiten" data-v="${v}">Bearbeiten</button>
      <button class="knopf zweit" data-a="weg" data-v="${v}">${g.weg ? 'Wieder in Besitz' : 'Nicht mehr in Besitz'}</button><button class="knopf weg" data-a="loeschen" data-v="${v}">Löschen</button>`);
  },
  async belegzeigen(v) {
    const g = finde(v), b = await belegHolen(g.beleg.id);
    oeffnen('Beleg', b ? `<div id="beleg">${warten('Beleg wird geöffnet')}</div><button class="knopf" data-a="belegteilen" data-v="${v}">Teilen oder sichern</button><button class="knopf zweit" data-a="zeigen" data-v="${v}">Zurück</button>` : '<p class="fehler">Dieser Beleg ist auf diesem Gerät nicht vorhanden.</p>');
    if (b) belegZeichnen(b, g.beleg.typ);
  },
  async belegteilen(v) { teilen({ files: [await belegDatei(finde(v))] }); },
  async fall(v) {
    const g = finde(v);
    fallDatei = await belegDatei(g);
    oeffnen('Garantiefall melden', `<p class="leise" style="margin-bottom:14px">Ergänze, was defekt ist. Dann schickst du den Text${fallDatei ? ' mit dem Beleg' : ''} an ${esc(g.haendler || 'den Händler')}.</p><label class="feld">Text<textarea id="ftext" rows="15">${esc(fallText(g))}</textarea></label>
      ${fallDatei ? '<button class="knopf" data-a="fallteilen">Mit Beleg senden</button>' : ''}<button class="knopf ${fallDatei ? 'zweit' : ''}" data-a="fallkopieren">Text kopieren</button><button class="knopf zweit" data-a="zeigen" data-v="${v}">Zurück</button>`);
  },
  fallteilen: () => teilen({ title: 'Garantiefall', text: $('#ftext').value, files: [fallDatei] }),
  async fallkopieren(v, b) { try { await navigator.clipboard.writeText($('#ftext').value); b.textContent = 'Kopiert'; } catch { $('#ftext').select(); } },
  bearbeiten(v) { const g = finde(v); E = { id: v, kopf: 'Bearbeiten', haendler: g.haendler, kauf: g.kauf, produkte: [{ an: true, ...g, serie: g.serie || '', notiz: g.notiz || '' }] }; formular(); },
  vonhand() { E = { kopf: 'Garantie eintragen', haendler: '', kauf: '', produkte: [neuesProdukt()] }; formular(); },
  produktmehr() { E.produkte.push(neuesProdukt()); formular(blatt.scrollTop); blatt.querySelector(`[data-e=produkt][data-n="${E.produkte.length - 1}"]`).focus(); },
  speichern: (v, b) => speichern(b),
  weiter: () => naechster(),
  weg(v) { const g = finde(v); g.weg = !g.weg; merken(); blatt.close(); zeichnen(); melden(g.weg ? 'Verschoben. Dafür kommt keine E-Mail mehr.' : 'Wieder in der Übersicht'); },
  loeschen: v => fragen('Garantie löschen?', 'Die Angaben und der Beleg werden entfernt, auch aus der Sicherung. Hängen noch andere Produkte am selben Beleg, bleibt er erhalten.', 'Löschen', 'loeschenja', v),
  async loeschenja(v) { const b = finde(v).beleg?.id; D.garantien = D.garantien.filter(g => g.id !== v); await belegAufraeumen(b); merken(); blatt.close(); zeichnen(); },
  mehr() {
    oeffnen('Einstellungen', `<section class="block"><h2>E-Mail und Sicherung</h2>${sich ? `<p id="sichstatus" class="${sichFehler ? 'fehler' : 'leise'}">${esc(sichStatus())}</p>
      <div id="konflikt" ${sichFehler?.art === 'konflikt' ? '' : 'hidden'}><p>Vielleicht hast du die App auch auf einem anderen Gerät benutzt. Welcher Stand soll gelten?</p><button class="knopf" data-a="fern">Stand aus der Sicherung laden</button><button class="knopf zweit" data-a="lokal" style="margin-bottom:14px">Stand von diesem Gerät behalten</button></div>
      <p>Einen Monat vor Ablauf kommt eine E-Mail an die Adresse deines GitHub-Kontos.</p><button class="knopf" data-a="mailtest">Test-E-Mail senden</button><button class="knopf zweit" data-a="jetzt">Jetzt sichern</button><button class="knopf zweit" data-a="verbindung">Verbindung ändern</button>`
      : '<p class="leise">Richte die private Ablage ein. Dann bekommst du einen Monat vor Ablauf eine E-Mail, und deine Belege sind gesichert, falls du das iPhone wechselst oder verlierst.</p><button class="knopf" data-a="verbindung">Jetzt einrichten</button>'}</section>
      <section class="block"><h2>Von Hand</h2><p><button class="knopf zweit" data-a="vonhand">Garantie ohne Beleg eintragen</button><button class="knopf zweit" data-a="datei">Sicherungsdatei speichern</button><label class="knopf zweit">Sicherungsdatei laden<input type="file" accept=".json,application/json" data-c="datei"></label></p></section>
      <p class="leise klein">Belege werden nur auf diesem Gerät ausgelesen. Texterkennung: Tesseract, PDF: PDF.js (beide Apache-2.0). Angaben zur Garantie ohne Gewähr, massgebend sind Beleg und Vertragsbedingungen.</p>`);
  },
  verbindung, verbinden: (v, b) => verbinden(b),
  async trennen() { sich = null; sichFehler = null; clearTimeout(uhr); await setzen('sicherung', null); blatt.close(); zeichnen(); },
  jetzt: () => sichern(),
  async mailtest(v, b) {
    b.disabled = true;
    try { await new Sicherung(sich).mailTesten(); b.textContent = 'Unterwegs, dauert ein paar Minuten'; } catch (e) { b.disabled = false; sichFehler = e; sichZeigen(); }
  },
  lokal: () => fragen('Stand von diesem Gerät behalten?', 'Der andere Stand in der Sicherung wird ersetzt.', 'Ersetzen', 'lokalja'),
  async lokalja() { blatt.close(); await sichern(true); },
  fern: () => fragen('Stand aus der Sicherung laden?', 'Garantien und Belege auf diesem Gerät werden ersetzt.', 'Laden', 'fernja'),
  async fernja() { oeffnen('Sicherung wird geladen', warten('Verbindung wird aufgebaut')); try { await zurueckholen(stand); melden('Sicherung geladen'); } catch (e) { sichFehler = e; } blatt.close(); zeichnen(); },
  async datei(v, b) {
    b.disabled = true;
    const belege = {};
    for (const id of new Set(D.garantien.map(g => g.beleg?.id).filter(Boolean))) { const p = await belegHolen(id); if (p) belege[id] = zuBase64(p); }
    const f = new File([JSON.stringify({ garantie: 1, daten: D, belege })], `Garantie Sicherung ${Tag.heute()}.json`, { type: 'application/json' });
    b.disabled = false;
    if (istIos) teilen({ files: [f] }); else herunterladen(f);
  },
  async dateija() {
    try { await uebernehmen(ladeDatei.daten, Object.entries(ladeDatei.belege || {}).map(([k, b]) => [k, vonBase64(b)])); merken(); melden('Sicherungsdatei geladen'); } catch (e) { melden(e.message); }
    ladeDatei = null;
    blatt.close();
    zeichnen();
  }
};
const neuesProdukt = () => ({ an: true, produkt: '', preis: null, monate: 24, bis: null, serie: '', grundlage: 'manuell' });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b);
});
document.addEventListener('input', e => {
  const x = e.target, f = x.dataset.e, n = x.dataset.n;
  if (x.classList.contains('suche')) { suche = x.value; return liste(); }
  if (!E || !f) return;
  if (f === 'haendler' || f === 'kauf') E[f] = x.value;
  if (['produkt', 'serie', 'notiz', 'bis'].includes(f)) E.produkte[n][f] = x.value;
  if (f === 'preis') E.produkte[n].preis = parseFloat(x.value.replace(/['’\s]/g, '').replace(',', '.')) || null;
});
document.addEventListener('change', async e => {
  const x = e.target, f = x.dataset.e, p = E?.produkte[x.dataset.n];
  if (x.dataset.c === 'belege' && x.files.length) { warteschlange = [...x.files]; gesamt = warteschlange.length; return naechster(); }
  if (x.dataset.c === 'datei' && x.files[0]) {
    try {
      ladeDatei = JSON.parse(await x.files[0].text());
      if (!ladeDatei.garantie) throw 0;
      fragen('Sicherungsdatei laden?', 'Garantien und Belege auf diesem Gerät werden durch die Datei ersetzt.', 'Laden', 'dateija');
    } catch { melden('Diese Datei ist keine Sicherung der Garantie-App.'); }
    x.value = '';
  }
  if (f === 'an') { p.an = x.checked; formular(blatt.scrollTop); }
  if (f === 'dauer') {
    p.grundlage = 'manuell';
    if (x.value === 'datum') p.bis = E.kauf ? Tag.plusMonate(E.kauf, p.monate) : '';
    else { p.bis = null; p.monate = +x.value; }
    formular(blatt.scrollTop);
  }
});
function auffrischen() {
  if (document.visibilityState === 'hidden') { if (sich?.offen) sichern(); return; }
  if (nurHeute !== Tag.heute()) { nurHeute = Tag.heute(); if (!blatt.open) zeichnen(); }
  if (sich?.offen) sichern();
}
document.addEventListener('visibilitychange', auffrischen);
addEventListener('online', auffrischen);

try {
  D = { ...LEER(), ...await holen('daten') };
  sich = await holen('sicherung') || null;
} catch { melden('Der Speicher ist nicht verfügbar. Ist der private Modus eingeschaltet?'); }
zeichnen();
if (sich?.offen) sichern();
navigator.serviceWorker?.register('sw.js').catch(() => {});
