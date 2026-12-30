// Speichert auf dem iPhone (IndexedDB) und sichert automatisch in eine private GitHub-Ablage.

const db = new Promise((ok, nein) => {
  const r = indexedDB.open('training', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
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

export function zuBase64(puffer) {
  const b = new Uint8Array(puffer);
  let s = '';
  for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
  return btoa(s);
}

// ---------- Automatische Sicherung ----------
export class SicherungsFehler extends Error {
  constructor(text, art) { super(text); this.art = art; }
}

/**
 * Zustand (nur auf diesem Gerät): { repo, token, sha, zuletzt, offen }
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
    if (!(await a.json()).private) throw new SicherungsFehler('Diese Ablage ist öffentlich. Stell sie in GitHub auf «Private», sonst könnte jeder deine Trainings sehen.', 'recht');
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

  async sichern(daten, erzwingen) {
    const fern = (await this.liste(''))['training.json'];
    if (!erzwingen && fern && fern !== this.z.sha) throw new SicherungsFehler('In der Sicherung liegt ein anderer Stand.', 'konflikt');
    this.z.sha = await this.schreiben('training.json', zuBase64(new TextEncoder().encode(JSON.stringify(daten))), fern);
    this.z.zuletzt = Date.now();
    this.z.offen = false;
    await setzen('sicherung', this.z);
  }
  async laden() {
    const fern = (await this.liste(''))['training.json'];
    if (!fern) return null;
    return { daten: await (await this.api('/contents/training.json', {}, true)).json(), sha: fern };
  }
  async hatStand() { return !!(await this.liste(''))['training.json']; }
  // Garmin-Daten legt Claude in derselben privaten Ablage ab
  async garmin() {
    const a = await this.api('/contents/garmin.json', {}, true);
    return a ? a.json() : null;
  }
}
