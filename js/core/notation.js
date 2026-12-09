/**
 * Notation helpers: move descriptions, algorithm parsing and notation compression.
 */
import { FACES } from '../config/faces.js';

export function describeMove(move) {
  const isDouble = Math.abs(move.quarters || 1) === 2;
  const face = FACES.find((f) => f.axis === move.axis && f.layer === move.layer);
  if (!face) {
    const isMPrime = move.axis === 'x' && move.dir === -1;
    const base = move.axis === 'x' ? (isMPrime && !isDouble ? "M'" : 'M') : `${move.axis.toUpperCase()}`;
    return {
      notation: isDouble ? `${base.replace("'", '')}2` : base,
      faceName: 'Middle Slice',
      colorName: 'Core',
      hex: '#2f7cf6',
      threeColor: 0x2f7cf6,
      dirLabel: isDouble ? '180° ↻' : move.dir > 0 ? 'CCW ↺' : 'CW ↻'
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
  const map = {
    U: { axis: 'y', layer: 1, cwDir: -1 },
    D: { axis: 'y', layer: -1, cwDir: 1 },
    R: { axis: 'x', layer: 1, cwDir: -1 },
    L: { axis: 'x', layer: -1, cwDir: 1 },
    F: { axis: 'z', layer: 1, cwDir: -1 },
    B: { axis: 'z', layer: -1, cwDir: 1 },
    M: { axis: 'x', layer: 0, cwDir: 1 }
  };

  tokens.forEach((tok) => {
    if (!tok) return;
    const faceChar = tok[0].toUpperCase();
    const spec = map[faceChar];
    if (!spec) return;
    const isPrime = tok.includes("'");
    const isDouble = tok.includes('2');
    const dir = isPrime ? -spec.cwDir : spec.cwDir;
    moves.push({
      axis: spec.axis,
      layer: spec.layer,
      dir: isDouble ? 1 : dir,
      quarters: isDouble ? 2 : 1
    });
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
