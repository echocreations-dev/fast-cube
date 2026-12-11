/**
 * Focused integration tests for the random-state scramble generator.
 * Run: node test_random_state_integration.mjs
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
globalThis.window = { innerWidth: 1024, addEventListener() { }, requestAnimationFrame() { return 0; }, location: { href: '' }, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
globalThis.requestAnimationFrame = function () { return 0; };

import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const base = process.cwd();

// --- 1. Worker loads the expected UMD global ---
const bundleSrc = fs.readFileSync(base + '/js/vendor/cube-solver/cube-solver.js', 'utf8');
const ctx = { console, Math, setTimeout, clearTimeout };
vm.createContext(ctx);
vm.runInContext(bundleSrc, ctx);
assert.equal(typeof ctx.cubeSolver, 'object', 'UMD global cubeSolver present');
assert.equal(typeof ctx.cubeSolver.initialize, 'function');
assert.equal(typeof ctx.cubeSolver.scramble, 'function');
assert.equal(typeof ctx.cubeSolver.solve, 'function');
ctx.cubeSolver.initialize('kociemba');
const sample = ctx.cubeSolver.scramble();
assert.equal(typeof sample, 'string');
assert.ok(sample.trim().length > 0);

// --- Module under test ---
const mod = await import(pathToFileURL(base + '/js/core/wcaRandomState.js').href);
const { validateScrambleNotation, setWorkerFactory, terminateWorker, initializeWorker, requestScramble, getWorkerStatus } = mod;

// --- 2/3/4/5. Worker lifecycle with mock ---
class MockWorker {
  constructor() { this.onmessage = null; this.onerror = null; this.inited = false; }
  postMessage(msg) {
    if (msg.type === 'init') {
      this.inited = true;
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else if (msg.type === 'scramble') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R F2 D L' } }), 5);
    }
  }
  terminate() {}
}
terminateWorker();
let factoryCalls = 0;
setWorkerFactory(() => { factoryCalls++; return new MockWorker(); });
await initializeWorker();
assert.equal(getWorkerStatus(), 'ready');
assert.equal(factoryCalls, 1);
const w1 = await requestScramble();
assert.equal(w1, 'U R F2 D L');
const w2 = await requestScramble();
assert.equal(w2, 'U R F2 D L');
assert.equal(factoryCalls, 1, 'worker reused, not recreated');

// Error handling
terminateWorker();
class ErrWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'error', message: 'boom' } }), 5);
  }
  terminate() {}
}
setWorkerFactory(() => new ErrWorker());
let thrown = false;
try { await initializeWorker(); } catch (e) { thrown = true; assert.match(e.message, /boom/); }
assert.equal(thrown, true);
assert.equal(getWorkerStatus(), 'error');

// --- 6/7/8. Strict notation validation ---
terminateWorker();
assert.equal(validateScrambleNotation('').valid, false);
assert.equal(validateScrambleNotation('   ').valid, false);
assert.equal(validateScrambleNotation(null).valid, false);
assert.equal(validateScrambleNotation('U X').valid, false);
assert.equal(validateScrambleNotation('x').valid, false, 'rotation rejected');
assert.equal(validateScrambleNotation('r').valid, false, 'wide rejected');
assert.equal(validateScrambleNotation('M').valid, false, 'slice rejected');
assert.equal(validateScrambleNotation('U2\'').valid, false, 'malformed rejected');
const ok = validateScrambleNotation('U R\' F2 D L');
assert.equal(ok.valid, true);
assert.equal(ok.tokens.length, 5);
assert.equal(ok.moves.length, 5);
assert.equal(ok.tokens.length, ok.moves.length);

// --- 9. Generated scramble passed to existing scramble sequence correctly ---
// Verify parsed moves carry axis/layer/dir/quarters
const mv = ok.moves[2]; // F2
assert.equal(mv.axis, 'z');
assert.equal(mv.layer, 1);
assert.equal(mv.quarters, 2);

// --- 10. Previous generator remains available as fallback ---
const actionsMod = await import(pathToFileURL(base + '/js/actions/actions.js').href);
assert.equal(typeof actionsMod.generateWCAScramble, 'function');
assert.equal(typeof actionsMod.scrambleCube, 'function');
assert.equal(typeof actionsMod.scrambleCubeRandomState, 'function');

// --- Direction compatibility: round-trip notation via parse/describe ---
const notationMod = await import(pathToFileURL(base + '/js/core/notation.js').href);
const { parseAlgorithmString, describeMove } = notationMod;
for (const tok of ['U','U\'','U2','D','D\'','D2','R','R\'','R2','L','L\'','L2','F','F\'','F2','B','B\'','B2']) {
  const parsed = parseAlgorithmString(tok);
  assert.equal(parsed.length, 1, tok + ' parses to one move');
  const back = describeMove(parsed[0]).notation;
  assert.equal(back, tok, tok + ' round-trips (got ' + back + ')');
}

// freecube simulation: apply scramble then inverses -> solved
const CubeMod = await import(pathToFileURL(base + '/js/vendor/freecube/cube.js').href);
const { Cube } = CubeMod;
function invertToken(t) {
  if (t.endsWith('2')) return t;
  if (t.endsWith("'")) return t.slice(0, -1);
  return t + "'";
}
const scrambleTokens = 'U R F2 D L'.split(' ');
const c = new Cube(null, []);
for (const t of scrambleTokens) {
  if (t.endsWith('2')) { c.move(t[0]); c.move(t[0]); } else { c.move(t); }
}
// apply inverses in reverse
for (let i = scrambleTokens.length - 1; i >= 0; i--) {
  const inv = invertToken(scrambleTokens[i]);
  if (inv.endsWith('2')) { c.move(inv[0]); c.move(inv[0]); } else { c.move(inv); }
}
const solved = new Cube(null, []);
assert.equal(JSON.stringify(c.blocks), JSON.stringify(solved.blocks), 'inverse returns to solved');

console.log('PASS: random-state integration (all checks)');
