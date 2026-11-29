// Drawings for the menus, as SVG: a circuit as an engineer's plate (outline,
// start line, the way round, numbered corners) or a small map, and a car seen
// from above in any livery. The circuits come from js/data/plates.js (made by
// tools/plates.mjs), so nothing here builds a Track.

import { PLATES } from './data/plates.js';

const INK = '#1a1714';
const PAPER = '#efe6d2';
const RED = '#d2321e';

export function plateData(id) {
  return PLATES[id] || null;
}

const pathOf = (p) => `M${p.d.replace(/ /g, ' L')} Z`;

// The way round: an arrow beside the start line, pointing along the lap.
function startMarks(p, scale) {
  const [sx, sy] = p.start;
  const [tx, ty] = p.toward;
  const a = Math.atan2(ty - sy, tx - sx);
  const deg = (a * 180) / Math.PI;
  const off = 34 * scale;
  const nx = -Math.sin(a) * off;
  const ny = Math.cos(a) * off;
  const len = 46 * scale;
  return `<g transform="translate(${sx} ${sy}) rotate(${deg.toFixed(1)})"><rect x="${-5 * scale}" y="${-22 * scale}" width="${10 * scale}" height="${44 * scale}" fill="${PAPER}" stroke="${INK}" stroke-width="${3 * scale}"/></g>
    <g transform="translate(${(sx + nx).toFixed(1)} ${(sy + ny).toFixed(1)}) rotate(${deg.toFixed(1)})" fill="none" stroke="${INK}" stroke-width="${3.2 * scale}" stroke-linecap="round" stroke-linejoin="round"><path d="M${-len / 2} 0 L${len / 2} 0 M${len / 2 - 12 * scale} ${-8 * scale} L${len / 2} 0 L${len / 2 - 12 * scale} ${8 * scale}"/></g>`;
}

// Corner names on the drawing (the weekend's circuit screen): each a little
// way out from the middle of the circuit, on a leader line; one that would
// run into another (or off the plate) is left to the list beside it.
function labelsFor(p, labels, s, box) {
  const cx = p.w / 2;
  const cy = p.h / 2;
  const placed = [];
  const out = [];
  p.corners.forEach((c, i) => {
    const name = labels[i];
    if (!name) return;
    const [x, y] = c.at;
    let dx = x - cx;
    let dy = (y - cy) * 1.4;
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const fs = 21 * s;
    const w = name.length * fs * 0.62;
    const h = fs * 2.1;
    for (const reach of [64, 104, 150]) {
      const ax = x + dx * reach * s;
      const ay = y + dy * reach * s;
      const anchor = dx > 0.35 ? 'start' : dx < -0.35 ? 'end' : 'middle';
      const bx = anchor === 'start' ? ax : anchor === 'end' ? ax - w : ax - w / 2;
      const by = ay - fs;
      const r = { x: bx - 6 * s, y: by - 4 * s, w: w + 12 * s, h: h + 8 * s };
      if (r.x < box.x || r.y < box.y || r.x + r.w > box.x + box.w || r.y + r.h > box.y + box.h) continue;
      if (placed.some((q) => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h)) continue;
      if (p.corners.some((o) => o.at[0] > r.x && o.at[0] < r.x + r.w && o.at[1] > r.y && o.at[1] < r.y + r.h)) continue;
      placed.push(r);
      out.push(`<path d="M${x} ${y} L${ax.toFixed(1)} ${(ay - fs * 0.35).toFixed(1)}" stroke="${INK}" stroke-width="${1.6 * s}" fill="none"/>
        <g stroke="${PAPER}" stroke-width="${6 * s}" stroke-linejoin="round" paint-order="stroke">
        <text x="${ax.toFixed(1)}" y="${ay.toFixed(1)}" text-anchor="${anchor}" font-family="JetBrains Mono, monospace" font-weight="700" font-size="${fs}" fill="${INK}" letter-spacing="${0.5 * s}">${esc(name.toUpperCase())}</text>
        <text x="${ax.toFixed(1)}" y="${(ay + fs * 1.05).toFixed(1)}" text-anchor="${anchor}" font-family="JetBrains Mono, monospace" font-weight="700" font-size="${fs * 0.85}" fill="${RED}">${c.kmh} km/h</text>
        </g>`);
      return;
    }
  });
  return out.join('');
}

