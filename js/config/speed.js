/**
 * Turn timings (milliseconds) for each animation speed.
 */
export const SPEED_PROFILES = {
  slow: {
    // A scramble shows each turn on screen, one move at a time.
    scrambleTurnMs: 160,
    scramblePauseMs: 30,
    solveTurnMs: 420,
    solvePauseMs: 110,
    manualTurnMs: 240
  },
  medium: {
    scrambleTurnMs: 120,
    scramblePauseMs: 20,
    solveTurnMs: 260,
    solvePauseMs: 60,
    manualTurnMs: 180
  },
  fast: {
    // Fast academic execution: a full CFOP path runs in a few seconds.
    scrambleTurnMs: 90,
    scramblePauseMs: 0,
    solveTurnMs: 90,
    solvePauseMs: 0,
    manualTurnMs: 110
  }
};
