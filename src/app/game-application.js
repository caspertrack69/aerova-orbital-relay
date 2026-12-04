import { AudioEngine } from '../audio/audio-engine.js';
import { DisposableScope } from '../core/disposable-scope.js';
import { FrameDiagnostics } from '../core/frame-diagnostics.js';
import { FrameLoop } from '../core/frame-loop.js';
import { CONFIG } from '../game/index.js';
import { FlightInput } from '../input/flight-input.js';
import { Preferences, SafeStorage, defaultSettings } from '../persistence/preferences.js';
import { createRenderer } from '../rendering/create-renderer.js';
import { GameView } from '../ui/game-view.js';
import { GameSession, SESSION_TIMING } from './game-session.js';

const HUD_INTERVAL = 0.075;
const MODAL_ACTIONS = new Set(['settings', 'controls', 'about']);
const SILENT_ACTIONS = new Set(['play', 'restart', 'resume', 'mute']);
const DEFAULT_ADAPTERS = Object.freeze({
  createView: (document, host) => new GameView(document, host),
  createAudio: (settings) => new AudioEngine(settings),
  createInput: (options) => new FlightInput(options),
  createRenderer,
});

/**
 * Composition root. Owns adapter lifetimes and translates model events to effects.
 * The session owns game state; adapters own their browser-specific resources.
 */
export class GameApplication {
  constructor({ document, host = document.defaultView, logger = console, adapters = {} }) {
    this.document = document;
    this.host = host;
    this.logger = logger;
    this.adapters = { ...DEFAULT_ADAPTERS, ...adapters };
    this.scope = new DisposableScope(host);
    this.session = new GameSession();
    this.diagnostics = new FrameDiagnostics();
    try {
      this.view = this.adapters.createView(document, host);
      this.scope.add(() => this.view.dispose());
      this.preferences = new Preferences({
        storage: new SafeStorage(() => host.localStorage),
        defaults: defaultSettings(
          host.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
        ),
        courseVersion: CONFIG.courseVersion,
        maximumScore: CONFIG.maxScore,
      });
      this.audio = this.adapters.createAudio(this.preferences.settings);
      this.scope.add(() => this.audio.dispose());
      this.renderer = null;
      this.rendererType = null;
      this.cameraMode = 'chase';
      this.returnToPause = false;
      this.audioGeneration = 0;
      this.hudElapsed = 0;
      this.started = false;
      this.disposed = false;

      this.input = this.adapters.createInput({
        host,
        buttons: this.view.steerButtons,
        getMode: () => this.session.mode,
        getDialogId: () => this.view.dialogId,
        onCommand: (action) => this.handleAction(action),
        onChange: (value) => this.view.renderInput(value),
        onInput: () => this.diagnostics.markInput(host.performance.now()),
      });
      this.scope.add(() => this.input.dispose());
      this.loop = new FrameLoop({
        requestFrame: (callback) => host.requestAnimationFrame(callback),
        cancelFrame: (handle) => host.cancelAnimationFrame(handle),
        onFrame: (delta, now) => this.frame(delta, now),
        onError: (error) => this.fail(error),
      });
      this.scope.add(() => this.loop.stop());
    } catch (error) {
      // A factory only transfers ownership after returning successfully.
      this.disposed = true;
      this.session.dispose();
      const cleanupErrors = this.scope.dispose();
      if (cleanupErrors.length) {
        this.logger.warn('AEROVA resource cleanup warnings:', cleanupErrors);
      }
      throw error;
    }
  }

