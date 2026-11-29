// Menu screens, built as HTML over the canvas: paper sheets beside the live
// race (framed like a figure, #live-frame), whole pages for the circuit plate
// and the career's paper, cards for pause and results.

import { TRACKS } from './data/tracks.js';
import { TEAMS, carScore, teamById } from './data/teams.js';
import { CAREER, currentCareer, raceTarget, rating, yearOf } from './career.js';
import { CORNER_NAMES, cornerName } from './data/corners.js';
import { drawF1 } from './car.js';
import { duelSVG, plateData, plateSVG, thumbSVG } from './plate.js';
import { save } from './storage.js';
import { POINTS, ROUNDS, constructorStandings, currentSeason, hasOutdatedSeason, isComplete, lastRound, nextTrack, playerStanding, standings, teamStanding } from './season.js';
import { followRows, formatGap, formatTime } from './util.js';
import { challengeFrom, challengeLink, challengeProblem, cleanName, codeFrom, encodeChallenge } from './challenge.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const HEADLINES = ['', 'Victory!', 'Podium!', 'Podium!', 'Solid race', 'Solid race'];

export function createUI(root, h) {
  let current = null;
  let setupMode = 'race';
  let selected = TRACKS.some((t) => t.id === save.settings.lastTrack) ? save.settings.lastTrack : TRACKS[0].id;
  let getTrack = h.getTrack;
  let resetArmed = 0;

  root.innerHTML = `
  <div class="live-frame" id="live-frame" aria-hidden="true" hidden><span class="live-tag">Replay</span><p class="live-cap"><span id="live-cap"></span><span id="live-next"></span></p></div>

  <section class="screen rail" data-screen="title" hidden>
    <div class="sheet">
      <header class="titleblock">
        <h1 class="logo">Lights Out</h1>
        <div class="tb-foot">
          <p class="tag">The arcade grand prix</p>
          <div class="gantry" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <span class="tb-build">Build ${esc(h.build || '')}</span>
        </div>
      </header>
      <nav class="contents" aria-label="Menu">
        <button class="row primary" id="btn-race" data-act="mode" data-mode="race" data-primary><i>01</i><span>Race</span><b aria-hidden="true"></b><small>vs 21 rivals</small></button>
        <button class="row" id="btn-season" data-act="season"><i>02</i><span>Season</span><b aria-hidden="true"></b><small id="season-label"></small></button>
        <button class="row" id="btn-career" data-act="career"><i>03</i><span>Career</span><b aria-hidden="true"></b><small id="career-label"></small></button>
        <button class="row" id="btn-trial" data-act="mode" data-mode="trial"><i>04</i><span>Time trial</span><b aria-hidden="true"></b><small>race your own ghost</small></button>
        <button class="row" id="btn-team" data-act="team"><i>05</i><span>Team</span><b aria-hidden="true"></b><small id="team-label"></small></button>
        <button class="row" id="btn-settings" data-act="settings"><i>06</i><span>Settings</span><b aria-hidden="true"></b><small id="settings-label"></small></button>
      </nav>
      <dl class="stats" id="stats"></dl>
      <section class="howto">
        <h2>How to drive</h2>
        <div class="keys" id="keys"></div>
        <p><b>Drift:</b> while turning at speed, press and hold brake (on a phone: rock your thumb from GAS down to BRAKE). The car slides round the corner on a much tighter line without slowing much; steer into it to turn even tighter, and let go of brake to grip again. The longer you hold it, the more <b>DRIFTING!</b> fills up: <span class="t1">blue</span>, <span class="t2">orange</span>, <span class="t3">purple</span>.</p>
        <p><b>Corners:</b> a call tells you what's coming (LEFT, HARD RIGHT, HAIRPIN, CHICANE) and flashes BRAKE! where you need to; 3-2-1 boards count down to every big stop, brake at the red <b>1</b>. Long bends are flat out, quicker ones need a lift off the gas. The yellow-and-black kerbs in a chicane are solid: go round them, not over them.</p>
        <p><b>Launch:</b> wait for the five red lights to go out, then hit the gas. Hold it too early and you'll spin the wheels.</p>
        <p><b>Tyres &amp; damage:</b> your tyres wear a little every lap, faster when you drift and much faster off the road; hits with walls and cars damage the car. Both cost top speed, so look after them: TYRES and CAR next to your speed show how you're doing.</p>
        <p><b>Qualifying:</b> every race weekend starts with it. You leave your garage for an out-lap, then one flying lap; the board shows everyone's times and where your lap would put you. That lap sets your place on the grid.</p>
        <p><b>Slipstream:</b> on a straight at speed, tuck in right behind a car. After a moment <b>SLIPSTREAM!</b> shows up under your car and you get extra pull and top speed, so you can pull out and pass.</p>
      </section>
    </div>
  </section>

  <section class="screen page" data-screen="setup" hidden>
    <div class="page-grid">
      <div class="plate-col">
        <header class="plate-head">
          <button class="sq" data-act="back" aria-label="Back to menu">‹</button>
          <div class="ph-title">
            <span class="label" id="setup-title">Race</span>
            <label class="ph-name"><b id="tc-name"></b><span class="caret" aria-hidden="true">▼</span><select id="track-select" aria-label="Circuit"></select></label>
            <span class="ph-sub" id="tc-gp"></span>
          </div>
          <button class="sq" data-act="track-prev" aria-label="Previous circuit">‹</button>
          <button class="sq" data-act="track-next" aria-label="Next circuit">›</button>
        </header>
        <div class="datastrip" id="tc-data"></div>
        <div class="plate" id="tc-plate"></div>
      </div>
      <div class="form-col">
        <div class="form-head"><b>Entry form</b><span class="label" id="setup-team"></span></div>
        <div class="opts" id="race-opts">
          <div class="opt">
            <span class="label">Laps</span>
            <div class="seg" data-setting="laps">
              <button data-val="5">5</button><button data-val="8">8</button><button data-val="12">12</button>
            </div>
          </div>
          <div class="opt">
            <span class="label">Rivals</span>
            <div class="seg" data-setting="difficulty">
              <button data-val="easy">Easy</button><button data-val="normal">Normal</button><button data-val="hard">Hard</button>
            </div>
          </div>
          <div class="opt">
            <span class="label">Arcade</span>
            <div class="seg" data-setting="arcade"><button data-val="true">On</button><button data-val="false">Off</button></div>
            <p class="hint">Off: no drifting, longer braking, a smaller start boost. Its own lap records.</p>
          </div>
          <div class="opt">
            <span class="label">Qualifying</span>
            <div class="seg" data-setting="quali"><button data-val="true">On</button><button data-val="false">Off</button></div>
            <p class="hint">On: an out-lap and one flying lap set your place on the grid. Off: you start in the middle.</p>
          </div>
        </div>
        <div class="opts" id="trial-opts" hidden>
          <div class="opt">
            <span class="label">Arcade</span>
            <div class="seg" data-setting="arcade"><button data-val="true">On</button><button data-val="false">Off</button></div>
            <p class="hint">Off: no drifting, longer braking, a smaller start boost. Its own lap records.</p>
          </div>
          <div class="opt" id="vs-opt" hidden>
            <span class="label">Race against</span>
            <div class="seg" id="vs-seg"><button data-vs="own">Your best</button><button data-vs="them"></button></div>
            <p class="hint" id="vs-hint"></p>
          </div>
        </div>
        <button class="btn primary go" id="btn-start" data-act="start" data-primary><span>Start</span><small class="kbd">Enter</small></button>
        <div class="opts challenge-box" id="challenge-box" hidden>
          <div class="opt">
            <span class="label">Challenge someone</span>
            <div class="field-row" id="name-row">
              <input class="field" id="name-input" type="text" maxlength="16" placeholder="Your name" autocomplete="nickname" enterkeyhint="done" aria-label="Your name">
              <button class="btn small" data-act="name-save"><span>Save</span></button>
            </div>
            <button class="btn" data-act="send" data-send><span>Send your lap</span><small></small></button>
            <p class="hint">They get a link, race your lap as a ghost and can send theirs back.</p>
            <div class="field-row" data-link-row hidden><input class="field" type="text" readonly aria-label="Challenge link"></div>
          </div>
          <div class="opt">
            <button class="btn" data-act="paste"><span>Paste a challenge</span><small>from a link</small></button>
            <div class="field-row" id="paste-row" hidden>
              <input class="field" id="paste-input" type="text" placeholder="Paste the link here" autocomplete="off" enterkeyhint="go" aria-label="Challenge link">
              <button class="btn small" data-act="paste-go"><span>Open</span></button>
            </div>
          </div>
          <p class="hint note" id="challenge-note" aria-live="polite"></p>
        </div>
      </div>
    </div>
  </section>

  <section class="screen rail" data-screen="settings" hidden>
    <div class="sheet">
      <header class="sheet-head">
        <button class="back" data-act="back" aria-label="Back to menu">‹</button>
        <h2>Settings</h2>
      </header>
      <div class="opts">
        <div class="opt">
          <span class="label">Sound</span>
          <div class="seg" data-setting="sound"><button data-val="true">On</button><button data-val="false">Off</button></div>
        </div>
        <div class="opt">
          <span class="label">Music</span>
          <div class="seg" data-setting="music"><button data-val="true">On</button><button data-val="false">Off</button></div>
          <p class="hint">The theme behind the menus and once you've crossed the line (with Sound on).</p>
        </div>
        <div class="opt">
          <span class="label">Camera</span>
          <div class="seg" data-setting="camera"><button data-val="chase">Chase</button><button data-val="fixed">Fixed</button></div>
          <p class="hint">Chase turns the view with your car, so left is always left. Fixed keeps north at the top.</p>
        </div>
        <div class="opt">
          <span class="label">Corner hints</span>
          <div class="seg" data-setting="brakeHints"><button data-val="true">On</button><button data-val="false">Off</button></div>
          <p class="hint">A call for every corner you need to slow for (LEFT, HARD RIGHT, HAIRPIN, CHICANE, then BRAKE!), and 3-2-1 boards before every big stop: brake at the red 1.</p>
        </div>
        <div class="opt">
          <span class="label">Tyres &amp; damage</span>
          <div class="seg" data-setting="wear"><button data-val="true">On</button><button data-val="false">Off</button></div>
          <p class="hint">In races, tyres wear as you drive (faster when you drift, much faster off the road) and hits damage the car. Both cost top speed. Not in time trials.</p>
        </div>
        <div class="opt">
          <span class="label">Phone layout</span>
          <div class="seg" data-setting="steerSide"><button data-val="left">Steer left</button><button data-val="right">Steer right</button></div>
          <p class="hint">Steer left: ‹ and › under your left thumb, GAS above BRAKE under your right. Steer right: the other way round. Rock your thumb from one button to the other, or lift it to coast.</p>
        </div>
        <div class="opt">
          <span class="label">Battery saver</span>
          <div class="seg" data-setting="batterySaver"><button data-val="false">Off</button><button data-val="true">On</button></div>
          <p class="hint">On a phone or tablet: drawn a little less sharp, with less smoke and dust, so the phone stays cooler. (Races on a phone run at an even 60 frames a second either way.)</p>
        </div>
        <div class="opt">
          <span class="label">Auto-gas</span>
          <div class="seg" data-setting="autoGas"><button data-val="false">Off</button><button data-val="true">On</button></div>
          <p class="hint">The car accelerates by itself; you only steer and brake. Handy on a phone.</p>
        </div>
        <div class="opt">
          <span class="label">Your name</span>
          <div class="field-row"><input class="field" id="settings-name" type="text" maxlength="16" placeholder="Your name" autocomplete="nickname" enterkeyhint="done" aria-label="Your name"></div>
          <p class="hint">Shown on the time-trial challenges you send.</p>
        </div>
        <div class="opt">
          <span class="label">Saved data</span>
          <button class="btn danger" id="btn-reset" data-act="reset"><span>Erase records</span><small>lap times, ghosts, stats</small></button>
        </div>
      </div>
      <p class="fine">Everything is saved on this device only. · Build ${esc(h.build || '')}</p>
    </div>
  </section>

  <section class="screen rail" data-screen="team" hidden>
    <div class="sheet">
      <header class="sheet-head">
        <button class="back" data-act="back" aria-label="Back to menu">‹</button>
        <h2>Your team</h2>
      </header>
      <p class="hint">Pick a team and whose seat you take. You race as YOU in their colours, the other driver is your teammate, and the other 20 cars are your rivals.</p>
      <div class="teams" id="teams" role="listbox" aria-label="Team"></div>
      <div class="opt">
        <span class="label">Take the seat of</span>
        <div class="seg" id="seat-seg"><button data-seat="0"></button><button data-seat="1"></button></div>
        <p class="hint" id="seat-hint"></p>
      </div>
      <button class="btn primary" id="btn-team-done" data-act="team-done" data-primary><span id="team-done-label">Race for McLaren</span><small class="kbd">Enter</small></button>
    </div>
  </section>

  <section class="screen rail" data-screen="season" hidden>
    <div class="sheet">
      <header class="sheet-head">
        <button class="back" data-act="back" aria-label="Back to menu">‹</button>
        <h2>Season</h2>
      </header>
      <div class="season" id="season-body"></div>
    </div>
  </section>

  <section class="screen rail" data-screen="career" hidden>
    <div class="sheet">
      <header class="sheet-head">
        <button class="back" data-act="back" aria-label="Back to menu">‹</button>
        <h2>Career</h2>
      </header>
      <div class="season" id="career-body"></div>
    </div>
  </section>

  <section class="screen center" data-screen="pause" hidden>
    <div class="modal">
      <h2 class="modal-title">Paused</h2>
      <p class="hint" id="pause-event"></p>
      <div class="menu">
        <button class="btn primary" data-act="resume" data-primary><span>Resume</span><small class="kbd">Esc</small></button>
        <button class="btn" data-act="restart"><span>Restart</span><small></small></button>
        <button class="btn" id="btn-send-pause" data-act="send" data-send hidden><span>Send your lap</span><small></small></button>
        <button class="btn" data-act="quit"><span>Quit to menu</span><small></small></button>
      </div>
      <div class="field-row" data-link-row hidden><input class="field" type="text" readonly aria-label="Challenge link"></div>
      <p class="hint note" id="pause-note" aria-live="polite"></p>
    </div>
  </section>

  <section class="screen center" data-screen="challenge" hidden>
    <div class="modal challenge" id="challenge"></div>
  </section>

  <section class="screen center" data-screen="results" hidden>
    <div class="modal results tsheet" id="results"></div>
  </section>

  <section class="screen page" data-screen="circuit" hidden>
    <div class="page-grid circuit-page" id="circuit-body"></div>
  </section>

  <section class="screen page" data-screen="report" hidden>
    <div class="report" id="report"></div>
  </section>`;

  const $ = (sel) => root.querySelector(sel);
  const screens = {};
  root.querySelectorAll('[data-screen]').forEach((el) => (screens[el.dataset.screen] = el));

  // Screens that sit beside the live race (it shows in the frame); the
  // pages cover it (main.js then doesn't draw it).
  const RAIL = new Set(['title', 'settings', 'team', 'season', 'career']);
  const PAGES = new Set(['setup', 'report', 'circuit']);

  // Every scrolling part of a screen, back to its top when the screen opens.
  const SCROLLERS = '.sheet, .modal, .page-grid, .form-col, .ts-table, .ts-side, .report, .paper-news, .debrief, .circuit-side';

  function show(name) {
    current = name;
    for (const [k, el] of Object.entries(screens)) el.hidden = k !== name;
    $('#live-frame').hidden = !RAIL.has(name);
    if (screens[name]) screens[name].querySelectorAll(SCROLLERS).forEach((el) => (el.scrollTop = 0));
    if (name === 'title') refreshTitle();
    if (name === 'settings' || name === 'setup') refreshSegs();
    if (name === 'settings') $('#settings-name').value = save.settings.name || '';
    const first = screens[name] && screens[name].querySelector('[data-primary]');
    if (first && !matchMedia('(pointer: coarse)').matches) first.focus({ preventScroll: true });
  }

  function hideAll() {
    current = null;
    for (const el of Object.values(screens)) el.hidden = true;
    $('#live-frame').hidden = true;
  }

  // Under the frame: what the live race is ("Fig. 1 — Monza · LEC leads").
  function setLiveCaption(text, next = '') {
    const cap = $('#live-cap');
    if (cap.textContent !== text) cap.textContent = text;
    const nx = $('#live-next');
    if (nx.textContent !== next) nx.textContent = next;
  }

  function refreshTitle() {
    const s = save.stats;
    $('#stats').innerHTML = `
      <div><dt>Races</dt><dd>${s.races}</dd></div>
      <div><dt>Wins</dt><dd>${s.wins}</dd></div>
      <div><dt>Podiums</dt><dd>${s.podiums}</dd></div>`;
    const touch = h.isTouch();
    $('#keys').innerHTML = touch
      ? `<div><kbd>‹ ›</kbd><span>left thumb: slide to steer</span></div>
         <div><kbd>GAS</kbd><kbd>BRAKE</kbd><span>right thumb: slide up for gas, down for brake</span></div>`
      : `<div><kbd>↑</kbd><kbd>W</kbd><span>gas</span></div>
         <div><kbd>↓</kbd><kbd>S</kbd><kbd>Space</kbd><span>brake</span></div>
         <div><kbd>←</kbd><kbd>→</kbd><kbd>A</kbd><kbd>D</kbd><span>steer</span></div>
         <div><kbd>Esc</kbd><span>pause</span></div>`;
    const ss = currentSeason();
    $('#season-label').textContent = !ss ? `${ROUNDS} rounds` : isComplete(ss) ? 'season complete' : `round ${ss.round + 1} of ${ROUNDS}`;
    const cc = currentCareer();
    $('#career-label').textContent = !cc ? 'start at the back' : cc.offers.length ? (cc.season ? `year ${cc.year} done · offers waiting` : 'offers waiting') : `year ${cc.year} · ${teamById(cc.team).name}`;
    $('#settings-label').textContent = save.settings.sound === false ? 'sound off' : save.settings.music === false ? 'music off' : 'sound on';
    const team = save.settings.team ? teamById(save.settings.team) : null;
    const mate = team ? team.drivers[save.settings.seat === 0 ? 1 : 0] : null;
    $('#team-label').innerHTML = team
      ? `<i class="dot" style="background:${team.livery.color}"></i>${esc(team.name)} · ${esc(mate.code)}`
      : 'pick one';
    const anyPB = TRACKS.map((t) => save.peekLap(t.id, save.settings.arcade !== false)).filter((r) => r && r.bestLap);
    const fresh = TRACKS.map((t) => save.challenge(t.id)).filter((c) => c && !c.raced).sort((a, b) => b.received - a.received)[0];
    $('#btn-trial small').textContent = fresh
      ? `${fresh.name} challenged you`
      : anyPB.length
        ? `${anyPB.length} ghost${anyPB.length > 1 ? 's' : ''} saved`
        : 'race your own ghost';
  }

  function refreshSegs() {
    root.querySelectorAll('.seg[data-setting]').forEach((seg) => {
      const v = String(save.settings[seg.dataset.setting]);
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.val === v));
    });
  }

  function openSetup(mode) {
    setupMode = mode;
    $('#race-opts').hidden = mode !== 'race';
    $('#trial-opts').hidden = mode !== 'trial';
    $('#challenge-box').hidden = mode !== 'trial';
    $('#paste-row').hidden = true;
    note('#challenge-note', '');
    const team = save.settings.team ? teamById(save.settings.team) : null;
    $('#setup-team').textContent = mode === 'trial' ? 'standard car' : team ? team.name : '';
    // One dropdown in calendar order (on a phone it opens the system picker),
    // lying over the circuit's name.
    const sel = $('#track-select');
    sel.innerHTML = TRACKS.map((def, i) => {
      const place = def.name === def.country ? def.name : `${def.name} · ${def.country}`;
      return `<option value="${def.id}">${i + 1}. ${esc(place)}</option>`;
    }).join('');
    show('setup');
    selectTrack(selected);
  }

  // The braking and lifting corners beside the plate: number and the slowest
  // speed through it on the racing line.
  function cornerLegend(p) {
    const rows = p.corners.filter((c) => c.kind !== 'flat');
    if (!rows.length) return '';
    const slowest = Math.min(...rows.map((c) => c.kmh));
    const list = rows
      .slice(0, 12)
      .map((c) => `<tr><td>${c.n}</td><td>${c.kind}</td><td class="${c.kmh === slowest ? 'slow' : ''}">${c.kmh}</td></tr>`)
      .join('');
    return `<div class="legend"><span class="label">Corners · km/h</span><table>${list}</table></div>`;
  }

  // The circuit plate: name, data strip, the drawing with its corners.
  function showTrackCard(def) {
    const i = TRACKS.findIndex((t) => t.id === def.id);
    $('#setup-title').textContent = `${setupMode === 'race' ? 'Race' : 'Time trial'} · circuit ${i + 1} of ${TRACKS.length}`;
    $('#tc-name').textContent = def.name;
    $('#tc-gp').textContent = `${def.gp || ''}${def.country && def.country !== def.name ? ` · ${def.country}` : ''}`;
    const p = plateData(def.id);
    const lap = save.peekLap(def.id, save.settings.arcade !== false);
    const r = save.peek(def.id);
    const cell = (label, value, cls = '') => `<div><span class="label">${label}</span><b class="${cls}">${value}</b></div>`;
    $('#tc-data').innerHTML = [
      cell('Length', `${def.lengthKm.toFixed(2)} km`),
      cell('Corners', p ? p.turns : '–'),
      cell('Flat out', p ? `${p.flat}% of a lap` : '–'),
      cell('Best lap', lap && lap.bestLap ? formatTime(lap.bestLap) : '–:––.–––', lap && lap.bestLap ? 'pb' : ''), // (in the Arcade mode you're in)
      setupMode === 'trial' ? cell('Ghost', lap && lap.ghost ? 'saved' : 'none yet') : cell('Best finish', r && r.bestPos ? `P${r.bestPos}` : '–'),
    ].join('');
    $('#tc-plate').innerHTML = p ? `${plateSVG(def.id, { title: def.name })}${cornerLegend(p)}` : '';
  }

  // ---------- season ----------

  const seasonSetup = { laps: 5, difficulty: save.settings.difficulty, arcade: save.settings.arcade !== false };
  let abandonArmed = 0;

  let standingsTab = 'drivers';

  // Drivers' table (kind 'drivers') or Constructors' table (kind 'teams').
  function standingsTable(table, limit, kind = 'drivers') {
    // With a limit: a window that follows you, plus the leader and your
    // teammate; gaps in the order are marked.
    const me = table.findIndex((r) => r.isPlayer);
    const show = limit ? followRows(table.length, me, limit, [0, table.findIndex((r) => r.isMate)]) : table.map((r, i) => i);
    const rows = [];
    for (const i of show) {
      if (i < 0) {
        rows.push('<tr class="gap"><td></td><td>···</td><td></td><td></td></tr>');
        continue;
      }
      const r = table[i];
      const cls = r.isPlayer ? 'me' : r.isMate ? 'mate' : '';
      const label =
        kind === 'drivers'
          ? `${r.isPlayer ? 'YOU' : r.driver.code} <span class="nm">${esc(r.isPlayer ? `You (${r.team.name})` : r.driver.name)}</span>`
          : `${r.team.code} <span class="nm">${esc(r.team.name)}</span>`;
      rows.push(`<tr class="${cls}">
        <td class="num">${i + 1}</td>
        <td><span class="swatch" style="background:${r.team.livery.color}"></span>${label}</td>
        <td class="num">${r.wins}</td>
        <td class="num pts">${r.points}</td>
      </tr>`);
    }
    return `<div class="table-wrap"><table class="res-table standings">
      <thead><tr><th>Pos</th><th>${kind === 'drivers' ? 'Driver' : 'Team'}</th><th>Wins</th><th>Pts</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table></div>`;
  }

  const shortGp = (gp) => gp.replace('Grand Prix', 'GP');

  // Every round: the Grand Prix, how you did, who won; the next one marked.
  function calendarTable(s) {
    const rows = TRACKS.map((t, i) => {
      const r = s.results[i];
      if (r) {
        const pos = r.order.indexOf('you') + 1;
        const pts = POINTS[pos - 1] || 0;
        const win = s.lineup.find((d) => d.id === r.order[0]);
        return `<tr>
          <td class="num">${i + 1}</td>
          <td>${esc(shortGp(t.gp))} <span class="nm">${esc(t.name)}</span></td>
          <td class="num">P${pos}${pts ? ` <span class="gain">+${pts}</span>` : ''}</td>
          <td>${win.id === 'you' ? 'YOU' : esc(win.code)}</td>
        </tr>`;
      }
      const next = i === s.round;
      return `<tr class="${next ? 'me' : 'later'}">
        <td class="num">${i + 1}</td>
        <td>${esc(shortGp(t.gp))} <span class="nm">${esc(t.name)}</span></td>
        <td class="num">${next ? 'next' : ''}</td>
        <td></td>
      </tr>`;
    });
    return `<div class="table-wrap"><table class="res-table standings calendar">
      <thead><tr><th>Rd</th><th>Grand Prix</th><th>You</th><th>Winner</th></tr></thead>
      <tbody>${rows.join('')}</tbody></table></div>`;
  }

  // The cars this season (season.js DEV): fastest first, how far each has
  // come since round 1, and the news so far.
  function carsContent(s) {
    const dev = s.dev;
    const rows = TEAMS.map((t) => {
      const d = dev.teams[t.id];
      const now = carScore(d);
      return { t, d, now, change: now - d.history[0] };
    }).sort((a, b) => b.now - a.now);
    const lo = Math.min(...rows.map((r) => r.now));
    const hi = Math.max(...rows.map((r) => r.now));
    const body = rows
      .map((r, i) => {
        const v = hi > lo ? 0.15 + (0.85 * (r.now - lo)) / (hi - lo) : 1;
        const ch = Math.round(r.change * 100);
        const arrow = ch > 0 ? `<span class="up">▲ ${ch}</span>` : ch < 0 ? `<span class="down">▼ ${-ch}</span>` : '<span style="color:var(--muted)">–</span>';
        const rel = r.d.car.reliability < 0.75 ? ' <span class="down" title="unreliable">⚠</span>' : '';
        return `<tr class="${r.t.id === s.team ? 'me' : ''}"><td class="num">${i + 1}</td><td><span class="swatch" style="background:${r.t.livery.color}"></span>${esc(r.t.name)}${rel}</td><td class="carbar"><s style="--v:${v.toFixed(2)}"></s></td><td class="num">${arrow}</td></tr>`;
      })
      .join('');
    const news = dev.news
      .slice(-6)
      .reverse()
      .map((n) => `<li><b>${n.round === 1 ? 'Winter' : `Round ${n.round}`}</b> ${esc(n.text)}</li>`)
      .join('');
    return `<table class="res-table cars-table"><thead><tr><th>#</th><th>Car</th><th></th><th>Since R1</th></tr></thead><tbody>${body}</tbody></table>${news ? `<ul class="news">${news}</ul>` : ''}`;
  }

  function standingsContent(s) {
    if (standingsTab === 'cars' && s.dev) return carsContent(s);
    if (standingsTab === 'teams') return standingsTable(constructorStandings(s), 0, 'teams');
    if (standingsTab === 'races') return calendarTable(s);
    return standingsTable(standings(s));
  }

  // This round's news (season.js DEV), above the standings.
  function latestNews(s) {
    const now = s.dev.news.filter((n) => n.round === s.round + 1);
    return now.length ? `<p class="hint news-line">${now.map((n) => esc(n.text)).join(' · ')}</p>` : '';
  }

  function standingsBlock(s) {
    const after = s.results.length ? `After the ${esc(TRACKS[s.results.length - 1].gp)}, round ${s.results.length} of ${ROUNDS}` : 'Before round 1';
    return `
      <span class="eyebrow">${after}</span>
      <div class="seg standings-tab">
        <button data-tab="drivers" class="${standingsTab === 'drivers' ? 'on' : ''}">Drivers</button>
        <button data-tab="teams" class="${standingsTab === 'teams' ? 'on' : ''}">Teams</button>
        <button data-tab="races" class="${standingsTab === 'races' ? 'on' : ''}">Races</button>
        ${s.dev ? `<button data-tab="cars" class="${standingsTab === 'cars' ? 'on' : ''}">Cars</button>` : ''}
      </div>
      ${s.dev ? latestNews(s) : ''}
      <div class="standings-table">${standingsContent(s)}</div>`;
  }

  function openSeason() {
    const s = currentSeason();
    const body = $('#season-body');
    if (!s) {
      const team = teamById(save.settings.team);
      const mate = team.drivers[save.settings.seat === 0 ? 1 : 0];
      body.innerHTML = `
        ${hasOutdatedSeason() ? '<p class="hint"><b>Your earlier season was from an older version of the game (before the cars developed through a season), so it can\'t continue.</b> Starting a new season replaces it.</p>' : ''}
        <p class="hint">The full calendar: ${ROUNDS} rounds from Melbourne to Abu Dhabi. 22 drivers in 11 teams, points for the top ten (${POINTS.join(', ')}), with a Drivers' and a Constructors' championship. Every round starts with qualifying: an out-lap, then one flying lap that sets your place on the grid. Saved on this device.</p>
        <div class="opts">
          <div class="opt">
            <span class="label">Laps per race</span>
            <div class="seg" data-season="laps"><button data-val="5">5</button><button data-val="8">8</button><button data-val="12">12</button></div>
          </div>
          <div class="opt">
            <span class="label">Rivals</span>
            <div class="seg" data-season="difficulty"><button data-val="easy">Easy</button><button data-val="normal">Normal</button><button data-val="hard">Hard</button></div>
          </div>
          <div class="opt">
            <span class="label">Arcade</span>
            <div class="seg" data-season="arcade"><button data-val="true">On</button><button data-val="false">Off</button></div>
            <p class="hint">Off: no drifting, longer braking, a smaller start boost.</p>
          </div>
          <div class="opt">
            <span class="label">Your seat</span>
            <button class="btn" data-act="team"><span><i class="dot" style="background:${team.livery.color}"></i>${esc(team.name)}</span><small>teammate ${esc(mate.name)} · change</small></button>
          </div>
        </div>
        <button class="btn primary" data-act="season-start" data-primary><span>Start season</span><small class="kbd">Enter</small></button>`;
      refreshSeasonSegs();
    } else if (isComplete(s)) {
      const me = playerStanding(s);
      const mine = teamStanding(s);
      const champ = standings(s)[0];
      const champTeam = constructorStandings(s)[0];
      body.innerHTML = `
        <div class="res-head">
          <div class="res-pos pos-${Math.min(me.pos, 4)}">P${me.pos}</div>
          <div>
            <h2>${me.pos === 1 ? 'World Champion!' : `${esc(champ.driver.name)} is World Champion`}</h2>
            <p>You finished P${me.pos} with ${me.points} points and ${me.wins} win${me.wins === 1 ? '' : 's'}. ${mine.pos === 1 ? `${esc(mine.team.name)} won the Constructors' title too.` : `Constructors' champions: ${esc(champTeam.team.name)}. ${esc(mine.team.name)} finished P${mine.pos}.`}</p>
          </div>
        </div>
        ${standingsBlock(s)}
        <button class="btn primary" data-act="season-new" data-primary><span>Start a new season</span><small class="kbd">Enter</small></button>`;
    } else {
      const next = nextTrack(s);
      const last = lastRound(s);
      const me = playerStanding(s);
      const mine = teamStanding(s);
      const team = teamById(s.team);
      const mate = s.lineup.find((d) => d.teamId === s.team && d.id !== 'you');
      const wk = h.weekend();
      body.innerHTML = `
        <div class="season-next">
          <div class="thumb">${thumbSVG(next.id)}</div>
          <div class="tinfo">
            <span class="eyebrow">Round ${s.round + 1} of ${ROUNDS}</span>
            <b>${esc(next.gp)}</b>
            <span class="meta">${esc(next.name)}${next.country !== next.name ? ` · ${esc(next.country)}` : ''} · ${s.laps} laps</span>
          </div>
        </div>
        ${
          wk && wk.grid
            ? `<button class="btn primary stack" data-act="season-race" data-primary><span>Race · round&nbsp;${s.round + 1}</span><small>you start P${wk.pos}</small></button>`
            : `<button class="btn primary stack" data-act="season-race" data-primary><span>Qualifying · round&nbsp;${s.round + 1}</span><small>out-lap, then one flying lap</small></button>`
        }
        ${
          last
            ? `<p class="hint">Last race: P${last.playerPos} in the ${esc(last.track.gp)}, won by ${last.winner.id === 'you' ? 'you' : esc(last.winner.name)}. You're P${me.pos} in the Drivers' and ${esc(team.name)} P${mine.pos} in the Constructors'.</p>`
            : `<p class="hint">Racing for ${esc(team.name)} alongside ${esc(mate.name)} · ${s.laps} laps · ${s.difficulty === 'impossible' ? 'hard' : s.difficulty} rivals · Arcade ${s.arcade === false || s.difficulty === 'impossible' ? 'off' : 'on'}.</p>`
        }
        ${standingsBlock(s)}
        <button class="btn danger" id="btn-abandon" data-act="season-abandon"><span>Abandon season</span><small>can't be undone</small></button>`;
    }
    show('season');
  }

  // ---------- career (career.js) ----------

  const careerSetup = { laps: 5, difficulty: save.settings.difficulty, arcade: save.settings.arcade !== false };
  let retireArmed = 0;

  function refreshCareerSegs() {
    root.querySelectorAll('.seg[data-career]').forEach((seg) => {
      const v = String(careerSetup[seg.dataset.career]);
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.val === v));
    });
  }

  function careerHistory(c) {
    if (!c.history.length) return '';
    const rows = c.history
      .map((y) => `<tr><td class="num">${y.year}</td><td><span class="swatch" style="background:${teamById(y.team).livery.color}"></span>${esc(teamById(y.team).name)}</td><td class="num">P${y.pos}</td><td class="num">${y.points}</td><td class="num">${y.wins}</td><td class="num">${y.met}/${y.races}</td></tr>`)
      .join('');
    return `<span class="eyebrow">Your career</span><table class="res-table"><thead><tr><th>Year</th><th>Team</th><th>Pos</th><th>Pts</th><th>Wins</th><th>Targets</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function retireButton() {
    return '<button class="btn danger" id="btn-retire" data-act="career-retire"><span>Retire from racing</span><small>ends this career</small></button>';
  }

  function openCareer() {
    const c = currentCareer();
    // Just signed (and the page was closed before it was read): the winter paper first.
    if (c && c.winter && c.winter.unread && !c.offers.length) {
      h.onWinterShow();
      return;
    }
    const body = $('#career-body');
    if (!c) {
      body.innerHTML = `
        <p class="hint">Start as a newcomer: the teams at the back of the grid make you an offer, and you take the seat of their weaker driver, so your teammate is the one to beat. Every race the team sets you a target: a finishing place that suits its car, and beating your teammate. Meet them and your reputation grows; at the end of each year the teams make offers that match it, and the best seats go to the best reputations. Every year is a full season of ${ROUNDS} rounds, and the cars develop through it. Saved on this device, apart from your championship season.</p>
        <div class="opts">
          <div class="opt">
            <span class="label">Laps per race</span>
            <div class="seg" data-career="laps"><button data-val="5">5</button><button data-val="8">8</button><button data-val="12">12</button></div>
          </div>
          <div class="opt">
            <span class="label">Rivals</span>
            <div class="seg" data-career="difficulty"><button data-val="easy">Easy</button><button data-val="normal">Normal</button><button data-val="hard">Hard</button></div>
          </div>
          <div class="opt">
            <span class="label">Arcade</span>
            <div class="seg" data-career="arcade"><button data-val="true">On</button><button data-val="false">Off</button></div>
            <p class="hint">Off: no drifting, longer braking, a smaller start boost.</p>
          </div>
        </div>
        <button class="btn primary" data-act="career-start" data-primary><span>Find a seat</span><small>offers from the back of the grid</small></button>`;
      refreshCareerSegs();
    } else if (c.offers.length) {
      const last = c.history[c.history.length - 1];
      const intro = !last
        ? `<p class="hint">Your first season in Formula 1. These teams want you; you'd take the seat of their weaker driver. Reputation ${c.rep}/100.</p>`
        : `<div class="res-head"><div class="res-pos pos-${Math.min(last.pos, 4)}">P${last.pos}</div><div><span class="eyebrow">End of year ${last.year}</span><h2>${last.pos === 1 ? 'World Champion!' : `P${last.pos} in the championship`}</h2><p>${esc(teamById(last.team).name)} · ${last.points} points, ${last.wins} win${last.wins === 1 ? '' : 's'} · team targets met ${last.met} of ${last.races} · reputation ${c.rep}/100. ${c.kept ? `${esc(teamById(last.team).name)} want to keep you.` : `${esc(teamById(last.team).name)} are letting you go.`}</p></div></div>`;
      const offers = c.offers
        .map((o) => {
          const t = teamById(o.teamId);
          const car = c.season && c.season.dev ? c.season.dev.teams[o.teamId].car : t.car;
          return `<button class="btn offer" data-act="career-sign" data-team="${o.teamId}"><span><i class="dot" style="background:${t.livery.color}"></i>${esc(t.name)}${o.keep ? ' · stay' : ''}</span><small>car ${o.rank} of ${TEAMS.length} · teammate ${esc(o.mate)}${o.mateId && c.drivers ? ` (${rating(c.drivers[o.mateId])})` : ''} · they expect about P${o.expect}</small>${carBars(car)}</button>`;
        })
        .join('');
      body.innerHTML = `${intro}<span class="eyebrow">Offers for year ${last ? c.year + 1 : 1}</span><div class="menu offers">${offers}</div>${careerHistory(c)}${retireButton()}`;
    } else {
      const s = c.season;
      const team = teamById(c.team);
      const next = nextTrack(s);
      const last = lastRound(s);
      const me = playerStanding(s);
      const wk = h.weekend('career');
      const tgt = raceTarget(c);
      const met = c.targets.filter((t) => t.metPos).length;
      body.innerHTML = `
        <span class="eyebrow">Year ${c.year} · ${esc(team.name)} · reputation ${c.rep}/100</span>
        <div class="season-next">
          <div class="thumb">${thumbSVG(next.id)}</div>
          <div class="tinfo">
            <span class="eyebrow">Round ${s.round + 1} of ${ROUNDS}</span>
            <b>${esc(next.gp)}</b>
            <span class="meta">${esc(next.name)}${next.country !== next.name ? ` · ${esc(next.country)}` : ''} · ${s.laps} laps</span>
          </div>
        </div>
        <p class="hint news-line">Team target: P${tgt.pos} or better, and beat ${esc(tgt.mate.name)} (rated ${rating(tgt.mate)}).</p>
        ${
          wk && wk.grid
            ? `<button class="btn primary stack" data-act="career-race" data-primary><span>Race · round&nbsp;${s.round + 1}</span><small>you start P${wk.pos}</small></button>`
            : `<button class="btn primary stack" data-act="career-race" data-primary><span>Qualifying · round&nbsp;${s.round + 1}</span><small>out-lap, then one flying lap</small></button>`
        }
        ${last ? `<p class="hint">Last race: P${last.playerPos} in the ${esc(last.track.gp)}. You're P${me.pos} in the Drivers' · targets met ${met} of ${c.targets.length}.</p>` : `<p class="hint">Your car is ${tgt.rank} of ${TEAMS.length} on the grid. A target met: +${CAREER.pos}, beating your teammate: +${CAREER.mate}, a miss: −${CAREER.miss}; podiums and wins count extra.</p>`}
        ${standingsBlock(s)}
        ${careerHistory(c)}
        ${retireButton()}`;
    }
    show('career');
  }

  function refreshSeasonSegs() {
    root.querySelectorAll('.seg[data-season]').forEach((seg) => {
      const v = String(seasonSetup[seg.dataset.season]);
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.val === v));
    });
  }

  let pendingTeam = null;
  let pendingSeat = 1;

  let teamReturn = 'title';

  function openTeam() {
    teamReturn = current === 'season' ? 'season' : 'title';
    pendingTeam = save.settings.team || TEAMS[0].id;
    pendingSeat = save.settings.seat === 0 ? 0 : 1;
    const list = $('#teams');
    list.innerHTML = TEAMS.map(
      (t) => `
      <button class="team" role="option" data-team="${t.id}" aria-selected="${t.id === pendingTeam}" style="--team:${t.livery.color}">
        <canvas class="team-car" aria-hidden="true"></canvas>
        <span class="team-info"><b>${esc(t.name)}</b><span class="code" style="--c:${t.livery.color}">${t.code}</span>${carBars(t.car)}</span>
      </button>`
    ).join('');
    updateTeamDone();
    show('team');
    requestAnimationFrame(() => {
      list.querySelectorAll('.team').forEach((btn) => drawTeamCar(btn.querySelector('canvas'), teamById(btn.dataset.team)));
    });
  }

  // A team's car at a glance: engine, aero, reliability as short bars
  // (scaled from the worst to the best on the grid).
  function carBars(car) {
    if (!car) return '';
    const bar = (label, v, lo) => `<span class="car-bar" title="${label}"><i>${label}</i><s style="--v:${Math.max(0.08, (v - lo) / (1 - lo)).toFixed(2)}"></s></span>`;
    return `<span class="car-bars">${bar('ENG', car.engine, 0.78)}${bar('AERO', car.aero, 0.55)}${bar('REL', car.reliability, 0.65)}</span>`;
  }

  function updateTeamDone() {
    const team = teamById(pendingTeam);
    $('#team-done-label').textContent = `Race for ${team.name}`;
    const seg = $('#seat-seg');
    seg.querySelectorAll('button').forEach((b) => {
      const i = Number(b.dataset.seat);
      b.textContent = team.drivers[i].name.split(' ').slice(-1)[0];
      b.classList.toggle('on', i === pendingSeat);
    });
    const mate = team.drivers[1 - pendingSeat];
    $('#seat-hint').textContent = `Your teammate: ${mate.name} (skill ${Math.round(mate.skill * 100)}). Engine, aero and reliability of each car are shown on its card; you drive the team's car.`;
  }

  function drawTeamCar(canvas, team) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = canvas.clientWidth || 30;
    const H = canvas.clientHeight || 60;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(W / 2, H / 2);
    ctx.rotate(-Math.PI / 2);
    const k = Math.min(H / 48, W / 24);
    ctx.scale(k, k);
    drawF1(ctx, team.livery, 0, false);
  }

  function selectTrack(id) {
    const def = TRACKS.find((t) => t.id === id) || TRACKS[0];
    selected = def.id;
    save.settings.lastTrack = def.id;
    save.write();
    const sel = $('#track-select');
    if (sel && sel.value !== def.id) sel.value = def.id;
    showTrackCard(def);
    if (setupMode === 'trial') refreshTrial();
  }

  // ---------- challenges (challenge.js) ----------

  const vsChoice = {}; // circuit id -> 'own' | 'them'
  let send = null; // { trackId, url, text }: the link for your lap, ready to share
  let sendToken = 0;
  let challengeShown = null; // { c, link } on the challenge screen

  function note(sel, msg) {
    const el = $(sel);
    if (el) el.textContent = msg;
  }

  function lapToSend(trackId) {
    const rec = save.peekLap(trackId, save.settings.arcade !== false);
    return rec && rec.bestLap != null && rec.ghost && rec.ghost.frames.length >= 90 ? rec : null;
  }

  // Your ghost or theirs, when someone sent you a lap here.
  function vsFor(trackId) {
    const c = save.challenge(trackId);
    if (!c || challengeProblem(c)) return 'own';
    return vsChoice[trackId] || 'them';
  }

  function refreshTrial() {
    const id = selected;
    const c = save.challenge(id);
    const problem = c && challengeProblem(c);
    $('#vs-opt').hidden = !c;
    if (c) {
      const vs = vsFor(id);
      const mine = save.peekLap(id, c.arcade !== false);
      const them = $('#vs-seg [data-vs="them"]');
      them.textContent = `${c.name} ${formatTime(c.time)}`;
      them.disabled = !!problem;
      $('#vs-seg').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.vs === vs));
      $('#vs-hint').textContent = problem
        ? problem
        : vs === 'them'
          ? `${c.name}'s lap drives as a ghost in their colours.${c.arcade === false ? ' Set with Arcade off, so you race it with Arcade off.' : ''}${mine && mine.bestLap ? ` Your best here: ${formatTime(mine.bestLap)} (${formatGap(mine.bestLap - c.time)}).` : ''}`
          : 'Your own best lap drives as the ghost.';
    }
    const named = !!save.settings.name;
    $('#name-row').hidden = named;
    if (!named) $('#name-input').value = '';
    $('[data-link-row]').hidden = true;
    prepareSend(id);
  }

  // Packs your lap into a link ahead of time, so the button can share it
  // straight away (phones only allow sharing right as you tap).
  async function prepareSend(trackId) {
    const token = ++sendToken;
    send = null;
    const rec = lapToSend(trackId);
    const named = !!save.settings.name;
    const sub = !rec ? 'set a lap here first' : !named ? 'add your name first' : '…';
    setSendButtons(false, sub);
    if (!rec || !named) return;
    const c = challengeFrom(trackId, rec, { name: save.settings.name, team: save.settings.team, build: h.build, arcade: save.settings.arcade !== false });
    try {
      const code = await encodeChallenge(c);
      if (token !== sendToken) return;
      const def = TRACKS.find((t) => t.id === trackId);
      send = { trackId, url: challengeLink(code), text: `Beat my ${formatTime(c.time)} at ${def.name} in Lights Out` };
      setSendButtons(true, `your ${formatTime(c.time)} as a link`);
    } catch (e) {
      if (token === sendToken) setSendButtons(false, "couldn't make the link");
    }
  }

  function setSendButtons(ready, sub) {
    root.querySelectorAll('[data-send]').forEach((b) => {
      b.disabled = !ready;
      b.querySelector('small').textContent = sub;
    });
  }

  // The share sheet where there is one (phones, Macs), else copy the link.
  function shareSend(noteSel) {
    const s = send;
    if (!s) return;
    const showLink = () => {
      root.querySelectorAll('[data-link-row]').forEach((row) => {
        if (row.closest('.screen').hidden) return;
        row.hidden = false;
        const input = row.querySelector('input');
        input.value = s.url;
        input.focus();
        input.select();
      });
      note(noteSel, 'Copy this link and send it to them.');
    };
    const copy = () => {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(`${s.text}: ${s.url}`).then(() => note(noteSel, 'Link copied: paste it into a message to them.'), showLink);
      } else showLink();
    };
    if (navigator.share) {
      navigator.share({ title: 'Lights Out challenge', text: s.text, url: s.url }).then(
        () => note(noteSel, 'Sent! They open the link to race your lap.'),
        (e) => {
          if (!e || e.name !== 'AbortError') copy();
        }
      );
    } else copy();
  }

  async function pasteChallenge() {
    let text = '';
    try {
      if (navigator.clipboard && navigator.clipboard.readText) text = await navigator.clipboard.readText();
    } catch (e) {
      /* not allowed: paste it by hand below */
    }
    if (codeFrom(text)) {
      h.onChallengeText(text);
      return;
    }
    $('#paste-row').hidden = false;
    $('#paste-input').value = '';
    $('#paste-input').focus();
    note('#challenge-note', 'Press and hold in the box, tap Paste, then Open.');
  }

  function saveName(input) {
    const v = cleanName(input.value);
    if (!v) {
      note('#challenge-note', 'Type your name first.');
      return;
    }
    save.settings.name = v;
    save.write();
    note('#challenge-note', '');
    refreshTrial();
  }

  // Someone's lap, opened from a link: who, where, the time to beat.
  // inBrowser: opened in the browser on a phone that plays from its home
  // screen (separate records), so offer to copy it across.
  function showChallenge(c, { error = null, link = null, inBrowser = false } = {}) {
    const box = $('#challenge');
    if (error) {
      challengeShown = null;
      box.innerHTML = `
        <div class="res-head"><div>
          <span class="eyebrow">Challenge</span>
          <h2>Can't open it</h2>
          <p>${esc(error)}</p>
        </div></div>
        <div class="menu"><button class="btn primary" data-act="challenge-later" data-primary><span>OK</span><small class="kbd">Enter</small></button></div>`;
      show('challenge');
      return;
    }
    challengeShown = { c, link };
    const def = TRACKS.find((t) => t.id === c.track);
    const problem = challengeProblem(c);
    const mine = save.peekLap(c.track, c.arcade !== false);
    const first = c.name.split(' ')[0];
    const place = def.name === def.country ? def.name : `${def.name} · ${def.country}`;
    box.innerHTML = `
      <div class="res-head">
        <div class="thumb">${thumbSVG(def.id)}</div>
        <div>
          <span class="eyebrow">Time trial challenge</span>
          <h2>${esc(c.name)} challenges you</h2>
          <p>${esc(place)} · beat <b class="purple">${formatTime(c.time)}</b>${c.arcade === false ? ' · Arcade off' : ''}</p>
        </div>
      </div>
      ${
        problem
          ? `<p class="hint warn">${esc(problem)}</p>`
          : `<p class="hint">${
              mine && mine.bestLap
                ? `Your best here: ${formatTime(mine.bestLap)} (${formatGap(mine.bestLap - c.time)}).`
                : "You haven't set a lap here yet."
            } ${esc(first)}'s lap drives as a ghost in their team's colours, and the timer shows how you're doing against it.</p>`
      }
      ${inBrowser && !problem ? '<p class="hint">Playing from your home screen? This opened in the browser, which keeps its own records. Tap Copy, then in the game on your home screen: Time trial → Paste a challenge.</p>' : ''}
      <div class="menu">
        ${problem ? '' : `<button class="btn primary" data-act="challenge-go" data-primary><span>Race ${esc(first)}'s lap</span><small class="kbd">Enter</small></button>`}
        ${inBrowser && link && !problem ? '<button class="btn" data-act="challenge-copy"><span>Copy</span><small>for the game on your home screen</small></button>' : ''}
        ${
          problem
            ? '<button class="btn primary" data-act="challenge-later" data-primary><span>OK</span><small class="kbd">Enter</small></button>'
            : `<button class="btn" data-act="challenge-later"><span>Not now</span><small>it's kept under Time trial</small></button>`
        }
      </div>
      <p class="hint note" id="challenge-copy-note" aria-live="polite"></p>`;
    show('challenge');
  }

  // Pause menu in a time trial: send your best lap here.
  function pauseSend(trackId) {
    const btn = $('#btn-send-pause');
    root.querySelectorAll('[data-link-row]').forEach((r) => (r.hidden = true));
    note('#pause-note', '');
    btn.hidden = !trackId || !lapToSend(trackId) || !save.settings.name;
    if (!btn.hidden) prepareSend(trackId);
  }

  function stepTrack(by) {
    const i = TRACKS.findIndex((t) => t.id === selected);
    selectTrack(TRACKS[(i + by + TRACKS.length) % TRACKS.length].id);
  }

  // The championship after a race, in two lines.
  function seasonCard(sb) {
    const moved = sb.posBefore == null ? 0 : sb.posBefore - sb.pos;
    const arrow = moved > 0 ? ` <span class="up">▲${moved}</span>` : moved < 0 ? ` <span class="down">▼${-moved}</span>` : '';
    return `<div class="card">
      <span class="label">Championship · round ${sb.round} of ${sb.total}</span>
      <dl class="kv">
        <dt>Drivers</dt><dd>P${sb.pos}${arrow} · ${sb.points} pts <span class="gain">+${sb.gained}</span></dd>
        <dt>Teams</dt><dd>${esc(sb.teamName)} P${sb.teamPos} · ${sb.teamPoints}</dd>
      </dl>
    </div>`;
  }

  // The career's verdict on this race: the team's targets and your reputation.
  function careerCard(t) {
    return `<div class="card dashed">
      <span class="label">Team target</span>
      <p class="memo"><span class="${t.metPos ? 'ok' : 'no'}">${t.metPos ? '✓' : '✗'}</span> P${t.target} or better · ${t.dnf ? 'out' : `P${t.pos}`}<br><span class="${t.beatMate ? 'ok' : 'no'}">${t.beatMate ? '✓' : '✗'}</span> Beat ${esc(t.mate.code)}</p>
      <span class="stamp ${t.change >= 0 ? 'green' : ''}" style="align-self:flex-end">${t.change >= 0 ? '+' : '−'}${Math.abs(t.change)} rep</span>
    </div>`;
  }

  let lastReport = null; // the career's paper for the race just shown

  function showResults(res, info) {
    const pos = res.playerPos;
    const out = res.playerDnf;
    const best = res.fastest;
    const points = !!info.season;
    const rows = res.rows
      .map((r, i) => {
        const gap = r.dnf ? `DNF${r.why === 'engine' ? ' · engine' : ''}` : i === 0 ? formatTime(r.time) : (r.finished ? '' : '≈ ') + formatGap(r.time - res.rows[0].time);
        const fast = best && best.code === r.code;
        const team = teamById(r.team);
        return `<tr class="${r.isPlayer ? 'me' : r.team === info.teamId ? 'mate' : ''}">
          <td>${r.dnf ? '–' : i + 1}</td>
          <td><span class="swatch" style="background:${r.livery.color}"></span>${esc(r.code)} <span class="nm">${esc(r.isPlayer ? 'You' : r.name)}</span></td>
          <td class="tm">${esc(team ? team.name : '')}</td>
          <td class="r">${gap}</td>
          <td class="r ${fast ? 'purple' : ''}">${formatTime(r.best)}</td>
          <td class="r">${r.stops != null ? r.stops : ''}</td>
          ${points ? `<td class="r">${!r.dnf && POINTS[i] ? POINTS[i] : ''}</td>` : ''}
        </tr>`;
      })
      .join('');
    const chips = info.chips.map((c) => `<li class="${c.kind}">${esc(c.text)}</li>`).join('');
    const ev = info.event;
    const moved = info.grid && !out ? info.grid - pos : 0;
    const stops = res.playerStops.length ? res.playerStops.map((t) => `${t.toFixed(1)} s`).join(', ') : '–';
    lastReport = info.report || null;
    $('#results').innerHTML = `
      <header class="ts-head">
        <div>
          <span class="eyebrow">${ev ? `${ev.round ? `Round ${ev.round} of ${ev.rounds} · ` : ''}${esc(ev.gp)} · ` : ''}${esc(info.trackName)}</span>
          <h2>Race classification</h2>
        </div>
        <span class="ts-meta">${esc(info.meta || `${res.laps} laps`)}</span>
      </header>
      <div class="ts-body">
        <div class="ts-table">
          <table class="res-table sheet-table">
            <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th class="r">Time / gap</th><th class="r">Best lap</th><th class="r">Stops</th>${points ? '<th class="r">Pts</th>' : ''}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <aside class="ts-side">
          <div class="card">
            <span class="label">Your race</span>
            <div class="bigpos"><b>${out ? 'DNF' : `P${pos}`}</b><span>${out ? 'retired' : info.grid ? `from P${info.grid}${moved ? ` · ${moved > 0 ? '+' : '−'}${Math.abs(moved)}` : ''}` : formatTime(res.playerTime)}</span></div>
            <dl class="kv">
              <dt>Best lap</dt><dd class="${best && best.isPlayer ? 'purple' : ''}">${formatTime(res.playerBest)}</dd>
              <dt>Pit stop</dt><dd>${stops}</dd>
              ${info.season ? `<dt>Points</dt><dd>+${info.season.gained}</dd>` : ''}
            </dl>
          </div>
          ${info.career ? careerCard(info.career) : ''}
          ${info.season ? seasonCard(info.season) : ''}
          ${chips ? `<ul class="chips">${chips}</ul>` : ''}
          <div class="menu">
            ${
              info.season
                ? info.season.career && lastReport
                  ? '<button class="btn primary" data-act="report" data-primary><span>Team debrief</span><small class="kbd">Enter</small></button>'
                  : `<button class="btn primary" data-act="season-continue" data-primary><span>${info.season.career ? (info.season.complete ? 'End of the year' : 'Continue career') : info.season.complete ? 'Final standings' : 'Continue season'}</span><small class="kbd">Enter</small></button>`
                : `<button class="btn primary" data-act="again" data-primary><span>Race again</span><small class="kbd">Enter</small></button>
                   <button class="btn" data-act="tracks"><span>Change circuit</span><small></small></button>`
            }
            <button class="btn" data-act="quit"><span>Menu</span><small></small></button>
          </div>
        </aside>
      </div>`;
    show('results');
  }

  function showQuali(res, info) {
    const pos = res.playerPos;
    const pole = res.rows[0].time;
    const rows = res.rows
      .map((r, i) => {
        const time = r.time == null ? 'no time' : i === 0 ? formatTime(r.time) : formatGap(r.time - pole);
        const team = teamById(r.team);
        return `<tr class="${r.isPlayer ? 'me' : r.team === info.teamId ? 'mate' : ''}">
          <td>${i + 1}</td>
          <td><span class="swatch" style="background:${r.livery.color}"></span>${esc(r.code)} <span class="nm">${esc(r.isPlayer ? 'You' : r.name)}</span></td>
          <td class="tm">${esc(team ? team.name : '')}</td>
          <td class="r ${i === 0 ? 'purple' : ''}">${time}</td>
        </tr>`;
      })
      .join('');
    const gap = pos === 1 ? (res.rows[1] && res.rows[1].time != null ? `${(res.rows[1].time - res.playerTime).toFixed(3)} s clear` : 'pole') : `${formatGap(res.playerTime - pole)} to pole`;
    const chips = info.chips.map((c) => `<li class="${c.kind}">${esc(c.text)}</li>`).join('');
    const ev = info.event;
    $('#results').innerHTML = `
      <header class="ts-head">
        <div>
          <span class="eyebrow">${ev ? `${ev.round ? `Round ${ev.round} of ${ev.rounds} · ` : ''}${esc(ev.gp)} · ` : ''}${esc(info.trackName)}</span>
          <h2>Qualifying</h2>
        </div>
        <span class="ts-meta">${esc(info.meta || 'one flying lap')}</span>
      </header>
      <div class="ts-body">
        <div class="ts-table">
          <table class="res-table sheet-table">
            <thead><tr><th>Pos</th><th>Driver</th><th>Team</th><th class="r">Time / gap</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
        <aside class="ts-side">
          <div class="card">
            <span class="label">Your lap</span>
            <div class="bigpos"><b>P${pos}</b><span>${pos === 1 ? 'pole position' : pos === 2 ? 'front row' : pos <= 10 ? 'top ten' : 'on the grid'}</span></div>
            <dl class="kv">
              <dt>Lap</dt><dd>${formatTime(res.playerTime)}</dd>
              <dt>Gap</dt><dd>${gap}</dd>
            </dl>
          </div>
          ${chips ? `<ul class="chips">${chips}</ul>` : ''}
          <div class="menu">
            <button class="btn primary" data-act="quali-race" data-primary><span>Start the race</span><small>from P${pos}</small></button>
            <button class="btn" data-act="quit"><span>Menu</span><small></small></button>
          </div>
        </aside>
      </div>`;
    show('results');
  }

  // ---------- the weekend's circuit (season and career) ----------

  let circuitKind = 'season';

  // Before qualifying: the circuit as a plate with its corners named, how
  // fast each one is, and what this weekend is.
  function openCircuit(kind) {
    circuitKind = kind;
    const c = kind === 'career' ? currentCareer() : null;
    const s = c ? c.season : currentSeason();
    if (!s || isComplete(s)) return;
    const def = nextTrack(s);
    const p = plateData(def.id);
    const names = p ? p.corners.map((cn, i, all) => cornerName(def.id, cn, i, all)) : [];
    const real = CORNER_NAMES[def.id] || {};
    // On the drawing: the real names, and what the unnamed slow corners are.
    // (Only where the plate is big enough to read them: on a phone the list says it.)
    const labels = p && window.innerWidth >= 1000 ? p.corners.map((cn, i) => (real[cn.n] || (cn.kind === 'brake' ? names[i] : '')) || '') : null;
    const arcade = s.arcade !== false;
    const lap = save.peekLap(def.id, arcade);
    const rec = save.peek(def.id);
    const cell = (label, value, cls = '') => `<div><span class="label">${label}</span><b class="${cls}">${value}</b></div>`;
    const slowest = p ? Math.min(...p.corners.map((cn) => cn.kmh)) : 0;
    const rows = p
      ? p.corners.map((cn, i) => `<tr><td class="cn">${cn.n}</td><td>${names[i] ? esc(names[i]) : ''}</td><td class="r${cn.kmh === slowest ? ' slow' : ''}">${cn.kmh}</td><td class="k">${cn.kind}</td></tr>`).join('')
      : '';
    const tgt = c ? raceTarget(c) : null;
    const mate = c ? tgt.mate : s.lineup.find((d) => d.teamId === s.team && d.id !== 'you');
    const level = s.difficulty === 'impossible' ? 'hard' : s.difficulty;
    $('#circuit-body').innerHTML = `
      <div class="plate-col">
        <header class="plate-head">
          <button class="sq" data-act="circuit-back" aria-label="Back">‹</button>
          <div class="ph-title">
            <span class="label">Round ${s.round + 1} of ${ROUNDS}${c ? ` · ${yearOf(c)}` : ''} · ${esc(teamById(s.team).name)}</span>
            <b class="ph-big">${esc(def.name)}</b>
            <span class="ph-sub">${esc(def.gp)}${def.country !== def.name ? ` · ${esc(def.country)}` : ''}</span>
          </div>
        </header>
        <div class="datastrip">
          ${cell('Length', `${def.lengthKm.toFixed(2)} km`)}
          ${cell('Corners', p ? p.turns : '–')}
          ${cell('Flat out', p ? `${p.flat}% of a lap` : '–')}
          ${cell('Best lap', lap && lap.bestLap ? formatTime(lap.bestLap) : '–:––.–––', lap && lap.bestLap ? 'pb' : '')}
          ${cell('Best finish', rec && rec.bestPos ? `P${rec.bestPos}` : '–')}
        </div>
        <div class="plate plate-big">${p ? plateSVG(def.id, { title: def.name, labels }) : ''}</div>
      </div>
      <aside class="circuit-side">
        <div class="card">
          <span class="label">Corners · km/h on the racing line</span>
          <table class="corner-list">${rows}</table>
        </div>
        <div class="card">
          <span class="label">This weekend</span>
          <p class="memo">${s.laps} laps · ${level} rivals · Arcade ${arcade ? 'on' : 'off'}<br>${c ? `Target P${tgt.pos} or better · beat ${esc(tgt.mate.code)} (${rating(tgt.mate)})` : mate ? `Teammate ${esc(mate.name)}` : ''}</p>
        </div>
        <div class="menu">
          <button class="btn primary stack" data-act="circuit-go" data-primary><span>Qualifying · round&nbsp;${s.round + 1}</span><small>out-lap, then one flying lap</small></button>
        </div>
      </aside>`;
    show('circuit');
  }

  // ---------- the career's paper (story.js) ----------

  const bar = (v, lo, cls = '') => `<s class="${cls}" style="--v:${Math.max(0.06, Math.min(1, (v - lo) / (1 - lo))).toFixed(2)}"></s>`;

  function showReport(rep) {
    const d = rep.debrief;
    const t = d.targets;
    const car = d.car;
    const tick = (ok) => `<span class="${ok ? 'ok' : 'no'}">[${ok ? '✓' : '✗'}]</span>`;
    const moved = d.champ.before ? d.champ.before - d.champ.after : 0;
    $('#report').innerHTML = `
      <article class="paper-news">
        <div class="masthead"><b>The Pit Wall</b><span class="label">${esc(rep.dateline)}</span></div>
        <h1 class="headline">${esc(rep.headline)}</h1>
        <p class="standfirst">${esc(rep.standfirst)}</p>
        <div class="news-cols">
          <figure>${duelSVG(rep.figure.lead, rep.figure.chase, rep.figure.theme)}<figcaption>${esc(rep.figure.caption)}</figcaption></figure>
          <div class="col"><span class="label">The race</span><p>${esc(rep.race)}</p></div>
          <div class="col"><span class="label">Around the paddock</span><p>${esc(rep.paddock)}</p></div>
        </div>
      </article>
      <aside class="debrief">
        <div class="dhead"><b style="--c:${d.team.color}"><i></i>Team debrief</b><span class="label">${esc(d.team.name)}</span></div>
        <div class="dsec">
          <span class="label">Targets</span>
          <p class="memo">${tick(t.metPos)} P${t.target} or better ${'.'.repeat(4)} ${t.dnf ? 'out' : `P${t.pos}`}<br>${tick(t.beatMate)} Beat ${esc(t.mate)} ${'.'.repeat(6)} ${t.mateGap != null ? `${t.beatMate ? '+' : '−'}${t.mateGap.toFixed(1)} s` : t.beatMate ? 'ahead' : 'behind'}</p>
          <div class="meter"><span>Reputation</span>${bar(d.rep.value / 100, 0)}<b>${d.rep.value}</b><span class="${d.rep.change >= 0 ? 'up' : 'down'}">${d.rep.change >= 0 ? '+' : '−'}${Math.abs(d.rep.change)}</span></div>
        </div>
        ${
          car
            ? `<div class="dsec">
          <span class="label">The car · ${car.rank} of ${car.of}${car.trend > 0.004 ? ' ▲' : car.trend < -0.004 ? ' ▼' : ''}</span>
          <div class="bars"><span>ENG</span>${bar(car.engine, 0.78)}<span></span><span>AERO</span>${bar(car.aero, 0.55)}<span></span><span>REL</span>${bar(car.reliability, 0.65)}<span>${car.reliability < 0.75 ? '⚠' : ''}</span></div>
          <p class="memo">${esc(car.note)}</p>
        </div>`
            : ''
        }
        <div class="dsec">
          <span class="label">Championship</span>
          <p class="memo">You ${d.champ.before ? `P${d.champ.before} → ` : ''}P${d.champ.after}${moved > 0 ? ' <span class="ok">▲</span>' : moved < 0 ? ' <span class="no">▼</span>' : ''} · ${d.champ.points} pts<br>Team P${d.champ.team} · ${d.champ.teamPoints} pts${d.champ.ahead ? ` · ${d.champ.ahead.gap} behind ${esc(d.champ.ahead.name)}` : ''}</p>
        </div>
        <div class="menu">
          <button class="btn primary" data-act="season-continue" data-primary><span>${d.next ? `Next: ${esc(d.next)}` : 'End of the year'}</span></button>
        </div>
      </aside>`;
    show('report');
  }

  function showWinter(rep) {
    const moves = rep.moves
      .map(
        (m) => `<div class="move">
          <span class="who ${m.you ? 'you' : m.kind === 'rookie' ? 'new' : ''}">${esc(m.who)}</span>
          ${m.from ? `<span class="tm" style="--c:${m.from.color}">${esc(m.from.name)}</span>` : `<span class="tm none">${m.kind === 'rookie' ? 'Junior series' : m.you ? 'Newcomer' : 'No seat'}</span>`}
          <span class="arrow" aria-hidden="true">${m.to ? '→' : '⋯'}</span>
          ${m.to ? `<span class="tm" style="--c:${m.to.color}">${esc(m.to.name)}</span>` : `<span class="tm none">${m.kind === 'retire' ? 'Retires' : 'Without a seat'}</span>`}
          <small>${esc(m.note)}</small>
        </div>`
      )
      .join('');
    const notes = rep.notes.map((n) => `<div class="col"><span class="label">${esc(n.title)}</span><p>${esc(n.text)}</p></div>`).join('');
    const ratings = rep.ratings
      .map((r) => `<tr${r.mate ? ' class="me"' : ''}><td>${esc(r.code)}${r.mate ? ' · mate' : ''}</td><td>${r.age}</td><td class="r">${r.before} → ${r.after}</td><td class="${r.after > r.before ? 'up' : r.after < r.before ? 'down' : ''}">${r.after > r.before ? '▲' : r.after < r.before ? '▼' : '='}</td></tr>`)
      .join('');
    const k = rep.contract;
    $('#report').innerHTML = `
      <article class="paper-news">
        <div class="masthead"><b>The Pit Wall</b><span class="label">${esc(rep.dateline)}</span></div>
        <h1 class="headline">${esc(rep.headline)}</h1>
        <p class="standfirst">${esc(rep.standfirst)}</p>
        <div class="moves">${moves}</div>
        ${notes ? `<div class="news-cols" style="grid-template-columns: repeat(${rep.notes.length}, minmax(0, 1fr))">${notes}</div>` : ''}
      </article>
      <aside class="debrief">
        ${
          ratings
            ? `<div class="dsec" style="border-top:0;padding-top:0">
          <span class="label">Ratings after the winter</span>
          <table class="ratings"><thead><tr><th>Driver</th><th>Age</th><th class="r">Rating</th><th></th></tr></thead><tbody>${ratings}</tbody></table>
        </div>`
            : ''
        }
        <div class="dsec">
          <span class="label">Contract · ${k.year}</span>
          <div class="dhead"><b style="--c:${k.color}"><i></i>${esc(k.team)}</b><span class="stamp">Signed</span></div>
          <p class="memo">${k.mate ? `Teammate ${esc(k.mate)}<br>` : ''}Car ${k.rank} of ${k.of} · they expect about P${k.expect}</p>
        </div>
        <div class="menu">
          <button class="btn primary" data-act="winter-done" data-primary><span>Start ${k.year}</span></button>
        </div>
      </aside>`;
    show('report');
  }

  root.addEventListener('change', (e) => {
    if (e.target.id === 'track-select') selectTrack(e.target.value);
  });

  root.addEventListener('click', (e) => {
    const teamBtn = e.target.closest('.team');
    if (teamBtn) {
      h.click();
      pendingTeam = teamBtn.dataset.team;
      root.querySelectorAll('.team').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.team === pendingTeam)));
      updateTeamDone();
      return;
    }
    const tabBtn = e.target.closest('.standings-tab button');
    if (tabBtn) {
      h.click();
      standingsTab = tabBtn.dataset.tab;
      const cc = current === 'career' ? currentCareer() : null;
      const sn = cc ? cc.season : currentSeason();
      if (sn) {
        // (The season and the career screens both have these tabs: only this screen's.)
        const scope = tabBtn.closest('.screen');
        scope.querySelectorAll('.standings-tab button').forEach((b) => b.classList.toggle('on', b.dataset.tab === standingsTab));
        scope.querySelector('.standings-table').innerHTML = standingsContent(sn);
      }
      return;
    }
    const seatBtn = e.target.closest('#seat-seg button');
    if (seatBtn) {
      h.click();
      pendingSeat = Number(seatBtn.dataset.seat);
      updateTeamDone();
      return;
    }
    const vsBtn = e.target.closest('#vs-seg button');
    if (vsBtn) {
      if (vsBtn.disabled) return;
      h.click();
      vsChoice[selected] = vsBtn.dataset.vs;
      refreshTrial();
      return;
    }
    const careerSeg = e.target.closest('.seg[data-career] button');
    if (careerSeg) {
      const key = careerSeg.parentElement.dataset.career;
      const v = careerSeg.dataset.val;
      careerSetup[key] = /^\d+$/.test(v) ? Number(v) : v === 'true' || v === 'false' ? v === 'true' : v;
      refreshCareerSegs();
      h.click();
      return;
    }
    const seasonSeg = e.target.closest('.seg[data-season] button');
    if (seasonSeg) {
      const key = seasonSeg.parentElement.dataset.season;
      const v = seasonSeg.dataset.val;
      seasonSetup[key] = /^\d+$/.test(v) ? Number(v) : v === 'true' || v === 'false' ? v === 'true' : v;
      refreshSeasonSegs();
      h.click();
      return;
    }
    const segBtn = e.target.closest('.seg button');
    if (segBtn) {
      const key = segBtn.parentElement.dataset.setting;
      let v = segBtn.dataset.val;
      if (v === 'true' || v === 'false') v = v === 'true';
      else if (/^\d+$/.test(v)) v = Number(v);
      save.settings[key] = v;
      save.write();
      refreshSegs();
      h.click();
      h.onSetting(key, v);
      if (key === 'arcade') selectTrack(selected); // lap records and ghosts are per side of the switch
      return;
    }
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    h.click();
    const act = btn.dataset.act;
    if (act === 'mode') openSetup(btn.dataset.mode);
    else if (act === 'settings') show('settings');
    else if (act === 'team') openTeam();
    else if (act === 'season') openSeason();
    else if (act === 'season-start') h.onSeasonStart({ laps: seasonSetup.laps, difficulty: seasonSetup.difficulty, arcade: seasonSetup.arcade, team: save.settings.team || TEAMS[0].id, seat: save.settings.seat });
    else if (act === 'season-race') {
      const wk = h.weekend('season');
      if (wk && wk.grid) h.onSeasonRace();
      else openCircuit('season');
    } else if (act === 'circuit-go') (circuitKind === 'career' ? h.onCareerRace() : h.onSeasonRace());
    else if (act === 'circuit-back') (circuitKind === 'career' ? openCareer() : openSeason());
    else if (act === 'quali-race') h.onQualiRace();
    else if (act === 'season-continue') h.onSeasonContinue();
    else if (act === 'report' && lastReport) showReport(lastReport);
    else if (act === 'winter-done') h.onWinterDone();
    else if (act === 'season-new') h.onSeasonAbandon();
    else if (act === 'career') openCareer();
    else if (act === 'career-start') h.onCareerStart({ laps: careerSetup.laps, difficulty: careerSetup.difficulty, arcade: careerSetup.arcade });
    else if (act === 'career-sign') h.onCareerSign(btn.dataset.team);
    else if (act === 'career-race') {
      const wk = h.weekend('career');
      if (wk && wk.grid) h.onCareerRace();
      else openCircuit('career');
    }
    else if (act === 'career-retire') {
      const b = $('#btn-retire span');
      if (Date.now() - retireArmed < 3000) {
        retireArmed = 0;
        h.onCareerRetire();
      } else {
        retireArmed = Date.now();
        b.textContent = 'Tap again to retire';
        setTimeout(() => {
          if (Date.now() - retireArmed >= 3000 && $('#btn-retire span')) $('#btn-retire span').textContent = 'Retire from racing';
        }, 3100);
      }
    }
    else if (act === 'season-abandon') {
      const b = $('#btn-abandon span');
      if (Date.now() - abandonArmed < 3000) {
        abandonArmed = 0;
        h.onSeasonAbandon();
      } else {
        abandonArmed = Date.now();
        b.textContent = 'Tap again to abandon';
        setTimeout(() => {
          if (Date.now() - abandonArmed >= 3000 && $('#btn-abandon span')) $('#btn-abandon span').textContent = 'Abandon season';
        }, 3100);
      }
    }
    else if (act === 'team-done') {
      save.settings.team = pendingTeam;
      save.settings.seat = pendingSeat;
      save.write();
      if (teamReturn === 'season') openSeason();
      else show('title');
    }
    else if (act === 'back') show('title');
    else if (act === 'start') h.onStart(setupMode, selected, setupMode === 'trial' && vsFor(selected) === 'them' ? save.challenge(selected) : null);
    else if (act === 'send') shareSend(current === 'pause' ? '#pause-note' : '#challenge-note');
    else if (act === 'name-save') saveName($('#name-input'));
    else if (act === 'paste') pasteChallenge();
    else if (act === 'paste-go') h.onChallengeText($('#paste-input').value);
    else if (act === 'challenge-go' && challengeShown) {
      const c = challengeShown.c;
      setupMode = 'trial';
      selected = c.track;
      save.settings.lastTrack = c.track;
      vsChoice[c.track] = 'them';
      h.onStart('trial', c.track, c);
    } else if (act === 'challenge-later') show('title');
    else if (act === 'challenge-copy' && challengeShown && challengeShown.link) {
      const done = (ok) => note('#challenge-copy-note', ok ? 'Copied. Now open the game from your home screen: Time trial → Paste a challenge.' : 'Press and hold the link in your message, tap Copy, then open the game from your home screen.');
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(challengeShown.link).then(() => done(true), () => done(false));
      else done(false);
    }
    else if (act === 'resume') h.onResume();
    else if (act === 'restart') h.onRestart();
    else if (act === 'quit') h.onQuit();
    else if (act === 'again') h.onAgain();
    else if (act === 'tracks') h.onTracks(setupMode);
    else if (act === 'track-prev') stepTrack(-1);
    else if (act === 'track-next') stepTrack(1);
    else if (act === 'reset') {
      const b = $('#btn-reset span');
      if (Date.now() - resetArmed < 3000) {
        save.resetRecords();
        b.textContent = 'Records erased';
        resetArmed = 0;
      } else {
        resetArmed = Date.now();
        b.textContent = 'Tap again to erase';
        setTimeout(() => {
          if (Date.now() - resetArmed >= 3000) b.textContent = 'Erase records';
        }, 3100);
      }
    }
  });

  root.addEventListener('keydown', (e) => {
    if (e.target.tagName !== 'INPUT' || (e.code !== 'Enter' && e.code !== 'NumpadEnter')) return;
    e.preventDefault();
    if (e.target.id === 'name-input') saveName(e.target);
    else if (e.target.id === 'paste-input') h.onChallengeText(e.target.value);
    else e.target.blur();
  });
  root.addEventListener('change', (e) => {
    if (e.target.id !== 'settings-name') return;
    save.settings.name = cleanName(e.target.value);
    e.target.value = save.settings.name;
    save.write();
  });

  window.addEventListener('keydown', (e) => {
    if (!current) return;
    if (e.target && e.target.tagName === 'INPUT') return; // typing
    if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      const btn = screens[current].querySelector('[data-primary]');
      if (btn && document.activeElement === document.body) {
        e.preventDefault();
        btn.click();
      }
    } else if (e.code === 'Escape' && current === 'circuit') {
      if (circuitKind === 'career') openCareer();
      else openSeason();
    } else if (e.code === 'Escape' && (current === 'setup' || current === 'settings' || current === 'team' || current === 'season')) {
      show('title');
    } else if (current === 'setup' && (e.code === 'ArrowDown' || e.code === 'ArrowUp')) {
      if (document.activeElement && document.activeElement.id === 'track-select') return; // the dropdown handles its own keys
      e.preventDefault();
      stepTrack(e.code === 'ArrowDown' ? 1 : -1);
    }
  });

  function setPauseInfo(textContent) {
    $('#pause-event').textContent = textContent || '';
  }

  return {
    show,
    hideAll,
    setPauseInfo,
    setLiveCaption,
    get covers() {
      return PAGES.has(current);
    },
    openSetup,
    openTeam,
    openSeason,
    showResults,
    showReport,
    showWinter,
    openCircuit,
    openCareer,
    showQuali,
    showChallenge,
    pauseSend,
    get current() {
      return current;
    },
    get selected() {
      return selected;
    },
  };
}
