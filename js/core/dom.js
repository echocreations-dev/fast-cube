/**
 * Element lookups, done once after the HTML is parsed.
 */
export const dom = {
  canvasContainer: document.getElementById('canvas-container'),
  sidebarEl: document.getElementById('sidebar'),
  btnToggleSidebar: document.getElementById('btn-toggle-sidebar'),
  phaseListEl: document.getElementById('phase-list'),
  statusPillEl: document.getElementById('status-pill'),
  statusTextEl: document.getElementById('status-text'),
  navStatusPillEl: document.getElementById('nav-status-pill'),
  navStatusTextEl: document.getElementById('nav-status-text'),
  moveCounterEl: document.getElementById('move-counter'),

  smartAiBadgeEl: document.getElementById('smart-ai-badge'),
  smartBadgeLabelEl: document.getElementById('smart-badge-label'),
  smartGoalTextEl: document.getElementById('smart-goal-text'),
  smartRemainingPillEl: document.getElementById('smart-remaining-pill'),
  smartAlgoDescEl: document.getElementById('smart-algo-desc'),
  smartAlgoFormulaEl: document.getElementById('smart-algo-formula'),
  smartStepsRowEl: document.getElementById('smart-steps-row'),
  btnSmartSolve: document.getElementById('btn-smart-solve'),

  btnScramble: document.getElementById('btn-scramble'),
  btnSidebarScramble: document.getElementById('btn-sidebar-scramble'),
  btnUndo: document.getElementById('btn-undo'),
  btnRestore: document.getElementById('btn-restore'),
  btnReset: document.getElementById('btn-reset'),
  btnAutoRotate: document.getElementById('btn-autorotate'),
  notationStripEl: document.getElementById('notation-strip'),

  logsPanelEl: document.getElementById('logs-panel'),
  btnToggleLogs: document.getElementById('btn-toggle-logs'),
  algoLibraryListEl: document.getElementById('algo-library-list'),
  btnCopyLogs: document.getElementById('btn-copy-logs'),
  btnClearLogs: document.getElementById('btn-clear-logs'),
  liveSessionStatusEl: document.getElementById('live-session-status'),
  liveSessionCountsEl: document.getElementById('live-session-counts'),
  liveScrambleCountEl: document.getElementById('live-scramble-count'),
  liveScrambleSeqEl: document.getElementById('live-scramble-seq'),
  liveSolutionLabelEl: document.getElementById('live-solution-label'),
  liveSolutionCountEl: document.getElementById('live-solution-count'),
  liveSolutionSeqEl: document.getElementById('live-solution-seq'),
  logsListEl: document.getElementById('logs-list'),
  logsEmptyStateEl: document.getElementById('logs-empty-state'),
  copyToastEl: document.getElementById('copy-toast')
};
