import assert from 'node:assert/strict';
import test from 'node:test';
import { DisposableScope } from '../src/core/disposable-scope.js';
import { FrameLoop } from '../src/core/frame-loop.js';
import { FrameDiagnostics } from '../src/core/frame-diagnostics.js';

function scheduler() {
  const callbacks = new Map();
  let next = 1;
  return {
    callbacks,
    requestFrame(callback) {
      const id = next++;
      callbacks.set(id, callback);
      return id;
    },
    cancelFrame(id) {
      callbacks.delete(id);
    },
    step(now) {
      const [id, callback] = callbacks.entries().next().value;
      callbacks.delete(id);
      callback(now);
    },
  };
}

test('one RAF chain survives duplicate start and rejects a stale callback after stop/restart', () => {
  const driver = scheduler();
  const intervals = [];
  const loop = new FrameLoop({
    ...driver,
    onFrame: (delta) => intervals.push(delta),
    onError: assert.fail,
  });
  loop.start();
  loop.start();
  assert.equal(driver.callbacks.size, 1);
  const stale = driver.callbacks.values().next().value;
  driver.step(100);
  driver.step(120);
  assert.deepEqual(intervals, [0, 0.02]);
  loop.stop();
  assert.equal(driver.callbacks.size, 0);
  loop.start();
  stale(10000);
  assert.equal(driver.callbacks.size, 1);
  driver.step(20000);
  assert.deepEqual(intervals, [0, 0.02, 0]);
  loop.stop();
});

test('frame exceptions stop scheduling and route the original error to the owner', () => {
  const driver = scheduler();
  const error = new Error('renderer interrupted');
  const caught = [];
  const loop = new FrameLoop({
    ...driver,
    onFrame: () => {
      throw error;
    },
    onError: (value) => caught.push(value),
  });
  loop.start();
  driver.step(100);
  assert.equal(loop.running, false);
  assert.equal(driver.callbacks.size, 0);
  assert.deepEqual(caught, [error]);
});

test('resource scope removes listeners, cancels pending timers and finishes cleanup after one disposer fails', () => {
  const callbacks = new Map();
  const timers = {
    setTimeout(callback) {
      callbacks.set(1, callback);
      return 1;
    },
    clearTimeout(id) {
      callbacks.delete(id);
    },
  };
  const scope = new DisposableScope(timers);
  const target = new EventTarget();
  let calls = 0;
  scope.listen(target, 'tick', () => {
    calls += 1;
  });
  scope.timeout(() => {
    calls += 100;
  }, 100);
  const stale = callbacks.get(1);
  scope.add(() => {
    calls += 10;
  });
  scope.add(() => {
    throw new Error('disconnected device');
  });
  target.dispatchEvent(new Event('tick'));
  const errors = scope.dispose();
  target.dispatchEvent(new Event('tick'));
  stale();
  assert.equal(calls, 11);
  assert.equal(errors.length, 1);
  assert.equal(callbacks.size, 0);
  assert.deepEqual(scope.dispose(), []);
  scope.add(() => {
    calls += 1;
  });
  assert.equal(calls, 12);
});

test('diagnostics retain only the newest bounded raw intervals, including stalls', () => {
  const diagnostics = new FrameDiagnostics(3);
  diagnostics.record(1, 0);
  diagnostics.record(10, 10);
  diagnostics.markInput(0);
  diagnostics.record(20, 50);
  diagnostics.record(700, 750);
  assert.deepEqual(diagnostics.snapshot(), { samples: 3, medianMs: 20, p95Ms: 700 });
  assert.equal(diagnostics.inputToFrame, 50);
  diagnostics.reset();
  assert.deepEqual(diagnostics.snapshot(), { samples: 0, medianMs: null, p95Ms: null });
});
