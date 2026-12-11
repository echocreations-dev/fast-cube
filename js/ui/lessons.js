/**
 * Left column: CFOP lessons for beginners (White Cross, F2L, Last Layer).
 * Includes a guided Lesson Mode that practices one stage at a time.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { CFOP_LESSONS } from '../config/lessons.js';
import { CURRICULA } from '../config/curricula.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { parseAlgorithmString } from '../core/notation.js';
import { enqueueMove } from '../core/turns.js';
import { setAutoRotate } from './autorotate.js';
import { updateControlStates } from './render.js';
import { evaluateStageCompletion } from '../core/solver.js';
import { resetCube, scrambleCube } from '../actions/actions.js';
import { handleResize } from '../scene/loop.js';
import { saveSettings, saveLessonProgress } from '../core/storage.js';

let lessonTransitioning = false;

export function renderCfopLessons() {
  if (!dom.lessonListEl) return;
  dom.lessonListEl.innerHTML = '';

  // Only meaningful for CFOP.
  const section = document.getElementById('lessons-section');
  if (section) section.style.display = state.method === 'CFOP' ? '' : 'none';
  if (state.method !== 'CFOP') return;

  let currentGroup = '';
  CFOP_LESSONS.forEach((item) => {
    if (item.group !== currentGroup) {
      currentGroup = item.group;
      const header = document.createElement('div');
      header.className = 'lesson-group-title';
      header.textContent = currentGroup;
      dom.lessonListEl.appendChild(header);
    }

    const card = document.createElement('div');
    card.className = 'lesson-card';
    const hasAlg = !!(item.alg && item.alg.trim());
    card.innerHTML = `
      <div class="lesson-card-head">
        <span class="lesson-card-name">${item.name}</span>
        <span class="lesson-card-tag">${item.tag}</span>
      </div>
      <div class="lesson-card-desc">${item.desc}</div>
      ${
        hasAlg
          ? `<div class="lesson-card-footer">
              <code class="lesson-formula-code" title="${item.alg}">${item.alg}</code>
              <button type="button" class="lesson-run-btn" title="Demo on the cube">Demo</button>
            </div>`
          : ''
      }
    `;

    if (hasAlg) {
      const runBtn = card.querySelector('.lesson-run-btn');
      runBtn.addEventListener('click', () => {
        if (state.isBusy || state.isSequenceRunning) return;
        if (state.autoRotate) setAutoRotate(false);
        if (window.innerWidth <= 860) {
          dom.sidebarEl.classList.add('is-collapsed');
        }
        const moves = parseAlgorithmString(item.alg);
        const profile = SPEED_PROFILES[state.speedMode];
        moves.forEach((m) => {
          enqueueMove(
            {
              axis: m.axis,
              layer: m.layer,
              dir: m.dir,
              quarters: m.quarters || 1,
              duration: profile.solveTurnMs,
              pauseAfter: profile.solvePauseMs,
              source: 'solve',
              whole: !!m.whole
            },
            true
          );
        });
      });
    }

    dom.lessonListEl.appendChild(card);
  });
}

export function renderLessonWorkspace() {
  if (!dom.lessonWorkspaceCardEl) return;
  if (!state.lessonMode) {
    dom.lessonWorkspaceCardEl.hidden = true;
    return;
  }
  dom.lessonWorkspaceCardEl.hidden = false;
  const stage = CURRICULA.CFOP.stages[state.lessonStage];
  const busy = state.isBusy || state.isSequenceRunning;
  if (dom.lessonWorkspaceTitleEl) {
    dom.lessonWorkspaceTitleEl.textContent = busy ? `${stage.code} · Setting up…` : `${stage.code} · ${stage.title}`;
  }
  if (dom.lessonWorkspaceProgressEl) {
    dom.lessonWorkspaceProgressEl.textContent = `${state.lessonStage + 1}/4`;
  }
  if (dom.lessonWorkspaceDescEl) {
    dom.lessonWorkspaceDescEl.textContent = stage.desc;
  }
  if (dom.lessonWorkspaceFormulaEl) {
    dom.lessonWorkspaceFormulaEl.textContent = stage.formula;
  }
  if (dom.lessonWsPrevBtn) dom.lessonWsPrevBtn.disabled = busy || state.lessonStage <= 0;
  if (dom.lessonWsNextBtn) dom.lessonWsNextBtn.disabled = busy || state.lessonStage >= 3;
  if (dom.lessonWsDemoBtn) dom.lessonWsDemoBtn.disabled = busy;
  if (dom.lessonWsExitBtn) dom.lessonWsExitBtn.disabled = busy;
}

export function renderLessonModeUI() {
  if (!dom.lessonModeStatusEl || !dom.btnLessonToggle) return;
  if (state.lessonMode) {
    const stage = CURRICULA.CFOP.stages[state.lessonStage];
    dom.lessonModeStatusEl.textContent = `Lesson ${state.lessonStage + 1}/4: ${stage.code}`;
    dom.btnLessonToggle.textContent = 'Stop';
  } else {
    dom.lessonModeStatusEl.textContent = 'Lesson mode off';
    dom.btnLessonToggle.textContent = 'Start';
  }
  if (dom.lessonProgressEl) {
    dom.lessonProgressEl.innerHTML = '';
    CURRICULA.CFOP.stages.forEach((st, idx) => {
      const dot = document.createElement('span');
      dot.className =
        'lesson-progress-dot' +
        (state.lessonProgress[idx]
          ? ' is-done'
          : idx === state.lessonStage && state.lessonMode
          ? ' is-current'
          : '');
      dot.textContent = state.lessonProgress[idx] ? '\u2713' : String(idx + 1);
      dot.title = st.code;
      dom.lessonProgressEl.appendChild(dot);
    });
  }
}

export async function startLessonMode() {
  state.method = 'CFOP';
  document.querySelectorAll('.method-tab').forEach((t) => {
    const active = t.dataset.method === 'CFOP';
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  let first = state.lessonProgress.findIndex((p) => !p);
  if (first === -1) first = 0;
  state.lessonStage = first;

  state.lessonMode = true;
  state.freeSolve = true;
  saveSettings();
  dom.btnFreeSolve.classList.add('toggle-active');
  dom.btnFreeSolve.setAttribute('aria-pressed', 'true');
  dom.btnSmartSolve.querySelector('span').textContent = 'Assistant off';
  updateControlStates();

  // Full-screen lesson workspace: hide the side panels so the 3D cube takes over.
  if (dom.sidebarEl) dom.sidebarEl.classList.add('is-collapsed');
  if (dom.logsPanelEl) dom.logsPanelEl.classList.add('is-hidden');
  if (dom.btnToggleLogs) dom.btnToggleLogs.classList.remove('is-active');
  setTimeout(handleResize, 60);

  renderLessonModeUI();
  renderCfopLessons();
  renderLessonWorkspace();

  // Setup state: scramble the cube for the first stage.
  resetCube();
  renderLessonWorkspace();
  await scrambleCube(20);
  renderLessonModeUI();
  renderLessonWorkspace();
}

export async function goToLessonStage(idx) {
  if (!state.lessonMode) return;
  if (idx < 0 || idx > 3) return;
  if (state.isBusy || state.isSequenceRunning) return;
  state.lessonStage = idx;
  renderLessonModeUI();
  renderLessonWorkspace();
  resetCube();
  renderLessonWorkspace();
  await scrambleCube(20);
  renderLessonModeUI();
  renderLessonWorkspace();
}

export function demoLessonStage(algOverride) {
  if (state.isBusy || state.isSequenceRunning) return;
  if (!algOverride && !state.lessonMode) return;
  const alg = algOverride || CURRICULA.CFOP.stages[state.lessonStage].formula;
  if (state.autoRotate) setAutoRotate(false);
  const moves = parseAlgorithmString(alg);
  const profile = SPEED_PROFILES[state.speedMode];
  moves.forEach((m) => {
    enqueueMove(
      {
        axis: m.axis,
        layer: m.layer,
        dir: m.dir,
        quarters: m.quarters || 1,
        duration: profile.solveTurnMs,
        pauseAfter: profile.solvePauseMs,
        source: 'solve',
        whole: !!m.whole
      },
      true
    );
  });
}

export function stopLessonMode() {
  state.lessonMode = false;
  state.freeSolve = false;
  saveSettings();
  dom.btnFreeSolve.classList.remove('toggle-active');
  dom.btnFreeSolve.setAttribute('aria-pressed', 'false');
  dom.btnSmartSolve.querySelector('span').textContent = `Solve ${state.method}`;
  updateControlStates();

  // Restore panels for normal use.
  if (window.innerWidth > 860) {
    if (dom.sidebarEl) dom.sidebarEl.classList.remove('is-collapsed');
    if (dom.logsPanelEl) dom.logsPanelEl.classList.remove('is-hidden');
    if (dom.btnToggleLogs) dom.btnToggleLogs.classList.add('is-active');
  }
  if (dom.lessonWorkspaceCardEl) dom.lessonWorkspaceCardEl.hidden = true;
  setTimeout(handleResize, 60);

  renderLessonModeUI();
  renderLessonWorkspace();
}

// Wire the floating lesson workspace controls.
if (dom.lessonWsPrevBtn) {
  dom.lessonWsPrevBtn.addEventListener('click', () => {
    if (state.lessonStage > 0) goToLessonStage(state.lessonStage - 1);
  });
}
if (dom.lessonWsNextBtn) {
  dom.lessonWsNextBtn.addEventListener('click', () => {
    if (state.lessonStage < 3) goToLessonStage(state.lessonStage + 1);
  });
}
if (dom.lessonWsDemoBtn) {
  dom.lessonWsDemoBtn.addEventListener('click', () => demoLessonStage());
}
if (dom.lessonWsExitBtn) {
  dom.lessonWsExitBtn.addEventListener('click', () => stopLessonMode());
}

export async function tickLessonMode() {
  if (!state.lessonMode) return;
  renderLessonWorkspace();
  if (lessonTransitioning || state.isBusy || state.isSequenceRunning) return;
  const statuses = evaluateStageCompletion();
  const target = state.lessonStage;
  if (statuses[target]) {
    state.lessonProgress[target] = true;
    saveLessonProgress();
    if (target < 3) {
      lessonTransitioning = true;
      state.lessonStage = target + 1;
      resetCube();
      await scrambleCube(20);
      lessonTransitioning = false;
    } else {
      stopLessonMode();
      return;
    }
    renderLessonModeUI();
    renderLessonWorkspace();
  }
}