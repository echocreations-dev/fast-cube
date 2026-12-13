/**
 * Entry point: wires the DOM, the engine events and the initial screen.
 */
import { state } from './core/state.js';
import { dom } from './core/dom.js';
import { on } from './core/bus.js';
import {
  loadSettings,
  loadLogs,
  saveLogs,
  saveSettings,
  loadLearnedCases,
  loadLessonProgress
} from './core/storage.js';
import { setRotatingStatus, updateControlStates } from './ui/render.js';
import { renderCurriculumSidebar } from './ui/sidebar.js';
import { renderCfopLessons, renderLessonModeUI, renderLessonWorkspace, startLessonMode, stopLessonMode, tickLessonMode } from './ui/lessons.js';
import { renderSmartSuggestions } from './ui/hud.js';
import { renderAlgorithmLibrary } from './ui/algorithms.js';
import { renderTrainer, setTrainerSet } from './ui/trainer.js';
import { paintBestTime, resetTimer } from './core/timer.js';
import { unlockAudio, playClick } from './core/sound.js';
import { resetLiveSession, updateSolveLogsUI } from './ui/logs.js';
import { setAutoRotate } from './ui/autorotate.js';
import {
  scrambleCube,
  scrambleCubeRandomState,
  scrambleFromNotations,
  executeAcademicSolution,
  resetCube,
  undoLastMove,
  executeNotationMove
} from './actions/actions.js';
import { getOptimizedSolutionMoves } from './core/solver.js';
import { getSolutionForNotations } from './core/cfopSolver.js';
import { initPointerControls } from './interaction/pointer.js';
import { handleResize, startRenderLoop, watchResize } from './scene/loop.js';
import { initPWA } from './core/pwa.js';

/* ---------------------------------------------------------------------------
 * Engine events -> UI
 * ------------------------------------------------------------------------- */
on('busy', (isBusy) => {
  setRotatingStatus(isBusy);
  renderLessonWorkspace();
});
on('progress', () => {
  renderCurriculumSidebar();
  renderSmartSuggestions();
  updateSolveLogsUI();
  tickLessonMode();
});

/* ---------------------------------------------------------------------------
 * Helpers
 * ------------------------------------------------------------------------- */
function showCopyToast(msg) {
  dom.copyToastEl.textContent = msg;
  dom.copyToastEl.classList.add('show');
  setTimeout(() => dom.copyToastEl.classList.remove('show'), 2000);
}

/* ---------------------------------------------------------------------------
 * Panel tabs and method switcher
 * ------------------------------------------------------------------------- */
document.querySelectorAll('.method-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    // A running solve owns its captured method and stage labels. Switching
    // now would relabel a plan that is already executing, so it waits.
    if (state.isSequenceRunning) return;
    document.querySelectorAll('.method-tab').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');
    state.method = tab.dataset.method || 'CFOP';
    saveSettings();
    if (!state.freeSolve) dom.btnSmartSolve.querySelector('span').textContent = `Solve ${state.method}`;
    renderCurriculumSidebar();
    renderCfopLessons();
    renderSmartSuggestions();
    updateSolveLogsUI();
    if (window.innerWidth <= 860) dom.sidebarEl.classList.add('is-collapsed');
  });
});

