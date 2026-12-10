/**
 * Notation helpers: move descriptions, algorithm parsing and notation compression.
 */
import { FACES } from '../config/faces.js';

const SLICES = [
  { id: 'M', name: 'Middle Slice', axis: 'x', plainDir: 1 },
  { id: 'E', name: 'Equator Slice', axis: 'y', plainDir: 1 },
  { id: 'S', name: 'Standing Slice', axis: 'z', plainDir: -1 }
];

const ROTATIONS = [
  { id: 'x', name: 'X Rotation', axis: 'x', plainDir: -1 },
  { id: 'y', name: 'Y Rotation', axis: 'y', plainDir: -1 },
  { id: 'z', name: 'Z Rotation', axis: 'z', plainDir: -1 }
];

const WIDE_MAP = {
  r: { face: 'R', slice: { axis: 'x', layer: 0, dir: -1 } },
  l: { face: 'L', slice: { axis: 'x', layer: 0, dir: 1 } },
  u: { face: 'U', slice: { axis: 'y', layer: 0, dir: -1 } },
  d: { face: 'D', slice: { axis: 'y', layer: 0, dir: 1 } },
  f: { face: 'F', slice: { axis: 'z', layer: 0, dir: -1 } },
  b: { face: 'B', slice: { axis: 'z', layer: 0, dir: 1 } }
};

const MOVE_MAP = {
  U: { axis: 'y', layer: 1, cwDir: -1 },
  D: { axis: 'y', layer: -1, cwDir: 1 },
  R: { axis: 'x', layer: 1, cwDir: -1 },
  L: { axis: 'x', layer: -1, cwDir: 1 },
  F: { axis: 'z', layer: 1, cwDir: -1 },
  B: { axis: 'z', layer: -1, cwDir: 1 },
  M: { axis: 'x', layer: 0, cwDir: 1 },
  E: { axis: 'y', layer: 0, cwDir: 1 },
  S: { axis: 'z', layer: 0, cwDir: -1 }
};

// Whole-cube rotations follow the corresponding face direction.
const ROTATION_MAP = {
  x: { axis: 'x', cwDir: -1, whole: true },
  y: { axis: 'y', cwDir: -1, whole: true },
  z: { axis: 'z', cwDir: -1, whole: true }
};

export function describeMove(move) {
  // Whole-cube rotation
  if (move && move.whole) {
    const rot = ROTATIONS.find((r) => r.axis === move.axis);
    const isDouble = Math.abs(move.quarters || 1) === 2;
    const isCW = move.dir === (rot ? rot.plainDir : -1) * 1; // plain dir
    // Determine notation letter
    const id = move.axis; // x/y/z
    const upper = id.toUpperCase();
    // rotations are lowercase in notation
    let notation;
    if (isDouble) notation = `${id}2`;
    else if (move.dir === (rot ? rot.plainDir : -1)) notation = id;
    else notation = `${id}'`;
    return {
      notation,
      faceName: rot ? rot.name : 'Rotation',
      colorName: 'Core',
      hex: '#64748b',
      threeColor: 0x64748b,
      dirLabel: isDouble ? '180° ↻' : (move.dir === (rot ? rot.plainDir : -1) ? 'CW ↻' : 'CCW ↺')
    };
  }

  const isDouble = Math.abs(move.quarters || 1) === 2;
  const face = FACES.find((f) => f.axis === move.axis && f.layer === move.layer);
  if (!face) {
    // Slices
    const slice = SLICES.find((s) => s.axis === move.axis && s.id && move.layer === 0 && (s.id === 'M' || s.id === 'E' || s.id === 'S'));
    // Better: identify slice by axis+layer 0
    const sliceById = SLICES.find((s) => s.axis === move.axis);
    if (sliceById && move.layer === 0) {
      const isPlain = move.dir === sliceById.plainDir;
      const base = isPlain ? sliceById.id : `${sliceById.id}'`;
      return {
        notation: isDouble ? `${sliceById.id}2` : base,
        faceName: sliceById.name,
        colorName: 'Core',
        hex: '#2f7cf6',
        threeColor: 0x2f7cf6,
        dirLabel: isDouble ? '180° ↻' : isPlain ? 'CW ↻' : 'CCW ↺'
      };
    }
    const id = move.axis.toUpperCase();
    const isCW = move.dir > 0;
    return {
      notation: isDouble ? `${id}2` : (isCW ? id : `${id}'`),
      faceName: 'Slice',
      colorName: 'Core',
      hex: '#2f7cf6',
      threeColor: 0x2f7cf6,
      dirLabel: isDouble ? '180° ↻' : isCW ? 'CW ↻' : 'CCW ↺'
    };
  }

  const isCW = move.dir === face.cwDir;
  const notation = isDouble ? `${face.id}2` : isCW ? face.id : `${face.id}'`;
  return {
    notation,
    faceName: face.name,
    colorName: face.colorName,
    hex: face.hex,
    threeColor: face.threeColor,
    dirLabel: isDouble ? '180° ↻' : isCW ? 'CW ↻' : 'CCW ↺'
  };
}

