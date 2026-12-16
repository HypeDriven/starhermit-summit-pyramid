# Summit Pyramid — specification

A single-player pyramid solitaire on a desert night: remove pairs of uncovered
cards that total 14 and clear the 28-card pyramid before the stock runs out.
It is a StarHermit engine script game (TypeScript on the host API), pinned to
engine **1.57.0** with `engine.minor=57`, played natively by the StarHermit
client and in browsers by the engine's web runtime from one package.

## Rules (rules.js, unchanged)

- 7 rows / 28 cards face up, 24 in the stock. A=1 … K=13; two exposed cards
  totalling 14 are removed (A+K, 2+Q, 3+J, 4+10, 5+9, 6+8, 7+7). A card is
  exposed when both cards below it are gone; the bottom row always is.
- Draw flips the stock's top card onto the waste; the waste top pairs with any
  exposed pyramid card. With the stock empty the waste may be recycled a
  limited number of times (2 by default).
- The round is won when the pyramid is empty, lost when a move limit is hit or
  no stock, no recycle and no pair remain. Undo steps back one command; Redo replays the moves just undone until a new move is made.
- Score: +100 a pair, +1000 for the clear, +10 an unused stock card, +100 an
  unused recycle, −25 an invalid action.

## Modes (content.js, unchanged)

- **Learn**: five lessons (pair, uncover, draw, waste pair, recycle), each on
  a fixed deal; a lesson can't be lost (a stuck lesson re-deals). Play starts
  Learn until it has been finished once.
- **Journey**: 40 stages (tiers 1–5, recycles 3/2/1, a mastery stage every
  tenth), unlocked in order; stage 1 replays the first lesson for newcomers.
- **Daily**: one seed per UTC day from the platform clock (`serverNow()`;
  the device clock offline), ranked. The Daily screen is a month calendar
  (see *Daily calendar*).
- **Practice**: Foothill / Ridge / Summit (3/2/1 recycles), an optional
  numeric seed, unranked. Winnable only draws from 128 seeds proven to clear
  within Summit’s one-recycle limit. The filter accepts manual seeds from the
  same catalog.
- **Challenge**: Forty Moves, One Pass, Speed Ascent, Thin Air.
- **Score chase**: a random deal, ranked.

Ranked rounds (Daily, Score chase) post their total to the `high-score`
board when signed in. Achievements: First Light, Seasoned Climber, Three
Sunrises, Half the Sky, Long Trail.

## Screens and layout

- **Title** over the dune hero view (camera toward the moon): Play, How to
  play, Settings, Leaderboard, Sign in with StarHermit (guests), Invite a
  friend (signed in), Resume last game (when a round was left unfinished).
- **Modes, Journey (stage grid), Practice (difficulties, Winnable only, and seed field),
  Challenge, Pause, Results (score breakdown, achievements, the ranked note
  and leaderboard rank), How to play, Settings, Leaderboards** are dialogs
  over the dimmed tableau. Escape or Back on a menu goes back; on Pause it
  resumes.
- **In a round**: the top bar (objective, score with the ⓘ breakdown, moves
  and limit, the seed, the mode, the player and sync line; it wraps into rows
  when narrow) and the tray (Draw with the stock count, the waste pile,
  Recycle with the recycles left, Undo, Hint, Pause; mirrored for the
  left-handed option; wraps on phones). Between them the 3D tableau, framed
  in that rectangle with a view offset. The lesson panel sits above the tray
  (beside the board in short landscape, ≤ 500 px tall); the board is framed
  clear of it. Toasts sit 80 px above the tray, captions under the top bar.
- Compact bars at ≤ 720 logical px wide (no seed, smaller tray buttons).

## Controls

| Action | Keys | Gamepad |
| --- | --- | --- |
| Previous / next card | ← ↑ / → ↓ | D-pad, left stick |
| Select | Enter | South |
| Cancel / pause | Escape | East, Start |
| Draw | D | North |
| Recycle | R | Right shoulder |
| Undo | U | West |
| Hint | H | Left shoulder |
| Reset camera | C | Right stick press |

Players rebind them in the runtime's Options (Settings › Key bindings). The
arrows step through the exposed cards and the waste top (a ring marks the
focused card after key input); Enter selects it. Pointer and touch: a press
on an exposed card or the waste selects it (a second card totalling 14
removes the pair, the same card again deselects), a press on the stock
draws; presses the UI takes (`ui.pointerCaptured()`) never reach the board.
The selected card lifts with a pulsing ring under it; a removed pair bursts
into sparks and flies up.

## Settings

The runtime's Options own volumes and mute, graphics level, language, larger
text, high contrast and reduced motion. The game's Settings keep: Audio
captions, Color-vision palette (default, deuteranopia-safe, tritanopia-safe
card reds), Left-handed controls (reversed tray) and 2D board
(screen-reader mode: one button per pyramid slot and the waste over an
opaque page, the legal cards outlined). These four are engine `settings`,
synced with the account.

