# Touge Drift 峠

Top-down pixel drift racer on Japanese mountain passes: eighteen Japanese and American cars, fourteen courses in three difficulties. Plain HTML, canvas and ES modules, no runtime dependencies.

```bash
npm start
```

Open the printed address. Phones on the same Wi-Fi can use the second one. Any static host works; on HTTPS it installs to a phone's home screen and plays offline.

| | Controller | Keyboard, left | Keyboard, right | Touch |
|---|---|---|---|---|
| Steer | Left stick / D-pad | A D | ← → | Joystick at the left edge, or tilt the phone |
| Gas | RT / A | W | ↑ | Automatic (or a button) |
| Brake, reverse | LT / X | S | ↓ | Hold the handbrake at a standstill to reverse |
| Handbrake | B / LB / RB | Space | Enter | Red lever button |
| Nitrous | Y | E | . | Bottle button |
| Pause | Start | Esc | P | Ⅱ |

Up to four players on one screen on a computer (phones and tablets are single player for now): in the garage, each controller or keyboard half that presses its confirm button gets a card.

**Full screen** is on by default and starts with the first tap, click or key, because browsers do not allow it sooner. iPhone browsers do not offer it to web pages; adding the game to the Home Screen does the same.

**Tilt steering** (button in a race, on the title and in the pause menu) steers by tipping the phone like a wheel. While it is on, the joystick is off. It needs https and, on iPhone, motion access; without a sensor the joystick stays. `FULL` in `js/tilt.js` is the angle for full lock.

## Tuner shop, rivals and records

- Every drift point scored in a finished event is money in the tuner shop. Upgrades belong to the car, on that device. Parts, prices and effects are in `js/tuner.js`.
- **Career** runs through all fourteen courses in order. A top-three finish against five rivals opens the next stage and pays prize money (`prize()` in `js/tuner.js`).
- `rivals(k)` in `js/tuner.js` sets the rivals for each course, in career and quick race: from stage to stage they drive harder, bring faster and better tuned cars, and get rougher (`agg`: passing sooner, blocking, leaning on the car beside them).
- Stock cars run below their potential, the fast ones most of all, and upgrades give it back (`c.pace` in `js/data.js`). `test/career.mjs` races every stage in stock and upgraded cars and fails if a stock car can still place late on, or a fully upgraded one cannot.
- **Progress** on the title screen (`js/progress.js`) lists everything there is to unlock, item by item, with a percentage of the total. Things not yet heard of show as `???`. Add new unlockables to `groupsOf()`; `test/progress.mjs` checks the count. The livery shop is the Liveries tab of the tuner shop.
- **Nitrous** (`NITRO`) is the last upgrade, for a car with every other part maxed. A shot gives a burst of power; fired while steering into the inside of a bend, the car hops the rail and cuts the corner (`jumpSpot()` in `js/physics.js`, checked by `test/nitro.mjs`).
- In career, Sport, Super and Hyper cars open at 60,000, 180,000 and 400,000 lifetime drift points (`UNLOCK`). Points spent in the shop still count, and quick races are open to every car. Tuning a faster car also costs more, and its level 2 and 3 parts go on sale after set career stages (`DEAR` and `GATE` in `js/tuner.js`).
- Spectators at the corners heckle the player, one bubble at a time. A bubble is fixed beside its spectator and goes up before the player gets there. With Crowd talk on aggressive they react to everything, the leader keeps taunting and the tC throws its own emotes at cars it passes (`EMOTES`); `test/talk.mjs` counts remarks per minute in each mode. The lines and the timing are in `js/crowd.js`; A line is not repeated until its whole list has been heard, across races and visits. "Crowd talk" in the settings is off, on (the default) or aggressive; off silences the spectators and every taunt and emote.
- Progress, upgrades and settings save by themselves in the browser, with a backup copy (`js/save.js`). "Save data" on the title screen makes a code that moves them to another device.
- Cars are grouped by make or by speed level (Street, Sport, Super, Hyper).
- Leaderboards (`js/records.js`): fastest times and drift scores per course, and total drift points per name. They are kept on the device and, when the game runs on its Worker, shared by all players (`worker/index.js`, stored in a Durable Object that the first deploy creates). A run is only sent once the player has entered a name. It carries the path driven (`js/trace.js`): the server only accepts a time if that path follows the course at a speed a car can reach. The game still runs in the player's browser and names have no password, so a determined cheat can post a made-up run.
- The gold ghost replays the best run on the board, by time or in drift attack by score, in every mode except career.
- Within the last stretch before the finish the S2000 catches a draft from the car ahead (`DRAFT` in `js/physics.js`) and has its own taunt for a pass there (`JUNIOR`).
- Tilt steering is remembered per player name.
- Remarks follow places changing hands: the crowd comments when the player's place changes, a pass brings one remark between the cars, and a new leader taunts once (`TAUNTS`, `HUSH`, `GAP` in `js/crowd.js`).


