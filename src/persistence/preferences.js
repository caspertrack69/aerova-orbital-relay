const SETTINGS_KEY = 'aerova.orbital.settings.v1';

/** Storage failures degrade to a session cache, including failed writes. */
export class SafeStorage {
  constructor(resolveStorage = () => globalThis.localStorage) {
    this.resolveStorage = resolveStorage;
    this.memory = new Map();
    this.available = true;
  }

  read(key, fallback) {
    if (this.memory.has(key)) {
      return this.memory.get(key);
    }
    let raw;
    try {
      const storage = this.resolveStorage();
      if (!storage) {
        throw new Error('Storage is unavailable');
      }
      raw = storage.getItem(key);
    } catch {
      this.available = false;
      return fallback;
    }
    if (raw == null) {
      return fallback;
    }
    try {
      const value = JSON.parse(raw);
      this.memory.set(key, value);
      return value;
    } catch {
      // A malformed record is a data problem, not evidence that storage is blocked.
      return fallback;
    }
  }

  write(key, value) {
    this.memory.set(key, value);
    try {
      const storage = this.resolveStorage();
      if (!storage) {
        throw new Error('Storage is unavailable');
      }
      storage.setItem(key, JSON.stringify(value));
    } catch {
      this.available = false;
    }
  }
}

export function defaultSettings(reducedMotion = false) {
  return Object.freeze({
    volume: 0.35,
    muted: false,
    reducedMotion: Boolean(reducedMotion),
    quality: 'balanced',
  });
}

/** Only supported, correctly typed fields cross the persistence boundary. */
export function normalizeSettings(value, fallback = defaultSettings()) {
  const record = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return Object.freeze({
    volume:
      typeof record.volume === 'number' && Number.isFinite(record.volume)
        ? Math.min(1, Math.max(0, record.volume))
        : fallback.volume,
    muted: typeof record.muted === 'boolean' ? record.muted : fallback.muted,
    reducedMotion:
      typeof record.reducedMotion === 'boolean' ? record.reducedMotion : fallback.reducedMotion,
    quality:
      record.quality === 'low' || record.quality === 'balanced' ? record.quality : fallback.quality,
  });
}

export class Preferences {
  constructor({ storage, defaults, courseVersion, maximumScore }) {
    this.storage = storage;
    this.maximumScore = maximumScore;
    this.bestKey = `aerova.best.${courseVersion}`;
    this.settings = normalizeSettings(storage.read(SETTINGS_KEY, {}), defaults);
    const best = storage.read(this.bestKey, 0);
    this.best = Number.isSafeInteger(best) && best >= 0 && best <= maximumScore ? best : 0;
  }

  updateSettings(patch) {
    this.settings = normalizeSettings({ ...this.settings, ...patch }, this.settings);
    this.storage.write(SETTINGS_KEY, this.settings);
    return this.settings;
  }

  recordScore(score) {
    if (
      !Number.isSafeInteger(score) ||
      score < 0 ||
      score > this.maximumScore ||
      score <= this.best
    ) {
      return false;
    }
    this.best = score;
    this.storage.write(this.bestKey, score);
    return true;
  }
}
