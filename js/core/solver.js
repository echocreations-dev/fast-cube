/**
 * Reads the real cube state: stage detection and the academic CFOP solution.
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
  const orient = state.cubeOrientation || new THREE.Quaternion();
  // rotation from initial to current global orientation
  for (let i = 0; i < cubies.length; i++) {
    const c = cubies[i];
    const init = c.userData.initialGrid;
    // expected current grid = orient * init
    const v = new THREE.Vector3(init.x, init.y, init.z).applyQuaternion(orient);
    const ex = Math.round(v.x);
    const ey = Math.round(v.y);
    const ez = Math.round(v.z);
    if (c.userData.grid.x !== ex || c.userData.grid.y !== ey || c.userData.grid.z !== ez) return false;
    // orientation check: cubie quaternion should equal orient
    if (Math.abs(c.quaternion.dot(orient)) < 0.999) return false;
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
  // Solving is academic CFOP for every method: CFOP is the one implemented
  // solver and it works on any cube state, so LBL/Roux also solve via CFOP.
  const cfopMoves = getCfopSolutionMoves();
  if (cfopMoves && cfopMoves.length) return cfopMoves;
  return [];
}

