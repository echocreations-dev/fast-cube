/**
 * Focused tests for Task 10: optional seeded random-state scrambles.
 * Run: node test_random_state_seed.mjs
 *
 * Test environments (no browser, no mocks for the solver):
 *  - The real vendored cube-solver bundle is loaded into a Node VM context that
 *    emulates a worker global (self, postMessage, importScripts). The real
 *    worker script runs in that context, so seed handling, the PRNG hook and
 *    the Math.random restore are exercised for real.
 *  - The action-level checks use the real action and worker-manager modules
 *    with a mock Worker (no worker threads), following the existing tests.
 * No real browser or Three.js rendering is used anywhere.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const base = process.cwd();

// Minimal THREE/DOM mocks: config/faces.js reads THREE when a module imports it.
// No rendering happens; the app modules below run for real.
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
    get(t, p) {
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'then') return undefined;
      return makeEl();
    },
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

const bundleSrc = fs.readFileSync(base + '/js/vendor/cube-solver/cube-solver.js', 'utf8');
const workerSrc = fs.readFileSync(base + '/js/workers/cubeSolver.worker.js', 'utf8');

const TOKEN = /^[UDRLFB](?:'|2)?$/;
function tokensOf(notation) {
  assert.equal(typeof notation, 'string', 'notation is a string');
  const tokens = notation.trim().split(/\s+/).filter(Boolean);
  assert.ok(tokens.length > 0, 'notation is not empty');
  for (const token of tokens) {
    assert.match(token, TOKEN, 'valid face-turn token: ' + token);
  }
  return tokens;
}

/* --------------------------------------------------------------------------
 * 1. Real worker script in a VM worker-like context, real solver bundle
 * ------------------------------------------------------------------------ */
function createWorkerEnv() {
  const outbox = [];
  const sandbox = {
    console: { log() { }, warn() { }, error() { }, info() { } },
    setTimeout,
    clearTimeout,
    __post(msg) { outbox.push(msg); }
  };
  let context = null;
  sandbox.importScripts = function () {
    vm.runInContext(bundleSrc, context);
  };
  context = vm.createContext(sandbox);
  vm.runInContext(
    'globalThis.self = globalThis;\n' +
    'globalThis.postMessage = function (msg) { __post(msg); };',
    context
  );
  vm.runInContext(workerSrc, context);

  const onmessage = vm.runInContext('self.onmessage', context);
  return {
    context,
    outbox,
    originalRandom: vm.runInContext('Math.random', context),
    currentRandom() { return vm.runInContext('Math.random', context); },
    request(data) {
      const before = outbox.length;
      onmessage({ data: data });
      const answers = outbox.slice(before);
      assert.equal(answers.length, 1, 'worker answered exactly once');
      return answers[0];
    }
  };
}

function initEnv(env, id) {
  const reply = env.request({ id: id, type: 'init' });
  assert.equal(reply.type, 'ready', 'real solver initialized in the VM worker');
  return env;
}

// --- Test 1: same numeric seed twice -> identical notation ---
const env1 = createWorkerEnv();
assert.notEqual(typeof env1.originalRandom, 'undefined', 'VM worker has Math.random');
initEnv(env1, 1);

const numericA = env1.request({ id: 2, type: 'scramble', seed: 123456789 });
const numericB = env1.request({ id: 3, type: 'scramble', seed: 123456789 });
assert.equal(numericA.type, 'result', 'seeded request succeeded: ' + numericA.message);
assert.equal(numericB.type, 'result');
tokensOf(numericA.notation);
assert.equal(numericB.notation, numericA.notation, 'same numeric seed gives the same notation');
console.log('SEED numeric 123456789:', numericA.notation);

