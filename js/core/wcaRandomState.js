/**
 * Random-state scramble generator backed by a Web Worker.
 *
 * The vendored cube-solver bundle is loaded only inside the worker, never on
 * the main UI thread. This module owns the single worker instance and exposes
 * a small async API. It stays independent of any UI presentation.
 */
import { emit } from './bus.js';
import { parseAlgorithmString } from './notation.js';

const STATUS = {
  IDLE: 'idle',
  INITIALIZING: 'initializing',
  GENERATING: 'generating',
  READY: 'ready',
  ERROR: 'error'
};

// Observed bundle initialization is roughly 20s; keep a safe margin.
export const INIT_TIMEOUT_MS = 30000;
export const SCRAMBLE_TIMEOUT_MS = 20000;

let worker = null;
let workerFactory = null;
let status = STATUS.IDLE;
let initPromise = null;
let requestId = 0;
const pending = new Map();

let initTimeoutMs = INIT_TIMEOUT_MS;
let scrambleTimeoutMs = SCRAMBLE_TIMEOUT_MS;

export function setWorkerTimeouts(timeouts) {
  if (timeouts && typeof timeouts.init === 'number') initTimeoutMs = timeouts.init;
  if (timeouts && typeof timeouts.scramble === 'number') scrambleTimeoutMs = timeouts.scramble;
}

