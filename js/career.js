// A career (build 41, roadmap step 5; drivers and the market build 43). You
// start as a newcomer with offers from the back of the grid and take the
// weaker driver's seat, so your teammate is the yardstick. Every race the team
// sets a target: a finishing position for where its car stands, and beating
// your teammate. How you do builds (or costs) your reputation, and at the end
// of each year the teams make offers that match it: the top teams want a
// strong record, and your own team keeps you if you met enough of its
// targets. Every year is a full season with its own car development
// (season.js); the cars carry half of last year's development into the winter.
//
// The other drivers live in the career too (`c.drivers`): a rating (`skill`,
// shown out of 100), an age, a contract. Each winter young drivers improve,
// older ones fade, beating your teammate helps; a few retire. When you sign
// somewhere the seats move down the grid (`market`): the driver you replace
// looks for a seat, teams with a driver out of contract may sign someone
// better, rookies fill what's left. Kept in `save.career`, apart from a
// championship season.

import { TEAMS, carScore, driverEntry, teamById } from './data/teams.js';
import { constructorStandings, isComplete, newSeason, playerStanding, teamStanding } from './season.js';
import { save } from './storage.js';

const VERSION = 2;
const FIRST_YEAR = 2026; // the calendar year of career year 1

// Reputation runs 0 to 100 and starts at `start`. Each race: `pos` for
// meeting the position target and `mate` for beating your teammate (missing
// either costs `miss`), plus `podium` or `win`. A team's seat by how good
// its car is (rank of 11): the `top` best want `topRep`, the next `mid` want
// `midRep`, the rest take anyone. Your team keeps you if you met `keep` of
// its position targets. Up to `offers` teams make an offer.
export const CAREER = { start: 20, pos: 1, mate: 1, miss: 1, podium: 1, win: 2, top: 3, topRep: 75, mid: 4, midRep: 45, keep: 0.5, offers: 3 };

// The rivals' level in a career (build 47, the owner's idea): no Easy /
// Normal / Hard to pick; the field sits on the sliding scale (util.js
// levelRow: 0 Easy, 1 Normal, 2 Hard, up to `max`) and moves after every
// race by how you did against what your car should manage (`score`, -1 to 1:
// `places` places better than the team's target = +1, plus for a win the
// margin to second per lap over `winGap` seconds; `places` worse, or last =
// -1; a retirement `dnf`, but an engine failure nothing: that's luck).
// Never shown. (Normal to Hard is about 3% of lap time.)
//
// On a curve since build 51 (before that 0.07 a race both ways: one strong
// year in a slow car ended far past Hard, and it took 16 bad races to come
// halfway back). Going up, `up` a race around Normal, less and less towards
// the ceiling: Hard, plus `title` for every championship you've won, so only
// a champion meets rivals past Hard. Going down is quicker, and quicker the
// higher you are: `down` + `downHigh` × the level, by the score to the power
// `soft` (a place or two short hardly counts), times `slump` for the first,
// second, third... bad race in a row (score `bad` or worse), one step
// further along in the first `early` races of a year. A winter keeps
// `winter` of what's above Normal: a new car is hard enough.
export const PACE = { start: 1, up: 0.07, down: 0.05, downHigh: 0.05, slump: [1, 1.5, 2], bad: -0.4, soft: 1.5, early: 4, dnf: -0.6, winter: 0.8, places: 8, winGap: 1.2, hard: 2, title: 0.3, min: 0.2, max: 2.6 };
const PACE_RULES = 2; // c.paceRules: which rules the level was built up with

