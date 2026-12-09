/**
 * Procedural 27-cubie Rubik's Cube.
 */
import { scene } from './stage.js';

export const cubeRoot = new THREE.Group();
scene.add(cubeRoot);

export const pivotGroup = new THREE.Group();
cubeRoot.add(pivotGroup);

export const cubies = [];
export const CUBIE_SIZE = 0.94;
export const CUBIE_GAP = 0.05;
export const CUBIE_SPACING = CUBIE_SIZE + CUBIE_GAP;

function createRoundedStickerGeometry(size, radius) {
  const shape = new THREE.Shape();
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.012,
    bevelThickness: 0.012
  });
  geo.center();
  return geo;
}

const coreGeo = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE);
const coreMat = new THREE.MeshStandardMaterial({ color: 0x1a2230, roughness: 0.42, metalness: 0.15 });
const stickerGeo = createRoundedStickerGeometry(CUBIE_SIZE * 0.83, 0.11);

const stickerMaterials = {
  F: new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.22, metalness: 0.05 }),
  B: new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.22, metalness: 0.05 }),
  U: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.05 }),
  D: new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.03 }),
  R: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.22, metalness: 0.05 }),
  L: new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.22, metalness: 0.05 })
};

export function buildRubiksCube() {
  cubies.forEach((c) => {
    if (c.parent) c.parent.remove(c);
  });
  cubies.length = 0;
  pivotGroup.rotation.set(0, 0, 0);
  pivotGroup.position.set(0, 0, 0);

  const offset = CUBIE_SIZE / 2 + 0.008;

  for (let ix = -1; ix <= 1; ix++) {
    for (let iy = -1; iy <= 1; iy++) {
      for (let iz = -1; iz <= 1; iz++) {
        const cubie = new THREE.Group();
        cubie.add(new THREE.Mesh(coreGeo, coreMat));

        if (iz === 1) {
          const s = new THREE.Mesh(stickerGeo, stickerMaterials.F);
          s.position.z = offset;
          cubie.add(s);
        }
        if (iz === -1) {
          const s = new THREE.Mesh(stickerGeo, stickerMaterials.B);
          s.position.z = -offset;
          s.rotation.y = Math.PI;
          cubie.add(s);
        }
        if (iy === 1) {
          const s = new THREE.Mesh(stickerGeo, stickerMaterials.U);
          s.position.y = offset;
          s.rotation.x = -Math.PI / 2;
          cubie.add(s);
        }
        if (iy === -1) {
          const s = new THREE.Mesh(stickerGeo, stickerMaterials.D);
          s.position.y = -offset;
          s.rotation.x = Math.PI / 2;
          cubie.add(s);
        }
        if (ix === 1) {
          const s = new THREE.Mesh(stickerGeo, stickerMaterials.R);
          s.position.x = offset;
          s.rotation.y = Math.PI / 2;
          cubie.add(s);
        }
        if (ix === -1) {
          const s = new THREE.Mesh(stickerGeo, stickerMaterials.L);
          s.position.x = -offset;
          s.rotation.y = -Math.PI / 2;
          cubie.add(s);
        }

        cubie.userData.grid = { x: ix, y: iy, z: iz };
        cubie.userData.initialGrid = { x: ix, y: iy, z: iz };
        cubie.position.set(ix * CUBIE_SPACING, iy * CUBIE_SPACING, iz * CUBIE_SPACING);

        cubeRoot.add(cubie);
        cubies.push(cubie);
      }
    }
  }
}

buildRubiksCube();