// Strict token pattern: a single face turn, optionally prime or double.
const TOKEN_PATTERN = /^[UDRLFB](?:'|2)?$/;

export function getWorkerStatus() {
  return status;
}

export function isRandomStateReady() {
  return status === STATUS.READY;
}

export function setWorkerFactory(factory) {
  workerFactory = typeof factory === 'function' ? factory : null;
}

function defaultWorkerFactory() {
  if (typeof Worker === 'undefined') {
    throw new Error('Web Worker is not available in this environment');
  }
  // Resolved relative to this module URL.
  return new Worker(new URL('../workers/cubeSolver.worker.js', import.meta.url));
}

function getFactory() {
  return workerFactory || defaultWorkerFactory;
}

function setStatus(next) {
  status = next;
  try {
    emit('randomStateStatus', { status: next });
  } catch (e) {
    // bus may be unavailable in some test contexts; ignore.
  }
}

function clearTimer(cb) {
  if (cb && cb.timer) {
    try { clearTimeout(cb.timer); } catch (e) { /* ignore */ }
    cb.timer = null;
  }
}

function rejectAllPending(message) {
  const entries = Array.from(pending.entries());
  pending.clear();
  for (const [, cb] of entries) {
    clearTimer(cb);
    try { cb.reject(new Error(message)); } catch (e) { /* ignore */ }
  }
}

function ensureWorker() {
  if (worker) return worker;
  worker = getFactory()();
  worker.onmessage = function (event) {
    const msg = (event && event.data) || {};
    const cb = pending.get(msg.id);
    if (!cb) return; // stale or already handled
    clearTimer(cb);
    pending.delete(msg.id);
    if (msg.type === 'result') {
      cb.resolve(msg.notation);
    } else if (msg.type === 'ready') {
      cb.resolve(undefined);
    } else {
      // A worker-reported error can leave that Worker unusable (for example a
      // failed initialize). Discard it, so the next request starts a fresh
      // Worker instead of failing forever on the same instance.
      const failed = worker;
      worker = null;
      initPromise = null;
      if (failed) {
        try { failed.onmessage = null; } catch (e) { /* ignore */ }
        try { failed.onerror = null; } catch (e) { /* ignore */ }
        try { failed.terminate(); } catch (e) { /* ignore */ }
      }
      cb.reject(new Error(msg.message || 'Worker error'));
    }
  };
  worker.onerror = function (err) {
    const failed = worker;
    const message = (err && (err.message || err.toString())) || 'Worker crashed';
    if (failed) {
      try { failed.terminate(); } catch (e) { /* ignore */ }
    }
    worker = null;
    initPromise = null;
    rejectAllPending(message);
    setStatus(STATUS.ERROR);
  };
  return worker;
}

function send(type, params) {
  return new Promise(function (resolve, reject) {
    let w;
    try {
      w = ensureWorker();
    } catch (err) {
      reject(err);
      return;
    }
    const id = ++requestId;
    const timeoutMs = type === 'init' ? initTimeoutMs : scrambleTimeoutMs;
    const timer = setTimeout(function () {
      const cb = pending.get(id);
      const message = type === 'init'
        ? 'Worker initialization timed out'
        : 'Worker scramble generation timed out';
      // Discard the unresponsive worker.
      const failed = worker;
      worker = null;
      initPromise = null;
      if (failed) {
        try { failed.onmessage = null; } catch (e) { /* ignore */ }
        try { failed.onerror = null; } catch (e) { /* ignore */ }
        try { failed.terminate(); } catch (e) { /* ignore */ }
      }
      // Reject the timed-out request.
      if (cb) {
        clearTimer(cb);
        pending.delete(id);
        try { cb.reject(new Error(message)); } catch (e) { /* ignore */ }
      }
      // Clear any other pending requests and timers.
      rejectAllPending(message);
      setStatus(STATUS.ERROR);
    }, timeoutMs);

    pending.set(id, { resolve: resolve, reject: reject, timer: timer });
    const message = { id: id, type: type };
    if (params) {
      for (const key of Object.keys(params)) message[key] = params[key];
    }
    try {
      w.postMessage(message);
    } catch (err) {
      const cb = pending.get(id);
      if (cb) {
        clearTimer(cb);
        pending.delete(id);
      }
      reject(err);
    }
  });
}

export async function initializeWorker() {
  if (status === STATUS.READY) return;
  if (status === STATUS.INITIALIZING && initPromise) {
    return initPromise;
  }
  setStatus(STATUS.INITIALIZING);
  initPromise = (async function () {
    try {
      await send('init');
      setStatus(STATUS.READY);
    } catch (err) {
      setStatus(STATUS.ERROR);
      initPromise = null;
      throw err;
    }
  })();
  return initPromise;
}

/**
 * Request a scramble. Pass a seed (string or finite number) for a
 * reproducible scramble; leave it out for the normal random behavior. The
 * seed is sent to the worker only when it is explicitly provided.
 */
export async function requestScramble(seed) {
  if (status !== STATUS.READY) {
    await initializeWorker();
  }
  setStatus(STATUS.GENERATING);
  try {
    const params = seed === undefined ? undefined : { seed: seed };
    const notation = await send('scramble', params);
    if (typeof notation !== 'string' || notation.trim() === '') {
      throw new Error('Worker returned an empty scramble');
    }
    setStatus(STATUS.READY);
    return notation;
  } catch (err) {
    setStatus(STATUS.ERROR);
    throw err;
  }
}

// Alias names for compatibility.
export const initializeRandomState = initializeWorker;
export const requestRandomStateScramble = requestScramble;
export const getRandomStateStatus = getWorkerStatus;

export function terminateWorker() {
  const current = worker;
  worker = null;
  initPromise = null;
  if (current) {
    try { current.onmessage = null; } catch (e) { /* ignore */ }
    try { current.onerror = null; } catch (e) { /* ignore */ }
    try { current.terminate(); } catch (e) { /* ignore */ }
  }
  rejectAllPending('Worker terminated');
  setStatus(STATUS.IDLE);
}

/**
 * Strict validation of a generated scramble notation.
 *
 * Accepts a string or an array of token strings. Returns
 * { valid, tokens, moves, reason }.
 *
 * Rules:
 *  - Non-empty input.
 *  - Every token must match /^[UDRLFB](?:'|2)?$/ (one face turn).
 *  - Each token must parse to exactly one move (no rotations, wide moves,
 *    slices, or partial parsing).
 *  - Token count must equal parsed move count.
 */
export function validateScrambleNotation(input) {
  let tokens = [];
  if (Array.isArray(input)) {
    tokens = input.slice();
  } else if (typeof input === 'string') {
    tokens = input.trim().split(/\s+/).filter(function (t) { return t !== ''; });
  } else if (input == null) {
    tokens = [];
  } else {
    return { valid: false, tokens: [], moves: [], reason: 'input must be a string or array of tokens' };
  }

  if (!tokens.length) {
    return { valid: false, tokens: tokens, moves: [], reason: 'empty notation' };
  }

  // Every token must be a single supported face turn.
  for (let i = 0; i < tokens.length; i++) {
    if (typeof tokens[i] !== 'string' || !TOKEN_PATTERN.test(tokens[i])) {
      return { valid: false, tokens: tokens, moves: [], reason: 'unsupported or malformed token: ' + String(tokens[i]) };
    }
  }

  const moves = [];
  for (let i = 0; i < tokens.length; i++) {
    let parsed;
    try {
      parsed = parseAlgorithmString(tokens[i]);
    } catch (e) {
      return { valid: false, tokens: tokens, moves: [], reason: 'failed to parse token: ' + tokens[i] };
    }
    if (!Array.isArray(parsed) || parsed.length !== 1) {
      return { valid: false, tokens: tokens, moves: [], reason: 'token did not parse to exactly one move: ' + tokens[i] };
    }
    const move = parsed[0];
    if (!move || move.whole || move.layer === null || move.layer === undefined) {
      return { valid: false, tokens: tokens, moves: [], reason: 'token is not a single face turn: ' + tokens[i] };
    }
    // Reject slices (layer 0) and any non face-layer value.
    if (move.layer === 0) {
      return { valid: false, tokens: tokens, moves: [], reason: 'slice move is not allowed: ' + tokens[i] };
    }
    // Ensure required fields present.
    if (typeof move.axis !== 'string') {
      return { valid: false, tokens: tokens, moves: [], reason: 'token is not a single face turn: ' + tokens[i] };
    }
    moves.push(move);
  }

  if (moves.length !== tokens.length) {
    return { valid: false, tokens: tokens, moves: [], reason: 'token count does not match parsed move count' };
  }

  return { valid: true, tokens: tokens, moves: moves, reason: null };
}

// Convenience aliases.
export const validateNotation = validateScrambleNotation;
export const isValidScrambleNotation = function (input) {
  return validateScrambleNotation(input).valid;
};
