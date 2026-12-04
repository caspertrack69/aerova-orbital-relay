import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as simulation from '../src/game/index.js';
import { SCENARIOS, captureTranscript } from './helpers/simulation-transcript.mjs';

const baseline = JSON.parse(
  await readFile(new URL('./fixtures/simulation-v1.json', import.meta.url), 'utf8'),
);

test('the approved v1 course remains identical after the module refactor', () => {
  assert.deepEqual(simulation.makeCourse(), baseline.course);
});

for (const [name, controller] of Object.entries(SCENARIOS)) {
  test(`v1 ${name} flight preserves checkpoints, events and terminal outcome`, () => {
    assert.deepEqual(captureTranscript(simulation, controller), baseline.scenarios[name]);
  });
}

test('non-finite and non-number time inputs cannot poison mission state', () => {
  const run = simulation.createRun();
  simulation.advance(run, 1 / 60, { right: true });
  const before = structuredClone(run);

  for (const invalid of [NaN, Infinity, -Infinity, undefined, null, '0.016']) {
    assert.deepEqual(simulation.advance(run, invalid), []);
    assert.deepEqual(run, before);
  }

  simulation.advance(run, 1 / 60);
  assert.ok(Number.isFinite(run.elapsed));
  assert.ok(run.elapsed > before.elapsed, 'a rejected tick must not break later valid ticks');
});
