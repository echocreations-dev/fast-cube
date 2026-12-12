/**
 * Right column tab 1: algorithm drill library.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { ACADEMIC_ALGORITHMS } from '../config/algorithms.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { parseAlgorithmString } from '../core/notation.js';
import { enqueueMove } from '../core/turns.js';
import { setAutoRotate } from './autorotate.js';

export function runAlgorithm(item) {
  if (state.isBusy || state.isSequenceRunning) return;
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

export function renderAlgorithmLibrary() {
  dom.algoLibraryListEl.innerHTML = '';
  let currentGroup = '';

  ACADEMIC_ALGORITHMS.forEach((item) => {
    if (item.group !== currentGroup) {
      currentGroup = item.group;
      const header = document.createElement('div');
      header.className = 'algo-group-title';
      header.textContent = currentGroup;
      dom.algoLibraryListEl.appendChild(header);
    }

    const card = document.createElement('div');
    card.className = 'algo-card';
    card.innerHTML = `
      <div class="algo-card-head">
        <span class="algo-card-name">${item.name}</span>
        <span class="algo-card-tag">${item.tag}</span>
      </div>
      <div class="algo-card-desc">${item.desc}</div>
      <div class="algo-card-footer">
        <code class="algo-formula-code" title="${item.alg}">${item.alg}</code>
        <button type="button" class="algo-run-btn" title="Execute algorithm in slow motion">Run</button>
      </div>
    `;

    const runBtn = card.querySelector('.algo-run-btn');
    runBtn.addEventListener('click', () => {
      if (state.isBusy || state.isSequenceRunning) return;
      if (state.autoRotate) setAutoRotate(false);

      // Auto-close mobile drawer so user can watch the 3D execution unobstructed
      if (window.innerWidth <= 860) {
        dom.logsPanelEl.classList.add('is-hidden');
        dom.btnToggleLogs.classList.remove('is-active');
      }

      runAlgorithm(item);
    });

    dom.algoLibraryListEl.appendChild(card);
  });
}
