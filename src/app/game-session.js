import { CONFIG, advance, createRun, snapshot } from '../game/index.js';

export const SESSION_TIMING = Object.freeze({
  fixedStep: 1 / 60,
  maxStepsPerFrame: 6,
  maxFrameDelta: 0.1,
  suspensionThreshold: 0.6,
  launchCountdown: 3,
  resumeCountdown: 1,
});

const TRANSITIONS = Object.freeze({
  boot: ['menu', 'unsupported', 'disposed'],
  menu: ['countdown', 'recovery', 'unsupported', 'disposed'],
  countdown: ['playing', 'paused', 'menu', 'recovery', 'unsupported', 'disposed'],
  playing: ['paused', 'results', 'menu', 'recovery', 'unsupported', 'disposed'],
  paused: ['countdown', 'menu', 'recovery', 'unsupported', 'disposed'],
  results: ['countdown', 'menu', 'recovery', 'unsupported', 'disposed'],
  recovery: ['unsupported', 'disposed'],
  unsupported: ['disposed'],
  disposed: [],
});

/**
 * Application state machine and fixed-step scheduling. No DOM, graphics, audio,
 * storage, wall-clock timers or browser globals belong in this module.
 */
export class GameSession {
  constructor() {
    this.mode = 'boot';
    this.run = createRun();
    this.result = null;
    this.visualTime = 0;
    this.accumulator = 0;
    this.countdownRemaining = SESSION_TIMING.launchCountdown;
    this.countdownKind = 'start';
    this.countdownValue = SESSION_TIMING.launchCountdown;
  }

  get active() {
    return this.mode === 'playing' || this.mode === 'countdown';
  }

  transition(next) {
    if (this.mode === next) {
      return;
    }
    if (!TRANSITIONS[this.mode].includes(next)) {
      throw new Error(`Invalid game transition: ${this.mode} -> ${next}`);
    }
    this.mode = next;
  }

  ready() {
    if (this.mode !== 'boot') {
      return false;
    }
    this.transition('menu');
    return true;
  }

  begin() {
    if (!['menu', 'paused', 'results'].includes(this.mode)) {
      return false;
    }
    this.run = createRun();
    this.result = null;
    this.countdownKind = 'start';
    this.startCountdown(SESSION_TIMING.launchCountdown);
    return true;
  }

  startCountdown(seconds) {
    this.accumulator = 0;
    this.countdownRemaining = seconds;
    this.countdownValue = Math.ceil(seconds);
    this.transition('countdown');
  }

  pause() {
    if (!this.active) {
      return false;
    }
    if (this.mode === 'playing') {
      this.countdownKind = 'resume';
    }
    this.accumulator = 0;
    this.transition('paused');
    return true;
  }

  resume() {
    if (this.mode !== 'paused') {
      return false;
    }
    this.startCountdown(
      this.countdownKind === 'start'
        ? SESSION_TIMING.launchCountdown
        : SESSION_TIMING.resumeCountdown,
    );
    return true;
  }

  quit() {
    if (!['menu', 'countdown', 'playing', 'paused', 'results'].includes(this.mode)) {
      return false;
    }
    this.run = createRun();
    this.result = null;
    this.accumulator = 0;
    this.transition('menu');
    return true;
  }

  failGraphics(recoverable = false) {
    if (this.mode === 'disposed' || this.mode === 'unsupported') {
      return;
    }
    this.accumulator = 0;
    this.transition(recoverable && this.mode !== 'boot' ? 'recovery' : 'unsupported');
  }

  /**
   * Advance by one observed frame interval, returning presentation events.
   * A long foreground stall pauses instead of fast-forwarding through hazards.
   * @param {number} rawDelta Seconds measured by the RAF driver.
   * @param {import('../game/types.js').FlightInput} input
   */
  tick(rawDelta, input) {
    const events = [];
    if (
      !Number.isFinite(rawDelta) ||
      rawDelta < 0 ||
      ['disposed', 'recovery', 'unsupported'].includes(this.mode)
    ) {
      return events;
    }
    if (rawDelta > SESSION_TIMING.suspensionThreshold && this.active) {
      this.pause();
      return [{ type: 'suspended' }];
    }
    const delta = Math.min(rawDelta, SESSION_TIMING.maxFrameDelta);
    if (this.mode !== 'paused') {
      this.visualTime += delta;
    }

    if (this.mode === 'countdown') {
      this.countdownRemaining -= delta;
      const value = Math.max(1, Math.ceil(this.countdownRemaining));
      if (value !== this.countdownValue) {
        this.countdownValue = value;
        events.push({ type: 'countdown', value });
      }
      if (this.countdownRemaining <= 0) {
        this.accumulator = 0;
        this.transition('playing');
        events.push({ type: 'started', kind: this.countdownKind });
      }
    }

    if (this.mode === 'playing') {
      this.accumulator += delta;
      let steps = 0;
      while (
        this.accumulator >= SESSION_TIMING.fixedStep &&
        steps < SESSION_TIMING.maxStepsPerFrame &&
        this.mode === 'playing'
      ) {
        events.push(...advance(this.run, SESSION_TIMING.fixedStep, input));
        this.accumulator -= SESSION_TIMING.fixedStep;
        steps += 1;
        if (this.run.outcome) {
          this.result = snapshot(this.run);
          this.transition('results');
        }
      }
      if (steps === SESSION_TIMING.maxStepsPerFrame) {
        this.accumulator = 0;
      }
    }
    return events;
  }

  dispose() {
    if (this.mode !== 'disposed') {
      this.transition('disposed');
    }
    this.accumulator = 0;
  }

  /** A stable scalar snapshot; the live entity array is never exposed publicly. */
  status() {
    const { elapsed, phase, score, collected, shield, fuel, rcs, x, y } = this.run;
    return Object.freeze({
      mode: this.mode,
      elapsed,
      phase,
      score,
      collected,
      shield,
      fuel,
      rcs,
      x,
      y,
      result: this.result,
      duration: CONFIG.duration,
    });
  }
}
