// The career's paper (build 43): after every race a page of "The Pit Wall"
// (headline, your race, the paddock: winners, retirements, upgrades, who's
// asking about you) beside your team's debrief (targets, reputation, the car,
// the championship); and over the winter, how the seats moved. Everything
// here is written from what the game knows; nothing is made up beyond the
// choice of words.

import { TEAMS, carScore, teamById } from './data/teams.js';
import { CALENDAR, TRACKS } from './data/tracks.js';
import { ROUNDS, constructorStandings, playerStanding } from './season.js';
import { ageOf, interest, mateOf, rating, yearOf } from './career.js';

const ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const ordinal = (n) => ORD[n] || `${n}th`;
const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`;
const last = (name) => name.split(' ').slice(-1)[0];
const pick = (xs) => xs[Math.floor(Math.random() * xs.length)];
const place = (def) => def.name;

// What the paddock says this week: who wants you, who's under pressure, whose
// contract is running out.
// (Only after a good weekend does anyone ask about you.)
function rumours(c, s, t) {
  const out = [];
  const { want, watching } = interest(c);
  const good = t.change > 0 && c.rep >= 25;
  if (good && want.length) out.push(`${teamById(want[0]).name} were seen asking about you.`);
  else if (good && watching.length) out.push(`${teamById(watching[0]).name} are said to be keeping an eye on your results.`);
  if (s.round < 5) return out;
  const shaky = [];
  for (const t of TEAMS) {
    const pair = c.seats[t.id].filter((id) => id && id !== 'you').map((id) => c.drivers[id]);
    if (pair.length < 2) continue;
    const [a, b] = pair.sort((x, y) => x.skill - y.skill);
    if (a.until === c.year && b.skill - a.skill > 0.06) shaky.push(`${t.name} are said to be unhappy with ${a.name}.`);
  }
  if (shaky.length) out.push(pick(shaky));
  if (s.round >= 8) {
    const ending = Object.values(c.drivers).filter((d) => d.team && d.until === c.year && d.skill >= 0.88);
    if (ending.length) {
      const d = pick(ending);
      out.push(`${d.name}'s contract with ${teamById(d.team).name} runs out at the end of the year.`);
    }
  }
  return out.slice(0, 2);
}

