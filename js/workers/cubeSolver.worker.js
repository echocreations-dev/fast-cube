/**
 * Classic Web Worker for the vendored cube-solver random-state generator.
 *
 * The solver is initialized only once and reused for every request.
 * Messages from the main thread:
 *   { id, type: 'init' }      -> { id, type: 'ready' }
 *   { id, type: 'scramble' }  -> { id, type: 'result', notation }
 * Any failure is reported as { id, type: 'error', message }.
 */
/* eslint-disable no-undef */
let solver = null;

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
      const cs = ensureSolver();
      const notation = cs.scramble();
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
