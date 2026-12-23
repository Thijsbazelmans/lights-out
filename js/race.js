// One session on one circuit: a race against the field, qualifying (a season
// weekend's first session, see quali.js), a solo time trial against your own
// ghost, or the "attract" race that plays behind the menus.

import { Car, PHYS, PUNCTURE, TIER_COLORS, WEAR, wearPerLap } from './car.js';
import { AIDriver } from './ai.js';
import { Pits, PIT_RULE, PIT_TEAMS } from './pit.js';
import { GHOST_DT, QUALI, QualiSim, SPLITS, byLapTime } from './quali.js';
import { Particles, Skids } from './particles.js';
import { drawTiles } from './tiles.js';
import { clamp, damp, formatGap, formatTime, levelRow, rand, wrapAngle } from './util.js';
import { teamById } from './data/teams.js';

const STEP = 1 / 120; // physics runs at a fixed 120 Hz
const LIGHT_GAP = 0.8;

// Slipstream: you're in a car's tow up to `range` px behind it, within a
// narrow cone, strongest right on its gearbox (see PHYS.SLIP_TOP / SLIP_ACC).
// Only on a straight: both cars above `minSpeed` × top speed, pointing the
// same way, and the road ahead bending less than 1 / `straight` px. It takes
// a moment to build (`build`, per second) and goes quickly (`fade`).
// (Build 30: longer reach and quicker to build, with a stronger pull in
// car.js.)
export const SLIPSTREAM = { range: 460, cone: 0.955, minSpeed: 0.72, straight: 1100, build: 1.8, fade: 5 };

// Overtake mode, like Formula 1's from 2026: a car within `gap` s of the car
// ahead at a detection point (just before each of the circuit's `zones`
// longest straights) gets `power` more engine power for the next `time` s,
// enough to close up and have a go down the straight. Pass, and the car you
// passed is the one within a second next time: it's theirs. Every car gets
// it, you included, from lap 2.
export const OVERTAKE = { gap: 1.0, power: 0.1, time: 6, zones: 2 };

// A car hit from behind: its share of the push (the rest goes to the car
// doing the hitting) and how much of the twist it gets.
const REAR_END = { front: 0.15, twist: 0.25 };

// A corner call shows up `warn` seconds before you need to slow down, timed
// from your speed now (build 48; before, from the 3-2-1 boards, which assume
// you arrive at full racing speed, so after an early lift or in traffic the
// cue came too early): BRAKE! comes `lead` s before the point where braking
// with `brake` of your car's brakes gets you down to the corner's speed
// exactly, and only if you're more than `over` × top speed too fast; a lift
// corner's bar runs down to where lifting gets you there.
const CALL = { warn: 1.4, lead: 0.15, brake: 0.9, over: 0.1 };

// How far it takes to slow from v to v1 (px/s) braking at B px/s² (plus
// drag), or by lifting (coasting: PHYS.COAST + (LIFT + DRAG) × speed).
function brakeDistance(v, v1, B) {
  if (v <= v1) return 0;
  return (v * v - v1 * v1) / (2 * (B + PHYS.DRAG * (v + v1) * 0.5));
}
function liftDistance(v, v1) {
  if (v <= v1) return 0;
  const k = PHYS.LIFT + PHYS.DRAG;
  const c = PHYS.COAST;
  return (v - v1) / k - (c / (k * k)) * Math.log((c + k * v) / (c + k * v1));
}

// AI speed per difficulty. `top` is the corner pace of the fastest cars (a
// share of the racing line's own speeds) and `spread` how much slower the
// slowest are; `power` is top-end engine power (yours is 1) and `grip` how
// well their cars hold the road in fast corners (yours is 1; it works like
// downforce, see DOWNFORCE in car.js). On lap 1 everyone runs near the
// middle of that range (a proper first-lap scramble); during lap 1 each car
// moves to its own race pace, so the field strings out into smaller groups
// and one-on-one battles.
// When you lead, the cars behind chase (rubberFor): `chaseNear` more, right
// behind you, as grip in fast corners; growing with the gap up to `chase`,
// the part beyond `chaseNear` as power.
// (Builds 26 and 27 raised normal and hard: the owner still won on normal
// by seconds with mistakes. Corner pace is near what the computer can drive
// (AI_PACE_TOP in ai.js), so up to build 32 the rest was all engine power:
// normal 1.08 and hard 1.2, so hard cars had 20% more top speed than you.
// That made a circuit's difficulty depend on its straights: Montréal
// (straights and chicanes) unwinnable on hard, Bahrain and Suzuka (corners
// you can drift) easy. Build 33 moved most of it into fast-corner grip, for
// the same race pace on average (fastest AI race laps as before; sims of
// all circuits, tools/sim-races.mjs) and qualifying poles ~0.3% (hard) and
// ~0.8% (normal) slower: now the straights are close to even, overtake mode
// and a tow get you past, and the AI's pace is in the fast corners, where
// you can drift and it can't. Chicanes and hairpins are as before.)
// These are the levels with Arcade on; DIFFICULTY_OFF has them with it off.
// Build 39 (roadmap 4a) split the field's spread into the car and the
// driver: `spread` is how much corner pace a driver of skill 0 loses against
// one of skill 1 (teams.js), `powerSpread` how much engine a car with engine
// 0 loses against the best, `gripSpread` how much fast-corner grip a car with
// aero 0 loses. Your car loses the same against the best car (your team's
// car), so you and your teammate share a car. Tuned so each level's
// qualifying (pole, P10, last) matches build 38 within about 0.3% at pole and
// a percent down the field (scratch field.mjs, 13 circuits).
// Build 48: the computer drivers brake later (AI_DRIVE in ai.js, AI_LINE in
// track.js), about 0.4% a lap quicker, so Normal and Hard (Arcade on and
// off) have 0.02 less `grip`: poles within 0.1% of build 47 on average over
// all 25 circuits (tools/sim-pace.mjs), quicker where braking matters
// (Monaco, Montréal, Baku), slower in fast corners; AI wall hits about a
// quarter fewer. Easy is unchanged (pole within 0.3%).
export const DIFFICULTY = {
  easy: { top: 0.85, spread: 0.5, power: 0.915, powerSpread: 0.4, grip: 1, gripSpread: 0.3, chase: 0.08, chaseNear: 0.03 },
  normal: { top: 0.97, spread: 0.28, power: 1.012, powerSpread: 0.34, grip: 1.05, gripSpread: 0.28, chase: 0.12, chaseNear: 0.03 },
  hard: { top: 0.97, spread: 0.16, power: 1.045, powerSpread: 0.2, grip: 1.13, gripSpread: 0.16, chase: 0.2, chaseNear: 0.07 },
};

// The Arcade switch (build 36). Arcade on is the game as it was: drifting,
// a big boost for a great start, brakes that stop you almost at once, and
// tyres and damage that slow you but never break. Arcade off: you can't
// drift, a perfect start gives the small boost (a good one none: your
// reaction is the gain), and your brakes have `brake` of their force, so
// stopping takes about a third longer (the 3-2-1 boards still work: braking
// at the 1 takes nearly all of it). Lap records are kept apart.
export const ARCADE_OFF = { brake: 0.75 };

// Failures, with Arcade off and tyres & damage on (build 38, roadmap step 3;
// build 48 after the owner had to hit the wall at every corner to retire:
// a hurt car should be at real risk, and too long a stint a gamble).
// A car below `car.from` (1 - damage) can break down and tyres below
// `tyres.from` can puncture: a chance per lap driven of `rate` × (how far
// below)². So a car at 70% has about a 5% chance a lap, 60% about 18%, 50%
// about 37%, 30% about 72%; with nothing left it stops at once. Tyres: a
// stint taking them from 70% to 60% (the 4th lap of a 5-lap race) punctures
// about 1 time in 5, and at 60% it's about 1 in 2 a lap. A warning comes
// when it drops below. A puncture is a slow leak (PUNCTURE in car.js): the
// tyres drain, the car slows with them and then starts to break up, until
// the pits fix it. In real races (scratch punct.mjs) 95% of cars with a full
// lap to drive on one retire, 65% with three quarters, none with half. A
// breakdown: STOP THE CAR, out of the race (DNF, no points); the car coasts
// to a stop and the others drive through it. Hits do `hits` × the damage they do with Arcade on, car-to-car knocks
// `cars` ×. Every car runs the same risks.
// Build 39: a car's `reliability` (teams.js) adds a chance it lets go any
// time (an engine failure, out): `mech` × (1 - reliability)² per second,
// about 8% over 12 laps for the least reliable car, 1% for the most.
export const FAILURE = { car: { from: 0.8, rate: 5.1 }, tyres: { from: 0.7, rate: 67 }, hits: 2, cars: 3, mech: 0.0025 };

// The levels with Arcade off. Nobody drifts, so the rivals have your engine
// and their pace is in fast-corner grip. Hard started as build 36's
// Impossible level (the owner: drifting made up for too many mistakes, and
// circuits without drifting corners stood out); it was folded into the
// switch as Hard with Arcade off. With nobody drifting, no circuit stands out
// the way Montréal did on hard. Each level is as far behind Hard as with
// Arcade on (poles: Normal +3.4%, Easy +13%); Hard's pole is about 4% slower
// than a flawless no-drift lap (your car at 97% of its cornering limit all
// the way round, braking at 90% of your Arcade-off brakes). Qualifying gets
// no extra engine (QualiSim).
export const DIFFICULTY_OFF = {
  easy: { top: 0.85, spread: 0.5, power: 0.96, powerSpread: 0.4, grip: 1.15, gripSpread: 0.3, chase: 0.08, chaseNear: 0.03 },
  normal: { top: 0.97, spread: 0.3, power: 0.99, powerSpread: 0.3, grip: 1.22, gripSpread: 0.3, chase: 0.12, chaseNear: 0.03 },
  hard: { top: 0.97, spread: 0.14, power: 1.005, powerSpread: 0.17, grip: 1.33, gripSpread: 0.17, chase: 0.2, chaseNear: 0.07 },
};

