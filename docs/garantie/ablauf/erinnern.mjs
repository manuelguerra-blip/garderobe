import { readFileSync, existsSync } from 'node:fs';

const { GH_TOKEN, GITHUB_REPOSITORY: repo, GITHUB_REPOSITORY_OWNER: besitzer, GITHUB_API_URL: api = 'https://api.github.com', TEST } = process.env;
const heute = process.env.HEUTE || new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' }).format(new Date());

async function gh(pfad, daten) {
  const a = await fetch(`${api}/repos/${repo}${pfad}`, {
    method: daten ? 'POST' : 'GET', body: daten && JSON.stringify(daten),
    headers: { Authorization: `Bearer ${GH_TOKEN}`, Accept: 'application/vnd.github+json' }
  });
  if (!a.ok) throw new Error(`GitHub: ${a.status} ${await a.text()}`);
  return a.json();
}
const notiz = (title, body) => gh('/issues', { title, body: `@${besitzer}\n\n${body}`, assignees: [besitzer] });

const text = k => k.split('-').reverse().join('.');
const tage = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
// Eingegebenen Text entschärfen, damit er die Notiz nicht verändert
const klar = s => String(s ?? '').replace(/[\r\n|<>`@#\[\]]/g, ' ').trim();

if (TEST === 'true') {
  await notiz('Test: Garantie-Erinnerungen funktionieren', 'Diese E-Mail kommt von deiner Garantie-App. Ab jetzt wirst du einen Monat vor Ablauf jeder Garantie so benachrichtigt.');
}

const daten = existsSync('garantie.json') ? JSON.parse(readFileSync('garantie.json', 'utf8')) : { garantien: [] };
const gemeldet = new Set();
for (let seite = 1; ; seite++) {
  const l = await gh(`/issues?state=all&per_page=100&page=${seite}`);
  for (const n of l) for (const m of (n.body || '').matchAll(/<!--garantie:([\w-]+)-->/g)) gemeldet.add(m[1]);
  if (l.length < 100) break;
}

for (const g of daten.garantien) {
  // «ende» und «mailTag» rechnet die App aus. Ändert sich das Ablaufdatum, gibt es eine neue Erinnerung.
  const marke = `${g.id}-${g.ende}`;
  if (g.weg || !g.ende || heute < g.mailTag || heute > g.ende || gemeldet.has(marke)) continue;
  const n = tage(heute, g.ende), name = klar(g.produkt) || 'Produkt';
  await notiz(`Garantie läuft ab: ${name} (${text(g.ende)})`, `Die Garantie für **${name}** läuft ${n > 1 ? `in ${n} Tagen` : n ? 'morgen' : 'heute'} ab.

| | |
|---|---|
| Gekauft bei | ${klar(g.haendler) || 'unbekannt'} |
| Kaufdatum | ${text(g.kauf)} |
| Garantie bis | **${text(g.ende)}** |
${g.preis ? `| Preis | CHF ${Number(g.preis).toFixed(2)} |\n` : ''}${g.serie ? `| Seriennummer | ${klar(g.serie)} |\n` : ''}
Prüfe jetzt, ob alles einwandfrei funktioniert. Einen Mangel meldest du am besten schriftlich, bevor die Garantie abläuft. Den Beleg findest du in deiner Garantie-App.

<!--garantie:${marke}-->`);
  console.log('Erinnerung erstellt');
}
