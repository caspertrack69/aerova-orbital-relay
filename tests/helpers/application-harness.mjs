import { mock } from 'node:test';
import { GameApplication } from '../../src/app/game-application.js';

/**
 * Explicit controller unit ports. These record adapter outputs; they do not
 * emulate a DOM, render pixels, synthesize audio, or claim browser coverage.
 */
class TrackedEventTarget extends EventTarget {
  listeners = new Map();

  addEventListener(type, listener, options) {
    super.addEventListener(type, listener, options);
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type).add(listener);
  }

  removeEventListener(type, listener, options) {
    super.removeEventListener(type, listener, options);
    this.listeners.get(type)?.delete(listener);
  }

  get listenerCount() {
    return [...this.listeners.values()].reduce((count, listeners) => count + listeners.size, 0);
  }
}

function createFrameScheduler() {
  let now = 0;
  let nextHandle = 0;
  const pending = new Map();
  return {
    get now() {
      return now;
    },
    get pendingCount() {
      return pending.size;
    },
    request: mock.fn((callback) => {
      const handle = ++nextHandle;
      pending.set(handle, callback);
      return handle;
    }),
    cancel: mock.fn((handle) => pending.delete(handle)),
    peek: () => pending.values().next().value,
    elapse(milliseconds) {
      now += milliseconds;
    },
    step(milliseconds = 0) {
      now += milliseconds;
      const callbacks = [...pending.values()];
      pending.clear();
      for (const callback of callbacks) {
        callback(now);
      }
    },
    frames(count, milliseconds = 50) {
      for (let frame = 0; frame < count; frame += 1) {
        this.step(milliseconds);
      }
    },
  };
}

function deferred() {
  let resolve;
  const promise = new Promise((complete) => {
    resolve = complete;
  });
  return { promise, resolve };
}

function createApplicationSurface() {
  const scheduler = createFrameScheduler();
  const observers = [];
  const storage = new Map();
  const host = new TrackedEventTarget();
  Object.assign(host, {
    innerWidth: 1366,
    innerHeight: 768,
    devicePixelRatio: 1,
    performance: { now: () => scheduler.now },
    requestAnimationFrame: scheduler.request,
    cancelAnimationFrame: scheduler.cancel,
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    ResizeObserver: class {
      constructor(callback) {
        this.callback = callback;
        this.observe = mock.fn();
        this.disconnect = mock.fn();
        observers.push(this);
      }
    },
  });
  const document = new TrackedEventTarget();
  document.defaultView = host;
  document.hidden = false;
  return { document, host, scheduler, observers };
}

export function createApplicationPorts({
  surface = createApplicationSurface(),
  rendererError = null,
  rendererDisposeError = null,
  deferAudioUnlock = false,
} = {}) {
  const { document, host, scheduler, observers } = surface;
  const view = {
    canvas: { id: 'unit-test-canvas' },
    steerButtons: [],
    dialogId: null,
    mode: null,
    bind: mock.fn((bindings) => {
      view.bindings = bindings;
    }),
    setMode: mock.fn((mode) => {
      view.mode = mode;
    }),
    openDialog: mock.fn((id) => {
      view.dialogId = id;
    }),
    closeDialogs: mock.fn(() => {
      view.dialogId = null;
    }),
    dispose: mock.fn(() => {
      view.bindings = null;
    }),
    replaceCanvas: mock.fn(() => {
      view.canvas = { id: 'unit-test-replacement-canvas' };
      return view.canvas;
    }),
    renderSettings: mock.fn(),
    renderInput: mock.fn(),
    renderHud: mock.fn(),
    renderResult: mock.fn(),
    setRenderer: mock.fn(),
    clearFeedback: mock.fn(),
    setCountdown: mock.fn(),
    focusFlight: mock.fn(),
    focusPlay: mock.fn(),
    setCamera: mock.fn(),
    notify: mock.fn(),
    text: mock.fn(),
    event: mock.fn(),
  };
  const pendingUnlocks = [];
  const audio = {
    unlock: mock.fn(() => {
      if (!deferAudioUnlock) {
        return Promise.resolve(true);
      }
      const pending = deferred();
      pendingUnlocks.push(pending);
      return pending.promise;
    }),
    cue: mock.fn(),
    resetForRun: mock.fn(),
    setPaused: mock.fn(),
    setVolume: mock.fn(),
    setMuted: mock.fn(),
    update: mock.fn(),
    getStats: () => ({}),
    dispose: mock.fn(),
  };
  const renderer = {
    setQuality: mock.fn(),
    resize: mock.fn(),
    update: mock.fn(),
    burst: mock.fn(),
    getStats: () => ({}),
    dispose: mock.fn(() => {
      if (rendererDisposeError) {
        throw rendererDisposeError;
      }
    }),
  };
  const input = {
    value: { left: false, right: false, up: false, down: false, boost: false },
    clear: mock.fn(),
    dispose: mock.fn(),
  };
  const logger = { info: mock.fn(), warn: mock.fn(), error: mock.fn() };
  const adapters = {
    createView: mock.fn(() => view),
    createAudio: mock.fn(() => audio),
    createInput: mock.fn(() => input),
    createRenderer: mock.fn((canvas) => {
      if (rendererError) {
        throw rendererError;
      }
      return { renderer, type: 'software', canvas };
    }),
  };
  return {
    document,
    host,
    scheduler,
    view,
    audio,
    renderer,
    input,
    logger,
    adapters,
    observers,
    pendingUnlocks,
    setHidden(hidden) {
      document.hidden = hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    },
  };
}

export function createApplicationHarness(options) {
  const ports = createApplicationPorts(options);
  const { document, host, logger, adapters } = ports;
  const application = new GameApplication({ document, host, logger, adapters });
  return { application, ...ports };
}
