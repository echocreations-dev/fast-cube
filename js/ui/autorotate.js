/**
 * Automatic camera rotation toggle.
 */
import { state } from '../core/state.js';
import { dom } from '../core/dom.js';
import { controls } from '../scene/stage.js';
import { saveSettings } from '../core/storage.js';

export function setAutoRotate(enabled) {
  state.autoRotate = enabled;
  controls.autoRotate = enabled;
  dom.btnAutoRotate.classList.toggle('toggle-active', enabled);
  dom.btnAutoRotate.setAttribute('aria-pressed', enabled ? 'true' : 'false');
  saveSettings();
}
