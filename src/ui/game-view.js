import { DisposableScope } from '../core/disposable-scope.js';
import { bestScoreLabel, createHudModel, createResultModel } from './view-models.js';

const REQUIRED_IDS = Object.freeze([
  'space-canvas',
  'boot',
  'menu',
  'hud',
  'countdown',
  'countdown-value',
  'countdown-caption',
  'results',
  'result-eyebrow',
  'result-title',
  'result-score',
  'result-signals',
  'result-bonus',
  'result-best',
  'result-message',
  'notice',
  'unsupported',
  'unsupported-message',
  'app-state-label',
  'fuel-value',
  'rcs-value',
  'score-value',
  'time-value',
  'phase-label',
  'phase-caption',
  'shield-value',
  'speed-value',
  'altitude-value',
  'distance-value',
  'thrust-value',
  'fuel-bar',
  'rcs-bar',
  'progress-bar',
  'thrust-bar',
  'flight-hint',
  'best-label',
  'event-label',
  'volume-control',
  'volume-value',
  'mute-control',
  'motion-control',
  'quality-control',
  'renderer-note',
  'pause-dialog',
  'settings-dialog',
  'controls-dialog',
  'about-dialog',
]);
const MODE_LABELS = Object.freeze({
  menu: 'FLIGHT SYSTEMS READY',
  playing: 'MISSION LIVE',
  paused: 'MISSION PAUSED',
  results: 'MISSION DEBRIEF',
});
const FEEDBACK_TIMING = Object.freeze({ notice: 2800, event: 1400, resultFocus: 150 });

/** Cached DOM adapter. Layout, markup and styling stay in the approved HTML/CSS. */
export class GameView {
  constructor(document, timers = document.defaultView) {
    this.document = document;
    this.scope = new DisposableScope(timers);
    this.elements = new Map(
      REQUIRED_IDS.map((id) => {
        const element = document.getElementById(id);
        if (!element) {
          throw new Error(`Missing required game element: #${id}`);
        }
        return [id, element];
      }),
    );
    this.canvas = this.elements.get('space-canvas');
    this.dialogs = [...document.querySelectorAll('dialog')];
    this.muteButtons = [...document.querySelectorAll('[data-action="mute"]')];
    this.cameraButtons = [...document.querySelectorAll('[data-action="camera"]')];
    this.steerButtons = [...document.querySelectorAll('[data-steer]')];
    this.cancelNotice = () => {};
    this.cancelEvent = () => {};
    this.cancelFocus = () => {};
    for (const [id, label] of Object.entries({
      'fuel-bar': 'Fuel',
      'rcs-bar': 'RCS',
      'progress-bar': 'Mission progress',
      'thrust-bar': 'Engine thrust',
    })) {
      const meter = this.elements.get(id);
      meter.setAttribute('role', 'progressbar');
      meter.setAttribute('aria-label', label);
      meter.setAttribute('aria-valuemin', '0');
      meter.setAttribute('aria-valuemax', '100');
    }
  }

  text(id, value) {
    const element = this.elements.get(id);
    const next = String(value);
    if (element.textContent !== next) {
      element.textContent = next;
    }
  }

  show(id, visible) {
    this.elements.get(id).hidden = !visible;
  }

  setMode(mode) {
    this.document.body.dataset.state = mode;
    this.document.documentElement.dataset.gameState = mode;
    this.show('boot', mode === 'boot');
    this.show('menu', mode === 'menu');
    this.show('hud', ['playing', 'countdown', 'paused'].includes(mode));
    this.show('countdown', mode === 'countdown');
    this.show('results', mode === 'results');
    this.show('unsupported', mode === 'unsupported' || mode === 'recovery');
    this.text('app-state-label', MODE_LABELS[mode] ?? 'AWAITING LAUNCH');
  }

  setCountdown(value, kind) {
    this.text('countdown-value', value);
    this.text('countdown-caption', kind === 'start' ? 'PREPARE FOR LAUNCH' : 'RESUMING FLIGHT');
  }

  renderHud(run, mode, best, persistent) {
    const model = createHudModel(run, mode);
    for (const [id, value] of Object.entries(model.text)) {
      this.text(id, value);
    }
    for (const [id, value] of Object.entries(model.meters)) {
      const meter = this.elements.get(id);
      const percent = Math.min(100, Math.max(0, value));
      meter.style.setProperty('--value', `${percent}%`);
      meter.style.width = `${percent}%`;
      meter.setAttribute('aria-valuenow', String(Math.round(percent)));
    }
    this.document.body.dataset.boost = String(model.boost);
    this.document.body.dataset.damaged = String(model.damaged);
    this.text('best-label', bestScoreLabel(best, persistent));
  }