// The drivers' winters. `grow`: rating change a year by age (up to that age),
// ±`noise`; `h2h`: × (share of races ahead of the teammate − 0.5); ratings
// stay within `floor`..1. Retirement: from `oldAge` (chance `old`), from
// `fadeAge` with a rating under `fadeBelow` (chance `fade`), at most `maxRetire`
// a winter. The market: a driver out of contract re-signs first with chance
// `loyal`; a team swaps one that didn't for a driver at least `better`
// better, and takes a driver from a team with a slower car only if they're
// `poach` better than anyone free; at most `swaps` such moves a winter.
// Rookies: rating `rookie` (low, high), age 18–20. Contracts 1–3 years.
export const DRIVERS = {
  grow: [
    [21, 0.035],
    [24, 0.02],
    [28, 0.008],
    [32, 0],
    [35, -0.012],
    [99, -0.025],
  ],
  noise: 0.015,
  h2h: 0.03,
  floor: 0.55,
  oldAge: 41,
  old: 0.5,
  fadeAge: 37,
  fadeBelow: 0.84,
  fade: 0.4,
  maxRetire: 2,
  loyal: 0.6,
  better: 0.04,
  poach: 0.03,
  swaps: 3,
  rookie: [0.62, 0.74],
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];

export const yearOf = (c) => FIRST_YEAR + c.year - 1;
export const ageOf = (c, d) => yearOf(c) - d.born;
export const rating = (d) => Math.round(d.skill * 100);

export function currentCareer() {
  const c = save.career;
  if (c && c.version === 1) upgrade(c);
  // (Careers from before the sliding scale start where their level was.)
  if (c && c.version === VERSION && typeof c.pace !== 'number') c.pace = { easy: 0, normal: 1, hard: 2 }[c.difficulty] ?? PACE.start;
  if (c && c.version === VERSION && c.paceRules !== PACE_RULES) repace(c);
  return c && c.version === VERSION ? c : null;
}

export function retireCareer() {
  save.career = null;
  save.write();
}

const carsOf = (s) => (s && s.dev ? Object.fromEntries(Object.entries(s.dev.teams).map(([id, d]) => [id, d.car])) : null);

// Teams by how good their car is (1 = best); cars: by team id, or teams.js.
function carRanks(cars) {
  const rows = TEAMS.map((t) => ({ id: t.id, v: carScore({ car: (cars && cars[t.id]) || t.car }) })).sort((a, b) => b.v - a.v);
  return Object.fromEntries(rows.map((r, i) => [r.id, i + 1]));
}

// ---------- the rivals' level (PACE) ----------

// How a race went against the target, -1 to 1. margin: seconds a lap to
// second, for a win.
function raceScore({ pos, target, dnf = false, why = null, margin = 0 }) {
  if (dnf) return why === 'engine' ? 0 : PACE.dnf;
  if (pos > target) return Math.max(-1, (target - pos) / Math.min(PACE.places, Math.max(1, TEAMS.length * 2 - target)));
  return Math.min(1, (target - pos) / PACE.places + (pos === 1 ? margin / PACE.winGap : 0));
}

// Move the level after a race. done: races already done this year.
function movePace(c, race, done) {
  const P = PACE;
  const x = c.pace;
  const p = raceScore(race);
  const titles = c.history.filter((y) => y.pos === 1).length;
  const ceil = Math.min(P.max, P.hard + P.title * titles);
  let d = 0;
  if (p > 0) d = P.up * p * Math.max(0, Math.min(1, (ceil - x) / (ceil - P.start)));
  else if (p < 0) {
    const n = p <= P.bad ? (c.slump || 0) + (done < P.early ? 1 : 0) : 0;
    d = -(P.down + P.downHigh * x) * Math.pow(-p, P.soft) * P.slump[Math.min(n, P.slump.length - 1)];
  }
  if (p <= P.bad) c.slump = (c.slump || 0) + 1;
  else if (!race.dnf) c.slump = 0;
  c.pace = Math.round(Math.max(P.min, Math.min(P.max, x + d)) * 1000) / 1000;
}

function winterPace(c) {
  if (c.pace > PACE.start) c.pace = PACE.start + (c.pace - PACE.start) * PACE.winter;
  c.slump = 0;
}