// --- Test 2: same string seed twice -> identical notation ---
const stringA = env1.request({ id: 4, type: 'scramble', seed: 'task-10-seed' });
const stringB = env1.request({ id: 5, type: 'scramble', seed: 'task-10-seed' });
assert.equal(stringA.type, 'result', 'string-seeded request succeeded: ' + stringA.message);
assert.equal(stringB.type, 'result');
tokensOf(stringA.notation);
assert.equal(stringB.notation, stringA.notation, 'same string seed gives the same notation');
console.log('SEED string "task-10-seed":', stringA.notation);

// --- Test 3: same seed across fresh Worker instances -> identical notation ---
const env2 = createWorkerEnv();
initEnv(env2, 1);
const freshInstance = env2.request({ id: 2, type: 'scramble', seed: 'task-10-seed' });
assert.equal(freshInstance.type, 'result');
assert.equal(freshInstance.notation, stringA.notation,
  'a fresh Worker gives the same notation for the same seed');

// --- Test 4: different seeds are accepted and give valid notation ---
const other1 = env1.request({ id: 6, type: 'scramble', seed: 1 });
const other2 = env1.request({ id: 7, type: 'scramble', seed: 2 });
assert.equal(other1.type, 'result');
assert.equal(other2.type, 'result');
tokensOf(other1.notation);
tokensOf(other2.notation);
assert.notEqual(other1.notation, other2.notation, 'different seeds give different notation');
const otherString = env1.request({ id: 8, type: 'scramble', seed: 'another seed' });
assert.equal(otherString.type, 'result');
tokensOf(otherString.notation);

// --- Test 5: no seed still produces valid notation (normal random path) ---
const unseeded = env1.request({ id: 9, type: 'scramble' });
assert.equal(unseeded.type, 'result', 'unseeded request succeeded: ' + unseeded.message);
tokensOf(unseeded.notation);
console.log('SEED free (no seed):', unseeded.notation);

// --- Test 6: invalid seed values are rejected clearly ---
const invalidSeeds = [NaN, Infinity, -Infinity, {}, [], true, '', null];
for (const bad of invalidSeeds) {
  const reply = env1.request({ id: 100, type: 'scramble', seed: bad });
  assert.equal(reply.type, 'error', 'invalid seed rejected: ' + String(bad));
  assert.match(reply.message, /Invalid seed/, 'clear seed error for ' + String(bad));
}
// A rejected seed must not break the next request.
const afterInvalid = env1.request({ id: 101, type: 'scramble', seed: 123456789 });
assert.equal(afterInvalid.notation, numericA.notation, 'seeding still works after a rejection');

// --- Test 7: Math.random is restored after successful generation ---
assert.equal(env1.currentRandom(), env1.originalRandom,
  'Math.random is restored after a successful seeded scramble');
assert.equal(env2.currentRandom(), env2.originalRandom,
  'Math.random is restored in a second Worker after seeded scrambles');

// --- Test 8: Math.random is restored after a generation error ---
const restoreSolver = vm.runInContext(
  '(function () {\n' +
  '  var original = cubeSolver.scramble;\n' +
  '  cubeSolver.scramble = function () { throw new Error("seeded generation boom"); };\n' +
  '  return function () { cubeSolver.scramble = original; };\n' +
  '})()',
  env1.context
);
const failedSeeded = env1.request({ id: 102, type: 'scramble', seed: 'boom-seed' });
assert.equal(failedSeeded.type, 'error', 'generation error is reported');
assert.match(failedSeeded.message, /seeded generation boom/);
assert.equal(env1.currentRandom(), env1.originalRandom,
  'Math.random is restored after a generation error');
restoreSolver();
const afterError = env1.request({ id: 103, type: 'scramble', seed: 123456789 });
assert.equal(afterError.notation, numericA.notation, 'seeded output is stable after an error');

/* --------------------------------------------------------------------------
 * 2. Main-thread API: the seed is sent only when provided
 * ------------------------------------------------------------------------ */
const wca = await import(pathToFileURL(base + '/js/core/wcaRandomState.js').href);
const { setWorkerFactory, terminateWorker, initializeWorker, requestScramble } = wca;

