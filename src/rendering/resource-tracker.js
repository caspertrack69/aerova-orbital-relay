/** Owns disposable GPU/geometry objects for one renderer instance. */
export class ResourceTracker {
  #resources = new Set();
  #disposed = false;

  get size() {
    return this.#resources.size;
  }

  /** @template {{dispose: () => void}} T @param {T} resource @returns {T} */
  track(resource) {
    if (this.#disposed) {
      throw new Error('Cannot register resources on a disposed renderer.');
    }
    if (!resource || typeof resource.dispose !== 'function') {
      throw new TypeError('Renderer resources must expose dispose().');
    }
    this.#resources.add(resource);
    return resource;
  }

  /** Dispose each unique resource once, even if another resource fails to clean up. */
  dispose() {
    if (this.#disposed) {
      return;
    }
    this.#disposed = true;
    const errors = [];
    for (const resource of this.#resources) {
      try {
        resource.dispose();
      } catch (error) {
        errors.push(error);
      }
    }
    this.#resources.clear();
    if (errors.length) {
      throw new AggregateError(errors, 'Some renderer resources could not be disposed.');
    }
  }
}