// A level as saved (settings, a season): Easy/Normal/Hard and the Arcade
// switch. Build 36's preview had an 'impossible' level: that's Hard with
// Arcade off.
export function levelOf(difficulty, arcade = true) {
  if (difficulty === 'impossible') return { difficulty: 'hard', arcade: false };
  if (typeof difficulty === 'number') return { difficulty: Math.max(0, Math.min(2.6, difficulty)), arcade: arcade !== false }; // a career's sliding scale
  return { difficulty: DIFFICULTY[difficulty] ? difficulty : 'normal', arcade: arcade !== false };
}

// A computer driver's pace for a weekend (d: a driverEntry from teams.js):
// corner pace from the driver's skill plus a little form on the day (`form`,
// about ±0.1, the same in qualifying and the race), engine power and
// fast-corner grip from the team's car, for this level (D: a row of
// DIFFICULTY or DIFFICULTY_OFF).
export function aiPace(d, D, form = 0) {
  const q = clamp(d.driverSkill + form, 0, 1);
  const car = d.car;
  return { pace: D.top - D.spread * (1 - q), power: D.power - D.powerSpread * (1 - car.engine), grip: Math.round((D.grip - D.gripSpread * (1 - car.aero)) * 100) / 100 };
}

// Your car: your team's car, as far behind the best on the grid as the AI's
// (time trial: one standard car, so lap records compare).
function yourCar(car, team, D, mode) {
  const c = mode === 'trial' || !team || !team.car ? { engine: 1, aero: 1, reliability: 1 } : team.car;
  car.basePower = 1 - D.powerSpread * (1 - c.engine);
  car.power = car.basePower;
  car.handling = Math.round((1 - D.gripSpread * (1 - c.aero)) * 100) / 100;
  car.reliability = c.reliability;
}

export function rollForm() {
  return rand(-0.1, 0.1);
}

const GHOST_LIVERY = { color: '#cfe8ff', color2: '#6fb7ff', helmet: '#ffffff' };

export class Race {
  // grid: driver ids in starting order ('you' for you), from qualifying;
  // without one, the field lines up by pace with you in the midfield.
  // form: each computer driver's form this weekend (see aiPace). field: the
  // computer drivers' qualifying laps from an earlier run of this session.
  // challenge (time trial): a lap someone sent you (challenge.js), raced as
  // the ghost instead of your own best.
  constructor({ track, mode, laps = 3, difficulty = 'normal', arcade = true, player = null, rivals = [], record = null, wear = true, autoPit = false, grid = null, form = null, field = null, challenge = null, pitOrder = null, showLine = false }) {
    this.track = track;
    this.mode = mode; // 'race' | 'quali' | 'trial' | 'attract'
    this.totalLaps = mode === 'race' ? laps : Infinity;
    const lv = levelOf(difficulty, arcade);
    this.difficulty = lv.difficulty;
    this.arcade = lv.arcade;
    this.level = levelRow(this.arcade ? DIFFICULTY : DIFFICULTY_OFF, this.difficulty);
    this.record = record;
    this.time = 0; // race clock: starts at lights out
    this.phase = 'intro'; // intro -> lights -> race -> finished
    this.phaseT = 0;
    this.introDur = mode === 'attract' ? 0.1 : mode === 'trial' ? 1.3 : 1.6;
    this.lit = 0;
    this.holdT = rand(0.5, 1.8);
    this.particles = new Particles();
    this.skids = new Skids();
    this.events = [];
    this.messages = [];
    this.out = []; // notices for main.js: sounds, results ready, etc.
    this.cars = [];
    this.order = [];
    this.ai = new Map();
    this.acc = 0;
    this.fastest = null;
    this.splitFirst = new Map();
    this.playerSplits = new Map(); // when you passed each timing point
    this.finishCount = 0;
    this.finishReal = 0;
    this.skipFinish = false;
    this.results = null;
    this.shake = 0;
    this.delta = null;
    this.challenge = mode === 'trial' ? challenge : null;
    this.challengeBest = null; // your quickest lap against it
    this.ghost = this.challenge ? this.challenge.ghost : mode === 'trial' && record && record.ghost ? record.ghost : null;
    this.ghostFrames = [];
    this.ghostT = 0;
    this.ghostCar = new Car({ x: 0, y: 0, angle: 0, livery: GHOST_LIVERY, name: 'Ghost', code: 'GST' });
    if (this.challenge) {
      // Their lap, in their team's colours, with their name over it.
      const c = this.challenge;
      if (c.team) this.ghostCar.livery = { ...teamById(c.team).livery, helmet: '#ffffff' };
      this.ghostOf = { code: c.name.toUpperCase(), name: c.name, time: c.time };
    }
    this.awaitLaunch = false;
    this.lastPos = 0;
    this.posMsgT = 0;
    this.recordDirty = false;
    this.form = form;
    this.fromGrid = !!grid;
    this.setupGrid(player, rivals, grid);
    // Tyres and damage count in races (not time trials, so lap records compare),
    // and with them the one pit stop everyone has to make.
    if (mode === 'race' && wear) {
      for (const c of this.cars) {
        c.wears = true;
        c.wearLap = wearPerLap(laps);
      }
    }
    this.failures = mode === 'race' && wear && !this.arcade;
    if (this.failures) for (const c of this.cars) c.hitMul = FAILURE.hits;
    this.dnfEndAt = null; // when you've retired: when the race ends for you
    this.showLine = showLine; // the racing line on the road (qualifying, Easy races)
    // Box order: the team list, or (a career's later years) last year's
    // Constructors' standings, the champions first.
    const order = pitOrder ? pitOrder.map((id) => PIT_TEAMS.find((t) => t.id === id)).filter(Boolean) : [];
    this.pitTeams = order.length === PIT_TEAMS.length ? order : PIT_TEAMS;
    track.pitTeams = this.pitTeams;
    track.pitKey = this.pitTeams.map((t) => t.short).join(''); // (phone tiles show the garages)
    this.pits = mode === 'race' && wear && track.pit ? new Pits(this, { auto: autoPit }) : null;
    // Qualifying: you start in your garage, and the pit lane takes you out.
    this.lane = mode === 'quali' && track.pit ? new Pits(this) : null;
    if (mode === 'quali') this.setupQuali(rivals, field);
    // Overtake mode's detection points, and when a car last passed each.
    this.otZones = mode === 'race' ? track.overtakeZones(OVERTAKE.zones) : null;
    this.otLast = this.otZones ? this.otZones.map(() => -Infinity) : null;
    // The computer cars' corner speeds for their grip, and for the extra grip
    // of a chase (see step), made now rather than mid-race.
    if (mode === 'race') {
      const D = this.level;
      const grips = this.cars.filter((c) => c.baseGrip != null).map((c) => c.baseGrip);
      const lo = Math.min(...grips, D.grip);
      for (let g = lo; g <= D.grip + D.chaseNear + 1e-6; g += 0.01) track.aiSpeeds(Math.round(g * 100) / 100);
    }
    this.prevPedal = false;
    this.prevBrake = false;
    this.pedalDown = false;
    this.focus = this.player || this.cars[0];
    this.rank();
  }

  // Your car, by the Arcade switch (ARCADE_OFF).
  arcadeCar(car) {
    car.canDrift = this.arcade;
    car.brakeMul = this.arcade ? 1 : ARCADE_OFF.brake;
  }

  setupGrid(player, rivals, grid) {
    const t = this.track;
    const D = this.level;
    if (this.mode === 'trial' || this.mode === 'quali') {
      const back = Math.round(240 / t.ds);
      const i = t.n - back;
      const car = new Car({
        x: t.px[i],
        y: t.py[i],
        angle: Math.atan2(t.ty[i], t.tx[i]),
        name: player.name,
        code: player.code,
        livery: player.livery,
        isPlayer: true,
      });
      this.arcadeCar(car);
      car.trackIdx = i;
      yourCar(car, player.team, D, this.mode);
      car.teamId = player.teamId || (player.team ? player.team.id : null);
      car.driverId = player.id || 'you';
      this.cars.push(car);
      this.player = car;
      return;
    }
    const idOf = (d) => d.driverId || d.id;
    let order;
    if (grid) {
      // Qualifying order; anyone it doesn't list goes to the back.
      const byId = new Map(rivals.map((d) => [idOf(d), d]));
      order = grid.map((id) => (id === 'you' ? player : byId.get(id))).filter(Boolean);
      for (const d of [player, ...rivals]) if (d && !order.includes(d)) order.push(d);
    } else {
      order = rivals.slice().sort((a, b) => b.skill - a.skill);
      if (player) order.splice(Math.min(order.length, Math.floor((order.length + 1) * 0.55)), 0, player); // start in the midfield
    }
    this.player = null;
    for (let k = 0; k < order.length; k++) {
      const s = t.gridSlot(k);
      if (order[k] === player) {
        const car = new Car({ x: s.x, y: s.y, angle: s.angle, name: player.name, code: player.code, livery: player.livery, isPlayer: true });
        this.arcadeCar(car);
        car.teamId = player.teamId || (player.team ? player.team.id : null);
        car.driverId = player.id || 'you';
        car.trackIdx = s.idx;
        yourCar(car, player.team, D, this.mode);
        car.gridPos = k + 1;
        this.cars.push(car);
        this.player = car;
      } else {
        const d = order[k];
        const skillN = clamp((d.skill - 0.74) / 0.24, 0, 1);
        const attract = this.mode === 'attract';
        // Race pace: team and driver, plus a little form on the day.
        const f = this.form && this.form[idOf(d)] != null ? this.form[idOf(d)] : rollForm();
        const ap = aiPace(d, D, f);
        const pace = attract ? 0.9 + 0.04 * skillN : ap.pace;
        const power = attract ? 0.92 + 0.05 * skillN : ap.power;
        // Lap 1: halfway between the field average and the car's own pace.
        const startPace = attract ? pace : (D.top - D.spread * 0.18 + pace) / 2;
        const startPower = attract ? power : (D.power - D.powerSpread * 0.07 + power) / 2;
        const handling = attract ? 1 : ap.grip;
        const car = new Car({ x: s.x, y: s.y, angle: s.angle, name: d.name, code: d.code, livery: d.livery, power: startPower, handling });
        car.teamId = d.teamId || d.id;
        car.driverId = d.driverId || d.id;
        car.trackIdx = s.idx;
        car.gridPos = k + 1;
        car.basePower = startPower;
        car.baseGrip = handling;
        car.reliability = d.car ? d.car.reliability : 1;
        Object.assign(car, { racePace: pace, racePower: power, startPace, startPower });
        this.cars.push(car);
        this.ai.set(car, new AIDriver(car, t, { pace: startPace }));
      }
    }
  }

