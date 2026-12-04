import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SafeStorage,
  Preferences,
  defaultSettings,
  normalizeSettings,
} from '../src/persistence/preferences.js';

test('blocked storage degrades to a readable in-memory session cache, including failed writes', () => {
  const storage = new SafeStorage(() => {
    throw new Error('Access denied');
  });
  assert.equal(storage.read('best', 0), 0);
  assert.equal(storage.available, false);
  storage.write('best', 900);
  assert.equal(storage.read('best', 0), 900);
  const missing = new SafeStorage(() => undefined);
  assert.equal(missing.read('best', 0), 0);
  assert.equal(missing.available, false);
});

test('malformed JSON does not disable valid future persistence', () => {
  const data = new Map([['settings', '{broken']]);
  const storage = new SafeStorage(() => ({
    getItem: (key) => data.get(key),
    setItem: (key, value) => data.set(key, value),
  }));
  assert.deepEqual(storage.read('settings', {}), {});
  assert.equal(storage.available, true);
  storage.write('settings', { volume: 0.5 });
  assert.deepEqual(JSON.parse(data.get('settings')), { volume: 0.5 });
});

test('settings validate types, reject unknown fields and clamp finite volume only', () => {
  const defaults = defaultSettings(true);
  assert.deepEqual(
    normalizeSettings(
      { volume: Infinity, muted: 'false', reducedMotion: null, quality: 'ultra', admin: true },
      defaults,
    ),
    defaults,
  );
  assert.deepEqual(
    normalizeSettings(
      { volume: 3, muted: true, reducedMotion: false, quality: 'low', extra: true },
      defaults,
    ),
    { volume: 1, muted: true, reducedMotion: false, quality: 'low' },
  );
  assert.deepEqual(normalizeSettings([], defaults), defaults);
  assert.ok(Object.isFrozen(normalizeSettings({})));
});

test('best scores are bounded and isolated by course; settings patches preserve valid fields', () => {
  const data = new Map();
  const storage = new SafeStorage(() => ({
    getItem: (key) => data.get(key),
    setItem: (key, value) => data.set(key, value),
  }));
  const preferences = new Preferences({
    storage,
    defaults: defaultSettings(),
    courseVersion: 'one',
    maximumScore: 2500,
  });
  assert.equal(preferences.recordScore(900), true);
  for (const invalid of [0, 800, -1, 3000, NaN, '1000', 1000.1]) {
    assert.equal(preferences.recordScore(invalid), false);
  }
  preferences.updateSettings({ quality: 'low' });
  preferences.updateSettings({ volume: NaN });
  assert.equal(preferences.settings.quality, 'low');
  assert.equal(preferences.settings.volume, 0.35);
  const same = new Preferences({
    storage,
    defaults: defaultSettings(),
    courseVersion: 'one',
    maximumScore: 2500,
  });
  const different = new Preferences({
    storage,
    defaults: defaultSettings(),
    courseVersion: 'two',
    maximumScore: 2500,
  });
  assert.equal(same.best, 900);
  assert.equal(different.best, 0);
});
