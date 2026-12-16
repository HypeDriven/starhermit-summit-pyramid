// Writes the three persona play scripts (out/playtest/scripts/<persona>.play) for the native render check:
// real-UI play (clicks, touches, keys on the named targets) with a screenshot every few actions.
//   node tools/gen-playtest.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keySteps, pointerSteps, solve } from './gen-plays.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const R = createRequire(import.meta.url)('../rules.js');
const out = join(root, 'out', 'playtest', 'scripts');
mkdirSync(out, { recursive: true });
const deals = JSON.parse(readFileSync(join(root, 'assets', 'winning-deals.json'), 'utf8'));

/** Steps for a plan with a screenshot every `every` commands; `n` numbers the screenshots. */
function play(st, plan, verb, name, every = 5, keys = false) {
  const steps = [];
  let n = 0;
  for (let i = 0; i < plan.length; i += every) {
    const chunk = plan.slice(i, i + every);
    if (keys) { steps.push(...keySteps(st, chunk)); st = chunk.reduce((s, a) => R.applyCommand(s, a), st); }
    else { const r = pointerSteps(st, chunk, verb); steps.push(...r.steps); st = r.state; }
    steps.push('frames 10', `save ${name}-${String(++n).padStart(2, '0')}`);
  }
  return { steps, state: st };
}
const skipLessons = ['click =Quit tutorial', 'until 300 Choose a mode', 'frames 10'];
const practice = (verb, seed, level) => [
  `${verb} Practice — pick a difficulty`, 'until 300 Seed (optional)', 'frames 10', `${verb} random`, `type ${seed}`, 'frames 5', `${verb} ${level}`,
  `until 300 Practice — ${level}`, 'frames 60',
];
const write = (persona, view, lines) => writeFileSync(join(out, `${persona}.play`), [`# viewport ${view}`, ...lines].join('\n') + '\n');

// 1. A first-time phone player: the first lesson by finger, the modes, Statistics, the Daily calendar, a practice win with undo / redo.
{
  const seed = 4242, st = R.newGame(seed, { recycles: 3 });
  const plan = solve(st);
  const early = plan.slice(0, 6), rest = plan.slice(6);
  const a = play(st, early, 'touch', '04-early', 3);
  const b = play(a.state, rest, 'touch', '06-late', 8);
  write('phone', '390x844@2', [
    'until 600 Summit Pyramid', 'frames 30', 'save 01-title', 'touch =Play', 'until 600 1/5', 'frames 60', 'save 02-lesson',
    'touch =Skip lesson', 'until 300 2/5', 'frames 20', 'save 03-lesson2',
    'touch =Quit tutorial', 'until 300 Choose a mode', 'frames 10', 'save 03-modes',
    'touch Statistics — win rate', 'until 300 Games played', 'frames 10', 'save 03-stats', 'touch =Back', 'until 300 Choose a mode', 'frames 10',
    'touch Daily — one shared seed', 'until 300 Today\'s tasks', 'frames 10', 'save 03-daily', 'touch =Back', 'until 300 Choose a mode', 'frames 10',
    ...practice('touch', seed, 'Foothill'), 'save 04-start',
    ...a.steps,
    'touch =Draw', 'frames 10', 'save 05-draw', 'touch =Undo', 'frames 10', 'touch =Redo', 'frames 10', 'save 05-redo',
    'touch =Undo', 'frames 10',
    ...b.steps,
    'until 300 Every card reached the summit', 'frames 20', 'save 07-win',
  ]);
}

// 2. A competitive desktop player: Forty Moves lost on purpose (results with rewind / solved line), then a keyboard win and the leaderboard.
{
  const seed = deals[0], st = R.newGame(seed, { recycles: 1 });
  const plan = solve(st, 400000) || solve(R.newGame(deals[1], { recycles: 1 }), 400000);
  const k = play(st, plan, 'click', '06-win', 8, true);
  write('desktop', '1440x900@1', [
    'until 600 Summit Pyramid', 'frames 30', 'save 01-title', 'click =Play', 'until 600 Pair to 14', 'frames 10', ...skipLessons, 'save 02-modes',
    'click Challenge — constrained goals', 'until 300 Forty Moves', 'frames 10', 'save 03-challenges', 'click Forty Moves', 'until 300 Challenge — Forty Moves', 'frames 60', 'save 03-forty',
    'repeat 1500 until Round over', 'click =Draw', 'frames 3', 'click =Recycle', 'frames 3', 'end',
    'until 300 Rewind to last winnable position', 'frames 10', 'save 04-lost',
    'click =Mode select', 'until 300 Choose a mode', 'frames 10',
    ...practice('click', seed, 'Summit'), 'save 05-start',
    ...k.steps,
    'until 300 Every card reached the summit', 'frames 20', 'save 07-win',
    'click =Mode select', 'until 300 Choose a mode', 'frames 10', 'click =Back', 'until 300 Leaderboard', 'frames 10', 'click =Leaderboard', 'until 300 Personal bests', 'frames 10', 'save 08-board',
  ]);
}

// 3. A casual 2-minute player: Today's Daily for a handful of moves with a hint, then a Practice round left idle (the stuck hint).
{
  const seed = 4242, st = R.newGame(seed, { recycles: 3 });
  const plan = solve(st).slice(0, 10);
  const c = play(st, plan, 'click', '04-moves', 4);
  write('casual', '1280x720@1', [
    'until 600 Summit Pyramid', 'frames 30', 'save 01-title', 'click =Play', 'until 600 Pair to 14', 'frames 10', ...skipLessons,
    'click Daily — one shared seed', 'until 300 Today\'s tasks', 'frames 10', 'save 02-daily', 'click =Play today', 'until 300 Daily —', 'frames 60', 'save 03-daily-start',
    'click =Hint', 'frames 20', 'save 03-hint', 'click =Draw', 'frames 10', 'click =Draw', 'frames 10', 'click =Undo', 'frames 10', 'save 03-undo',
    'key Escape 1', 'until 300 Paused', 'frames 10', 'save 03-pause', 'click =Leave round', 'until 300 Choose a mode', 'frames 10',
    ...practice('click', seed, 'Ridge'), 'save 04-start',
    ...c.steps,
    'frames 240', 'save 05-idle',
  ]);
}
console.log('wrote', out);
