/**
 * Shared application state.
 */
export const state = {
  method: 'CFOP',
  selectedFaceId: 'F',
  autoRotate: true,
  isBusy: false,
  isSequenceRunning: false,
  sequenceMode: null,
  speedMode: 'slow',
  sound: true,
  theme: 'light',
  timerRunning: false,
  lastSolveMs: 0,
  isNewBest: false,
  trainerSet: 'OLL',
  freeSolve: false,
  lessonMode: false,
  lessonStage: 0,
  lessonProgress: [false, false, false, false],
  learnedCases: [],
  moveHistory: [],
  // Remaining moves of the solution that is running, so "steps" counts down.
  solutionPlan: null,
  cubeOrientation: null,
  animationQueue: [],
  activeTurn: null,
  cameraTween: null,
  sequenceToken: 0,
  currentSession: {
    scrambleNotations: [],
    solveNotations: [],
    startedAt: null,
    method: 'CFOP'
  },
  completedLogs: []
};