function selectRightTab(target) {
  document.querySelectorAll('.right-tab-btn').forEach((t) => {
    const active = t.dataset.rightTab === target;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  document.getElementById('view-algorithms').classList.toggle('active', target === 'algorithms');
  document.getElementById('view-trainer').classList.toggle('active', target === 'trainer');
  document.getElementById('view-logs').classList.toggle('active', target === 'logs');
  if (target === 'trainer') renderTrainer();
}

document.querySelectorAll('.right-tab-btn').forEach((tab) => {
  tab.addEventListener('click', () => selectRightTab(tab.dataset.rightTab));
});

/* OLL / PLL trainer set switcher */
dom.trainerFilterBtns.forEach((btn) => {
  btn.addEventListener('click', () => setTrainerSet(btn.dataset.set));
});

/* Sound on / off */
function paintSoundButton() {
  dom.btnSound.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
  dom.btnSound.classList.toggle('is-active', state.sound);
  dom.btnSound.title = state.sound ? 'Sound on' : 'Sound off';
}

/* Day / night theme */
function applyTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', state.theme);
  if (dom.themeColorMeta) {
    dom.themeColorMeta.setAttribute('content', state.theme === 'dark' ? '#0a1220' : '#edf2f8');
  }
  dom.btnTheme.title = state.theme === 'dark' ? 'Switch to day mode' : 'Switch to night mode';
  dom.btnTheme.setAttribute('aria-label', dom.btnTheme.title);
  dom.btnTheme.setAttribute('aria-pressed', state.theme === 'dark' ? 'true' : 'false');
}

dom.btnTheme.addEventListener('click', () => {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  saveSettings();
});

/* Free solve: you turn the layers, the assistant is off. */
function paintFreeSolve() {
  dom.btnFreeSolve.classList.toggle('toggle-active', state.freeSolve);
  dom.btnFreeSolve.setAttribute('aria-pressed', state.freeSolve ? 'true' : 'false');
  dom.btnFreeSolve.title = state.freeSolve
    ? 'Free solve on — turn the layers yourself'
    : 'Free solve: turn the layers yourself';
  dom.btnSmartSolve.querySelector('span').textContent = state.freeSolve
    ? 'Assistant off'
    : `Solve ${state.method}`;
}

function setFreeSolve(enabled) {
  state.freeSolve = enabled;
  saveSettings();
  paintFreeSolve();
  updateControlStates();
}

dom.btnFreeSolve.addEventListener('click', () => setFreeSolve(!state.freeSolve));

dom.btnLessonToggle.addEventListener('click', () => {
  if (state.lessonMode) stopLessonMode();
  else startLessonMode();
});

dom.btnSound.addEventListener('click', () => {
  state.sound = !state.sound;
  saveSettings();
  paintSoundButton();
  if (state.sound) {
    unlockAudio();
    playClick();
  }
});

document.querySelectorAll('.speed-opt').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.speed-opt').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.speedMode = btn.dataset.speed || 'slow';
    saveSettings();
  });
});

/* ---------------------------------------------------------------------------
 * Drawers
 * ------------------------------------------------------------------------- */
dom.btnToggleSidebar.addEventListener('click', () => {
  dom.sidebarEl.classList.toggle('is-collapsed');
  // Ensure drawers don't overlap each other on narrow mobile screens
  if (window.innerWidth <= 860 && !dom.sidebarEl.classList.contains('is-collapsed')) {
    dom.logsPanelEl.classList.add('is-hidden');
    dom.btnToggleLogs.classList.remove('is-active');
  }
  setTimeout(handleResize, 60);
});

dom.btnToggleLogs.addEventListener('click', () => {
  dom.logsPanelEl.classList.toggle('is-hidden');
  const isOpen = !dom.logsPanelEl.classList.contains('is-hidden');
  dom.btnToggleLogs.classList.toggle('is-active', isOpen);
  if (window.innerWidth <= 860 && isOpen) {
    dom.sidebarEl.classList.add('is-collapsed');
  }
  setTimeout(handleResize, 60);
});

// Mobile menu close button.
const btnCloseSidebar = document.getElementById('btn-close-sidebar');
if (btnCloseSidebar) {
  btnCloseSidebar.addEventListener('click', () => {
    dom.sidebarEl.classList.add('is-collapsed');
    setTimeout(handleResize, 60);
  });
}

