/**
 * Turn timings (milliseconds) for each animation speed.
 */
export const SPEED_PROFILES = {
  slow: {
    // A WCA scramble is 20 moves. Apply it at once, not as a long animation.
    scrambleTurnMs: 1,
    scramblePauseMs: 0,
    solveTurnMs: 420,
    solvePauseMs: 110,
    manualTurnMs: 240
  },
  medium: {
    scrambleTurnMs: 1,
    scramblePauseMs: 0,
    solveTurnMs: 260,
    solvePauseMs: 60,
    manualTurnMs: 180
  },
  fast: {
    // Fast academic execution: a full CFOP path runs in a few seconds.
    scrambleTurnMs: 1,
    scramblePauseMs: 0,
    solveTurnMs: 90,
    solvePauseMs: 0,
    manualTurnMs: 110
  }
};
