/**
 * Reads the real cube state: stage detection and the academic CFOP solution.
 */
import { cubies } from '../scene/cube.js';
import { state } from './state.js';
import { getCfopSolutionMoves, getCfopSolutionStages } from './cfopSolver.js';
import { getConsumedCount, getPlanStageIndex, getPlanStageStatuses } from './solvePlan.js';

export function isCubieSolved(c) {
  const init = c.userData.initialGrid;
  const curr = c.userData.grid;
  if (!init || curr.x !== init.x || curr.y !== init.y || curr.z !== init.z) return false;

  // A cubie is solved when each of its stickers still points to the same
  // world direction. Centers may be twisted around their own axis (the
  // stickers look identical), so comparing the cubie quaternion with the
  // identity wrongly reported a solved cube as unsolved.
  const orient = state.cubeOrientation || new THREE.Quaternion();
  const normals = [];
  if (init.x) normals.push(new THREE.Vector3(Math.sign(init.x), 0, 0));
  if (init.y) normals.push(new THREE.Vector3(0, Math.sign(init.y), 0));
  if (init.z) normals.push(new THREE.Vector3(0, 0, Math.sign(init.z)));

  return normals.every((normal) => {
    const base = normal.clone().applyQuaternion(orient);
    const turned = normal.clone().applyQuaternion(c.quaternion);
    return turned.dot(base) >= 0.999;
  });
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

/**
 * The same solution split into CFOP stages, so the learner can train one
 * stage at a time. Returns null when no solution is available.
 */
export function getSolutionStages() {
  return getCfopSolutionStages();
}

export function getOptimizedSolutionMoves() {
  // Solving is academic CFOP for every method: CFOP is the one implemented
  // solver and it works on any cube state, so LBL/Roux also solve via CFOP.
  const cfopMoves = getCfopSolutionMoves();
  if (cfopMoves && cfopMoves.length) return cfopMoves;
  return [];
}

/**
 * The captured plan of the automated solve that is running, or null.
 * A stale snapshot (from an older sequence token) is ignored, so a cancelled
 * solve can never drive the UI of a later one.
 */
export function getActiveSolveView() {
  const snapshot = state.solveSnapshot;
  if (!snapshot) return null;
  if (state.sequenceMode !== 'solving' || !state.isSequenceRunning) return null;
  if (snapshot.token !== state.sequenceToken) return null;

  const planLeft = Array.isArray(state.solutionPlan) ? state.solutionPlan : null;
  const consumed = getConsumedCount(snapshot, planLeft ? planLeft.length : 0);
  return {
    snapshot,
    consumed,
    total: snapshot.total,
    remaining: Math.max(0, snapshot.total - consumed),
    stageIdx: getPlanStageIndex(snapshot, consumed),
    statuses: getPlanStageStatuses(snapshot, consumed),
    pendingMoves: planLeft || snapshot.moves.slice(consumed)
  };
}

/**
 * Done flags for the phase list: plan progress during an automated solve,
 * live stage detection otherwise (manual play, lessons).
 */
export function getDisplayStageStatuses() {
  const view = getActiveSolveView();
  return view ? view.statuses : evaluateStageCompletion();
}

/** Moves still to run for the displayed solution path. */
export function getDisplayPendingMoves() {
  const view = getActiveSolveView();
  return view ? view.pendingMoves : getOptimizedSolutionMoves();
}

