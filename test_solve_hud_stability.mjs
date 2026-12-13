/**
 * Regression test: the HUD and the phase list show the captured solve plan.
 *
 * Run: node test_solve_hud_stability.mjs
 *
 * The DOM is a small recorder, so every label and chip written by the UI can
 * be read back. The solve plan itself comes from the real CFOP solver.
 * A real browser check is still a separate manual step.
 */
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

const elements = new Map();
function makeEl(tag = 'div') {
  const classes = new Set();
  const el = {
    tagName: String(tag).toUpperCase(),
    textContent: '',
    className: '',
    title: '',
    type: '',
    disabled: false,
    hidden: false,
    dataset: {},
    style: {},
    children: [],
    classList: {
      add(...names) { names.forEach((n) => classes.add(n)); },
      remove(...names) { names.forEach((n) => classes.delete(n)); },
      contains(name) { return classes.has(name); },
      toggle(name, force) {
        const on = force === undefined ? !classes.has(name) : !!force;
        if (on) classes.add(name);
        else classes.delete(name);
        return on;
      }
    },
    appendChild(child) { el.children.push(child); return child; },
    addEventListener() {},
    removeEventListener() {},
    setAttribute() {},
    getAttribute() { return null; },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    contains() { return false; },
    remove() {},
    focus() {}
  };
  Object.defineProperty(el, 'innerHTML', {
    get() { return el._html || ''; },
    set(value) { el._html = String(value); el.children.length = 0; }
  });
  return el;
}

globalThis.document = {
  getElementById(id) {
    if (!elements.has(id)) elements.set(id, makeEl('div'));
    return elements.get(id);
  },
  querySelector() { return makeEl('div'); },
  querySelectorAll() { return []; },
  addEventListener() {},
  createElement(tag) { return makeEl(tag); },
  body: makeEl('body'),
  documentElement: { setAttribute() {}, getAttribute() { return 'light'; }, style: {} },
  readyState: 'loading'
};
globalThis.window = {
  innerWidth: 1024,
  addEventListener() {},
  requestAnimationFrame() { return 0; },
  location: { href: '', search: '' },
  devicePixelRatio: 1
};
Object.defineProperty(globalThis, 'navigator', { value: {}, writable: true });
globalThis.localStorage = { getItem() { return null; }, setItem() { }, removeItem() { } };
globalThis.requestAnimationFrame = () => 0;

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const base = dirname(fileURLToPath(import.meta.url));
const load = (rel) => import(pathToFileURL(base + '/' + rel).href);

const { state } = await load('js/core/state.js');
const { dom } = await load('js/core/dom.js');
const { CURRICULA } = await load('js/config/curricula.js');
const { parseAlgorithmString, describeMove } = await load('js/core/notation.js');
const { getCfopSolution } = await load('js/core/cfopSolver.js');
const {
  createSolveSnapshot,
  getConsumedCount,
  getPlanStageIndex,
  getPlanStageStatuses
} = await load('js/core/solvePlan.js');
const solverMod = await load('js/core/solver.js');
const { renderSmartSuggestions } = await load('js/ui/hud.js');
const { renderCurriculumSidebar } = await load('js/ui/sidebar.js');

const { evaluateStageCompletion, getActiveSolveView, getDisplayStageStatuses } = solverMod;

let pass = 0;
function check(name) {
  pass++;
  console.log('PASS', name);
}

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

const SCRAMBLES = [
  ['R', 'L', 'U2', 'D', 'R', 'D', "F'", 'U2', 'B', 'L2'],
  ['F', 'R', 'U', "R'", 'U2', 'F2', 'L', "D'", 'B', 'U']
];
let solution = null;
for (const scramble of SCRAMBLES) {
  setScramble(scramble);
  solution = getCfopSolution();
  if (solution) break;
}
assert.ok(solution, 'a scramble must produce a solve plan');

const snapshot = createSolveSnapshot(solution.moves, solution.stages);
const memberStage = snapshot.stages.findIndex((stage) => stage.count > 0);
assert.ok(memberStage >= 0, 'the plan must have at least one stage with moves');

/* --------------------------------------------------------------------------
 * Start a fake automated solve that matches the real queue shape
 * ------------------------------------------------------------------------ */
