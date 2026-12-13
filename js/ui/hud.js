/**
 * Floating HUD inside the stage: next move, step chips and stage goal.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { CURRICULA } from '../config/curricula.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { describeMove } from '../core/notation.js';
import {
  isCubeSolved,
  evaluateStageCompletion,
  getActiveSolveView,
  getOptimizedSolutionMoves,
  getSolutionStages
} from '../core/solver.js';
import { getPlanStageDisplay } from '../core/solvePlan.js';
import { executeAcademicSolution } from '../actions/actions.js';
import { update3DGuideHalo } from '../scene/guide.js';
import { enqueueMove } from '../core/turns.js';
import { setAutoRotate } from './autorotate.js';
import { startTimer } from '../core/timer.js';
import { playStart } from '../core/sound.js';

/**
 * Free solve HUD: no assistant steps. It shows the user's own turns only.
 */
function renderFreeHud() {
  const myMoves = state.currentSession.solveNotations;
  const solved = isCubeSolved();

  dom.smartAiBadgeEl.classList.add('is-free');
  dom.smartBadgeLabelEl.textContent = 'Free · Manual';
  dom.moveCounterLabelEl.textContent = 'Moves';
  dom.moveCounterEl.textContent = String(myMoves.length);
  dom.smartRemainingPillEl.textContent = myMoves.length === 1 ? '1 move' : `${myMoves.length} moves`;
  dom.btnSmartSolve.disabled = true;
  dom.smartAlgoFormulaEl.textContent = 'Free';
  update3DGuideHalo(null);

  if (solved && myMoves.length === 0) {
    dom.smartGoalTextEl.textContent = 'Scramble to start a free solve';
    dom.smartAlgoDescEl.textContent = 'The cube is solved. Scramble it and solve it your own way.';
    dom.smartStepsRowEl.innerHTML = `
      <div class="smart-solved-banner">
        <span>Nothing to solve yet</span>
        <span class="smart-solved-sub">Tap Scramble for a free solve</span>
      </div>
    `;
    return;
  }

  if (solved) {
    dom.smartGoalTextEl.textContent = 'Cube solved — logged';
    dom.smartAlgoDescEl.textContent = 'You solved it without the assistant. The time and your moves are in Logs.';
    dom.smartStepsRowEl.innerHTML = `
      <div class="smart-solved-banner">
        <span>Solved on your own · ${myMoves.length} moves</span>
        <span class="smart-solved-sub">Tap Scramble for a new free solve</span>
      </div>
    `;
    return;
  }

  const activeNotation = state.activeTurn ? describeMove(state.activeTurn).notation : null;
  dom.smartGoalTextEl.textContent = activeNotation ? `Turning ${activeNotation}` : 'Turn a face';
  dom.smartAlgoDescEl.textContent = 'Drag on the cube or tap a move. The app only checks when the cube is solved.';

  dom.smartStepsRowEl.innerHTML = '';
  if (myMoves.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'smart-step-chip';
    hint.innerHTML = '<span class="smart-step-dir">No assistant steps — start turning</span>';
    dom.smartStepsRowEl.appendChild(hint);
    return;
  }

  const recent = myMoves.slice(-8);
  recent.forEach((notation, idx) => {
    const chip = document.createElement('span');
    chip.className = 'smart-step-chip' + (idx === recent.length - 1 ? ' is-active-step' : '');
    chip.innerHTML = `<span class="smart-step-label">${notation}</span>`;
    dom.smartStepsRowEl.appendChild(chip);
  });
}

/**
 * Stage track: one chip per CFOP stage that is still ahead. A tap plays the
 * moves before that stage, so the learner solves that stage on their own.
 */
function renderStageTrack(stages) {
  dom.smartStageRowEl.innerHTML = '';
  let offset = 0;
  stages.forEach((stage) => {
    const start = offset;
    offset += stage.moves.length;
    if (stage.moves.length === 0) return;

    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'smart-stage-chip';
    chip.disabled = state.isBusy || state.isSequenceRunning || start === 0;
    chip.title = start === 0
      ? `${stage.name} is next — solve it yourself`
      : `Play the moves before ${stage.name}, then solve ${stage.name}`;
    chip.innerHTML = `
      <span class="smart-stage-name">${stage.name}</span>
      <span class="smart-stage-count">${stage.moves.length}</span>
    `;

    chip.addEventListener('click', () => {
      if (state.isBusy || state.isSequenceRunning) return;
      if (state.autoRotate) setAutoRotate(false);
      if (!state.timerRunning) {
        startTimer();
        playStart();
      }
      executeAcademicSolution(start);
    });

    dom.smartStageRowEl.appendChild(chip);
  });
}