// A career under way with the level from the old rules: where it would be
// with these. This year's races are taken back out (0.07 × the score, none
// for a retirement), what was climbed before goes onto the curve, and this
// year is run again from there.
function repace(c) {
  const year = c.targets.map((t, i) => ({ pos: t.pos, target: t.target, dnf: !!c.season?.results?.[i]?.dnf?.includes('you') }));
  let x = c.pace;
  for (const t of [...year].reverse()) if (!t.dnf) x -= 0.07 * Math.max(-1, Math.min(1, (t.target - t.pos) / 8));
  x = Math.max(PACE.min, Math.min(PACE.max, x));
  c.pace = x > PACE.start ? PACE.hard - (PACE.hard - PACE.start) * Math.exp(-(x - PACE.start)) : x;
  if (c.history.length) winterPace(c);
  c.slump = 0;
  year.forEach((t, i) => movePace(c, t, i));
  c.paceRules = PACE_RULES;
}

// ---------- the drivers ----------

// Everyone on the 2026 grid, with a contract running out after year 1, 2 or 3.
function firstDrivers() {
  const drivers = {};
  const seats = {};
  for (const t of TEAMS) {
    seats[t.id] = t.drivers.map((d) => d.id);
    for (const d of t.drivers) drivers[d.id] = { id: d.id, code: d.code, name: d.name, helmet: d.helmet, skill: d.skill, born: d.born, team: t.id, until: 1 + Math.floor(Math.random() * 3) };
  }
  return { drivers, seats };
}

// A career from build 41/42: give it the drivers, seated as this year's line-up.
function upgrade(c) {
  const { drivers, seats } = firstDrivers();
  if (c.season && c.season.lineup) {
    for (const t of TEAMS) seats[t.id] = c.season.lineup.filter((d) => d.teamId === t.id).map((d) => d.id);
    for (const d of Object.values(drivers)) if (!Object.values(seats).some((s) => s.includes(d.id))) d.team = null;
  }
  c.drivers = drivers;
  c.seats = seats;
  c.winter = null;
  c.version = VERSION;
  save.write();
}

const driver = (c, id) => c.drivers[id];

// The weaker of a team's two drivers: the seat you'd take.
function weakerSeat(c, teamId) {
  const s = c.seats[teamId];
  const sk = (i) => (s[i] === 'you' ? 2 : s[i] && driver(c, s[i]) ? driver(c, s[i]).skill : -1);
  return sk(0) <= sk(1) ? 0 : 1;
}

// Your teammate this year.
export function mateOf(c) {
  const s = c.seats[c.team];
  const id = s && s.find((x) => x !== 'you');
  return id ? driver(c, id) : null;
}

// This year's line-up for season.js.
function lineupOf(c) {
  const out = [];
  for (const t of TEAMS)
    for (const id of c.seats[t.id]) {
      if (id === 'you') out.push({ id: 'you', code: 'YOU', name: 'You', teamId: t.id });
      else if (id) out.push({ id, code: driver(c, id).code, name: driver(c, id).name, teamId: t.id });
    }
  return out;
}

// The other 21 cars for a race: each driver's own rating and helmet in their
// team's car.
export function careerRivals(c) {
  return c.season.lineup.filter((d) => d.id !== 'you').map((d) => driverEntry(teamById(d.teamId), driver(c, d.id)));
}

// ---------- offers ----------

function expected(rank) {
  return Math.min(18, Math.max(3, rank * 2));
}

function offer(c, teamId, ranks, keep = false) {
  const seat = keep ? c.seats[teamId].indexOf('you') : weakerSeat(c, teamId);
  const mateId = c.seats[teamId][1 - seat];
  const mate = mateId && mateId !== 'you' ? driver(c, mateId) : null;
  return { teamId, seat, mate: mate ? mate.name : '', mateId: mate ? mate.id : null, rank: ranks[teamId], expect: expected(ranks[teamId]), keep };
}

