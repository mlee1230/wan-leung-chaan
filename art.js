// 搵兩餐 — original flat SVG art, drawn in code (no image files, no emoji).
// ART.food(key, sauce), ART.person(kind, seed), ART.officer(), ART.kid(),
// ART.weather(key), ART.flame(), ART.cart(foods), ART.img(svg) for canvas.
(() => {
'use strict';
const OUT = '#1b1410'; // outline colour used everywhere
const svg = (vb, body, cls = '') => `<svg class="art ${cls}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const SAUCE = { hot: '#d62828', sweet: '#7a3e1d', both: '#d62828', plain: null, any: '#c97a1c' }; // any = curry sauce

// ---------- foods (viewBox 0 0 40 40) ----------
function food(key, sauce = 'any') {
  const sc = SAUCE[sauce];
  if (key === 'fishball') {
    // one short stick with three big fish balls, set on a diagonal so it fills the bubble
    const pts = [[13, 27], [20, 20], [27, 13]];
    const balls = pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7.6" fill="#f2b53c" stroke="${OUT}" stroke-width="1.6"/><circle cx="${x - 2.6}" cy="${y - 2.6}" r="2.2" fill="#ffe7a3"/>`).join('');
    const drip = sc ? pts.map(([x, y]) => `<path d="M${x - 6} ${y + 1} q3 -4 6 -1 t6 -2" fill="none" stroke="${sc}" stroke-width="2.8" stroke-linecap="round"/>`).join('') +
      (sauce === 'both' ? pts.map(([x, y]) => `<path d="M${x - 4} ${y + 4.5} q3 -2.5 7 -2" fill="none" stroke="${SAUCE.sweet}" stroke-width="2.4" stroke-linecap="round"/>`).join('') : '') : '';
    return svg('0 0 40 40', `<path d="M3 37 L36 4" stroke="${OUT}" stroke-width="3.6" stroke-linecap="round"/><path d="M3 37 L36 4" stroke="#c9a26b" stroke-width="2" stroke-linecap="round"/>${balls}${drip}`, 'food');
  }
  if (key === 'eggette') {
    let b = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) b += `<circle cx="${9 + c * 7.3}" cy="${10 + r * 7}" r="3.4" fill="#f6c453" stroke="#c9861f" stroke-width="1"/>`;
    return svg('0 0 40 40', `<path d="M4 8 q16 -6 32 0 v26 q-16 6 -32 0z" fill="#e9a93a" stroke="${OUT}" stroke-width="1.8"/>${b}`, 'food');
  }
  if (key === 'tofu') {
    const cubes = [[6, 14], [17, 10], [27, 15], [11, 23], [23, 24]].map(([x, y]) =>
      `<rect x="${x}" y="${y}" width="9" height="9" rx="2" fill="#a8652a" stroke="${OUT}" stroke-width="1.5"/><rect x="${x + 1.5}" y="${y + 1.5}" width="3" height="2" fill="#d99a52"/>`).join('');
    const sauceLine = sc ? `<path d="M7 18 q6 -4 12 0 t12 0 M12 27 q6 -4 12 0" fill="none" stroke="${sc}" stroke-width="2.4" stroke-linecap="round"/>` +
      (sauce === 'both' ? `<path d="M9 22 q8 3 20 0" fill="none" stroke="${SAUCE.sweet}" stroke-width="2.2" stroke-linecap="round"/>` : '') : '';
    return svg('0 0 40 40', `<path d="M3 30 h34 l-4 7 h-26z" fill="#f3efe6" stroke="${OUT}" stroke-width="1.6"/>${cubes}${sauceLine}<circle cx="31" cy="11" r="2" fill="#6db33f"/><circle cx="8" cy="12" r="1.6" fill="#6db33f"/>`, 'food');
  }
  if (key === 'shark') {
    return svg('0 0 40 40', `<path d="M10 9 q-3 -4 0 -7 M20 8 q-3 -4 0 -7 M30 9 q-3 -4 0 -7" fill="none" stroke="#cfd6e0" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M3 16 h34 q-2 18 -17 20 q-15 -2 -17 -20z" fill="#f3efe6" stroke="${OUT}" stroke-width="1.8"/>
      <ellipse cx="20" cy="16" rx="16" ry="4" fill="#8a4b1f" stroke="${OUT}" stroke-width="1.4"/>
      <path d="M11 15 q3 2 6 0 M21 17 q3 -2 6 0" stroke="#e8c48a" stroke-width="1.4" fill="none"/>
      <path d="M4 24 q16 4 32 0" stroke="#2e86ab" stroke-width="2" fill="none"/>`, 'food');
  }
  return '';
}