## Practice at Ebisu

**Practice** on the title screen, or **Practice while you wait** in an online room, opens free laps of Ebisu Minami (the South course, the "Drift Stadium") with six computer drifters. It is `EBISU` in `js/courses.js`, kept out of `COURSES` so the career, records and online courses are unaffected. The mode itself is in `js/practice.js`.

- Layout: the centreline and concrete wall come from map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Heights come from the open Terrain Tiles. It is drawn at the scale of the cars, 991 m round. The road width, the start line and the exact lip of the jump are estimates.
- Body kits: `KITS` in `tools/cars.mjs`. `node tools/genassets.mjs kits` redraws them, then run `node tools/shapes.mjs`.
- Team colours: `TEAMS` in `js/liveries.js`. They are never sold in the shop.
- The regulars run as one train of six (`crew` in `js/physics.js`), modelled on the overhead shot in GoPro's "Twelve Car Tandem Drift": one file on one line (`trail`), in to the kerb and then out wide. In `js/practice.js`, `GAPS` is the spacing in car lengths, `FAST` the pace and `LOOSE` how far they hang the tail out. It waits for nobody behind it.
- 1v1: two runs of one lap, leading and then chasing, each marked out of 100 (`judge` in `js/practice.js`). `LEVEL` sets how tough each driver is. Online rooms have free laps only.
- Chasing in a 1v1, the gas eases off by itself so the car does not run into the leader (`chaseGas` in `js/practice.js`). `test/chase.mjs` measures it.
- Gauges: `js/dials.js` lists each car's factory cluster and the ones on sale, `js/gauges.js` draws them. `test/dials.mjs` checks them.
- Wheels and tyres: `js/wheels.js` lists the wheels, smoke colours and big smoke, sold once the second career run has started (`save.run`). Wheels have three levels, opened by points earned on career stages from then on (`save.purse`, `LEVEL_AT`). Wheels are drawn over the finished car art in `js/assets.js`, from the wheel positions in `js/shapes.js`. `test/wheels.mjs` checks them.
- The practice train is a rubber band (`crew` in `js/physics.js`): `BAND` and `SOFT` set how hard it pulls, `GAPS` in `js/practice.js` the spacing. `test/elastic.mjs` checks that the gaps are even and nobody lunges.
- A player is a link in that chain wherever they drive into it (`links` and `LINKS` in `js/physics.js`): the car behind opens a gap for them, the cars ahead ease a little while the gap in front stretches, and when the player leads the train keeps the player's pace. A player who drops back is passed and the train closes up. In the chain the player gets a slipstream and the gas eases off behind the next car (`draft` and `DRAFT` in `js/practice.js`); laps done that way are marked TOWED and set no best. `test/chain.mjs` drives every place in the chain, `test/chaindrive.mjs` 0 to 3 different cars and drivers.
- Practice pays no drift points: `bank` and `finish` both refuse it. Only the best free lap is saved.

## Deploy to Cloudflare

`npm run build` writes the finished site to `dist/` (static files only). A built copy is committed, so the folder can be uploaded as it is. Edit the source, not `dist/`, and rebuild before committing.

- **From GitHub (Workers):** in the dashboard, create an application, import this repository and keep the default deploy command, `npx wrangler deploy`. `wrangler.jsonc` builds and uploads `dist/`. The Worker's name must be `drifto`, or change `name` to match.
- **Pages also works, without the shared records.** From GitHub: build command `npm run build`, output directory `dist`.
- **By hand:** drag the `dist` folder into a Pages direct upload, or run `npm run deploy` after `npx wrangler login`.

## Boss settings

**Settings, Advanced settings** opens a screen locked with a password, for the owner of the game. Its Guide tab explains every function and file format.

The password is a secret of the Worker and is never in this repository. Set it in the Cloudflare dashboard (Workers, `drifto`, Settings, Variables and Secrets, type Secret, name `BOSS_PASSWORD`) or with `npx wrangler secret put BOSS_PASSWORD`. Until it is set nobody can get in. Changing it signs everybody out. For `npx wrangler dev`, put it in `.dev.vars`, which git ignores. Pick a long one: the game is public, and five wrong tries in 15 minutes only slow a guesser down.