// Who wants you, by your reputation and their car: the best seat you can
// get, a couple more, and your own team if it keeps you.
function makeOffers(c, rep, ranks, keepTeam) {
  const C = CAREER;
  const want = (rank) => (rank <= C.top ? C.topRep : rank <= C.top + C.mid ? C.midRep : 0);
  // (Your own team only through `keepTeam`: if it isn't keeping you, it doesn't want you.)
  const able = TEAMS.map((t) => t.id).filter((id) => rep >= want(ranks[id]) && id !== keepTeam && id !== c.team).sort((a, b) => ranks[a] - ranks[b]);
  const picks = able.length ? [able[0]] : [];
  const rest = able.slice(1);
  while (picks.length < C.offers - (keepTeam ? 1 : 0) && rest.length) picks.push(rest.splice(Math.floor(Math.random() * rest.length), 1)[0]);
  const out = picks.map((id) => offer(c, id, ranks));
  if (keepTeam) out.unshift(offer(c, keepTeam, ranks, true));
  return out.sort((a, b) => a.rank - b.rank);
}

// Teams that would sign you now (better cars than yours first): for the
// paddock rumours after a race.
export function interest(c) {
  const C = CAREER;
  const ranks = carRanks(carsOf(c.season));
  const want = (rank) => (rank <= C.top ? C.topRep : rank <= C.top + C.mid ? C.midRep : 0);
  const mine = ranks[c.team];
  const better = TEAMS.map((t) => t.id).filter((id) => ranks[id] < mine);
  return {
    want: better.filter((id) => c.rep >= want(ranks[id])).sort((a, b) => ranks[a] - ranks[b]),
    watching: better.filter((id) => c.rep < want(ranks[id]) && c.rep >= want(ranks[id]) - 10).sort((a, b) => ranks[a] - ranks[b]),
  };
}

export function startCareer({ laps, arcade = true }) {
  const ranks = carRanks(null);
  const { drivers, seats } = firstDrivers();
  const c = {
    version: VERSION,
    laps,
    difficulty: 'normal', // (the season's label; the rivals follow `pace`)
    pace: PACE.start, // where the rivals are on the sliding scale (PACE)
    paceRules: PACE_RULES,
    slump: 0, // bad races in a row (PACE)
    arcade: arcade !== false,
    year: 1,
    rep: CAREER.start,
    team: null,
    seat: 1,
    season: null, // this year's season (season.js newSeason)
    offers: [],
    kept: null, // after a year: did your team want to keep you?
    targets: [], // this year, per race: { pos, target, metPos, beatMate }
    history: [], // per year: { year, team, pos, points, wins, podiums, teamPos, met, races, rep }
    drivers, // id -> { id, code, name, helmet, skill, born, team, until, rookie?, retired? }
    seats, // team id -> [driver id | 'you', driver id | 'you']
    winter: null, // what changed over the last winter (shown once): ratings, moves, retirements
    startedAt: Date.now(),
  };
  // Year 1: offers from three of the five slowest cars.
  const back = TEAMS.map((t) => t.id).filter((id) => ranks[id] > TEAMS.length - 5);
  const picks = [];
  while (picks.length < 3 && back.length) picks.push(back.splice(Math.floor(Math.random() * back.length), 1)[0]);
  c.offers = picks.map((id) => offer(c, id, ranks)).sort((a, b) => a.rank - b.rank);
  save.career = c;
  save.write();
  return c;
}

// ---------- the winter ----------

