/**
 * Regression test: whole-cube rotation metadata must survive the caller paths
 * that transform parsed notation into queued moves.
 *
 * Run: node test_whole_rotation_callers.mjs
 */
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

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
globalThis.document = { getElementById() { return makeEl(); }, querySelector() { return makeEl(); }, querySelectorAll() { return []; }, addEventListener() { }, createElement() { return makeEl(); } };
globalThis.window = { innerWidth: 1024, addEventListener() { }, requestAnimationFrame() { return 0; }, location: { href: '' }, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
globalThis.requestAnimationFrame = function () { return 0; };

const base = dirname(fileURLToPath(import.meta.url));
const { pathToFileURL } = await import('node:url');

const stateMod = await import(pathToFileURL(base + '/js/core/state.js').href);
const actionsMod = await import(pathToFileURL(base + '/js/actions/actions.js').href);
const algorithmsMod = await import(pathToFileURL(base + '/js/ui/algorithms.js').href);
const trainerMod = await import(pathToFileURL(base + '/js/ui/trainer.js').href);
const lessonsMod = await import(pathToFileURL(base + '/js/ui/lessons.js').href);
const hudMod = await import(pathToFileURL(base + '/js/ui/hud.js').href);

const { state } = stateMod;
const { executeNotationMove } = actionsMod;
const { runAlgorithm } = algorithmsMod;
const { setupCase, runCase } = trainerMod;
const { demoLessonStage } = lessonsMod;
const { runHudChipSteps } = hudMod;

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } }

function wholeFlags(queue) { return queue.map((q) => q.whole); }

// 1. executeNotationMove
state.animationQueue = [];
executeNotationMove('x');
check('executeNotationMove(x) whole true', state.animationQueue.length === 1 && state.animationQueue[0].whole === true);
state.animationQueue = [];
executeNotationMove('R');
check('executeNotationMove(R) whole false', state.animationQueue.length === 1 && state.animationQueue[0].whole === false);
state.animationQueue = [];
executeNotationMove('R2');
check('executeNotationMove(R2) quarters 2', state.animationQueue.length === 1 && state.animationQueue[0].quarters === 2);

// 2. runAlgorithm (algorithms) with a rotation-containing alg
state.animationQueue = [];
runAlgorithm({ alg: "y R U R'" });
check('runAlgorithm whole flags', wholeFlags(state.animationQueue).includes(true));
state.animationQueue = [];
runAlgorithm({ alg: 'R U R' });
check('runAlgorithm ordinary all non-whole', state.animationQueue.every((q) => q.whole === false));

// 3. trainer setupCase (uses inverseMoves) and runCase
state.animationQueue = [];
setupCase({ alg: "y R U R'" });
check('setupCase whole flags', wholeFlags(state.animationQueue).includes(true));
state.animationQueue = [];
runCase({ alg: "y R U R'" });
check('runCase whole flags', wholeFlags(state.animationQueue).includes(true));
state.animationQueue = [];
runCase({ alg: 'R U R' });
check('runCase ordinary all non-whole', state.animationQueue.every((q) => q.whole === false));

// 4. lessons demoLessonStage with override
state.animationQueue = [];
demoLessonStage("y R U R'");
check('demoLessonStage whole flags', wholeFlags(state.animationQueue).includes(true));
state.animationQueue = [];
demoLessonStage('R U R');
check('demoLessonStage ordinary all non-whole', state.animationQueue.every((q) => q.whole === false));

// 5. hud runHudChipSteps
state.animationQueue = [];
const solMoves = [{ axis: 'y', layer: null, dir: -1, quarters: 1, whole: true }, { axis: 'x', layer: 1, dir: -1, quarters: 2, whole: false }];
runHudChipSteps(0, solMoves);
check('runHudChipSteps step0 whole true', state.animationQueue.length === 1 && state.animationQueue[0].whole === true);
state.animationQueue = [];
runHudChipSteps(1, solMoves);
check('runHudChipSteps step1 includes whole true', state.animationQueue.some((q) => q.whole === true));
check('runHudChipSteps step1 quarters 2 preserved', state.animationQueue.some((q) => q.quarters === 2));

// x/x'/x2 etc. through executeNotationMove already covered above; add y/z doubles
state.animationQueue = [];
executeNotationMove('z2');
check('executeNotationMove(z2) whole true', state.animationQueue.length === 1 && state.animationQueue[0].whole === true);

console.log('RESULT pass=' + pass + ' fail=' + fail);
if (fail > 0) process.exit(1);
