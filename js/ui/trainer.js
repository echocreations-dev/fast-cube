/**
 * Right column tab 3: OLL / PLL trainer.
 * Run a case on the cube and mark it as learned. Learned cases are saved.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { OLL_CASES, PLL_CASES } from '../config/lastLayer.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { parseAlgorithmString } from '../core/notation.js';
import { resetTimer } from '../core/timer.js';
import { enqueueMove } from '../core/turns.js';
import { caseThumbnailSvg, inverseMoves } from '../core/cubeSim.js';
import { saveLearnedCases, saveSettings } from '../core/storage.js';
import { resetLiveSession } from './logs.js';
import { setAutoRotate } from './autorotate.js';

function currentCases() {
  return state.trainerSet === 'PLL' ? PLL_CASES : OLL_CASES;
}

function isLearned(id) {
  return state.learnedCases.includes(id);
}

function toggleLearned(id) {
  if (isLearned(id)) {
    state.learnedCases = state.learnedCases.filter((item) => item !== id);
  } else {
    state.learnedCases = [...state.learnedCases, id];
  }
  saveLearnedCases();
  renderTrainer();
}

export function setupCase(item) {
  if (state.isBusy || state.isSequenceRunning) return;
  if (state.autoRotate) setAutoRotate(false);
  // Start a fresh session so setup moves are not appended to a previous scramble.
  resetLiveSession(state.method);
  state.moveHistory = [];
  resetTimer();

  if (window.innerWidth <= 860) {
    dom.logsPanelEl.classList.add('is-hidden');
    dom.btnToggleLogs.classList.remove('is-active');
  }

  const moves = parseAlgorithmString(item.alg);
  const setupMoves = inverseMoves(moves);
  const profile = SPEED_PROFILES[state.speedMode];
  setupMoves.forEach((m) => {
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
}

export function runCase(item) {
  if (state.isBusy || state.isSequenceRunning) return;
  if (state.autoRotate) setAutoRotate(false);

  // On phones, close the drawer so the 3D execution stays visible.
  if (window.innerWidth <= 860) {
    dom.logsPanelEl.classList.add('is-hidden');
    dom.btnToggleLogs.classList.remove('is-active');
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
}

export function setTrainerSet(set) {
  state.trainerSet = set === 'PLL' ? 'PLL' : 'OLL';
  saveSettings();
  dom.trainerFilterBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.set === state.trainerSet);
  });
  renderTrainer();
}

export function renderTrainer() {
  if (!dom.trainerListEl) return;
  const cases = currentCases();
  const learnedCount = cases.filter((item) => isLearned(item.id)).length;

  dom.trainerFilterBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.set === state.trainerSet);
  });

  if (dom.trainerProgressTextEl) {
    dom.trainerProgressTextEl.textContent = `${learnedCount} / ${cases.length} learned`;
  }
  if (dom.trainerProgressBarEl) {
    const pct = cases.length === 0 ? 0 : Math.round((learnedCount / cases.length) * 100);
    dom.trainerProgressBarEl.style.width = `${pct}%`;
  }

  dom.trainerListEl.innerHTML = '';

  cases.forEach((item) => {
    const learned = isLearned(item.id);
    const card = document.createElement('div');
    card.className = 'trainer-card' + (learned ? ' is-learned' : '');

    // Illustrative top-layer thumbnail for this case.
    let thumbSvg = '';
    try {
      thumbSvg = caseThumbnailSvg(item, parseAlgorithmString, 56);
    } catch (err) {
      thumbSvg = '';
    }

    card.innerHTML = `
      <div class="trainer-card-head">
        <div class="trainer-thumb" title="Top-layer pattern for ${item.name}">${thumbSvg}</div>
        <span class="trainer-case-id">${item.num}</span>
        <span class="trainer-case-name">${item.name}</span>
        <button type="button" class="trainer-learn-btn" aria-pressed="${learned ? 'true' : 'false'}" title="Mark as learned">
          ${learned ? '✓' : '☆'}
        </button>
      </div>
      <div class="trainer-card-body">
        <code class="trainer-alg">${item.alg}</code>
        <button type="button" class="algo-run-btn trainer-setup-btn" title="Set up this case on the cube">Setup</button>
        <button type="button" class="algo-run-btn trainer-run-btn" title="Run this case on the cube">Run</button>
      </div>
    `;
    card.querySelector('.trainer-learn-btn').addEventListener('click', () => toggleLearned(item.id));
    card.querySelector('.trainer-setup-btn').addEventListener('click', () => setupCase(item));
    card.querySelector('.trainer-run-btn').addEventListener('click', () => runCase(item));
    dom.trainerListEl.appendChild(card);
  });
}
