# Lights Out

Top-down arcade Formula racing that runs in the browser and installs to a phone's home screen. Plain HTML, CSS and JavaScript: no build step, so it runs on GitHub Pages as-is.

## What's in it

- **The 2026 grid:** 22 drivers in 11 teams, in their 2026 colours with real driver codes (NOR, PIA, VER, LEC, HAM…). Pick a team and whose seat you take: you race as **YOU**, the other driver is your teammate, and the other 20 are rivals. On the timing tower and the phone HUD your teammate is marked in yellow.
- **Cars and drivers:** every team's car has its own engine (top speed), aero (grip in fast corners) and reliability, shown as bars on the team cards, and you drive your team's car: a McLaren or Mercedes seat is the quickest, an Audi or Cadillac seat about 5% a lap slower on normal (3% on hard, where the field is closer). Each driver has their own skill on top: Verstappen gets a lot more out of a Red Bull than Hadjar, Norris and Piastri are close. With Arcade off a less reliable car can also suffer an engine failure (about 8% over 12 laps for the least reliable, 1% for the best). Time trial is one standard car, so lap records and challenges compare.
- **25 real circuits**, built from GPS centre lines: the 2026 calendar plus Malaysia (Sepang). Street circuits have walls close to the track, Suzuka has its bridge, and each circuit has its own look (night races in Singapore, Las Vegas and Jeddah, dunes at Zandvoort, forest at Spa and Monza, water round Montréal).
- **Season:** the whole calendar as a championship with a Drivers' and a Constructors' table, F1 points for the top ten (25-18-15-12-10-8-6-4-2-1). Every round is a weekend: qualifying sets the grid, then the race. Choose laps per race (5, 8 or 12), rival difficulty and Arcade on or off; standings are kept on the device until the season ends. The cars develop through the season, differently every time: a team can be quicker or slower than expected over the winter, bring upgrades (some don't work), start unreliable and sort it out, and react to its results in its own way (fight back or lose its way when behind, keep pushing or stall when ahead). The field's average stays the same, so the levels stay as hard; what changes is who's ahead. The season screen's Cars tab ranks the cars, shows how far each has come since round 1 and the news, and this round's news shows above the standings (your own team develops like the others).
- **Career:** start as a newcomer with offers from three of the slowest teams, taking the seat of their weaker driver, so your teammate is the one to beat. Every race the team sets a target (a finishing place that suits its car, and beating your teammate); meeting them builds your reputation (out of 100), missing them costs it, podiums and wins count extra. At the end of each year the teams make offers that match your reputation (the three best cars want 75 or more, the next four 45), and your own team keeps you if you met at least half its targets. Each year is a full season with its own car development, and the cars carry half of last year's development into the winter. The Career screen shows this race's target, the standings, the cars and your career so far; saved apart from a championship season. The other drivers live in the career too: each has a rating out of 100, an age and a contract. Every winter young drivers improve, older ones fade, beating your teammate helps, and a few retire; when you sign somewhere the seats move down the grid (the driver you replace looks for a seat, teams with a driver out of contract may sign someone better, rookies fill what's left). After every race a page of *The Pit Wall* tells the story (headline, your race, the paddock: winners, retirements, upgrades, who's asking about you) beside your team's debrief (targets, reputation, the car, the championship), and the winter edition shows how the seats moved. There's no rivals level to pick in a career: the field finds its own level from your results.
- A single **race** on any circuit (5, 8 or 12 laps), or a solo **time trial** against your own ghost. A single race is a weekend too: qualifying first (out-lap, one flying lap) sets your place on the grid, and Restart replays the same session or the race from the same grid. Switch Qualifying off in the race setup to start in the middle of the grid straight away.
- **Challenges:** send your best time-trial lap on a circuit to someone as a link (Time trial → Send your lap; the first time it asks your name). They open it and race your lap as a ghost in your team's colours, with your name over it and the timer showing the gap to your lap, then send theirs back. No accounts or server: the whole lap travels in the link (about 2,000–2,700 characters). The last lap someone sent you on each circuit is kept: Time trial → Race against shows it. On an iPhone a link opens in Safari, which keeps its own records apart from the game on the home screen, so the challenge card offers Copy, and Time trial → Paste a challenge opens it in the home-screen game.
- Arcade handling: drifting, a strong slipstream, overtake mode, start-light launches, bumping, tyre smoke, dust off the road, skid marks, sparks and synthesised engine sounds.
- **The look:** every menu is a piece of paper, in a few flat colours: an opening poster (six colour ribbons with a car at the head of each; the five lights come on and go out, the ribbons shoot up the page), the home menu as a contents page beside the live race framed like a figure in a book, each circuit as an engineer's plate (its real shape, corners numbered with the slowest speed through each on the racing line, how much of a lap is flat out), and results as a timing sheet. In a season or career every weekend opens on its circuit: the plate with the corners named (La Source, Eau Rouge, Parabolica...; on a big screen the names are on the drawing), their speeds, and what the weekend is.
- Music: an original hip-hop beat behind the menus (hard drums, an 808, a dusty electric-piano loop and a bell hook, all made in the browser, no files); when you cross the line the hook kicks in and the cars carry on quietly underneath.
- Lap records, ghosts, best finishes and race stats are saved on the device (browser `localStorage`).
- Works offline once it has been opened online.

### Controls

| | Keyboard | Phone | Controller |
|---|---|---|---|
| Gas | ↑ or W | GAS (top button) | RT or A |
| Brake | ↓, S or Space | BRAKE (bottom button) | LT, B or X |
| Steer | ← → or A D | ‹ and › | left stick or d-pad |
| Pause | Esc or P | ❚❚ in the top corner | Start |

On a phone the game is played sideways; held upright, it asks you to turn the phone (and pauses a race). An installed home-screen app on Android opens in landscape by itself. The controls are buttons, like the arrow keys on a computer: ‹ and › under one thumb, GAS above BRAKE under the other. A thumb can rock from one button to its neighbour without lifting; the gap between GAS and BRAKE, or lifting off, is coasting. Each half of the screen belongs to one pair of buttons, so a thumb doesn't need to land exactly. Settings → Phone layout puts steering under the left thumb (default) or the right.

To keep a phone cool the game draws at 1.5 pixels per point there (2 on a computer), races at an even 60 frames a second at most (every other frame on a 120 Hz screen), about 30 behind the menus and nothing new while paused. On a phone the circuit itself (ground, run-off, barriers, road, kerbs, pit lane, boards, scenery) is drawn once into tiles and reused, each car is drawn from a ready-made picture, the minimap's outline is drawn once and smoke is drawn from ready-made discs, so a frame takes a fraction of the work. Settings → Battery saver draws a little less sharp, with less smoke and dust. With sound off the audio is switched off altogether. The pause screen shows how many frames a second the game was drawing and the screen's own rate.

With the phone sideways the middle of the screen stays clear for the road: position, lap times, gaps and messages sit in the column above the steering controls, the speed sits right next to GAS, the map sits next to the pause button above the pedals, and only the start lights appear in the middle.

- **Drift:** while turning at speed, press and hold brake. The car slides round the corner on a much tighter line without losing much speed (steer into it to turn tighter still), with tyre smoke and speed lines; let go of brake to grip again. A DRIFTING! tag under your car fills up the longer you hold it: white, blue, orange, purple. On a phone, rock your pedal thumb from GAS down to BRAKE and back up.
- **Your car:** on the grid and through the start a pulsing ring with a YOU tag marks your car; after that it's the one the camera follows.
- **Launch:** wait for the five red lights to go out, then hit the gas. React within 0.3 s for a perfect start and a launch boost (within 0.5 s, a smaller one). Hold the gas too early and you spin the wheels.
- **Slipstream:** on a straight at speed, up to about eight car lengths behind another car and lined up with it, you're in its tow after a moment: extra pull and up to 24% more top speed, shown by a SLIPSTREAM! tag under your car, light-blue speed lines and air streaming past. Pull out and pass. Not in corners or chicanes.
- **Tyres & damage (races):** every car starts at 100%. A lap of normal driving uses about 10% of a set of tyres, so the length of the race decides the strategy: over 5 laps one stop is easy, over 12 laps one stop means a stint of 6 laps or more down to 40% and below (with Arcade off, puncture country), and two stops keep the tyres fresher at the cost of another stop; drifting wears them faster, running off the road much faster. Hits with walls or cars (beyond a light scrape) damage the car. Both cost top speed and pull: worn tyres hardly at first, more and more below about half, and damage more and more as it builds up; a badly damaged car smokes. TYRES and CAR next to your speed show where you are (green, yellow, orange, red); CAR flashes when you take a hit, and the results show how you finished. The computer cars wear and get damaged by the same rules. Off in time trials; can be turned off in Settings.
- **Pit stop (races):** everyone has to stop once (from the end of lap 1, with at least most of a lap to go). The pit lane runs beside the start straight; a blue PIT board and a dashed line on the road mark the entry, and a PIT ENTRY card shows which side to keep to. Run your car over the dashed line at the entry and it turns in and drives itself at the speed limit to your team's box. There you play the stop, in rhythm, while the race carries on: four wheel guns, one go each (tap GAS or BRAKE, or press ↑, as the marker crosses the green; the green is always in the same place, so the wheels come on a steady beat: green and the next wheel starts straight away, just outside costs 0.3 s, a miss or no tap jams the gun for 0.9 s), then the release light (press on green and you're off; press or hold the gas early and you go just after it turns green, so there's nothing to lose by being ready). The light waits for a gap in the cars coming down the lane, but not for long: held up for a second, you take the next gap and the car coming down the lane waits behind your box until you're out (every car gets the same treatment). Waiting never helps, so four greens always make a quick stop: 2.4–3.0 s. On normal the computer crews take 3.0–4.0 s, the same as a good stop of yours on a phone (easy crews are slower, hard ones quicker). It works the same with other players on track, so it's ready for multiplayer. The stop is called GREAT when it beats a typical crew; time held for traffic or waiting for a new front wing is shown and doesn't count against that. The whole stop costs about 8 seconds, and the results show your stop next to the field's average. You leave with fresh tyres and a repaired car; a damaged car also gets a new front wing, which takes longer the worse the damage. The computer cars pick a strategy: one stop around halfway (in long races spread wider, so some run a long last stint) or, in races of 8 laps or more, sometimes two; about half of them come in early when their tyres get worn, the others push on (with Arcade off that's where punctures happen: about one a race over 12 laps). Badly damaged or punctured cars come straight in, and teammates stop on different laps so they don't queue for the same box. The PIT readout next to your speed says DUE until you've stopped, BOX NOW on your last chance, then a tick and your time. On your last chance a big yellow BOX THIS LAP banner stays up all lap (with a double beep), and as the entry comes up a large card says which side to keep to while yellow arrows on the road lead you into the pit lane. Skip it and you get 20 seconds added at the finish. Off with tyres & damage off.
- **Qualifying (season):** every round starts with it. Your car waits in your team's garage; on green it drives itself down the pit lane, and from the exit you drive an out-lap to get up to speed, then one flying lap. The timer shows the pole time to beat, and on the flying lap your gap to pole at each timing point, with the pole lap itself driving ahead of you as a see-through ghost in its team's colours (tagged POLE · and the driver); the board on the left fills with the other drivers' times during your out-lap, with you placed where your lap would put you right now (LIVE), and the big number is that provisional place. Your lap sets your grid slot; the others' laps are simulated with the same cars and drivers as the race (alone on the road, at their pace for the weekend), pushing harder than in the race, the way they chase you when you lead: on easy a decent lap takes pole, on normal a strong one fights for it, on hard the field is within about a second and one mistake costs a lot of places. Restart in the pause menu replays the session against the same times. Once you've qualified, the season screen offers the race from your grid slot (also after quitting to the menu), Restart in the race keeps the grid, and the results show where you started and how many places you gained.
- **Contact:** rubbing is fine. Run into someone's gearbox and you take the knock, not them; the computer cars lift off rather than push you along.
- **Corners:** long bends are flat out; quicker ones need a lift off the gas (coasting scrubs off speed); hairpins and hard corners need proper braking; chicanes need a big stop. The yellow-and-black sausage kerbs in a chicane are solid, so it can't be cut.
- **Corner calls:** a card under the timer calls the next corner you need to slow for: LEFT/RIGHT (a lift), HARD LEFT/RIGHT (brake), HAIRPIN or CHICANE, with a bar running down to where to slow; at the braking point it flashes BRAKE! with a beep.
- **Braking boards:** 3-2-1 boards on both sides of the road count down to every big stop; brake at the red **1** (that's for the speed you'd arrive with, with a little in hand). Calls and boards can be turned off in Settings → Corner hints.
- **Barriers:** a light scrape costs little; using a wall as a brake costs a lot of speed and makes the engine stutter for a moment, so it's slower than braking.
- **Timing tower:** you and the cars right ahead of and behind you get big rows with the gap to you (▲ ahead, ▼ behind); the rest of the order is smaller, with gaps to the leader. On the map your car is the white arrow in a red halo.
- **Overtake mode:** like Formula 1's from 2026. Just before each of the circuit's two longest straights there's a detection point: a car within one second of the car ahead there gets 10% more engine power for six seconds, enough to close up and have a go down the straight. Pass, and the car you passed is the one within a second next time, so it's theirs. Every car gets it, you included, from lap 2. An OVERTAKE tag under your car shows yours; a green OT next to a name shows a rival's, and a message tells you when the car right behind you has it.
- **Leading:** once you're out in front, the cars behind chase: the further you pull away, the harder they push (on hard more so, and even right behind you), and up close they use your slipstream and overtake mode. A lead has to be kept, not just built.
- **Rivals:** easy, normal or hard. The computer cars can't drift, so on normal and hard they make up for it with more grip in fast corners (like downforce: none in chicanes and hairpins) and, on hard, a little more engine. On a straight you're close to even, so overtake mode and a tow get you past; the fight is in the fast corners, where you can drift and they can't. On hard the field is closer together and they chase harder; their laps at the front are about 3% quicker than on normal.
- **Arcade:** on or off, next to Rivals (and in time trial and the season setup). On is everything above. Off: no drifting, a perfect start gives only the small boost (a good one none), and braking takes about a third longer (braking at the 1 board still gets you round, with almost nothing to spare). The rivals get their own pace for each level with Arcade off: they have your engine (a little less on easy and normal) and more grip in fast corners, and they don't push harder in qualifying. Hard with Arcade off is the toughest: their pole is only about 4% slower than a flawless lap without drifting. With nobody drifting, no circuit is much easier than another. Lap records and ghosts are kept apart for each side of the switch, and a challenge link races on the side it was set on. With Arcade off things can also break (with tyres & damage on): below 40% tyres there's a warning (TYRES CRITICAL · BOX), then a growing chance of a puncture, and you limp at about 40% speed until you pit; below 40% car (CAR DAMAGED · BOX TO REPAIR) the car can give up: STOP THE CAR, out of the race (DNF, no points). The rivals run the same risks; a retired car fades and the others drive through it.