  // Qualifying: your car waits in the garage, and the other drivers' laps
  // are simulated in the background (or come from an earlier run).
  setupQuali(rivals, field) {
    const p = this.player;
    this.quali = { stage: 'out', sim: null, results: null, order: [], revealAt: [], shown: 0, board: [], pole: null, best: null, live: null, time: null };
    if (field && field.length) this.fieldReady(field);
    else {
      const entries = rivals.map((d) => {
        const id = d.driverId || d.id;
        const ap = aiPace(d, this.level, this.form && this.form[id] != null ? this.form[id] : 0);
        return { driverId: id, code: d.code, name: d.name, teamId: d.teamId, livery: d.livery, pace: ap.pace, power: ap.power, grip: ap.grip };
      });
      this.quali.sim = new QualiSim(this.track, entries, this.difficulty, this.arcade);
    }
    if (this.lane) {
      const t = this.track;
      const pit = t.pit;
      const boxK = pit.boxes[p.box];
      const q = t.pitPoint(boxK, pit.boxO, {});
      p.x = q.x;
      p.y = q.y;
      p.angle = t.pitAngle(boxK);
      p.trackIdx = q.idx;
      // In the box with the crew round it; the light goes green at the start.
      p.pit = { stage: 'box', k: boxK, lat: pit.boxO, err: 0, v: 0, t: 0, swung: 1, braking: false, at: 0, service: Infinity, done: [true, true, true, true] };
    }
  }

  // The computer drivers' laps are in: they come up on the board one by one.
  fieldReady(results) {
    const qs = this.quali;
    qs.results = results;
    qs.best = results.slice().sort(byLapTime)[0] || null;
    qs.order = results.slice().sort(() => Math.random() - 0.5);
    const times = results.map((r) => r.time).filter((v) => v != null).sort((a, b) => a - b);
    const lap = times.length ? times[Math.floor(times.length / 2)] : 60;
    const from = Math.max(this.time, QUALI.revealFrom);
    qs.revealAt = qs.order.map((r, i) => from + ((i + rand(0.2, 0.8)) / qs.order.length) * QUALI.reveal * lap);
  }

  // Every lap time in now (you're starting your flying lap or finished).
  fieldNow() {
    const qs = this.quali;
    if (qs.sim && !qs.results) {
      qs.sim.finish();
      this.fieldReady(qs.sim.results());
      this.out.push({ t: 'qualiField' });
    }
    qs.shown = qs.order.length;
    this.updateBoard();
  }

  updateBoard() {
    const qs = this.quali;
    qs.board = qs.order.slice(0, qs.shown).sort(byLapTime);
    qs.pole = qs.board.find((r) => r.time != null) || null;
  }

  // Once a frame: run the background laps, put new times on the board.
  updateQuali() {
    const qs = this.quali;
    if (qs.sim && !qs.results) {
      qs.sim.run();
      if (qs.sim.done) {
        this.fieldReady(qs.sim.results());
        this.out.push({ t: 'qualiField' });
      }
    }
    if (!qs.results) return;
    let shown = qs.shown;
    while (shown < qs.order.length && (qs.stage !== 'out' || qs.revealAt[shown] <= this.time)) shown++;
    if (shown !== qs.shown) {
      qs.shown = shown;
      this.updateBoard();
    }
  }

  // Your car in the pit lane in qualifying: in the box until the green
  // light, then out along the lane onto the track.
  garage(car, h) {
    const s = car.pit;
    if (s.stage === 'box') {
      car.pitPrev = car.trackIdx;
      if (this.phase === 'race' && this.time >= QUALI.release) {
        s.stage = 'out';
        s.t = 0;
      }
      return;
    }
    this.lane.drive(car, h);
  }

  // Crossing the line in qualifying: the first time after the out-lap starts
  // your flying lap, the next one ends it.
  qualiLine(car) {
    const qs = this.quali;
    const armed = car.lapArmed;
    car.lap += 1;
    car.lapArmed = false;
    if (car !== this.player || car.pit || this.phase !== 'race' || !armed) return;
    const now = this.time;
    if (qs.stage === 'out') {
      qs.stage = 'flying';
      car.lapStart = now;
      car.curSplits = [];
      this.delta = null;
      qs.live = null;
      this.ghostFrames = [];
      this.ghostT = 0;
      this.fieldNow();
      // The pole lap you're chasing, as a ghost in its team's colours.
      const best = qs.best;
      if (best && best.ghost && best.ghost.frames.length > 30) {
        this.ghost = best.ghost;
        this.ghostCar.livery = { ...best.livery, helmet: '#ffffff' };
        this.ghostCar.code = best.code;
        this.ghostOf = best;
      }
      this.msg('FLYING LAP', '#ffffff', 1.5, 1.1);
      if (qs.pole) this.msg(`POLE ${formatTime(qs.pole.time)} · ${qs.pole.code}`, '#b65cff', 2.2, 0.7);
    } else if (qs.stage === 'flying') {
      const lt = now - car.lapStart;
      car.laps.push(lt);
      car.lastLap = lt;
      car.bestLap = lt;
      this.onLap(car, lt, true, false);
      this.finishQuali(car, lt);
    }
  }

  // At each timing point of your flying lap: the gap to pole, and where
  // you'd be on the board if the lap ended here.
  qualiSplit(b) {
    const qs = this.quali;
    if (qs.stage !== 'flying' || !qs.results || b === 0) return;
    const mine = this.player.curSplits[b];
    if (qs.best && qs.best.splits[b] != null) this.delta = mine - qs.best.splits[b];
    let pos = 1;
    for (const r of qs.results) if (r.time != null && r.splits[b] != null && r.splits[b] < mine) pos++;
    qs.live = pos;
  }

  finishQuali(car, lt) {
    const qs = this.quali;
    this.fieldNow();
    qs.stage = 'done';
    qs.time = lt;
    this.ghost = null;
    this.ghostOf = null;
    car.finished = true;
    car.finishTime = this.time;
    car.finishPos = 1 + qs.results.filter((r) => r.time != null && r.time < lt).length;
    this.phase = 'finished';
    this.finishReal = 0;
    this.messages.length = 0;
    this.ai.set(car, new AIDriver(car, this.track, { pace: 0.72 }));
    car.basePower = 0.85;
    this.out.push({ t: 'qualiDone', pos: car.finishPos });
  }

  // The qualifying classification: everyone's lap, fastest first (a tie
  // goes to you), and from it the grid.
  qualiResults() {
    const qs = this.quali;
    const p = this.player;
    const rows = qs.results.map((r) => ({ driver: r.driverId, code: r.code, name: r.name, team: r.teamId, livery: r.livery, time: r.time, isPlayer: false }));
    rows.push({ driver: p.driverId || 'you', code: p.code, name: p.name, team: p.teamId, livery: p.livery, time: qs.time, isPlayer: true });
    rows.sort((a, b) => byLapTime(a, b) || b.isPlayer - a.isPlayer);
    const mine = rows.findIndex((r) => r.isPlayer);
    return { quali: true, rows, playerPos: mine + 1, playerTime: qs.time, grid: rows.map((r) => r.driver) };
  }

  msg(text, color = '#fff', dur = 1.4, scale = 1) {
    this.messages.push({ text, color, dur, scale, t: 0 });
    if (this.messages.length > 3) this.messages.shift();
  }

  update(dt, input) {
    // A press of either pedal (for the pit stop you play), kept for the next
    // physics step (on a fast screen a frame can have none). The brake counts
    // even with the gas held down, so you don't have to let go of it to tap.
    const pedal = !!input.pedal;
    const brake = pedal && input.brake > 0.5;
    this.tap = this.tap || (pedal && !this.prevPedal) || (brake && !this.prevBrake);
    this.prevPedal = pedal;
    this.prevBrake = brake;
    this.pedalDown = pedal;
    // After you cross the line: slow motion for a moment, then back to normal
    // speed, and the results after a few seconds (or on a tap).
    let scaled = dt;
    if (this.phase === 'finished') {
      this.finishReal += dt;
      scaled = dt * (0.3 + 0.7 * clamp((this.finishReal - 0.9) / 1.2, 0, 1));
      if (!this.results && (this.finishReal > 4.2 || (this.skipFinish && this.finishReal > 0.6))) {
        this.results = this.quali ? this.qualiResults() : this.buildResults();
        this.out.push({ t: 'results' });
      }
    }
    this.acc += scaled;
    let steps = 0;
    while (this.acc >= STEP && steps < 10) {
      this.step(STEP, input);
      this.acc -= STEP;
      steps++;
    }
    if (steps >= 10) this.acc = 0;
    if (this.quali) this.updateQuali();
    this.particles.update(scaled);
    this.updateBeside(dt);
    this.updateCall(dt);
    for (const m of this.messages) m.t += dt;
    this.messages = this.messages.filter((m) => m.t < m.dur);
  }

