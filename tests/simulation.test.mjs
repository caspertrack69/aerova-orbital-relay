import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, advance, createRun, makeCourse, phaseAt, snapshot } from '../src/game/index.js';

// These are deterministic simulation tests, not evidence of browser behavior,
// perceived difficulty, visual readability, audible quality, or device speed.
const STEP = 1 / 60;

function flightFixture(entities = [], elapsed = 20) {
  const run = createRun();
  run.elapsed = elapsed;
  run.phase = phaseAt(elapsed);
  run.entities = entities.map((entity) => ({ resolved: false, z: -200, x: 0, y: 0, ...entity }));
  return run;
}

function tick(run, count, input = {}, dt = STEP) {
  const events = [];
  for (let i = 0; i < count; i += 1) {
    events.push(...advance(run, dt, input).map((event) => ({ ...event })));
  }
  return events;
}

function gatePilot(run) {
  const target = run.entities.find(
    (entity) => entity.kind === 'gate' && !entity.resolved && entity.at > run.elapsed,
  ) || { x: 0, y: 0 };
  // Predict the small inertial drift after releasing a direction. The fixture
  // uses the same discrete controls a player uses; it never edits positions.
  const errorX = target.x - (run.x + run.vx * 0.065);
  const errorY = target.y - (run.y + run.vy * 0.065);
  return {
    left: errorX < -0.035,
    right: errorX > 0.035,
    up: errorY > 0.035,
    down: errorY < -0.035,
    boost: false,
  };
}

function completeRun(controller = gatePilot, hz = 60) {
  const run = createRun();
  const events = [];
  for (let i = 0; i < hz * 80 && !run.outcome; i += 1) {
    events.push(...advance(run, 1 / hz, controller(run)).map((event) => ({ ...event })));
  }
  assert.ok(run.outcome, 'fixture must reach a terminal state without skipping simulation time');
  return { run, events, result: snapshot(run) };
}

test('course is independently recreated, ordered, uniquely identified, and contains 20 achievable signals', () => {
  const first = makeCourse();
  const second = makeCourse();
  assert.deepEqual(first, second);
  assert.notEqual(first, second);
  assert.equal(new Set(first.map((entity) => entity.id)).size, first.length);
  assert.equal(first.filter((entity) => entity.kind === 'gate').length, 20);
  assert.ok(first.every((entity, i) => i === 0 || entity.at >= first[i - 1].at));
  assert.ok(
    first.every(
      (entity) =>
        Number.isFinite(entity.x) && Number.isFinite(entity.y) && Number.isFinite(entity.at),
    ),
  );
  first[0].resolved = true;
  assert.equal(second[0].resolved, false, 'mutating one run must not change future runs');
});

test('launch and final approach are clear of hazards, including collider exit time', () => {
  const course = makeCourse();
  const rocks = course.filter((entity) => entity.kind === 'rock');
  assert.ok(rocks.length > 0);
  for (const rock of rocks) {
    const halfCollisionSeconds = CONFIG.rockRadius / CONFIG.worldSpeed;
    assert.ok(
      rock.at - halfCollisionSeconds > CONFIG.launchDuration,
      `${rock.id} intrudes on launch`,
    );
    assert.ok(
      rock.at + halfCollisionSeconds < 72,
      `${rock.id} remains dangerous in the final approach`,
    );
  }
  assert.ok(
    course
      .filter((entity) => entity.kind === 'gate')
      .every((entity) => entity.at > CONFIG.launchDuration && entity.at <= 72),
  );
});

test('identical continuous-control runs produce identical outcomes and event sequences', () => {
  const first = completeRun();
  const second = completeRun();
  assert.deepEqual(first.result, second.result);
  assert.deepEqual(first.events, second.events);
  assert.deepEqual(first.run.entities, second.run.entities);
  assert.equal(first.run.fuel, second.run.fuel);
  assert.equal(first.run.rcs, second.run.rcs);
});