  start() {
    if (this.started || this.disposed) {
      return;
    }
    this.started = true;
    try {
      this.view.bind({
        onAction: (action) => this.handleAction(action),
        onSetting: (patch) => this.updateSettings(patch),
        onDialogCancel: (id) => (id === 'pause-dialog' ? this.resume() : this.closeModal()),
      });
      this.bindLifecycle();
      this.view.renderSettings(this.preferences.settings);
      this.view.setMode('boot');
      this.installDiagnostics();
    } catch (error) {
      // An incomplete UI cannot safely present the graphics fallback.
      this.dispose();
      throw error;
    }

    try {
      const result = this.adapters.createRenderer(this.view.canvas, {
        onContextLost: () => this.fail(new Error('Graphics context lost'), true),
        onContextRestored: () => {
          if (!this.disposed) {
            this.view.notify('Graphics restored. Reload to start a fresh flight.');
          }
        },
        replaceCanvas: (canvas) => this.view.replaceCanvas(canvas),
      });
      this.renderer = result.renderer;
      this.rendererType = result.type;
      this.scope.add(() => this.renderer.dispose());
      this.renderer.setQuality(this.preferences.settings.quality);
      this.view.setRenderer(result.type);
      if (result.fallbackCause) {
        this.logger.warn(
          'AEROVA switched to Canvas after graphics initialization failed.',
          result.fallbackCause,
        );
      }

      // Dynamic viewport dimensions may settle after window.resize fires.
      if (this.host.ResizeObserver) {
        const observer = new this.host.ResizeObserver(() => this.renderer.resize());
        this.scope.add(() => observer.disconnect());
        observer.observe(this.view.canvas);
      }
      this.session.ready();
      this.syncMode();
      this.refreshHud();
      if (!this.document.hidden) {
        this.loop.start();
      }
    } catch (error) {
      this.fail(error);
    }
  }

  bindLifecycle() {
    this.scope.listen(this.host, 'blur', () => this.pause());
    this.scope.listen(this.host, 'resize', () => this.renderer?.resize());
    this.scope.listen(this.document, 'visibilitychange', () => {
      if (this.document.hidden) {
        this.pause();
        this.audio.setPaused(true);
        this.loop.stop();
      } else if (!['unsupported', 'recovery', 'disposed'].includes(this.session.mode)) {
        this.loop.start();
      }
    });
    this.scope.listen(this.host, 'pagehide', (event) => {
      if (event.persisted) {
        this.pause();
        this.audio.setPaused(true);
        this.loop.stop();
      } else {
        this.dispose();
      }
    });
    this.scope.listen(this.host, 'pageshow', (event) => {
      if (
        event.persisted &&
        !this.disposed &&
        !this.document.hidden &&
        !['unsupported', 'recovery'].includes(this.session.mode)
      ) {
        this.loop.start();
      }
    });
  }

  syncMode() {
    this.view.setMode(this.session.mode);
  }

  refreshHud() {
    this.view.renderHud(
      this.session.run,
      this.session.mode,
      this.preferences.best,
      this.preferences.storage.available,
    );
  }

  begin() {
    if (!this.session.begin()) {
      return;
    }
    this.view.closeDialogs();
    this.returnToPause = false;
    this.input.clear();
    this.view.clearFeedback();
    this.diagnostics.reset();
    this.audio.resetForRun();
    this.audio.setPaused(false);
    this.view.setCountdown(this.session.countdownValue, this.session.countdownKind);
    this.syncMode();
    this.refreshHud();
    this.view.focusFlight();
    void this.unlockSound('countdown', 'countdown');
  }

  pause(showDialog = true) {
    this.input.clear();
    if (!this.session.pause()) {
      return;
    }
    this.audioGeneration += 1;
    this.audio.setPaused(true);
    this.syncMode();
    this.refreshHud();
    if (showDialog) {
      this.view.openDialog('pause-dialog');
    }
  }

  resume() {
    if (!this.session.resume()) {
      return;
    }
    this.view.closeDialogs();
    this.returnToPause = false;
    this.input.clear();
    this.audio.setPaused(false);
    this.view.setCountdown(this.session.countdownValue, this.session.countdownKind);
    this.syncMode();
    this.view.focusFlight();
    void this.unlockSound('countdown', 'countdown');
  }

  quit() {
    if (!this.session.quit()) {
      return;
    }
    this.audioGeneration += 1;
    this.audio.setPaused(true);
    this.view.closeDialogs();
    this.view.clearFeedback();
    this.returnToPause = false;
    this.input.clear();
    this.syncMode();
    this.refreshHud();
    this.view.focusPlay();
  }

  openModal(action) {
    this.returnToPause = this.session.active || this.session.mode === 'paused';
    if (this.session.active) {
      this.pause(false);
    }
    this.view.openDialog(`${action}-dialog`);
  }

  closeModal() {
    this.view.closeDialogs();
    if (this.returnToPause && this.session.mode === 'paused') {
      this.view.openDialog('pause-dialog');
    }
    this.returnToPause = false;
  }

