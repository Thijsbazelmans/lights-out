// Builds js/data/plates.js: every circuit as a drawing for the menus (the
// race setup's circuit plate, the small maps on the season and career
// screens). Building a Track takes a phone a good fraction of a second, so the
// drawing is worked out here once: the centre line, simplified and turned to
// fit a landscape plate, the corners numbered from the start line (a chicane's
// two halves as one, "4–5") with the slowest speed a car on the racing line
// takes through each, and how much of the lap is flat out (a bot lap's share
// of time with the gas fully down).
//
//   node tools/plates.mjs        (run again when a circuit's shape changes)

import { writeFileSync } from 'fs';
import { Track } from '../js/track.js';
import { ALL_REAL } from '../js/data/tracks.js';
import { PHYS } from '../js/car.js';
import { Race } from '../js/race.js';
import { AIDriver } from '../js/ai.js';
import { playerFor } from '../js/data/teams.js';

const KMH = 0.447; // px/s to km/h, as the HUD shows it
const BOX = 1000; // the drawing's width; its height follows the shape
const MERGE = 170; // corners closer than this (px along the road) are one
const POINTS = 220; // centre line points kept

// Corners on the centre line: stretches turning the same way (as in
// tools/track-preview.html).
function corners(t) {
  const n = t.n;
  const c = t.curv;
  const on = new Int8Array(n);
  for (let i = 0; i < n; i++) on[i] = Math.abs(c[i]) > 1 / 1400 ? Math.sign(c[i]) : 0;
  let s0 = 0;
  while (on[s0] !== 0 && s0 < n) s0++;
  const segs = [];
  let cur = null;
  for (let q = 0; q < n; q++) {
    const i = (s0 + q) % n;
    if (!on[i]) continue;
    if (cur && cur.dir === on[i] && q - cur.last <= 10) {
      cur.end = q;
      cur.last = q;
    } else {
      cur = { dir: on[i], start: q, end: q, last: q };
      segs.push(cur);
    }
  }
  const out = [];
  for (const g of segs) {
    let ang = 0;
    let apex = 0;
    let kmax = 0;
    for (let q = g.start; q <= g.end; q++) {
      const i = (s0 + q) % n;
      ang += c[i] * t.ds;
      if (Math.abs(c[i]) > kmax) {
        kmax = Math.abs(c[i]);
        apex = i;
      }
    }
    if (Math.abs(ang) < (14 * Math.PI) / 180) continue;
    let v = Infinity;
    for (let q = g.start - 4; q <= g.end + 4; q++) v = Math.min(v, t.vProfile[(((s0 + q) % n) + n) % n]);
    v = Math.min(v, PHYS.TOP); // (the computer cars' straights go past top speed; a kink there is flat out)
    out.push({ apex, at: ((s0 + g.start) % n) / n, end: ((s0 + g.end) % n) / n, v, deg: Math.round((Math.abs(ang) * 180) / Math.PI), dir: g.dir });
  }
  return out.sort((a, b) => a.at - b.at);
}

// How much of a lap is flat out, as a driver feels it: a bot (the computer
// drivers' code, at full pace) drives a time-trial lap after a flying start,
// and we count the share of the lap's time with the gas fully down.
function flatShare(t) {
  Math.random = (() => {
    let a = 7;
    return () => ((a = (a * 16807) % 2147483647) - 1) / 2147483646;
  })();
  const r = new Race({ track: t, mode: 'trial', player: playerFor('ferrari', 1), record: {} });
  const bot = new AIDriver(r.player, t, { pace: 1 });
  let full = 0;
  let all = 0;
  for (let k = 0; k < 60 * 240 && r.player.lap < 2; k++) {
    const input = r.phase === 'race' ? bot.control(1 / 60, r.cars, 1, r.time) : { gas: 0, brake: 0, steer: 0, analog: true };
    if (r.player.lap === 1) {
      all++;
      if (input.gas >= 0.95 && !(input.brake > 0.05)) full++;
    }
    r.update(1 / 60, input);
  }
  return all ? full / all : null;
}