// Ratings after a season: by age, a little luck, and how each did against
// their teammate. Then who retires. Returns the changes.
function developDrivers(c) {
  const D = DRIVERS;
  const s = c.season;
  const ahead = {};
  const races = {};
  if (s) {
    for (const r of s.results) {
      for (const t of TEAMS) {
        const pair = c.seats[t.id].filter((id) => id && id !== 'you');
        if (pair.length < 2) continue;
        const [a, b] = pair.map((id) => r.order.indexOf(id));
        if (a < 0 || b < 0) continue;
        for (const id of pair) races[id] = (races[id] || 0) + 1;
        ahead[a < b ? pair[0] : pair[1]] = (ahead[a < b ? pair[0] : pair[1]] || 0) + 1;
      }
    }
  }
  const changes = [];
  for (const d of Object.values(c.drivers)) {
    if (d.retired) continue;
    const age = ageOf(c, d);
    const grow = D.grow.find(([upTo]) => age <= upTo)[1];
    const share = races[d.id] ? (ahead[d.id] || 0) / races[d.id] : 0.5;
    const before = d.skill;
    d.skill = Math.round(Math.max(D.floor, Math.min(1, d.skill + grow + rnd(-D.noise, D.noise) + D.h2h * (share - 0.5))) * 1000) / 1000;
    changes.push({ id: d.id, before, after: d.skill });
  }
  // Retirements: the oldest first, at most a couple a winter.
  const next = yearOf(c) + 1;
  const going = Object.values(c.drivers)
    .filter((d) => !d.retired)
    .map((d) => {
      const age = next - d.born;
      const p = age >= D.oldAge ? D.old : age >= D.fadeAge && d.skill < D.fadeBelow ? D.fade : !d.team && d.idle >= 1 && age >= 30 ? 0.6 : 0;
      return { d, age, go: Math.random() < p };
    })
    .filter((x) => x.go)
    .sort((a, b) => b.age - a.age)
    .slice(0, D.maxRetire)
    .map((x) => x.d.id);
  return { changes, retiring: going };
}

const FIRST = ['Luca', 'Theo', 'Noah', 'Mateo', 'Oskar', 'Rafael', 'Kai', 'Jonas', 'Elias', 'Hugo', 'Leo', 'Nico', 'Tomás', 'Ivan', 'Ryo', 'Finn', 'Aaron', 'Milan', 'Sami', 'Diego'];
const LAST = ['Moreau', 'Kessler', 'Varga', 'Okafor', 'Lindqvist', 'Navarro', 'Takeda', 'Brandt', 'Rossetti', 'Haldane', 'Duarte', 'Novak', 'Seppälä', 'Mercer', 'Quinn', 'Vasquez', 'Halvorsen', 'Ferreira', 'Castell', 'Yildiz'];
const HELMETS = ['#ffd23f', '#1d4ed8', '#f4f4f4', '#e10600', '#00b5e2', '#ff87c8', '#ff6b00', '#16181c', '#7ec8ff', '#c6f000'];

function rookie(c) {
  const taken = new Set(Object.values(c.drivers).map((d) => d.code));
  let name;
  let code;
  for (let k = 0; k < 40; k++) {
    const last = pick(LAST);
    name = `${pick(FIRST)} ${last}`;
    const L = last.normalize('NFD').replace(/[^A-Za-z]/g, '').toUpperCase();
    code = [L.slice(0, 3), L[0] + L.slice(2, 4), L.slice(0, 2) + L[L.length - 1]].find((x) => !taken.has(x));
    if (code && !Object.values(c.drivers).some((d) => d.name === name)) break;
  }
  const id = `rookie-${Object.keys(c.drivers).length}-${code.toLowerCase()}`;
  const d = { id, code, name, helmet: pick(HELMETS), skill: Math.round(rnd(...DRIVERS.rookie) * 1000) / 1000, born: yearOf(c) - 18 - Math.floor(Math.random() * 3), team: null, until: c.year, rookie: true };
  c.drivers[id] = d;
  return d;
}