  step(h, input) {
    this.phaseT += h;
    if (this.phase === 'intro' && this.phaseT >= this.introDur) {
      if (this.mode === 'race') {
        this.phase = 'lights';
        this.phaseT = 0;
      } else this.go(input);
    }
    if (this.phase === 'lights') {
      const lit = clamp(Math.floor((this.phaseT - 0.4) / LIGHT_GAP) + 1, 0, 5);
      if (lit !== this.lit) {
        this.lit = lit;
        this.out.push({ t: 'light', n: lit });
      }
      if (this.phaseT >= 0.4 + 4 * LIGHT_GAP + this.holdT) this.go(input);
    }
    const racing = this.phase === 'race' || this.phase === 'finished';
    if (racing) this.time += h;

    // Reaction time off the line.
    const p = this.player;
    if (this.awaitLaunch && (this.time > 1.5 || (p && this.ai.has(p)))) this.awaitLaunch = false;
    if (this.awaitLaunch && p && input.gas > 0.5) {
      this.awaitLaunch = false;
      const rt = this.time;
      if (rt < 0.3) {
        p.startBoost(this.arcade ? 2 : 1, this.events, 'launch');
        this.msg(`PERFECT START  ${rt.toFixed(3)}s`, '#31d67b', 1.8);
      } else if (rt < 0.5) {
        if (this.arcade) p.startBoost(1, this.events, 'launch');
        this.msg(`GOOD START  ${rt.toFixed(3)}s`, '#ffffff', 1.6);
      } else {
        this.msg(`REACTION  ${rt.toFixed(3)}s`, '#8d97ab', 1.4);
      }
    }

    const tap = this.tap;
    this.tap = false;
    if (this.pits) this.pits.beforeStep();

    const D = this.level;
    if (this.dnfEndAt != null && this.time >= this.dnfEndAt && this.phase === 'race') {
      // Retired: your race is over (the others race on behind the results).
      this.dnfEndAt = null;
      this.phase = 'finished';
      this.finishReal = 0;
      this.messages.length = 0;
      this.out.push({ t: 'dnf' });
    }
    for (const car of this.cars) {
      if (car.overtake > 0) car.overtake = Math.max(0, car.overtake - h);
      if (car.dnf) {
        // Out of the race: off the power, rolling to a stop.
        car.power = 0;
        car.update(h, { gas: 0, brake: Math.abs(car.forwardSpeed) > 20 ? 0.6 : 0, steer: 0, analog: true }, this.track, this.events);
        continue;
      }
      if (this.failures && this.phase === 'race' && !car.pit && !car.finished) this.risk(car, h);
      if (car.pit) {
        if (this.lane) this.garage(car, h);
        else this.pits.drive(car, h, car === this.player && tap);
        continue;
      }
      const ai = this.ai.get(car);
      let ctl = input;
      if (ai) {
        if (car.racePace != null && !car.finished && car !== this.player) {
          // Bunched off the line, own race pace from about mid-lap 1, plus a
          // slow rhythm of better and worse spells that breaks up trains.
          const k = clamp(car.progress / (this.track.length * 0.55), 0, 1);
          car.rhythm ??= rand(0, Math.PI * 2);
          const swing = 1 + 0.025 * k * Math.sin(this.time * 0.3 + car.rhythm);
          ai.pace = (car.startPace + (car.racePace - car.startPace) * k) * swing;
          car.basePower = car.startPower + (car.racePower - car.startPower) * k;
        }
        const rub = this.rubberFor(car);
        // A chase (you lead, see rubberFor): up to `chaseNear` of it goes into
        // grip in fast corners, so the car right behind you pushes in the
        // corners rather than flying past on a straight; only the rest, for
        // catching up from further back, goes into power. (Corner pace itself
        // is near its limit.) A runaway leader eases off partly.
        const chase = Math.max(0, rub - 1);
        const toGrip = Math.min(chase, D.chaseNear);
        if (car.baseGrip != null) car.handling = Math.round((car.baseGrip + toGrip) * 100) / 100;
        car.power = car.basePower * (rub > 1 ? 1 + chase - toGrip : 1 + (rub - 1) * 0.6) * (car.overtake > 0 ? 1 + OVERTAKE.power : 1);
        ctl = ai.control(h, this.cars, rub, racing ? this.time : -1);
        if (car.launchBoostAt != null && racing && this.time >= car.launchBoostAt) {
          car.startBoost(1, this.events, 'launch');
          car.launchBoostAt = null;
        }
      } else if (this.otZones) car.power = (car.basePower ?? 1) * (car.overtake > 0 ? 1 + OVERTAKE.power : 1);
      car.update(h, ctl, this.track, this.events);
    }
    this.collide();
    this.slip(h);
    for (const car of this.cars) this.progress(car);
    if (this.pits) {
      for (const car of this.cars) this.pits.check(car);
      this.pitNotes();
    }
    this.rank();
    this.effects(h);
    this.recordGhost(h);
    this.handleEvents();

  }

  // Your pit reminder (the HUD shows BOX THIS LAP all through your last
  // chance): a double beep as that lap starts, and again as the entry comes
  // into view on it.
  pitNotes() {
    const p = this.player;
    const pits = this.pits;
    if (!p || p.finished || this.time < 3) return;
    if (!this.boxMsg && pits.lastLap()) {
      this.boxMsg = true;
      this.out.push({ t: 'boxCall' });
    }
    const hint = pits.hint();
    if (hint && hint.last && !this.entryBeep) {
      this.entryBeep = true;
      this.out.push({ t: 'boxCall' });
    }
    // Build 49: your teammate is in the pit lane (coming in or in the box) as
    // your entry comes up: coming in now means queuing behind them. While
    // you still owe your stop the entry card says so (hud.js drawPitHint);
    // after it, a message if you might want another stop (a puncture, worn
    // tyres, damage). A radio beep with either, once per visit.
    const mate = p.mate;
    if (!p.pit && mate && mate.pit && mate.pit.stage !== 'out') {
      const m = pits.visit(p);
      if (this.mateCallM !== m) {
        if (hint && hint.mate) {
          this.mateCallM = m;
          this.out.push({ t: 'radio' });
        } else if (!pits.due(p) && (p.puncture || p.warnedTyres || p.warnedCar)) {
          const to = m * this.track.length + pits.gate - p.progress;
          if (pits.allowed(m) && to > 0 && to / Math.max(200, p.forwardSpeed) < 3.6) {
            this.mateCallM = m;
            this.msg(`${mate.code} IN THE PITS · ${p.puncture ? "YOU'LL WAIT" : 'STAY OUT'}`, '#ffd23f', 2.8, 0.85);
            this.out.push({ t: 'radio' });
          }
        }
      }
    }
  }

