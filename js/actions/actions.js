/**
 * High level actions: scramble, solve, reset, undo and single notation moves.
 */
import { state } from '../core/state.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { parseAlgorithmString } from '../core/notation.js';
import { isCubeSolved, getOptimizedSolutionMoves, getSolutionStages } from '../core/solver.js';
import { getSolutionForNotations } from '../core/cfopSolver.js';
import { createSolveSnapshot } from '../core/solvePlan.js';
import { buildRubiksCube } from '../scene/cube.js';
import { enqueueMove, waitForQueueCompletion } from '../core/turns.js';
import { setRotatingStatus } from '../ui/render.js';
import { resetLiveSession } from '../ui/logs.js';
import { setAutoRotate } from '../ui/autorotate.js';
import { startTimer, resetTimer } from '../core/timer.js';
import { playStart } from '../core/sound.js';
import { dom } from '../core/dom.js';
import {
  initializeWorker as initializeRandomStateWorker,
  requestScramble as requestRandomStateScramble,
  validateScrambleNotation,
  getWorkerStatus as getRandomStateStatus
} from '../core/wcaRandomState.js';

export function generateWCAScramble(moveCount = 20) {
  const faces = [
    { id: 'U', axis: 'y', layer: 1, cwDir: -1 },
    { id: 'D', axis: 'y', layer: -1, cwDir: 1 },
    { id: 'R', axis: 'x', layer: 1, cwDir: -1 },
    { id: 'L', axis: 'x', layer: -1, cwDir: 1 },
    { id: 'F', axis: 'z', layer: 1, cwDir: -1 },
    { id: 'B', axis: 'z', layer: -1, cwDir: 1 }
  ];
  const modifiers = ['', "'", '2'];
  const notations = [];
  const quarterMoves = [];

  let lastFace = null;
  let secondLastFace = null;

  for (let i = 0; i < moveCount; i++) {
    let chosen;
    do {
      chosen = faces[Math.floor(Math.random() * faces.length)];
    } while (
      (lastFace && chosen.id === lastFace.id) ||
      (lastFace && secondLastFace && chosen.axis === lastFace.axis && chosen.id === secondLastFace.id)
    );

    secondLastFace = lastFace;
    lastFace = chosen;

    const mod = modifiers[Math.floor(Math.random() * modifiers.length)];
    const notation = `${chosen.id}${mod}`;
    notations.push(notation);

    if (mod === '2') {
      quarterMoves.push({ axis: chosen.axis, layer: chosen.layer, dir: chosen.cwDir, quarters: 2, notation });
    } else {
      const dir = mod === "'" ? -chosen.cwDir : chosen.cwDir;
      quarterMoves.push({ axis: chosen.axis, layer: chosen.layer, dir, quarters: 1, notation });
    }
  }

  return { notations, quarterMoves };
}

// Keep generating until the app's CFOP solver can solve the scramble. This
// prevents a valid WCA scramble from ending in "No solution available".
function generateSolvableScramble(count) {
  let candidate = generateWCAScramble(count);
  for (let attempt = 0; attempt < 12; attempt++) {
    if (getSolutionForNotations(candidate.notations)) return candidate;
    candidate = generateWCAScramble(count);
  }
  return candidate;
}

// Runs a scramble from a solved cube, one animated turn after another.
async function runScrambleSequence(quarterMoves) {
  const token = ++state.sequenceToken;
  state.isSequenceRunning = true;
  state.sequenceMode = 'scrambling';
  state.solutionPlan = null;
  state.solveSnapshot = null;

  resetLiveSession(state.method);
  resetTimer();

  const profile = SPEED_PROFILES[state.speedMode];
  setRotatingStatus(true);

  quarterMoves.forEach((m) => {
    enqueueMove(
      {
        axis: m.axis,
        layer: m.layer,
        dir: m.dir,
        quarters: m.quarters || 1,
        duration: profile.scrambleTurnMs,
        pauseAfter: profile.scramblePauseMs,
        source: 'scramble',
        whole: !!m.whole
      },
      true
    );
  });

  const completed = await waitForQueueCompletion(token);
  if (token === state.sequenceToken) {
    state.isSequenceRunning = false;
    state.sequenceMode = null;
    setRotatingStatus(false);
  }
  return completed;
}

// A scramble always starts from a solved cube. Reset first when needed so move
// history and the live session never accumulate across scrambles (which
// previously made the reported scramble/solution counts grow past 20).
function prepareSolvedCube() {
  if (!isCubeSolved()) {
    resetCube();
  } else {
    state.moveHistory = [];
  }
}

export async function scrambleCube(moveCount = 20) {
  if (state.isBusy || state.isSequenceRunning) return false;

  prepareSolvedCube();

  const count = Math.min(20, Math.max(1, moveCount || 20));
  const { quarterMoves } = generateSolvableScramble(count);
  return runScrambleSequence(quarterMoves);
}

