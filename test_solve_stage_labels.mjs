/**
 * Regression test: an automated solve shows the stage labels of the method it
 * was started with, never the labels of another method at the same index.
 *
 * Run: node test_solve_stage_labels.mjs
 *
 * The solve plan always comes from the CFOP solver. CFOP, LBL and Roux all run
 * that same plan, so a displayed stage name must come from the captured plan
 * (plus the matching curriculum entry of the captured method), not from the
 * currently selected method.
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
const { parseAlgorithmString } = await load('js/core/notation.js');
const { getCfopSolution } = await load('js/core/cfopSolver.js');
const { createSolveSnapshot, getPlanStageDisplay } = await load('js/core/solvePlan.js');
const { renderSmartSuggestions } = await load('js/ui/hud.js');
const { renderCurriculumSidebar } = await load('js/ui/sidebar.js');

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

const stripNumber = (code) => code.replace(/^\d+\.\s*/, '');
let token = 100;

function startSolve(method) {
  state.freeSolve = false;
  state.lessonMode = false;
  state.isBusy = false;
  state.activeTurn = null;
  state.method = method;
  token += 1;
  const snapshot = createSolveSnapshot(solution.moves, solution.stages, null, method);
  snapshot.token = token;
  state.sequenceToken = token;
  state.solveSnapshot = snapshot;
  state.solutionPlan = snapshot.moves.map((m) => ({ ...m }));
  state.sequenceMode = 'solving';
  state.isSequenceRunning = true;
  return snapshot;
}

/* --------------------------------------------------------------------------
 * 1. The label source is the captured method and the plan's own stage key
 * ------------------------------------------------------------------------ */
const METHODS = ['CFOP', 'LBL', 'ROUX'];
for (const method of METHODS) {
  const snapshot = startSolve(method);
  assert.equal(snapshot.method, method, method + ': the snapshot captures the method');

  for (let idx = 0; idx < snapshot.stages.length; idx++) {
    const stage = snapshot.stages[idx];
    if (stage.count === 0) continue;

    // Move to the first move of this plan stage.
    state.solutionPlan = snapshot.moves.slice(stage.start).map((m) => ({ ...m }));
    renderSmartSuggestions();
    renderCurriculumSidebar();

    const display = getPlanStageDisplay(snapshot, idx);
    assert.ok(display, method + ': stage ' + idx + ' has display metadata');
    assert.equal(display.key, stage.key, method + ': display keeps the plan stage key');
    assert.equal(display.name, stage.name, method + ': display keeps the plan stage name');

    assert.equal(
      dom.smartBadgeLabelEl.textContent,
      method + ' · ' + stripNumber(display.code),
      method + ': badge uses the captured plan stage at index ' + idx
    );
    assert.equal(dom.smartAlgoDescEl.textContent, display.desc,
      method + ': algorithm description follows the captured plan stage');
    assert.equal(dom.smartAlgoFormulaEl.textContent, display.formula,
      method + ': algorithm formula follows the captured plan stage');

    const card = dom.phaseListEl.children[idx];
    assert.ok(card, method + ': the phase list has a card for stage ' + idx);
    assert.ok(card.innerHTML.includes(display.code),
      method + ': phase card ' + idx + ' shows the captured label');
    assert.ok(card.innerHTML.includes(display.name),
      method + ': phase card ' + idx + ' shows the plan stage name');

    // The selected method's curriculum stage at the same index must not leak in
    // when it is a different stage.
    const curriculumStage = CURRICULA[method].stages[idx];
    if (curriculumStage.id.toLowerCase() !== String(stage.key).toLowerCase()) {
      assert.notEqual(stripNumber(display.code), stripNumber(curriculumStage.code),
        method + ': stage ' + idx + ' does not borrow the index-matched curriculum label');
      assert.equal(dom.smartAlgoDescEl.textContent, display.desc,
        method + ': stage ' + idx + ' does not borrow the index-matched description');
      assert.ok(!card.innerHTML.includes(curriculumStage.desc),
        method + ': phase card ' + idx + ' does not borrow the index-matched description');
    }
  }
  check(method + ' stage labels during an active solve');
}

