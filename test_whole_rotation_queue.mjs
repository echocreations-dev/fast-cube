/**
 * Regression test: enqueueMove() must preserve the "whole" flag (and all other
 * metadata) when constructing the queued move object.
 *
 * Run: node test_whole_rotation_queue.mjs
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
globalThis.document = { getElementById() { return makeEl(); }, querySelector() { return makeEl(); }, querySelectorAll() { return []; }, addEventListener() { }, createElement() { return makeEl(); } };
globalThis.window = { innerWidth: 1024, addEventListener() { }, requestAnimationFrame() { }, location: { href: '' }, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };

import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
const base = dirname(fileURLToPath(import.meta.url));
const turnsMod = await import(pathToFileURL(base + '/js/core/turns.js').href);
const stateMod = await import(pathToFileURL(base + '/js/core/state.js').href);
const { enqueueMove } = turnsMod;
const { state } = stateMod;

let pass = 0, fail = 0;
function check(name, cond) { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name); } }

state.animationQueue = [];
enqueueMove({ axis: 'x', layer: 1, dir: -1, quarters: 1 });
check('normal face move is not whole', state.animationQueue.length === 1 && state.animationQueue[0].whole === false);

for (const ax of ['x', 'y', 'z']) {
  state.animationQueue = [];
  enqueueMove({ axis: ax, layer: null, dir: -1, quarters: 1, whole: true });
  check(ax + ' preserves whole: true', state.animationQueue[0].whole === true);
}
for (const ax of ['x', 'y', 'z']) {
  state.animationQueue = [];
  enqueueMove({ axis: ax, layer: null, dir: 1, quarters: 1, whole: true });
  check(ax + "' preserves whole: true", state.animationQueue[0].whole === true);
}
for (const ax of ['x', 'y', 'z']) {
  state.animationQueue = [];
  enqueueMove({ axis: ax, layer: null, dir: -1, quarters: 2, whole: true });
  check(ax + '2 preserves whole: true', state.animationQueue[0].whole === true);
}

state.animationQueue = [];
enqueueMove({ axis: 'y', layer: -1, dir: 1, quarters: 2, duration: 300, pauseAfter: 50, source: 'scramble', instant: true, fromPlan: true }, false);
const q = state.animationQueue[0];
check('axis preserved', q.axis === 'y');
check('layer preserved', q.layer === -1);
check('dir preserved', q.dir === 1);
check('quarters preserved', q.quarters === 2);
check('duration preserved', q.duration === 300 * 1.35);
check('pauseAfter preserved', q.pauseAfter === 50);
check('source preserved', q.source === 'scramble');
check('instant preserved', q.instant === true);
check('fromPlan preserved', q.fromPlan === true);
check('recordHistory preserved', q.recordHistory === false);

console.log('RESULT pass=' + pass + ' fail=' + fail);
if (fail > 0) process.exit(1);