export function runHudChipSteps(idx, solutionMoves) {
  const profile = SPEED_PROFILES[state.speedMode];
  solutionMoves.slice(0, idx + 1).forEach((stepMove) => {
    enqueueMove(
      {
        axis: stepMove.axis,
        layer: stepMove.layer,
        dir: stepMove.dir,
        quarters: stepMove.quarters || 1,
        duration: idx === 0 ? profile.manualTurnMs : profile.solveTurnMs,
        pauseAfter: idx === 0 ? 0 : profile.solvePauseMs,
        source: 'solve',
        whole: !!stepMove.whole
      },
      true
    );
  });
}

export function renderSmartSuggestions() {
  const solved = isCubeSolved();
  // While a solution runs, show the captured plan that is actually executing.
  // Re-planning the whole cube on every turn made the number and the phase
  // jump up and down, and replaced the plan mid-solve.
  const solveView = getActiveSolveView();
  const solutionMoves = solveView ? solveView.pendingMoves : getOptimizedSolutionMoves();
  const count = solutionMoves.length;
  const curriculum = CURRICULA[state.method];
  const statuses = solveView ? solveView.statuses : evaluateStageCompletion();
  let activeIdx = statuses.findIndex((done) => !done);
  if (activeIdx === -1) activeIdx = statuses.length - 1;
  // During an automated solve the phase and its labels come from the captured
  // plan, never from the selected method's curriculum at the same index.
  let activeStage = solveView
    ? getPlanStageDisplay(solveView.snapshot, Math.max(0, solveView.stageIdx))
    : null;
  if (!activeStage) activeStage = curriculum.stages[activeIdx] || curriculum.stages[0];
  const displayMethod = solveView ? solveView.snapshot.method || state.method : state.method;

  dom.moveCounterEl.textContent = String(count);
  dom.smartRemainingPillEl.textContent = count === 1 ? '1 step' : `${count} steps`;
  dom.smartAlgoDescEl.textContent = activeStage.desc;
  dom.smartAlgoFormulaEl.textContent = activeStage.formula;

  const allNotationBtns = document.querySelectorAll('.notation-btn');
  allNotationBtns.forEach((btn) => btn.classList.remove('is-suggested'));
  dom.smartStageRowEl.innerHTML = '';

  if (state.sequenceMode === 'scrambling') {
    dom.smartAiBadgeEl.classList.remove('is-free');
    dom.smartAiBadgeEl.classList.add('is-scrambling');
    dom.smartBadgeLabelEl.textContent = 'WCA Scramble';
    dom.btnSmartSolve.disabled = true;

    if (state.activeTurn) {
      const activeInfo = describeMove(state.activeTurn);
      dom.smartGoalTextEl.textContent = `Scrambling (${state.currentSession.scrambleNotations.length + 1}/20): ${activeInfo.notation}`;
      update3DGuideHalo(state.activeTurn);
    }

    dom.smartStepsRowEl.innerHTML = '';
    const recentScrambles = state.currentSession.scrambleNotations.slice(-8);
    recentScrambles.forEach((notStr, idx) => {
      const chip = document.createElement('span');
      chip.className = 'smart-step-chip' + (idx === recentScrambles.length - 1 ? ' is-active-step' : '');
      chip.innerHTML = `<span class="smart-step-label">${notStr}</span>`;
      dom.smartStepsRowEl.appendChild(chip);
    });
    return;
  }

  dom.smartAiBadgeEl.classList.remove('is-scrambling');

  if (state.freeSolve) {
    renderFreeHud();
    return;
  }

  dom.smartAiBadgeEl.classList.remove('is-free');
  dom.moveCounterLabelEl.textContent = 'Left';
  dom.smartBadgeLabelEl.textContent = `${displayMethod} · ${activeStage.code.replace(/^\d+\.\s*/, '')}`;

  // Executing view: stays on for the whole automated solve, including the
  // gaps between turns where no move is active yet.
  if (solveView) {
    const nextMove = solutionMoves[0] || null;
    const activeInfo = state.activeTurn ? describeMove(state.activeTurn) : nextMove ? describeMove(nextMove) : null;
    dom.btnSmartSolve.disabled = true;

    if (activeInfo) {
      dom.smartGoalTextEl.textContent = state.activeTurn
        ? `Executing ${activeInfo.notation} — ${activeInfo.faceName} ${activeInfo.dirLabel}`
        : `Next (${activeStage.code}): ${activeInfo.notation}`;
      update3DGuideHalo(state.activeTurn || nextMove);
      allNotationBtns.forEach((btn) => {
        if (btn.dataset.move === activeInfo.notation) btn.classList.add('is-suggested');
      });
    } else {
      dom.smartGoalTextEl.textContent = `${activeStage.code} · finishing solve`;
      update3DGuideHalo(null);
    }

    dom.smartStepsRowEl.innerHTML = '';
    if (activeInfo) {
      const activeChip = document.createElement('div');
      activeChip.className = 'smart-step-chip is-active-step';
      activeChip.innerHTML = `
        <span class="smart-step-dot" style="background-color: ${activeInfo.hex};"></span>
        <span class="smart-step-label">${activeInfo.notation}</span>
        <span class="smart-step-dir">${state.activeTurn ? 'Active · ' + activeInfo.faceName : 'Next · ' + activeInfo.faceName}</span>
      `;
      dom.smartStepsRowEl.appendChild(activeChip);
    }

    // The shown move leaves the plan only when it finishes, so skip it here
    // in both cases (active turn or between turns).
    const upcoming = solutionMoves.slice(1, 7);
    upcoming.forEach((move) => {
      const info = describeMove(move);
      const chip = document.createElement('span');
      chip.className = 'smart-step-chip';
      chip.innerHTML = `
        <span class="smart-step-dot" style="background-color: ${info.hex};"></span>
        <span class="smart-step-label">${info.notation}</span>
        <span class="smart-step-dir">${info.faceName}</span>
      `;
      dom.smartStepsRowEl.appendChild(chip);
    });
    return;
  }

  if (solved) {
    dom.smartGoalTextEl.textContent = `${curriculum.name} Complete!`;
    dom.btnSmartSolve.disabled = true;
    update3DGuideHalo(null);
    dom.smartStepsRowEl.innerHTML = `
      <div class="smart-solved-banner">
        <span>All ${curriculum.stages.length} stages solved · Logged</span>
        <span class="smart-solved-sub">Tap Scramble for a WCA 20-move test</span>
      </div>
    `;
    return;
  }

  if (count === 0) {
    dom.smartGoalTextEl.textContent = 'No solution available';
    dom.btnSmartSolve.disabled = true;
    update3DGuideHalo(null);
    dom.smartStepsRowEl.innerHTML = `
      <div class="smart-solved-banner">
        <span>Solve is not available for this cube state</span>
        <span class="smart-solved-sub">Scramble again or undo the slice moves</span>
      </div>
    `;
    return;
  }

  renderStageTrack(getSolutionStages() || []);

  const firstMove = solutionMoves[0];
  const firstInfo = describeMove(firstMove);
  dom.smartGoalTextEl.textContent = `Next (${activeStage.code}): Turn ${firstInfo.faceName} ${firstInfo.dirLabel}`;
  dom.btnSmartSolve.disabled = state.isSequenceRunning;

  allNotationBtns.forEach((btn) => {
    if (btn.dataset.move === firstInfo.notation) btn.classList.add('is-suggested');
  });

  update3DGuideHalo(firstMove);

  dom.smartStepsRowEl.innerHTML = '';
  solutionMoves.slice(0, 7).forEach((move, idx) => {
    const info = describeMove(move);
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'smart-step-chip' + (idx === 0 ? ' is-next' : '');
    chip.disabled = state.isBusy || state.isSequenceRunning;
    chip.innerHTML = `
      <span class="smart-step-dot" style="background-color: ${info.hex};"></span>
      <span class="smart-step-label">${info.notation}</span>
      <span class="smart-step-dir">${idx === 0 ? 'Tap · ' + info.faceName : info.faceName}</span>
    `;

    chip.addEventListener('click', () => {
      if (state.isBusy || state.isSequenceRunning) return;
      if (state.autoRotate) setAutoRotate(false);
      if (!state.timerRunning) {
        startTimer();
        playStart();
      }
      runHudChipSteps(idx, solutionMoves);
    });

    dom.smartStepsRowEl.appendChild(chip);
  });
}