const sent = [];
class RecordingWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    sent.push(msg);
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R' } }), 5);
    }
  }
  terminate() { }
}

terminateWorker();
setWorkerFactory(() => new RecordingWorker());
await initializeWorker();
sent.length = 0;
const plainResult = await requestScramble();
assert.equal(plainResult, 'U R');
const seededResult = await requestScramble(42);
assert.equal(seededResult, 'U R');
const seededStringResult = await requestScramble('abc');
assert.equal(seededStringResult, 'U R');

const scrambleMessages = sent.filter((m) => m.type === 'scramble');
assert.equal(scrambleMessages.length, 3, 'three scramble requests were sent');
assert.equal(Object.prototype.hasOwnProperty.call(scrambleMessages[0], 'seed'), false,
  'no seed field when no seed is provided');
assert.equal(scrambleMessages[1].seed, 42, 'numeric seed is sent to the Worker');
assert.equal(scrambleMessages[2].seed, 'abc', 'string seed is sent to the Worker');
terminateWorker();

/* --------------------------------------------------------------------------
 * 3. Action behaviour with a mock Worker (no worker threads, no browser)
 * ------------------------------------------------------------------------ */
const turnsMod = await import(pathToFileURL(base + '/js/core/turns.js').href);
const actionsMod = await import(pathToFileURL(base + '/js/actions/actions.js').href);
const { state } = await import(pathToFileURL(base + '/js/core/state.js').href);

const drainFrames = () => {
  globalThis.window.requestAnimationFrame = (fn) => setTimeout(() => {
    try { turnsMod.tickTurns(16); } catch (e) { /* ignore */ }
    fn();
  }, 0);
  globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;
};

function captureErrors() {
  const messages = [];
  const original = console.error;
  console.error = (...args) => { messages.push(args.map(String).join(' ')); };
  return { messages, restore() { console.error = original; } };
}

function resetScrambleState() {
  state.currentSession.scrambleNotations = [];
  state.animationQueue = [];
  state.activeTurn = null;
  state.isBusy = false;
}

class SeededFailWorker {
  constructor() { this.onmessage = null; this.onerror = null; this.seen = []; }
  postMessage(msg) {
    this.seen.push(msg);
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'error', message: 'seeded generator boom' } }), 5);
    }
  }
  terminate() { }
}

// --- Test 9: a seeded failure does not trigger the legacy fallback ---
terminateWorker();
const failWorker = new SeededFailWorker();
setWorkerFactory(() => failWorker);
resetScrambleState();

// Hold animation frames so any enqueued move would stay visible.
globalThis.window.requestAnimationFrame = () => 0;
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

const errors = captureErrors();
const seededDone = await actionsMod.scrambleCubeRandomState(20, { seed: 98765 });
errors.restore();

assert.equal(failWorker.seen.some((m) => m.type === 'scramble' && m.seed === 98765), true,
  'the seed reached the Worker');
assert.equal(seededDone, false, 'a seeded failure returns failure');
assert.equal(state.isBusy, false, 'the busy lock is released after a seeded failure');
assert.equal(state.animationQueue.length, 0, 'no fallback moves were queued');
assert.equal(state.currentSession.scrambleNotations.length, 0, 'no fallback scramble was applied');
assert.equal(errors.messages.filter((m) => m.includes('[random-state scramble]')).length, 1,
  'the seeded failure is reported once');
assert.equal(errors.messages.some((m) => m.includes('seeded generator boom')), true,
  'the seeded failure message is reported');

// --- Test 10: unseeded fallback behavior is unchanged ---
terminateWorker();
setWorkerFactory(() => new SeededFailWorker());
resetScrambleState();
drainFrames();
const fallbackErrors = captureErrors();
const fallbackDone = await actionsMod.scrambleCubeRandomState(20);
fallbackErrors.restore();
assert.equal(fallbackDone, true, 'an unseeded failure still falls back to a working scramble');
assert.equal(state.isBusy, false, 'the busy lock is released after the fallback');
assert.equal(state.currentSession.scrambleNotations.length, 20,
  'the legacy fallback applied exactly one 20-move scramble');
