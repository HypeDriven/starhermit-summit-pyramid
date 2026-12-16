// extras.js — Summit Pyramid's pure helpers beyond the rules (no platform, no
// storage), shared by native/*.ts and the node tests: the clear solver behind
// "last winnable position" and the solved replay, the Auto finish plan, the
// Daily's five tasks, the crown calendar and the statistics line.
import '../rules.js';

const R = globalThis.SummitRules;
const PYR = 28;
const CHILD = [];
for (let r = 0, i = 0; r < 7; r++) for (let c = 0; c <= r; c++, i++) CHILD[i] = r === 6 ? null : [(r + 1) * (r + 2) / 2 + c, (r + 1) * (r + 2) / 2 + c + 1];
const val = (card) => (card % 13) + 1;
const free = (p, i) => p[i] >= 0 && (!CHILD[i] || (p[CHILD[i][0]] < 0 && p[CHILD[i][1]] < 0));

/**
 * A resumable search for a winning line from a state: `step(n)` expands up to
 * n positions and answers 'running', 'won' (see `line`), 'dead' (no line) or
 * 'budget' (gave up after `budget` positions), so the game can spread a long
 * search over frames. Removes first, then draw, then recycle; failed positions
 * are remembered; the move limit is respected.
 */
export class Search {
  constructor(state, budget = 60000) {
    this.budget = budget; this.nodes = 0; this.line = []; this.stack = []; this.dead = new Set();
    this.status = 'running';
    if (!state || state.status !== 'active') { this.status = state && state.status === 'won' ? 'won' : 'dead'; return; }
    this.limit = state.options && state.options.moveLimit ? state.options.moveLimit : null;
    this.p = state.pyramid.map((c) => (c == null ? -1 : c));
    this.stock = state.stock.slice(); this.waste = state.waste.slice();
    this.rec = state.recyclesLeft; this.moves = state.moves; this.left = this.p.filter((c) => c >= 0).length;
    if (this.left === 0) { this.status = 'won'; return; }
    this.stack.push({ key: this.key(), moves: this.moveList(), idx: 0, undo: null });
  }
  key() {
    let m = 0;
    for (let i = 0; i < PYR; i++) if (this.p[i] >= 0) m += 2 ** i;
    return `${m}|${this.stock.join(',')}|${this.waste.join(',')}|${this.rec}|${this.limit != null ? this.moves : ''}`;
  }
  moveList() {
    const p = this.p, ex = [], out = [];
    for (let i = 0; i < PYR; i++) if (free(p, i)) ex.push(i);
    if (this.waste.length) {
      const wv = val(this.waste[this.waste.length - 1]);
      for (const i of ex) if (val(p[i]) + wv === 14) out.push([i, -1]);
    }
    for (let a = 0; a < ex.length; a++) for (let b = a + 1; b < ex.length; b++) if (val(p[ex[a]]) + val(p[ex[b]]) === 14) out.push([ex[a], ex[b]]);
    if (this.stock.length) out.push([-2, 0]);
    else if (this.waste.length && this.rec > 0) out.push([-3, 0]);
    return out;
  }
  /** Applies a move; returns what undoes it and the command it is. */
  apply([i, j]) {
    const p = this.p;
    this.moves++;
    if (i === -2) { this.waste.push(this.stock.pop()); return { cmd: { type: 'draw' }, undo: () => { this.stock.push(this.waste.pop()); this.moves--; } }; }
    if (i === -3) {
      const saved = this.waste.slice();
      this.stock.push(...this.waste.reverse()); this.waste.length = 0; this.rec--;
      return { cmd: { type: 'recycle' }, undo: () => { this.waste.push(...saved); this.stock.length = 0; this.rec++; this.moves--; } };
    }
    if (j === -1) {
      const card = p[i], w = this.waste.pop();
      p[i] = -1; this.left--;
      return { cmd: { type: 'remove', cards: [{ zone: 'waste' }, { zone: 'pyramid', index: i }] }, undo: () => { p[i] = card; this.waste.push(w); this.left++; this.moves--; } };
    }
    const ci = p[i], cj = p[j];
    p[i] = -1; p[j] = -1; this.left -= 2;
    return { cmd: { type: 'remove', cards: [{ zone: 'pyramid', index: i }, { zone: 'pyramid', index: j }] }, undo: () => { p[i] = ci; p[j] = cj; this.left += 2; this.moves--; } };
  }
  step(max) {
    for (let n = 0; this.status === 'running' && n < max; n++) {
      const f = this.stack[this.stack.length - 1];
      if (f.undo) { f.undo(); f.undo = null; this.line.pop(); }
      if (f.idx >= f.moves.length) {
        this.dead.add(f.key);
        this.stack.pop();
        if (!this.stack.length) this.status = 'dead';
        continue;
      }
      const applied = this.apply(f.moves[f.idx++]);
      f.undo = applied.undo;
      this.line.push(applied.cmd);
      if (this.left === 0) { this.status = 'won'; break; }
      if (this.limit != null && this.moves >= this.limit) continue;
      const key = this.key();
      if (this.dead.has(key)) continue;
      if (++this.nodes > this.budget) { this.status = 'budget'; break; }
      this.stack.push({ key, moves: this.moveList(), idx: 0, undo: null });
    }
    return this.status;
  }
}

