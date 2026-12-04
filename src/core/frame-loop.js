/**
 * One cancellable requestAnimationFrame chain. Simulation time is not owned here.
 * The scheduler is injected so start/stop/race behavior can be tested without a DOM.
 */
export class FrameLoop {
  constructor({ requestFrame, cancelFrame, onFrame, onError }) {
    this.requestFrame = requestFrame;
    this.cancelFrame = cancelFrame;
    this.onFrame = onFrame;
    this.onError = onError;
    this.running = false;
    this.handle = null;
    this.previousTime = null;
    this.generation = 0;
  }

  start() {
    if (this.running) {
      return;
    }
    this.running = true;
    this.previousTime = null;
    const generation = ++this.generation;
    const frame = (now) => {
      if (!this.running || generation !== this.generation) {
        return;
      }
      this.handle = null;
      const delta = this.previousTime === null ? 0 : Math.max(0, (now - this.previousTime) / 1000);
      this.previousTime = now;
      try {
        this.onFrame(Number.isFinite(delta) ? delta : 0, now);
      } catch (error) {
        this.stop();
        this.onError(error);
        return;
      }
      if (this.running && generation === this.generation) {
        this.handle = this.requestFrame(frame);
      }
    };
    this.handle = this.requestFrame(frame);
  }

  stop() {
    this.running = false;
    this.generation += 1;
    if (this.handle !== null) {
      this.cancelFrame(this.handle);
    }
    this.handle = null;
    this.previousTime = null;
  }
}
