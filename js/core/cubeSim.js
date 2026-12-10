/**
 * Lightweight 3x3x3 cube sticker simulator.
 *
 * Used to compute the top-layer pattern of an OLL/PLL case (so we can draw
 * an illustrative thumbnail) and to derive setup moves. It mirrors the move
 * semantics of the app (axis/layer/dir/quarters).
 */

const COLOR = {
  U: '#facc15', // yellow
  D: '#f8fafc', // white
  F: '#10b981', // green
  B: '#2563eb', // blue
  R: '#ef4444', // red
  L: '#f97316'  // orange
};

const DIRS = {
  'x+': [1, 0, 0],
  'x-': [-1, 0, 0],
  'y+': [0, 1, 0],
  'y-': [0, -1, 0],
  'z+': [0, 0, 1],
  'z-': [0, 0, -1]
};

const DIR_NAMES = {
  '1,0,0': 'x+',
  '-1,0,0': 'x-',
  '0,1,0': 'y+',
  '0,-1,0': 'y-',
  '0,0,1': 'z+',
  '0,0,-1': 'z-'
};

function rotateVec(vec, axisIdx, sign) {
  const [x, y, z] = vec;
  if (axisIdx === 0) { // x
    if (sign > 0) return [x, -z, y];
    return [x, z, -y];
  }
  if (axisIdx === 1) { // y
    if (sign > 0) return [z, y, -x];
    return [-z, y, x];
  }
  // z
  if (sign > 0) return [-y, x, z];
  return [y, -x, z];
}

export function createSolvedCube() {
  const cubies = [];
  for (let x = -1; x <= 1; x++) {
    for (let y = -1; y <= 1; y++) {
      for (let z = -1; z <= 1; z++) {
        const stickers = { 'x+': null, 'x-': null, 'y+': null, 'y-': null, 'z+': null, 'z-': null };
        if (x === 1) stickers['x+'] = COLOR.R;
        if (x === -1) stickers['x-'] = COLOR.L;
        if (y === 1) stickers['y+'] = COLOR.U;
        if (y === -1) stickers['y-'] = COLOR.D;
        if (z === 1) stickers['z+'] = COLOR.F;
        if (z === -1) stickers['z-'] = COLOR.B;
        cubies.push({ pos: [x, y, z], stickers });
      }
    }
  }
  return cubies;
}

function quarter(cubies, axisIdx, layer, sign) {
  cubies.forEach((c) => {
    if (layer !== null && c.pos[axisIdx] !== layer) return;
    // rotate position
    const v = c.pos;
    let newPos;
    if (axisIdx === 0) {
      newPos = sign > 0 ? [v[0], -v[2], v[1]] : [v[0], v[2], -v[1]];
    } else if (axisIdx === 1) {
      newPos = sign > 0 ? [v[2], v[1], -v[0]] : [-v[2], v[1], v[0]];
    } else {
      newPos = sign > 0 ? [-v[1], v[0], v[2]] : [v[1], -v[0], v[2]];
    }
    // rotate stickers
    const newStickers = { 'x+': null, 'x-': null, 'y+': null, 'y-': null, 'z+': null, 'z-': null };
    Object.keys(c.stickers).forEach((d) => {
      const col = c.stickers[d];
      if (col === null) return;
      const vec = DIRS[d];
      const rvec = rotateVec(vec, axisIdx, sign);
      const key = DIR_NAMES[rvec.join(',')];
      if (key) newStickers[key] = col;
    });
    c.pos = newPos;
    c.stickers = newStickers;
  });
}

export function applyMove(cubies, move) {
  const axisIdx = 'xyz'.indexOf(move.axis);
  if (axisIdx < 0) return;
  const layer = (move && move.whole) ? null : move.layer;
  const sign = move.dir > 0 ? 1 : -1;
  const q = Math.abs(move.quarters || 1);
  for (let i = 0; i < q; i++) {
    quarter(cubies, axisIdx, layer, sign);
  }
}

export function applyAlgorithm(cubies, moves) {
  moves.forEach((m) => applyMove(cubies, m));
}

export function inverseMoves(moves) {
  return moves
    .slice()
    .reverse()
    .map((m) => ({
      axis: m.axis,
      layer: m.layer,
      dir: (Math.abs(m.quarters || 1) === 2) ? m.dir : -m.dir,
      quarters: m.quarters || 1,
      whole: !!m.whole
    }));
}