/** A winning line from a state, or null (none found within `budget` positions). */
export function solve(state, budget = 60000) {
  const s = new Search(state, budget);
  while (s.step(1e9) === 'running');
  return s.status === 'won' ? s.line.slice() : null;
}

/**
 * A resumable hunt for the undos that return a finished or stuck round to its
 * last position that still has a clear: `result` is 0 when the current one has,
 * the count of undos, or null when none ever did (undefined while running). A
 * clearable position makes every earlier one on its line clearable, so a binary
 * search over the history finds the last one.
 */
export class Rewind {
  constructor(state, budget = 60000) {
    this.state = state; this.budget = budget; this.hist = state.history || [];
    this.phase = 'cur'; this.result = undefined; this.best = -1; this.lo = 0; this.hi = -1;
    this.begin(this.hist.length);
  }
  begin(k) {
    this.k = k;
    const s = k === this.hist.length ? this.state : this.hist[k];
    this.search = new Search(s.status === 'lost' ? null : s, this.budget);
  }
  settle(ok) {
    if (this.phase === 'cur') {
      if (ok) { this.result = 0; return; }
      if (!this.hist.length) { this.result = null; return; }
      this.phase = 'zero'; this.begin(0); return;
    }
    if (this.phase === 'zero') {
      if (!ok) { this.result = null; return; }
      this.best = 0; this.lo = 1; this.hi = this.hist.length - 1; this.phase = 'bin';
    } else if (ok) { this.best = this.k; this.lo = this.k + 1; } else this.hi = this.k - 1;
    if (this.lo > this.hi) { this.result = this.hist.length - this.best; return; }
    this.begin((this.lo + this.hi) >> 1);
  }
  step(max) {
    let left = max;
    while (this.result === undefined && left > 0) {
      const st = this.search.step(left);
      if (st === 'running') return 'running';
      left -= Math.max(1, this.search.nodes);
      this.settle(st === 'won');
    }
    return this.result === undefined ? 'running' : 'done';
  }
}

/** The undos back to the last clearable position (see Rewind). */
export function lastWinnableUndos(state, budget = 60000) {
  const r = new Rewind(state, budget);
  while (r.step(1e9) === 'running');
  return r.result;
}

/**
 * The pairs that clear the pyramid when every card left is uncovered and the
 * cards pair up to 14 among themselves (Auto finish), else null.
 */
