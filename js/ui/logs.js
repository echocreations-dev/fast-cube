/**
 * Live training session and completed solve logs.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { describeMove } from '../core/notation.js';
import { isCubeSolved, getDisplayPendingMoves } from '../core/solver.js';
import { saveLogs } from '../core/storage.js';
import { formatTime, paintBestTime } from '../core/timer.js';

export function resetLiveSession(method = state.method) {
  state.currentSession = {
    scrambleNotations: [],
    solveNotations: [],
    startedAt: new Date(),
    method
  };
  updateSolveLogsUI();
}

export function recordCompletedSolveLog() {
  const sess = state.currentSession;
  if (sess.scrambleNotations.length === 0 && sess.solveNotations.length === 0) return;

  const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  state.completedLogs.unshift({
    timestamp: timeStr,
    method: sess.method,
    timeMs: state.lastSolveMs || 0,
    scrambleSeq: sess.scrambleNotations.join(' ') || 'Manual Setup',
    scrambleCount: sess.scrambleNotations.length,
    solutionSeq: sess.solveNotations.join(' ') || '—',
    solutionCount: sess.solveNotations.length
  });
  saveLogs();
  paintBestTime();
  updateSolveLogsUI();
}

export function updateSolveLogsUI() {
  const sess = state.currentSession;
  // Keep the running plan while a solve executes; recomputing it here replaced
  // the shown path with a different solution of the intermediate cube.
  const optimalPending = getDisplayPendingMoves().map((m) => describeMove(m).notation);

  dom.liveSessionCountsEl.textContent = `Scramble: ${sess.scrambleNotations.length} · Solved: ${sess.solveNotations.length}`;
  dom.liveScrambleCountEl.textContent = `${sess.scrambleNotations.length} moves`;
  dom.liveScrambleSeqEl.textContent = sess.scrambleNotations.length > 0 ? sess.scrambleNotations.join(' ') : '—';

  if (isCubeSolved() && sess.solveNotations.length > 0) {
    dom.liveSessionStatusEl.textContent = `Solved (${sess.method})`;
    dom.liveSolutionLabelEl.textContent = 'Executed Solution';
    dom.liveSolutionCountEl.textContent = `${sess.solveNotations.length} moves`;
    dom.liveSolutionSeqEl.textContent = sess.solveNotations.join(' ');
  } else if (state.freeSolve) {
    dom.liveSessionStatusEl.textContent = 'Free solve';
    dom.liveSolutionLabelEl.textContent = 'Your moves';
    dom.liveSolutionCountEl.textContent = `${sess.solveNotations.length} moves`;
    dom.liveSolutionSeqEl.textContent = sess.solveNotations.join(' ') || '—';
  } else if (optimalPending.length > 0) {
    dom.liveSessionStatusEl.textContent = state.sequenceMode === 'scrambling' ? 'WCA Scrambling...' : `Training (${state.method})`;
    dom.liveSolutionLabelEl.textContent =
      sess.solveNotations.length > 0 ? 'Applied + Remaining Path' : `${state.method} Recommended Path`;
    const combined = [...sess.solveNotations, ...optimalPending];
    dom.liveSolutionCountEl.textContent = `${combined.length} moves`;
    dom.liveSolutionSeqEl.textContent = combined.join(' ');
  } else {
    dom.liveSessionStatusEl.textContent = 'Ready';
    dom.liveSolutionLabelEl.textContent = `${state.method} Recommended Path`;
    dom.liveSolutionCountEl.textContent = '0 moves';
    dom.liveSolutionSeqEl.textContent = '—';
  }

  if (state.completedLogs.length === 0) {
    dom.logsEmptyStateEl.style.display = 'block';
    dom.logsListEl.innerHTML = '';
    dom.logsListEl.appendChild(dom.logsEmptyStateEl);
    return;
  }

  dom.logsEmptyStateEl.style.display = 'none';
  dom.logsListEl.innerHTML = '';

  state.completedLogs.forEach((entry, idx) => {
    const runNumber = state.completedLogs.length - idx;
    const card = document.createElement('div');
    card.className = 'log-entry';
    card.innerHTML = `
      <div class="log-entry-head">
        <span class="log-entry-badge">Solve #${runNumber} · ${entry.method}</span>
        <span class="log-entry-time">${entry.timestamp}</span>
      </div>
      <div class="log-metrics-grid">
        <div class="log-metric-pill">
          <span>Scramble</span>
          <strong>${entry.scrambleCount} moves</strong>
        </div>
        <div class="log-metric-pill">
          <span>Solution</span>
          <strong>${entry.solutionCount} moves</strong>
        </div>
        <div class="log-metric-pill">
          <span>Time</span>
          <strong>${entry.timeMs ? formatTime(entry.timeMs) : '—'}</strong>
        </div>
      </div>
      <div class="notation-box">
        <div class="notation-box-title"><span>WCA Scramble</span></div>
        <div class="notation-seq">${entry.scrambleSeq}</div>
      </div>
      <div class="notation-box">
        <div class="notation-box-title"><span>Solution Sequence</span></div>
        <div class="notation-seq">${entry.solutionSeq}</div>
      </div>
    `;
    dom.logsListEl.appendChild(card);
  });
}