/**
 * Top-layer pattern for a case: returns an array of 9 colors for the U face
 * (row-major, top view) plus side colors for each cell.
 *
 * cell: { top: color, sides: [color,...] (outward horizontal stickers) }
 */
export function topPattern(cubies) {
  const cells = new Array(9).fill(null);
  cubies.forEach((c) => {
    if (c.pos[1] !== 1) return;
    const x = c.pos[0]; // -1,0,1
    const z = c.pos[2];
    const col = x + 1; // 0..2
    const row = z + 1; // z=+1 (front) -> row2 (bottom of image)
    const idx = row * 3 + col;
    const sides = [];
    // outward horizontal stickers: those whose direction points away from center
    ['x+', 'x-', 'z+', 'z-'].forEach((d) => {
      const colr = c.stickers[d];
      if (!colr) return;
      const vec = DIRS[d];
      // outward if cubie is on that side
      if (d === 'x+' && x === 1) sides.push({ dir: d, color: colr });
      if (d === 'x-' && x === -1) sides.push({ dir: d, color: colr });
      if (d === 'z+' && z === 1) sides.push({ dir: d, color: colr });
      if (d === 'z-' && z === -1) sides.push({ dir: d, color: colr });
    });
    cells[idx] = { top: c.stickers['y+'], sides };
  });
  return cells;
}

function isYellow(color) {
  if (!color) return false;
  return String(color).toLowerCase() === '#facc15' || String(color).toLowerCase() === 'yellow' || color === COLOR.U;
}

function layoutFor(size) {
  const cell = Math.floor((size - 4) / 3);
  const gap = 2;
  const origin = 2;
  return { cell, gap, origin };
}

function cellCenter(r, c, size, L) {
  return {
    x: L.origin + c * (L.cell + L.gap) + L.cell / 2,
    y: L.origin + r * (L.cell + L.gap) + L.cell / 2
  };
}

function ollThumbnailSvg(cells, size = 64) {
  const L = layoutFor(size);
  const cell = L.cell;
  const gap = L.gap;
  const origin = L.origin;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;
  svg += `<rect width="${size}" height="${size}" rx="6" fill="#eaf1f8"/>`;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const cellData = cells[idx];
      const x = origin + c * (cell + gap);
      const y = origin + r * (cell + gap);
      const topColor = (cellData && isYellow(cellData.top)) ? '#FACC15' : '#334155';
      svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${topColor}" stroke="rgba(15,23,42,0.18)" stroke-width="0.5"/>`;
      if (cellData && cellData.sides) {
        cellData.sides.forEach((s) => {
          if (!isYellow(s.color)) return;
          const bar = 4;
          if (s.dir === 'x+') {
            svg += `<rect x="${x + cell - bar}" y="${y + 2}" width="${bar}" height="${cell - 4}" rx="1.5" fill="#FACC15"/>`;
          } else if (s.dir === 'x-') {
            svg += `<rect x="${x}" y="${y + 2}" width="${bar}" height="${cell - 4}" rx="1.5" fill="#FACC15"/>`;
          } else if (s.dir === 'z+') {
            svg += `<rect x="${x + 2}" y="${y + cell - bar}" width="${cell - 4}" height="${bar}" rx="1.5" fill="#FACC15"/>`;
          } else if (s.dir === 'z-') {
            svg += `<rect x="${x + 2}" y="${y}" width="${cell - 4}" height="${bar}" rx="1.5" fill="#FACC15"/>`;
          }
        });
      }
    }
  }
  svg += `</svg>`;
  return svg;
}

export function thumbnailSvg(cells, size = 64) {
  return ollThumbnailSvg(cells, size);
}

function gridPos(x, z) {
  return [z + 1, x + 1]; // [row, col]
}

function pllArrows(cubies) {
  const solved = createSolvedCube();
  const homeBySig = new Map();
  solved.forEach((c) => {
    if (c.pos[1] !== 1) return;
    const sig = Object.values(c.stickers).filter(Boolean).sort().join('|');
    homeBySig.set(sig, c.pos.slice());
  });
  const arrows = [];
  cubies.forEach((c) => {
    if (c.pos[1] !== 1) return;
    const sig = Object.values(c.stickers).filter(Boolean).sort().join('|');
    const home = homeBySig.get(sig);
    if (!home) return;
    if (home[0] === c.pos[0] && home[2] === c.pos[2]) return;
    arrows.push({ from: gridPos(c.pos[0], c.pos[2]), to: gridPos(home[0], home[2]) });
  });
  return arrows;
}

