/**
 * Classic Web Worker for the vendored cube-solver random-state generator.
 *
 * The solver is initialized only once and reused for every request.
 * Messages from the main thread:
 *   { id, type: 'init' }                    -> { id, type: 'ready' }
 *   { id, type: 'scramble' }                -> { id, type: 'result', notation }
 *   { id, type: 'scramble', seed }          -> { id, type: 'result', notation }
 * Any failure is reported as { id, type: 'error', message }.
 *
 * A seed (a non-empty string or a finite number) makes the scramble
 * reproducible: the same seed gives the same notation while the vendored
 * solver bundle stays unchanged. The worker swaps a seeded PRNG in for
 * Math.random only for the duration of the call, then restores it.
 */
/* eslint-disable no-undef */
let solver = null;

const SEED_ERROR_PREFIX = 'Invalid seed';

// 32-bit FNV-1a over the seed text. Deterministic for every JavaScript engine.
function hashSeedString(value) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

// Normalize a seed to a uint32. A number uses its decimal text, so 42 and
// "42" give the same sequence. Throws a clear error for any other value.
function normalizeSeed(seed) {
  if (typeof seed === 'number') {
    if (!Number.isFinite(seed)) {
      throw new Error(SEED_ERROR_PREFIX + ': number must be finite (got ' + String(seed) + ')');
    }
    return hashSeedString(String(seed));
  }
  if (typeof seed === 'string') {
    if (seed.length === 0) {
      throw new Error(SEED_ERROR_PREFIX + ': string must not be empty');
    }
    return hashSeedString(seed);
  }
  throw new Error(SEED_ERROR_PREFIX + ': expected a string or a finite number');
}

// Mulberry32: small, fast, 32-bit seeded PRNG that returns values in [0, 1).
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ensureSolver() {
  if (solver) return solver;

  if (typeof cubeSolver === 'undefined') {
    importScripts('../vendor/cube-solver/cube-solver.js');
  }

  const cubeSolverGlobal = (typeof self !== 'undefined' && self.cubeSolver)
    ? self.cubeSolver
    : (typeof globalThis !== 'undefined' ? globalThis.cubeSolver : null);

  if (!cubeSolverGlobal || typeof cubeSolverGlobal.initialize !== 'function') {
    throw new Error('cubeSolver UMD global is not available in the worker');
  }

  cubeSolverGlobal.initialize('kociemba');
  solver = cubeSolverGlobal;
  return solver;
}

self.onmessage = function (event) {
  const data = (event && event.data) || {};
  const id = data.id;
  const type = data.type;

  try {
    if (type === 'init') {
      ensureSolver();
      self.postMessage({ id: id, type: 'ready' });
      return;
    }

    if (type === 'scramble') {
      const seeded = Object.prototype.hasOwnProperty.call(data, 'seed') && data.seed !== undefined;
      // Validate the seed before the solver work, so a bad seed fails fast.
      const rng = seeded ? mulberry32(normalizeSeed(data.seed)) : null;
      const cs = ensureSolver();

      const originalRandom = Math.random;
      let notation;
      try {
        if (rng) Math.random = rng;
        notation = cs.scramble();
      } finally {
        // Always restore, even when generation throws.
        Math.random = originalRandom;
      }

      if (typeof notation !== 'string' || notation.trim() === '') {
        throw new Error('cube-solver returned an empty scramble');
      }
      self.postMessage({ id: id, type: 'result', notation: notation });
      return;
    }

    self.postMessage({ id: id, type: 'error', message: 'Unknown worker request type: ' + String(type) });
  } catch (error) {
    const message = (error && (error.message || error.toString())) || 'Unknown worker error';
    self.postMessage({ id: id, type: 'error', message: message });
  }
};