  // Yellow arrows on the road leading into the pit lane, while you still owe
  // your stop and the entry is coming up.
  drawPitArrows(ctx) {
    const pits = this.pits;
    const p = this.player;
    const t = this.track;
    if (!p || p.pit || p.finished || this.phase !== 'race' || !pits.due(p)) return;
    const m = pits.visit(p);
    if (!pits.allowed(m)) return;
    const to = m * t.length + pits.gate - p.progress;
    if (to < -60 || to > 1600) return;
    const n = t.n;
    const side = t.pit.side;
    const COUNT = 12;
    const STEP = 55; // px between arrows
    const pt = (j) => {
      const k = t.pit.start - Math.round((j * STEP) / t.ds);
      const i = ((k % n) + n) % n;
      const u = 1 - j / COUNT;
      // Drifting over to the pit side, and round a chicane's kerb if one's there.
      const lat = side * Math.min((t.half - 20) * u * u * (3 - 2 * u), t.roomAt(i, side, t.half - 20, 40, 24));
      return [t.px[i] + t.nx[i] * lat, t.py[i] + t.ny[i] * lat];
    };
    const wave = (performance.now() / 1000) * 2.2;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (let j = COUNT; j >= 0; j--) {
      const [x, y] = pt(j);
      // Pointing on to the next arrow (the last one: the way the last pair goes).
      const [xa, ya] = j > 0 ? [x, y] : pt(1);
      const [xb, yb] = j > 0 ? pt(j - 1) : [x, y];
      const a = Math.atan2(yb - ya, xb - xa);
      // A pulse running along the arrows toward the entry.
      const glow = 0.45 + 0.55 * Math.max(0, Math.cos((j / COUNT) * Math.PI * 2 + wave * Math.PI));
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(-9, -13);
      ctx.lineTo(5, 0);
      ctx.lineTo(-9, 13);
      ctx.lineWidth = 9;
      ctx.strokeStyle = 'rgba(10,10,12,0.5)';
      ctx.stroke();
      ctx.lineWidth = 5;
      ctx.strokeStyle = `rgba(255,210,63,${glow})`;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  go(input) {
    this.phase = 'race';
    this.phaseT = 0;
    this.lit = 0;
    this.time = 0;
    for (const c of this.cars) {
      c.frozen = false;
      c.lapStart = 0;
    }
    if (this.mode === 'race') {
      this.out.push({ t: 'lightsOut' });
      this.msg('LIGHTS OUT!', '#ffffff', 1.1, 1.25);
      const p = this.player;
      if (p) {
        if (input.gas > 0.5) {
          p.launchPenalty = 0.9;
          this.msg('TOO EARLY: WHEELSPIN', '#ffd23f', 1.6);
        } else this.awaitLaunch = true;
      }
      for (const [car, ai] of this.ai) if (ai.reaction < 0.25) car.launchBoostAt = ai.reaction;
    } else if (this.mode === 'trial') {
      this.msg('GO!', '#ffffff', 1, 1.25);
    } else if (this.mode === 'quali') {
      const s = this.player.pit;
      if (s) s.service = 0; // green light: off you go
      this.msg('OUT LAP', '#ffffff', 1.6, 1.1);
    }
  }

  // A light touch, not a magnet: nothing on lap 1; a runaway leader far up
  // the road eases off a little so a late comeback stays possible; and when
  // you lead, the cars close behind you push a bit harder.
  rubberFor(car) {
    const p = this.player;
    if (car.finished) return 0.8;
    if (this.mode !== 'race' || !p || p.finished || p.lap < 1 || p.pit) return 1;
    const L = this.track.length;
    const d = car.progress - p.progress; // > 0: this rival is ahead of you
    if (d > 0.2 * L) return Math.max(0.96, 1 - ((d - 0.2 * L) / L) * 0.12);
    // You're at the front: the next few cars chase, harder the further you
    // get away, so a lead has to be kept rather than just built once.
    if (d < 0 && p.pos <= 3 && car.pos <= p.pos + 3 && d > -0.45 * L) {
      const D = this.level;
      const chase = D.chase;
      // The car right behind pushes hardest; less so when you're not leading.
      const lead = ([1, 0.75, 0.5][car.pos - p.pos - 1] ?? 0.5) * (p.pos === 1 ? 1 : 0.4);
      return 1 + Math.min(chase, D.chaseNear + (-d / L) * 1.0) * lead;
    }
    return 1;
  }

  // Corner calls: a heads-up for the next corner you need to lift or brake
  // for ("HARD LEFT", "CHICANE"), timed from your actual speed, so it comes
  // sooner when you're quicker. For a braking corner it turns into BRAKE! at
  // the braking point (the red 1 board), with a beep.
  updateCall(dt) {
    const p = this.player;
    const t = this.track;
    let note = this.call;
    if (!p || this.hints === false || this.phase !== 'race' || p.finished || p.frozen || p.pit || !t.calls.length) {
      this.call = null;
      return;
    }
    const n = t.n;
    const TOP = PHYS.TOP;
    const v = Math.max(0, p.forwardSpeed);
    const ahead = (i) => (i - p.trackIdx + n) % n;
    // The next corner whose slowest point we haven't passed yet.
    let c = null;
    for (const k of t.calls) {
      const a = ahead(k.at);
      if (a < n / 2 && (!c || a < ahead(c.at))) c = k;
    }
    if (note && (note.c !== c || ahead(note.c.at) > n / 2)) {
      if (note.stage !== 'done') note.stage = 'done';
    }
    // Time left before you need to slow down for c, at your speed now.
    const B = PHYS.BRAKE * (p.brakeMul || 1) * CALL.brake;
    const until = (k) => {
      const a = ahead(k.first ?? k.at); // (a chicane: slow by its first turn)
      const toCorner = a > n / 2 ? 0 : a * t.ds;
      const need = k.brake ? brakeDistance(v, k.vOut, B) : liftDistance(v, k.vOut);
      return (toCorner - need) / Math.max(v, 60);
    };
    // Each corner is called once (not again after you've slowed for it).
    if (c && c !== this.calledLast && (!note || (note.c !== c && note.stage === 'done' && note.fade < 0.6))) {
      const tt = until(c);
      if (tt < CALL.warn && v > c.vOut + 0.05 * TOP) {
        note = { c, stage: 'warn', t: 0, fade: 1, tt, warnAt: Math.max(0.6, tt) };
        this.calledLast = c;
      }
    }
    if (note) {
      note.t += dt;
      if (note.c === c && note.stage !== 'done') {
        note.tt = until(c);
        if (note.stage === 'warn' && c.brake && note.tt < CALL.lead && v > c.vOut + CALL.over * TOP) {
          note.stage = 'brake';
          this.out.push({ t: 'brakeCue' });
        }
        // Slowed down enough: job done.
        if (v < c.vOut + 0.03 * TOP) note.stage = 'done';
      }
      if (note.stage === 'done') note.fade -= dt / 0.35;
      if (note.fade <= 0) note = null;
    }
    this.call = note;
  }

  // Where another part of the circuit runs right beside yours, fade it down
  // while you're there so your own road stands out.
  updateBeside(dt) {
    const t = this.track;
    const me = this.player || this.focus;
    this.besideFade ??= new Float32Array(t.neighbours.length);
    const on = me ? t.besideRuns(me.trackIdx) : [];
    const f = this.besideFade;
    for (let k = 0; k < f.length; k++) {
      const want = on.includes(k) ? 1 : 0;
      f[k] = clamp(f[k] + (want ? 3 : -3) * dt, 0, 1);
    }
  }

  collide() {
    const cs = this.cars;
    const R = PHYS.R;
    const RR = 4 * R * R;
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i];
      if (a.pit || a.dnf) continue; // in the pit lane, behind the wall; or out of the race
      const afx = Math.cos(a.angle);
      const afy = Math.sin(a.angle);
      for (let j = i + 1; j < cs.length; j++) {
        const b = cs[j];
        if (b.pit || b.dnf) continue;
        const dx0 = b.x - a.x;
        const dy0 = b.y - a.y;
        if (dx0 * dx0 + dy0 * dy0 > 3600) continue;
        if (!this.sameStretch(a, b)) continue; // e.g. one on the bridge, one underneath
        const bfx = Math.cos(b.angle);
        const bfy = Math.sin(b.angle);
        for (let sa = -11; sa <= 11; sa += 22) {
          for (let sb = -11; sb <= 11; sb += 22) {
            const ax = a.x + afx * sa;
            const ay = a.y + afy * sa;
            const bx = b.x + bfx * sb;
            const by = b.y + bfy * sb;
            const dx = bx - ax;
            const dy = by - ay;
            const d2 = dx * dx + dy * dy;
            if (d2 >= RR || d2 < 1e-6) continue;
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const ov = 2 * R - d;
            // Nose into someone's gearbox: the car behind takes the knock and
            // gives way, so the one in front isn't shoved along or pinned (a
            // front wing hooked on your rear wheel would stop you steering).
            const aRear = sa > 0 && sb < 0 && afx * nx + afy * ny > 0.4; // a runs into b's tail
            const bRear = sb > 0 && sa < 0 && -(bfx * nx + bfy * ny) > 0.4;
            const wa = aRear ? 1 - REAR_END.front : bRear ? REAR_END.front : 0.5; // a's share of the push
            const wb = 1 - wa;
            a.x -= nx * ov * wa;
            a.y -= ny * ov * wa;
            b.x += nx * ov * wb;
            b.y += ny * ov * wb;
            const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (rv < 0) {
              // Rubbing, not bouncing: almost no rebound, a little scrub along
              // the contact, and only a small twist.
              const J = -(1 + 0.05) * rv;
              a.vx -= J * wa * nx;
              a.vy -= J * wa * ny;
              b.vx += J * wb * nx;
              b.vy += J * wb * ny;
              const jm = J / 2;
              const tx = -ny;
              const ty = nx;
              const rt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
              const jt = rt * 0.08;
              a.vx += jt * tx;
              a.vy += jt * ty;
              b.vx -= jt * tx;
              b.vy -= jt * ty;
              const ta = afx * sa * (-jm * ny) - afy * sa * (-jm * nx);
              const tb = bfx * sb * (jm * ny) - bfy * sb * (jm * nx);
              a.yawKick = clamp(a.yawKick + ta * 0.0016 * (bRear ? REAR_END.twist : 1), -2.5, 2.5);
              b.yawKick = clamp(b.yawKick + tb * 0.0016 * (aRear ? REAR_END.twist : 1), -2.5, 2.5);
              // Running into the back of someone costs the one doing the ramming.
              if (-rv > 140) {
                const lose = clamp((-rv - 140) / 900, 0, 0.18);
                const aRams = afx * nx + afy * ny > 0.5; // a's nose points at b
                const bRams = -(bfx * nx + bfy * ny) > 0.5;
                if (aRams) {
                  a.vx *= 1 - lose;
                  a.vy *= 1 - lose;
                }
                if (bRams) {
                  b.vx *= 1 - lose;
                  b.vy *= 1 - lose;
                }
              }
              // A proper knock damages both, the one doing the hitting most.
              if (-rv > WEAR.hitMin) {
                const dmg = (-rv - WEAR.hitMin) * WEAR.hit * WEAR.car * (this.failures ? FAILURE.cars : 1);
                a.addDamage(dmg * (aRear ? 1 : bRear ? 0.4 : 0.7), this.events);
                b.addDamage(dmg * (bRear ? 1 : aRear ? 0.4 : 0.7), this.events);
              }
              if (-rv > 60) this.events.push({ t: 'bump', a, b, x: (ax + bx) / 2, y: (ay + by) / 2, power: -rv });
            }
          }
        }
      }
    }
  }

  // Cars far apart along the lap can only be close on screen across a
  // bridge or a barrier; they never touch, draft or block each other.
  sameStretch(a, b) {
    const n = this.track.n;
    const d = Math.abs(a.trackIdx - b.trackIdx);
    return Math.min(d, n - d) < n * 0.15;
  }

  slip(h) {
    const t = this.track;
    const S = SLIPSTREAM;
    const vMin = S.minSpeed * PHYS.TOP;
    for (const a of this.cars) {
      let best = 0;
      const fx = Math.cos(a.angle);
      const fy = Math.sin(a.angle);
      let bend = 0;
      for (let k = 0; k <= 28; k += 4) bend = Math.max(bend, Math.abs(t.rcurv[(a.trackIdx + k) % t.n]));
      if (a.forwardSpeed > vMin && bend < 1 / S.straight && !a.pit) {
        for (const b of this.cars) {
          if (b === a || b.pit || b.dnf || b.forwardSpeed < vMin || !this.sameStretch(a, b)) continue;
          if (Math.cos(b.angle - a.angle) < 0.985) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          if (d < 36 || d > SLIPSTREAM.range) continue;
          if ((dx * fx + dy * fy) / d < SLIPSTREAM.cone) continue;
          best = Math.max(best, Math.pow(1 - (d - 36) / (SLIPSTREAM.range - 36), 0.7));
        }
      }
      a.slipstream = damp(a.slipstream, best, best > a.slipstream ? S.build : S.fade, h);
    }
  }

  progress(car) {
    const t = this.track;
    const n = t.n;
    const prev = car.pitPrev ?? car.trackIdx;
    car.pitPrev = null;
    let idx = car.pit ? car.trackIdx : t.localIndex(car.x, car.y, prev);
    if (!car.pit && t.lastLocalD2 > (t.wallDist * 1.6) ** 2) {
      const q = t.query(car.x, car.y, car.q);
      if (q.dist !== Infinity) idx = q.idx;
    }
    car.trackIdx = idx;
    if (this.otZones && !car.pit) this.overtakeCheck(car, prev, idx);
    if (prev > n * 0.8 && idx < n * 0.2) this.crossForward(car);
    else if (prev < n * 0.2 && idx > n * 0.8 && car.lap >= 0) {
      car.lap -= 1;
      car.reversedOver = true;
    }
    if (idx > n * 0.35 && idx < n * 0.65) car.lapArmed = true;
    car.progress = car.lap * t.length + idx * t.ds;

    if (car === this.player && this.phase === 'race') {
      const facing = Math.cos(car.angle) * t.tx[idx] + Math.sin(car.angle) * t.ty[idx];
      const moving = car.vx * t.tx[idx] + car.vy * t.ty[idx];
      this.wrongWayT = facing < -0.3 && moving < -40 ? (this.wrongWayT || 0) + STEP : 0;
    }

    const bucket = Math.floor((idx * SPLITS) / n);
    if (bucket !== car.bucket) {
      const forward = car.bucket != null && (bucket - car.bucket + SPLITS) % SPLITS === 1;
      car.bucket = bucket;
      if (forward && (this.phase === 'race' || this.phase === 'finished')) {
        const key = car.lap * SPLITS + bucket;
        if (!this.splitFirst.has(key)) this.splitFirst.set(key, this.time);
        if (car === this.player) this.playerSplits.set(key, this.time);
        car.splitKey = key;
        car.splitTime = this.time;
        if (car.lap >= 0) {
          if (!car.curSplits) car.curSplits = [];
          car.curSplits[bucket] = this.time - car.lapStart;
          const refSplits = this.challenge ? this.challenge.splits : this.record && this.record.splits;
          if (car === this.player && this.mode === 'trial' && bucket > 0 && refSplits) {
            const ref = refSplits[bucket];
            if (ref != null) this.delta = this.time - car.lapStart - ref;
          }
          if (car === this.player && this.quali) this.qualiSplit(bucket);
        }
      }
    }
  }