- **Leaderboards**, for everybody: delete a time or a score, rename or ban a name, clear a list, download a backup and restore it.
- **Mechanics**: dials around the standard setting (`MECH` in `js/mech.js`). "Try on this device" affects only that browser and keeps its runs off the leaderboards. "Publish" changes the game for everybody.
- **Cars**: a JSON file with a built-in car as its `base`, and optionally its own sprite sheets, PNG or WebP with a see-through background: race 1584 x 1056, garage 1632 x 864, podium 1600 x 896 (`ART` in `js/mods.js`). Runs in custom cars stay off the leaderboards, and online rooms use the base car.
- **Liveries**: one square PNG, WebP or JPEG, 512 x 512 is best, drawn over the template the screen offers. See-through parts show the player's paint.

`worker/boss.js` checks the password and every change on the server. `js/mods.js` holds the formats and is used by both sides, `js/mods-load.js` loads what is published and the trials, `js/boss.js` is the screen. Checked by `test/boss.mjs` and `test/mods.mjs`.

## Where things are

- `js/input.js` keyboard, controllers and the on-screen joystick. `js/tilt.js` tilt steering, checked by `test/tilt.mjs`.

- `js/data.js` cars and paints. `js/courses.js` courses, by difficulty. Add a course by adding control points; `npm test` checks it for overlaps and tight radii.
- `js/practice.js` Ebisu practice and 1v1 duels. `ONLINE` and `PRACTICE` set how early and how much the chaser's gas eases off; `tow` helps an online chaser who drops back. `test/duel.mjs` measures it.
- `js/physics.js` drift model, stability gyro and lane assist, scoring, computer drivers. Runs at a fixed 120 Hz, no DOM. `KICK` is the extra angle the handbrake gives, scaled by the player's Handbrake slider (`bite`: 4 is what rivals have, 7 the default). `SLICK`, `SLIDE`, `HOOK` and `RATE` at the top set how the slide feels and `HELP` how much the slide stability aids help a player with traction control off; `TRACK` is how much the car follows the road by itself in each mode, `CARVE` the extra turn it gives for the player's own steering and `GUARD` the help near the rails; `TCS` holds the rest of the Balanced and Aggressive modes (`node test/tcs.mjs` drives all three); `drive()` runs the rivals as a drift train, with `GAP` setting how closely they follow and `HOLD` how much pace a car gives up before it unhooks. `ai.tie` is the pull of the chain, near nothing on straights and full in sweepers and hairpins; Rivals never drive below their own pace for another car: they pick a free lane (`LOOK`, `CLEAR`), settle level with the car they follow (`SIDE`, `LEVEL`) and push to keep up with the leader (`CHASE`, `KEEP`) (`node test/side.mjs`); `AWAY` and `PUNCH` spread the field out at the start (`node test/start.mjs`) and `BUMP` is the speed a bump costs. `PASS` is the extra pace a rival needs before it pulls out to overtake, mid-slide included, and `CATCH` the most that a car far behind is helped.
- `js/dims.js` holds each car's real size in mm; sprites, collisions, skid marks and lights all follow it. Sizes are measured against the AE86: `SPREAD` sets how much of the real difference shows (0 = all AE86-sized, 1 = strictly to scale) and `WIDE` the stance; rerun `node tools/genassets.mjs cars` after changing either.
- Online rooms: `worker/room.js` is one room (seats, host, ready, shared start, results) and runs as the `Room` Durable Object in `worker/index.js`. `js/net.js` is the browser's line to it. `js/netcode.js` packs a car into 48 bytes, 20 times a second, and carries the other cars forward to where they are now. Every device drives only its own car, contact included. `test/room.mjs` checks the room, `test/net.mjs` how closely two devices agree on delayed lines. A room holds up to six (`SEATS`). `worker/hub.js` is the list of who is online: it runs as the `Lounge` Durable Object, `js/hub.js` is the browser's line to it, rooms report who is in them, and it passes on invites to people who switched on **Available for races** (`test/hub.mjs`). With upgrades on, the grid goes from fewest upgrades to most. Rooms need the Worker (`npx wrangler dev`), not just the static server.
- `js/camera.js` look-ahead camera that leans slightly toward a sliding chain (`FOCUS`); `test/camera.mjs` checks it.
- `test/pass.mjs` counts passes between rivals and how many happen mid-slide.
- `test/partner.mjs` measures how well a rival stays linked to a human player.
- `test/tandem.mjs` measures how much of the field drifts linked in one chain and fails if it drops.
- `js/track.js`, `js/world.js` centreline to terrain fields, then painted per pixel into 512 px chunks.
- `js/render.js` viewports, lighting, weather, HUD. `js/audio.js` engines, tyres and the revs in the garage. the last upgrade is a wastegate or turbo kit (`BOOST` in `js/tuner.js`) with a choice of sounds (`SOUNDS` in `js/turbo.js`); `js/audio.js` `MIX` holds the balance of engine, tyres and turbo (`test/mix.mjs` measures it); `js/tyres.js` a slide on dry tarmac, from a real skid in `assets/tyres` (sources and licence beside it), its pitch and surges shaped as measured in a drift recording (`test/tyres.mjs`); `js/turbo.js` blow-off valves and turbo flutter, one entry per turbo car, synthesised to match measurements of real recordings; `test/turbo.mjs` checks them. `js/music.js` the songs: chords, drums and melodies as text, one entry per song.
- **Special Thanks** to Meenic for [Firing Order](https://github.com/Meenic/firing-order), which simulates the engine sounds live (MIT, `engine/firing-order/`). `engine/touge.cpp` describes each car's engine; `node tools/engine.mjs` rebuilds `assets/engine/` (needs Emscripten). Phones and 3-4 player games use the half-rate build, and a browser that can't run it, or can't keep up, plays loops recorded from it (`assets/engine/loops/`, made by `node tools/engine-loops.mjs`).
- In split screen and online races a player with far fewer upgrades than the best tuned one gets a slight pull when behind (`handicap`, `PULL` and `FAIR`, and for online rooms the stronger `ROOM` with its draft, in `js/physics.js`; `test/handicap.mjs`).
- The demo is filmed by a drone (`drone` in `js/camera.js`): `SHOTS` lists its moves.
- **Wheel names** are trademarks of their respective owners, used only to identify the designs that inspired the drawings. No affiliation, sponsorship or endorsement, and no licence from the owners is held or implied. The notice players see is `NOTICE` in `js/wheels.js` (also on the Controls screen).
- High def cars (off by default, in the settings): art three times as fine for the cars in `FINE_CARS` (`js/hd.js`), built from the reference sheets in `tools/sheets` by `python3 tools/sheetcar.py <car>` (needs numpy, scipy, Pillow and g++). No two cars share a body: `tools/sheetlines.py` (and `tools/morelines.py` for the nine cars added last) holds each car's own nose, bonnet, window, roof and boot lines, traced on its sheet, and the tool stretches panels between them that wear the sheet's own drawing. It keeps the game's sizes and writes `assets/hd/{cars,garage,podium}`. `tools/trace.py` and `tools/drawn.py` redraw the sheet's views as flat shapes with ink lines first. `tools/carbon.py` does the same for a car that has a second sheet for a special finish: it lines that sheet up with the first one and takes its surface, light edges and badges. `tools/layout.py` cuts a downloaded sheet (`tools/reference`) into the four views at one scale, front, side, rear and top, that the tool expects in `tools/sheets`. A car without a sheet keeps its ordinary art. `test/hd.mjs` checks the files. In a race the headings are coloured by a background worker (`js/dye-worker.js`), so the picture never waits for paint; without it the page does the work itself, a little at a time.
- `tools/` the art pipeline. `cars.mjs` sculpts each car in real millimetres (body lines, lamps, grilles, vents, wings) and `vox.mjs` draws it as inked, flat-shaded pixel art: 96 headings for the race (`assets/cars`) and 32 larger, more front-facing ones for the garage (`assets/garage`). `npm run assets` regenerates everything (`node tools/genassets.mjs r34` for one car).
- `js/sprite.js` reads car art straight from the PNG file and `js/glyphs.js` holds the lettering (made by `tools/glyphs.mjs`; run it after using a new character). Nothing is read back from a canvas, because Firefox can scramble that to block fingerprinting. The painted course is kept as plain pixel arrays in `js/world.js`, not canvases, because Firefox on Android can blank or swap them when a page holds many.
- `js/tint.js` mixes the light-to-dark ramp for each paint colour.

The font is DotGothic16 (SIL Open Font License, `assets/font/OFL.txt`). Cars are identified by chassis code; this project is not affiliated with any manufacturer. Several courses take their character from the roads of Initial D; the layouts are original and the project is not affiliated with it.

## Liveries

`js/liveries.js` holds every design as a small function from a point on the body to a colour. `js/assets.js` works out where on the
car each painted pixel sits, using the body shapes in `js/shapes.js`, so no extra artwork is needed. After changing a car in
`tools/cars.mjs`, run `node tools/genassets.mjs <car>` (race, garage and face-on podium art) and then `node tools/shapes.mjs`.

With TCS off the whole field drives in door-to-door mode (`c.door` in `js/physics.js`); `test/door.mjs` measures it.