export function parseAlgorithmString(algStr) {
  const tokens = algStr.trim().split(/\s+/);
  const moves = [];

  const pushFace = (spec, sign, isDouble) => {
    moves.push({
      axis: spec.axis,
      layer: spec.layer,
      dir: isDouble ? (spec.cwDir > 0 ? 1 : -1) * 0 + (isDouble ? (spec.cwDir > 0 ? 1 : -1) : 0) : 0,
      quarters: isDouble ? 2 : 1
    });
    // fix dir properly below by recompute
  };

  // We'll build moves manually instead of pushFace misuse.
  tokens.forEach((tok) => {
    if (!tok) return;
    const isPrime = tok.includes("'") || tok.includes('′');
    const isDouble = tok.includes('2');
    const sign = isPrime ? -1 : 1;

    // strip modifiers
    let base = tok.replace(/['′2]/g, '');
    // w-notation
    let wide = false;
    if (/w$/i.test(base)) {
      wide = true;
      base = base.slice(0, -1);
    }
    const first = base[0];
    const upper = first.toUpperCase();
    const lower = first.toLowerCase();

    // Whole-cube rotation (lowercase x/y/z, not wide)
    if (!wide && (lower === 'x' || lower === 'y' || lower === 'z') && first === lower) {
      const rot = ROTATION_MAP[lower];
      moves.push({
        axis: rot.axis,
        layer: null,
        dir: isDouble ? rot.cwDir : sign * rot.cwDir,
        quarters: isDouble ? 2 : 1,
        whole: true
      });
      return;
    }

    // Wide move via lowercase first letter or w-notation
    const wideKey = lower;
    if (wide || (first !== upper && WIDE_MAP[first])) {
      const key = wide ? lower : first;
      const wideDef = WIDE_MAP[key];
      if (wideDef) {
        const faceSpec = MOVE_MAP[wideDef.face];
        // outer face
        moves.push({
          axis: faceSpec.axis,
          layer: faceSpec.layer,
          dir: isDouble ? faceSpec.cwDir : sign * faceSpec.cwDir,
          quarters: isDouble ? 2 : 1
        });
        // adjacent slice
        moves.push({
          axis: wideDef.slice.axis,
          layer: wideDef.slice.layer,
          dir: isDouble ? wideDef.slice.dir : sign * wideDef.slice.dir,
          quarters: isDouble ? 2 : 1
        });
        return;
      }
    }

    // Slice or face
    const spec = MOVE_MAP[upper];
    if (!spec) return;
    moves.push({
      axis: spec.axis,
      layer: spec.layer,
      dir: isDouble ? (spec.cwDir > 0 ? 1 : -1) : sign * spec.cwDir,
      quarters: isDouble ? 2 : 1
    });
    // For double moves, dir should be cwDir direction (180). Ensure: if isDouble, dir = spec.cwDir (which is ±1). Already set above as spec.cwDir>0?1:-1 = spec.cwDir. Good.
  });
  return moves;
}

export function compressNotations(list) {
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const curr = list[i];
    if (out.length === 0) {
      out.push(curr);
      continue;
    }
    const prev = out[out.length - 1];
    const prevFace = prev.replace(/['2]/g, '');
    const currFace = curr.replace(/['2]/g, '');

    if (prevFace === currFace) {
      const getQ = (t) => (t.includes('2') ? 2 : t.includes("'") ? -1 : 1);
      let sum = (getQ(prev) + getQ(curr)) % 4;
      if (sum < 0) sum += 4;
      out.pop();
      if (sum === 1) out.push(currFace);
      else if (sum === 2) out.push(`${currFace}2`);
      else if (sum === 3) out.push(`${currFace}'`);
    } else {
      out.push(curr);
    }
  }
  return out;
}