function pllThumbnailSvg(cells, arrows, size = 64) {
  const L = layoutFor(size);
  const cell = L.cell;
  const gap = L.gap;
  const origin = L.origin;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">`;
  svg += `<defs><marker id="pll-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="#0f172a"/></marker></defs>`;
  svg += `<rect width="${size}" height="${size}" rx="6" fill="#eaf1f8"/>`;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const idx = r * 3 + c;
      const cellData = cells[idx];
      const x = origin + c * (cell + gap);
      const y = origin + r * (cell + gap);
      svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="#FACC15" stroke="rgba(15,23,42,0.18)" stroke-width="0.5"/>`;
      if (cellData && cellData.sides) {
        cellData.sides.forEach((s) => {
          const bar = 4;
          if (s.dir === 'x+') {
            svg += `<rect x="${x + cell - bar}" y="${y + 2}" width="${bar}" height="${cell - 4}" rx="1.5" fill="${s.color}"/>`;
          } else if (s.dir === 'x-') {
            svg += `<rect x="${x}" y="${y + 2}" width="${bar}" height="${cell - 4}" rx="1.5" fill="${s.color}"/>`;
          } else if (s.dir === 'z+') {
            svg += `<rect x="${x + 2}" y="${y + cell - bar}" width="${cell - 4}" height="${bar}" rx="1.5" fill="${s.color}"/>`;
          } else if (s.dir === 'z-') {
            svg += `<rect x="${x + 2}" y="${y}" width="${cell - 4}" height="${bar}" rx="1.5" fill="${s.color}"/>`;
          }
        });
      }
    }
  }
  // arrows
  arrows.forEach((a) => {
    const from = cellCenter(a.from[0], a.from[1], size, L);
    const to = cellCenter(a.to[0], a.to[1], size, L);
    svg += `<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="#0f172a" stroke-width="1.8" marker-end="url(#pll-arrow)"/>`;
  });
  svg += `</svg>`;
  return svg;
}

export function caseThumbnailSvg(item, parseFn, size = 64) {
  const moves = parseFn(item.alg);
  const inv = inverseMoves(moves);
  const cubies = createSolvedCube();
  applyAlgorithm(cubies, inv);
  const cells = topPattern(cubies);
  if (item.id && String(item.id).startsWith('PLL')) {
    let arrows = pllArrows(cubies);
    // Gb and Gd are the inverses of Ga and Gc: reverse arrowheads (cycle direction).
    if (item.id === 'PLL-Gb' || item.id === 'PLL-Gd') {
      arrows = arrows.map((a) => ({ from: a.to, to: a.from }));
    }
    return pllThumbnailSvg(cells, arrows, size);
  }
  return ollThumbnailSvg(cells, size);
}

// Rotation-invariant solved check: a cube is solved if it matches any of the
// 24 globally-rotated solved configurations.
let _solvedConfigs = null;
function solvedConfigs() {
  if (_solvedConfigs) return _solvedConfigs;
  const base = createSolvedCube();
  const seen = new Set();
  const configs = [];
  const queue = [cloneCubies(base)];
  // generate via rotations around x/y/z
  function key(cs) { return cs.map(c => c.pos.join(',') + '|' + Object.values(c.stickers).join(',')).join(';'); }
  function cloneCubies(cs) { return cs.map(c => ({ pos: c.pos.slice(), stickers: { ...c.stickers } })); }
  seen.add(key(base));
  configs.push(cloneCubies(base));
  // BFS
  const dirs = [[0,1],[1,1],[2,1]]; // axisIdx, sign
  let changed = true;
  while (changed) {
    changed = false;
    const current = configs.slice();
    for (const cfg of current) {
      for (let ax = 0; ax < 3; ax++) {
        for (const sgn of [1, -1]) {
          const nc = cloneCubies(cfg);
          quarter(nc, ax, null, sgn);
          const k = key(nc);
          if (!seen.has(k)) {
            seen.add(k);
            configs.push(nc);
            changed = true;
          }
        }
      }
    }
  }
  _solvedConfigs = configs;
  return configs;
}

export function isSolvedCubies(cubies) {
  const cfgs = solvedConfigs();
  const key = (cs) => cs.map(c => c.pos.join(',') + '|' + Object.values(c.stickers).join(',')).join(';');
  const target = key(cubies);
  return cfgs.some((c) => key(c) === target);
}
