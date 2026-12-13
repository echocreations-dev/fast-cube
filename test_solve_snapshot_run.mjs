/**
 * Regression test: an automated solve keeps one captured plan for its whole
 * run, and the plan is cleared on every way a solve can end.
 *
 * Run: node test_solve_snapshot_run.mjs
 *
 * The Three.js cube and the DOM are inert stubs and the render loop is driven
 * by hand, so each turn and each gap between turns can be inspected. A real
 * browser check is still a separate manual step.
 */
function makeNode() {
  const fn = function () { return makeNode(); };
  return new Proxy(fn, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'then') return undefined;
      return makeNode();
    },
    apply() { return makeNode(); },
    construct() { return makeNode(); },
    has() { return true; }
  });
}
globalThis.THREE = new Proxy({}, { get() { return makeNode(); } });
const makeEl = () => {
  const fn = function () { return makeEl(); };
  return new Proxy(fn, { get(t, p) { if (p === 'style' || p === 'classList') return makeEl(); return makeEl(); }, apply() { return makeEl(); }, construct() { return makeEl(); } });
};
globalThis.document = { getElementById() { return makeEl(); }, querySelector() { return makeEl(); }, querySelectorAll() { return []; }, addEventListener() { }, createElement() { return makeEl(); }, body: makeEl() };
globalThis.window = { innerWidth: 1024, addEventListener() { }, location: { href: '' }, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };

let rafQueue = [];
globalThis.window.requestAnimationFrame = (fn) => { rafQueue.push(fn); return rafQueue.length; };
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const base = dirname(fileURLToPath(import.meta.url));
const load = (rel) => import(pathToFileURL(base + '/' + rel).href);

const { state } = await load('js/core/state.js');
const turnsMod = await load('js/core/turns.js');
const actionsMod = await load('js/actions/actions.js');
const solverMod = await load('js/core/solver.js');
const { parseAlgorithmString } = await load('js/core/notation.js');
const { getCfopSolution } = await load('js/core/cfopSolver.js');

const { tickTurns } = turnsMod;
const { executeAcademicSolution, resetCube, undoLastMove, executeNotationMove } = actionsMod;
const { getActiveSolveView } = solverMod;

function stepFrame(dt = 100) {
  const pending = rafQueue;
  rafQueue = [];
  tickTurns(dt);
  pending.forEach((fn) => fn());
}

async function runUntilSettled(promise, maxFrames = 20000) {
  let settled = false;
  const tracked = promise.then((value) => { settled = true; return value; });
  let frames = 0;
  while (!settled && frames < maxFrames) {
    stepFrame();
    frames++;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { frames, value: await tracked };
}

function setScramble(tokens) {
  state.moveHistory = [];
  for (const token of tokens) {
    for (const move of parseAlgorithmString(token)) {
      const times = move.quarters === 2 ? 2 : 1;
      for (let i = 0; i < times; i++) {
        state.moveHistory.push({ axis: move.axis, layer: move.layer, dir: move.dir });
      }
    }
  }
}

function resetRuntime() {
  state.sequenceToken++;
  state.animationQueue = [];
  state.activeTurn = null;
  state.isBusy = false;
  state.isSequenceRunning = false;
  state.sequenceMode = null;
  state.solutionPlan = null;
  state.solveSnapshot = null;
  state.currentSession.solveNotations = [];
  state.currentSession.scrambleNotations = [];
  state.timerRunning = false;
  rafQueue = [];
}

let pass = 0;
function check(name) {
  pass++;
  console.log('PASS', name);
}

const SCRAMBLES = [
  ['R', 'L', 'U2', 'D', 'R', 'D', "F'", 'U2', 'B', 'L2'],
  ['F', 'R', 'U', "R'", 'U2', 'F2', 'L', "D'", 'B', 'U']
];

let solution = null;
for (const scramble of SCRAMBLES) {
  resetRuntime();
  setScramble(scramble);
  solution = getCfopSolution();
  if (solution) break;
}
assert.ok(solution, 'a scramble must produce a solve plan');

const planKey = solution.moves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]);

/* --------------------------------------------------------------------------
 * 1. Start: the snapshot, the plan and the real queue agree
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
const started = executeAcademicSolution();
assert.ok(state.solveSnapshot, 'starting a solve captures a plan snapshot');
assert.equal(state.solveSnapshot.total, solution.moves.length, 'snapshot holds the whole plan');
assert.equal(state.solutionPlan.length, solution.moves.length, 'plan list starts with every move');
assert.equal(state.animationQueue.length, solution.moves.length, 'the queue holds the same moves');
assert.deepEqual(
  state.animationQueue.map((q) => [q.axis, q.layer, q.dir, q.quarters]),
  planKey,
  'queued move order equals the captured plan order'
);
assert.deepEqual(
  state.solveSnapshot.moves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]),
  planKey,
  'snapshot move order equals the captured plan order'
);
check('snapshot, plan and queue agree at start');

/* --------------------------------------------------------------------------
 * 2. An overlapping solve is rejected and changes nothing
 * ------------------------------------------------------------------------ */
const queueBefore = state.animationQueue.length;
const overlap = await executeAcademicSolution();
assert.equal(overlap, false, 'a second solve is rejected while one runs');
assert.equal(state.animationQueue.length, queueBefore, 'a rejected solve queues no extra moves');
assert.equal(state.solveSnapshot.moves.length, solution.moves.length, 'a rejected solve keeps the plan');
check('overlapping solve is rejected');

/* --------------------------------------------------------------------------
 * 3. Across every turn and every gap the view is stable
 * ------------------------------------------------------------------------ */