  // Overtake mode: did this car just pass a detection point, and within
  // OVERTAKE.gap s of the car before it there?
  overtakeCheck(car, prev, idx) {
    const n = this.track.n;
    const fwd = (idx - prev + n) % n;
    if (fwd === 0 || fwd > n / 4) return;
    for (let k = 0; k < this.otZones.length; k++) {
      const past = (this.otZones[k] - prev + n) % n;
      if (past === 0 || past > fwd) continue;
      if (this.phase !== 'race' || car.finished) continue;
      const gap = this.time - this.otLast[k];
      this.otLast[k] = this.time;
      if (car.lap < 1 || gap >= OVERTAKE.gap) continue;
      car.overtake = OVERTAKE.time;
      const p = this.player;
      if (car === p) this.out.push({ t: 'overtake' });
      else if (p && !p.finished && car.pos === p.pos + 1) this.msg(`▼ ${car.code} HAS OVERTAKE`, '#5dff9d', 1.6, 0.8);
    }
  }

  crossForward(car) {
    if (car.reversedOver) {
      car.reversedOver = false;
      car.lap += 1;
      return;
    }
    if (this.mode === 'quali') {
      this.qualiLine(car);
      return;
    }
    if (car.lap >= 0 && !car.lapArmed) return;
    if (this.phase !== 'race' && this.phase !== 'finished') return;
    const now = this.time;
    if (car.lap >= 0) {
      const lt = now - car.lapStart;
      car.laps.push(lt);
      car.lastLap = lt;
      const pb = car.bestLap == null || lt < car.bestLap;
      if (pb) car.bestLap = lt;
      const fastest = !this.fastest || lt < this.fastest.time;
      if (fastest) this.fastest = { time: lt, car };
      this.onLap(car, lt, pb, fastest);
    }
    car.lap += 1;
    car.lapArmed = false;
    if (!(this.mode === 'race' && car.lap === 0)) car.lapStart = now;
    car.curSplits = [];
    if (car === this.player) {
      this.ghostFrames = [];
      this.ghostT = 0;
      this.delta = null;
    }
    if (this.mode === 'race' && car.lap >= this.totalLaps && !car.finished) this.finish(car);
    else if (car === this.player && this.mode === 'race' && this.totalLaps > 1 && car.lap === this.totalLaps - 1) {
      this.msg('FINAL LAP', '#ffffff', 1.6, 1.1);
    }
  }

  onLap(car, lt, pb, fastest) {
    if (car !== this.player) {
      if (fastest && this.mode === 'race' && car.lap >= 1) this.msg(`${car.code} FASTEST LAP ${formatTime(lt)}`, '#b65cff', 1.6, 0.7);
      return;
    }
    const flying = this.mode === 'trial' || this.mode === 'quali' || car.lap >= 1;
    const rec = this.record;
    let label = `LAP ${formatTime(lt)}`;
    let color = '#ffffff';
    let isRecord = false;
    if (flying && rec && (rec.bestLap == null || lt < rec.bestLap)) {
      isRecord = rec.bestLap != null;
      rec.bestLap = lt;
      if (this.ghostFrames.length > 30) {
        rec.ghost = { dt: GHOST_DT, frames: this.ghostFrames.slice() };
        rec.splits = (car.curSplits || []).slice();
      }
      this.recordDirty = true;
      if (this.mode === 'trial' && !this.challenge) this.ghost = rec.ghost;
      label = `${isRecord ? 'NEW RECORD' : 'LAP RECORD SET'}  ${formatTime(lt)}`;
      color = '#b65cff';
    } else if (fastest && this.mode === 'race') {
      label = `FASTEST LAP  ${formatTime(lt)}`;
      color = '#b65cff';
    } else if (pb && car.laps.length > 1) {
      label = `PERSONAL BEST  ${formatTime(lt)}`;
      color = '#31d67b';
    }
    this.msg(label, color, 2.2);
    this.out.push({ t: 'lap', record: color === '#b65cff' });
    if (this.challenge) this.challengeLap(lt);
  }

  // A lap against someone's challenge: did it beat theirs?
  challengeLap(lt) {
    const c = this.challenge;
    const name = c.name.toUpperCase();
    const before = this.challengeBest;
    if (before == null || lt < before) this.challengeBest = lt;
    const gap = lt - c.time;
    if (gap < 0 && (before == null || before >= c.time)) {
      this.msg(`YOU BEAT ${name}!  ${formatGap(gap)}`, '#31d67b', 3, 1);
      this.out.push({ t: 'beat' });
    } else if (gap < 0) this.msg(`${formatGap(gap)} ON ${name}`, '#31d67b', 2.2, 0.8);
    else this.msg(`${formatGap(gap)} TO ${name}`, '#ff8a2f', 2.2, 0.8);
  }

  finish(car) {
    car.finished = true;
    car.finishTime = this.time;
    car.finishPos = ++this.finishCount;
    car.penalty = this.penaltyOf(car);
    const ai = this.ai.get(car);
    if (ai) ai.pace *= 0.8;
    if (car === this.player) {
      this.phase = 'finished';
      this.finishReal = 0;
      this.messages.length = 0; // the finish screen takes over
      this.ai.set(car, new AIDriver(car, this.track, { pace: 0.72 }));
      car.basePower = 0.85;
      // No pit stop: where the time penalty drops you to.
      if (car.penalty) {
        const mine = car.finishTime + car.penalty;
        car.shownPos = 1 + this.cars.filter((c) => c !== car && this.estimateFinish(c) < mine).length;
      }
      this.out.push({ t: 'finish', pos: car.shownPos || car.finishPos });
    } else if (car.finishPos === 1 && this.player && !this.player.finished) {
      // The winner is home: everyone else is on their last lap.
      this.msg(`CHEQUERED FLAG · ${car.name.split(' ').slice(-1)[0].toUpperCase()} WINS`, '#ffffff', 2.6, 0.75);
    }
  }

  // Worn tyres and a damaged car with Arcade off (FAILURE): a warning,
  // then a growing chance of a puncture or of the car giving up, per lap
  // driven (a car crawling along hardly risks anything).
  risk(car, h) {
    const F = FAILURE;
    const you = car === this.player;
    const p = this.player;
    const near = !you && p && !p.finished && this.phase === 'race' && Math.abs(car.pos - p.pos) <= 3;
    const laps = (car.speed * h) / this.track.length;
    if (car.puncture) {
      car.addDamage(PUNCTURE.hurt * Math.max(0, 1 - car.tyres / PUNCTURE.from) * laps, this.events);
      // Its own warning: the car may have been damaged (and said so) before.
      if (!car.warnedLeak && car.tyres < PUNCTURE.from) {
        car.warnedLeak = car.warnedCar = true;
        if (you) this.msg('CAR BREAKING UP · BOX NOW', '#ff4f3a', 2.4, 0.85);
      }
    } else if (car.tyres < F.tyres.from) {
      if (!car.warnedTyres) {
        car.warnedTyres = true;
        if (you) this.msg('TYRES CRITICAL · BOX', '#ff8a2f', 2.4, 0.85);
      }
      const d = F.tyres.from - car.tyres;
      if (Math.random() < F.tyres.rate * d * d * laps) {
        car.puncture = true;
        car.punctures = (car.punctures || 0) + 1;
        if (you) {
          this.msg('PUNCTURE! BOX, BOX', '#ff4f3a', 2.6, 1);
          this.out.push({ t: 'puncture' });
        } else if (near) this.msg(`${car.code} PUNCTURE`, '#ff8a2f', 1.6, 0.7);
      }
    }
    const cond = 1 - car.damage;
    if (cond <= 0.001) {
      this.retire(car, near, 'damage');
      return;
    }
    if (cond < F.car.from) {
      if (!car.warnedCar) {
        car.warnedCar = true;
        if (you) this.msg('CAR DAMAGED · BOX TO REPAIR', '#ff8a2f', 2.4, 0.85);
      }
      const d = F.car.from - cond;
      if (Math.random() < F.car.rate * d * d * laps) {
        this.retire(car, near, 'damage');
        return;
      }
    }
    const weak = 1 - (car.reliability ?? 1);
    if (weak > 0 && Math.random() < F.mech * weak * weak * h) this.retire(car, near, 'engine');
  }

  // The chances (0–1) that another lap goes wrong for this car, as `risk`
  // plays it with Arcade off: [a puncture as its tyres wear on (`wearLap`),
  // a breakdown at its damage]. For the pit wall's calls (Pits.mateFirst);
  // none with Arcade on.
  lapRisk(car) {
    if (!this.failures) return [0, 0];
    const F = FAILURE;
    const w = Math.max(0.01, car.wearLap || WEAR.lap);
    const a = Math.max(0, F.tyres.from - car.tyres);
    const b = Math.max(0, F.tyres.from - (car.tyres - w));
    const flat = car.puncture ? Infinity : (F.tyres.rate * (b ** 3 - a ** 3)) / (3 * w); // rate × d², d growing by w over the lap
    const d = Math.max(0, F.car.from - (1 - car.damage));
    return [1 - Math.exp(-flat), 1 - Math.exp(-F.car.rate * d * d)];
  }

  // A car that's given up: out of the race (DNF). why: 'damage' or 'engine'.
  retire(car, near = false, why = 'damage') {
    car.dnf = true;
    car.dnfWhy = why;
    car.dnfAt = this.time;
    car.overtake = 0;
    car.slipstream = 0;
    car.boost = 0;
    if (car === this.player) {
      this.msg(why === 'engine' ? 'ENGINE FAILURE · STOP THE CAR' : 'STOP THE CAR · RETIRED', '#ff4f3a', 3, 1);
      this.out.push({ t: 'failure' });
      this.dnfEndAt = this.time + 2.5;
    } else if (near) this.msg(`${car.code} IS OUT`, '#ff8a2f', 1.8, 0.75);
  }

