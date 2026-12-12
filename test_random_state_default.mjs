/**
 * Focused tests for Task 09: random-state scramble is the default path.
 * Run: node test_random_state_default.mjs
 *
 * Scope:
 *  - Static source checks that every normal user scramble entry point uses the
 *    random-state generator (js/main.js). A real DOM/Three.js browser test is
 *    NOT done here; the static check is stated as such.
 *  - Behaviour checks on the real action module: one legacy fallback only,
 *    busy lock release, repeat-trigger block, error report and recovery.
 *  - Static PWA app-shell checks on sw.js.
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
  return new Proxy(fn, {
    get() { return makeEl(); },
    set() { return true; },
    apply() { return makeEl(); },
    construct() { return makeEl(); }
  });
};
globalThis.document = {
  getElementById() { return makeEl(); },
  querySelector() { return makeEl(); },
  querySelectorAll() { return []; },
  addEventListener() { },
  createElement() { return makeEl(); }
};
globalThis.window = {
  innerWidth: 1024,
  addEventListener() { },
  requestAnimationFrame(cb) { return setTimeout(() => cb(), 0); },
  location: { href: '' },
  devicePixelRatio: 1
};
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';

const base = process.cwd();
const read = (rel) => fs.readFileSync(base + '/' + rel, 'utf8');

/* --------------------------------------------------------------------------
 * 1. Static audit: user-facing scramble entry points in js/main.js
 * ------------------------------------------------------------------------ */
const mainSrc = read('js/main.js');

// The main scramble button uses a handler that calls the random-state action.
const startScrambleMatch = mainSrc.match(/function startScramble\(\)\s*\{([\s\S]*?)\n\}/);
assert.ok(startScrambleMatch, 'startScramble() exists in js/main.js');
const startScrambleBody = startScrambleMatch[1];
assert.match(startScrambleBody, /scrambleCubeRandomState\(20\)/,
  'scramble button handler uses the random-state generator');
assert.doesNotMatch(startScrambleBody, /scrambleCube\(/,
  'scramble button handler does not call the legacy generator');

// Both visible scramble buttons are wired to that handler.
assert.match(mainSrc, /dom\.btnScramble\.addEventListener\('click', startScramble\)/,
  'main scramble button is wired to startScramble');
assert.match(mainSrc, /dom\.btnSidebarScramble\.addEventListener\('click',[\s\S]*?startScramble\(\)/,
  'sidebar scramble button is wired to startScramble');

// The automatic initial scramble uses the random-state generator.
const initMatch = mainSrc.match(/function initAcademicStudio\(\)\s*\{([\s\S]*)\n\}/);
assert.ok(initMatch, 'initAcademicStudio() exists in js/main.js');
const initBody = initMatch[1];
assert.match(initBody, /setTimeout\(\(\) => \{\s*scrambleCubeRandomState\(20\);\s*\}, 350\)/,
  'automatic initial scramble uses the random-state generator');

// No legacy generator call is left anywhere in main.js.
const legacyCallsInMain = mainSrc.match(/\bscrambleCube\(/g) || [];
assert.equal(legacyCallsInMain.length, 0,
  'js/main.js has no direct legacy scrambleCube() call');

// The manual scramble box keeps applying the user's own notation (unchanged).
assert.match(mainSrc, /scrambleFromNotations\(notations\)/,
  'manual scramble still applies the pasted notation');

// No HUD or keyboard shortcut starts a scramble (no legacy-only hidden entry).
const hudSrc = read('js/ui/hud.js');
assert.doesNotMatch(hudSrc, /scrambleCube|scrambleFromNotations/,
  'HUD has no scramble entry point of its own');
const shortcutBlock = mainSrc.match(/Keyboard shortcuts[\s\S]*?Saved settings/);
assert.ok(shortcutBlock, 'keyboard shortcut block found');
assert.doesNotMatch(shortcutBlock[0], /scramble/i,
  'keyboard shortcuts do not start a scramble');

// Lesson mode setup uses the same random-state generator (Task 09A).
const lessonsSrc = read('js/ui/lessons.js');
assert.match(lessonsSrc, /scrambleCubeRandomState\(20\)/,
  'lesson mode setup uses the random-state generator');
assert.equal((lessonsSrc.match(/\bscrambleCube\(/g) || []).length, 0,
  'lesson mode has no direct legacy scrambleCube() call');

/* --------------------------------------------------------------------------
 * 2. Static PWA app-shell checks
 * ------------------------------------------------------------------------ */
const swSrc = read('sw.js');
assert.match(swSrc, /'\.\/js\/core\/wcaRandomState\.js'/,
  'service worker caches the random-state module');
assert.match(swSrc, /'\.\/js\/workers\/cubeSolver\.worker\.js'/,
  'service worker caches the scramble worker');
assert.match(swSrc, /'\.\/js\/vendor\/cube-solver\/cube-solver\.js'/,
  'service worker caches the vendored solver bundle');
assert.match(swSrc, /const CACHE_VERSION = 'fastcube-v\d+'/,
  'service worker has a versioned cache name');

/* --------------------------------------------------------------------------
 * 3. Behaviour: real action module against mock Workers
 * ------------------------------------------------------------------------ */
const turnsMod = await import(pathToFileURL(base + '/js/core/turns.js').href);
const mod = await import(pathToFileURL(base + '/js/core/wcaRandomState.js').href);
const { setWorkerFactory, terminateWorker, initializeWorker, getWorkerStatus } = mod;

// Drain animated scramble moves through the turn engine like the render loop.
const drainFrames = (cb) => {
  globalThis.window.requestAnimationFrame = (fn) => setTimeout(() => {
    try { turnsMod.tickTurns(16); } catch (e) { /* ignore */ }
    fn();
  }, 0);
  globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;
  if (cb) cb();
};
drainFrames();

class GoodWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R' } }), 5);
    }
  }
  terminate() {}
}

class FailInitWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'error', message: 'init failed' } }), 5);
  }
  terminate() {}
}

class GenErrorWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'error', message: 'generation boom' } }), 5);
    }
  }
  terminate() {}
}

const actionsMod = await import(pathToFileURL(base + '/js/actions/actions.js').href);
const { state } = await import(pathToFileURL(base + '/js/core/state.js').href);

function captureErrors() {
  const messages = [];
  const original = console.error;
  console.error = (...args) => { messages.push(args.map(String).join(' ')); };
  return { messages, restore() { console.error = original; } };
}

// --- 3a. Fallback runs exactly once and is reported ---
terminateWorker();
setWorkerFactory(() => new FailInitWorker());
state.currentSession.scrambleNotations = [];
state.animationQueue = [];
state.activeTurn = null;

// Hold animation frames so the enqueued scramble is observable before it runs.
const heldFrames = [];
globalThis.window.requestAnimationFrame = (fn) => { heldFrames.push(fn); return heldFrames.length; };
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

const errors = captureErrors();
const fallbackPromise = actionsMod.scrambleCubeRandomState(20);
await new Promise((resolve) => setTimeout(resolve, 120));
const queuedMoves = state.animationQueue.length;

// Let the held frame run with a real draining loop.
drainFrames();
heldFrames.splice(0).forEach((fn) => setTimeout(fn, 0));

const fallbackDone = await fallbackPromise;
errors.restore();

assert.equal(queuedMoves, 20,
  'fallback enqueued exactly one 20-move scramble (no duplicate execution)');
assert.equal(fallbackDone, true, 'fallback scramble completed');
assert.equal(state.isBusy, false, 'busy lock is released after the fallback');
assert.equal(getWorkerStatus(), 'error', 'failed Worker is marked as error');
assert.equal(errors.messages.filter((m) => m.includes('[random-state scramble]')).length, 1,
  'fallback failure is reported exactly once');
assert.equal(state.currentSession.scrambleNotations.length, 20,
  'one fallback scramble reached the live session');

// --- 3b. Recovery: the next scramble tries the random-state path again ---
setWorkerFactory(() => new GoodWorker());
state.currentSession.scrambleNotations = [];
const recovered = await actionsMod.scrambleCubeRandomState(20);
assert.equal(recovered, true, 'scramble after a failure completes');
assert.equal(getWorkerStatus(), 'ready', 'Worker is re-initialized and ready');
assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R'],
  'a valid random-state scramble is applied after recovery');
assert.equal(state.isBusy, false, 'busy lock is released after recovery');

// --- 3c. Repeated trigger while a scramble runs is blocked ---
terminateWorker();
let releaseScramble = null;
class SlowWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      releaseScramble = () => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R' } });
    }
  }
  terminate() {}
}
setWorkerFactory(() => new SlowWorker());
await initializeWorker();

state.currentSession.scrambleNotations = [];
const firstRun = actionsMod.scrambleCubeRandomState(20);
const secondResult = await actionsMod.scrambleCubeRandomState(20);
assert.equal(secondResult, false, 'a second trigger during a scramble is rejected');
assert.equal(state.isBusy, true, 'busy lock is still held by the running scramble');
setTimeout(() => releaseScramble(), 5);
const firstResult = await firstRun;
assert.equal(firstResult, true, 'the first scramble still completes');
assert.equal(state.isBusy, false, 'busy lock is released after success');

// --- 3d. Generation error is reported and the app recovers ---
terminateWorker();
setWorkerFactory(() => new GenErrorWorker());
state.currentSession.scrambleNotations = [];
const genErrors = captureErrors();
const genDone = await actionsMod.scrambleCubeRandomState(20);
genErrors.restore();
assert.equal(genDone, true, 'generation error falls back to a working scramble');
assert.equal(genErrors.messages.some((m) => m.includes('generation boom')), true,
  'generation error is reported');
assert.equal(state.isBusy, false, 'busy lock is released after a generation error');

setWorkerFactory(() => new GoodWorker());
state.currentSession.scrambleNotations = [];
const afterGenError = await actionsMod.scrambleCubeRandomState(20);
assert.equal(afterGenError, true);
assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R'],
  'random-state generator works again after a generation error');

// --- 3e. Busy lock is released when the operation throws ---
terminateWorker();
setWorkerFactory(() => new FailInitWorker());
let threw = false;
try {
  await actionsMod.scrambleCubeRandomState({ valueOf() { throw new Error('moveCount boom'); } });
} catch (e) {
  threw = true;
  assert.match(e.message, /moveCount boom/);
}
assert.equal(threw, true, 'operation threw');
assert.equal(state.isBusy, false, 'busy lock is released after a thrown error');

console.log('PASS: random-state is the default scramble path (all checks)');