const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// The full plate: outline in ink and red, the start line, and a marker on
// every corner (a chicane's two halves share one: "4–5"). labels: a name per
// corner to write beside it (the weekend's circuit screen).
export function plateSVG(id, { title = '', labels = null } = {}) {
  const p = PLATES[id];
  if (!p) return '';
  const pad = labels ? 150 : 34;
  const s = Math.max(p.w, p.h * 1.6) / 1000; // keeps marks the same size on narrow circuits
  const marks = p.corners
    .map((c) => {
      const [x, y] = c.at;
      const w = (c.n.length > 2 ? 20 + 13 * c.n.length : 44) * s;
      const h = 40 * s;
      return `<g transform="translate(${x} ${y})"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${h / 2}" fill="${INK}"/><text y="${7.5 * s}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-weight="700" font-size="${22 * s}" fill="${PAPER}">${c.n}</text></g>`;
    })
    .join('');
  const d = pathOf(p);
  return `<svg class="plate-svg" viewBox="${-pad} ${-pad} ${p.w + pad * 2} ${p.h + pad * 2}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${title ? `${title}: ` : ''}map of the circuit with its corners numbered">
    <path d="${d}" fill="none" stroke="${INK}" stroke-width="${17 * s}" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="${RED}" stroke-width="${9.5 * s}" stroke-linejoin="round"/>
    ${startMarks(p, s)}
    ${labels ? labelsFor(p, labels, s, { x: -pad + 4, y: -pad + 4, w: p.w + pad * 2 - 8, h: p.h + pad * 2 - 8 }) : ''}
    ${marks}
  </svg>`;
}

// A small map: just the outline and the start line.
export function thumbSVG(id) {
  const p = PLATES[id];
  if (!p) return '';
  const pad = 40;
  const s = Math.max(p.w, p.h * 1.6) / 1000;
  const d = pathOf(p);
  const [sx, sy] = p.start;
  const [tx, ty] = p.toward;
  const deg = (Math.atan2(ty - sy, tx - sx) * 180) / Math.PI;
  return `<svg viewBox="${-pad} ${-pad} ${p.w + pad * 2} ${p.h + pad * 2}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
    <path d="${d}" fill="none" stroke="${INK}" stroke-width="${30 * s}" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="${RED}" stroke-width="${17 * s}" stroke-linejoin="round"/>
    <g transform="translate(${sx} ${sy}) rotate(${deg.toFixed(1)})"><rect x="${-8 * s}" y="${-30 * s}" width="${16 * s}" height="${60 * s}" fill="${PAPER}" stroke="${INK}" stroke-width="${5 * s}"/></g>
  </svg>`;
}

// A car seen from above, pointing along +x, about 126 long and 58 wide:
// body in `color`, a stripe in `stripe`, the driver's helmet. Returns a <g>
// to place with a transform.
export function carG({ color = RED, stripe = PAPER, helmet = '#e9a825', ink = INK } = {}) {
  return `<g>
    <rect x="-63" y="-22" width="11" height="44" rx="2" fill="${ink}"/>
    <rect x="-61" y="-19" width="6" height="38" fill="${color}"/>
    <path d="M-40 -9 L-38 -20 M-40 9 L-38 20 M27 -4 L30 -18 M27 4 L30 18 M19 -5 L33 -18 M19 5 L33 18" stroke="${ink}" stroke-width="2" fill="none"/>
    <rect x="-51" y="-29" width="24" height="12" rx="3" fill="${ink}"/>
    <rect x="-51" y="17" width="24" height="12" rx="3" fill="${ink}"/>
    <rect x="22" y="-27" width="18" height="10" rx="3" fill="${ink}"/>
    <rect x="22" y="17" width="18" height="10" rx="3" fill="${ink}"/>
    <path d="M-52 -7 L-36 -8 C-28 -17 -10 -17 -2 -15 L6 -8 L44 -4.5 L56 -2.5 L56 2.5 L44 4.5 L6 8 L-2 15 C-10 17 -28 17 -36 8 L-52 7 Z" fill="${color}"/>
    <path d="M-48 -1.8 L54 -1.2 L54 1.2 L-48 1.8 Z" fill="${stripe}"/>
    <path d="M50 -25 L58 -25 L62 -6 L62 6 L58 25 L50 25 L53 6 L53 -6 Z" fill="${color}"/>
    <rect x="48" y="-28" width="11" height="4" fill="${ink}"/>
    <rect x="48" y="24" width="11" height="4" fill="${ink}"/>
    <ellipse cx="-3" cy="0" rx="10" ry="6.6" fill="${ink}"/>
    <circle cx="-2" cy="0" r="4.8" fill="${helmet}"/>
    <path d="M-11 -6.5 C1 -8.5 9.5 -4 9.5 0 C9.5 4 1 8.5 -11 6.5" fill="none" stroke="${ink}" stroke-width="2"/>
  </g>`;
}