// ---------- people (viewBox 0 0 40 64) ----------
const SKIN = ['#f1c9a5', '#e0ac7e', '#c98e5f', '#f5d5b8'];
const KINDS = {
  student: { top: '#f7f7f2', bottom: '#2f4a7a', hair: '#1d1a19', style: 'short', acc: 'bag' },
  tourist: { top: '#ff8c42', bottom: '#d9c9a3', hair: '#c58b3c', style: 'long', acc: 'camera' },
  elder:   { top: '#7d8f69', bottom: '#4a4a4a', hair: '#d8d8d8', style: 'bun', acc: 'cane', bent: true },
  night:   { top: '#1f1f2b', bottom: '#2b2b2b', hair: '#f2d43b', style: 'spiky', acc: 'chain' },
  office:  { top: '#dfe7f0', bottom: '#2b2f3a', hair: '#2a1f1a', style: 'short', acc: 'tie' },
  auntie:  { top: '#c0507a', bottom: '#3a3a52', hair: '#3b2a24', style: 'curly', acc: 'basket' },
  worker:  { top: '#2e86ab', bottom: '#3a3a3a', hair: '#1d1a19', style: 'cap', acc: 'none' },
};
function hairFor(style, c) {
  switch (style) {
    case 'long': return `<path d="M10 14 q0 -11 10 -11 q10 0 10 11 v10 h-3 v-8 h-14 v8 h-3z" fill="${c}"/><path d="M8 9 h24 l-3 -4 h-18z" fill="#f4e3b2" stroke="${OUT}" stroke-width="1"/>`; // sun hat
    case 'bun': return `<path d="M11 12 q0 -9 9 -9 q9 0 9 9 q-9 -4 -18 0z" fill="${c}"/><circle cx="20" cy="3" r="3.5" fill="${c}"/>`;
    case 'spiky': return `<path d="M10 12 l2 -8 l3 5 l3 -7 l3 7 l3 -6 l2 6 l3 -4 l1 7 q-10 -4 -20 0z" fill="${c}" stroke="${OUT}" stroke-width=".8"/>`;
    case 'curly': return `<g fill="${c}">${[11, 15, 20, 25, 29].map(x => `<circle cx="${x}" cy="7" r="4"/>`).join('')}</g>`;
    case 'cap': return `<path d="M10 11 q0 -8 10 -8 q10 0 10 8z" fill="#e63946" stroke="${OUT}" stroke-width="1"/><rect x="24" y="9" width="10" height="3" rx="1.5" fill="#e63946"/>`;
    default: return `<path d="M11 12 q0 -9 9 -9 q9 0 9 9 q-3 -3 -9 -3 q-6 0 -9 3z" fill="${c}"/>`;
  }
}
function accFor(acc) {
  switch (acc) {
    case 'bag': return `<rect x="27" y="27" width="9" height="13" rx="2" fill="#e63946" stroke="${OUT}" stroke-width="1.2"/>`;
    case 'camera': return `<rect x="14" y="30" width="12" height="8" rx="1.5" fill="#333" stroke="${OUT}" stroke-width="1"/><circle cx="20" cy="34" r="2.6" fill="#8fd3ff"/>`;
    case 'cane': return `<path d="M33 34 v26 M33 34 q0 -4 -4 -4" stroke="#7a5230" stroke-width="2.2" fill="none" stroke-linecap="round"/>`;
    case 'chain': return `<path d="M15 28 q5 6 10 0" stroke="#e5e5e5" stroke-width="1.4" fill="none"/>`;
    case 'tie': return `<path d="M20 25 l-2 3 l2 10 l2 -10z" fill="#c0392b"/>`;
    case 'basket': return `<path d="M27 38 h10 l-2 8 h-6z" fill="#c9a26b" stroke="${OUT}" stroke-width="1"/><path d="M28 38 q4 -6 8 0" stroke="${OUT}" fill="none"/>`;
    default: return '';
  }
}
function person(kind = 'student', seed = 0) {
  const k = KINDS[kind] || KINDS.student;
  const skin = SKIN[seed % SKIN.length];
  const tilt = k.bent ? 'transform="rotate(6 20 40)"' : '';
  return svg('0 0 40 64', `<g ${tilt} stroke-linejoin="round">
    <rect x="13" y="42" width="6" height="18" rx="2" fill="${k.bottom}" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="21" y="42" width="6" height="18" rx="2" fill="${k.bottom}" stroke="${OUT}" stroke-width="1.4"/>
    <ellipse cx="16" cy="61" rx="4" ry="2" fill="${OUT}"/><ellipse cx="24" cy="61" rx="4" ry="2" fill="${OUT}"/>
    <rect x="11" y="23" width="18" height="22" rx="6" fill="${k.top}" stroke="${OUT}" stroke-width="1.6"/>
    <rect x="7" y="25" width="5" height="15" rx="2.5" fill="${k.top}" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="28" y="25" width="5" height="15" rx="2.5" fill="${k.top}" stroke="${OUT}" stroke-width="1.4"/>
    <circle cx="20" cy="14" r="9" fill="${skin}" stroke="${OUT}" stroke-width="1.6"/>
    ${hairFor(k.style, k.hair)}
    <circle cx="17" cy="15" r="1.2" fill="${OUT}"/><circle cx="23" cy="15" r="1.2" fill="${OUT}"/>
    <path d="M18 19 q2 1.5 4 0" stroke="${OUT}" stroke-width="1.1" fill="none" stroke-linecap="round"/>
    ${accFor(k.acc)}</g>`, 'person');
}
function officer() {
  return svg('0 0 40 64', `<g stroke-linejoin="round">
    <rect x="13" y="42" width="6" height="18" rx="2" fill="#2f3b2a" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="21" y="42" width="6" height="18" rx="2" fill="#2f3b2a" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="11" y="23" width="18" height="22" rx="5" fill="#4d6b3c" stroke="${OUT}" stroke-width="1.6"/>
    <rect x="7" y="25" width="5" height="15" rx="2.5" fill="#4d6b3c" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="28" y="25" width="5" height="15" rx="2.5" fill="#4d6b3c" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="22" y="28" width="5" height="4" fill="#ffd23f" stroke="${OUT}" stroke-width=".8"/>
    <rect x="11" y="36" width="18" height="3" fill="#2a2a2a"/>
    <circle cx="20" cy="14" r="9" fill="#e0ac7e" stroke="${OUT}" stroke-width="1.6"/>
    <path d="M9 10 h22 l-2 -6 h-18z" fill="#2f3b2a" stroke="${OUT}" stroke-width="1.2"/><rect x="8" y="9" width="24" height="3" rx="1" fill="${OUT}"/>
    <circle cx="20" cy="6.5" r="1.6" fill="#ffd23f"/>
    <path d="M16 15 h3 M21 15 h3" stroke="${OUT}" stroke-width="1.6"/>
    <path d="M17 20 h6" stroke="${OUT}" stroke-width="1.2"/>
    <rect x="31" y="33" width="6" height="9" rx="1" fill="#f3efe6" stroke="${OUT}" stroke-width="1"/></g>`, 'person');
}
function kid() {
  return svg('0 0 40 64', `<g stroke-linejoin="round">
    <rect x="14" y="44" width="5" height="16" rx="2" fill="#2f4a7a" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="21" y="44" width="5" height="16" rx="2" fill="#2f4a7a" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="12" y="27" width="16" height="20" rx="5" fill="#ffd23f" stroke="${OUT}" stroke-width="1.6"/>
    <path d="M14 30 h12 v14 h-12z" fill="#f3efe6" stroke="${OUT}" stroke-width="1"/>
    <rect x="8" y="28" width="5" height="13" rx="2.5" fill="#ffd23f" stroke="${OUT}" stroke-width="1.4"/>
    <rect x="27" y="28" width="5" height="13" rx="2.5" fill="#ffd23f" stroke="${OUT}" stroke-width="1.4"/>
    <circle cx="20" cy="18" r="9" fill="#f1c9a5" stroke="${OUT}" stroke-width="1.6"/>
    <path d="M11 16 q0 -9 9 -9 q9 0 9 9 q-4 -4 -9 -2 q-5 -2 -9 2z" fill="#1d1a19"/>
    <rect x="11" y="12" width="18" height="3" rx="1.5" fill="#e63946"/>
    <circle cx="17" cy="19" r="1.2" fill="${OUT}"/><circle cx="23" cy="19" r="1.2" fill="${OUT}"/>
    <path d="M18 23 q2 1.5 4 0" stroke="${OUT}" stroke-width="1.1" fill="none"/></g>`, 'person');
}

