// Der Muskelkater. Jeder Muskel ist ein eigenes Teil und wächst mit seiner Form (0 bis 100).

const FELL = '#e8853a', DUNKEL = '#b95a1c', HELL = '#ffd9ae', LINIE = '#4a2410', ROSA = '#f2a08e', BAND = '#35c2b0';

export function kater(form, laune = 'fit', hinten = false) {
  const f = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, Math.max(0, Math.min(1, v / 100))]));
  const S = `stroke="${LINIE}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const e = (x, y, rx, ry, fill = FELL, extra = '') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" ${extra}/>`;
  const spiegel = s => `${s}<g transform="translate(400 0) scale(-1 1)">${s}</g>`;
  const p = (d, o = 1, w = 3) => `<path d="${d}" fill="none" stroke="${DUNKEL}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`;
  const zart = v => Math.min(1, Math.max(0, (v - 0.12) * 1.6)); // Konturen erscheinen erst mit Training

  // Beine
  const ob = 25 + 17 * f.beine, wa = 15 + 11 * f.waden, poB = 5 * f.po;
  const bein = `<path d="M${200 + 6} 316 C${206 + ob * 2.05 + poB} 318 ${212 + ob * 1.95 + poB} 352 ${226 + ob * 0.95} 382 C${232 + wa * 1.75} 394 ${230 + wa * 1.55} 418 ${240 + wa * 0.35} 434 L${218 - wa * 0.1} 434 C${222 - wa * 0.85} 416 ${220 - wa * 0.8} 398 ${218} 382 C${206} 364 204 344 206 316 Z" fill="${FELL}" ${S}/>` +
    e(236, 440, 26, 13, HELL, S) + `<path d="M228 436 v8 M240 437 v8" ${S} stroke-width="3" fill="none"/>` +
    (hinten ? p(`M${224 + ob * 0.35} 340 Q${222 + ob * 0.55} 362 ${224 + ob * 0.3} 380`, zart(f.po)) + p(`M229 392 Q${231 + wa * 0.2} 408 230 420`, zart(f.waden))
      : p(`M${214 + ob * 0.6} 334 Q${222 + ob * 0.75} 356 ${222 + ob * 0.35} 374`, zart(f.beine)) + p(`M${212 + ob * 0.15} 350 Q214 368 224 374`, zart(f.beine)));

  // Rumpf: Schultern und Rücken machen oben breit, der Bauch wird mit Training schmaler
  const oben = 48 + 9 * f.brust + 7 * f.schultern, lat = 50 + 24 * f.ruecken + 5 * f.brust, taille = 47 - 9 * f.bauch, huefte = 45 + 6 * f.po;
  const rumpf = `<path d="M${200 - oben} 176 C${200 - lat - 10} 214 ${200 - lat} 250 ${200 - taille} 282 C${200 - taille - 3} 300 ${200 - huefte} 312 ${200 - huefte + 4} 330 Q200 350 ${200 + huefte - 4} 330 C${200 + huefte} 312 ${200 + taille + 3} 300 ${200 + taille} 282 C${200 + lat} 250 ${200 + lat + 10} 214 ${200 + oben} 176 Q200 158 ${200 - oben} 176 Z" fill="${FELL}" ${S}/>`;
  const br = 21 + 9 * f.brust, bh = 14 + 9 * f.brust;
  const vorne = `<path d="M200 ${230 - 6 * f.bauch} C${200 + taille * 0.85} ${232} ${200 + taille * 0.8} 316 200 330 C${200 - taille * 0.8} 316 ${200 - taille * 0.85} 232 200 ${230 - 6 * f.bauch} Z" fill="${HELL}"/>` +
    p('M200 236 V312', zart(f.bauch)) + [252, 272, 292].map(y => p(`M${200 - taille * 0.42} ${y} Q200 ${y + 5} ${200 + taille * 0.42} ${y}`, zart(f.bauch))).join('') +
    (f.bauch < 0.25 ? `<path d="M196 300 q4 5 8 0" fill="none" stroke="${DUNKEL}" stroke-width="3" stroke-linecap="round"/>` : '') +
    spiegel(`<path d="M203 ${190} C${206 + br} ${184 - bh * 0.3} ${212 + br * 1.35} ${198} ${206 + br * 1.1} ${200 + bh} Q${204 + br * 0.4} ${210 + bh} 203 ${202 + bh * 0.8} Z" fill="${FELL}" stroke="${DUNKEL}" stroke-width="3" stroke-linejoin="round" opacity="${0.25 + 0.75 * f.brust}"/>`);
  const ruecken = p('M200 184 V306', 0.7) + spiegel(
    p(`M${206} 200 Q${214 + lat * 0.5} 206 ${200 + lat * 0.78} 226`, zart(f.ruecken)) + p(`M207 268 Q${212 + lat * 0.35} 256 ${200 + lat * 0.72} 232`, zart(f.ruecken)) + p('M208 186 Q222 192 232 186', zart(f.schultern)) +
    `<!--po--><path d="M203 318 C${206 + 30 + 13 * f.po} 300 ${212 + 32 + 14 * f.po} 336 ${206 + 18 + 8 * f.po} ${344 + 7 * f.po} Q208 ${350 + 6 * f.po} 203 336 Z" fill="${BAND}" stroke="#1f8f82" stroke-width="3"/>`).replace('<!--po-->', '<!--hose-->') +
    [214, 236, 258].map(y => p(`M190 ${y} h20`, 0.55, 6)).join('');

  // Arme: in Siegerpose, wenn fit, sonst hängend
  const pose = laune === 'fit' ? [-6, -104] : laune === 'muede' ? [62, 8] : [70, 4];
  const bi = 6 + 17 * f.bizeps, tri = 5 + 14 * f.trizeps, ua = 12 + 4 * (f.bizeps + f.trizeps) / 2, sch = 18 + 12 * f.schultern, sx = 200 + oben - 2;
  const arm = `<g transform="translate(${sx} 186) rotate(${pose[0]})">` +
    `<g transform="translate(62 0) rotate(${pose[1]})"><path d="M-4 ${-ua * 0.9} C20 ${-ua - 4} 34 -12 54 -10 L54 10 C34 12 20 ${ua + 4} -4 ${ua * 0.9} Z" fill="${FELL}" ${S}/>${p('M22 -9 v18 M34 -8 v16', 0.75, 5)}${e(62, 0, 16, 15, HELL, S)}<path d="M70 -7 h6 M72 1 h6 M70 8 h5" ${S} stroke-width="3" fill="none"/></g>` +
    `<path d="M0 ${-ua} C14 ${-ua - bi} 42 ${-ua - bi} 60 ${-ua * 0.75} Q74 0 60 ${ua * 0.75} C44 ${ua + tri} 16 ${ua + tri} 0 ${ua} Z" fill="${FELL}" ${S}/>` +
    p(`M18 ${-ua * 0.2} Q32 ${-ua * 0.2 - bi * 0.35} 46 ${-ua * 0.2}`, zart(f.bizeps)) + p(`M20 ${ua * 0.55 + tri * 0.3} Q32 ${ua * 0.55 + tri * 0.55} 44 ${ua * 0.5 + tri * 0.2}`, zart(f.trizeps)) +
    `</g>` + e(sx - 1, 186, sch, sch * 0.95, FELL, S) + p(`M${sx - sch * 0.45} ${186 + sch * 0.35} Q${sx} ${186 + sch * 0.75} ${sx + sch * 0.5} ${186 + sch * 0.2}`, zart(f.schultern));

  // Kopf
  const ohr = `<path d="M222 62 L252 22 Q262 52 262 84 Z" fill="${FELL}" ${S}/>${hinten ? '' : `<path d="M234 62 L249 40 Q253 58 253 74 Z" fill="${ROSA}"/>`}`;
  const auge = { fit: `<ellipse cx="224" cy="106" rx="9" ry="11" fill="#fff" ${S} stroke-width="3"/><circle cx="222" cy="107" r="5" fill="${LINIE}"/><circle cx="224" cy="104" r="1.800" fill="#fff"/><path d="M212 90 Q224 82 236 88" ${S} fill="none"/>`,
    muede: `<path d="M214 107 h20 a10 9 0 0 1 -20 0 Z" fill="#fff" ${S} stroke-width="3"/><circle cx="223" cy="111" r="3.500" fill="${LINIE}"/>`, schlaeft: `<path d="M213 108 q11 9 22 0" ${S} fill="none"/>` }[laune];
  const kopf = spiegel(ohr) + `<path d="M200 48 C246 46 270 76 268 108 C266 144 238 160 200 160 C162 160 134 144 132 108 C130 76 154 46 200 48 Z" fill="${FELL}" ${S}/>` +
    (hinten ? [76, 96, 116].map(y => p(`M182 ${y} Q200 ${y + 7} 218 ${y}`, 0.8, 7)).join('')
      : `<path d="M200 122 C222 112 246 126 238 142 Q224 158 200 157 Q176 158 162 142 C154 126 178 112 200 122 Z" fill="${HELL}"/>` + spiegel(auge) +
        `<path d="M192 122 h16 l-8 9 Z" fill="${ROSA}" ${S} stroke-width="3"/><path d="${laune === 'fit' ? 'M200 131 v5 M182 136 Q191 148 200 137 Q209 148 218 136' : 'M200 131 v7 M190 141 Q200 135 210 141'}" ${S} stroke-width="3.500" fill="none"/>` +
        spiegel(`<path d="M242 126 l30 -6 M242 134 l31 3" ${S} stroke-width="2.500"/>`) + p('M190 78 v-6 M200 80 v-8 M210 78 v-6', 0, 5)) +
    `<path d="M140 82 Q200 58 260 82 L264 98 Q200 73 136 98 Z" fill="${BAND}" ${S}/>`;

  const schwanz = hinten ? `<path d="M200 322 C214 372 290 366 292 318 C293 296 274 292 270 308" fill="none" stroke="${LINIE}" stroke-width="23" stroke-linecap="round"/><path d="M200 322 C214 372 290 366 292 318 C293 296 274 292 270 308" fill="none" stroke="${FELL}" stroke-width="15" stroke-linecap="round"/>`
    : `<path d="M232 316 C300 344 330 306 316 264 C311 246 294 252 298 266" fill="none" stroke="${LINIE}" stroke-width="23" stroke-linecap="round"/><path d="M232 316 C300 344 330 306 316 264 C311 246 294 252 298 266" fill="none" stroke="${FELL}" stroke-width="15" stroke-linecap="round"/>`;
  const hose = `<path d="M${200 - huefte + 1} 306 Q200 322 ${200 + huefte - 1} 306 L${200 + huefte + 6 + 8 * f.beine} 346 Q${226 + 10 * f.beine} 354 206 348 L200 336 L194 348 Q${174 - 10 * f.beine} 354 ${200 - huefte - 6 - 8 * f.beine} 346 Z" fill="${BAND}" ${S}/>`;
  const zzz = laune === 'schlaeft' ? `<g fill="none" stroke="#9fb0c8" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M284 74 h16 l-16 18 h16"/><path d="M310 38 h22 l-22 25 h22"/></g>` : '';
  return `<svg viewBox="40 8 320 452" role="img" aria-label="Kater ${hinten ? 'von hinten' : 'von vorne'}, ${{ fit: 'in Siegerpose', muede: 'etwas müde', schlaeft: 'schläft' }[laune]}">
    <ellipse cx="200" cy="448" rx="92" ry="9" fill="#000" opacity=".28"/>${hinten ? '' : schwanz}${laune === 'fit' ? spiegel(arm) : ''}${spiegel(bein)}${rumpf}${hinten ? ruecken.replace('<!--hose-->', hose) : vorne}${hinten ? '' : hose}${laune === 'fit' ? '' : spiegel(arm)}${hinten ? schwanz : ''}${kopf}${zzz}</svg>`;
}