/**
 * Scramble with a scramble the user typed (for example from a WCA sheet).
 * Takes WCA notation strings and returns false when they cannot be applied.
 */
export async function scrambleFromNotations(notations) {
  if (state.isBusy || state.isSequenceRunning) return false;

  const quarterMoves = [];
  for (const token of notations) {
    const parsed = parseAlgorithmString(token);
    // Only single face turns are valid here (no whole-cube rotations).
    if (parsed.length !== 1) return false;
    const move = parsed[0];
    if (move.whole || !move.layer) return false;
    quarterMoves.push({ ...move, quarters: move.quarters || 1 });
  }
  if (!quarterMoves.length) return false;

  prepareSolvedCube();
  return runScrambleSequence(quarterMoves);
}

export async function executeAcademicSolution(maxSteps = null) {
  // One automation at a time. A second call would queue a second solution on
  // top of the first and overwrite the displayed plan. Every caller already
  // checks these flags; this guard makes the invariant local and testable.
  if (state.isSequenceRunning || state.isBusy) return false;

  const optimalMoves = getOptimizedSolutionMoves();
  if (optimalMoves.length === 0) {
    state.moveHistory = [];
    state.isSequenceRunning = false;
    state.sequenceMode = null;
    setRotatingStatus(false);
    return true;
  }

  const token = ++state.sequenceToken;
  // The method is captured with the plan. A solve that started as CFOP keeps
  // CFOP stage labels even if the selected method changes before it ends.
  const method = state.method;
  let snapshot = null;
  let failed = false;
  let completed = false;

  try {
    // Capture the plan once. The queue, the step count, the phase and the step
    // chips all read this snapshot while the solve runs, so intermediate cube
    // states cannot replace the plan that is executing.
    const stages = getSolutionStages() || [{ key: 'solve', name: 'Solve', moves: optimalMoves }];
    snapshot = createSolveSnapshot(optimalMoves, stages, maxSteps, method);
    snapshot.token = token;
    state.solveSnapshot = snapshot;
    // Turns remove one move from this list as each plan move finishes.
    state.solutionPlan = snapshot.moves.map((m) => ({ ...m }));

    state.isSequenceRunning = true;
    state.sequenceMode = 'solving';
    state.currentSession.method = method;

    const profile = SPEED_PROFILES[state.speedMode];
    setRotatingStatus(true);

    snapshot.moves.forEach((m) => {
      enqueueMove(
        {
          axis: m.axis,
          layer: m.layer,
          dir: m.dir,
          quarters: m.quarters || 1,
          duration: profile.solveTurnMs,
          pauseAfter: profile.solvePauseMs,
          source: 'solve',
          fromPlan: true,
          whole: !!m.whole
        },
        true
      );
    });

    completed = await waitForQueueCompletion(token);
  } catch (error) {
    failed = true;
    console.error('[solve] automated solve failed:', error);
  } finally {
    // Clear on completion, cancellation and failure. The identity check keeps a
    // newer solve's snapshot safe, and the token check keeps the flags, plan
    // and queue of a newer sequence untouched.
    if (state.solveSnapshot === snapshot) state.solveSnapshot = null;
    if (token === state.sequenceToken) {
      if (failed) {
        // Drop only the moves this failed solve queued. An active turn is left
        // to finish so its cubies return to the cube.
        state.animationQueue = [];
      } else {
        try {
          if (isCubeSolved()) state.moveHistory = [];
        } catch (error) {
          console.error('[solve] solved check failed:', error);
        }
      }
      state.solutionPlan = null;
      state.isSequenceRunning = false;
      state.sequenceMode = null;
      try {
        setRotatingStatus(false);
      } catch (error) {
        // The status text is cosmetic. Never let it keep the solve flags stuck.
      }
    }
  }

  // A failed run never reports success.
  return failed ? false : completed;
}

export function resetCube() {
  state.sequenceToken++;
  state.isSequenceRunning = false;
  state.sequenceMode = null;
  state.animationQueue = [];
  state.activeTurn = null;
  state.moveHistory = [];
  state.solutionPlan = null;
  state.solveSnapshot = null;
  state.cameraTween = null;
  state.cubeOrientation = new THREE.Quaternion();

  buildRubiksCube();
  resetLiveSession(state.method);
  resetTimer();
  setRotatingStatus(false);
}

export function undoLastMove() {
  if (state.isSequenceRunning || state.moveHistory.length === 0) return;
  state.solutionPlan = null;
  state.solveSnapshot = null;
  const lastMove = state.moveHistory.pop();
  if (state.currentSession.solveNotations.length > 0) {
    state.currentSession.solveNotations.pop();
  }
  const profile = SPEED_PROFILES[state.speedMode];
  enqueueMove(
    {
      axis: lastMove.axis,
      layer: lastMove.layer,
      dir: -lastMove.dir,
      duration: profile.manualTurnMs,
      pauseAfter: 0,
      source: 'undo',
      whole: !!lastMove.whole
    },
    false
  );
}

