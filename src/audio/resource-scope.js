/**
 * Owns every node immediately after allocation, including partially built graphs.
 * Cleanup is idempotent and safe when a device has already stopped a source.
 */
export class AudioResourceScope {
  constructor() {
    this.nodes = new Set();
    this.sources = new Set();
    this.disposed = false;
  }

  own(node) {
    this.nodes.add(node);
    return node;
  }

  source(node) {
    this.sources.add(node);
    return this.own(node);
  }

  dispose(stopSources = true) {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const source of this.sources) {
      try {
        source.onended = null;
      } catch {
        /* The device may be gone. */
      }
      if (stopSources) {
        try {
          source.stop();
        } catch {
          /* A source may not have started. */
        }
      }
    }
    for (const node of this.nodes) {
      try {
        node.disconnect();
      } catch {
        /* Cleanup must not affect gameplay. */
      }
    }
    this.sources.clear();
    this.nodes.clear();
  }
}