test('the actual course has a no-damage, all-20-signal route with ordinary controls', async (t) => {
  for (const hz of [30, 60, 120]) {
    await t.test(`${hz} Hz simulation`, () => {
      const { result, events } = completeRun(gatePilot, hz);
      assert.equal(result.outcome, 'completed');
      assert.equal(result.elapsed, 75);
      assert.equal(result.collected, 20);
      assert.equal(result.missed, 0);
      assert.equal(result.score, 2500);
      assert.equal(result.bonus, 500);
      assert.equal(result.shield, 3);
      assert.equal(events.filter((event) => event.type === 'damage').length, 0);
      assert.equal(events.filter((event) => event.type === 'pickup').length, 20);
      assert.equal(events.filter((event) => event.type === 'finish').length, 1);
    });
  }
});

test('a gate crossing scores exactly once and its processed ID cannot score again', () => {
  const run = flightFixture([{ id: 'once-only', kind: 'gate', at: 20.01 }]);
  const events = tick(run, 60);
  assert.equal(run.collected, 1);
  assert.equal(run.score, 100);
  assert.equal(run.entities[0].resolved, true);
  assert.equal(events.filter((event) => event.type === 'pickup').length, 1);
  tick(run, 60);
  assert.equal(run.collected, 1);
  assert.equal(run.score, 100);
});

test('a missed gate is resolved once, gives no points, and does not remove a shield', () => {
  const run = flightFixture([{ id: 'off-course', kind: 'gate', at: 20.01, x: 0.95 }]);
  const events = tick(run, 60);
  assert.equal(run.missed, 1);
  assert.equal(run.collected, 0);
  assert.equal(run.score, 0);
  assert.equal(run.shield, 3);
  assert.equal(events.filter((event) => event.type === 'miss').length, 1);
});

test('damage grace period prevents repeated contact damage and expires for a later collision', () => {
  const run = flightFixture([
    { id: 'initial-hit', kind: 'rock', at: 20.01 },
    { id: 'within-grace', kind: 'rock', at: 20.05 },
    { id: 'after-grace', kind: 'rock', at: 21.3 },
  ]);
  const earlyEvents = tick(run, 30);
  assert.equal(run.shield, 2);
  assert.equal(earlyEvents.filter((event) => event.type === 'damage').length, 1);
  assert.ok(run.invulnerableUntil > run.elapsed);
  const lateEvents = tick(run, 60);
  assert.equal(run.shield, 1);
  assert.equal(lateEvents.filter((event) => event.type === 'damage').length, 1);
  assert.equal(run.outcome, null);
});

test('swept collision catches a rock crossed between two non-overlapping endpoint positions', () => {
  const dt = 1 / 30;
  const run = flightFixture([{ id: 'swept-rock', kind: 'rock', at: 20 + dt / 2 }]);
  run.x = -1;
  run.vx = 100; // Controlled tunnelling fixture, not a speed available to a player.
  assert.ok(Math.abs(run.x * CONFIG.xScale) > CONFIG.rockRadius);
  const events = advance(run, dt);
  assert.ok(Math.abs(run.x * CONFIG.xScale) > CONFIG.rockRadius);
  assert.equal(run.shield, 2);
  assert.equal(events.filter((event) => event.type === 'damage').length, 1);
});

test('75-second finish adds the 500-point bonus once and freezes the outcome', () => {
  const run = flightFixture([], 74.99);
  run.collected = 4;
  run.score = 400;
  const events = advance(run, STEP);
  assert.equal(run.elapsed, 75);
  assert.equal(run.outcome, 'completed');
  assert.equal(run.bonus, 500);
  assert.equal(run.score, 900);
  assert.equal(events.filter((event) => event.type === 'finish').length, 1);
  const final = snapshot(run);
  const entityState = structuredClone(run.entities);
  assert.deepEqual(tick(run, 60, { right: true, boost: true }), []);
  assert.deepEqual(snapshot(run), final);
  assert.deepEqual(run.entities, entityState);
});

test('a controlled fatal collision on the finish tick wins over pickup and finish bonus', () => {
  // This fixture does not add a late hazard to the shipped course.
  const run = flightFixture(
    [
      { id: 'terminal-rock-fixture', kind: 'rock', at: 75 },
      { id: 'terminal-gate-fixture', kind: 'gate', at: 75 },
    ],
    74.99,
  );
  run.shield = 1;
  run.collected = 3;
  run.score = 300;
  const events = advance(run, STEP);
  assert.equal(run.outcome, 'shield');
  assert.equal(run.shield, 0);
  assert.equal(run.score, 300);
  assert.equal(run.collected, 3);
  assert.equal(run.bonus, 0);
  assert.deepEqual(
    events.map((event) => event.type),
    ['damage', 'fail'],
  );
  const final = snapshot(run);
  assert.deepEqual(tick(run, 30), []);
  assert.deepEqual(snapshot(run), final);
});