// The page after a race. res: the results; t: career.js afterRace; grid:
// where you started; before: your championship position before the race.
export function raceReport({ c, res, def, t, grid, before, stops, fieldStop }) {
  const s = c.season;
  const round = s.round; // done, so this race's number
  const team = teamById(c.team);
  const mate = t.mate;
  const me = res.rows.findIndex((r) => r.isPlayer);
  const mateIdx = mate ? res.rows.findIndex((r) => r.driver === mate.id) : -1;
  const mateRow = mateIdx >= 0 ? res.rows[mateIdx] : null;
  const pos = me + 1;
  const dnf = res.playerDnf;
  const who = c.year === 1 && c.history.length === 0 ? `the ${team.name} newcomer` : `the ${team.name} driver`;
  const aheadN = c.targets.filter((x) => x.beatMate).length;
  const racesN = c.targets.length;
  const careerWins = c.history.reduce((a, y) => a + y.wins, 0) + (s.wins.you || 0);
  const gained = grid && !dnf ? grid - pos : 0;
  const P = place(def);

  // Headline and standfirst.
  let headline;
  if (dnf) headline = res.playerDnfWhy === 'engine' ? `Engine failure ends the day in ${P}` : `Out of the race in ${P}`;
  else if (pos === 1) headline = careerWins === 1 ? `First Grand Prix win, in ${P}` : pick([`Victory in ${P}`, `${P} belongs to ${team.name}`]);
  else if (pos <= 3) headline = `On the podium in ${P}`;
  else if (gained >= 5) headline = `From P${grid} to P${pos} in ${P}`;
  else if (t.beatMate && t.metPos && aheadN >= 3 && aheadN / racesN >= 0.6) headline = `${last(mate.name)} beaten again`;
  else if (t.metPos && t.beatMate) headline = `Job done in ${P}`;
  else if (t.metPos) headline = `P${pos} in ${P}: target met`;
  else if (t.beatMate) headline = `Ahead of ${last(mate.name)}, but ${team.name} wanted more`;
  else headline = `A day to forget in ${P}`;

  let standfirst;
  if (dnf) standfirst = `${res.playerDnfWhy === 'engine' ? 'The engine let go' : 'The car gave up'} and ${who} is out of the ${def.gp}${mateRow && !mateRow.dnf ? `; ${mate.name} finished P${mateIdx + 1}` : ''}.`;
  else if (mate && t.beatMate) standfirst = `P${pos} in the ${def.gp}${grid ? ` from ${nth(grid)} on the grid` : ''}: ${aheadN > 1 ? `the ${ordinal(aheadN)} time in ${racesN} races` : 'the first time this year'} ${who} has finished ahead of ${mate.name}.`;
  else if (mate) standfirst = `P${pos} in the ${def.gp}${grid ? ` from ${nth(grid)} on the grid` : ''}; ${mate.name} ${mateRow && mateRow.dnf ? 'retired' : `was P${mateIdx + 1}`}.`;
  else standfirst = `P${pos} in the ${def.gp}.`;

  // The race.
  const race = [];
  if (!dnf && grid) race.push(gained > 0 ? `Up from ${nth(grid)} on the grid to ${nth(pos)} at the flag, ${gained} place${gained > 1 ? 's' : ''} gained.` : gained < 0 ? `Started ${nth(grid)}, finished ${nth(pos)}: ${-gained} place${gained < -1 ? 's' : ''} lost.` : `Started and finished ${nth(pos)}.`);
  if (dnf) race.push(`Retired after ${res.laps > 1 ? 'a strong start' : 'the start'}; no points this time.`);
  if (stops.length) {
    const st = stops[0];
    if (fieldStop != null && st < fieldStop - 0.3) race.push(`The stop took ${st.toFixed(1)} s, quicker than the field's ${fieldStop.toFixed(1)} s average.`);
    else if (fieldStop != null && st > fieldStop + 0.8) race.push(`A slow stop, ${st.toFixed(1)} s, cost time.`);
    else race.push(`The stop took ${st.toFixed(1)} s.`);
  }
  if (res.playerPenalty) race.push(`No pit stop meant a ${res.playerPenalty} s penalty.`);
  if (res.fastest && res.fastest.isPlayer) race.push('Fastest lap of the race, too.');
  if (mateRow && !t.beatMate && !dnf && !mateRow.dnf) race.push(`${last(mate.name)} was ${mateIdx < me ? 'ahead' : 'behind'} at the flag.`);

  // The paddock.
  const paddock = [];
  const winRow = res.rows[0];
  if (!winRow.isPlayer) {
    const wins = s.wins[winRow.driver] || 0;
    paddock.push(`${winRow.name} won the ${def.gp}${wins > 1 ? `, a ${ordinal(wins)} win of the year` : ''}.`);
  }
  const outs = res.rows.filter((r) => r.dnf && !r.isPlayer).slice(0, 2);
  for (const r of outs) paddock.push(`${r.name} retired${r.why === 'engine' ? ' with an engine failure' : ''}.`);
  const news = s.dev ? s.dev.news.filter((n) => n.round === round + 1 && !n.text.includes(team.name)) : [];
  if (news.length) paddock.push(`${news[0].text}.`);
  paddock.push(...rumours(c, s, t));

  // The team's debrief.
  const car = s.dev ? s.dev.teams[c.team] : null;
  const hist = car ? car.history : [];
  const trend = hist.length >= 2 ? hist[hist.length - 1] - hist[hist.length - 2] : 0;
  const own = s.dev ? s.dev.news.filter((n) => n.round === round + 1 && n.text.includes(team.name)).map((n) => n.text) : [];
  const ranks = TEAMS.map((tm) => ({ id: tm.id, v: carScore(s.dev ? s.dev.teams[tm.id] : tm) })).sort((a, b) => b.v - a.v);
  const rank = ranks.findIndex((r) => r.id === c.team) + 1;
  const after = playerStanding(s);
  const teams = constructorStandings(s);
  const mine = teams.findIndex((r) => r.isPlayer);
  const ahead = mine > 0 ? teams[mine - 1] : null;
  const nextDef = round < ROUNDS ? TRACKS.find((x) => x.id === CALENDAR[round]) : null;
  const lead = dnf || (mateRow && mateIdx < me) ? mate : null;
  return {
    kind: 'race',
    dateline: `Round ${round} of ${ROUNDS} · ${yearOf(c)}`,
    headline,
    standfirst,
    race: race.join(' '),
    paddock: paddock.join(' '),
    figure: {
      lead: lead ? { color: team.livery.color, stripe: team.livery.color2, helmet: lead.helmet } : { color: team.livery.color, stripe: team.livery.color2, helmet: '#ffd23f' },
      chase: lead ? { color: team.livery.color, stripe: team.livery.color2, helmet: '#ffd23f' } : mate ? { color: team.livery.color, stripe: team.livery.color2, helmet: mate.helmet } : { color: '#8a8e95', stripe: '#efe6d2', helmet: '#efe6d2' },
      theme: def.theme,
      caption: dnf ? `${last(mate ? mate.name : team.name)} carries on in ${P}` : mate ? `${lead ? `${last(mate.name)} leads you` : `You lead ${last(mate.name)}`} in ${P}` : `In ${P}`,
    },
    debrief: {
      team: { name: team.name, color: team.livery.color },
      targets: { pos, dnf, target: t.target, metPos: t.metPos, beatMate: t.beatMate, mate: mate ? mate.code : '', mateGap: mateRow && !mateRow.dnf && !dnf ? Math.abs(mateRow.time - res.rows[me].time) : null },
      rep: { value: c.rep, change: t.change },
      car: car ? { rank, of: TEAMS.length, trend, engine: car.car.engine, aero: car.car.aero, reliability: car.car.reliability, note: own.length ? `${own.join('. ')}.` : 'No new parts this weekend.' } : null,
      champ: { before, after: after.pos, points: after.points, team: mine + 1, teamPoints: teams[mine].points, ahead: ahead && ahead.points > teams[mine].points ? { name: ahead.team.name, gap: ahead.points - teams[mine].points } : null },
      next: nextDef ? nextDef.name : null,
    },
  };
}

