/**
 * Layer rotation engine: queue, animation of each quarter/double turn, and history.
 */
import { state } from './state.js';
import { emit } from './bus.js';
import { cubies, cubeRoot, pivotGroup, CUBIE_SPACING } from '../scene/cube.js';
import { update3DGuideHalo } from '../scene/guide.js';
import { describeMove, compressNotations } from './notation.js';
import { isCubeSolved } from './solver.js';
import { recordCompletedSolveLog } from '../ui/logs.js';
import { stopTimer } from './timer.js';
import { playSolved, playBest } from './sound.js';

export function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function enqueueMove(move, recordHistory = true) {
  const quarters = Math.abs(move.quarters || 1);
  state.animationQueue.push({
    axis: move.axis,
    layer: move.layer,
    dir: move.dir,
    quarters,
    duration: (move.duration || 260) * (quarters === 2 ? 1.35 : 1),
    pauseAfter: move.pauseAfter || 0,
    source: move.source || 'solve',
    instant: !!move.instant,
    fromPlan: !!move.fromPlan,
    whole: !!move.whole,
    recordHistory
  });
}

export function startNextTurn() {
  if (state.activeTurn || state.animationQueue.length === 0) return;

  const next = state.animationQueue.shift();
  pivotGroup.position.set(0, 0, 0);
  pivotGroup.rotation.set(0, 0, 0);
  pivotGroup.updateMatrixWorld();

  const selectedCubies = next.whole ? cubies.slice() : cubies.filter((c) => c.userData.grid[next.axis] === next.layer);
  selectedCubies.forEach((c) => pivotGroup.attach(c));

  const quarters = Math.abs(next.quarters || 1);
  state.activeTurn = {
    ...next,
    quarters,
    cubies: selectedCubies,
    elapsed: 0,
    pauseElapsed: 0,
    inPause: false,
    targetAngle: (Math.PI / 2) * next.dir * quarters
  };

  if (!next.instant) {
    update3DGuideHalo(state.activeTurn);
    emit('busy', true);
  }
}

export function finishActiveTurn() {
  const turn = state.activeTurn;
  if (!turn) return;

  pivotGroup.rotation[turn.axis] = turn.targetAngle;
  pivotGroup.updateMatrixWorld();

  turn.cubies.forEach((c) => {
    cubeRoot.attach(c);

    const gx = Math.round(c.position.x / CUBIE_SPACING);
    const gy = Math.round(c.position.y / CUBIE_SPACING);
    const gz = Math.round(c.position.z / CUBIE_SPACING);

    c.userData.grid = { x: gx, y: gy, z: gz };
    c.position.set(gx * CUBIE_SPACING, gy * CUBIE_SPACING, gz * CUBIE_SPACING);

    const euler = new THREE.Euler().setFromQuaternion(c.quaternion, 'XYZ');
    const snap90 = (rad) => Math.round(rad / (Math.PI / 2)) * (Math.PI / 2);
    c.rotation.set(snap90(euler.x), snap90(euler.y), snap90(euler.z));
    c.updateMatrixWorld();
  });

  pivotGroup.rotation.set(0, 0, 0);

  const notationStr = describeMove(turn).notation;
  const quarters = Math.abs(turn.quarters || 1);

  if (turn.whole) {
    // update global orientation from any cubie (they all share it)
    if (turn.cubies && turn.cubies.length) {
      state.cubeOrientation = turn.cubies[0].quaternion.clone();
    }
  }

  if (turn.recordHistory) {
    if (!turn.whole) {
      for (let q = 0; q < quarters; q++) {
        const last = state.moveHistory[state.moveHistory.length - 1];
        if (last && last.axis === turn.axis && last.layer === turn.layer && last.dir === -turn.dir) {
          state.moveHistory.pop();
        } else {
          state.moveHistory.push({
            axis: turn.axis,
            layer: turn.layer,
            dir: turn.dir
          });
        }
      }
    }

    if (turn.source === 'scramble') {
      state.currentSession.scrambleNotations = compressNotations([
        ...state.currentSession.scrambleNotations,
        notationStr
      ]);
    } else {
      state.currentSession.solveNotations = compressNotations([
        ...state.currentSession.solveNotations,
        notationStr
      ]);
      state.currentSession.method = state.freeSolve ? 'Free' : state.method;
    }

    if (turn.source !== 'scramble' && isCubeSolved()) {
      state.moveHistory = [];
      state.isNewBest = false;
      stopTimer();
      recordCompletedSolveLog();
      if (state.isNewBest) playBest();
      else playSolved();
    }
  }

  if (turn.fromPlan && state.solutionPlan && state.solutionPlan.length > 0) {
    state.solutionPlan.shift();
  }

  state.activeTurn = null;
  if (state.animationQueue.length === 0) {
    emit('busy', false);
  } else if (!state.animationQueue[0].instant) {
    emit('progress');
  }
}

/**
 * Advances the active turn by one frame of the render loop.
 */
export function tickTurns(dt) {
  // Instant moves (explicitly requested by a caller) skip the animation and
  // are applied in one frame. Scrambles no longer use this path: they queue
  // normal animated moves so every turn is visible.
  if (!state.activeTurn && state.animationQueue.length > 0 && state.animationQueue[0].instant) {
    while (state.animationQueue.length > 0) {
      startNextTurn();
      finishActiveTurn();
    }
    return;
  }

  if (!state.activeTurn && state.animationQueue.length > 0) {
    startNextTurn();
  }

  if (!state.activeTurn) return;

  if (!state.activeTurn.inPause) {
    state.activeTurn.elapsed += dt;
    const rawT = Math.min(state.activeTurn.elapsed / state.activeTurn.duration, 1);
    const easedT = easeInOutCubic(rawT);
    pivotGroup.rotation[state.activeTurn.axis] = state.activeTurn.targetAngle * easedT;

    if (rawT >= 1) {
      pivotGroup.rotation[state.activeTurn.axis] = state.activeTurn.targetAngle;
      if (state.activeTurn.pauseAfter > 0 && state.animationQueue.length > 0) {
        state.activeTurn.inPause = true;
      } else {
        finishActiveTurn();
      }
    }
  } else {
    state.activeTurn.pauseElapsed += dt;
    if (state.activeTurn.pauseElapsed >= state.activeTurn.pauseAfter) {
      finishActiveTurn();
    }
  }
}

export function waitForQueueCompletion(token) {
  return new Promise((resolve) => {
    function check() {
      if (token !== state.sequenceToken) {
        resolve(false);
        return;
      }
      if (!state.activeTurn && state.animationQueue.length === 0) {
        resolve(true);
      } else {
        requestAnimationFrame(check);
      }
    }
    check();
  });
}