// Sidebar groups: click or press Enter/Space on a header to collapse it.
if (dom.sidebarEl) {
  const toggleSidebarGroup = (header) => {
    const group = header.closest('.sidebar-group');
    if (!group) return;
    const collapsed = group.classList.toggle('is-collapsed');
    header.setAttribute('aria-expanded', String(!collapsed));
  };
  dom.sidebarEl.addEventListener('click', (e) => {
    const header = e.target.closest('.sidebar-group-toggle');
    if (header) toggleSidebarGroup(header);
  });
  dom.sidebarEl.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const header = e.target.closest('.sidebar-group-toggle');
    if (!header) return;
    e.preventDefault();
    toggleSidebarGroup(header);
  });
}

// On phones, tapping outside an open drawer closes it so the cube stays reachable.
document.addEventListener('click', (e) => {
  if (window.innerWidth > 860) return;
  if (!dom.sidebarEl.classList.contains('is-collapsed') && !dom.sidebarEl.contains(e.target) && !dom.btnToggleSidebar.contains(e.target)) {
    dom.sidebarEl.classList.add('is-collapsed');
    setTimeout(handleResize, 60);
  }
  if (!dom.logsPanelEl.classList.contains('is-hidden') && !dom.logsPanelEl.contains(e.target) && !dom.btnToggleLogs.contains(e.target)) {
    dom.logsPanelEl.classList.add('is-hidden');
    dom.btnToggleLogs.classList.remove('is-active');
    setTimeout(handleResize, 60);
  }
});

/* ---------------------------------------------------------------------------
 * Logs toolbar
 * ------------------------------------------------------------------------- */
dom.btnCopyLogs.addEventListener('click', () => {
  const lines = ['=== RUBIK’S CUBE ACADEMIC TRAINING LOGS ==='];
  const sess = state.currentSession;
  lines.push(`Method: ${state.method}`);
  lines.push(`WCA Scramble (${sess.scrambleNotations.length} moves): ${sess.scrambleNotations.join(' ') || 'None'}`);
  lines.push(`Executed Solution (${sess.solveNotations.length} moves): ${sess.solveNotations.join(' ') || 'None'}`);
  state.completedLogs.forEach((entry, idx) => {
    lines.push(
      `#${state.completedLogs.length - idx} [${entry.timestamp}] (${entry.method}) | Time: ${entry.timeMs ? (entry.timeMs / 1000).toFixed(2) + 's' : '—'} | Scramble (${entry.scrambleCount}): ${entry.scrambleSeq} | Solution (${entry.solutionCount}): ${entry.solutionSeq}`
    );
  });
  const temp = document.createElement('textarea');
  temp.value = lines.join('\n');
  temp.style.position = 'fixed';
  temp.style.opacity = '0';
  document.body.appendChild(temp);
  temp.select();
  try {
    document.execCommand('copy');
    showCopyToast('Copied training logs to clipboard');
  } catch (err) {
    showCopyToast('Unable to copy');
  }
  document.body.removeChild(temp);
});

dom.btnClearLogs.addEventListener('click', () => {
  state.completedLogs = [];
  saveLogs();
  updateSolveLogsUI();
});

/* ---------------------------------------------------------------------------
 * Cube controls
 * ------------------------------------------------------------------------- */
function startScramble() {
  if (state.isBusy || state.isSequenceRunning) return;
  scrambleCubeRandomState(20);
}

dom.btnScramble.addEventListener('click', startScramble);

dom.btnSidebarScramble.addEventListener('click', () => {
  if (state.isBusy || state.isSequenceRunning) return;
  startScramble();
  // On phones, close the drawer so the cube and the scramble are visible.
  if (window.innerWidth <= 860) dom.sidebarEl.classList.add('is-collapsed');
});

