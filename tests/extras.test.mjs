// app/extras.js: the clear solver, last winnable position, Auto finish, the Daily's tasks and calendar.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as X from '../app/extras.js';

const require = createRequire(import.meta.url);
const R = require('../rules.js');
const deals = JSON.parse(readFileSync(new URL('../assets/winning-deals.json', import.meta.url), 'utf8'));
const play = (seed, cmds, opts) => R.applyCommands(seed, cmds, opts).state;

test('the solver finds lines that clear the pyramid, replayed by the rules', () => {
  let solved = 0;
  for (const seed of deals.slice(0, 12)) {
    const line = X.solve(R.newGame(seed, { recycles: 1 }), 200000);
    if (!line) continue;
    const { state, results } = R.applyCommands(seed, line, { recycles: 1 });
    assert.ok(results.every((r) => r.ok), `seed ${seed}: every command is legal`);
    assert.equal(state.status, 'won', `seed ${seed} is cleared`);
    solved++;
  }
  assert.ok(solved >= 3, `solved ${solved} of 12`);
});

test('the solver respects the move limit and a finished state', () => {
  assert.equal(X.solve(R.newGame(deals[0], { recycles: 1, moveLimit: 5 })), null, 'five moves cannot clear 28 cards');
  const seed = deals.find((s) => X.solve(R.newGame(s, { recycles: 1 }), 200000));
  const line = X.solve(R.newGame(seed, { recycles: 1 }), 200000);
  assert.deepEqual(X.solve(play(seed, line, { recycles: 1 })), [], 'a won state needs no moves');
});

test('last winnable position: the undos back to a clearable state', () => {
  const seed = deals.find((s) => X.solve(R.newGame(s, { recycles: 0 }), 200000));
  const opts = { recycles: 0 };
  assert.equal(X.lastWinnableUndos(R.newGame(seed, opts)), 0, 'a clearable position needs none');
  // draw the stock dry: with no recycle the round is lost (or stuck) a few moves after its last clearable position
  let s = R.newGame(seed, opts);
  const line = X.solve(s, 200000);
  let st = s;
  for (const c of line.slice(0, 3)) st = R.applyCommand(st, c);
  while (st.status === 'active') {
    const a = R.legalActions(st).find((x) => x.type === 'draw') || R.legalActions(st)[0];
    st = R.applyCommand(st, a);
  }
  assert.equal(st.status, 'lost');
  const n = X.lastWinnableUndos(st);
  assert.ok(n > 0, 'some undos are needed');
  let back = st;
  for (let i = 0; i < n; i++) back = R.applyCommand(back, { type: 'undo' });
  assert.ok(X.solve(back, 200000), 'the rewound position can be cleared');
});

test('Auto finish: only when every card left is uncovered and pairs up', () => {
  const s = R.newGame(11);
  assert.equal(X.finishPlan(s), null, 'a full pyramid is covered');
  const free = { ...s, pyramid: new Array(28).fill(null), options: { recycles: 2, moveLimit: null }, moves: 0 };
  free.pyramid[21] = 0; free.pyramid[22] = 12;   // A + K
  free.pyramid[23] = 6; free.pyramid[24] = 19;   // 7 + 7
  const plan = X.finishPlan(free);
  assert.equal(plan.length, 2);
  const done = plan.reduce((st, c) => R.applyCommand(st, c), free);
  assert.equal(done.status, 'won');
  free.pyramid[24] = 20;                          // 7 + 8 cannot pair
  assert.equal(X.finishPlan(free), null);
  free.pyramid[24] = null; free.pyramid[14] = 5;  // a covered card (row 5 over empty row 6 cells is free): 6 alone
  assert.equal(X.finishPlan(free), null, 'an odd count cannot pair');
});

test('the Daily tasks: recycle limit, move cap, one pass, clock, no undo', () => {
  const seed = deals.find((s) => X.solve(R.newGame(s, { recycles: 2 }), 200000));
  const line = X.solve(R.newGame(seed, { recycles: 2 }), 200000);
  const won = play(seed, line, { recycles: 2 });
  const used = 2 - won.recyclesLeft;
  const t = X.dailyTasks(won, line, 100);
  assert.equal(t.length, X.TASK_COUNT);
  assert.equal(t[0], used <= 1);
  assert.equal(t[2], used === 0);
  assert.equal(t[3], true, '100 s is inside the clock');
  assert.equal(t[4], true, 'no undo in a solved line');
  assert.equal(X.dailyTasks(won, [...line, { type: 'undo' }], 400)[4], false);
  assert.equal(X.dailyTasks(won, line, 400)[3], false);
  assert.deepEqual(X.dailyTasks(R.newGame(seed), [], 0), [false, false, false, false, false], 'a round not cleared meets none');
});

test('crowns, the month trophy and the calendar', () => {
  let day = X.recordDay(null, 1200, [true, false, false, true, false]);
  assert.deepEqual(day, { crown: true, score: 1200, tasks: [1, 0, 0, 1, 0] });
  day = X.recordDay(day, 900, [false, true, false, false, false]);
  assert.deepEqual(day, { crown: true, score: 1200, tasks: [1, 1, 0, 1, 0] });
  const days = { '2026-12-01': day, '2026-12-05': { crown: true }, '2026-11-30': { crown: true }, '2026-12-09': { crown: false } };
  assert.equal(X.crownsIn(days, '2026-12'), 2);
  assert.equal(X.shiftMonth('2026-12', 1), '2027-01');
  assert.equal(X.shiftMonth('2026-01', -1), '2025-12');
  const m = X.monthDays('2026-12');
  assert.equal(m.days.length, 31);
  assert.equal(m.first, 2, 'December 2026 starts on a Tuesday');
  assert.equal(X.monthDays('2028-02').days.length, 29);
});

test('statistics', () => {
  const s = X.summarize({ stats: { wins: 3, losses: 1, seconds: 400 }, best: { a: { score: 1500 }, b: { score: 1900 } } });
  assert.deepEqual(s, { games: 4, wins: 3, rate: 75, best: 1900, avgSeconds: 100 });
  assert.deepEqual(X.summarize({ stats: { wins: 0, losses: 0, seconds: 0 }, best: {} }), { games: 0, wins: 0, rate: 0, best: 0, avgSeconds: 0 });
  assert.equal(X.clock(65), '1:05');
});
