// Wetter von open-meteo.com (gratis, ohne Konto, CC BY 4.0). Der Ort wird auf rund 1 km gerundet.
import { Tag } from './logik.js';

async function json(url) {
  const a = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!a.ok) throw new Error('Wetterdienst nicht erreichbar');
  return a.json();
}

export async function orte(text) {
  const d = await json(`https://geocoding-api.open-meteo.com/v1/search?count=8&language=de&name=${encodeURIComponent(text)}`);
  return (d.results || []).map(o => ({ name: [...new Set([o.name, o.admin1, o.country])].filter(Boolean).join(', '), lat: o.latitude, lon: o.longitude }));
}

const basis = o => `latitude=${o.lat.toFixed(2)}&longitude=${o.lon.toFixed(2)}&timezone=auto`;
const STUNDEN = 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m';

// Fasst die Stunden von 7 bis 21 Uhr zu einem Tag zusammen
export function tage(s) {
  const nachTag = {};
  s.time.forEach((z, i) => {
    const h = +z.slice(11, 13);
    if (h >= 7 && h <= 21) (nachTag[z.slice(0, 10)] ??= []).push(i);
  });
  return Object.keys(nachTag).sort().flatMap(tag => {
    const w = feld => nachTag[tag].map(i => s[feld]?.[i]).filter(v => v != null);
    const t = w('temperature_2m'), g = w('apparent_temperature'), codes = w('weather_code');
    if (!t.length || !g.length) return [];
    const menge = w('precipitation').reduce((a, b) => a + b, 0);
    // Niederschlag zählt ab drei Stunden, sonst gewinnt der häufigste Zustand
    const nasse = codes.filter(c => c >= 51), quelle = nasse.length >= 3 ? nasse : codes.filter(c => c < 51), zahl = {};
    for (const c of quelle) zahl[c] = (zahl[c] || 0) + 1;
    const code = +(Object.entries(zahl).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? codes[0] ?? 3);
    return [{
      tag, tMin: Math.min(...t), tMax: Math.max(...t), gMin: Math.min(...g), gMax: Math.max(...g), code,
      regen: s.precipitation_probability ? Math.max(0, ...w('precipitation_probability')) : menge > 1 ? 70 : menge > 0.2 ? 40 : 10,
      wind: Math.max(0, ...w('wind_speed_10m')), uv: Math.max(0, ...w('uv_index'))
    }];
  });
}

export const vorhersage = async (ort, n = 8) => tage((await json(
  `https://api.open-meteo.com/v1/forecast?${basis(ort)}&hourly=${STUNDEN},precipitation_probability,uv_index&forecast_days=${n}`)).hourly);

// Vorhersage, soweit vorhanden. Danach Werte vom Vorjahr als Schätzung.
export async function reisewetter(ort, von, bis) {
  const alle = Tag.liste(von, bis), da = (await vorhersage(ort, 16)).filter(w => alle.includes(w.tag));
  const fehlt = alle.filter(t => !da.some(w => w.tag === t));
  if (fehlt.length) {
    const d = await json(`https://archive-api.open-meteo.com/v1/archive?${basis(ort)}&hourly=${STUNDEN},precipitation` +
      `&start_date=${Tag.plus(fehlt[0], -364)}&end_date=${Tag.plus(fehlt.at(-1), -364)}`);
    for (const w of tage(d.hourly)) {
      w.tag = Tag.plus(w.tag, 364);
      if (fehlt.includes(w.tag)) da.push({ ...w, geschaetzt: true });
    }
  }
  return da.sort((a, b) => a.tag < b.tag ? -1 : 1);
}

export const standort = () => new Promise(ok => {
  if (!navigator.geolocation) return ok(null);
  navigator.geolocation.getCurrentPosition(p => ok({ name: 'Mein Standort', lat: p.coords.latitude, lon: p.coords.longitude }),
    () => ok(null), { maximumAge: 6e5, timeout: 15000 });
});