Settings: sound, music, camera (Chase rotates with the car; Fixed keeps north up), corner hints (calls and boards), tyres & damage, phone layout (steer left or right), battery saver, auto-gas for phones, and erasing saved records.

## Put it on GitHub Pages

1. Create a new repository, for example `lights-out`.
2. Upload or push everything in this folder to the `main` branch.
3. In the repository go to **Settings → Pages**, set *Source* to **Deploy from a branch**, pick `main` and `/ (root)`, and save.
4. After a minute it's live at `https://<your-username>.github.io/lights-out/`. If your website already uses a custom domain on GitHub Pages, it also appears at `https://<your-domain>/lights-out/`.
5. Link to it from your website: `<a href="/lights-out/">Lights Out</a>`.

### Add it to a phone's home screen

- **iPhone:** open the link in Safari → Share → **Add to Home Screen**.
- **Android:** open the link in Chrome → menu → **Add to Home screen** (or **Install app**).

It opens full-screen with its own icon. Records stay on that phone.

### Publishing updates

Push to `main` and GitHub Pages redeploys. The game loads the newest files whenever it's opened online. For each release, bump the version in three places together: `CACHE` in `sw.js`, `BUILD` in `js/main.js` and `--build` in `css/style.css`. If a phone ever ends up with files from two versions, the game notices and reloads itself once. When you add or rename files, also list them in `sw.js` so the offline copy stays complete.

