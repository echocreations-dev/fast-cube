/**
 * Focused integration tests for the random-state scramble generator.
 * Run: node test_random_state_integration.mjs
 *
 * Notes on scope:
 *  - Parser round-trip checks below exercise notation.js parse/describe only.
 *  - The freecube simulator inverse check exercises a pure JS cube model.
 *  - Actual live Three.js rendering/rotation behavior is browser-only and is
 *    NOT exercised here; no claim of a real 3D browser test is made.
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
globalThis.window = { innerWidth: 1024, addEventListener() { }, requestAnimationFrame(cb) { return setTimeout(() => cb(), 0); }, location: { href: '' }, devicePixelRatio: 1 };
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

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
const turnsMod = await import(pathToFileURL(base + '/js/core/turns.js').href);
const mod = await import(pathToFileURL(base + '/js/core/wcaRandomState.js').href);
const { validateScrambleNotation, setWorkerFactory, terminateWorker, initializeWorker, requestScramble, getWorkerStatus, setWorkerTimeouts } = mod;

// Drain instant scramble queue through the render loop in Node.
const origRaf = globalThis.window.requestAnimationFrame;
globalThis.window.requestAnimationFrame = (cb) => setTimeout(() => { try { turnsMod.tickTurns(16); } catch (e) { /* ignore */ } cb(); }, 0);
globalThis.requestAnimationFrame = globalThis.window.requestAnimationFrame;

// --- 2. Worker lifecycle with mock ---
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

// --- 3. Strict notation validation ---
terminateWorker();
assert.equal(validateScrambleNotation('').valid, false);
assert.equal(validateScrambleNotation('   ').valid, false);
assert.equal(validateScrambleNotation(null).valid, false);
assert.equal(validateScrambleNotation('U X').valid, false);
assert.equal(validateScrambleNotation('x').valid, false, 'rotation rejected');
assert.equal(validateScrambleNotation('r').valid, false, 'wide rejected');
assert.equal(validateScrambleNotation('M').valid, false, 'slice rejected');
assert.equal(validateScrambleNotation("U2'").valid, false, 'malformed rejected');
const ok = validateScrambleNotation("U R' F2 D L");
assert.equal(ok.valid, true);
assert.equal(ok.tokens.length, 5);
assert.equal(ok.moves.length, 5);
assert.equal(ok.tokens.length, ok.moves.length);

// Parsed move carries expected fields.
const mv = ok.moves[2]; // F2
assert.equal(mv.axis, 'z');
assert.equal(mv.layer, 1);
assert.equal(mv.quarters, 2);

// --- 4. Crash recovery ---
terminateWorker();
class CrashWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else if (msg.type === 'scramble') {
      setTimeout(() => { if (this.onerror) this.onerror(new Error('boom crash')); }, 5);
    }
  }
  terminate() { this.terminated = true; }
}
setWorkerFactory(() => new CrashWorker());
await initializeWorker();
assert.equal(getWorkerStatus(), 'ready');
let crashed = false;
try { await requestScramble(); } catch (e) { crashed = true; assert.match(e.message, /crash/); }
assert.equal(crashed, true);
assert.equal(getWorkerStatus(), 'error');
// Replace and init successfully.
terminateWorker();
class GoodWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else if (msg.type === 'scramble') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'U R' } }), 5);
    }
  }
  terminate() {}
}
setWorkerFactory(() => new GoodWorker());
await initializeWorker();
assert.equal(getWorkerStatus(), 'ready');
const recovered = await requestScramble();
assert.equal(recovered, 'U R');

// --- 5. Timeouts ---
terminateWorker();
setWorkerTimeouts({ init: 50, scramble: 50 });
class NeverWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage() {}
  terminate() { this.terminated = true; }
}
setWorkerFactory(() => new NeverWorker());
let tThrown = false;
try { await initializeWorker(); } catch (e) { tThrown = true; assert.match(e.message, /timed out/i); }
assert.equal(tThrown, true);
assert.equal(getWorkerStatus(), 'error');

// generation timeout
terminateWorker();
class InitOnly extends NeverWorker {
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    }
  }
}
setWorkerFactory(() => new InitOnly());
await initializeWorker();
assert.equal(getWorkerStatus(), 'ready');
tThrown = false;
try { await requestScramble(); } catch (e) { tThrown = true; assert.match(e.message, /timed out/i); }
assert.equal(tThrown, true);
assert.equal(getWorkerStatus(), 'error');

