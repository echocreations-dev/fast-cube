/**
 * Browser storage for settings and the solve log.
 * Data is kept in localStorage so it survives a page refresh.
 */
import { state } from './state.js';

const SETTINGS_KEY = 'fastcube.settings.v1';
const LOGS_KEY = 'fastcube.logs.v1';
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
    speedMode: ['slow', 'medium'].includes(saved.speedMode) ? saved.speedMode : null,
    autoRotate: typeof saved.autoRotate === 'boolean' ? saved.autoRotate : null
  };
}

export function saveSettings() {
  writeJSON(SETTINGS_KEY, {
    method: state.method,
    speedMode: state.speedMode,
    autoRotate: state.autoRotate
  });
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