/* Manual scramble: the user pastes a scramble from a WCA sheet. */
function applyManualScramble() {
  if (state.isBusy || state.isSequenceRunning) return;

  const raw = (dom.manualScrambleInputEl.value || '').trim();
  if (!raw) {
    showCopyToast('Type a scramble first');
    return;
  }

  const notations = raw.replace(/[′’]/g, "'").replace(/\s+/g, ' ').split(' ');
  const valid =
    notations.length <= 25 && notations.every((token) => /^[UDLRFB](2|')?$/.test(token));
  if (!valid) {
    showCopyToast("Use U D L R F B only, with ' or 2");
    return;
  }

  if (!getSolutionForNotations(notations)) {
    showCopyToast('No academic solution for this scramble');
    return;
  }

  scrambleFromNotations(notations).then((done) => {
    if (done) showCopyToast(`Scramble applied · ${notations.length} moves`);
  });

  if (window.innerWidth <= 860) dom.sidebarEl.classList.add('is-collapsed');
}

dom.manualScrambleFormEl.addEventListener('submit', (event) => {
  event.preventDefault();
  applyManualScramble();
});

dom.btnUndo.addEventListener('click', () => undoLastMove());

dom.btnRestore.addEventListener('click', () => {
  if (state.isBusy || state.isSequenceRunning) return;
  if (state.autoRotate) setAutoRotate(false);
  const pending = getOptimizedSolutionMoves().length;
  const stageChunk = Math.max(1, Math.ceil(pending / 4));
  executeAcademicSolution(stageChunk);
});

dom.btnSmartSolve.addEventListener('click', () => {
  if (state.isBusy || state.isSequenceRunning) return;
  if (state.autoRotate) setAutoRotate(false);
  executeAcademicSolution(null);
});

dom.btnReset.addEventListener('click', () => resetCube());

dom.btnAutoRotate.addEventListener('click', () => {
  state.cameraTween = null;
  setAutoRotate(!state.autoRotate);
});

document.querySelectorAll('.notation-tab').forEach((tab) => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.notation-tab').forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    const target = tab.dataset.notationTab;
    document.querySelectorAll('[data-notation-panel]').forEach((p) => {
      p.hidden = p.dataset.notationPanel !== target;
    });
  });
});

const stageDockEl = document.querySelector('.stage-controls-dock');
if (stageDockEl) {
  stageDockEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.notation-btn');
    if (!btn || btn.disabled) return;
    const move = btn.dataset.move;
    if (move) executeNotationMove(move);
  });
}

const dockToggleBtn = document.getElementById('dock-toggle');
if (dockToggleBtn && stageDockEl) {
  const applyDockState = (collapsed) => {
    stageDockEl.classList.toggle('collapsed', collapsed);
    dockToggleBtn.setAttribute('aria-expanded', String(!collapsed));
    dockToggleBtn.textContent = collapsed ? 'Show controls ▴' : 'Hide controls ▾';
    try { localStorage.setItem('fastcube-dock-collapsed', collapsed ? '1' : '0'); } catch (e) {}
    setTimeout(() => handleResize(), 60);
  };
  let initialCollapsed = false;
  let hasSavedDockState = false;
  try {
    const saved = localStorage.getItem('fastcube-dock-collapsed');
    hasSavedDockState = saved !== null;
    initialCollapsed = saved === '1';
  } catch (e) {}
  // On phones, start with the dock closed so the cube is not covered.
  if (!hasSavedDockState && window.innerWidth <= 860) initialCollapsed = true;
  applyDockState(initialCollapsed);
  dockToggleBtn.addEventListener('click', () => {
    applyDockState(!stageDockEl.classList.contains('collapsed'));
  });
}

/* ---------------------------------------------------------------------------
 * Keyboard shortcuts
 * ------------------------------------------------------------------------- */
window.addEventListener('keydown', (e) => {
  if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  if (e.metaKey || e.altKey) return;

  if (e.code === 'Space') {
    e.preventDefault();
    const nextChip = dom.smartStepsRowEl.querySelector('.smart-step-chip.is-next');
    if (nextChip && !nextChip.disabled) nextChip.click();
    return;
  }

  if ((e.ctrlKey && e.key.toLowerCase() === 'z') || e.key === 'Backspace') {
    e.preventDefault();
    undoLastMove();
    return;
  }

  if (e.ctrlKey) return;
  const key = e.key.toUpperCase();
  if (['U', 'D', 'L', 'R', 'F', 'B', 'M'].includes(key)) {
    e.preventDefault();
    executeNotationMove(e.shiftKey ? `${key}'` : key);
  }
});