state.method = 'CFOP';
state.freeSolve = false;
state.lessonMode = false;
state.sequenceToken = 42;
snapshot.token = 42;
state.solveSnapshot = snapshot;
state.solutionPlan = snapshot.moves.map((m) => ({ ...m }));
state.sequenceMode = 'solving';
state.isSequenceRunning = true;
state.isBusy = true;
state.activeTurn = null;
state.animationQueue = [];

const notationOf = (chip) => {
  const match = /smart-step-label">([^<]+)</.exec(chip.innerHTML || '');
  return match ? match[1] : null;
};
const moveNotation = (move) => describeMove(move).notation;

/* --------------------------------------------------------------------------
 * 1. Executing view is shown with no active turn between moves
 * ------------------------------------------------------------------------ */
renderSmartSuggestions();
assert.ok(getActiveSolveView(), 'the executing view exists between turns');
assert.match(dom.smartGoalTextEl.textContent, /^Next \(/, 'the goal shows the next pending move');
assert.ok(dom.smartGoalTextEl.textContent.includes(moveNotation(snapshot.moves[0])),
  'the goal names the next plan move');
assert.equal(dom.moveCounterEl.textContent, String(snapshot.total), 'the count starts at the plan length');
assert.equal(dom.smartBadgeLabelEl.textContent, 'CFOP · ' + CURRICULA.CFOP.stages[memberStage].code.replace(/^\d+\.\s*/, ''),
  'the badge shows the plan stage, not a recomputed one');
assert.ok(dom.smartStepsRowEl.children.length > 0, 'the step chips are rendered');
assert.ok(dom.smartStepsRowEl.children[0].innerHTML.includes('Next ·'),
  'the first chip is marked as the next move');
assert.equal(notationOf(dom.smartStepsRowEl.children[0]), moveNotation(snapshot.moves[0]),
  'the first chip is the first pending plan move');
check('executing view without an active turn');

/* --------------------------------------------------------------------------
 * 2. With an active turn the goal shows the executing move
 * ------------------------------------------------------------------------ */
state.activeTurn = { ...snapshot.moves[0], quarters: 1, targetAngle: 0 };
renderSmartSuggestions();
assert.match(dom.smartGoalTextEl.textContent, /^Executing /, 'the goal shows the executing move');
assert.ok(dom.smartStepsRowEl.children[0].innerHTML.includes('Active ·'),
  'the first chip is marked as active');
assert.equal(notationOf(dom.smartStepsRowEl.children[0]), moveNotation(snapshot.moves[0]),
  'the active chip is the executing plan move');
// Upcoming chips must follow the plan order.
const upcoming = dom.smartStepsRowEl.children.slice(1).map(notationOf);
const expectedUpcoming = snapshot.moves.slice(1, 7).map(moveNotation);
assert.deepEqual(upcoming, expectedUpcoming, 'the upcoming chips follow the plan order');
state.activeTurn = null;
check('active turn shows the executing move');

/* --------------------------------------------------------------------------
 * 3. Progress never regresses the stage, the plan or the count
 * ------------------------------------------------------------------------ */
let lastStageIdx = -1;
for (let consumed = 0; consumed <= snapshot.total; consumed++) {
  state.solutionPlan = snapshot.moves.slice(consumed).map((m) => ({ ...m }));
  state.activeTurn = null;
  renderSmartSuggestions();

  const view = getActiveSolveView();
  assert.equal(view.consumed, consumed, 'consumed moves match the finished moves');
  assert.equal(dom.moveCounterEl.textContent, String(view.remaining), 'the count equals the remaining moves');

  const stageCode = CURRICULA.CFOP.stages[view.stageIdx].code.replace(/^\d+\.\s*/, '');
  assert.equal(dom.smartBadgeLabelEl.textContent, 'CFOP · ' + stageCode,
    'the badge follows the plan stage at consumed=' + consumed);
  const idx = getPlanStageIndex(snapshot, consumed);
  assert.ok(idx >= lastStageIdx, 'the displayed stage regressed at consumed=' + consumed);
  lastStageIdx = idx;

  assert.equal(dom.smartAlgoDescEl.textContent, CURRICULA.CFOP.stages[view.stageIdx].desc,
    'the algorithm description follows the plan stage');
  assert.deepEqual(
    state.solutionPlan.map((m) => [m.axis, m.layer, m.dir]),
    snapshot.moves.slice(consumed).map((m) => [m.axis, m.layer, m.dir]),
    'the plan is stable at consumed=' + consumed
  );

  if (view.remaining > 0) {
    assert.equal(notationOf(dom.smartStepsRowEl.children[0]), moveNotation(state.solutionPlan[0]),
      'the next chip is the next plan move');
  } else {
    // The last move finished but the sequence is not over yet.
    assert.match(dom.smartGoalTextEl.textContent, /finishing solve/,
      'the executing view stays on after the last move');
  }
}
check('monotonic stage, stable plan and count over ' + (snapshot.total + 1) + ' progress steps');

/* --------------------------------------------------------------------------
 * 4. The phase list follows the plan, not the intermediate cube
 * ------------------------------------------------------------------------ */
const midConsumed = snapshot.stages[memberStage].start + snapshot.stages[memberStage].count;
state.solutionPlan = snapshot.moves.slice(midConsumed).map((m) => ({ ...m }));
renderCurriculumSidebar();
const cards = dom.phaseListEl.children;
assert.equal(cards.length, 4, 'the phase list shows four cards');
const expectedStatuses = getPlanStageStatuses(snapshot, midConsumed);
const expectedCurrent = expectedStatuses.findIndex((done) => !done);
cards.forEach((card, i) => {
  assert.equal(card.className.includes('is-done'), expectedStatuses[i],
    'phase card ' + i + ' done flag follows the plan');
  assert.equal(card.className.includes('is-current'), !expectedStatuses[i] && i === expectedCurrent,
    'phase card ' + i + ' current flag follows the plan');
});
check('phase list follows the plan');

/* --------------------------------------------------------------------------
 * 5. Outside an automated solve the live detection is used again
 * ------------------------------------------------------------------------ */
state.solveSnapshot = null;
state.solutionPlan = null;
state.sequenceMode = null;
state.isSequenceRunning = false;
state.isBusy = false;

assert.deepEqual(getDisplayStageStatuses(), evaluateStageCompletion(),
  'manual play uses live stage detection');
renderCurriculumSidebar();
const liveCards = dom.phaseListEl.children;
assert.equal(liveCards.length, 4, 'the live phase list still shows four cards');
const liveStatuses = evaluateStageCompletion();
const liveCurrent = liveStatuses.findIndex((done) => !done);
liveCards.forEach((card, i) => {
  assert.equal(card.className.includes('is-done'), liveStatuses[i], 'live card ' + i + ' done flag');
  assert.equal(card.className.includes('is-current'), !liveStatuses[i] && i === liveCurrent,
    'live card ' + i + ' current flag');
});
check('live stage detection outside a solve');

/* --------------------------------------------------------------------------
 * 6. Lesson mode still uses the live stage completion
 * ------------------------------------------------------------------------ */
const lessonsSrc = fs.readFileSync(base + '/js/ui/lessons.js', 'utf8');
assert.match(lessonsSrc, /evaluateStageCompletion\(\)/, 'lesson mode still calls live stage detection');
assert.doesNotMatch(lessonsSrc, /getDisplayStageStatuses/, 'lesson mode does not use the solve display model');
check('lesson mode keeps live stage completion');

/* --------------------------------------------------------------------------
 * 7. A stale snapshot never replaces a new plan
 * ------------------------------------------------------------------------ */
state.solveSnapshot = snapshot;
state.solutionPlan = snapshot.moves.slice();
state.sequenceMode = 'solving';
state.isSequenceRunning = true;
state.sequenceToken = 43;
assert.equal(getActiveSolveView(), null, 'a stale snapshot is ignored');
renderSmartSuggestions();
assert.doesNotMatch(dom.smartGoalTextEl.textContent, /^Executing /,
  'a stale plan does not drive the executing view');
const staleChips = dom.smartStepsRowEl.children.map((chip) => chip.innerHTML || '').join(' ');
assert.ok(!staleChips.includes('Next ·'), 'no stale next-move chip is rendered');
assert.equal(getConsumedCount(snapshot, snapshot.total), 0, 'no moves consumed on a fresh view');
check('stale snapshot ignored');

console.log('RESULT pass=' + pass);
