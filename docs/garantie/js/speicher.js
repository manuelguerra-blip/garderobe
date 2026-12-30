// Speichert auf dem iPhone (IndexedDB) und sichert automatisch in eine private GitHub-Ablage.

const db = new Promise((ok, nein) => {
  const r = indexedDB.open('garantie', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('belege'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => nein(r.error);
});
async function tx(lager, art, tun) {
  const d = await db;
  return new Promise((ok, nein) => {
    const t = d.transaction(lager, art), r = tun(t.objectStore(lager));
    t.oncomplete = () => ok(r?.result);
    t.onerror = t.onabort = () => nein(t.error);
  });
}
export const holen = k => tx('kv', 'readonly', s => s.get(k));
export const setzen = (k, v) => tx('kv', 'readwrite', s => s.put(v, k));
export const belegHolen = id => tx('belege', 'readonly', s => s.get(id));
export const belegSetzen = (id, puffer) => tx('belege', 'readwrite', s => s.put(puffer, id));
export const belegLoeschen = id => tx('belege', 'readwrite', s => s.delete(id));
export const belegIds = () => tx('belege', 'readonly', s => s.getAllKeys());
export const allesLeeren = async () => { await tx('belege', 'readwrite', s => s.clear()); };

export function zuBase64(puffer) {
  const b = new Uint8Array(puffer);
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}
export const vonBase64 = t => Uint8Array.from(atob(t), z => z.charCodeAt(0)).buffer;

// ---------- Automatische Sicherung ----------
export class SicherungsFehler extends Error {
  constructor(text, art) { super(text); this.art = art; }
}

/**
 * Zustand (nur auf diesem Gerät): { repo, token, sha, belege: {datei: sha}, zuletzt, offen }
 * sha merkt sich den zuletzt bekannten Stand. Weicht der Stand in GitHub ab, hat ein anderes Gerät
 * gesichert, und es wird nie ungefragt überschrieben.
 */
export class Sicherung {
  constructor(zustand) { this.z = zustand; }

  async api(pfad, optionen = {}, roh = false) {
    let a;
    try {
      a = await fetch(`https://api.github.com/repos/${this.z.repo}${pfad}`, {
        ...optionen, cache: 'no-store',
        headers: { Authorization: `Bearer ${this.z.token}`, Accept: roh ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' }
      });
    } catch {
      throw new SicherungsFehler('Keine Internetverbindung. Die Sicherung wird später nachgeholt.', 'netz');
    }
    if (a.status === 404) return null;
    if (a.status === 401) throw new SicherungsFehler('Der Schlüssel ist ungültig oder abgelaufen. Erstelle in GitHub einen neuen und trag ihn hier ein.', 'schluessel');
    if (a.status === 409 || a.status === 422) throw new SicherungsFehler('In der Sicherung liegt ein anderer Stand.', 'konflikt');
    if (a.status === 403 || a.status === 429) throw new SicherungsFehler('GitHub lässt das Schreiben nicht zu. Prüfe, ob der Schlüssel bei «Contents» auf «Read and write» steht.', 'recht');
    if (!a.ok) throw new SicherungsFehler(`GitHub antwortet nicht richtig (${a.status}). Die Sicherung wird später nachgeholt.`, 'netz');
    return a;
  }

  async pruefen() {
    const a = await this.api('');
    if (!a) throw new SicherungsFehler('Diese Ablage wurde nicht gefunden. Prüfe den Namen und ob der Schlüssel für sie gilt.', 'recht');
    if (!(await a.json()).private) throw new SicherungsFehler('Diese Ablage ist öffentlich. Stell sie in GitHub auf «Private», sonst könnte jeder deine Rechnungen sehen.', 'recht');
  }

  // Dateien eines Ordners als { name: sha }
  async liste(ordner) {
    const a = await this.api(`/contents/${ordner}`);
    if (!a) return {};
    const l = await a.json();
    return Object.fromEntries((Array.isArray(l) ? l : []).map(f => [f.name, f.sha]));
  }

  async schreiben(pfad, base64, sha) {
    const a = await this.api(`/contents/${pfad}`, {
      method: 'PUT', body: JSON.stringify({ message: 'Automatische Sicherung', content: base64, ...(sha && { sha }) })
    });
    if (!a) throw new SicherungsFehler('GitHub lässt das Schreiben nicht zu. Prüfe, ob der Schlüssel bei «Contents» auf «Read and write» steht.', 'recht');
    return (await a.json()).content.sha;
  }

  // Zuerst neue Belege, zuletzt die Daten: So verweist die Sicherung nie auf fehlende Belege.
  async sichern(daten, erzwingen, status = () => {}) {
    const fern = (await this.liste(''))['garantie.json'];
    if (!erzwingen && fern && fern !== this.z.sha) throw new SicherungsFehler('In der Sicherung liegt ein anderer Stand.', 'konflikt');
    const da = await this.liste('belege'), namen = [...new Set(daten.garantien.filter(g => g.beleg).map(g => `${g.beleg.id}.${g.beleg.typ}`))];
    for (const [i, name] of namen.entries()) {
      if (da[name]) continue; // Belege ändern sich nie, jeder neue hat eine neue Nummer
      const b = await belegHolen(name.split('.')[0]);
      if (!b) continue;
      status(`Beleg ${i + 1} von ${namen.length} wird gesichert`);
      await this.schreiben(`belege/${name}`, zuBase64(b));
    }
    this.z.sha = await this.schreiben('garantie.json', zuBase64(new TextEncoder().encode(JSON.stringify(daten, null, 1))), fern);
    for (const [name, sha] of Object.entries(da)) {
      if (!namen.includes(name)) await this.api(`/contents/belege/${name}`, { method: 'DELETE', body: JSON.stringify({ message: 'Automatische Sicherung', sha }) });
    }
    this.z.zuletzt = Date.now();
    this.z.offen = false;
    await setzen('sicherung', this.z);
  }

  // Lädt alles, bevor lokal etwas ersetzt wird.
  async laden(status = () => {}) {
    const fern = (await this.liste(''))['garantie.json'];
    if (!fern) return null;
    const daten = await (await this.api('/contents/garantie.json', {}, true)).json();
    const da = Object.keys(await this.liste('belege')), belege = new Map();
    for (const [i, name] of da.entries()) {
      status(`Beleg ${i + 1} von ${da.length} wird geladen`);
      const a = await this.api(`/contents/belege/${name}`, {}, true);
      if (a) belege.set(name.split('.')[0], await a.arrayBuffer());
    }
    return { daten, belege, sha: fern };
  }

  async hatStand() { return !!(await this.liste(''))['garantie.json']; }

  // Legt den täglichen E-Mail-Ablauf in der privaten Ablage an oder aktualisiert ihn.
  async mailEinrichten() {
    for (const [ordner, name] of [['.github', 'erinnern.mjs'], ['.github/workflows', 'erinnern.yml']]) {
      const inhalt = await (await fetch(new URL(`../ablauf/${name}`, import.meta.url), { cache: 'no-cache' })).text();
      const bytes = new TextEncoder().encode(inhalt), da = (await this.liste(ordner))[name];
      const kopf = new TextEncoder().encode(`blob ${bytes.length}\0`), alles = new Uint8Array(kopf.length + bytes.length);
      alles.set(kopf);
      alles.set(bytes, kopf.length);
      const sha = [...new Uint8Array(await crypto.subtle.digest('SHA-1', alles))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (da === sha) continue;
      try { await this.schreiben(`${ordner}/${name}`, zuBase64(bytes), da); } catch (e) {
        if (e.art !== 'recht') throw e;
        throw new SicherungsFehler('Für die E-Mails fehlt dem Schlüssel ein Recht. Stell bei «Workflows» auf «Read and write».', 'recht');
      }
    }
    this.z.mail = true;
    await setzen('sicherung', this.z);
  }
  async mailTesten() {
    const da = (await this.liste(''))['test.json'];
    await this.schreiben('test.json', zuBase64(new TextEncoder().encode(JSON.stringify({ zeit: new Date().toISOString() }))), da);
  }
}
