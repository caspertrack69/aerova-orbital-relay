/** Owns browser subscriptions and timers, with idempotent, best-effort cleanup. */
export class DisposableScope {
  constructor(timers = globalThis) {
    this.timers = timers;
    this.disposed = false;
    this.cleanups = new Set();
  }

  add(cleanup) {
    if (this.disposed) {
      cleanup();
      return () => {};
    }
    const release = () => {
      if (this.cleanups.delete(release)) {
        cleanup();
      }
    };
    this.cleanups.add(release);
    return release;
  }

  listen(target, type, listener, options) {
    if (this.disposed) {
      return () => {};
    }
    target.addEventListener(type, listener, options);
    return this.add(() => target.removeEventListener(type, listener, options));
  }

  timeout(callback, delay) {
    if (this.disposed) {
      return () => {};
    }
    const handle = this.timers.setTimeout(() => {
      cancel();
      if (!this.disposed) {
        callback();
      }
    }, delay);
    const cancel = this.add(() => this.timers.clearTimeout(handle));
    return cancel;
  }

  /** All disposers run even when one resource fails to close. */
  dispose() {
    if (this.disposed) {
      return [];
    }
    this.disposed = true;
    const errors = [];
    for (const cleanup of [...this.cleanups].reverse()) {
      try {
        cleanup();
      } catch (error) {
        errors.push(error);
      }
    }
    return errors;
  }
}
