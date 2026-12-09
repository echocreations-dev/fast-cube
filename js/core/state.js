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
  moveHistory: [],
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
