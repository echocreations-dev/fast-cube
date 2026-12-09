/**
 * Holographic ring that shows the next layer turn in 3D.
 */
import { cubeRoot, CUBIE_SPACING } from './cube.js';
import { describeMove } from '../core/notation.js';

export const guideHaloGroup = new THREE.Group();
guideHaloGroup.visible = false;
cubeRoot.add(guideHaloGroup);

const haloRingMat = new THREE.MeshBasicMaterial({ color: 0x2f7cf6, transparent: true, opacity: 0.78 });
const haloRingMesh = new THREE.Mesh(new THREE.TorusGeometry(2.18, 0.036, 16, 72), haloRingMat);
guideHaloGroup.add(haloRingMesh);

const arrowConeGeo = new THREE.ConeGeometry(0.14, 0.32, 16);
const arrowConeMat = new THREE.MeshBasicMaterial({ color: 0x2f7cf6, transparent: true, opacity: 0.95 });
const arrowConeMesh1 = new THREE.Mesh(arrowConeGeo, arrowConeMat);
arrowConeMesh1.position.set(2.18, 0, 0);
guideHaloGroup.add(arrowConeMesh1);

const arrowConeMesh2 = new THREE.Mesh(arrowConeGeo, arrowConeMat);
arrowConeMesh2.position.set(-2.18, 0, 0);
guideHaloGroup.add(arrowConeMesh2);

export function update3DGuideHalo(targetMove) {
  if (!targetMove) {
    guideHaloGroup.visible = false;
    return;
  }
  const info = describeMove(targetMove);
  guideHaloGroup.visible = true;
  guideHaloGroup.position.set(0, 0, 0);
  guideHaloGroup.rotation.set(0, 0, 0);

  const layerOffset = targetMove.layer * CUBIE_SPACING;
  // In local Torus XY plane:
  // +Z rotation (dir > 0) moves (+R, 0, 0) toward +Y (cone default +Y points along tangent)
  // -Z rotation (dir < 0) moves (+R, 0, 0) toward -Y (cone rotated Math.PI around Z)
  const dirSign = targetMove.dir >= 0 ? 1 : -1;

  if (targetMove.axis === 'z') {
    guideHaloGroup.position.z = layerOffset;
    // Local +Z aligns with World +Z
    arrowConeMesh1.rotation.set(0, 0, dirSign > 0 ? 0 : Math.PI);
    arrowConeMesh2.rotation.set(0, 0, dirSign > 0 ? Math.PI : 0);
  } else if (targetMove.axis === 'y') {
    guideHaloGroup.position.y = layerOffset;
    // Rotating by -PI/2 around X maps local +Z directly onto World +Y!
    // That way local +Z rotation equals World +Y rotation (Right-Hand Rule).
    guideHaloGroup.rotation.x = -Math.PI / 2;
    arrowConeMesh1.rotation.set(0, 0, dirSign > 0 ? 0 : Math.PI);
    arrowConeMesh2.rotation.set(0, 0, dirSign > 0 ? Math.PI : 0);
  } else if (targetMove.axis === 'x') {
    guideHaloGroup.position.x = layerOffset;
    // Rotating by +PI/2 around Y maps local +Z directly onto World +X!
    // That way local +Z rotation equals World +X rotation (Right-Hand Rule).
    guideHaloGroup.rotation.y = Math.PI / 2;
    arrowConeMesh1.rotation.set(0, 0, dirSign > 0 ? 0 : Math.PI);
    arrowConeMesh2.rotation.set(0, 0, dirSign > 0 ? Math.PI : 0);
  }

  const displayColor = info.hex === '#ffffff' ? 0x38bdf8 : info.threeColor;
  haloRingMat.color.setHex(displayColor);
  arrowConeMat.color.setHex(displayColor);
}

export function updateGuidePulse(now) {
  if (!guideHaloGroup.visible) return;
  haloRingMat.opacity = 0.6 + Math.sin(now * 0.006) * 0.25;
  guideHaloGroup.scale.setScalar(1 + Math.sin(now * 0.006) * 0.018);
}
