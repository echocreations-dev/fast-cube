/**
 * Responsive sizing and the animation loop.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { camera, renderer, controls, scene, DEFAULT_CAM_DISTANCE } from './stage.js';
import { cubeRoot } from './cube.js';
import { updateGuidePulse } from './guide.js';
import { tickTurns, easeInOutCubic } from '../core/turns.js';

let lastFrameTime = performance.now();

// Half of the cube's widest silhouette, used to frame it on small screens.
const CUBE_FIT_RADIUS = 2.6;

export function handleResize() {
  const width = Math.max(1, dom.canvasContainer.clientWidth || window.innerWidth || 320);
  const height = Math.max(1, dom.canvasContainer.clientHeight || Math.round((window.innerHeight || 640) * 0.7) || 320);
  camera.aspect = width / height;

  // On narrow screens the cube must fit the width of the stage.
  const vFovTan = Math.tan((camera.fov * Math.PI) / 360);
  const fitDist = (CUBE_FIT_RADIUS / (vFovTan * Math.max(camera.aspect, 0.2))) * 1.06;
  const targetDist = width < 860 ? Math.max(DEFAULT_CAM_DISTANCE, fitDist) : DEFAULT_CAM_DISTANCE;
  if (!state.cameraTween) {
    const dir = camera.position.clone().normalize();
    if (dir.lengthSq() > 0.01) {
      camera.position.copy(dir.multiplyScalar(targetDist));
    }
  }

  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function animate(now) {
  requestAnimationFrame(animate);

  const dt = Math.min(now - lastFrameTime, 64);
  lastFrameTime = now;

  const floatY = Math.sin(now * 0.0016) * 0.05;
  cubeRoot.position.y = floatY;

  updateGuidePulse(now);

  tickTurns(dt);

  if (state.cameraTween) {
    state.cameraTween.elapsed += dt;
    const rawT = Math.min(state.cameraTween.elapsed / state.cameraTween.duration, 1);
    const easedT = easeInOutCubic(rawT);

    const startDir = state.cameraTween.startPos.clone().normalize();
    const endDir = state.cameraTween.endPos.clone().normalize();
    const startLen = state.cameraTween.startPos.length();
    const endLen = state.cameraTween.endPos.length();

    const currentDir = new THREE.Vector3().lerpVectors(startDir, endDir, easedT).normalize();
    const currentLen = startLen + (endLen - startLen) * easedT;

    camera.position.copy(currentDir.multiplyScalar(currentLen));
    camera.lookAt(0, 0, 0);

    if (rawT >= 1) {
      camera.position.copy(state.cameraTween.endPos);
      camera.lookAt(0, 0, 0);
      state.cameraTween = null;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

export function startRenderLoop() {
  lastFrameTime = performance.now();
  requestAnimationFrame(animate);
}

export function watchResize() {
  window.addEventListener('resize', handleResize);
  if (typeof ResizeObserver !== 'undefined') {
    const resizeObserver = new ResizeObserver(() => handleResize());
    resizeObserver.observe(dom.canvasContainer);
  }
}
