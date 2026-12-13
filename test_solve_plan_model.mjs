/**
 * Regression test: the captured solve plan drives stage progress.
 *
 * Run: node test_solve_plan_model.mjs
 *
 * Uses the real CFOP solver and the pure snapshot helpers. It proves that the
 * displayed stage only moves forward, that stage boundaries do not have an
 * off-by-one error, and that a maxSteps prefix clips stages with the moves.
 * No browser and no Three.js are needed here.
 */
// faces.js reads THREE at import time; the plan model itself never touches it.
function makeNode() {
  const fn = function () { return makeNode(); };
  return new Proxy(fn, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return () => 0;
      if (p === 'then') return undefined;
      return makeNode();
    },
    apply() { return makeNode(); },
    construct() { return makeNode(); },
    has() { return true; }
  });
}
globalThis.THREE = new Proxy({}, { get() { return makeNode(); } });

import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const base = dirname(fileURLToPath(import.meta.url));
const load = (rel) => import(pathToFileURL(base + '/' + rel).href);

const { state } = await load('js/core/state.js');
const { parseAlgorithmString } = await load('js/core/notation.js');
const { getCfopSolution } = await load('js/core/cfopSolver.js');
const {
  createSolveSnapshot,
  getConsumedCount,
  getPlanStageIndex,
  getPlanStageStatuses,
  getPlanStageMoves
} = await load('js/core/solvePlan.js');

const SCRAMBLES = [
  ['R', 'L', 'U2', 'D', 'R', 'D', "F'", 'U2', 'B', 'L2'],
  ['F', 'R', 'U', "R'", 'U2', 'F2', 'L', "D'", 'B', 'U'],
  ['U', "R2", 'F', 'D', 'L', 'B2', 'U2', "F'", 'R', "D'"],
  ['D', 'L2', "U'", 'F2', 'R', 'B', "U'", 'L', "D2", 'F'],
  ['B', 'U', 'L2', "F'", 'D', 'R2', 'U', "B'", 'F2', 'L'],
  ['L', "F'", 'U2', 'R2', 'D', "B'", 'U', 'L2', 'F', 'R']
];

// The app stores one history entry per quarter turn.
function setScramble(tokens) {
  state.moveHistory = [];
  for (const token of tokens) {
    for (const move of parseAlgorithmString(token)) {
      const times = move.quarters === 2 ? 2 : 1;
      for (let i = 0; i < times; i++) {
        state.moveHistory.push({ axis: move.axis, layer: move.layer, dir: move.dir });
      }
    }
  }
}

const plans = [];
for (const scramble of SCRAMBLES) {
  setScramble(scramble);
  const solution = getCfopSolution();
  if (!solution) continue;
  const nonEmpty = solution.stages.filter((stage) => stage.moves.length > 0).length;
  if (nonEmpty >= 2) plans.push({ solution, nonEmpty });
}

assert.ok(plans.length >= 1, 'at least one scramble must produce a multi-stage plan');

let pass = 0;
function check(name) {
  pass++;
  console.log('PASS', name);
}

/* --------------------------------------------------------------------------
 * Snapshot shape
 * ------------------------------------------------------------------------ */