  handleAction(action) {
    if (this.disposed) {
      return;
    }
    if (!SILENT_ACTIONS.has(action)) {
      this.audio.cue('ui');
    }
    if (MODAL_ACTIONS.has(action)) {
      this.openModal(action);
      return;
    }
    switch (action) {
      case 'play':
      case 'restart':
        this.begin();
        break;
      case 'resume':
        this.resume();
        break;
      case 'pause':
        this.pause();
        break;
      case 'quit':
        this.quit();
        break;
      case 'close-dialog':
        this.closeModal();
        break;
      case 'mute':
        this.updateSettings({ muted: !this.preferences.settings.muted });
        break;
      case 'camera':
        this.cameraMode = this.cameraMode === 'chase' ? 'wide' : 'chase';
        this.view.setCamera(this.cameraMode);
        this.view.notify(this.cameraMode === 'wide' ? 'Wide flight camera' : 'Chase flight camera');
        break;
      case 'fullscreen':
        void this.toggleFullscreen();
        break;
      case 'reload':
        this.host.location.reload();
        break;
      default:
        break;
    }
  }

  updateSettings(patch) {
    const previous = this.preferences.settings;
    const settings = this.preferences.updateSettings(patch);
    this.audio.setVolume(settings.volume);
    this.audio.setMuted(settings.muted);
    if (previous.muted && !settings.muted) {
      void this.unlockSound();
    }
    if (previous.quality !== settings.quality) {
      this.renderer?.setQuality(settings.quality);
    }
    this.view.renderSettings(settings);
    this.refreshHud();
  }

  /** A late audio-resume promise cannot play a cue in a newer or closed mission. */
  async unlockSound(cue = null, expectedMode = null) {
    const generation = ++this.audioGeneration;
    try {
      const ready = await this.audio.unlock();
      if (
        this.disposed ||
        generation !== this.audioGeneration ||
        (expectedMode && this.session.mode !== expectedMode)
      ) {
        return;
      }
      if (ready && cue) {
        this.audio.cue(cue);
      } else if (!ready && !this.preferences.settings.muted) {
        this.view.notify('Sound is unavailable. You can still fly.');
      }
    } catch (error) {
      if (!this.disposed && generation === this.audioGeneration) {
        this.logger.warn('AEROVA audio is unavailable.', error);
        if (!this.preferences.settings.muted) {
          this.view.notify('Sound is unavailable. You can still fly.');
        }
      }
    }
  }

  async toggleFullscreen() {
    try {
      if (this.document.fullscreenElement) {
        await this.document.exitFullscreen();
      } else if (this.document.documentElement.requestFullscreen) {
        await this.document.documentElement.requestFullscreen();
      } else {
        this.view.notify('Fullscreen is unavailable on this device.');
      }
    } catch {
      if (!this.disposed) {
        this.view.notify('Fullscreen is not available. The game still works in this window.');
      }
    }
  }

  handleEvents(events) {
    for (const event of events) {
      switch (event.type) {
        case 'suspended':
          this.audioGeneration += 1;
          this.input.clear();
          this.audio.setPaused(true);
          this.view.openDialog('pause-dialog');
          break;
        case 'countdown':
          this.view.setCountdown(event.value, this.session.countdownKind);
          this.audio.cue('countdown');
          break;
        case 'started':
          this.input.clear();
          if (event.kind === 'start') {
            this.audio.cue('launch');
          }
          break;
        case 'pickup':
          this.audio.cue('pickup');
          this.renderer.burst('pickup', event.x, event.y);
          this.view.event(`+${CONFIG.scorePerGate}  SIGNAL CAPTURED`, 'success');
          break;
        case 'damage':
          this.audio.cue('damage');
          this.renderer.burst('damage', event.x, event.y);
          this.view.event(
            event.shield === 1 ? 'LAST SHIELD — FLY CAREFULLY' : 'SHIELD IMPACT',
            'danger',
          );
          if (event.shield === 1) {
            this.audio.cue('warning');
          }
          break;
        case 'phase':
          this.audio.cue('phase');
          this.view.event(
            event.phase === 'orbit' ? 'EARTH ORBIT ESTABLISHED' : 'LUNAR APPROACH',
            'success',
          );
          break;
        case 'finish':
        case 'fail':
          this.finish();
          break;
        default:
          break;
      }
    }
  }

