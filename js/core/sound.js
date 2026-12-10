/**
 * Small Web Audio beeps: timer start, solve done and a new best time.
 * No audio files, so the app stays a plain static site.
 */
import { state } from './state.js';

let audioCtx = null;

function getContext() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch (err) {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, startMs, durationMs, gainValue = 0.16) {
  const ctx = getContext();
  if (!ctx) return;
  const startAt = ctx.currentTime + startMs / 1000;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, startAt);
  gain.gain.exponentialRampToValueAtTime(gainValue, startAt + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, startAt + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startAt);
  osc.stop(startAt + durationMs / 1000 + 0.02);
}

export function isSoundOn() {
  return state.sound === true;
}

/** Call once from a user gesture so the browser allows audio. */
export function unlockAudio() {
  if (!isSoundOn()) return;
  getContext();
}

export function playStart() {
  if (!isSoundOn()) return;
  tone(660, 0, 90, 0.1);
}

export function playSolved() {
  if (!isSoundOn()) return;
  tone(784, 0, 130);
  tone(988, 110, 150);
  tone(1319, 230, 220);
}

export function playBest() {
  if (!isSoundOn()) return;
  tone(1047, 0, 110);
  tone(1319, 100, 110);
  tone(1568, 200, 110);
  tone(2093, 300, 260);
}

export function playClick() {
  if (!isSoundOn()) return;
  tone(440, 0, 45, 0.06);
}