// retry after timeout
terminateWorker();
setWorkerFactory(() => new GoodWorker());
await initializeWorker();
assert.equal(getWorkerStatus(), 'ready');
const afterTimeout = await requestScramble();
assert.equal(afterTimeout, 'U R');

// Restore default timeouts.
setWorkerTimeouts({ init: 30000, scramble: 20000 });

// --- 6. Direction compatibility (parser round-trip only) ---
const notationMod = await import(pathToFileURL(base + '/js/core/notation.js').href);
const { parseAlgorithmString, describeMove } = notationMod;
for (const tok of ['U',"U'","U2",'D',"D'","D2",'R',"R'","R2",'L',"L'","L2",'F',"F'","F2",'B',"B'","B2"]) {
  const parsed = parseAlgorithmString(tok);
  assert.equal(parsed.length, 1, tok + ' parses to one move');
  const back = describeMove(parsed[0]).notation;
  assert.equal(back, tok, tok + ' round-trips (got ' + back + ')');
}
// (freecube simulator inverse test below; live Three.js direction is browser-only.)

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
for (let i = scrambleTokens.length - 1; i >= 0; i--) {
  const inv = invertToken(scrambleTokens[i]);
  if (inv.endsWith('2')) { c.move(inv[0]); c.move(inv[0]); } else { c.move(inv); }
}
const solved = new Cube(null, []);
assert.equal(JSON.stringify(c.blocks), JSON.stringify(solved.blocks), 'inverse returns to solved');

// --- 7. Integration: valid generated notation -> quarter-move objects ---
const val = validateScrambleNotation('U R F2 D L');
assert.equal(val.valid, true);
const quarterMoves = val.moves.map((m) => ({
  axis: m.axis,
  layer: m.layer,
  dir: m.dir,
  quarters: m.quarters || 1
}));
assert.equal(quarterMoves.length, 5);
assert.deepEqual(quarterMoves[0], { axis: 'y', layer: 1, dir: -1, quarters: 1 });
assert.deepEqual(quarterMoves[2], { axis: 'z', layer: 1, dir: -1, quarters: 2 });

// --- 8. Random-state action passes moves into existing scramble execution path ---
const actionsMod = await import(pathToFileURL(base + '/js/actions/actions.js').href);
assert.equal(typeof actionsMod.generateWCAScramble, 'function');
assert.equal(typeof actionsMod.scrambleCube, 'function');
assert.equal(typeof actionsMod.scrambleCubeRandomState, 'function');

const stateMod = await import(pathToFileURL(base + '/js/core/state.js').href);
const { state } = stateMod;

terminateWorker();
setWorkerFactory(() => new GoodWorker());
await initializeWorker();
const done = await actionsMod.scrambleCubeRandomState(20);
assert.equal(done, true);
assert.deepEqual(state.currentSession.scrambleNotations, ['U', 'R']);

// --- 9. Invalid notation never reaches execution path ---
terminateWorker();
class InvalidWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    if (msg.type === 'init') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'ready' } }), 5);
    } else if (msg.type === 'scramble') {
      setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'result', notation: 'X U' } }), 5);
    }
  }
  terminate() {}
}
setWorkerFactory(() => new InvalidWorker());
state.currentSession.scrambleNotations = [];
const beforeNotations = state.currentSession.scrambleNotations.slice();
const invalidDone = await actionsMod.scrambleCubeRandomState(20);
assert.equal(invalidDone, true);
// Fallback scramble was used, not the invalid token; and no 'X' reached session.
assert.ok(!state.currentSession.scrambleNotations.includes('X'), 'invalid token did not reach execution path');

// --- 10. Worker init failure triggers explicit legacy fallback ---
terminateWorker();
class FailInitWorker {
  constructor() { this.onmessage = null; this.onerror = null; }
  postMessage(msg) {
    setTimeout(() => this.onmessage({ data: { id: msg.id, type: 'error', message: 'init failed' } }), 5);
  }
  terminate() {}
}
setWorkerFactory(() => new FailInitWorker());
state.currentSession.scrambleNotations = [];
const fallbackDone = await actionsMod.scrambleCubeRandomState(20);
assert.equal(fallbackDone, true);
assert.equal(getWorkerStatus(), 'error');
assert.ok(state.currentSession.scrambleNotations.length > 0, 'legacy fallback produced a scramble');

console.log('PASS: random-state integration (all checks)');