## Run it locally

The game uses JavaScript modules, so it needs a local web server (opening `index.html` directly won't work):

```bash
python3 -m http.server 8642
```

Then open http://localhost:8642.

## How the code is laid out

| File | What it does |
|---|---|
| `index.html` | Page, touch buttons, home-screen app tags |
| `css/style.css` | Menus, buttons, touch controls |
| `js/main.js` | Boot, game loop, screen flow, saving results |
| `js/race.js` | A session: start lights, laps, positions, collisions, slipstream, ghosts, results |
| `js/pit.js` | Pit stops: the required stop, driving the pit lane, the stop you play, computer crews |
| `js/challenge.js` | Challenges: your best time-trial lap packed into a link, and back again |
| `js/quali.js` | Qualifying: the computer drivers' laps, simulated in the background, and its tuning |
| `js/car.js` | Car physics (grip, drift, boost, barriers) and the car drawing |
| `js/ai.js` | Computer drivers: following the racing line, braking points, overtaking, recovery |
| `js/track.js` | Circuit geometry, chicanes, racing line and corner speeds, braking boards, kerbs, pit lane and garages, scenery, minimap |
| `js/data/tracks.js` | The circuits, their looks and the season calendar |
| `js/data/circuits/` | Each real circuit as game coordinates |
| `js/season.js` | Championship: points, standings, rounds, car development |
| `js/career.js` | Career: offers, targets, reputation, the drivers (ratings, ages, contracts) and the winter market |
| `js/data/teams.js` | The 11 teams and 22 drivers: names, codes, colours, AI pace |
| `js/hud.js` | On-screen race information |
| `js/ui.js` | Menu screens |
| `js/input.js` | Keyboard, touch and controller input |
| `js/audio.js` | Synthesised engine, tyres, impacts and beeps |
| `js/poster.js` | The opening poster: colour ribbons and LIGHTS OUT in SVG and HTML, the start played with the Web Animations API |
| `js/plate.js` | Drawings for the menus: a circuit as a plate or a small map, a car seen from above |
| `js/story.js` | The career's paper: the page after each race and the winter edition, written from what the game knows |
| `js/data/plates.js` | Every circuit as a drawing (made by `tools/plates.mjs`) |
| `js/data/corners.js` | The real names of the corners, where the game's corner matches the real one |
| `js/music.js` | The music: an original hip-hop beat, its sounds recorded once in the browser and played back from the game loop |
| `js/tiles.js` | Phones: the circuit drawn once into tiles and reused every frame |
| `js/storage.js` | Everything saved on the device |
| `sw.js`, `manifest.webmanifest`, `icons/` | Home-screen app and offline support |

Developer extras:

- `tools/track-preview.html` draws every circuit with its racing line coloured by the speed the car can carry, the stops that get braking boards, and every corner numbered with its slowest speed (`?ids=monaco,spa` for just a few).
- `tools/chicanes.html` shows a close-up of every chicane as drawn in the game.
- `tools/trouble.html` shows a close-up of every crowded spot as drawn in the game: hairpins tighter than the kerbs are wide (edge lines, kerbs and barriers are drawn with their folds cut out, so the inside comes to a clean point, except a barrier fold a car can actually drive into: that stays drawn, see `tools/walls.mjs`) and stretches running side by side (they share one barrier, and there's no kerb against a barrier right at the edge). `?ids=baku,monaco`, `?kind=pin` or `?kind=side`.
- `tools/snapshot.html` sets up moments in a race (a corner call, BRAKE!, slipstream, a drift, off the road, hard braking, the pit entry, the stop, the release, a car waiting to let you out of your box, the last chance to stop, and qualifying: the garage, the pit lane, the out-lap, the flying lap, the end of the lap) and draws one frame of each with the game's own code (`?w=740&h=360` for a phone held sideways, `?zoom=2` to look closer, `?only=monza,monaco` for the pit and qualifying scenes, `?calls` for every corner call card).
- `tools/sim-races.mjs` and `tools/sim-calls.mjs` run races without a browser for tuning (`node tools/sim-races.mjs all 3`: finishes, lap times, wall hits, tyres and damage, pit stops; `node tools/sim-calls.mjs monza`: when each corner call and BRAKE! comes).
- `tools/perf.html` draws race frames at phone size on the CPU (the way a phone's canvas works) and shows, per circuit, what a frame costs layer by layer and how many drawing calls it makes, the old way against the phone way (`?ids=monza,monaco`, `?w=852&h=393&dpr=1.5`).
- `tools/sim-stops.mjs` plays the pit stop as a few kinds of player (perfect, sharp, good on a phone, typical, casual) and prints their times standing in the box next to the computer crews' for each difficulty: the check for `AI_STOP`.
- `tools/walls.mjs` drives test cars off the road all round every circuit (both sides, four angles, with the game's own car and barrier code) and lists every place a car is stopped by a barrier that isn't drawn there, and any way across onto another stretch of road: the check for invisible walls (`node tools/walls.mjs`, `node tools/walls.mjs shanghai -v` for one circuit in detail).
- `tools/sim-pace.mjs` measures the computer drivers' pace on every circuit, the same every run (seeded): their qualifying laps alone on the road and a race's lap times and wall hits (`node tools/sim-pace.mjs hard all > before.txt`, then after a change `node tools/sim-pace.mjs hard all 3 --vs before.txt` for the % change per circuit; `SET=power=1.03,grip=1.15` tries other `DIFFICULTY` values): the check for `DIFFICULTY` and `DOWNFORCE`.
- `tools/sim-pitlane.mjs` runs races and looks at the pit lane when it's busy (`node tools/sim-pitlane.mjs all 3`, add `4 normal same` for 4 races each with the whole field planning to stop on the same lap): how long cars wait in their box for a gap, time in the lane, cars standing still in the lane: the check for `PIT_RELEASE`.
- `tools/sim-quali.mjs` runs qualifying without a browser (`node tools/sim-quali.mjs all normal 0.88,0.95`: pole, P10 and last time of the computer drivers, and where a bot driving your car at those paces qualifies; add `race` to race from that grid). The bot drifts, which the computer drivers don't, so it's quicker than they are at the same pace.
- `tools/convert-circuit.mjs` turns a GeoJSON centre line into a circuit file (see below).
- `tools/plates.mjs` makes `js/data/plates.js`, the circuit drawings for the menus (run it again after changing a circuit's shape).
- Add `?nopause` to the URL to stop the game pausing when the tab is hidden (for automated testing), and `?noposter` to skip the opening poster.
- `window.lightsOut` in the browser console gives access to the game state.

## Adding a real circuit

The circuits come from the [bacinger/f1-circuits](https://github.com/bacinger/f1-circuits) GeoJSON centre lines (MIT licence).

```bash
node tools/convert-circuit.mjs path/to/xx-1234.geojson js/data/circuits/name.js NAME '{}'
```

Options (JSON): `reverse` if the file runs the wrong way round, `startShift` (metres) to move the start line, `scale` (px per metre), `rMinPx` (tightest corner, default 144 px). The tool converts GPS to metres, puts a point every 20 m, smooths, rounds off very tight corners and scales so laps last roughly 30–40 seconds. Then add a line to `REAL` and the id to `CALENDAR` in `js/data/tracks.js`, list the file in `sw.js`, and run `node tools/plates.mjs` so the menus have its drawing.

The game handles the rest: where two parts of a circuit run closer than the (extra-wide) road allows, it pushes them apart and puts a shared barrier halfway between them; while you drive past, the road beside yours is dimmed. Where a circuit crosses itself (Suzuka) it builds a bridge, with the later part of the lap on top.

The road is drawn about three times wider than a real one (so cars can race side by side on a phone), which flattens real chicanes into wiggles you could drive straight through. So each circuit lists its chicanes in `js/data/tracks.js` (`chicanes: [{ at: lap fraction, kind: 'slow' | 'medium' | 'fast' }]`): the game rebuilds each one as a sharp Z at game scale and puts sausage kerbs on the inside of both turns (`rebuild: false` keeps the real shape and only adds kerbs). Circuits whose chicanes were rebuilt have `layout: 2`, which clears lap records set on the old shape.

Each circuit gets a pit lane beside its start straight, on the inside of the lap where there's room (Monaco, Spa and Miami have it on the outside): the game looks for a stretch with no other part of the circuit close by and no tight bend where the lane leaves or rejoins the road, as near the line as it can. `pit: { side: 1 | -1, shift: px }` on a circuit in `js/data/tracks.js` overrides the side or moves it along. `aiCorner` (Monaco) makes the computer cars take the circuit's corners that much faster (their edge is fast-corner grip, which a circuit of slow corners hardly uses). `amplify: [{ from, to, k }]` makes the bends over a stretch of the lap (lap fractions) k times sharper, for fast S-bends the wide road flattens into kinks you never lift for, and `walls: [{ from, to, runoff }]` brings the barriers in over a stretch (both on Jeddah's esses).

The racing line is an elastic band pulled as straight as the road allows (it uses the inside of tight corners like a player can). The AI drives it, and the braking boards come from the speeds along it, so they match what the car can really do.

Tuning knobs live at the top of their files: `WALL`, `LIFT`, `SLIP_TOP`/`SLIP_ACC`, `DRIFT`, `WEAR` and `DOWNFORCE` in `js/car.js` (what barrier hits cost; how much a lift off the gas slows you; what a full slipstream gives; how drifts start, turn and end; how fast tyres wear, what hits cost and how much both slow you; from what speed the computer cars' extra grip works), `LINE`, `CHICANE`, `HINTS`, `CALLS` and `PIT` in `js/track.js` (racing line clearances, chicane shapes and kerbs, braking boards, corner calls, pit lane size and entry), `PIT_DRIVE`, `PIT_RULE`, `PIT_RELEASE`, `PIT_GAME` and `AI_STOP` in `js/pit.js` (pit lane speed limit, when a stop counts and the penalty for skipping it, when a car may leave its box, the stop you play, computer stop times), `PIT_GAME` also sets the beat of the wheel guns and what a sloppy or missed wheel costs; `QUALI` in `js/quali.js` (qualifying pace against race pace, how much the computer laps vary, when their times come up), `AI_KERB` in `js/ai.js`, `DIFFICULTY` (AI corner pace, engine power and fast-corner grip, and how hard they chase a leader), `OVERTAKE` (overtake mode: the gap, the extra power and how long it lasts), `SLIPSTREAM` (tow range, only on straights at speed) and `REAR_END` (who takes the knock in a nose-to-tail hit) in `js/race.js`; `CAREER` (reputation, who offers what) and `DRIVERS` (how ratings change each winter, retirements, how the market moves) in `js/career.js`.

## Roadmap

1. ~~Arcade racer, one player, saved on the device~~
2. ~~Real teams and drivers to pick from~~
3. ~~Real circuits and a season mode~~, ~~qualifying~~
4. ~~Tyre wear and damage~~, ~~pit stops as a mini-game~~; next: tyre strategy, weather
5. Team management: driver development, junior teams, car development
6. Online: ~~ghost races between two players~~ (challenge links), then live racing in the same room

The next stretch is planned step by step in [ROADMAP.md](ROADMAP.md): an Arcade switch (drifting, big launch boost and instant brakes on or off), qualifying for single races, tyres and cars that can fail, team cars that develop through a season, a career that starts at the back of the grid, and running your team.