/* --------------------------------------------------------------------------
 * 2. LBL and Roux drop the CFOP labels they do not own
 * ------------------------------------------------------------------------ */
for (const method of ['LBL', 'ROUX']) {
  const snapshot = startSolve(method);
  const middle = snapshot.stages.findIndex((stage, idx) => idx > 0 && stage.count > 0);
  assert.ok(middle > 0, method + ': the plan has a stage after the first one');

  state.solutionPlan = snapshot.moves.slice(snapshot.stages[middle].start).map((m) => ({ ...m }));
  renderSmartSuggestions();
  renderCurriculumSidebar();

  const display = getPlanStageDisplay(snapshot, middle);
  const borrowed = CURRICULA[method].stages[middle];
  assert.equal(display.name, snapshot.stages[middle].name,
    method + ': the plan stage name is the displayed name');
  assert.ok(!dom.smartBadgeLabelEl.textContent.includes(stripNumber(borrowed.code)),
    method + ': the badge does not show the index-matched curriculum label');
  assert.ok(!dom.smartAlgoDescEl.textContent.includes('block'),
    method + ': the description does not come from a Roux block stage');
  check(method + ' does not borrow a CFOP index label');
}

/* --------------------------------------------------------------------------
 * 3. A method switch cannot relabel a running solve
 * ------------------------------------------------------------------------ */
const captured = startSolve('LBL');
const beforeBadge = (() => {
  renderSmartSuggestions();
  return dom.smartBadgeLabelEl.textContent;
})();
const beforeMarkup = (() => {
  renderCurriculumSidebar();
  return dom.phaseListEl.children.map((card) => card.innerHTML).join('|');
})();

// Simulate a switch that slipped past the click guard.
state.method = 'ROUX';
renderSmartSuggestions();
renderCurriculumSidebar();

assert.equal(dom.smartBadgeLabelEl.textContent, beforeBadge,
  'the badge keeps the captured method while the solve runs');
assert.equal(dom.phaseListEl.children.map((card) => card.innerHTML).join('|'), beforeMarkup,
  'the phase list keeps the captured labels while the solve runs');
assert.equal(getPlanStageDisplay(captured, 0).code, CURRICULA.LBL.stages[0].code,
  'the captured labels are frozen to the captured method');
check('method switch cannot relabel a running solve');

/* --------------------------------------------------------------------------
 * 4. The method switch is guarded in the app
 * ------------------------------------------------------------------------ */
const mainSrc = fs.readFileSync(base + '/js/main.js', 'utf8');
const tabHandler = /\.method-tab'\)\.forEach\(\(tab\) => \{\s*tab\.addEventListener\('click', \(\) => \{([\s\S]*?)\n  \}\);/.exec(mainSrc);
assert.ok(tabHandler, 'the method tab handler is present');
assert.match(tabHandler[1], /if \(state\.isSequenceRunning\) return;/,
  'a method switch is ignored while a sequence runs');
check('method switching is disabled during a solve');

/* --------------------------------------------------------------------------
 * 5. Manual play keeps the selected curriculum labels
 * ------------------------------------------------------------------------ */
state.solveSnapshot = null;
state.solutionPlan = null;
state.sequenceMode = null;
state.isSequenceRunning = false;
state.method = 'ROUX';
renderCurriculumSidebar();
dom.phaseListEl.children.forEach((card, idx) => {
  assert.ok(card.innerHTML.includes(CURRICULA.ROUX.stages[idx].code),
    'manual play shows the Roux curriculum label at index ' + idx);
  assert.ok(card.innerHTML.includes(CURRICULA.ROUX.stages[idx].desc),
    'manual play shows the Roux curriculum description at index ' + idx);
});
check('manual play keeps the selected curriculum labels');

console.log('RESULT pass=' + pass);
