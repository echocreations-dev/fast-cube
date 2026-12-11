/**
 * Regression test: whole-cube rotation metadata must survive the caller paths
 * that transform parsed notation into queued moves (not just enqueueMove()).
 *
 * Currently the most directly reachable caller is executeNotationMove(),
 * invoked by the notation buttons and keyboard shortcuts for x/x'/y/y'/z/z'.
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
const { state } = stateMod;
const { executeNotationMove } = actionsMod;

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } }

// Whole-cube rotations through executeNotationMove preserve whole: true.
for (const notation of ['x', "x'", 'x2', 'y', "y'", 'y2', 'z', "z'", 'z2']) {
  state.animationQueue = [];
  executeNotationMove(notation);
  check('executeNotationMove(' + notation + ') preserves whole: true', state.animationQueue.length === 1 && state.animationQueue[0].whole === true);
}

// Ordinary face move remains whole: false.
state.animationQueue = [];
executeNotationMove('R');
check('executeNotationMove(R) is not whole', state.animationQueue.length === 1 && state.animationQueue[0].whole === false);

// A face turn keeps its quarters.
state.animationQueue = [];
executeNotationMove("R2");
check('executeNotationMove(R2) keeps quarters=2', state.animationQueue.length === 1 && state.animationQueue[0].quarters === 2);

console.log('RESULT pass=' + pass + ' fail=' + fail);
if (fail > 0) process.exit(1);
