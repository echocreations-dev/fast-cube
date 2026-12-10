/**
 * Left column: CFOP lessons for beginners (White Cross, F2L, Last Layer).
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { CFOP_LESSONS } from '../config/lessons.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { parseAlgorithmString } from '../core/notation.js';
import { enqueueMove } from '../core/turns.js';
import { setAutoRotate } from './autorotate.js';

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