  rank() {
    const sorted = this.cars.slice().sort((a, b) => {
      if (a.finished !== b.finished) return a.finished ? -1 : 1;
      if (a.finished) return a.finishPos - b.finishPos;
      if (!!a.dnf !== !!b.dnf) return a.dnf ? 1 : -1; // retired: at the back, by how far they got
      return b.progress - a.progress;
    });
    for (let i = 0; i < sorted.length; i++) sorted[i].pos = i + 1;
    this.order = sorted;
    const p = this.player;
    if (p && this.mode === 'race' && this.phase === 'race') {
      this.posMsgT -= STEP;
      if (this.lastPos && p.pos !== this.lastPos && this.posMsgT <= 0 && this.time > 1.5) {
        const up = p.pos < this.lastPos;
        this.msg(`P${p.pos} ${up ? '▲' : '▼'}`, up ? '#31d67b' : '#ff5a4f', 0.9, 0.8);
        this.posMsgT = 0.5;
      }
      this.lastPos = p.pos;
    }
  }

  // Gap to the leader, measured at the last timing point this car passed.
  gapToLeader(car) {
    if (car.finished && this.order[0].finished) return car.finishTime - this.order[0].finishTime;
    if (car.splitKey == null) return null;
    const t0 = this.splitFirst.get(car.splitKey);
    return t0 == null ? null : car.splitTime - t0;
  }

  effects(h) {
    const f = this.focus;
    for (const c of this.cars) {
      c.fxT += h;
      if (c.fxT < 1 / 45) continue;
      c.fxT = 0;
      if (f && Math.abs(c.x - f.x) + Math.abs(c.y - f.y) > 1800) {
        c.skidOn = false;
        continue;
      }
      const sp = c.speed;
      const fx = Math.cos(c.angle);
      const fy = Math.sin(c.angle);
      const rx = -fy;
      const ry = fx;
      const wx1 = c.x - fx * 15 - rx * 8.5;
      const wy1 = c.y - fy * 15 - ry * 8.5;
      const wx2 = c.x - fx * 15 + rx * 8.5;
      const wy2 = c.y - fy * 15 + ry * 8.5;
      const hardBrake = c.brake > 0.5 && c.forwardSpeed > 300;
      const spinning = c.launchPenalty > 0 || (c.frozen && c.gas > 0.5);
      const skidding = !c.offTrack && (c.slide > 75 || c.drifting || hardBrake || spinning);
      if (skidding) {
        if (!c.skidPrev) c.skidPrev = new Float32Array(4);
        const s = c.skidPrev;
        if (c.skidOn) {
          this.skids.add(s[0], s[1], wx1, wy1);
          this.skids.add(s[2], s[3], wx2, wy2);
        }
        s[0] = wx1;
        s[1] = wy1;
        s[2] = wx2;
        s[3] = wy2;
        c.skidOn = true;
      } else c.skidOn = false;

      // Tyre smoke: billowing in a drift or a slide, a light puff from the
      // locked-up front tyres under hard braking.
      if (!c.offTrack && (c.drifting || c.slide > 120 || spinning)) {
        for (const [x, y] of [
          [wx1, wy1],
          [wx2, wy2],
        ]) {
          this.particles.spawn({
            kind: 'smoke',
            x: x + rand(-3, 3),
            y: y + rand(-3, 3),
            vx: c.vx * 0.25 + rand(-30, 30),
            vy: c.vy * 0.25 + rand(-30, 30),
            life: rand(0.6, 1.1),
            size: rand(6, 9),
            grow: 32,
            drag: 2.4,
            rgb: [230, 230, 234],
            alpha: c.drifting ? 0.42 : 0.32,
          });
        }
      } else if (!c.offTrack && hardBrake) {
        for (const side of [-1, 1]) {
          if (Math.random() < 0.2) continue;
          this.particles.spawn({
            kind: 'smoke',
            x: c.x + fx * 11 + rx * 9 * side + rand(-2, 2),
            y: c.y + fy * 11 + ry * 9 * side + rand(-2, 2),
            vx: c.vx * 0.3 + rand(-20, 20),
            vy: c.vy * 0.3 + rand(-20, 20),
            life: rand(0.45, 0.75),
            size: rand(4, 6.5),
            grow: 26,
            drag: 2.6,
            rgb: [238, 238, 242],
            alpha: 0.38,
          });
        }
      }
      // Off the road: a spray of dust and bits of grass, sand or grit.
      if (c.offTrack && sp > 90) {
        const th = this.track.theme;
        const kick = Math.min(1, sp / 400);
        for (const [x, y] of [
          [wx1, wy1],
          [wx2, wy2],
        ]) {
          this.particles.spawn({
            kind: 'dust',
            x: x + rand(-4, 4),
            y: y + rand(-4, 4),
            vx: c.vx * 0.3 + rx * rand(-90, 90) * kick,
            vy: c.vy * 0.3 + ry * rand(-90, 90) * kick,
            life: rand(0.6, 1.0),
            size: rand(7, 11),
            grow: 40,
            drag: 2,
            rgb: th.dust.map((v) => Math.min(255, v + 45)), // a shade lighter than the ground, so it shows
            alpha: 0.55,
          });
          for (let k = 0; k < 2; k++) {
            const grass = th.runoffKind === 'grass' && Math.random() < 0.6;
            this.particles.spawn({
              kind: 'bit',
              x,
              y,
              vx: c.vx * 0.45 + rx * rand(-160, 160) * kick - fx * rand(20, 90),
              vy: c.vy * 0.45 + ry * rand(-160, 160) * kick - fy * rand(20, 90),
              life: rand(0.25, 0.5),
              size: rand(2, 3.5),
              drag: 3,
              color: grass ? (Math.random() < 0.5 ? th.runoff : th.runoff2) : `rgb(${th.dust.map((v) => Math.round(v * rand(0.6, 0.95))).join(',')})`,
            });
          }
        }
      }
      // A damaged car smokes: a grey wisp, thicker and darker as it gets worse.
      if (c.damage > 0.25 && Math.random() < (c.damage - 0.25) * 1.6) {
        const dark = c.damage > 0.55;
        this.particles.spawn({
          kind: 'smoke',
          x: c.x - fx * 18 + rand(-3, 3),
          y: c.y - fy * 18 + rand(-3, 3),
          vx: c.vx * 0.15 + rand(-15, 15),
          vy: c.vy * 0.15 + rand(-15, 15),
          life: rand(0.6, 1.1),
          size: rand(4, 6),
          grow: 24,
          drag: 1.6,
          rgb: dark ? [58, 58, 64] : [160, 160, 166],
          alpha: dark ? 0.45 : 0.32,
        });
      }
      // Air streaming past you in a tow or a drift.
      if (c === this.player && sp > 260 && (c.slipstream > 0.25 || c.drifting)) {
        const amount = c.drifting ? 0.8 : c.slipstream;
        const vl = Math.hypot(c.vx, c.vy) || 1;
        const dx = -c.vx / vl;
        const dy = -c.vy / vl;
        for (let k = 0; k < 2; k++) {
          if (Math.random() > amount) continue;
          const side = Math.random() < 0.5 ? -1 : 1;
          const lat = side * rand(18, 40);
          const ahead = rand(-10, 60);
          this.particles.spawn({
            kind: 'wind',
            x: c.x + fx * ahead + rx * lat,
            y: c.y + fy * ahead + ry * lat,
            vx: c.vx * 0.35,
            vy: c.vy * 0.35,
            dx,
            dy,
            len: 26 + sp * 0.05,
            life: rand(0.2, 0.32),
            size: 1.6,
            drag: 0,
            alpha: c.drifting ? 0.45 : 0.6,
          });
        }
      }
      if (c.drifting && c.driftTier > 0) {
        const col = TIER_COLORS[c.driftTier];
        for (const [x, y] of [
          [wx1, wy1],
          [wx2, wy2],
        ]) {
          this.particles.spawn({
            kind: 'spark',
            x,
            y,
            vx: -c.vx * 0.15 + rand(-140, 140),
            vy: -c.vy * 0.15 + rand(-140, 140),
            life: rand(0.18, 0.32),
            size: 2.2,
            drag: 3,
            color: col,
          });
        }
      }
      if (c.boost > 0) {
        this.particles.spawn({
          kind: 'flame',
          x: c.x - fx * 25,
          y: c.y - fy * 25,
          vx: -fx * 160 + c.vx * 0.5 + rand(-20, 20),
          vy: -fy * 160 + c.vy * 0.5 + rand(-20, 20),
          life: rand(0.15, 0.3),
          size: rand(4, 7),
          drag: 4,
          color: TIER_COLORS[c.boostLevel] || TIER_COLORS[2],
        });
      }
      if (c === f && c.onKerb && sp > 200) this.shake += 0.25;
    }
  }

  recordGhost(h) {
    const p = this.player;
    if (!p || p.lap < 0 || p.finished || this.phase !== 'race') return;
    this.ghostT += h;
    while (this.ghostT >= GHOST_DT) {
      this.ghostT -= GHOST_DT;
      this.ghostFrames.push(Math.round(p.x), Math.round(p.y), Math.round(p.angle * 100) / 100);
    }
  }

  ghostPose() {
    const g = this.ghost;
    const p = this.player;
    if (!g || !p || p.lap < 0) return null;
    const t = this.time - p.lapStart;
    const F = g.frames;
    const n = F.length / 3;
    const f = t / g.dt - 1;
    if (f < 0 || f >= n - 1) return null;
    const i = Math.floor(f);
    const u = f - i;
    const k = i * 3;
    return {
      x: F[k] + (F[k + 3] - F[k]) * u,
      y: F[k + 1] + (F[k + 4] - F[k + 1]) * u,
      angle: F[k + 2] + wrapAngle(F[k + 5] - F[k + 2]) * u,
    };
  }