assert.equal(fallbackErrors.messages.some((m) => m.includes('using fallback') || m.includes('[random-state scramble]')), true,
  'the fallback is still reported');

/* --------------------------------------------------------------------------
 * 4. Action-level seed validation (Task 10 fix)
 *
 * The mock Worker below forwards messages to the real worker script running
 * in the VM from section 1, so the rejection of "seed: null" comes from the
 * real worker validation, not from a hand-written error string.
 * ------------------------------------------------------------------------ */
class RealWorkerBridge {
  constructor(env) { this.env = env; this.onmessage = null; this.onerror = null; this.seen = []; }
  postMessage(msg) {
    this.seen.push(msg);
    setTimeout(() => {
      let reply;
      try {
        reply = this.env.request(msg);
      } catch (e) {
        reply = { id: msg.id, type: 'error', message: (e && e.message) || String(e) };
      }
      if (this.onmessage) this.onmessage({ data: reply });
    }, 0);
  }
  terminate() { }
}

// --- Test 11: seed: null is sent to the Worker, rejected there, no fallback ---
terminateWorker();
const nullSeedWorker = new RealWorkerBridge(env1);
setWorkerFactory(() => nullSeedWorker);
resetScrambleState();

// Hold animation frames so any enqueued move would stay visible.
globalThis.window.requestAnimationFrame = () => 0;
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

const nullErrors = captureErrors();
const nullDone = await actionsMod.scrambleCubeRandomState(20, { seed: null });
nullErrors.restore();

const nullScrambleMessage = nullSeedWorker.seen.find((m) => m.type === 'scramble');
assert.ok(nullScrambleMessage, 'a scramble request reached the Worker');
assert.equal(Object.prototype.hasOwnProperty.call(nullScrambleMessage, 'seed'), true,
  'an explicit null seed is still sent to the Worker');
assert.equal(nullScrambleMessage.seed, null, 'the sent seed is null');
assert.equal(nullDone, false, 'an invalid null seed returns failure');
assert.equal(state.isBusy, false, 'the busy lock is released after the null-seed rejection');
assert.equal(state.animationQueue.length, 0, 'no fallback moves were queued for seed: null');
assert.equal(state.currentSession.scrambleNotations.length, 0, 'no fallback scramble was applied for seed: null');
assert.equal(nullErrors.messages.some((m) => m.includes('[random-state scramble]')), true,
  'the null-seed failure is reported');
assert.equal(nullErrors.messages.some((m) => m.includes('Invalid seed')), true,
  'the failure comes from the real worker seed validation');

// --- Test 12: seed: undefined is treated as no seed ---
terminateWorker();
const undefinedSeedSent = [];
class UndefinedSeedWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    undefinedSeedSent.push(msg);
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R' } }), 5);
    }
  }
  terminate() { }
}
setWorkerFactory(() => new UndefinedSeedWorker());
resetScrambleState();
drainFrames();
const undefinedErrors = captureErrors();
const undefinedDone = await actionsMod.scrambleCubeRandomState(20, { seed: undefined });
undefinedErrors.restore();

const undefinedScrambleMessage = undefinedSeedSent.find((m) => m.type === 'scramble');
assert.ok(undefinedScrambleMessage, 'an unseeded scramble request reached the Worker');
assert.equal(Object.prototype.hasOwnProperty.call(undefinedScrambleMessage, 'seed'), false,
  'seed: undefined sends no seed field');
assert.equal(undefinedDone, true, 'seed: undefined keeps the normal scramble behavior');
assert.equal(state.isBusy, false, 'the busy lock is released after an unseeded scramble');

console.log('PASS: seeded random-state scrambles (all checks)');
