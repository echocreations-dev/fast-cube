/**
 * Solve timer: starts on the first turn after a scramble, stops when the cube
 * is solved, and keeps the best time in localStorage.
 */
import { state } from './state.js';
import { dom } from './dom.js';
import { loadBestTime, saveBestTime } from './storage.js';

let startedAt = 0;
let rafId = 0;

export function formatTime(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return '0.00';
  const totalSeconds = ms / 1000;
  if (totalSeconds < 60) return totalSeconds.toFixed(2);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds - minutes * 60;
  return `${minutes}:${seconds.toFixed(2).padStart(5, '0')}`;
}

function paint(value) {
  if (dom.navTimerValueEl) dom.navTimerValueEl.textContent = value;
}

function tick() {
  if (!state.timerRunning) return;
  paint(formatTime(Date.now() - startedAt));
  rafId = requestAnimationFrame(tick);
}

export function isTimerRunning() {
  return state.timerRunning;
}

export function startTimer() {
  if (state.timerRunning) return;
  state.timerRunning = true;
  startedAt = Date.now();
  if (dom.navTimerChipEl) dom.navTimerChipEl.classList.add('is-running');
  tick();
}

export function resetTimer() {
  state.timerRunning = false;
  state.lastSolveMs = 0;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  startedAt = 0;
  if (dom.navTimerChipEl) dom.navTimerChipEl.classList.remove('is-running');
  paint('0.00');
}

/** Stops the timer, keeps the result and returns the time in milliseconds. */
export function stopTimer() {
  if (!state.timerRunning) return 0;
  const ms = Date.now() - startedAt;
  state.timerRunning = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
  state.lastSolveMs = ms;
  if (dom.navTimerChipEl) dom.navTimerChipEl.classList.remove('is-running');
  paint(formatTime(ms));

  const best = loadBestTime();
  if (!best || ms < best) {
    saveBestTime(ms);
    state.isNewBest = true;
  }
  return ms;
}

export function paintBestTime() {
  if (!dom.bestTimePillEl) return;
  const best = loadBestTime();
  dom.bestTimePillEl.textContent = best ? `Best ${formatTime(best)}` : 'Best —';
}