  handleEvents() {
    const f = this.focus;
    const falloff = (x, y) => (f ? clamp(1 - Math.hypot(x - f.x, y - f.y) / 900, 0, 1) : 0);
    for (const e of this.events) {
      if (e.t === 'wall' || e.t === 'bump') {
        const n = Math.min(18, 6 + Math.floor(e.power / 45));
        for (let k = 0; k < n; k++) {
          const a = Math.random() * Math.PI * 2;
          const s = rand(80, 260) * (0.6 + e.power / 600);
          this.particles.spawn({
            kind: 'spark',
            x: e.x,
            y: e.y,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s,
            life: rand(0.2, 0.45),
            size: 2,
            drag: 3.5,
            color: Math.random() < 0.5 ? '#ffd27a' : '#ff9a3d',
          });
        }
        const v = clamp(e.power / 650, 0, 1) * falloff(e.x, e.y);
        if (v > 0.02) this.out.push({ t: 'impact', v });
        const mine = e.t === 'wall' ? e.car === f : e.a === f || e.b === f;
        if (mine) this.shake += e.power / (e.t === 'wall' ? 55 : 75);
      } else if (e.t === 'boost' && e.car === this.player) {
        this.out.push({ t: 'boost', tier: e.tier });
      } else if (e.t === 'driftTier' && e.car === this.player) {
        this.out.push({ t: 'tier', tier: e.tier });
      } else if (e.t === 'damage' && e.car === this.player && e.amount >= 0.05) {
        this.msg(e.amount >= 0.1 ? 'HEAVY DAMAGE' : 'DAMAGE', '#ff4f3a', 1.1, 0.85);
      } else if (e.t === 'driftEnd' && e.car === this.player && e.clean && e.tier > 0) {
        this.msg(['', 'NICE DRIFT', 'GREAT DRIFT', 'MEGA DRIFT'][e.tier], TIER_COLORS[e.tier], 0.8, 0.8);
      }
    }
    this.events.length = 0;
  }

  // Seconds added to a car's race time: no pit stop when one was required.
  penaltyOf(car) {
    return this.pits && car.stops === 0 ? PIT_RULE.penalty : 0;
  }

  // A car's race time, penalty included. For a car still running once
  // you've finished: your time plus its gap to you at the last timing point
  // it passed; otherwise a guess from its average speed so far.
  estimateFinish(c) {
    if (c.finished) return c.finishTime + (c.penalty || 0);
    const p = this.player;
    const yours = p && p.finished && c.splitKey != null ? this.playerSplits.get(c.splitKey) : null;
    if (yours != null) return p.finishTime + (c.splitTime - yours) + this.penaltyOf(c);
    const total = this.totalLaps * this.track.length;
    const avg = c.progress > 0 && this.time > 0 ? c.progress / this.time : 400;
    return this.time + Math.max(0, total - c.progress) / Math.max(200, avg) + this.penaltyOf(c);
  }

  buildResults() {
    const rows = [];
    let prev = 0;
    for (const c of this.order) {
      if (c.dnf) {
        rows.push({ name: c.name, code: c.code, team: c.teamId, driver: c.driverId, livery: c.livery, isPlayer: c.isPlayer, time: Infinity, penalty: 0, best: c.bestLap, finished: false, dnf: true, why: c.dnfWhy, stops: this.pits ? c.stops || 0 : null, grid: c.gridPos || null });
        continue;
      }
      let time = c.finished ? c.finishTime : null;
      if (time == null) {
        time = this.estimateFinish(c) - this.penaltyOf(c);
        time = Math.max(time, prev + 0.15);
      }
      prev = time;
      const penalty = c.finished ? c.penalty || 0 : this.penaltyOf(c);
      rows.push({ name: c.name, code: c.code, team: c.teamId, driver: c.driverId, livery: c.livery, isPlayer: c.isPlayer, time: time + penalty, penalty, best: c.bestLap, finished: c.finished, stops: this.pits ? c.stops || 0 : null, grid: c.gridPos || null });
    }
    // Penalties can change the order.
    rows.sort((a, b) => a.time - b.time);
    const p = this.player;
    const mine = rows.findIndex((r) => r.isPlayer);
    return {
      rows,
      fastest: this.fastest ? { time: this.fastest.time, code: this.fastest.car.code, isPlayer: this.fastest.car.isPlayer } : null,
      playerPos: p ? (mine >= 0 ? mine + 1 : p.finishPos || p.pos) : null,
      playerTime: p && p.finishTime != null ? p.finishTime + (p.penalty || 0) : null,
      playerBest: p ? p.bestLap : null,
      playerPenalty: p ? p.penalty || 0 : 0,
      playerDnf: !!(p && p.dnf),
      playerDnfWhy: p && p.dnf ? p.dnfWhy : null,
      playerStops: p && p.stopTimes ? p.stopTimes.slice() : [],
      playerStopWaits: p && p.stopWaits ? p.stopWaits.slice() : [],
      fieldStop: this.fieldStop(),
      laps: this.totalLaps,
    };
  }

  // The computer cars' average time standing in the box this race.
  fieldStop() {
    const all = this.cars.filter((c) => c !== this.player).flatMap((c) => c.stopTimes || []);
    return all.length ? all.reduce((a, b) => a + b, 0) / all.length : null;
  }

  // Pit crews: waiting in the box as their car comes in, one at each wheel
  // (stepping back once it's done), one at each jack, and the release light
  // by the nose.
  drawCrews(ctx, view) {
    const t = this.track;
    const p = t.pit;
    for (const c of this.cars) {
      const s = c.pit;
      if (!s || s.stage === 'out') continue;
      const boxK = p.boxes[c.box];
      if (s.stage === 'in' && s.k < boxK - 70) continue;
      let x;
      let y;
      let a;
      if (s.stage === 'box') {
        x = c.x;
        y = c.y;
        a = c.angle;
      } else {
        const q = t.pitPoint(boxK, p.boxO);
        x = q.x;
        y = q.y;
        a = t.pitAngle(boxK);
      }
      if (x < view.minX - 80 || x > view.maxX + 80 || y < view.minY - 80 || y > view.maxY + 80) continue;
      const done = s.done || [false, false, false, false];
      const team = this.pitTeams[c.box];
      const jacked = s.stage === 'box';
      const people = [
        [13, -20 - (done[0] ? 9 : 0)],
        [13, 20 + (done[1] ? 9 : 0)],
        [-15, -20 - (done[2] ? 9 : 0)],
        [-15, 20 + (done[3] ? 9 : 0)],
        [jacked ? 31 : 40, 0],
        [jacked ? -31 : -40, 0],
      ];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(a);
      for (const [px, py] of people) {
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.arc(px + 1.5, py + 2.5, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = team.color;
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#16181c';
        ctx.beginPath();
        ctx.arc(px, py, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
      // Release light, on the lane side of the nose.
      if (s.stage === 'box') {
        const g = c === this.player && this.pits ? this.pits.game : null;
        const green = g ? g.green && !g.waiting : s.t >= (s.service || 0);
        const ly = p.side > 0 ? -24 : 24; // toward the lane
        ctx.fillStyle = '#16181c';
        ctx.beginPath();
        ctx.arc(30, ly, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = green ? '#31d67b' : '#ff2a1f';
        ctx.beginPath();
        ctx.arc(30, ly, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = green ? 'rgba(49,214,123,0.3)' : 'rgba(255,42,31,0.3)';
        ctx.beginPath();
        ctx.arc(30, ly, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  draw(ctx, cam, w, h, dpr) {
    const view = cam.viewRect(w, h);
    cam.apply(ctx, dpr);
    const t = this.track;
    // Phones (`tiled`): the circuit's still picture comes from tiles drawn
    // once (tiles.js); otherwise, or while a tile is still missing, it's
    // drawn here.
    const still = this.tiled && drawTiles(ctx, t, cam, w, h, dpr, this.hints !== false);
    if (!still) {
      t.drawGround(ctx, view);
      t.drawSurface(ctx, view, this.hints !== false);
    }
    if (this.showLine) t.drawRacingLine(ctx, view);
    this.skids.draw(ctx, view);
    if (this.pits) this.drawPitArrows(ctx);
    if (!still) t.drawDecor(ctx, view);
    const gp = this.ghostPose();
    this.ghostAt = gp; // (for the HUD's tag on the pole ghost)
    if (gp) {
      const g = this.ghostCar;
      g.x = gp.x;
      g.y = gp.y;
      g.angle = gp.angle;
      g.draw(ctx, this.quali ? 0.55 : 0.4);
    }
    const m = 60;
    if (this.pits || this.lane) this.drawCrews(ctx, view);
    for (const c of this.cars) {
      if (c === this.player) continue;
      if (c.x < view.minX - m || c.x > view.maxX + m || c.y < view.minY - m || c.y > view.maxY + m) continue;
      c.draw(ctx, c.dnf ? 0.45 : 1); // a retired car: faded, the others drive through it
    }
    // The road beside yours (other cars on it included) fades down.
    if (this.besideFade) {
      t.neighbours.forEach((r, k) => {
        const a = this.besideFade[k];
        if (a > 0.01) t.dimRange(ctx, r.b0, r.b1, a);
      });
    }
    if (this.player) this.player.draw(ctx, this.player.dnf ? 0.45 : 1);
    // Bridges: your own road stays clear. Crossing over: the road below is
    // dimmed. Going under: the bridge turns see-through and your car stays on top.
    const me = this.player || this.focus;
    for (const c of t.crossings) {
      const span = t.bridgeSpan;
      const above = me && t.lapDistance(me.trackIdx, c.upper) < span * 1.6;
      const below = me && t.lapDistance(me.trackIdx, c.lower) < span * 1.6;
      if (!above && !below && !t.nearView(view, c.upper, span * 2.4 * t.ds + 120)) continue; // nowhere near the screen
      if (above) t.dimStretch(ctx, c.lower, Math.round(span * 1.8));
      const s2 = Math.round(span * 2.4);
      if (below) t.dimRange(ctx, (c.upper - s2 + t.n) % t.n, (c.upper + s2) % t.n, 1);
      t.drawBridge(ctx, c, below ? 0.25 : 1);
      for (const car of this.cars) {
        if (t.lapDistance(car.trackIdx, c.upper) <= span + 6) car.draw(ctx, below ? 0.4 : 1);
      }
      if (above || below) me.draw(ctx);
    }
    this.particles.draw(ctx, view);
    if (this.mode === 'race' && t.nearView(view, 3, 300)) t.drawGantry(ctx, this.phase === 'lights' ? this.lit : 0);
  }
}