// The seats move down the grid once you've signed for `teamId` (in `seat`).
// The teams pick in order of their cars, best first. Returns the moves.
function market(c, teamId, seat, retiring) {
  const D = DRIVERS;
  const Y = c.year; // the year about to start
  const moves = [];
  const from = {};
  for (const t of TEAMS) for (const id of c.seats[t.id]) if (id && id !== 'you') from[id] = t.id;
  const pool = new Set(Object.values(c.drivers).filter((d) => !d.retired && !d.team).map((d) => d.id));
  // Retirements.
  for (const id of retiring) {
    const d = driver(c, id);
    d.retired = true;
    pool.delete(id);
    if (d.team) {
      const s = c.seats[d.team];
      s[s.indexOf(id)] = null;
      moves.push({ id, from: d.team, to: null, kind: 'retire', age: yearOf(c) - d.born });
    }
    d.team = null;
  }
  // You.
  const old = c.team;
  for (const s of Object.values(c.seats)) if (s.indexOf('you') >= 0) s[s.indexOf('you')] = null;
  const out = c.seats[teamId][seat];
  if (out && out !== 'you') {
    pool.add(out);
    driver(c, out).team = null;
  }
  c.seats[teamId][seat] = 'you';
  if (old !== teamId) moves.push({ id: 'you', from: old || null, to: teamId, kind: 'you', replaced: out && out !== 'you' ? out : null });
  // Everyone else, teams in order of their cars.
  const ranks = carRanks(carsOf(c.season));
  const order = TEAMS.map((t) => t.id).sort((a, b) => ranks[a] - ranks[b]);
  const value = (d) => d.skill + rnd(-0.012, 0.012);
  const expired = (id) => id && id !== 'you' && driver(c, id).until < Y;
  const sign = (t, i, d, years) => {
    c.seats[t][i] = d.id;
    pool.delete(d.id);
    const was = from[d.id] || null;
    d.team = t;
    d.until = Y + years - 1;
    d.idle = 0;
    if (d.rookie && !was && !d.raced) moves.push({ id: d.id, from: null, to: t, kind: 'rookie' });
    else if (was !== t) moves.push({ id: d.id, from: was, to: t, kind: was ? 'move' : 'back' });
    d.raced = true;
  };
  // Out of contract: most re-sign before anyone else can ask.
  for (const t of order)
    for (const id of c.seats[t]) if (expired(id) && Math.random() < D.loyal) driver(c, id).until = Y + Math.floor(Math.random() * 2);
  let swaps = 0;
  const take = (t, i, d) => {
    if (from[d.id] && from[d.id] !== t) {
      const s = c.seats[from[d.id]];
      if (s.indexOf(d.id) >= 0) s[s.indexOf(d.id)] = null;
    }
    sign(t, i, d, d.rookie && !d.raced ? 2 : 1 + Math.floor(Math.random() * 3));
  };
  for (const t of order) {
    for (let i = 0; i < 2; i++) {
      const cur = c.seats[t][i];
      if (cur === 'you') continue;
      if (cur && !expired(cur)) continue;
      // Who could take this seat: free drivers, and (a few a winter) drivers
      // out of contract at teams with a slower car.
      const free = [...pool].map((id) => driver(c, id)).filter((d) => d && !d.retired).sort((a, b) => value(b) - value(a));
      const lower = order.slice(order.indexOf(t) + 1);
      const poachable = swaps < D.swaps ? lower.flatMap((u) => c.seats[u].filter((id) => expired(id))).map((id) => driver(c, id)).sort((a, b) => value(b) - value(a)) : [];
      const bestFree = free[0] || null;
      const bestPoach = poachable[0] && (!bestFree || poachable[0].skill >= bestFree.skill + D.poach) ? poachable[0] : null;
      const best = bestPoach || bestFree;
      if (cur) {
        const mine = driver(c, cur);
        if (best && swaps < D.swaps && best.skill >= mine.skill + D.better) {
          swaps++;
          c.seats[t][i] = null;
          mine.team = null;
          pool.add(cur);
          moves.push({ id: cur, from: t, to: null, kind: 'out', pending: true });
          take(t, i, best);
        } else mine.until = Y + Math.floor(Math.random() * 2); // stays: one or two more years
      } else {
        if (best === bestPoach && best) swaps++;
        take(t, i, best || rookie(c));
      }
    }
  }
  // Drivers left without a seat (their "out" stands unless they found one).
  const seated = new Set(Object.values(c.seats).flat());
  const final = moves.filter((m) => !(m.kind === 'out' && seated.has(m.id)));
  for (const d of Object.values(c.drivers)) {
    if (d.retired || seated.has(d.id)) continue;
    d.team = null;
    d.idle = (d.idle || 0) + 1;
    if (from[d.id] && !final.some((m) => m.id === d.id)) final.push({ id: d.id, from: from[d.id], to: null, kind: 'out' });
  }
  for (const m of final) delete m.pending;
  return final;
}