// Two cars on a bend, the leader first: the picture for a race report, in
// the circuit's own colours (theme from js/data/tracks.js: grass or sand or
// concrete, trees or buildings, its kerbs and road).
export function duelSVG(lead, chase, theme = {}) {
  const road = 'M -30 150 C 40 104, 140 82, 250 76';
  const T = { groundColor: '#2d4a26', runoff: '#4a8639', asphalt: '#3a3d45', edge: '#efefef', kerbA: '#d8262c', kerbB: '#f4f4f4', tree: ['#2c6428', '#25591f'], building: ['#9a9a96', '#b7b2a6'], decor: 'trees', ...theme };
  const built = /street|night|city|harbour/.test(T.decor || '') || T.groundKind === 'concrete' || T.groundKind === 'night';
  const dry = /desert|sand|dune/.test(`${T.decor} ${T.groundKind} ${T.runoffKind}`);
  const c1 = (T.tree && T.tree[0]) || '#2c6428';
  const c2 = (T.tree && T.tree[1]) || c1;
  const b1 = (T.building && T.building[0]) || '#9a9a96';
  const b2 = (T.building && T.building[1]) || b1;
  const water = T.groundKind === 'water' || T.decor === 'boats';
  const decor = water
    ? `<path d="M10 16 L46 14 Q54 18 46 22 L10 20 Z" fill="#f4f1ea"/><path d="M150 112 L182 110 Q189 114 182 118 L150 116 Z" fill="#f4f1ea"/>`
    : built
    ? `<rect x="4" y="2" width="38" height="26" fill="${b1}"/><rect x="46" y="0" width="26" height="18" fill="${b2}"/><rect x="176" y="106" width="44" height="24" fill="${b1}"/>`
    : dry
      ? `<ellipse cx="30" cy="20" rx="24" ry="7" fill="${T.runoff}" opacity="0.6"/><ellipse cx="190" cy="118" rx="28" ry="8" fill="${T.runoff}" opacity="0.6"/>`
      : `<circle cx="26" cy="22" r="17" fill="${c1}"/><circle cx="56" cy="10" r="11" fill="${c2}"/><circle cx="196" cy="122" r="18" fill="${c1}"/>`;
  return `<svg viewBox="0 0 220 130" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="220" height="130" fill="${T.groundColor}"/>
    ${decor}
    <path d="${road}" stroke="${T.runoff}" stroke-width="104" fill="none"/>
    <path d="${road}" stroke="${T.kerbB}" stroke-width="86" fill="none"/>
    <path d="${road}" stroke="${T.kerbA}" stroke-width="86" stroke-dasharray="9 9" fill="none"/>
    <path d="${road}" stroke="${T.edge}" stroke-width="76" fill="none"/>
    <path d="${road}" stroke="${T.asphalt}" stroke-width="72" fill="none"/>
    <g transform="translate(56 118) rotate(-27) scale(0.52)">${carG(chase)}</g>
    <g transform="translate(140 84) rotate(-11) scale(0.52)">${carG(lead)}</g>
  </svg>`;
}