const plates = {};
for (const def of ALL_REAL) {
  const t = new Track(def);
  const n = t.n;
  const lenPx = n * t.ds;
  // Turn the drawing a quarter if that makes it bigger on a wide plate.
  let best = null;
  for (const rot of [0, 90, -90]) {
    const a = (rot * Math.PI) / 180;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < n; i++) {
      const x = t.px[i] * Math.cos(a) - t.py[i] * Math.sin(a);
      const y = t.px[i] * Math.sin(a) + t.py[i] * Math.cos(a);
      x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    }
    const scale = Math.min(BOX / (x1 - x0), (BOX * 0.52) / (y1 - y0));
    if (!best || scale > best.scale * (rot === 0 ? 0.9 : 1)) best = { rot, a, x0, y0, x1, y1, scale };
  }
  const { a, x0, y0, scale } = best;
  const P = (i) => {
    const x = t.px[i] * Math.cos(a) - t.py[i] * Math.sin(a);
    const y = t.px[i] * Math.sin(a) + t.py[i] * Math.cos(a);
    return [Math.round((x - x0) * scale), Math.round((y - y0) * scale)];
  };
  const step = n / POINTS;
  const pts = [];
  for (let k = 0; k < POINTS; k++) pts.push(P(Math.round(k * step) % n));
  const h = Math.round((best.y1 - y0) * scale);
  // Corners, numbered; close ones merged into one marker.
  const cs = corners(t);
  const groups = [];
  cs.forEach((c, i) => {
    const g = groups[groups.length - 1];
    if (g && (c.at - g.end) * lenPx < MERGE) {
      g.to = i + 1;
      g.end = c.end;
      g.deg += c.deg;
      g.dirs += c.dir > 0 ? 'R' : 'L';
      if (c.v < g.v) {
        g.v = c.v;
        g.apex = c.apex;
      }
    } else groups.push({ from: i + 1, to: i + 1, at: c.at, end: c.end, v: c.v, apex: c.apex, deg: c.deg, dirs: c.dir > 0 ? 'R' : 'L' });
  });
  const flat = flatShare(t) ?? t.vProfile.reduce((s, v) => s + (v >= PHYS.TOP * 0.97 ? 1 : 0), 0) / n;
  const dirAt = Math.round(n * 0.015);
  plates[def.id] = {
    w: Math.round((best.x1 - x0) * scale),
    h,
    d: pts.map((p) => p.join(',')).join(' '),
    start: P(0),
    toward: P(dirAt),
    turns: cs.length,
    flat: Math.round(flat * 100),
    corners: groups.map((g) => ({
      n: g.from === g.to ? `${g.from}` : `${g.from}–${g.to}`,
      at: P(g.apex),
      lap: Math.round(g.at * 1000) / 1000,
      turn: g.dirs,
      deg: g.deg,
      kmh: Math.round(g.v * KMH / 5) * 5,
      kind: g.v < PHYS.TOP * 0.5 ? 'brake' : g.v < PHYS.TOP * 0.85 ? 'lift' : 'flat',
    })),
  };
  console.log(`${def.id.padEnd(12)} rot ${String(best.rot).padStart(3)}  ${Math.round((best.x1 - x0) * scale)}×${h}  corners ${cs.length} (${groups.length} markers)  flat ${Math.round(flat * 100)}%`);
}

const out = `// Generated by tools/plates.mjs: every circuit as a drawing for the menus
// (outline, corners numbered from the start line with the slowest speed on
// the racing line in km/h, share of the lap flat out). Run it again when a
// circuit's shape changes.
export const PLATES = ${JSON.stringify(plates)};
`;
writeFileSync(new URL('../js/data/plates.js', import.meta.url), out);
console.log(`js/data/plates.js: ${(out.length / 1024).toFixed(1)} KB`);
