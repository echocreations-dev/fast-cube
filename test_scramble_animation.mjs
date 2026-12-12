/**
 * Focused tests for visible scramble animation (Task 11).
 * Run: node test_scramble_animation.mjs
 *
 * No browser is used here. The Three.js cube is replaced by inert stubs and
 * the render loop is driven by hand, so every animation frame can be
 * inspected. A real 3D/WebGL check is still a browser-only task.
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

// Animation frames are queued and run by the test, not by a timer.
let rafQueue = [];
globalThis.window.requestAnimationFrame = (fn) => { rafQueue.push(fn); return rafQueue.length; };
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;
globalThis.cancelAnimationFrame = () => { };

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const base = process.cwd();
const load = (rel) => import(pathToFileURL(base + '/' + rel).href);
const read = (rel) => fs.readFileSync(base + '/' + rel, 'utf8');

const turnsMod = await load('js/core/turns.js');
const wca = await load('js/core/wcaRandomState.js');
const actionsMod = await load('js/actions/actions.js');
const { state } = await load('js/core/state.js');
const { SPEED_PROFILES } = await load('js/config/speed.js');

/** Runs one animation frame: advance the engine, then run queued rAF callbacks. */
function stepFrame(dt = 16) {
  const pending = rafQueue;
  rafQueue = [];
  turnsMod.tickTurns(dt);
  pending.forEach((fn) => fn());
}

/** Steps frames until the given promise resolves (or the frame budget ends). */
async function runUntilSettled(promise, dt = 16, maxFrames = 5000) {
  let settled = false;
  const tracked = promise.then((value) => { settled = true; return value; });
  let frames = 0;
  while (!settled && frames < maxFrames) {
    stepFrame(dt);
    frames++;
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return { frames, value: await tracked };
}

const resetScrambleState = () => {
  state.currentSession.scrambleNotations = [];
  state.currentSession.solveNotations = [];
  state.animationQueue = [];
  state.activeTurn = null;
  state.moveHistory = [];
  state.isBusy = false;
  state.isSequenceRunning = false;
  state.sequenceMode = null;
  state.timerRunning = false;
  rafQueue = [];
};

/* --------------------------------------------------------------------------
 * 1. The scramble queue configuration uses the animated path
 * ------------------------------------------------------------------------ */
const actionsSrc = read('js/actions/actions.js');
const seqStart = actionsSrc.indexOf('async function runScrambleSequence');
const seqEnd = actionsSrc.indexOf('// A scramble always starts from a solved cube');
assert.ok(seqStart >= 0 && seqEnd > seqStart, 'runScrambleSequence found in actions.js');
const seqBody = actionsSrc.slice(seqStart, seqEnd);
assert.doesNotMatch(seqBody, /instant\s*:\s*true/, 'scramble moves are not queued as instant moves');
assert.match(seqBody, /duration:\s*profile\.scrambleTurnMs/, 'scramble uses the scramble turn duration');
assert.match(seqBody, /pauseAfter:\s*profile\.scramblePauseMs/, 'scramble uses the scramble pause');

// Every speed profile must give a visible, non-zero scramble turn.
for (const [name, profile] of Object.entries(SPEED_PROFILES)) {
  assert.ok(Number.isFinite(profile.scrambleTurnMs) && profile.scrambleTurnMs >= 60,
    name + ' scramble turn is long enough to see');
  assert.ok(Number.isFinite(profile.scramblePauseMs) && profile.scramblePauseMs >= 0,
    name + ' scramble pause is a valid number');
}

/* --------------------------------------------------------------------------
 * 2. A random-state scramble plays one animated move at a time
 * ------------------------------------------------------------------------ */
class GoodWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R F2 D L' } }), 5);
    }
  }
  terminate() { }
}

wca.terminateWorker();
wca.setWorkerFactory(() => new GoodWorker());
resetScrambleState();
state.speedMode = 'medium';
state.timerRunning = true; // prove the scramble resets the timer

const profile = SPEED_PROFILES.medium;
const scramblePromise = actionsMod.scrambleCubeRandomState(20);

// Let the Worker answer and the validated moves reach the queue.
await new Promise((resolve) => setTimeout(resolve, 40));

assert.equal(state.animationQueue.length, 5, 'all validated moves are queued');
assert.equal(state.activeTurn, null, 'no move is applied before the render loop runs');
for (const move of state.animationQueue) {
  assert.equal(move.instant, false, 'each queued scramble move is animated');
  const expectedMs = profile.scrambleTurnMs * (move.quarters === 2 ? 1.35 : 1);
  assert.equal(move.duration, expectedMs, 'move uses the scramble duration');
  assert.equal(move.pauseAfter, profile.scramblePauseMs, 'move uses the scramble pause');
  assert.equal(move.source, 'scramble', 'move is recorded as a scramble move');
}
assert.equal(state.isSequenceRunning, true, 'the scramble is marked as running');

// Nothing may interrupt the active scramble.
const queuedBefore = state.animationQueue.length;
actionsMod.executeNotationMove('R');
actionsMod.undoLastMove();
assert.equal(state.animationQueue.length, queuedBefore, 'manual input cannot add moves during a scramble');
assert.equal(state.moveHistory.length, 0, 'manual undo cannot change history during a scramble');

