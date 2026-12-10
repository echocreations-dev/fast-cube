/**
 * Shared UI rendering: status pills, button states and panel refresh.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { isCubeSolved } from '../core/solver.js';
import { renderCurriculumSidebar } from './sidebar.js';
import { renderSmartSuggestions } from './hud.js';
import { updateSolveLogsUI } from './logs.js';

export function updateControlStates() {
  const solved = isCubeSolved();
  const hasHistory = state.moveHistory.length > 0;

  dom.btnScramble.disabled = state.isSequenceRunning;
  if (dom.btnSidebarScramble) dom.btnSidebarScramble.disabled = state.isSequenceRunning;
  dom.btnUndo.disabled = state.isSequenceRunning || !hasHistory;
  dom.btnRestore.disabled = state.isSequenceRunning || (!hasHistory && solved);

  // Free solve: the assistant stays off, only the cube, timer and logs work.
  if (state.freeSolve) {
    dom.btnSmartSolve.disabled = true;
    dom.btnRestore.disabled = true;
  }

  dom.notationStripEl.querySelectorAll('.notation-btn').forEach((b) => {
    b.disabled = state.isSequenceRunning;
  });

  dom.algoLibraryListEl.querySelectorAll('.algo-run-btn').forEach((b) => {
    b.disabled = state.isBusy || state.isSequenceRunning;
  });

  if (!state.isBusy) {
    dom.statusPillEl.classList.remove('is-rotating');
    dom.navStatusPillEl.classList.remove('is-rotating');
    if (solved) {
      dom.statusPillEl.classList.add('is-solved');
      dom.navStatusPillEl.classList.add('is-solved');
      dom.statusTextEl.textContent = 'Solved!';
      dom.navStatusTextEl.textContent = 'Solved!';
    } else {
      dom.statusPillEl.classList.remove('is-solved');
      dom.navStatusPillEl.classList.remove('is-solved');
      dom.statusTextEl.textContent = 'Ready';
      dom.navStatusTextEl.textContent = 'Ready';
    }
  }

  renderCurriculumSidebar();
  renderSmartSuggestions();
  updateSolveLogsUI();
}

export function setRotatingStatus(isRotating) {
  state.isBusy = isRotating;
  if (isRotating) {
    dom.statusPillEl.classList.remove('is-solved');
    dom.navStatusPillEl.classList.remove('is-solved');
    dom.statusPillEl.classList.add('is-rotating');
    dom.navStatusPillEl.classList.add('is-rotating');
    const label = state.sequenceMode === 'scrambling' ? 'Scrambling...' : 'Solving...';
    dom.statusTextEl.textContent = label;
    dom.navStatusTextEl.textContent = label;
    dom.btnScramble.disabled = true;
    if (dom.btnSidebarScramble) dom.btnSidebarScramble.disabled = true;
    dom.btnUndo.disabled = true;
    dom.btnRestore.disabled = true;
    dom.btnSmartSolve.disabled = true;
    renderSmartSuggestions();
  } else {
    updateControlStates();
  }
}
