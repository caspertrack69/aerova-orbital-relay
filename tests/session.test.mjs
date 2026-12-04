import assert from 'node:assert/strict';
import test from 'node:test';
import { GameSession } from '../src/app/game-session.js';
import { CONFIG } from '../src/game/index.js';

const idle = Object.freeze({ left: false, right: false, up: false, down: false, boost: false });

function startedSession() {
  const session = new GameSession();
  session.ready();
  session.begin();
  for (let frame = 0; frame < 200 && session.mode === 'countdown'; frame += 1) {
    session.tick(1 / 60, idle);
  }
  assert.equal(session.mode, 'playing');
  return session;
}

test('launch countdown is outside mission time and duplicate launch cannot replace its run', () => {
  const session = new GameSession();
  assert.equal(session.begin(), false);
  session.ready();
  session.begin();
  const run = session.run;
  assert.equal(session.begin(), false);
  assert.equal(session.run, run);
  const events = [];
  for (let frame = 0; frame < 29; frame += 1) {
    events.push(...session.tick(0.1, idle));
  }
  assert.equal(session.run.elapsed, 0);
  assert.equal(session.mode, 'countdown');
  for (let frame = 0; frame < 3 && session.mode === 'countdown'; frame += 1) {
    events.push(...session.tick(0.1, idle));
  }
  assert.equal(session.mode, 'playing');
  assert.deepEqual(
    events.filter((event) => event.type === 'countdown').map((event) => event.value),
    [2, 1],
  );
  assert.equal(events.filter((event) => event.type === 'started').length, 1);
  assert.ok(session.run.elapsed <= 0.1);
});

test('pause freezes the run and resume adds preparation without resetting progress', () => {
  const session = startedSession();
  for (let frame = 0; frame < 600; frame += 1) {
    session.tick(1 / 60, idle);
  }
  assert.equal(session.pause(), true);
  const before = structuredClone(session.run);
  for (let frame = 0; frame < 100; frame += 1) {
    session.tick(0.1, idle);
  }
  assert.deepEqual(session.run, before);
  assert.equal(session.resume(), true);
  assert.equal(session.countdownRemaining, 1);
  assert.equal(session.resume(), false);
  for (let frame = 0; frame < 9; frame += 1) {
    session.tick(0.1, idle);
  }
  assert.equal(session.run.elapsed, before.elapsed);
  for (let frame = 0; frame < 3; frame += 1) {
    session.tick(0.1, idle);
  }
  assert.equal(session.mode, 'playing');
  assert.ok(session.run.elapsed > before.elapsed);
});

test('pausing the initial countdown retains its full launch preparation on resume', () => {
  const session = new GameSession();
  session.ready();
  session.begin();
  session.tick(0.1, idle);
  session.pause();
  session.resume();
  assert.equal(session.countdownKind, 'start');
  assert.equal(session.countdownRemaining, 3);
  assert.equal(session.run.elapsed, 0);
});

test('foreground stalls pause active states and invalid frame deltas leave state unchanged', () => {
  for (const playing of [false, true]) {
    const session = playing ? startedSession() : new GameSession();
    if (!playing) {
      session.ready();
      session.begin();
    }
    const before = structuredClone(session.run);
    assert.deepEqual(session.tick(2, idle), [{ type: 'suspended' }]);
    assert.equal(session.mode, 'paused');
    assert.deepEqual(session.run, before);
  }
  const session = startedSession();
  const before = session.status();
  for (const delta of [-1, NaN, Infinity, '0.1', undefined]) {
    assert.deepEqual(session.tick(delta, idle), []);
  }
  assert.deepEqual(session.status(), before);
});

test('fixed-step orchestration completes identically at common render cadences, with one terminal event', () => {
  const results = [];
  for (const rate of [30, 60, 120]) {
    const session = startedSession();
    const terminal = [];
    for (let frame = 0; frame < rate * 80 && session.mode === 'playing'; frame += 1) {
      terminal.push(
        ...session.tick(1 / rate, idle).filter((event) => ['finish', 'fail'].includes(event.type)),
      );
    }
    assert.equal(session.mode, 'results');
    assert.equal(terminal.length, 1);
    assert.equal(session.result.elapsed, CONFIG.duration);
    assert.equal(session.result.score, 900);
    assert.ok(Object.isFrozen(session.result));
    const result = session.result;
    for (let frame = 0; frame < 10; frame += 1) {
      assert.deepEqual(session.tick(0.1, idle), []);
    }
    assert.equal(session.result, result);
    results.push(result);
  }
  assert.deepEqual(results[0], results[1]);
  assert.deepEqual(results[1], results[2]);
});

test('restart isolates new entities; quit resets the session; graphics failure and disposal are terminal', () => {
  const session = startedSession();
  const previousEntities = session.run.entities;
  session.pause();
  session.begin();
  assert.notEqual(session.run.entities, previousEntities);
  assert.equal(session.run.score, 0);
  assert.equal(session.run.shield, CONFIG.initialShield);
  session.quit();
  assert.equal(session.mode, 'menu');
  session.failGraphics(true);
  assert.equal(session.mode, 'recovery');
  assert.equal(session.begin(), false);
  assert.equal(session.resume(), false);
  session.dispose();
  session.dispose();
  assert.equal(session.mode, 'disposed');
  assert.deepEqual(session.tick(0.1, idle), []);
});
