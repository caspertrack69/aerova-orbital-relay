import assert from 'node:assert/strict';
import test from 'node:test';
import { InputState } from '../src/input/input-state.js';
import { createRun } from '../src/game/index.js';
import { formatTimeRemaining, createHudModel, createResultModel } from '../src/ui/view-models.js';

test('releasing one keyboard or touch source cannot cancel another held source', () => {
  const input = new InputState();
  input.keyDown('KeyW');
  input.keyDown('ArrowUp');
  input.keyUp('KeyW');
  assert.equal(input.value.up, true);
  input.keyDown('Space');
  input.pointerDown(10, 'boost');
  input.pointerDown(11, 'right');
  input.pointerUp(10);
  assert.equal(input.value.boost, true);
  assert.equal(input.value.right, true);
  input.keyUp('Space');
  assert.equal(input.value.boost, false);
  input.clear();
  assert.deepEqual(Object.values(input.value), [false, false, false, false, false]);
  assert.equal(input.pointerDown(12, '__proto__'), false);
  assert.equal(input.keyDown('F12'), false);
});

test('clock formatting carries minutes correctly and never displays a negative time', () => {
  assert.equal(formatTimeRemaining(0), '01:15');
  assert.equal(formatTimeRemaining(14.99), '01:01');
  assert.equal(formatTimeRemaining(15), '01:00');
  assert.equal(formatTimeRemaining(15.01), '01:00');
  assert.equal(formatTimeRemaining(16), '00:59');
  assert.equal(formatTimeRemaining(75), '00:00');
  assert.equal(formatTimeRemaining(80), '00:00');
});

test('HUD and result projections preserve approved units and make no gameplay mutations', () => {
  const run = createRun();
  run.elapsed = 20;
  run.fuel = 67.2;
  run.score = 1000;
  const before = structuredClone(run);
  const model = createHudModel(run, 'paused');
  assert.equal(model.text['fuel-value'], 68);
  assert.equal(model.text['score-value'], '1,000');
  assert.equal(model.text['time-value'], '00:55');
  assert.equal(model.text['thrust-value'], 0);
  assert.equal(model.meters['thrust-bar'], 0);
  assert.deepEqual(run, before);
  const result = createResultModel(
    { outcome: 'completed', score: 900, collected: 4, bonus: 500 },
    900,
    true,
  );
  assert.equal(result['result-title'], 'Signal delivered.');
  assert.equal(result['result-signals'], '4 / 20');
  assert.equal(result['result-bonus'], '+500');
});
