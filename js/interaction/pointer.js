/**
 * Direct 3D raycasting and touch/mouse layer swipe turns.
 */
import { state } from '../core/state.js';
import { SPEED_PROFILES } from '../config/speed.js';
import { camera, renderer, controls } from '../scene/stage.js';
import { cubies } from '../scene/cube.js';
import { enqueueMove } from '../core/turns.js';
import { isCubeSolved } from '../core/solver.js';
import { startTimer } from '../core/timer.js';
import { playStart } from '../core/sound.js';
import { setAutoRotate } from '../ui/autorotate.js';

const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let dragState = null;

function getPointerNDC(clientX, clientY) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  return pointerNDC;
}

function intersectCube(clientX, clientY) {
  getPointerNDC(clientX, clientY);
  raycaster.setFromCamera(pointerNDC, camera);

  const meshes = [];
  cubies.forEach((c) => {
    c.children.forEach((child) => {
      if (child.isMesh) meshes.push(child);
    });
  });

  const hits = raycaster.intersectObjects(meshes, false);
  if (hits.length === 0) return null;

  const hit = hits[0];
  const cubieGroup = hit.object.parent;
  if (!cubieGroup || !cubieGroup.userData.grid) return null;

  const normalMatrix = new THREE.Matrix3().getNormalMatrix(hit.object.matrixWorld);
  const worldNormal = hit.face.normal.clone().applyMatrix3(normalMatrix).normalize();

  const absX = Math.abs(worldNormal.x);
  const absY = Math.abs(worldNormal.y);
  const absZ = Math.abs(worldNormal.z);
  const snappedNormal = new THREE.Vector3();

  if (absX >= absY && absX >= absZ) {
    snappedNormal.set(Math.sign(worldNormal.x), 0, 0);
  } else if (absY >= absX && absY >= absZ) {
    snappedNormal.set(0, Math.sign(worldNormal.y), 0);
  } else {
    snappedNormal.set(0, 0, Math.sign(worldNormal.z));
  }

  return {
    cubie: cubieGroup,
    grid: { ...cubieGroup.userData.grid },
    point: hit.point.clone(),
    normal: snappedNormal
  };
}

function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  if (state.isSequenceRunning) return;

  const hit = intersectCube(e.clientX, e.clientY);
  if (!hit) {
    controls.enabled = true;
    dragState = null;
    return;
  }

  controls.enabled = false;
  state.cameraTween = null;

  dragState = {
    pointerId: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    hit,
    triggered: false
  };
}

function onPointerMove(e) {
  if (!dragState || dragState.triggered) return;
  if (e.pointerId !== undefined && dragState.pointerId !== e.pointerId) return;

  const dx = e.clientX - dragState.startX;
  const dy = e.clientY - dragState.startY;
  if (Math.hypot(dx, dy) < 14) return;

  dragState.triggered = true;
  if (state.autoRotate) setAutoRotate(false);

  const { normal, grid, point } = dragState.hit;
  const tangentAxes = ['x', 'y', 'z'].filter((ax) => Math.abs(normal[ax]) < 0.5);
  const axisVecs = {
    x: new THREE.Vector3(1, 0, 0),
    y: new THREE.Vector3(0, 1, 0),
    z: new THREE.Vector3(0, 0, 1)
  };

  const rect = renderer.domElement.getBoundingClientRect();
  const originScreen = point.clone().project(camera);
  const originPx = new THREE.Vector2(
    (originScreen.x * 0.5 + 0.5) * rect.width,
    (-originScreen.y * 0.5 + 0.5) * rect.height
  );

  const swipeVec = new THREE.Vector2(dx, dy).normalize();
  let bestMoveAxis = null;
  let bestMoveSign = 1;
  let bestAlignment = -1;

  tangentAxes.forEach((moveAxis) => {
    const sample3D = point.clone().add(axisVecs[moveAxis]);
    const sampleScreen = sample3D.project(camera);
    const samplePx = new THREE.Vector2(
      (sampleScreen.x * 0.5 + 0.5) * rect.width,
      (-sampleScreen.y * 0.5 + 0.5) * rect.height
    );

    const dir2D = samplePx.sub(originPx);
    if (dir2D.lengthSq() < 1e-4) return;
    dir2D.normalize();

    const dot = swipeVec.dot(dir2D);
    if (Math.abs(dot) > bestAlignment) {
      bestAlignment = Math.abs(dot);
      bestMoveAxis = moveAxis;
      bestMoveSign = dot >= 0 ? 1 : -1;
    }
  });

  if (bestMoveAxis) {
    const swipeWorldDir = axisVecs[bestMoveAxis].clone().multiplyScalar(bestMoveSign);
    const rotVec = new THREE.Vector3().crossVectors(normal, swipeWorldDir);

    let rotAxis = 'y';
    let rotDir = 1;
    if (Math.abs(rotVec.x) > 0.5) {
      rotAxis = 'x';
      rotDir = Math.sign(rotVec.x);
    } else if (Math.abs(rotVec.y) > 0.5) {
      rotAxis = 'y';
      rotDir = Math.sign(rotVec.y);
    } else if (Math.abs(rotVec.z) > 0.5) {
      rotAxis = 'z';
      rotDir = Math.sign(rotVec.z);
    }

    // A manual drag is a real solve turn: the timer starts here.
    if (!state.timerRunning && !isCubeSolved()) {
      startTimer();
      playStart();
    }

    const profile = SPEED_PROFILES[state.speedMode];
    enqueueMove(
      {
        axis: rotAxis,
        layer: grid[rotAxis],
        dir: rotDir,
        duration: profile.manualTurnMs,
        pauseAfter: 0,
        source: 'solve'
      },
      true
    );
  }
}

function onPointerUp(e) {
  if (dragState && (e.pointerId === undefined || dragState.pointerId === e.pointerId)) {
    dragState = null;
  }
  controls.enabled = true;
}

export function initPointerControls() {
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerUp);
}
