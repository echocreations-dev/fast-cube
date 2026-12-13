/**
 * Stable display model for an automated solve.
 *
 * The CFOP solver returns one plan: an ordered move list plus stage metadata.
 * A solve runs for many turns, so the displayed plan, count and phase must
 * come from that captured plan, not from a new solve of the cube in between.
 *
 * These functions are pure: no DOM, no Three.js, no cube access. Tests drive
 * them directly with a real solver result.
 */

import { CURRICULA } from '../config/curricula.js';

/**
 * Copy a solver result into a snapshot that will not change during the run.
 * maxSteps clips the moves and the stage boundaries together, so a prefix run
 * reports the same stages as the clipped queue. The selected method is captured
 * too, so a running solve keeps its own stage labels.
 */
export function createSolveSnapshot(moves, stages, maxSteps = null, method = null) {
  const list = Array.isArray(moves) ? moves : [];
  // A positive maxSteps is a prefix run. Anything else runs the whole plan,
  // which keeps the old "0 means no limit" behavior of the callers.
  const limit =
    Number.isFinite(maxSteps) && maxSteps > 0
      ? Math.min(Math.floor(maxSteps), list.length)
      : list.length;

  const clippedMoves = list.slice(0, limit).map((move) => ({ ...move }));

  const sourceStages = Array.isArray(stages) ? stages : [];
  let offset = 0;
  const clippedStages = sourceStages.map((stage) => {
    const planned = Array.isArray(stage.moves) ? stage.moves.length : 0;
    const start = offset;
    offset += planned;
    const count = Math.max(0, Math.min(start + planned, limit) - start);
    return { key: stage.key, name: stage.name, start, count, planned };
  });

  return { moves: clippedMoves, stages: clippedStages, total: clippedMoves.length, method };
}

/**
 * Display metadata for one stage of a captured plan.
 *
 * The plan's own stage key and name are the source of truth. A curriculum
 * entry is used only when the captured method has a stage with the same key,
 * so a CFOP plan never shows an LBL or Roux label just because the index
 * matches. The captured method cannot change while the solve runs, so these
 * labels cannot be relabeled by a later method switch.
 */
export function getPlanStageDisplay(snapshot, index) {
  const stage = snapshot && snapshot.stages ? snapshot.stages[index] : null;
  if (!stage) return null;

  const method = snapshot.method || 'CFOP';
  const curriculum = CURRICULA[method] || CURRICULA.CFOP;
  const key = String(stage.key || '').toLowerCase();
  const match = (curriculum.stages || []).find(
    (entry) => String(entry.id || '').toLowerCase() === key
  );

  return {
    key: stage.key,
    name: stage.name,
    code: match ? match.code : `${index + 1}. ${stage.name}`,
    title: match ? match.title : stage.name,
    desc: match ? match.desc : `Stage "${stage.name}" of the captured solve plan.`,
    formula: match ? match.formula : ''
  };
}

/** Number of plan moves already executed, clamped to the plan. */
export function getConsumedCount(snapshot, remaining) {
  if (!snapshot) return 0;
  const left = Number.isFinite(remaining) ? remaining : snapshot.total;
  return Math.max(0, Math.min(snapshot.total, snapshot.total - left));
}

/**
 * Stage that owns the next plan move. It only moves forward while `consumed`
 * grows, so the displayed phase cannot jump back.
 */
export function getPlanStageIndex(snapshot, consumed) {
  if (!snapshot || snapshot.stages.length === 0) return -1;
  const at = Math.max(0, Math.min(snapshot.total, consumed));
  for (let i = 0; i < snapshot.stages.length; i++) {
    const stage = snapshot.stages[i];
    if (stage.count > 0 && at < stage.start + stage.count) return i;
  }
  for (let i = snapshot.stages.length - 1; i >= 0; i--) {
    if (snapshot.stages[i].count > 0) return i;
  }
  return -1;
}

/**
 * Done flags for the displayed stage list.
 * A stage with no plan moves was already complete (for example an empty cross).
 * A stage clipped away by maxSteps is not done.
 */
export function getPlanStageStatuses(snapshot, consumed) {
  if (!snapshot) return [];
  const at = Math.max(0, Math.min(snapshot.total, consumed));
  const current = getPlanStageIndex(snapshot, at);
  return snapshot.stages.map((stage, i) => {
    if (stage.planned === 0) return true;
    if (stage.count === 0) return false;
    if (at >= snapshot.total) return true;
    return i < current;
  });
}

/** Moves of one stage inside the captured plan. */
export function getPlanStageMoves(snapshot, index) {
  const stage = snapshot && snapshot.stages ? snapshot.stages[index] : null;
  if (!stage) return [];
  return snapshot.moves.slice(stage.start, stage.start + stage.count);
}