// The winter paper, once you've signed: the moves down the grid, the ratings
// that changed most, your new seat.
export function winterReport(c) {
  const w = c.winter;
  const team = teamById(c.team);
  const name = (id) => (id === 'you' ? 'You' : c.drivers[id].name);
  const code = (id) => (id === 'you' ? 'YOU' : c.drivers[id].code);
  const you = w.moves.find((m) => m.kind === 'you');
  const out = you && you.replaced ? c.drivers[you.replaced] : null;
  let headline;
  if (w.first) headline = `Newcomer signs for ${team.name}`;
  else if (you) headline = out ? `You sign for ${team.name}. ${last(out.name)} is out.` : `You sign for ${team.name}`;
  else headline = `${team.name} keep you for ${yearOf(c)}`;
  const moves = w.moves.map((m) => ({
    who: code(m.id),
    you: m.id === 'you',
    kind: m.kind,
    from: m.from ? { name: teamById(m.from).name, color: teamById(m.from).livery.color } : null,
    to: m.to ? { name: teamById(m.to).name, color: teamById(m.to).livery.color } : null,
    note:
      m.kind === 'you'
        ? out
          ? `takes ${out.name}'s seat`
          : 'a race seat'
        : m.kind === 'retire'
          ? `retires at ${m.age}`
          : m.kind === 'rookie'
            ? `${name(m.id)}, ${ageOf(c, c.drivers[m.id])}, rated ${rating(c.drivers[m.id])}`
            : m.kind === 'out'
              ? 'without a seat'
              : m.kind === 'back'
                ? 'back on the grid'
                : `rated ${rating(c.drivers[m.id])}`,
  }));
  const ch = (w.ratings || [])
    .filter((r) => !c.drivers[r.id].retired)
    .map((r) => ({ ...r, d: r.after - r.before }))
    .sort((a, b) => b.d - a.d);
  const mate = mateOf(c);
  const shown = [...ch.slice(0, 3), ...ch.slice(-3).reverse()];
  if (mate && !shown.some((r) => r.id === mate.id)) {
    const m = ch.find((r) => r.id === mate.id);
    if (m) shown.push(m);
  }
  const ratings = shown.map((r) => ({ code: c.drivers[r.id].code, age: ageOf(c, c.drivers[r.id]), before: Math.round(r.before * 100), after: Math.round(r.after * 100), mate: mate && r.id === mate.id }));
  const notes = [];
  const winter = c.season.dev ? c.season.dev.news.filter((n) => n.round === 1).map((n) => n.text.replace(/^Pre-season: /, '')) : [];
  if (winter.length) notes.push({ title: 'Over the winter', text: `${winter.slice(0, 2).join('. ')}.` });
  const champs = c.history.length ? standingsNote(c) : null;
  if (champs) notes.push(champs);
  return {
    kind: 'winter',
    dateline: w.first ? `Before the ${yearOf(c)} season` : `Winter edition · before ${yearOf(c)}`,
    headline,
    standfirst: moves.length > 1 ? 'One signature, and the seats move down the grid:' : 'The grid for the new year:',
    moves,
    notes,
    ratings,
    contract: { team: team.name, color: team.livery.color, mate: mate ? `${mate.name} · ${rating(mate)}` : '', expect: w.contract.expect, rank: w.contract.rank, of: TEAMS.length, stay: w.contract.stay, year: yearOf(c) },
  };
}

function standingsNote(c) {
  const y = c.history[c.history.length - 1];
  return { title: `Last year, ${yearOf(c) - 1}`, text: `You finished P${y.pos} with ${y.points} points for ${teamById(y.team).name}, ${y.met} of ${y.races} team targets met.` };
}