export function finishPlan(state) {
  if (!state || state.status !== 'active') return null;
  const p = state.pyramid.map((c) => (c == null ? -1 : c));
  const rest = [];
  for (let i = 0; i < PYR; i++) if (p[i] >= 0) { if (!free(p, i)) return null; rest.push(i); }
  if (!rest.length || rest.length % 2) return null;
  const limit = state.options && state.options.moveLimit ? state.options.moveLimit : null;
  if (limit != null && state.moves + rest.length / 2 > limit) return null;
  const used = new Set(), line = [];
  const dfs = () => {
    const a = rest.find((i) => !used.has(i));
    if (a === undefined) return true;
    used.add(a);
    for (const b of rest) {
      if (used.has(b) || val(p[a]) + val(p[b]) !== 14) continue;
      used.add(b);
      line.push({ type: 'remove', cards: [{ zone: 'pyramid', index: a }, { zone: 'pyramid', index: b }] });
      if (dfs()) return true;
      line.pop(); used.delete(b);
    }
    used.delete(a);
    return false;
  };
  return dfs() ? line : null;
}

// ---- Daily: five tasks, crowns, the month trophy ----------------------------------------------------
export const TASK_COUNT = 5;
export const MOVE_CAP = 60;
export const CLOCK_SECONDS = 180;
export const TROPHY_CROWNS = 10;

/** Which of the day's five tasks a cleared round meets: [recycle limit, move cap, one pass, clock, no undo]. */
export function dailyTasks(state, commands, seconds) {
  if (!state || state.status !== 'won') return [false, false, false, false, false];
  const used = (state.options.recycles | 0) - state.recyclesLeft;
  const undos = (commands || []).filter((c) => c && (c.type === 'undo' || c.type === 'redo')).length;
  return [used <= 1, state.moves <= MOVE_CAP, used === 0, seconds <= CLOCK_SECONDS, undos === 0];
}

/** Tasks a day's record has met (0 without one). */
export function taskCount(day) { return day && day.tasks ? day.tasks.filter(Boolean).length : 0; }

/** Merges a day's record with a new clear: the crown, the best score, every task ever met. */
export function recordDay(prev, score, tasks) {
  const old = prev || { crown: false, score: 0, tasks: [0, 0, 0, 0, 0] };
  return {
    crown: true,
    score: Math.max(old.score || 0, score),
    tasks: Array.from({ length: TASK_COUNT }, (_, i) => (old.tasks && old.tasks[i]) || (tasks && tasks[i]) ? 1 : 0),
  };
}

const pad2 = (n) => String(n).padStart(2, '0');
/** "YYYY-MM" of a UTC day id or ms. */
export const monthOf = (id) => String(id).slice(0, 7);
/** The month after `delta` months from "YYYY-MM". */
export function shiftMonth(month, delta) {
  const y = +month.slice(0, 4), m = +month.slice(5, 7) - 1 + delta;
  return `${y + Math.floor(m / 12)}-${pad2(((m % 12) + 12) % 12 + 1)}`;
}
/** The month's days: weekday of the 1st (0 = Sunday) and the day ids. */
export function monthDays(month) {
  const y = +month.slice(0, 4), m = +month.slice(5, 7);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first: new Date(Date.UTC(y, m - 1, 1)).getUTCDay(), days: Array.from({ length: n }, (_, i) => `${month}-${pad2(i + 1)}`) };
}
/** Crowns the player holds in a month. */
export function crownsIn(days, month) {
  let n = 0;
  for (const [id, d] of Object.entries(days || {})) if (monthOf(id) === month && d && d.crown) n++;
  return n;
}

// ---- statistics ---------------------------------------------------------------------------------------
/** The statistics table's numbers from the save: games, wins, win rate (whole %), best score, average seconds. */
export function summarize(save) {
  const s = save.stats, games = s.wins + s.losses;
  let best = 0;
  for (const b of Object.values(save.best || {})) if (b && b.score > best) best = b.score;
  return { games, wins: s.wins, rate: games ? Math.round((100 * s.wins) / games) : 0, best, avgSeconds: games && s.seconds ? Math.round(s.seconds / games) : 0 };
}
/** m:ss */
export function clock(seconds) { const s = Math.max(0, Math.round(seconds)); return `${Math.floor(s / 60)}:${pad2(s % 60)}`; }

export { R as rules };
