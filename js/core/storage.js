/**
 * Browser storage for settings and the solve log.
 * Data is kept in localStorage so it survives a page refresh.
 */
import { state } from './state.js';

const SETTINGS_KEY = 'fastcube.settings.v1';
const LOGS_KEY = 'fastcube.logs.v1';
const LEARNED_KEY = 'fastcube.learned.v1';
const LESSON_KEY = 'fastcube.lessons.v2';
const BEST_KEY = 'fastcube.best.v1';
const LOG_LIMIT = 50;

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallback : parsed;
  } catch (err) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    /* Storage can be full or blocked. The app keeps working without it. */
  }
}

export function loadSettings() {
  const saved = readJSON(SETTINGS_KEY, {});
  if (!saved || typeof saved !== 'object') return {};
  return {
    method: ['CFOP', 'LBL', 'ROUX'].includes(saved.method) ? saved.method : null,
    speedMode: ['slow', 'medium', 'fast'].includes(saved.speedMode) ? saved.speedMode : null,
    autoRotate: typeof saved.autoRotate === 'boolean' ? saved.autoRotate : null,
    sound: typeof saved.sound === 'boolean' ? saved.sound : null,
    freeSolve: typeof saved.freeSolve === 'boolean' ? saved.freeSolve : null,
    theme: ['dark', 'light'].includes(saved.theme) ? saved.theme : null,
    trainerSet: saved.trainerSet === 'PLL' ? 'PLL' : saved.trainerSet === 'OLL' ? 'OLL' : null
  };
}

export function saveSettings() {
  writeJSON(SETTINGS_KEY, {
    method: state.method,
    speedMode: state.speedMode,
    autoRotate: state.autoRotate,
    sound: state.sound,
    freeSolve: state.freeSolve,
    theme: state.theme,
    trainerSet: state.trainerSet
  });
}

export function loadLearnedCases() {
  const saved = readJSON(LEARNED_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved.filter((id) => typeof id === 'string');
}

export function saveLearnedCases() {
  writeJSON(LEARNED_KEY, state.learnedCases);
}

export function loadLessonProgress() {
  const saved = readJSON(LESSON_KEY, [false, false, false, false]);
  if (!Array.isArray(saved)) return [false, false, false, false];
  const out = [false, false, false, false];
  for (let i = 0; i < 4; i++) out[i] = saved[i] === true;
  return out;
}

export function saveLessonProgress() {
  writeJSON(LESSON_KEY, state.lessonProgress);
}

export function loadBestTime() {
  const saved = readJSON(BEST_KEY, 0);
  return typeof saved === 'number' && saved > 0 ? saved : 0;
}

export function saveBestTime(ms) {
  writeJSON(BEST_KEY, ms);
}

export function loadLogs() {
  const saved = readJSON(LOGS_KEY, []);
  if (!Array.isArray(saved)) return [];
  return saved
    .filter((entry) => entry && typeof entry === 'object' && typeof entry.method === 'string')
    .slice(0, LOG_LIMIT);
}

export function saveLogs() {
  writeJSON(LOGS_KEY, state.completedLogs.slice(0, LOG_LIMIT));
}
