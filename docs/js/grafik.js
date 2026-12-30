// Zeichnet jedes Kleidungsstück als einheitliche Grafik in seiner echten Farbe.

const zuHex = v => '#' + v.map(x => Math.round(Math.min(255, Math.max(0, x))).toString(16).padStart(2, '0')).join('');
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const misch = (a, b, t) => zuHex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const hell = h => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255; };

const spiegel = s => `${s}<g transform="translate(400 0) scale(-1 1)">${s}</g>`;

export function grafik(t) {
  const c = t.farbe, h = hell(c);
  // Sehr dunkle Stoffe brauchen hellere Nähte, helle Stoffe dunklere
  const naht = h < 0.3 ? misch(c, '#ffffff', 0.26) : misch(c, '#10181c', 0.24);
  const tief = misch(c, '#0a1014', h < 0.3 ? 0.42 : 0.2);
  const licht = misch(c, '#ffffff', h < 0.3 ? 0.1 : 0.2);
  const zwei = t.farbe2 || (h < 0.5 ? misch(c, '#ffffff', 0.7) : misch(c, '#10202a', 0.65));
  const innen = misch(c, '#0a1014', 0.45);
  const S = `fill="none" stroke="${naht}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
  const ST = `fill="none" stroke="${naht}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="5 5"`;
  const F = 'fill="url(#stoff)"';

  const muster = {
    streifen: `<pattern id="m" width="400" height="34" patternUnits="userSpaceOnUse"><rect width="400" height="11" fill="${zwei}"/></pattern>`,
    karo: `<pattern id="m" width="46" height="46" patternUnits="userSpaceOnUse"><rect width="16" height="46" fill="${zwei}" opacity=".55"/><rect width="46" height="16" fill="${zwei}" opacity=".55"/></pattern>`,
    punkte: `<pattern id="m" width="34" height="34" patternUnits="userSpaceOnUse"><circle cx="8" cy="8" r="4.5" fill="${zwei}"/><circle cx="25" cy="25" r="4.5" fill="${zwei}"/></pattern>`
  }[t.muster] || '';
  // Stoffteil: Farbe, Muster, Licht und Schatten übereinander
  const stoff = (d, extra = '') => `<path d="${d}" ${F}/>${muster ? `<path d="${d}" fill="url(#m)"/>` : ''}<path d="${d}" fill="url(#schatten)"/>${extra}`;

  const rumpf = 'M140 60 C158 92 242 92 260 60 L304 80 Q296 250 298 428 Q200 440 102 428 Q104 250 96 80 Z';
  const kurz = 'M99 78 Q62 98 28 168 Q25 175 32 179 L84 206 Q92 209 95 201 L104 170 Z';
  const lang = 'M99 78 Q68 94 60 146 L30 396 Q29 405 38 407 L74 412 Q83 413 85 404 L104 236 Z';
  const kragen = `<path d="M140 60 C158 92 242 92 260 60 C238 74 162 74 140 60 Z" fill="${innen}"/>`;
  const rund = `${kragen}<path d="M138 60 C156 101 244 101 262 60" fill="none" stroke="${tief}" stroke-width="10"/>`;
  const bund = `<path d="M102 408 Q200 420 298 408 L298 428 Q200 440 102 428 Z" fill="${tief}"/>`;
  const manschette = `<path d="M33 377 L87 384 L85 404 Q83 413 74 412 L38 407 Q29 405 30 396 Z" fill="${tief}"/>`;
  const armnaht = `<path d="M98 80 Q110 140 104 200" ${S}/>`;
  const saum = `<path d="M103 414 Q200 426 297 414" ${ST}/>`;
  const reiss = (y = 92) => `<path d="M200 ${y} V432" stroke="${tief}" stroke-width="9"/><path d="M200 ${y} V432" stroke="${naht}" stroke-width="2.5" stroke-dasharray="3 4"/>`;
  const knoepfe = (ys, x = 200) => ys.map(y => `<circle cx="${x}" cy="${y}" r="4.6" fill="${licht}" stroke="${naht}" stroke-width="2"/>`).join('');
  const hemdkragen = `<path d="M146 54 Q200 80 254 54 L260 64 L200 98 L140 64 Z" fill="${innen}"/>` +
    spiegel(`<path d="M146 52 L200 96 L164 124 L132 70 Z" ${F} stroke="${naht}" stroke-width="3" stroke-linejoin="round"/>`);
  const hosenform = 'M118 40 H282 L300 214 L318 438 Q286 448 246 440 L204 190 Q200 180 196 190 L154 440 Q114 448 82 438 L100 214 Z';
  const hosenbund = `<path d="M118 40 H282 L285 68 H115 Z" fill="${tief}"/>`;
  const falte = spiegel(`<path d="M128 250 Q140 262 160 262 M116 330 Q130 338 146 336" ${S} opacity=".45"/>`);

  const formen = {
    tshirt: () => spiegel(stoff(kurz, `<path d="M36 164 L90 192" ${ST}/>`)) + stoff(rumpf) + rund + spiegel(armnaht) + saum,
    polo: () => spiegel(stoff(kurz, `<path d="M30 160 L94 192" stroke="${tief}" stroke-width="10"/>`)) + stoff(rumpf) + spiegel(armnaht) +
      `<path d="M186 96 H214 V176 H186 Z" fill="${licht}" stroke="${naht}" stroke-width="2.5"/>` + hemdkragen + knoepfe([132, 158]) + saum,
    hemd: () => spiegel(stoff(lang) + manschette) + stoff(rumpf) + spiegel(armnaht) +
      `<path d="M186 96 V431 M214 96 V431" ${S}/>` + hemdkragen + knoepfe([136, 186, 236, 286, 336, 386]) +
      `<path d="M232 170 H276 V214 L254 226 L232 214 Z" ${S}/>`,
    langarm: () => spiegel(stoff(lang) + `<path d="M34 384 L86 391" ${ST}/>`) + stoff(rumpf) + rund + spiegel(armnaht) + saum,
    pullover: () => spiegel(stoff(lang) + manschette) + stoff(rumpf) + bund + rund + spiegel(armnaht) +
      [...Array(17)].map((_, i) => `<path d="M${112 + i * 11} 411 V${431 + (i > 3 && i < 13 ? 3 : 0)}" stroke="${naht}" stroke-width="1.8" opacity=".6"/>`).join(''),
    hoodie: () => spiegel(stoff(lang) + manschette) + stoff(rumpf) + bund + spiegel(armnaht) +
      stoff('M134 72 Q126 18 200 16 Q274 18 266 72 Q244 122 200 128 Q156 122 134 72 Z') +
      `<path d="M158 66 Q156 38 200 37 Q244 38 242 66 Q230 100 200 108 Q170 100 158 66 Z" fill="${innen}"/>` +
      `<path d="M182 110 V188 M218 110 V180" stroke="${zwei}" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M146 392 L158 306 H242 L254 392 Z" fill="${licht}" fill-opacity=".45" stroke="${naht}" stroke-width="3" stroke-linejoin="round"/>`,
    strickjacke: () => spiegel(stoff(lang) + manschette) + stoff(rumpf) + bund + spiegel(armnaht) +
      `<path d="M140 60 L200 216 L260 60 Q200 84 140 60 Z" fill="${innen}"/><path d="M138 58 L200 218 L262 58 M200 218 V432" fill="none" stroke="${tief}" stroke-width="15" stroke-linejoin="round"/>` + knoepfe([240, 288, 336, 384]),
    leichteJacke: () => spiegel(stoff(lang) + manschette) + stoff(rumpf) + bund + spiegel(armnaht) + reiss(84) +
      `<path d="M136 62 Q140 40 200 38 Q260 40 264 62 Q240 92 200 94 Q160 92 136 62 Z" fill="${tief}"/>` + spiegel(`<path d="M128 330 L152 270" ${S} stroke-width="5"/>`),
    regenjacke: () => spiegel(stoff(lang) + `<path d="M34 384 L86 391" ${S}/>`) + stoff(rumpf) + spiegel(armnaht) + reiss(110) +
      stoff('M132 74 Q122 16 200 14 Q278 16 268 74 Q246 118 200 124 Q154 118 132 74 Z') +
      `<path d="M156 68 Q154 38 200 36 Q246 38 244 68 Q230 98 200 104 Q170 98 156 68 Z" fill="${innen}"/>` +
      spiegel(`<path d="M116 306 H176 V326 H116 Z" fill="${licht}" stroke="${naht}" stroke-width="3"/>`) + `<path d="M100 148 Q200 168 300 148" ${S}/>`,
    winterjacke: () => spiegel(stoff('M102 74 Q58 90 48 150 L18 388 Q17 400 28 402 L78 409 Q88 410 90 400 L108 240 Z') +
      [150, 205, 260, 315, 370].map(y => `<path d="M${50 - (y - 150) * 0.12} ${y} Q74 ${y + 14} ${104 - (y - 150) * 0.05} ${y + 6}" ${S}/>`).join('')) +
      stoff('M136 56 Q200 88 264 56 L312 78 Q304 250 308 430 Q200 444 92 430 Q96 250 88 78 Z') +
      [132, 190, 248, 306, 364].map(y => `<path d="M91 ${y} Q145 ${y + 13} 200 ${y + 5} Q255 ${y + 13} 309 ${y}" ${S}/>`).join('') + reiss(80) +
      `<path d="M130 66 Q128 30 200 28 Q272 30 270 66 Q246 96 200 98 Q154 96 130 66 Z" fill="${tief}"/><path d="M150 60 Q152 42 200 41 Q248 42 250 60 Q230 74 200 75 Q170 74 150 60 Z" fill="${innen}"/>`,
    sakko: () => spiegel(stoff(lang) + knoepfe([378, 392], 72)) + stoff(rumpf) + spiegel(armnaht) +
      `<path d="M146 58 L200 252 L254 58 Q200 80 146 58 Z" fill="${innen}"/>` +
      spiegel(`<path d="M146 54 L126 72 L122 134 L144 142 L134 156 L200 262 Z" fill="${licht}" stroke="${naht}" stroke-width="3" stroke-linejoin="round"/><path d="M118 316 H174 V332 H118 Z" fill="${tief}"/>`) +
      `<path d="M200 262 V432" ${S}/>` + knoepfe([282, 328], 208),
    jeans: () => stoff(hosenform) + `<path d="M118 40 H282 L285 66 H115 Z" fill="${licht}" stroke="${naht}" stroke-width="2.5"/>` +
      `<path d="M200 66 V182 M200 146 Q222 136 224 68" ${ST}/>` + spiegel(`<path d="M114 72 Q120 108 162 110 L168 68" ${ST}/><path d="M112 90 L96 430" ${ST}/><path d="M140 38 V70" stroke="${tief}" stroke-width="8"/><path d="M86 426 Q120 434 154 428" ${ST}/>`) +
      falte + `<circle cx="200" cy="53" r="6" fill="#c9a26a"/>`,
    chino: () => stoff(hosenform) + hosenbund + `<path d="M200 68 V182 M200 144 Q216 136 218 68" ${S}/>` +
      spiegel(`<path d="M126 70 L112 122" ${S}/><path d="M152 74 Q140 250 120 436" ${S} opacity=".55"/><path d="M140 38 V70" stroke="${naht}" stroke-width="6"/>`) + knoepfe([54]),
    jogginghose: () => stoff('M116 44 H284 L304 214 L296 412 Q270 420 248 412 L204 200 Q200 190 196 200 L152 412 Q130 420 104 412 L96 214 Z') + hosenbund +
      spiegel(`<path d="M105 408 Q130 418 152 408 L148 440 Q128 446 110 440 Z" fill="${tief}"/><path d="M118 76 L104 140" ${S}/>`) + falte +
      `<path d="M190 60 Q184 96 188 118 M210 60 Q216 92 212 112" fill="none" stroke="${zwei}" stroke-width="5" stroke-linecap="round"/>`,
    shorts: () => stoff('M112 90 H288 L322 344 Q270 358 216 346 L204 236 Q200 226 196 236 L184 346 Q130 358 78 344 Z') +
      `<path d="M112 90 H288 L292 120 H108 Z" fill="${tief}"/><path d="M200 120 V228" ${S}/>` + spiegel(`<path d="M116 124 L98 190" ${S}/><path d="M82 326 Q130 340 185 328" ${ST}/>`) + knoepfe([105]),
    sneaker: () => stoff('M52 214 Q58 196 84 194 L128 196 Q150 200 166 222 Q208 268 292 280 Q346 288 352 326 L352 336 H48 Q44 270 52 214 Z') +
      `<path d="M272 278 Q346 286 352 326 L352 336 H262 Q256 300 272 278 Z" fill="${licht}" stroke="${naht}" stroke-width="3"/><path d="M50 236 Q88 250 96 336 H48 Q46 280 50 236 Z" fill="${tief}"/>` +
      `<path d="M40 332 H360 Q364 366 344 368 H58 Q38 366 40 332 Z" fill="${h > 0.8 ? '#e3e6e7' : '#f7f8f8'}" stroke="#c3c9cb" stroke-width="2.5"/><path d="M44 350 H358" stroke="#c3c9cb" stroke-width="2"/>` +
      `<path d="M86 194 Q108 214 138 200" fill="none" stroke="${innen}" stroke-width="9" stroke-linecap="round"/>` +
      [[168, 226, 150, 246], [188, 244, 170, 264], [212, 258, 194, 279], [238, 268, 221, 290]].map(p => `<path d="M${p[0]} ${p[1]} L${p[2]} ${p[3]}" stroke="${zwei}" stroke-width="6.5" stroke-linecap="round"/>`).join(''),
    lederschuhe: () => stoff('M56 212 Q62 198 90 198 L136 204 Q160 214 178 240 Q224 278 306 290 Q354 300 356 338 H54 Q50 270 56 212 Z') +
      `<path d="M280 285 Q262 306 268 338" ${ST}/><path d="M140 206 Q150 250 214 270" ${S}/><path d="M88 198 Q110 218 142 208" fill="none" stroke="${innen}" stroke-width="9" stroke-linecap="round"/>` +
      `<path d="M50 336 H360 Q362 356 348 356 H142 L138 370 H52 Z" fill="${misch(c, '#0a1014', 0.65)}"/><path d="M168 236 L156 252 M188 250 L176 267" stroke="${zwei}" stroke-width="5" stroke-linecap="round"/>`,
    stiefel: () => stoff('M84 96 H196 Q202 170 212 212 Q240 254 304 268 Q350 278 352 338 H78 Q92 214 84 96 Z') +
      `<path d="M82 94 H198 L200 122 H84 Z" fill="${tief}"/><path d="M270 262 Q252 296 258 338 M88 230 Q130 250 128 338" ${S}/>` +
      [140, 164, 188, 212].map((y, i) => `<path d="M${164 + i * 5} ${y + 6} L${198 + i * 5} ${y}" stroke="${zwei}" stroke-width="6.5" stroke-linecap="round"/>`).join('') +
      `<path d="M72 334 H358 Q362 366 346 368 H76 Q68 366 72 334 Z" fill="${misch(c, '#0a1014', 0.68)}"/>`,
    sandalen: () => `<path d="M46 322 Q120 296 210 320 Q290 338 352 316 Q366 344 344 356 Q230 372 60 358 Q38 350 46 322 Z" fill="${tief}"/>` +
      stoff('M196 318 Q226 238 290 246 Q330 262 336 322 Q268 340 196 318 Z') + `<path d="M64 318 Q58 244 116 226 Q150 228 172 312" fill="none" stroke="${c}" stroke-width="20"/><circle cx="120" cy="230" r="8" fill="${zwei}"/>`,
    cap: () => stoff('M78 290 Q72 148 200 146 Q328 148 322 290 Q200 262 78 290 Z') + `<path d="M200 146 V268 M200 148 Q128 180 124 278 M200 148 Q272 180 276 278" ${S}/>` +
      `<path d="M78 288 Q200 256 322 288 Q352 326 330 340 Q200 292 70 340 Q48 326 78 288 Z" fill="${tief}"/><path d="M76 326 Q200 280 324 326" ${ST}/><ellipse cx="200" cy="146" rx="12" ry="6" fill="${tief}"/>`,
    muetze: () => stoff('M88 304 Q80 128 200 124 Q320 128 312 304 Z') + [...Array(8)].map((_, i) => `<path d="M${116 + i * 24} 300 Q${122 + i * 22} 200 200 126" ${S} opacity=".5"/>`).join('') +
      `<path d="M76 292 Q200 270 324 292 Q332 330 324 356 Q200 374 76 356 Q68 330 76 292 Z" fill="${tief}"/>` + [...Array(12)].map((_, i) => `<path d="M${94 + i * 19} 294 V354" stroke="${naht}" stroke-width="2" opacity=".6"/>`).join(''),
    schal: () => stoff('M206 150 L282 132 L300 408 L224 416 Z') + stoff('M108 88 Q200 176 292 88 Q330 118 300 164 Q200 236 100 164 Q70 118 108 88 Z') + stoff('M126 168 L204 190 L190 432 L112 424 Z') +
      [0, 1, 2, 3, 4, 5].map(i => `<path d="M${116 + i * 14} 426 l-3 26 M${228 + i * 14} 414 l2 26" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`).join('') + `<path d="M128 150 Q200 196 272 150" ${S}/>`
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 480" width="800" height="960"><defs>
<linearGradient id="stoff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${licht}"/><stop offset=".35" stop-color="${c}"/><stop offset="1" stop-color="${misch(c, '#0a1014', 0.07)}"/></linearGradient>
<linearGradient id="schatten" x1="0" x2="1"><stop offset="0" stop-color="#0a1014" stop-opacity=".16"/><stop offset=".2" stop-color="#0a1014" stop-opacity="0"/><stop offset=".8" stop-color="#0a1014" stop-opacity="0"/><stop offset="1" stop-color="#0a1014" stop-opacity=".16"/></linearGradient>
${muster}<filter id="wurf" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="7" stdDeviation="9" flood-color="#0a1014" flood-opacity=".2"/></filter></defs>
<g filter="url(#wurf)">${formen[t.art]()}</g></svg>`;
}

export const grafikUrl = t => 'data:image/svg+xml,' + encodeURIComponent(grafik(t));
