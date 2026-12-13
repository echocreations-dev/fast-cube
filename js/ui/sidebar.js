/**
 * Left column: academic curriculum stages.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { CURRICULA } from '../config/curricula.js';
import { getActiveSolveView, getDisplayStageStatuses } from '../core/solver.js';
import { getPlanStageDisplay } from '../core/solvePlan.js';
import { setAutoRotate } from './autorotate.js';
import { camera, DEFAULT_CAM_DISTANCE } from '../scene/stage.js';

export function renderCurriculumSidebar() {
  const curriculum = CURRICULA[state.method];
  // During an automated solve this follows the captured plan, so a phase card
  // cannot un-solve itself because of an intermediate cube state. The plan's
  // own stage metadata supplies the labels, so a CFOP plan never borrows an
  // LBL or Roux name from a matching index.
  const solveView = getActiveSolveView();
  const statuses = getDisplayStageStatuses();
  const stages = solveView
    ? solveView.snapshot.stages.map((_, idx) => getPlanStageDisplay(solveView.snapshot, idx))
    : curriculum.stages;
  let activeIdx = statuses.findIndex((done) => !done);
  if (activeIdx === -1) activeIdx = statuses.length - 1;

  dom.phaseListEl.innerHTML = '';
  stages.forEach((stage, idx) => {
    const isDone = statuses[idx];
    const isCurrent = !isDone && idx === activeIdx;

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'phase-card' + (isDone ? ' is-done' : isCurrent ? ' is-current' : '');
    card.innerHTML = `
      <div class="phase-card-top">
        <span class="phase-code"><span class="phase-dot"></span>${stage.code}</span>
        <span class="phase-badge">${isDone ? 'Solved ✓' : isCurrent ? 'Active' : 'Pending'}</span>
      </div>
      <div class="phase-desc">${stage.desc}</div>
      <div class="phase-formula">${stage.formula}</div>
    `;
    card.addEventListener('click', () => {
      if (state.autoRotate) setAutoRotate(false);
      const focusNormal =
        idx === 0
          ? new THREE.Vector3(0.4, -0.75, 0.55).normalize()
          : idx === 1
          ? new THREE.Vector3(0.65, 0.35, 0.68).normalize()
          : new THREE.Vector3(0.45, 0.82, 0.35).normalize();

      state.cameraTween = {
        startPos: camera.position.clone(),
        endPos: focusNormal.multiplyScalar(DEFAULT_CAM_DISTANCE),
        elapsed: 0,
        duration: 600
      };

      // On mobile, close drawer after selecting stage so user sees the 3D cube clearly
      if (window.innerWidth <= 860) {
        dom.sidebarEl.classList.add('is-collapsed');
      }
    });
    dom.phaseListEl.appendChild(card);
  });
}
