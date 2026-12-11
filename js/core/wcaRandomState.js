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

let worker = null;
let workerFactory = null;
let status = STATUS.IDLE;
let initPromise = null;
let requestId = 0;
const pending = new Map();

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

function ensureWorker() {
  if (worker) return worker;
  worker = getFactory()();
  worker.onmessage = function (event) {
    const msg = (event && event.data) || {};
    const cb = pending.get(msg.id);
    if (!cb) return;
    pending.delete(msg.id);
    if (msg.type === 'result') {
      cb.resolve(msg.notation);
    } else if (msg.type === 'ready') {
      cb.resolve(undefined);
    } else {
      cb.reject(new Error(msg.message || 'Worker error'));
    }
  };
  worker.onerror = function (err) {
    setStatus(STATUS.ERROR);
    const message = (err && (err.message || err.toString())) || 'Worker crashed';
    for (const [id, cb] of pending) {
      cb.reject(new Error(message));
      pending.delete(id);
    }
  };
  return worker;
}

function send(type) {
  return new Promise(function (resolve, reject) {
    let w;
    try {
      w = ensureWorker();
    } catch (err) {
      reject(err);
      return;
    }
    const id = ++requestId;
    pending.set(id, { resolve: resolve, reject: reject });
    try {
      w.postMessage({ id: id, type: type });
    } catch (err) {
      pending.delete(id);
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

export async function requestScramble() {
  if (status !== STATUS.READY) {
    await initializeWorker();
  }
  setStatus(STATUS.GENERATING);
  try {
    const notation = await send('scramble');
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
  if (worker) {
    try { worker.terminate(); } catch (e) { /* ignore */ }
    worker = null;
  }
  initPromise = null;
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
    // Ensure axis/layer/dir are present.
    if (typeof move.axis !== 'string' || (move.layer !== 1 && move.layer !== -1 && move.layer !== 0)) {
      // layer 0 would be a slice; reject for random-state face turns
      if (move.layer === 0) {
        return { valid: false, tokens: tokens, moves: [], reason: 'slice move is not allowed: ' + tokens[i] };
      }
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
