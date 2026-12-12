/**
 * Focused test for Task 09A: lesson setup scrambles use the random-state path.
 * Run: node test_lesson_setup_scramble.mjs
 *
 * No browser and no Three.js are used. The scene/cube modules run against a
 * minimal mock of THREE, document and window, so the lesson functions execute
 * for real but no rendering happens. The test proves which generator ran by
 * checking the move notation that reaches the cube:
 *  - the mock Worker returns 'U R' (a random-state scramble)
 *  - the legacy generator always returns about 20 random moves
 * So a session that contains exactly ['U', 'R'] came from the Worker.
 *
 * It also has narrow structural checks that no lesson setup path calls the
 * legacy generator directly.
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
  innerHeight: 768,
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
const load = (rel) => import(pathToFileURL(base + '/' + rel).href);

/* --------------------------------------------------------------------------
 * 1. Narrow structural check: no lesson setup path calls the legacy generator
 * ------------------------------------------------------------------------ */
const lessonsSrc = fs.readFileSync(base + '/js/ui/lessons.js', 'utf8');
assert.equal((lessonsSrc.match(/\bscrambleCube\(/g) || []).length, 0,
  'lessons.js has no direct legacy scrambleCube() call');
assert.match(lessonsSrc, /import \{[^}]*scrambleCubeRandomState[^}]*\} from '\.\.\/actions\/actions\.js'/,
  'lessons.js imports the random-state scramble action');

const callSites = (name) => {
  const start = lessonsSrc.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' exists in lessons.js');
  const rest = lessonsSrc.slice(start);
  const next = rest.indexOf('\nexport ');
  return next === -1 ? rest : rest.slice(0, next);
};
for (const fn of ['startLessonMode', 'goToLessonStage', 'tickLessonMode']) {
  assert.match(callSites(fn), /await scrambleCubeRandomState\(20\)/,
    fn + ' waits for a random-state scramble');
}

/* --------------------------------------------------------------------------
 * 2. Behaviour: the real lesson module applies a Worker scramble
 * ------------------------------------------------------------------------ */
const turnsMod = await load('js/core/turns.js');
const wca = await load('js/core/wcaRandomState.js');
const actionsMod = await load('js/actions/actions.js');
const lessons = await load('js/ui/lessons.js');
const { state } = await load('js/core/state.js');

// Drain animated scramble moves through the turn engine like the render loop.
globalThis.window.requestAnimationFrame = (fn) => setTimeout(() => {
  try { turnsMod.tickTurns(16); } catch (e) { /* ignore */ }
  fn();
}, 0);
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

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

wca.terminateWorker();
wca.setWorkerFactory(() => new GoodWorker());

const resetSession = () => {
  state.currentSession.scrambleNotations = [];
  state.animationQueue = [];
  state.activeTurn = null;
};

// --- 2a. startLessonMode() ---
resetSession();
state.lessonMode = false;
state.lessonProgress = [false, false, false, false];
state.lessonStage = 0;
state.isBusy = false;
await lessons.startLessonMode();
assert.equal(state.isBusy, false, 'no busy lock is left after lesson start');
assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R'],
  'startLessonMode applies the random-state worker scramble, not the legacy generator');
assert.equal(state.lessonMode, true, 'lesson mode is on');
assert.equal(state.lessonStage, 0, 'lesson starts at the first unfinished stage');

// --- 2b. goToLessonStage() ---
resetSession();
await lessons.goToLessonStage(2);
assert.equal(state.isBusy, false, 'no busy lock is left after a stage jump');
assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R'],
  'goToLessonStage applies the random-state worker scramble');
assert.equal(state.lessonStage, 2, 'the requested stage is active');

// --- 2c. tickLessonMode() stage transition ---
// Under the THREE mock, stage 0 reports complete, so the tick advances to
// stage 1 and must scramble through the random-state path.
resetSession();
state.lessonStage = 0;
state.lessonMode = true;
state.isBusy = false;
await lessons.tickLessonMode();
assert.equal(state.lessonStage, 1, 'the stage transition advanced to stage 1');
assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R'],
  'the stage transition applies the random-state worker scramble');
assert.equal(state.currentSession.scrambleNotations.length, 2,
  'the transition scrambles exactly once');

console.log('PASS: lesson setup scrambles use the random-state generator (all checks)');