// First frame: the first turn starts, but no move is finished yet.
stepFrame();
assert.ok(state.activeTurn, 'the first move is animating');
assert.equal(state.currentSession.scrambleNotations.length, 0, 'no move finishes in the first frame');
assert.equal(state.animationQueue.length, 4, 'the other moves wait their turn');
assert.equal(state.isBusy, true, 'the cube is busy while a move animates');

// Run the whole animation and record when each move finishes.
let frames = 1;
let finishedInOneFrame = 0;
let lastCount = 0;
const finishFrames = [];
while ((state.activeTurn || state.animationQueue.length > 0) && frames < 2000) {
  stepFrame();
  frames++;
  const count = state.currentSession.scrambleNotations.length;
  const delta = count - lastCount;
  if (delta > finishedInOneFrame) finishedInOneFrame = delta;
  if (delta > 0) finishFrames.push(frames);
  lastCount = count;
  await new Promise((resolve) => setTimeout(resolve, 0));
}

const done = await scramblePromise;

assert.equal(done, true, 'the scramble completes');
assert.equal(state.animationQueue.length, 0, 'the queue is empty after the scramble');
assert.equal(state.activeTurn, null, 'no turn stays active after the scramble');
assert.ok(frames >= 30, 'a 5-move scramble needs many frames, not one (frames=' + frames + ')');
assert.equal(finishFrames.length, 5, 'exactly five moves finish, one by one');
assert.equal(finishedInOneFrame, 1, 'at most one move finishes per frame');
assert.ok(finishFrames[0] >= 5,
  'the first move takes several frames (first finish at frame ' + finishFrames[0] + ')');
for (let i = 1; i < finishFrames.length; i++) {
  assert.ok(finishFrames[i] - finishFrames[i - 1] >= 5,
    'moves are spaced out in time, not stacked in one frame');
}

assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R', 'F2', 'D', 'L'],
  'scramble notation is recorded in order');
assert.equal(state.currentSession.solveNotations.length, 0, 'no solve notation is recorded');
// History stores quarter turns, so F2 contributes two entries.
assert.equal(state.moveHistory.length, 6, 'move history holds every scramble quarter turn');
assert.ok(state.currentSession.startedAt instanceof Date, 'the live session was reset');
assert.equal(state.timerRunning, false, 'the timer is reset and stopped after the scramble');
assert.equal(state.lastSolveMs, 0, 'no solve time is recorded for a scramble');
assert.equal(state.isBusy, false, 'the busy lock is released after completion');
assert.equal(state.isSequenceRunning, false, 'the sequence flag is cleared after completion');
assert.equal(state.sequenceMode, null, 'the sequence mode is cleared after completion');

/* --------------------------------------------------------------------------
 * 3. The legacy fallback scramble is animated too
 * ------------------------------------------------------------------------ */
class FailInitWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'error', message: 'init failed' } }), 5);
  }
  terminate() { }
}

wca.terminateWorker();
wca.setWorkerFactory(() => new FailInitWorker());
resetScrambleState();
state.speedMode = 'slow';

const originalError = console.error;
const errors = [];
console.error = (...args) => { errors.push(args.map(String).join(' ')); };

const fallbackPromise = actionsMod.scrambleCubeRandomState(20);
await new Promise((resolve) => setTimeout(resolve, 40));

assert.equal(state.animationQueue.length, 20, 'the fallback queues 20 moves, not one instant jump');
assert.equal(state.animationQueue.every((m) => m.instant === false), true,
  'fallback moves are animated');
assert.equal(state.activeTurn, null, 'no fallback move is applied before the render loop runs');

const fallback = await runUntilSettled(fallbackPromise);
console.error = originalError;

assert.equal(fallback.value, true, 'the fallback scramble completes');
assert.equal(state.currentSession.scrambleNotations.length, 20, 'the fallback scramble is recorded');
assert.equal(state.animationQueue.length, 0, 'the fallback queue is empty at the end');
assert.equal(state.isBusy, false, 'the busy lock is released after the fallback');
assert.ok(errors.some((m) => m.includes('[random-state scramble]')),
  'the fallback failure is still reported');

/* --------------------------------------------------------------------------
 * 4. A seeded failure releases the lock and animates nothing
 * ------------------------------------------------------------------------ */
resetScrambleState();
const silentError = console.error;
console.error = () => { };
const seededDone = await actionsMod.scrambleCubeRandomState(20, { seed: 7 });
console.error = silentError;

assert.equal(seededDone, false, 'a seeded failure returns failure');
assert.equal(state.animationQueue.length, 0, 'a seeded failure queues no moves');
assert.equal(state.currentSession.scrambleNotations.length, 0, 'a seeded failure applies no scramble');
assert.equal(state.isBusy, false, 'the busy lock is released after a seeded failure');

console.log('PASS: scramble animation (' + (finishFrames.length) + ' moves, ' + frames + ' frames)');