  renderResult(result, best, newBest) {
    for (const [id, value] of Object.entries(createResultModel(result, best, newBest))) {
      this.text(id, value);
    }
    this.cancelFocus();
    this.cancelFocus = this.scope.timeout(() => {
      if (!this.elements.get('results').hidden) {
        this.elements.get('results').querySelector('[data-action="restart"]').focus();
      }
    }, FEEDBACK_TIMING.resultFocus);
  }

  renderSettings(settings) {
    for (const button of this.muteButtons) {
      const label = settings.muted ? 'Enable sound' : 'Mute sound';
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(settings.muted));
      button.dataset.muted = String(settings.muted);
      button.title = `${label} (M)`;
    }
    this.elements.get('mute-control').checked = settings.muted;
    this.elements.get('motion-control').checked = settings.reducedMotion;
    this.elements.get('quality-control').value = settings.quality;
    this.elements.get('volume-control').value = Math.round(settings.volume * 100);
    this.text('volume-value', `${Math.round(settings.volume * 100)}%`);
    this.document.documentElement.dataset.reducedMotion = String(settings.reducedMotion);
    this.document.body.classList.toggle('reduced-motion', settings.reducedMotion);
  }

  setRenderer(type) {
    this.document.documentElement.dataset.renderer = type;
    this.text(
      'renderer-note',
      type === 'webgl'
        ? 'Rendering with Three.js / WebGL 2.'
        : 'Rendering with the Canvas 3D compatibility engine. The full mission remains playable.',
    );
  }

  replaceCanvas(oldCanvas) {
    const next = oldCanvas.cloneNode(false);
    oldCanvas.replaceWith(next);
    this.canvas = next;
    this.elements.set('space-canvas', next);
    return next;
  }

  renderInput(input) {
    for (const button of this.steerButtons) {
      button.classList.toggle('is-pressed', Boolean(input[button.dataset.steer]));
    }
  }

  setCamera(mode) {
    for (const button of this.cameraButtons) {
      button.setAttribute('aria-pressed', String(mode === 'wide'));
    }
  }

  notify(message) {
    this.cancelNotice();
    this.text('notice', message);
    this.show('notice', true);
    this.cancelNotice = this.scope.timeout(
      () => this.show('notice', false),
      FEEDBACK_TIMING.notice,
    );
  }

  event(message, kind = 'normal') {
    this.cancelEvent();
    const label = this.elements.get('event-label');
    this.text('event-label', message);
    label.dataset.kind = kind;
    label.classList.add('is-visible');
    this.cancelEvent = this.scope.timeout(
      () => label.classList.remove('is-visible'),
      FEEDBACK_TIMING.event,
    );
  }

  clearFeedback() {
    this.cancelEvent();
    this.cancelNotice();
    this.cancelFocus();
    this.text('event-label', '');
    this.elements.get('event-label').classList.remove('is-visible');
    this.show('notice', false);
  }

  get dialogId() {
    return this.dialogs.find((dialog) => dialog.open)?.id ?? null;
  }

  openDialog(id) {
    this.closeDialogs();
    this.elements.get(id).showModal();
  }

  closeDialogs() {
    for (const dialog of this.dialogs) {
      if (dialog.open) {
        dialog.close();
      }
    }
  }

  focusFlight() {
    this.canvas.focus({ preventScroll: true });
  }

  focusPlay() {
    this.elements.get('menu').querySelector('[data-action="play"]').focus();
  }

  bind({ onAction, onSetting, onDialogCancel }) {
    this.scope.listen(this.document, 'click', (event) => {
      const button = event.target?.closest?.('[data-action]');
      if (button) {
        onAction(button.dataset.action, button.closest('dialog')?.id ?? null);
      }
    });
    for (const dialog of this.dialogs) {
      this.scope.listen(dialog, 'cancel', (event) => {
        event.preventDefault();
        onDialogCancel(dialog.id);
      });
    }
    this.scope.listen(this.elements.get('volume-control'), 'input', (event) =>
      onSetting({ volume: Number(event.target.value) / 100 }),
    );
    this.scope.listen(this.elements.get('mute-control'), 'change', (event) =>
      onSetting({ muted: event.target.checked }),
    );
    this.scope.listen(this.elements.get('motion-control'), 'change', (event) =>
      onSetting({ reducedMotion: event.target.checked }),
    );
    this.scope.listen(this.elements.get('quality-control'), 'change', (event) =>
      onSetting({ quality: event.target.value }),
    );
  }

  dispose() {
    this.closeDialogs();
    this.scope.dispose();
  }
}
