/**
 * Reads the real cube state: stage detection and the reverse-path solution.
 */
import { cubies } from '../scene/cube.js';
import { state } from './state.js';
import { getCfopSolutionMoves } from './cfopSolver.js';

export function isCubieSolved(c) {
  const init = c.userData.initialGrid;
  const curr = c.userData.grid;
  if (!init || curr.x !== init.x || curr.y !== init.y || curr.z !== init.z) return false;
  const identityQuat = new THREE.Quaternion();
  return Math.abs(c.quaternion.dot(identityQuat)) >= 0.999;
}

export function isCubeSolved() {
  if (cubies.length !== 27) return false;
  for (let i = 0; i < cubies.length; i++) {
    if (!isCubieSolved(cubies[i])) return false;
  }
  return true;
}

export function evaluateStageCompletion() {
  const crossDone = cubies
    .filter((c) => c.userData.initialGrid.y === -1 && (Math.abs(c.userData.initialGrid.x) + Math.abs(c.userData.initialGrid.z) === 1))
    .every(isCubieSolved);

  const f2lDone = cubies
    .filter((c) => c.userData.initialGrid.y <= 0)
    .every(isCubieSolved);

  const ollDone =
    f2lDone &&
    cubies
      .filter((c) => c.userData.initialGrid.y === 1)
      .every((c) => {
        const upVec = new THREE.Vector3(0, 1, 0).applyQuaternion(c.quaternion);
        return upVec.y > 0.95;
      });

  const pllDone = isCubeSolved();

  if (state.method === 'CFOP') {
    return [crossDone, f2lDone, ollDone, pllDone];
  }
  if (state.method === 'LBL') {
    const cornersDone = cubies.filter((c) => c.userData.initialGrid.y === -1).every(isCubieSolved);
    return [crossDone, cornersDone, f2lDone, pllDone];
  }
  // Roux
  const fbDone = cubies.filter((c) => c.userData.initialGrid.x === -1 && c.userData.initialGrid.y <= 0).every(isCubieSolved);
  const sbDone = fbDone && cubies.filter((c) => c.userData.initialGrid.x === 1 && c.userData.initialGrid.y <= 0).every(isCubieSolved);
  const cmllDone = sbDone && cubies.filter((c) => c.userData.initialGrid.y === 1 && Math.abs(c.userData.initialGrid.x) === 1 && Math.abs(c.userData.initialGrid.z) === 1).every(isCubieSolved);
  return [fbDone, sbDone, cmllDone, pllDone];
}

export function getOptimizedSolutionMoves() {
  if (state.method === 'CFOP') {
    const cfopMoves = getCfopSolutionMoves();
    if (cfopMoves && cfopMoves.length) return cfopMoves;
  }

  const stack = [];
  for (let i = 0; i < state.moveHistory.length; i++) {
    const m = state.moveHistory[i];
    const step = { axis: m.axis, layer: m.layer, quarters: m.dir };

    let merged = false;
    for (let j = stack.length - 1; j >= 0; j--) {
      if (stack[j].axis !== step.axis) break;
      if (stack[j].layer === step.layer) {
        let sum = (stack[j].quarters + step.quarters) % 4;
        if (sum === 3) sum = -1;
        if (sum === -3) sum = 1;
        if (sum === 2 || sum === -2) sum = 2;

        if (sum === 0) {
          stack.splice(j, 1);
        } else {
          stack[j].quarters = sum;
        }
        merged = true;
        break;
      }
    }
    if (!merged) stack.push(step);
  }

  const solution = [];
  for (let i = stack.length - 1; i >= 0; i--) {
    const s = stack[i];
    if (s.quarters === 2) {
      // Merge two identical consecutive quarter-turns into a single 180° move (e.g., U2, R2)
      solution.push({ axis: s.axis, layer: s.layer, dir: 1, quarters: 2 });
    } else {
      solution.push({ axis: s.axis, layer: s.layer, dir: -s.quarters, quarters: 1 });
    }
  }
  return solution;
}