for (const { solution, nonEmpty } of plans) {
  const snapshot = createSolveSnapshot(solution.moves, solution.stages);
  const label = solution.moves.length + ' moves / ' + nonEmpty + ' stages';

  assert.equal(snapshot.total, solution.moves.length, label + ': total equals move count');
  assert.equal(snapshot.moves.length, snapshot.total, label + ': snapshot holds every move');
  assert.deepEqual(
    snapshot.moves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]),
    solution.moves.map((m) => [m.axis, m.layer, m.dir, m.quarters || 1]),
    label + ': move order is preserved'
  );
  assert.notEqual(snapshot.moves[0], solution.moves[0], label + ': moves are copied, not shared');

  // Mutating the snapshot must not touch the solver result.
  snapshot.moves[0].dir = 99;
  assert.notEqual(solution.moves[0].dir, 99, label + ': solver result is not mutated');
  snapshot.moves[0].dir = solution.moves[0].dir;

  let offset = 0;
  for (const stage of snapshot.stages) {
    assert.equal(stage.start, offset, label + ': stage ' + stage.key + ' starts at its offset');
    assert.equal(stage.count, stage.planned, label + ': uncut stage keeps its size');
    offset += stage.count;
  }
  assert.equal(offset, snapshot.total, label + ': stage offsets cover the whole plan');
  check('snapshot shape and order: ' + label);

  /* ------------------------------------------------------------------------
   * Stage index is monotonic and matches the boundaries
   * ---------------------------------------------------------------------- */
  let lastIdx = -1;
  let lastStatuses = null;
  for (let consumed = 0; consumed <= snapshot.total; consumed++) {
    const idx = getPlanStageIndex(snapshot, consumed);
    assert.ok(idx >= lastIdx, label + ': stage regressed at consumed=' + consumed);
    lastIdx = idx;

    const statuses = getPlanStageStatuses(snapshot, consumed);
    assert.equal(statuses.length, snapshot.stages.length, label + ': one status per stage');
    if (lastStatuses) {
      for (let i = 0; i < statuses.length; i++) {
        assert.ok(!(lastStatuses[i] && !statuses[i]),
          label + ': stage ' + i + ' un-completed at consumed=' + consumed);
      }
    }
    lastStatuses = statuses;

    if (consumed < snapshot.total) {
      const expected = snapshot.stages.findIndex(
        (stage) => stage.count > 0 && consumed >= stage.start && consumed < stage.start + stage.count
      );
      assert.equal(idx, expected, label + ': stage of move #' + consumed);
    }
  }
  assert.ok(
    getPlanStageStatuses(snapshot, snapshot.total).every((done, i) => done || snapshot.stages[i].count === 0),
    label + ': every executed stage is done at the end'
  );
  check('monotonic stage progression: ' + label);

  /* ------------------------------------------------------------------------
   * Stage boundary has no off-by-one error
   * ---------------------------------------------------------------------- */
  for (let i = 0; i < snapshot.stages.length; i++) {
    const stage = snapshot.stages[i];
    if (stage.count === 0) continue;
    assert.equal(getPlanStageIndex(snapshot, stage.start), i,
      label + ': first move of ' + stage.key + ' shows ' + stage.key);
    assert.equal(getPlanStageIndex(snapshot, stage.start + stage.count - 1), i,
      label + ': last move of ' + stage.key + ' still shows ' + stage.key);
    const moves = getPlanStageMoves(snapshot, i);
    assert.equal(moves.length, stage.count, label + ': ' + stage.key + ' slices its own moves');
    assert.equal(moves[0].dir, snapshot.moves[stage.start].dir, label + ': ' + stage.key + ' starts at its offset');
  }
  check('stage boundary: ' + label);

  /* ------------------------------------------------------------------------
   * maxSteps prefix clips moves and stage boundaries together
   * ---------------------------------------------------------------------- */
  for (const limit of [1, 2, Math.min(3, snapshot.total)]) {
    if (limit < 1 || limit > snapshot.total) continue;
    const prefix = createSolveSnapshot(solution.moves, solution.stages, limit);
    assert.equal(prefix.total, limit, label + ': prefix total is ' + limit);
    assert.equal(prefix.moves.length, limit, label + ': prefix queues ' + limit + ' moves');
    let covered = 0;
    for (const stage of prefix.stages) {
      assert.ok(stage.count <= stage.planned, label + ': prefix stage is not larger than the plan');
      covered += stage.count;
    }
    assert.equal(covered, limit, label + ': prefix stages cover exactly ' + limit + ' moves');
    assert.ok(!getPlanStageStatuses(prefix, 0).slice(1).some(Boolean),
      label + ': unclipped stages are not shown as done');
    const lastPrefixStage = prefix.stages.findLastIndex((stage) => stage.count > 0);
    assert.equal(getPlanStageIndex(prefix, limit), lastPrefixStage,
      label + ': prefix ends in its last executed stage');
  }
  check('maxSteps prefix clipping: ' + label);
}

/* --------------------------------------------------------------------------
 * Limits and clamping
 * ------------------------------------------------------------------------ */
const sample = plans[0].solution;
const sampleSnapshot = createSolveSnapshot(sample.moves, sample.stages);
assert.equal(createSolveSnapshot(sample.moves, sample.stages, 0).total, sampleSnapshot.total,
  'maxSteps 0 keeps the old full-plan behavior');
assert.equal(createSolveSnapshot(sample.moves, sample.stages, null).total, sampleSnapshot.total,
  'maxSteps null runs the full plan');
assert.equal(createSolveSnapshot(sample.moves, sample.stages, 9999).total, sampleSnapshot.total,
  'maxSteps above the plan length is clamped');
assert.equal(createSolveSnapshot([], [], 5).total, 0, 'empty plan stays empty');
assert.equal(getConsumedCount(sampleSnapshot, sampleSnapshot.total), 0, 'nothing consumed at start');
assert.equal(getConsumedCount(sampleSnapshot, 0), sampleSnapshot.total, 'all consumed when nothing is left');
assert.equal(getConsumedCount(sampleSnapshot, 999), 0, 'remaining above the plan clamps to zero');
check('limits and clamping');

console.log('RESULT pass=' + pass);
