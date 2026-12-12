/**
 * Audit tests for the random-state scramble generator.
 *
 * Independence:
 *  - The generator returns only notation (verified below), so scrambles are
 *    validated by applying the notation to a standard cubie model written here
 *    from the standard Singmaster move tables, not from the vendored bundle.
 *  - The app's own parser output is checked against geometrically derived
 *    standard moves and against its own round trip.
 *
 * Run: node test_random_state_validation.mjs
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

const base = process.cwd();
const SCRAMBLE_COUNT = 150;

// ---------------------------------------------------------------------------
// 1. Standard cubie model (independent of the vendored generator).
//    Corner order: URF UFL ULB UBR DFR DLF DBL DRB
//    Edge order:   UR UF UL UB DR DF DL DB FR FL BL BR
// ---------------------------------------------------------------------------
const CORNER_NAMES = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const EDGE_NAMES = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

const CORNER_POS = [
  [1, 1, 1], [-1, 1, 1], [-1, 1, -1], [1, 1, -1],
  [1, -1, 1], [-1, -1, 1], [-1, -1, -1], [1, -1, -1]
];
const EDGE_POS = [
  [1, 1, 0], [0, 1, 1], [-1, 1, 0], [0, 1, -1],
  [1, -1, 0], [0, -1, 1], [-1, -1, 0], [0, -1, -1],
  [1, 0, 1], [-1, 0, 1], [-1, 0, -1], [1, 0, -1]
];

// cp[i] = source position of the cubie that ends at position i.
const MOVES = {
  U: { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
       ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  R: { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
       ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  F: { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
       ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] },
  D: { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
       ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  L: { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
       ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  B: { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
       ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] }
};

// Standard application: clockwise quarter turn per face.
const APP_EXPECTED = {
  U: { axis: 'y', layer: 1, dir: -1 },
  D: { axis: 'y', layer: -1, dir: 1 },
  R: { axis: 'x', layer: 1, dir: -1 },
  L: { axis: 'x', layer: -1, dir: 1 },
  F: { axis: 'z', layer: 1, dir: -1 },
  B: { axis: 'z', layer: -1, dir: 1 }
};

function rotateVec(v, axis, dir) {
  const [x, y, z] = v;
  const norm = (n) => (n === 0 ? 0 : n); // avoid -0 in comparisons
  if (axis === 'x') return dir > 0 ? [x, norm(-z), y] : [x, z, norm(-y)];
  if (axis === 'y') return dir > 0 ? [z, y, norm(-x)] : [norm(-z), y, x];
  return dir > 0 ? [norm(-y), x, z] : [y, norm(-x), z];
}

// Cross-check the standard tables against geometric rotation of the slots.
// The cubie at source slot j (MOVES[f].cp[i]) must land on slot i.
const AXIS_INDEX = { x: 0, y: 1, z: 2 };
for (const face of Object.keys(MOVES)) {
  const { axis, layer, dir } = APP_EXPECTED[face];
  const axisIndex = AXIS_INDEX[axis];
  const t = MOVES[face];
  const checkSlots = (positions, movePerm, label) => {
    for (let i = 0; i < positions.length; i++) {
      const inLayer = positions[i][axisIndex] === layer;
      if (!inLayer) {
        assert.equal(movePerm[i], i, face + ' ' + label + ' slot ' + i + ' is outside the turned layer');
      } else {
        assert.deepEqual(rotateVec(positions[movePerm[i]], axis, dir), positions[i],
          face + ' ' + label + ' table matches geometry at slot ' + i);
      }
    }
  };
  checkSlots(CORNER_POS, t.cp, 'corner');
  checkSlots(EDGE_POS, t.ep, 'edge');
}

function solvedState() {
  return {
    cp: [...Array(8).keys()], co: new Array(8).fill(0),
    ep: [...Array(12).keys()], eo: new Array(12).fill(0)
  };
}

function applyFace(s, face, times) {
  const t = MOVES[face];
  for (let k = 0; k < times; k++) {
    const cp = s.cp.slice(), co = s.co.slice();
    const ep = s.ep.slice(), eo = s.eo.slice();
    for (let i = 0; i < 8; i++) {
      cp[i] = s.cp[t.cp[i]];
      co[i] = (s.co[t.cp[i]] + t.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      ep[i] = s.ep[t.ep[i]];
      eo[i] = (s.eo[t.ep[i]] + t.eo[i]) % 2;
    }
    s.cp = cp; s.co = co; s.ep = ep; s.eo = eo;
  }
}

function applyTokens(state, tokens) {
  for (const token of tokens) {
    const m = /^([UDRLFB])(['2]?)$/.exec(token);
    assert.ok(m, 'token is standard face-turn notation: ' + token);
    const times = m[2] === '2' ? 2 : m[2] === "'" ? 3 : 1;
    applyFace(state, m[1], times);
  }
}

function isPermutation(arr, size) {
  return arr.length === size && [...arr].sort((a, b) => a - b).every((v, i) => v === i);
}

function inversionParity(perm) {
  let inversions = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) inversions++;
    }
  }
  return inversions % 2;
}

function checkCubeConstraints(state) {
  assert.equal(isPermutation(state.cp, 8), true, 'every corner appears exactly once');
  assert.equal(isPermutation(state.ep, 12), true, 'every edge appears exactly once');
  const coSum = state.co.reduce((a, b) => a + b, 0) % 3;
  assert.equal(coSum, 0, 'corner orientation sum is 0 mod 3');
  const eoSum = state.eo.reduce((a, b) => a + b, 0) % 2;
  assert.equal(eoSum, 0, 'edge orientation sum is 0 mod 2');
  assert.equal(inversionParity(state.cp), inversionParity(state.ep),
    'corner and edge permutation parity match');
}

// ---------------------------------------------------------------------------
// 2. Geometric cubie model, driven by the app's parsed moves.
// ---------------------------------------------------------------------------
function solvedGeometry() {
  const cubies = [];
  for (const x of [-1, 0, 1]) {
    for (const y of [-1, 0, 1]) {
      for (const z of [-1, 0, 1]) {
        if (!x && !y && !z) continue;
        const stickers = [];
        for (const [axis, value] of [['x', x], ['y', y], ['z', z]]) {
          if (!value) continue;
          const normal = { x: [value, 0, 0], y: [0, value, 0], z: [0, 0, value] }[axis];
          stickers.push({ n: normal.join(','), c: axis + value });
        }
        cubies.push({ pos: [x, y, z], stickers });
      }
    }
  }
  return cubies;
}

function serializeGeometry(cubies) {
  return cubies
    .map((c) => c.pos.join(',') + '|' + c.stickers.map((s) => s.n + '=' + s.c).sort().join(';'))
    .sort().join('#');
}

function applyAppMoves(cubies, moves) {
  for (const move of moves) {
    const axisIndex = move.axis === 'x' ? 0 : move.axis === 'y' ? 1 : 2;
    for (const cubie of cubies) {
      if (cubie.pos[axisIndex] !== move.layer) continue;
      for (let q = 0; q < move.quarters; q++) {
        cubie.pos = rotateVec(cubie.pos, move.axis, move.dir);
      }
      for (const sticker of cubie.stickers) {
        let n = sticker.n.split(',').map(Number);
        for (let q = 0; q < move.quarters; q++) n = rotateVec(n, move.axis, move.dir);
        sticker.n = n.join(',');
      }
    }
  }
}

function invertToken(token) {
  if (token.endsWith('2')) return token;
  if (token.endsWith("'")) return token.slice(0, -1);
  return token + "'";
}

// ---------------------------------------------------------------------------
// 3. Generator API surface: notation only?
// ---------------------------------------------------------------------------
const bundleSrc = fs.readFileSync(base + '/js/vendor/cube-solver/cube-solver.js', 'utf8');
const ctx = { console, Math, setTimeout, clearTimeout, Date };
vm.createContext(ctx);
vm.runInContext(bundleSrc, ctx);
const generator = ctx.cubeSolver;
assert.equal(typeof generator, 'object', 'UMD global cubeSolver present');
assert.deepEqual(Object.keys(generator).sort(), ['initialize', 'scramble', 'solve'],
  'generator exposes only initialize/scramble/solve');
generator.initialize('kociemba');

const probe = generator.scramble();
assert.equal(typeof probe, 'string', 'scramble() returns a string');
assert.equal(Array.isArray(probe), false);
console.log('GENERATOR API: scramble() returns only notation:', JSON.stringify(probe));

// ---------------------------------------------------------------------------
// 4. App parser: exact face params for all 18 tokens, no token dropping.
// ---------------------------------------------------------------------------
// Minimal THREE stub: config/faces.js builds Vector3 values at import time.
globalThis.THREE = {
  Vector3: class Vector3 {
    constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; }
  }
};

const notationMod = await import(pathToFileURL(base + '/js/core/notation.js').href);
const randomMod = await import(pathToFileURL(base + '/js/core/wcaRandomState.js').href);
const { parseAlgorithmString } = notationMod;
const { validateScrambleNotation } = randomMod;

for (const face of Object.keys(APP_EXPECTED)) {
  const expected = APP_EXPECTED[face];
  for (const suffix of ['', "'", '2']) {
    const token = face + suffix;
    const parsed = parseAlgorithmString(token);
    assert.equal(parsed.length, 1, 'parser reads exactly one move from ' + token);
    const move = parsed[0];
    assert.equal(move.axis, expected.axis, token + ' axis');
    assert.equal(move.layer, expected.layer, token + ' layer');
    assert.equal(move.quarters, suffix === '2' ? 2 : 1, token + ' quarters');
    assert.equal(move.dir, suffix === "'" ? -expected.dir : expected.dir, token + ' direction');
    assert.equal(!!move.whole, false, token + ' is a face turn, not a rotation');
  }
}

// Malformed input must never produce partially applied moves.
for (const bad of ['', '   ', 'U X', 'U2\'', 'r', 'M', 'x', 'U R F2 X', null, 'R2 L3']) {
  const result = validateScrambleNotation(bad);
  assert.equal(result.valid, false, 'invalid notation rejected: ' + JSON.stringify(bad));
  assert.deepEqual(result.moves, [], 'no moves returned for invalid notation: ' + JSON.stringify(bad));
}
const good = validateScrambleNotation('U R2 F');
assert.equal(good.valid, true);
assert.equal(good.tokens.length, 3);
assert.equal(good.moves.length, good.tokens.length, 'token count equals parsed move count');

// Full-string parser must not drop a valid token.
const fullParse = parseAlgorithmString('U R2 F');
assert.equal(fullParse.length, 3, 'parser reads all valid tokens');

// ---------------------------------------------------------------------------
// 5. Validate many real scrambles: notation, cubie constraints, inverse.
// ---------------------------------------------------------------------------
let tokenTotal = 0;
let maxTokens = 0;
const tokenLengths = new Set();
const seenFaces = new Set();

for (let n = 0; n < SCRAMBLE_COUNT; n++) {
  const notation = generator.scramble();
  assert.equal(typeof notation, 'string');
  assert.ok(notation.trim().length > 0, 'scramble is not empty');

  const tokens = notation.trim().split(/\s+/).filter(Boolean);
  // Independent strict notation check.
  for (const token of tokens) {
    assert.match(token, /^[UDRLFB](?:'|2)?$/, 'generated token is a valid face turn: ' + token);
    seenFaces.add(token[0]);
  }
  assert.equal(tokens.length, notation.trim().split(/\s+/).filter(Boolean).length);

  // App validation must agree and must parse every token exactly once.
  const appValid = validateScrambleNotation(notation);
  assert.equal(appValid.valid, true, 'app validation accepts generated notation');
  assert.equal(appValid.tokens.length, tokens.length, 'app token count matches');
  assert.equal(appValid.moves.length, tokens.length, 'token count equals parsed move count');
  for (const token of tokens) {
    assert.equal(parseAlgorithmString(token).length, 1, 'no token dropped: ' + token);
  }

  // Independent cubie state checks.
  const state = solvedState();
  applyTokens(state, tokens);
  checkCubeConstraints(state);

  // Inverse sequence returns the solved state.
  const inverse = tokens.slice().reverse().map(invertToken);
  applyTokens(state, inverse);
  assert.deepEqual(state.cp, [...Array(8).keys()], 'inverse restores corner permutation');
  assert.deepEqual(state.ep, [...Array(12).keys()], 'inverse restores edge permutation');
  assert.deepEqual(state.co, new Array(8).fill(0), 'inverse restores corner orientation');
  assert.deepEqual(state.eo, new Array(12).fill(0), 'inverse restores edge orientation');

  // App semantics: scramble + inverse through app-parsed moves restores the
  // geometric cube exactly (position and sticker orientation).
  const cubies = solvedGeometry();
  const start = serializeGeometry(cubies);
  applyAppMoves(cubies, appValid.moves);
  assert.notEqual(serializeGeometry(cubies), start, 'scramble changes the cube');
  const inverseMoves = [];
  for (const token of inverse) {
    const parsed = parseAlgorithmString(token);
    assert.equal(parsed.length, 1);
    inverseMoves.push(parsed[0]);
  }
  applyAppMoves(cubies, inverseMoves);
  assert.equal(serializeGeometry(cubies), start, 'app scramble + inverse restores solved state');

  tokenTotal += tokens.length;
  maxTokens = Math.max(maxTokens, tokens.length);
  tokenLengths.add(tokens.length);
}

// Distribution is informational only; correctness was checked above.
console.log('SCRAMBLES CHECKED:', SCRAMBLE_COUNT);
console.log('TOKENS: total=' + tokenTotal + ' max=' + maxTokens + ' lengths=' + [...tokenLengths].sort((a, b) => a - b).join(','));
console.log('FACES SEEN:', [...seenFaces].sort().join(' '));
console.log('PASS: random-state validation audit (all checks)');
