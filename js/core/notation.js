/**
 * Notation helpers: move descriptions, algorithm parsing and notation compression.
 */
import { FACES } from '../config/faces.js';

const SLICES = [
  { id: 'M', name: 'Middle Slice', axis: 'x', plainDir: 1 },
  { id: 'E', name: 'Equator Slice', axis: 'y', plainDir: 1 },
  { id: 'S', name: 'Standing Slice', axis: 'z', plainDir: -1 }
];

export function describeMove(move) {
  const isDouble = Math.abs(move.quarters || 1) === 2;
  const face = FACES.find((f) => f.axis === move.axis && f.layer === move.layer);
  if (!face) {
    // Slices: M turns like L, E like D and S like F.
    const slice = SLICES.find((s) => s.axis === move.axis);
    const id = slice ? slice.id : move.axis.toUpperCase();
    const isPlain = slice ? move.dir === slice.plainDir : move.dir > 0;
    const base = isPlain ? id : `${id}'`;
    return {
      notation: isDouble ? `${id}2` : base,
      faceName: slice ? slice.name : 'Slice',
      colorName: 'Core',
      hex: '#2f7cf6',
      threeColor: 0x2f7cf6,
      dirLabel: isDouble ? '180° ↻' : isPlain ? 'CW ↻' : 'CCW ↺'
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

// A wide turn is the face plus the slice next to it: r = R + M'.
const WIDE_MAP = {
  r: { face: 'R', slice: { axis: 'x', layer: 0, dir: -1 } },
  l: { face: 'L', slice: { axis: 'x', layer: 0, dir: 1 } },
  u: { face: 'U', slice: { axis: 'y', layer: 0, dir: -1 } },
  d: { face: 'D', slice: { axis: 'y', layer: 0, dir: 1 } },
  f: { face: 'F', slice: { axis: 'z', layer: 0, dir: -1 } },
  b: { face: 'B', slice: { axis: 'z', layer: 0, dir: 1 } }
};

export function parseAlgorithmString(algStr) {
  const tokens = algStr.trim().split(/\s+/);
  const moves = [];

  const pushFace = (spec, sign, isDouble) => {
    moves.push({
      axis: spec.axis,
      layer: spec.layer,
      dir: isDouble ? 1 : sign * spec.cwDir,
      quarters: isDouble ? 2 : 1
    });
  };

  tokens.forEach((tok) => {
    if (!tok) return;
    const isPrime = tok.includes("'") || tok.includes('′');
    const isDouble = tok.includes('2');
    const sign = isPrime ? -1 : 1;
    const first = tok[0];
    const upper = first.toUpperCase();

    // Wide turn (lowercase face letter): face turn + the slice behind it.
    if (first !== upper && WIDE_MAP[first]) {
      const wide = WIDE_MAP[first];
      pushFace(MOVE_MAP[wide.face], sign, isDouble);
      moves.push({
        axis: wide.slice.axis,
        layer: wide.slice.layer,
        dir: isDouble ? 1 : sign * wide.slice.dir,
        quarters: isDouble ? 2 : 1
      });
      return;
    }

    const spec = MOVE_MAP[upper];
    if (!spec) return;
    pushFace(spec, sign, isDouble);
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
