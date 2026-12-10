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
              source: 'solve'
            },
            true
          );
        });
      });
    }

    dom.lessonListEl.appendChild(card);
  });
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

  resetCube();
  await scrambleCube(20);

  state.lessonMode = true;
  state.freeSolve = true;
  saveSettings();
  dom.btnFreeSolve.classList.add('toggle-active');
  dom.btnFreeSolve.setAttribute('aria-pressed', 'true');
  dom.btnSmartSolve.querySelector('span').textContent = 'Assistant off';
  updateControlStates();

  renderLessonModeUI();
  renderCfopLessons();
}

export function stopLessonMode() {
  state.lessonMode = false;
  state.freeSolve = false;
  saveSettings();
  dom.btnFreeSolve.classList.remove('toggle-active');
  dom.btnFreeSolve.setAttribute('aria-pressed', 'false');
  dom.btnSmartSolve.querySelector('span').textContent = `Solve ${state.method}`;
  updateControlStates();
  renderLessonModeUI();
}

export async function tickLessonMode() {
  if (!state.lessonMode || lessonTransitioning || state.isBusy || state.isSequenceRunning) return;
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
    }
    renderLessonModeUI();
  }
}