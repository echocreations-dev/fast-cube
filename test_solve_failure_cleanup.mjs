/**
 * Regression test: a failed automated solve cleans up after itself.
 *
 * Run: node test_solve_failure_cleanup.mjs
 *
 * Failures are injected through the animation-frame hook and through a broken
 * session object. The test proves that the solve flags, the snapshot and the
 * plan are cleared, that a failed run reports failure, that a newer sequence
 * keeps its own state, and that the app can start a solve again.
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
  return new Proxy(fn, { get() { return makeEl(); }, apply() { return makeEl(); }, construct() { return makeEl(); } });
};
globalThis.document = { getElementById() { return makeEl(); }, querySelector() { return makeEl(); }, querySelectorAll() { return []; }, addEventListener() { }, createElement() { return makeEl(); }, body: makeEl() };
globalThis.window = { innerWidth: 1024, addEventListener() { }, location: { href: '' }, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };

let rafQueue = [];
function installFrameQueue() {
  rafQueue = [];
  const push = (fn) => { rafQueue.push(fn); return rafQueue.length; };
  globalThis.window.requestAnimationFrame = push;
  globalThis.requestAnimationFrame = push;
}
installFrameQueue();

import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const base = dirname(fileURLToPath(import.meta.url));
const load = (rel) => import(pathToFileURL(base + '/' + rel).href);

const { state } = await load('js/core/state.js');
const { tickTurns } = await load('js/core/turns.js');
const { executeAcademicSolution, resetCube } = await load('js/actions/actions.js');
const { parseAlgorithmString } = await load('js/core/notation.js');
const { getCfopSolution } = await load('js/core/cfopSolver.js');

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

function assertIdle(label) {
  assert.equal(state.solveSnapshot, null, label + ': the snapshot is cleared');
  assert.equal(state.solutionPlan, null, label + ': the plan is cleared');
  assert.equal(state.isSequenceRunning, false, label + ': the running flag is cleared');
  assert.equal(state.sequenceMode, null, label + ': the sequence mode is cleared');
  assert.equal(state.animationQueue.length, 0, label + ': the queued moves are cleared');
  assert.equal(state.activeTurn, null, label + ': no turn is left behind');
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

/* --------------------------------------------------------------------------
 * 1. A failure during setup cleans up and reports failure
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
const savedSession = state.currentSession;
// The solve reads the session after it sets its flags, so a broken session
// throws exactly between setup and the queue.
state.currentSession = null;
const setupResult = await executeAcademicSolution();
state.currentSession = savedSession;
assert.equal(setupResult, false, 'a setup failure reports failure');
assertIdle('setup failure');
check('setup failure cleanup');

/* --------------------------------------------------------------------------
 * 2. A failure during execution cleans up and reports failure
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
globalThis.window.requestAnimationFrame = () => { throw new Error('injected frame failure'); };
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;
const runResult = await executeAcademicSolution();
installFrameQueue();
assert.equal(runResult, false, 'an execution failure reports failure');
assertIdle('execution failure');
assert.equal(state.currentSession.method, state.method, 'the session method is kept');
check('execution failure cleanup');

/* --------------------------------------------------------------------------
 * 3. A newer sequence keeps its snapshot, plan, flags and queue
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
const older = executeAcademicSolution();
const olderSnapshot = state.solveSnapshot;
assert.ok(olderSnapshot, 'the older solve captured a plan');

// A newer sequence starts before the older one settles.
state.sequenceToken += 1;
const newerSnapshot = {
  token: state.sequenceToken,
  moves: [{ axis: 'x', layer: 1, dir: -1, quarters: 1 }],
  stages: [{ key: 'cross', name: 'Cross', start: 0, count: 1, planned: 1 }],
  total: 1,
  method: 'LBL'
};
state.solveSnapshot = newerSnapshot;
state.solutionPlan = newerSnapshot.moves.slice();
state.isSequenceRunning = true;
state.sequenceMode = 'solving';
state.animationQueue = [{ axis: 'x', layer: 1, dir: -1, quarters: 1 }];

// Let the older waiter notice the token change.
rafQueue.slice().forEach((fn) => fn());
assert.equal(await older, false, 'the older solve reports that it did not complete');
assert.equal(state.solveSnapshot, newerSnapshot, 'the newer snapshot is kept');
assert.equal(state.solutionPlan.length, 1, 'the newer plan is kept');
assert.equal(state.isSequenceRunning, true, 'the newer running flag is kept');
assert.equal(state.sequenceMode, 'solving', 'the newer sequence mode is kept');
assert.equal(state.animationQueue.length, 1, 'the newer queue is kept');
check('newer sequence state is preserved');

/* --------------------------------------------------------------------------
 * 4. The app can start a solve again after a failure
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
installFrameQueue();
const recovered = await runUntilSettled(executeAcademicSolution());
assert.equal(recovered.value, true, 'a solve runs again after a failure');
assertIdle('recovered solve');
assert.equal(state.currentSession.solveNotations.length, solution.moves.length,
  'the recovered solve applied every plan move');
check('recoverability after a failure');

/* --------------------------------------------------------------------------
 * 5. Reset still cancels a running solve
 * ------------------------------------------------------------------------ */
resetRuntime();
setScramble(SCRAMBLES[0]);
installFrameQueue();
const cancelled = executeAcademicSolution();
stepFrame();
resetCube();
assert.equal(await runUntilSettled(cancelled).then((r) => r.value), false, 'a reset cancels the solve');
assertIdle('cancelled solve');
check('reset still cancels');

console.log('RESULT pass=' + pass);