## Graphics

Per the runtime's quality tier (native/quality.ts, the browser build's
presets and budgets): Low — Lambert, plain box cards with 128-px faces, no
shadows or effects, no anti-aliasing (the level's; Atomic adds FXAA and the grade), static stars; Balanced — Standard materials,
rounded cards with 256-px faces, sand texture and bump, sky dome, flames,
1024 shadows, bloom, grade, FXAA, reflections, twinkling stars, 35 %
particles; High — clear-coated Physical cards, 2048 shadows, GTAO, SMAA,
full particles; Ultra — 512-px faces, 4096 shadows, full-resolution GTAO
and bloom, MSAA. Shadows, GTAO, bloom, grade and anti-aliasing are the level's
(`levelSettings()`). Stars and particles scale within a tier by the level
(≤ 1.5×). Lights, shadows (the key light's shadow box ±6.2, near 2, far 32,
bias −0.0006, normal bias 0.02, radius 3) and the environment
(`RoomEnvironment(renderer)`, sigma 0.04, `scene.environment` at intensity
0.24) are the three.js r169 page's own values (minor 23+ is r185 parity); bloom is the page's 0.62 strength with bloom.model "r160" (three r169).
ACES at exposure 1.4; the grade is the old display-space S-curve, tint and
vignette. Reduced motion stops the twinkle, flicker, particles and tweens.

## Sound

The authored one-shots in `sfx/` per event (select, deselect, pair, invalid,
draw, recycle, undo, win, lose). During a round the ambience (low-passed
noise and a 55 Hz hum) and the adaptive pad (pentatonic notes every 0.9 s,
an octave up and denser below ten cards) play on the music bus, rendered once
into clips. Captions (when on) name each sound.

## Saves and platform

- The engine save (schema 1) is the browser build's save document
  (app/save.js): journey unlocks and stage bests, personal bests,
  achievements, stats and streak, the resumable last round and tutorialDone.
  Two devices' saves merge (larger counters, earliest achievements, this
  device's resumable round first).
- Migration: the browser build's cloud slot (game:summit-pyramid, plain JSON)
  arrives as a foreign save and is merged in once; its settings KV gives
  captions, palette, left-handed, 2D board and tutorialDone, then its keys
  are removed. Guests' old browser localStorage progress does not migrate.
- Ranked totals post through `score-script.js` (a practice session whose
  socket carries `{ type: 'result', scores }`; the script range-checks
  0–100000). The Leaderboards screen shows the `high-score` board when
  signed in, personal bests otherwise; the Daily table is empty as before.
- There is no multiplayer. `server.js` is the old dev server and replay
  validator (node tests only; not shipped).

## Files

- `rules.js`, `content.js` — rules and content (UMD; also used by `server.js`,
  `game.js`, `test.js`).
- `app/` — pure modules shared with node tests: `lang.js` (T for loc.js),
  `loc.js` (card and mode names), `save.js` (save model). Tables: `assets/strings.json` on the
  engine's strings (account lines are its `starhermit.*`).
- `native/` — the engine client: `main.ts` (flow, input, commands),
  `screens.ts` (UI), `render.ts` (scene), `audio.ts`, `platform.ts`,
  `quality.ts`, `style.ts`, `i18n.ts`, `game.ts` (typed facades).
- `assets/` — `ui-style.json` (from `tools/ui-style.css`, `npm run css`),
  `sand-{128,256,512}.png` (`npm run sand`).
- `index.html`, `starhermit-files.json` — the web loader and file index
  (`npm run package` after every change).

## Checks

- `npm run test:unit`: rules, content, server and replay validation
  (`test.js`), the save model, localization, and the
  generated scripts against the rules.
- `npm run test:native`: web index up to date, `tsc`, `starhermit check` with
  no warnings, and the play scripts (`npm run plays` regenerates three):
  Practice 4242 won by mouse, the five lessons by finger on a DPR-3 phone,
  Practice Foothill won by keys in short landscape, the menus, and a verified
  deal cleared by touch. `node tools/winning-deals.mjs --tape` verifies the
  catalog and regenerates its touch replay.
- `npm run test:browser`: the packaged game in GPU Chrome at desktop, phone
  and landscape (lessons, a full Practice win, pause, finger play).

## Known limitations

- Guests' browser-build localStorage saves don't carry over (cloud saves do).
- Exhaustive search finds no full clear for the Forty Moves, One Pass and
  Speed Ascent deals (content kept as the browser build had it).
- The card corner indices and suit glyphs use the engine's serif and
  sans-serif faces, not Georgia / system-ui.

<!-- regional-localization:start -->

### Regional interface languages

The string tables include complete regional variants for `fr-BE`, `de-BE`, `en-SG`, `en-HK`, `en-BQ`, `es-CO`, `de-IT`, `fr-IT`, `es-CL`, `es-AR`, `es-EC`, `de-BR`. These reuse the corresponding existing translations in their language family. The runtime can resolve the exact regional tag. Language selection is available from the game’s Options panel or F2 and is saved per player in `ui.language`. Changes apply during play. Additional national, regional and indigenous language packs are only shipped once every English message has a translation with intact placeholders and markup. Complete additional language tables: `ja-JP`, `zh-SG`, `ms-SG`, `sv-FI`, `id-ID`, `vi-VN`, `ta-SG`, `zh-HK`, `yue-HK`, `fi-FI`, `et-EE`, `da-DE`, `nl-BE`, `lb-BE`, `co-FR`, `eu-FR`, `ca-FR`, `nl-NL`, `sl-IT`, `ca-IT`, `ca-ES`, `eu-ES`, `gl-ES`, `su-ID`, `km-VN`, `ru-FI`, `ru-EE`, `oc-FR`, `fur-IT`, `oc-IT`, `bew-ID`.

<!-- regional-localization:end -->

## Engine 1.57.0

Browser play uses the WebGPU-only StarHermit 1.57.0 web runtime. Automatic ray-traced shadows are enabled on supported Vulkan devices, with mapped-shadow fallbacks elsewhere. Packaging creates block-compressed runtime textures and compressed glTF copies, retaining original image fallbacks.

The help screen replays through retained native UI while its contents, options, layout and key bindings are unchanged.

Toasts use native engine stacking, styling, accessibility and lifetime management.

Browser rendering uses the engine's asynchronous pipeline creation so newly encountered materials do not stall the page. Native play retains the engine's synchronous pipeline behavior.

Higher graphics tiers use native per-object motion blur for moving pieces and effects. Camera motion stays sharp, lower tiers omit the effect, and the runtime's Motion blur and Reduce motion preferences remain authoritative.

On engine 1.53.0 and later, browser play through WebGL 2 compiles a frame's shader programs together and holds that frame until they are linked, blends skinned meshes in one pass, reuses the window pass's depth, and uses a hardware WebGL 2 context when WebGPU's adapter is software.

On engine 1.57.0 (host API minor 57), slow devices get the engine's resolution and quality budget at the lowest graphics levels.

## Redo, stuck hint and Auto finish

- Redo is a tray button and the `redo` action (Y). The rules keep a redo stack
  (`state.redo`) that a new move clears and that older saves read as empty.
- When no pair is in view and the stock or waste can still move, and the player
  has not acted for 2.5 s, Draw or Recycle lights up and the hint is toasted and
  announced once for that position.
- Auto finish appears in the tray when every card left in the pyramid is
  uncovered and the cards pair up to 14; it plays those pairs one by one
  (`app/extras.js finishPlan`) as ordinary scored moves.

## Daily calendar, crowns and tasks

- Modes › Daily opens a month calendar (back 12 months, never forward). Today
  starts the ranked Daily; a past day replays that day's pyramid unranked and
  records no crown. Clearing the live day earns its crown (★ on the calendar).
- Ten crowns in a month earn the month trophy; the panel shows crowns / 10.
- Five tasks apply to each day's cleared round and accumulate across attempts:
  at most one recycle, 60 moves or fewer, no recycle, under 3 minutes, no
  undo or redo. The results screen and the calendar tick the ones met.
- The save holds `days` (`{crown, score, tasks[5]}` per `YYYY-MM-DD`) and
  `stats.seconds`; both merge between devices (crowns OR, best score, tasks OR).
- A ranked Daily also posts to the `daily` leaderboard (score-script.js,
  `resetSchedule: daily`); Leaderboards lists its top entries, or the player's
  own score of the day offline.

## Statistics

Modes › Statistics lists games played, wins, win rate, best score and average
time (play time of every finished round, paused time excluded).

## Rewind and solved line

A lost round's results offer *Rewind to last winnable position* (undoes back to
the latest position from which `solve` finds a clear, then play continues
unrecorded) and *Watch a solved line* (replays a clear of the deal from the
first card, unrecorded). Both say so when the search (a node budget) finds no
winning line.

## Daily boards for moves and time

A cleared ranked Daily also posts its move count to `daily-moves` (fewest
wins) and its play time to `daily-time` (fastest wins); both reset each UTC day
with the seed. Leaderboards lists the day's top five of each beneath the score
board.

## Play feedback

- Selecting a first card toasts the rank that completes 14 ("Pair it with a K.").
- Removing pairs in a row without a draw, recycle, undo or invalid action shows
  "Streak ×n" in the top bar from the second pair; the score itself is unchanged.
- Once the lessons are done the title screen offers "Play today's Daily" with
  the day's tasks met out of five.
- The results screen lists moves and play time, and flags "New personal best!"
  when a recorded score beats the mode's earlier best.
- A new round clears any hint toast left from the previous one.