// ---------- the hawker cart (viewBox 0 0 80 50) ----------
function cart(foods = []) {
  const items = foods.slice(0, 4).map((f, i, a) => `<g transform="translate(${40 - a.length * 9.5 + i * 19} 0) scale(.48)">${food(f).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`).join('');
  return svg('0 0 80 50', `${items}
    <rect x="4" y="18" width="72" height="20" rx="3" fill="#c8553d" stroke="${OUT}" stroke-width="2"/>
    <rect x="4" y="18" width="72" height="5" fill="#f3efe6" stroke="${OUT}" stroke-width="1.2"/>
    <path d="M76 22 h3 v-8" stroke="${OUT}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <circle cx="18" cy="42" r="6" fill="#2a2a2a" stroke="${OUT}" stroke-width="1.6"/><circle cx="18" cy="42" r="2" fill="#bbb"/>
    <circle cx="62" cy="42" r="6" fill="#2a2a2a" stroke="${OUT}" stroke-width="1.6"/><circle cx="62" cy="42" r="2" fill="#bbb"/>`, 'cart');
}

// ---------- weather & small icons (viewBox 0 0 40 40) ----------
function weather(key) {
  const sun = (c = '#ffd23f') => `<g stroke="${c}" stroke-width="3" stroke-linecap="round">${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="20" y1="4" x2="20" y2="8" transform="rotate(${a} 20 20)"/>`).join('')}</g><circle cx="20" cy="20" r="8" fill="${c}" stroke="${OUT}" stroke-width="1.5"/>`;
  const cloud = (c = '#e9eef5') => `<path d="M9 28 q-6 0 -6 -6 q0 -6 7 -6 q2 -7 10 -7 q8 0 9 8 q7 0 7 6 q0 5 -6 5z" fill="${c}" stroke="${OUT}" stroke-width="1.5"/>`;
  if (key === 'hot') return svg('0 0 40 40', `${sun('#ff7b00')}<path d="M8 34 q3 -3 6 0 t6 0 t6 0 t6 0" stroke="#ff3d00" stroke-width="2" fill="none"/>`, 'icon');
  if (key === 'cold') return svg('0 0 40 40', `${cloud('#d6e7f7')}<g stroke="#4aa3ff" stroke-width="2" stroke-linecap="round"><path d="M12 32 v6 M9 35 h6 M24 32 v6 M21 35 h6"/></g>`, 'icon');
  if (key === 'rain') return svg('0 0 40 40', `${cloud('#b9c6d6')}<g stroke="#2e86ab" stroke-width="2.4" stroke-linecap="round"><path d="M12 31 l-2 5 M20 31 l-2 5 M28 31 l-2 5"/></g>`, 'icon');
  return svg('0 0 40 40', sun(), 'icon');
}
function flame() {
  return svg('0 0 40 40', `<path d="M20 3 q10 10 9 20 q-1 13 -9 14 q-8 -1 -9 -14 q0 -6 5 -10 q0 6 4 7 q-3 -8 0 -17z" fill="#ff7b00" stroke="${OUT}" stroke-width="1.6"/><path d="M20 22 q5 5 3 10 q-3 3 -6 0 q-2 -5 3 -10z" fill="#ffd23f"/>`, 'icon');
}
function trolley() {
  return svg('0 0 40 64', `<rect x="6" y="20" width="26" height="14" fill="#c9a26b" stroke="${OUT}" stroke-width="1.6"/><rect x="9" y="8" width="20" height="12" fill="#d9b27c" stroke="${OUT}" stroke-width="1.6"/>
    <path d="M32 18 v40 h-24" stroke="${OUT}" stroke-width="2.6" fill="none"/><circle cx="12" cy="60" r="3" fill="${OUT}"/><circle cx="30" cy="60" r="3" fill="${OUT}"/>`, 'person');
}

// ---------- canvas helper: cache an <img> per SVG string ----------
const cache = new Map();
function img(s) {
  if (cache.has(s)) return cache.get(s);
  const i = new Image();
  const vb = (s.match(/viewBox="0 0 (\d+) (\d+)"/) || [0, 40, 40]).slice(1).map(Number);
  const src = s.replace('<svg class="art', `<svg width="${vb[0] * 3}" height="${vb[1] * 3}" class="art`);
  i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
  cache.set(s, i);
  return i;
}

window.ART = { food, person, officer, kid, cart, weather, flame, trolley, img, KINDS: Object.keys(KINDS) };
})();