  finish() {
    this.audioGeneration += 1;
    this.input.clear();
    const result = this.session.result;
    const newBest = this.preferences.recordScore(result.score);
    this.view.renderResult(result, this.preferences.best, newBest);
    // Stop engine feedback immediately; keep the result chord audible.
    this.audio.update({ active: false, mode: 'results' });
    this.audio.cue(result.outcome === 'completed' ? 'finish' : 'fail');
    this.refreshHud();
    this.logger.info(
      'AEROVA flight report',
      JSON.stringify({
        renderer: this.rendererType,
        outcome: result.outcome,
        score: result.score,
        collected: result.collected,
        activeSeconds: result.elapsed,
        quality: this.preferences.settings.quality,
        viewport: {
          width: this.host.innerWidth,
          height: this.host.innerHeight,
          dpr: this.host.devicePixelRatio,
        },
        frameTiming: this.diagnostics.snapshot(),
        graphics: this.renderer.getStats(),
        audio: this.audio.getStats(),
      }),
    );
  }

  frame(rawDelta, now) {
    if (this.disposed || this.document.hidden) {
      return;
    }
    const previousMode = this.session.mode;
    if (previousMode === 'playing') {
      this.diagnostics.record(rawDelta * 1000, now);
    }
    this.handleEvents(this.session.tick(rawDelta, this.input.value));
    if (previousMode !== this.session.mode) {
      this.syncMode();
    }
    const { run, mode, visualTime } = this.session;
    const delta = Math.min(rawDelta, SESSION_TIMING.maxFrameDelta);
    this.audio.update(
      {
        mode,
        elapsed: run.elapsed,
        boost: run.boost,
        active: mode === 'playing',
        throttle: run.elapsed < CONFIG.launchDuration || run.boost ? 1 : 0.64,
      },
      delta,
    );
    this.renderer.update(
      {
        mode,
        elapsed: run.elapsed,
        visualTime,
        x: run.x,
        y: run.y,
        vx: run.vx,
        vy: run.vy,
        boost: run.boost,
        reducedMotion: this.preferences.settings.reducedMotion,
        cameraMode: this.cameraMode,
        shield: run.shield,
        hitFlash: run.hitFlash,
      },
      delta,
      run.entities,
    );
    this.hudElapsed += delta;
    if (this.hudElapsed >= HUD_INTERVAL || previousMode !== mode) {
      this.hudElapsed = 0;
      this.refreshHud();
    }
  }

  fail(error, recoverable = false) {
    if (this.disposed) {
      return;
    }
    this.loop.stop();
    this.audioGeneration += 1;
    this.input.clear();
    this.audio.setPaused(true);
    this.session.failGraphics(recoverable);
    this.view.closeDialogs();
    this.syncMode();
    this.view.text(
      'unsupported-message',
      recoverable
        ? 'The graphics connection was interrupted. Reload to start a fresh flight.'
        : 'The graphics renderer could not start. Reload or try another browser.',
    );
    this.logger.error('AEROVA graphics:', error);
  }

  installDiagnostics() {
    const diagnostics = Object.freeze({
      version: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'development',
      status: () =>
        Object.freeze({
          ...this.session.status(),
          renderer: this.rendererType,
          storage: this.preferences.storage.available,
          settings: this.preferences.settings,
          graphics: Object.freeze(this.renderer?.getStats() ?? {}),
          audio: Object.freeze(this.audio.getStats()),
          frameSamples: this.diagnostics.count,
          inputToFrame: this.diagnostics.inputToFrame,
        }),
      performance: () => this.diagnostics.snapshot(),
    });
    Object.defineProperty(this.host, 'AEROVA', {
      value: diagnostics,
      writable: false,
      configurable: true,
    });
    this.scope.add(() => {
      if (this.host.AEROVA === diagnostics) {
        delete this.host.AEROVA;
      }
    });
  }

  dispose() {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.audioGeneration += 1;
    this.loop.stop();
    this.session.dispose();
    const errors = this.scope.dispose();
    if (errors.length) {
      this.logger.warn('AEROVA resource cleanup warnings:', errors);
    }
  }
}

const mountedApplications = new WeakMap();

/** Repeated mounting on one document reuses the owner; disposal releases it. */
export function mountApplication(
  document,
  host = document.defaultView,
  { logger = console, adapters = {} } = {},
) {
  const previous = mountedApplications.get(document);
  if (previous && !previous.disposed) {
    return previous;
  }
  const application = new GameApplication({ document, host, logger, adapters });
  mountedApplications.set(document, application);
  application.scope.add(() => {
    if (mountedApplications.get(document) === application) {
      mountedApplications.delete(document);
    }
  });
  try {
    application.start();
    return application;
  } catch (error) {
    application.dispose();
    throw error;
  }
}
