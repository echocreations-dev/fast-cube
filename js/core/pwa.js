/**
 * PWA helpers: install card, offline notice and "new version ready" notice.
 * Each one is optional: the app keeps working when a browser does not
 * support it.
 */
import { dom } from './dom.js';

const HINT_KEY = 'fastcube.installHint.v1';
let installEvent = null;
let workerRegistration = null;

function isStandalone() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

function isIOS() {
  const ua = window.navigator.userAgent || '';
  const iOSDevice = /iPad|iPhone|iPod/.test(ua);
  // iPadOS 13 and later report a desktop user agent, but keep touch support.
  const iPadOS = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return iOSDevice || iPadOS;
}

function hintDismissed() {
  try {
    return window.sessionStorage.getItem(HINT_KEY) === 'hidden';
  } catch (err) {
    return false;
  }
}

function rememberHintDismissed() {
  try {
    window.sessionStorage.setItem(HINT_KEY, 'hidden');
  } catch (err) {
    /* Private mode can block sessionStorage. The card still closes. */
  }
}

/* ---------------------------------------------------------------------------
 * Install card
 * ------------------------------------------------------------------------- */
const IOS_STEPS = [
  'Open this site in Safari.',
  'Tap the Share button (the square with an arrow).',
  'Tap “Add to Home Screen”.',
  'Tap “Add”. The cube icon appears on your home screen.'
];

function paintSteps() {
  if (!dom.pwaStepsEl) return;
  dom.pwaStepsEl.innerHTML = '';
  IOS_STEPS.forEach((line) => {
    const li = document.createElement('li');
    li.textContent = line;
    dom.pwaStepsEl.appendChild(li);
  });
}

function showInstallCard(mode) {
  if (!dom.pwaInstallCard || isStandalone() || hintDismissed()) return;
  const canPrompt = mode === 'prompt';
  dom.pwaInstallBtn.hidden = !canPrompt;
  dom.pwaInstallStepsBtn.hidden = canPrompt;
  dom.pwaInstallSubEl.textContent = canPrompt
    ? 'Add the app to your home screen. It works offline.'
    : 'On iPhone, add the app from Safari in 4 steps.';
  paintSteps();
  dom.pwaStepsEl.hidden = true;
  dom.pwaInstallStepsBtn.textContent = 'Show steps';
  dom.pwaInstallCard.hidden = false;
}

function hideInstallCard() {
  if (dom.pwaInstallCard) dom.pwaInstallCard.hidden = true;
}

function onInstallClick() {
  if (!installEvent) return;
  installEvent.prompt();
  installEvent.userChoice
    .then(() => {
      installEvent = null;
      hideInstallCard();
    })
    .catch(() => {
      installEvent = null;
      hideInstallCard();
    });
}

function onStepsClick() {
  const open = dom.pwaStepsEl.hidden;
  dom.pwaStepsEl.hidden = !open;
  dom.pwaInstallStepsBtn.textContent = open ? 'Hide steps' : 'Show steps';
}

/* ---------------------------------------------------------------------------
 * The notices sit above the bottom controls dock. The dock changes height
 * when the move buttons wrap, so its real height is measured here.
 * ------------------------------------------------------------------------- */
function watchDockHeight() {
  const dock = document.querySelector('.stage-controls-dock');
  if (!dock) return;

  const paint = () => {
    // Distance from the bottom of the window to the top of the dock, plus a gap.
    const gap = Math.round(window.innerHeight - dock.getBoundingClientRect().top) + 12;
    document.documentElement.style.setProperty('--pwa-stack-bottom', `${Math.max(gap, 24)}px`);
  };

  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(paint).observe(dock);
  }
  window.addEventListener('resize', paint);
  paint();
}

/* ---------------------------------------------------------------------------
 * Offline notice
 * ------------------------------------------------------------------------- */
function paintOnlineState() {
  if (!dom.pwaOfflineBar) return;
  dom.pwaOfflineBar.hidden = window.navigator.onLine !== false;
}

/* ---------------------------------------------------------------------------
 * "New version ready" notice
 * ------------------------------------------------------------------------- */
function showUpdateNotice() {
  if (dom.pwaUpdateBar) dom.pwaUpdateBar.hidden = false;
}

function watchWorkerUpdates() {
  if (!workerRegistration) return;

  workerRegistration.addEventListener('updatefound', () => {
    const worker = workerRegistration.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      // A controller means an older version already runs this page.
      if (worker.state === 'installed' && window.navigator.serviceWorker.controller) {
        showUpdateNotice();
      }
    });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') workerRegistration.update().catch(() => {});
  });
}

function registerWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker
    .register('./sw.js')
    .then((registration) => {
      workerRegistration = registration;
      watchWorkerUpdates();
    })
    .catch(() => {
      /* Offline support is optional. The app keeps working without it. */
    });
}

/* ---------------------------------------------------------------------------
 * Entry point
 * ------------------------------------------------------------------------- */
export function initPWA() {
  paintOnlineState();
  watchDockHeight();
  window.addEventListener('online', paintOnlineState);
  window.addEventListener('offline', paintOnlineState);

  if (dom.pwaInstallCloseBtn) dom.pwaInstallCloseBtn.addEventListener('click', () => {
    rememberHintDismissed();
    hideInstallCard();
  });
  if (dom.pwaInstallBtn) dom.pwaInstallBtn.addEventListener('click', onInstallClick);
  if (dom.pwaInstallStepsBtn) dom.pwaInstallStepsBtn.addEventListener('click', onStepsClick);
  if (dom.pwaUpdateBtn) dom.pwaUpdateBtn.addEventListener('click', () => window.location.reload());

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installEvent = event;
    showInstallCard('prompt');
  });

  window.addEventListener('appinstalled', () => {
    installEvent = null;
    hideInstallCard();
  });

  // Safari on iPhone gives no install event, so the steps card is shown by hand.
  // The delay keeps it away from the scramble that runs on the first load.
  if (isIOS() && !isStandalone()) {
    setTimeout(() => showInstallCard('ios'), 3000);
  }

  registerWorker();
}
