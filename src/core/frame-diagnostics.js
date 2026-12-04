/** Bounded diagnostics. Raw RAF intervals are sampled before simulation clamping. */
export class FrameDiagnostics {
  constructor(capacity = 6000) {
    this.samples = new Float64Array(capacity);
    this.reset();
  }

  reset() {
    this.count = 0;
    this.cursor = 0;
    this.inputTime = null;
    this.inputToFrame = null;
  }

  markInput(timestamp) {
    this.inputTime = timestamp;
  }

  record(milliseconds, now) {
    if (Number.isFinite(milliseconds) && milliseconds > 0) {
      this.samples[this.cursor] = milliseconds;
      this.cursor = (this.cursor + 1) % this.samples.length;
      this.count = Math.min(this.count + 1, this.samples.length);
    }
    if (this.inputTime !== null && Number.isFinite(now)) {
      this.inputToFrame = Math.max(0, now - this.inputTime);
      this.inputTime = null;
    }
  }

  snapshot() {
    const sorted = Array.from(this.samples.subarray(0, this.count)).sort((a, b) => a - b);
    return Object.freeze({
      samples: sorted.length,
      medianMs: sorted[Math.floor(sorted.length * 0.5)] ?? null,
      p95Ms: sorted[Math.floor(sorted.length * 0.95)] ?? null,
    });
  }
}
