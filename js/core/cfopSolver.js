/**
 * Runs the vendored freecube rule-based CFOP solver on the current cube state.
 * Returns an array of our move objects ({axis, layer, dir, quarters}) or null
 * when the state cannot be solved this way (slice/wide moves, failure).
 */
import { Cube } from '../vendor/freecube/cube.js';
import { Solver } from '../vendor/freecube/solver.js';
import { state } from './state.js';
import { describeMove } from './notation.js';
import { parseAlgorithmString, compressNotations } from './notation.js';

const SLICE_NOTATIONS = new Set(['M', "M'", 'M2', 'E', "E'", 'E2', 'S', "S'", 'S2']);

let cachedKey = null;
let cachedValue = null;

// The vendored solver only knows quarter turns. Expand R2 into R R so it
// reads the real cube state. Without this it silently ignores every double
// move and returns a solution for a different scramble.
function expandDoubleMoves(moves) {
  const out = [];
  for (const move of moves) {
    if (typeof move === 'string' && move.endsWith('2')) {
      const base = move.slice(0, -1);
      out.push(base, base);
    } else {
      out.push(move);
    }
  }
  return out;
}

function stateKey() {
  const h = state.moveHistory;
  if (h.length === 0) return '0';
  return h.map((m) => `${m.axis}${m.layer}${m.dir}`).join(',');
}

function solveFromNotations(moves) {
  if (moves.some((m) => SLICE_NOTATIONS.has(m))) return null;

  const input = expandDoubleMoves(moves);
  let result = null;
  try {
    const c = new Cube(null, input);
    const s = new Solver(c);
    const cross = s.solveCross() || [];
    const c2 = new Cube(null, input);
    cross.forEach((step) => { if (step) c2.move(step); });
    const s2 = new Solver(c2);
    const f2l = s2.solveF2L() || [];
    f2l.forEach((step) => { if (step) c2.move(step); });
    const s3 = new Solver(c2);
    const oll = s3.solveOLL();
    if (oll) c2.move(oll);
    const s4 = new Solver(c2);
    const pll = s4.solvePLL();
    if (pll) c2.move(pll);

    const solved = new Cube(null, []);
    if (JSON.stringify(c2.blocks) !== JSON.stringify(solved.blocks)) {
      return null;
    }

    const notationList = [];
    cross.forEach((step) => {
      if (Array.isArray(step)) notationList.push(...step);
      else if (step) notationList.push(step);
    });
    f2l.forEach((step) => {
      if (Array.isArray(step)) notationList.push(...step);
      else if (step) notationList.push(step);
    });
    if (Array.isArray(oll)) notationList.push(...oll);
    if (Array.isArray(pll)) notationList.push(...pll);

    // The rule-based solver can emit repeats such as U U. Merge them into U2
    // so the step count and the animation use the shortest clean sequence.
    const parsed = parseAlgorithmString(compressNotations(notationList).join(' '));
    result = parsed.length ? parsed : null;
  } catch (err) {
    result = null;
  }

  return result;
}

/**
 * Solve a scramble before it is applied, so a new scramble always has a path.
 * Takes WCA notation strings and returns moves, or null when the solver fails.
 */
export function getSolutionForNotations(notations) {
  return solveFromNotations(notations);
}

export function getCfopSolutionMoves() {
  const key = stateKey();
  if (key === cachedKey) return cachedValue;

  const moves = state.moveHistory.map((m) => describeMove(m).notation);
  const result = solveFromNotations(moves);
  cachedKey = key;
  cachedValue = result;
  return result;
}