// Sign for a team you have an offer from: the market moves and the year starts.
export function signFor(c, teamId) {
  const o = c.offers.find((x) => x.teamId === teamId);
  if (!o) return false;
  const prevCars = carsOf(c.season);
  // The garages go in order of last year's Constructors' standings.
  const boxOrder = c.season && isComplete(c.season) ? constructorStandings(c.season).map((r) => r.team.id) : null;
  const firstYear = !c.season;
  const winter = c.winter && c.winter.pending ? c.winter : { ratings: [], retiring: [] };
  if (!firstYear) {
    c.year += 1;
    winterPace(c);
  }
  const moves = market(c, teamId, o.seat, winter.retiring || []);
  c.team = teamId;
  c.seat = o.seat;
  c.offers = [];
  c.kept = null;
  c.targets = [];
  c.season = newSeason({ laps: c.laps, difficulty: c.difficulty, arcade: c.arcade, team: teamId, seat: o.seat, prevCars, lineup: lineupOf(c) });
  c.season.career = true;
  if (boxOrder) c.season.pitOrder = boxOrder;
  const mate = mateOf(c);
  c.winter = { year: c.year, first: firstYear, ratings: winter.ratings || [], moves, contract: { teamId, mate: mate ? mate.id : null, expect: o.expect, rank: o.rank, stay: o.keep }, unread: true };
  save.write();
  return true;
}

export function winterRead(c) {
  if (c.winter) c.winter.unread = false;
  save.write();
}

// This race's target, from where your team's car stands now.
export function raceTarget(c) {
  const rank = carRanks(carsOf(c.season))[c.team];
  return { pos: expected(rank), mate: mateOf(c), rank };
}

// After a race (rows: the results, fastest first, as Race.buildResults):
// how you did against the target, and what it did to your reputation (and,
// quietly, to the rivals' level: PACE).
export function afterRace(c, rows, target, laps = 0) {
  const C = CAREER;
  const me = rows.findIndex((r) => r.isPlayer);
  const mateAt = target.mate ? rows.findIndex((r) => r.driver === target.mate.id) : -1;
  const pos = me + 1;
  const dnf = !!rows[me].dnf;
  const metPos = !dnf && pos <= target.pos;
  const beatMate = !dnf && (mateAt < 0 || me < mateAt);
  let d = (metPos ? C.pos : -C.miss) + (beatMate ? C.mate : -C.miss);
  if (!dnf && pos === 1) d += C.win;
  else if (!dnf && pos <= 3) d += C.podium;
  const before = c.rep;
  c.rep = Math.max(0, Math.min(100, c.rep + d));
  const won = pos === 1 && !dnf && rows[1] && !rows[1].dnf && laps > 0 && Number.isFinite(rows[1].time - rows[0].time);
  movePace(c, { pos, target: target.pos, dnf, why: rows[me].why, margin: won ? (rows[1].time - rows[0].time) / laps : 0 }, c.targets.length);
  c.targets.push({ pos, target: target.pos, metPos, beatMate });
  save.write();
  return { pos, dnf, target: target.pos, metPos, beatMate, mate: target.mate, rep: c.rep, change: c.rep - before };
}

// The year's over: into the history, the drivers' winter, next year's offers.
export function endOfYear(c) {
  const s = c.season;
  if (!s || !isComplete(s) || c.offers.length) return;
  const me = playerStanding(s);
  const mine = teamStanding(s);
  const met = c.targets.filter((t) => t.metPos).length;
  c.history.push({ year: c.year, team: c.team, pos: me.pos, points: me.points, wins: me.wins, podiums: me.podiums, teamPos: mine.pos, met, races: c.targets.length, rep: c.rep });
  const { changes, retiring } = developDrivers(c);
  c.winter = { pending: true, ratings: changes, retiring };
  const keep = c.targets.length && met >= CAREER.keep * c.targets.length ? c.team : null;
  c.kept = !!keep;
  c.offers = makeOffers(c, c.rep, carRanks(carsOf(s)), keep);
  save.write();
}
