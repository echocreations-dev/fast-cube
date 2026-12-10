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
const coreMat = new THREE.MeshStandardMaterial({ color: 0x0e1520, roughness: 0.5, metalness: 0.1 });
const stickerGeo = createRoundedStickerGeometry(CUBIE_SIZE * 0.83, 0.11);

// Vivid sticker colors: a small emissive term keeps each face readable
// in shadow, so the cube never looks grey.
const stickerMaterial = (color, emissive) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: 0.28,
    roughness: 0.38,
    metalness: 0
  });

const stickerMaterials = {
  F: stickerMaterial(0x00c853, 0x006b2c),
  B: stickerMaterial(0x1a5cf0, 0x0a2f8a),
  U: stickerMaterial(0xffd400, 0x8a6d00),
  D: stickerMaterial(0xffffff, 0x5c6672),
  R: stickerMaterial(0xe8242a, 0x7a0b10),
  L: stickerMaterial(0xff7a00, 0x8a3d00)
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