test('depleted fuel ends the run before a same-tick gate can refill it', () => {
  const run = flightFixture([{ id: 'too-late-refill', kind: 'gate', at: 20.01 }]);
  run.fuel = 0.001;
  const events = advance(run, STEP);
  assert.equal(run.outcome, 'fuel');
  assert.equal(run.fuel, 0);
  assert.equal(run.score, 0);
  assert.equal(run.collected, 0);
  assert.equal(run.bonus, 0);
  assert.deepEqual(
    events.map((event) => event.type),
    ['fail'],
  );
});

test('launch ignores steering and boost while normal flight accepts them', () => {
  const run = createRun();
  tick(run, 120, { right: true, up: true, boost: true });
  assert.equal(run.x, 0);
  assert.equal(run.y, 0);
  assert.equal(run.boost, false);
  run.elapsed = 8.1;
  run.phase = 'orbit';
  tick(run, 15, { right: true, up: true, boost: true });
  assert.ok(run.x > 0 && run.y > 0);
  assert.equal(run.boost, true);
});

test('continuous steering stays within bounds and opposite directions cancel', () => {
  const run = flightFixture();
  tick(run, 180, { right: true, up: true });
  assert.equal(run.x, 1);
  assert.equal(run.y, 0.88);
  tick(run, 360, { left: true, down: true });
  assert.equal(run.x, -1);
  assert.equal(run.y, -0.88);
  const still = flightFixture();
  tick(still, 60, { left: true, right: true, up: true, down: true });
  assert.equal(still.x, 0);
  assert.equal(still.y, 0);
  assert.equal(still.vx, 0);
  assert.equal(still.vy, 0);
});

test('releasing input damps movement rather than preserving stuck steering', () => {
  const run = flightFixture();
  tick(run, 20, { right: true });
  const movingSpeed = run.vx;
  assert.ok(movingSpeed > 1);
  tick(run, 60);
  assert.ok(Math.abs(run.vx) < 0.001);
  assert.equal(run.vy, 0);
});

test('boost consumes fuel faster and gate rewards never exceed resource capacity', () => {
  const normal = flightFixture();
  const boosted = flightFixture();
  tick(normal, 600);
  tick(boosted, 600, { boost: true });
  assert.ok(boosted.fuel < normal.fuel - 20);
  const reward = flightFixture([{ id: 'refill', kind: 'gate', at: 20.01 }]);
  reward.fuel = 99.9;
  reward.rcs = 99.9;
  advance(reward, STEP);
  assert.equal(reward.fuel, 100);
  assert.equal(reward.rcs, 100);
});

test('phase transitions emit once at each boundary', () => {
  const run = flightFixture([], 7.99);
  assert.equal(run.phase, 'launch');
  assert.deepEqual(
    advance(run, STEP).filter((event) => event.type === 'phase'),
    [{ type: 'phase', phase: 'orbit' }],
  );
  assert.equal(advance(run, STEP).filter((event) => event.type === 'phase').length, 0);
  run.elapsed = 42.99;
  assert.deepEqual(
    advance(run, STEP).filter((event) => event.type === 'phase'),
    [{ type: 'phase', phase: 'lunar' }],
  );
  assert.equal(advance(run, STEP).filter((event) => event.type === 'phase').length, 0);
});

test('invalid time steps do not advance and long frames cannot skip a large section of the course', () => {
  const run = flightFixture();
  const before = snapshot(run);
  assert.deepEqual(advance(run, 0), []);
  assert.deepEqual(advance(run, -1), []);
  assert.deepEqual(snapshot(run), before);
  advance(run, 20);
  assert.ok(run.elapsed - before.elapsed <= 1 / 30 + 1e-12);
});

test('result snapshots remain immutable and detached from later run mutations', () => {
  const run = flightFixture();
  run.score = 700;
  const result = snapshot(run);
  assert.equal(Object.isFrozen(result), true);
  run.score = 900;
  run.shield = 1;
  assert.equal(result.score, 700);
  assert.equal(result.shield, 3);
});