let lastStage = -1;
let lastRemaining = state.solveSnapshot.total;
let gaps = 0;
let turns = 0;
let finished = false;
const tracked = started.then((value) => { finished = true; return value; });

// A gap is a frame where no turn is active but the queue still has moves.
stepFrame();
while (!finished && turns < 20000) {
  const view = getActiveSolveView();
  if (!view) {
    assert.fail('the executing view disappeared during the solve');
  }
  assert.ok(view.stageIdx >= lastStage, 'displayed stage regressed to ' + view.stageIdx + ' from ' + lastStage);
  assert.equal(view.consumed + view.remaining, view.total, 'consumed and remaining cover the plan');
  assert.equal(view.total, solution.moves.length, 'the displayed total never changes');
  assert.ok(view.remaining <= lastRemaining, 'remaining moves never grow');
  lastStage = view.stageIdx;
  lastRemaining = view.remaining;

  assert.deepEqual(
    state.solveSnapshot.moves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]),
    planKey,
    'the captured plan never changes'
  );
  assert.deepEqual(
    view.pendingMoves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]),
    planKey.slice(view.consumed),
    'pending moves are the unturned tail of the plan'
  );

  if (!state.activeTurn && state.animationQueue.length > 0) {
    const next = state.animationQueue[0];
    assert.equal(next.axis, view.pendingMoves[0].axis, 'the next queued move is the next pending plan move');
    assert.equal(next.layer, view.pendingMoves[0].layer, 'the next queued move matches the plan layer');
    gaps++;
  }
  turns++;
  stepFrame();
  await new Promise((resolve) => setTimeout(resolve, 0));
}
assert.equal(await tracked, true, 'the solve completes');
assert.ok(gaps > 0, 'the run included frames with no active turn but a live plan');
assert.ok(turns > 1, 'the solve used many turns, not one jump');
check('stable display across ' + turns + ' turns and ' + gaps + ' gaps');

/* --------------------------------------------------------------------------
 * 4. Completion clears the snapshot and the flags
 * ------------------------------------------------------------------------ */
assert.equal(state.solveSnapshot, null, 'completion clears the snapshot');
assert.equal(state.solutionPlan, null, 'completion clears the plan list');
assert.equal(state.isSequenceRunning, false, 'completion clears the running flag');
assert.equal(state.sequenceMode, null, 'completion clears the sequence mode');
assert.equal(getActiveSolveView(), null, 'no executing view after completion');
check('completion cleanup');

/* --------------------------------------------------------------------------
 * 5. maxSteps prefix run clips the plan
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
const prefixRun = executeAcademicSolution(3);
assert.equal(state.solveSnapshot.total, 3, 'prefix snapshot holds three moves');
assert.equal(state.animationQueue.length, 3, 'prefix queues three moves');
assert.equal(state.solutionPlan.length, 3, 'prefix plan list holds three moves');
assert.deepEqual(
  state.solveSnapshot.moves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]),
  planKey.slice(0, 3),
  'prefix keeps the first plan moves in order'
);
assert.equal(state.solveSnapshot.stages.reduce((sum, stage) => sum + stage.count, 0), 3,
  'prefix stage counts cover three moves');
const prefixView = getActiveSolveView();
assert.equal(prefixView.consumed + prefixView.remaining, 3, 'prefix view counts three moves');
assert.equal(await runUntilSettled(prefixRun).then((r) => r.value), true, 'prefix solve completes');
assert.equal(state.solveSnapshot, null, 'prefix completion clears the snapshot');
check('maxSteps prefix run');

/* --------------------------------------------------------------------------
 * 6. Reset during a solve cancels it and clears the snapshot
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
const cancelled = executeAcademicSolution();
stepFrame();
assert.ok(state.solveSnapshot, 'the solve is running before the reset');
resetCube();
assert.equal(state.solveSnapshot, null, 'reset clears the snapshot immediately');
assert.equal(await runUntilSettled(cancelled).then((r) => r.value), false, 'a reset cancels the solve');
assert.equal(state.solveSnapshot, null, 'the cancelled solve leaves no snapshot');
assert.equal(state.isSequenceRunning, false, 'the cancelled solve leaves no running flag');
check('reset during a solve');

/* --------------------------------------------------------------------------
 * 7. Undo and manual moves clear a leftover snapshot
 * ------------------------------------------------------------------------ */
resetRuntime();
const fake = {
  token: state.sequenceToken + 1,
  moves: [{ axis: 'x', layer: 1, dir: -1, quarters: 1 }],
  stages: [{ key: 'cross', name: 'Cross', start: 0, count: 1, planned: 1 }],
  total: 1
};
state.solveSnapshot = fake;
state.moveHistory = [{ axis: 'x', layer: 1, dir: -1 }];
undoLastMove();
assert.equal(state.solveSnapshot, null, 'undo clears the snapshot');

state.solveSnapshot = fake;
executeNotationMove('R');
assert.equal(state.solveSnapshot, null, 'a manual move clears the snapshot');
check('undo and manual move cleanup');

/* --------------------------------------------------------------------------
 * 8. A stale snapshot never drives the display
 * ------------------------------------------------------------------------ */
resetRuntime();
state.solveSnapshot = fake;
state.solutionPlan = fake.moves.slice();
state.sequenceMode = 'solving';
state.isSequenceRunning = true;
state.sequenceToken = fake.token + 1;
assert.equal(getActiveSolveView(), null, 'a snapshot from an older sequence token is ignored');
state.sequenceToken = fake.token;
assert.ok(getActiveSolveView(), 'the matching token shows the executing view');
state.sequenceMode = 'scrambling';
assert.equal(getActiveSolveView(), null, 'a scramble sequence is not an executing solve');
check('stale snapshot is ignored');

console.log('RESULT pass=' + pass);