export function executeNotationMove(notation) {
  if (state.isSequenceRunning) return;
  const moves = parseAlgorithmString(notation);
  if (moves.length === 0) return;
  state.solutionPlan = null;
  state.solveSnapshot = null;

  if (state.autoRotate) setAutoRotate(false);
  // The timer starts on the first turn the user makes after a scramble.
  if (!state.timerRunning && !isCubeSolved()) {
    startTimer();
    playStart();
  }
  const profile = SPEED_PROFILES[state.speedMode];
  moves.forEach((m) => {
    enqueueMove(
      {
        axis: m.axis,
        layer: m.layer,
        dir: m.dir,
        quarters: m.quarters || 1,
        duration: profile.manualTurnMs,
        pauseAfter: 0,
        source: 'solve',
        whole: !!m.whole
      },
      true
    );
  });
}


/**
 * Random-state scramble using the vendored cube-solver worker.
 *
 * The legacy random-move generator (generateWCAScramble / scrambleCube) stays
 * available as an explicit fallback. On any failure the error is reported
 * clearly (console + status pill) and the fallback is used; we never silently
 * swallow a failure.
 *
 * An optional seed ("{ seed }" as the second argument) makes the scramble
 * reproducible. A seeded failure is reported and returned as a failure: the
 * legacy fallback is never used for it, because random moves would break the
 * reproducibility contract.
 */
function reportRandomStateError(error, seeded) {
  const message = (error && (error.message || String(error))) || 'Unknown error';
  console.error('[random-state scramble] generation failed:', message);
  const label = seeded ? 'Seeded scramble failed' : 'Scramble failed — using fallback';
  try {
    if (dom.statusTextEl) dom.statusTextEl.textContent = label;
    if (dom.navStatusTextEl) dom.navStatusTextEl.textContent = label;
  } catch (e) { /* ignore */ }
}

export async function scrambleCubeRandomState(moveCount = 20, options = null) {
  if (state.isBusy || state.isSequenceRunning) return false;
  state.isBusy = true;

  // A seed is provided only when the options object has a seed property that
  // is not undefined. null is a provided, invalid seed: it goes to the worker,
  // whose validation rejects it, and the legacy fallback must never run.
  const hasSeed = options !== null
    && typeof options === 'object'
    && Object.prototype.hasOwnProperty.call(options, 'seed')
    && options.seed !== undefined;
  const seed = hasSeed ? options.seed : undefined;
  const seeded = hasSeed;

  try {
    let notation = null;
    let failure = null;

    // Phase 1: initialize the worker if needed (never on the UI thread).
    if (getRandomStateStatus() !== 'ready') {
      try {
        if (dom.statusTextEl) dom.statusTextEl.textContent = 'Initializing generator...';
        if (dom.navStatusTextEl) dom.navStatusTextEl.textContent = 'Initializing generator...';
        await initializeRandomStateWorker();
      } catch (err) {
        failure = err;
      }
    }

    // Phase 2: generate a scramble.
    if (!failure) {
      try {
        if (dom.statusTextEl) dom.statusTextEl.textContent = 'Generating scramble...';
        if (dom.navStatusTextEl) dom.navStatusTextEl.textContent = 'Generating scramble...';
        notation = seeded
          ? await requestRandomStateScramble(seed)
          : await requestRandomStateScramble();
      } catch (err) {
        failure = err;
      }
    }

    // Phase 3: strict validation before touching the cube.
    let validatedMoves = null;
    if (notation && !failure) {
      const result = validateScrambleNotation(notation);
      if (!result.valid) {
        failure = new Error(result.reason || 'Invalid scramble notation');
      } else {
        validatedMoves = result.moves;
      }
    }

    if (failure) {
      reportRandomStateError(failure, seeded);
      // A seeded request must not fall back to random moves.
      if (seeded) return false;
      // Explicit fallback to the legacy generator.
      const count = Math.min(20, Math.max(1, moveCount || 20));
      const { quarterMoves } = generateSolvableScramble(count);
      prepareSolvedCube();
      const done = await runScrambleSequence(quarterMoves);
      return done;
    }

    // Apply the validated random-state scramble.
    prepareSolvedCube();
    const quarterMoves = validatedMoves.map((m) => ({
      axis: m.axis,
      layer: m.layer,
      dir: m.dir,
      quarters: m.quarters || 1
    }));
    const done = await runScrambleSequence(quarterMoves);
    // Restore status label.
    try {
      if (dom.statusTextEl) dom.statusTextEl.textContent = 'Ready';
      if (dom.navStatusTextEl) dom.navStatusTextEl.textContent = 'Ready';
    } catch (e) { /* ignore */ }
    return done;
  } finally {
    // Always release the busy lock, after the scramble sequence has finished
    // (or after any error), so the app can never stay permanently busy.
    state.isBusy = false;
  }
}

// Compatibility aliases.
export const scrambleWithRandomState = scrambleCubeRandomState;
export const scrambleCubeWithRandomState = scrambleCubeRandomState;