/* ---------------------------------------------------------------------------
 * Saved settings and logs (localStorage)
 * ------------------------------------------------------------------------- */
function restoreSavedState() {
  const saved = loadSettings();

  if (saved.method) {
    state.method = saved.method;
    document.querySelectorAll('.method-tab').forEach((t) => {
      const active = t.dataset.method === saved.method;
      t.classList.toggle('active', active);
      t.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    dom.btnSmartSolve.querySelector('span').textContent = `Solve ${state.method}`;
  }

  if (saved.speedMode) {
    state.speedMode = saved.speedMode;
    document.querySelectorAll('.speed-opt').forEach((b) => {
      b.classList.toggle('active', b.dataset.speed === saved.speedMode);
    });
  }

  if (saved.trainerSet) state.trainerSet = saved.trainerSet;

  if (saved.sound !== null) state.sound = saved.sound;

  state.freeSolve = saved.freeSolve === true;
  paintFreeSolve();

  // The head script already picked a theme; keep the state in step with it.
  applyTheme(document.documentElement.getAttribute('data-theme') || 'light');

  state.learnedCases = loadLearnedCases();
  state.lessonProgress = loadLessonProgress();
  state.completedLogs = loadLogs();

  if (saved.autoRotate !== null) state.autoRotate = saved.autoRotate;
}

/* ---------------------------------------------------------------------------
 * App shortcuts: shortcuts in the manifest open ./index.html?panel=trainer.
 * ------------------------------------------------------------------------- */
function applyLaunchParams() {
  const params = new URLSearchParams(window.location.search);
  const panel = params.get('panel');
  if (panel !== 'trainer' && panel !== 'logs' && panel !== 'algorithms') return;

  selectRightTab(panel);
  if (window.innerWidth <= 860 && panel !== 'algorithms') {
    dom.logsPanelEl.classList.remove('is-hidden');
    dom.btnToggleLogs.classList.add('is-active');
    dom.sidebarEl.classList.add('is-collapsed');
  }
}

/* ---------------------------------------------------------------------------
 * Initialization
 * --------------------------------------------------------------------------- */
function initAcademicStudio() {
  restoreSavedState();
  setAutoRotate(state.autoRotate);
  // Auto-collapse side drawers on mobile/narrow viewports so the 3D cube is never covered
  if (window.innerWidth <= 860) {
    dom.sidebarEl.classList.add('is-collapsed');
    dom.logsPanelEl.classList.add('is-hidden');
    dom.btnToggleLogs.classList.remove('is-active');
  }

  applyLaunchParams();

  renderCurriculumSidebar();
  renderCfopLessons();
  renderLessonModeUI();
  renderAlgorithmLibrary();
  renderTrainer();
  paintBestTime();
  paintSoundButton();
  resetTimer();
  resetLiveSession(state.method);
  updateControlStates();
  handleResize();
  setTimeout(handleResize, 60);
  setTimeout(handleResize, 250);
  setTimeout(handleResize, 700);
  startRenderLoop();
  watchResize();
  initPointerControls();

  // Start with a WCA 20-move scramble after scene initialization
  setTimeout(() => {
    scrambleCubeRandomState(20);
  }, 350);

}

if (document.readyState === 'complete') {
  initAcademicStudio();
} else {
  window.addEventListener('load', initAcademicStudio);
}

/* ---------------------------------------------------------------------------
 * PWA: service worker, install card, offline and update notices.
 * Started right away so a late load event cannot skip it.
 * ------------------------------------------------------------------------- */
initPWA();
