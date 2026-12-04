import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { AudioEngine } from '../src/audio/audio-engine.js';

// This fake records graph ownership and scheduling. It never creates real audio,
// replaces browser globals, or makes claims about perceived sound quality.
class FakeAudioParam {
  constructor(context, value = 0) {
    this.context = context;
    this.value = value;
    this.commands = [];
  }

  record(method, args) {
    this.context.checkOperation(method);
    this.commands.push({ method, args });
    if (method === 'setValueAtTime' || method === 'setTargetAtTime') {
      this.value = args[0];
    }
  }

  cancelAndHoldAtTime(...args) {
    this.record('cancelAndHoldAtTime', args);
  }
  cancelScheduledValues(...args) {
    this.record('cancelScheduledValues', args);
  }
  setValueAtTime(...args) {
    this.record('setValueAtTime', args);
  }
  setTargetAtTime(...args) {
    this.record('setTargetAtTime', args);
  }
  linearRampToValueAtTime(...args) {
    this.record('linearRampToValueAtTime', args);
  }
  exponentialRampToValueAtTime(...args) {
    this.record('exponentialRampToValueAtTime', args);
  }
}

class FakeAudioNode {
  constructor(context, kind) {
    this.context = context;
    this.kind = kind;
    this.connections = [];
    this.disconnections = 0;
    this.starts = [];
    this.stops = [];
    this.onended = null;
    this.gain = new FakeAudioParam(context, 1);
    this.frequency = new FakeAudioParam(context, 440);
    this.Q = new FakeAudioParam(context, 1);
    for (const property of ['threshold', 'knee', 'ratio', 'attack', 'release']) {
      this[property] = new FakeAudioParam(context);
    }
  }

  connect(destination) {
    this.context.checkOperation('connect');
    this.connections.push(destination);
    return destination;
  }

  disconnect() {
    this.disconnections += 1;
    this.context.checkOperation('disconnect');
  }

  start(time = 0) {
    this.context.checkOperation('start');
    this.starts.push(time);
  }

  stop(time = null) {
    this.stops.push(time);
    this.context.checkOperation('stop');
    if (this.starts.length === 0) {
      throw new Error('Cannot stop an unstarted source');
    }
  }

  emitEnded() {
    this.onended?.();
  }
}

export class FakeAudioContext {
  constructor() {
    this.state = 'suspended';
    this.currentTime = 10;
    this.sampleRate = 8000;
    this.destination = { kind: 'destination' };
    this.nodes = [];
    this.buffers = [];
    this.allocationAttempts = 0;
    this.resumeCalls = 0;
    this.closeCalls = 0;
    this.failOnAllocation = null;
    this.failOperation = null;
    this.resumeGate = null;
  }

  checkOperation(operation) {
    if (this.failOperation === operation) {
      this.failOperation = null;
      throw new Error(`Injected audio ${operation} failure`);
    }
  }

  createNode(kind) {
    this.allocationAttempts += 1;
    if (this.allocationAttempts === this.failOnAllocation) {
      throw new Error('Injected audio allocation failure');
    }
    const node = new FakeAudioNode(this, kind);
    this.nodes.push(node);
    return node;
  }

  createGain() {
    return this.createNode('gain');
  }
  createDynamicsCompressor() {
    return this.createNode('compressor');
  }
  createOscillator() {
    return this.createNode('oscillator');
  }
  createBufferSource() {
    return this.createNode('bufferSource');
  }
  createBiquadFilter() {
    return this.createNode('filter');
  }

  createBuffer(_channels, length, sampleRate) {
    this.checkOperation('createBuffer');
    const samples = new Float32Array(length);
    const buffer = { length, sampleRate, getChannelData: () => samples };
    this.buffers.push(buffer);
    return buffer;
  }

  async resume() {
    this.resumeCalls += 1;
    this.checkOperation('resume');
    if (this.resumeGate) {
      await this.resumeGate;
    }
    if (this.state !== 'closed') {
      this.state = 'running';
    }
  }

  async close() {
    this.closeCalls += 1;
    this.state = 'closed';
    this.checkOperation('close');
  }
}

export function captureCueSchedule(context, firstNode, gameBus, uiBus) {
  return structuredClone(
    context.nodes
      .slice(firstNode)
      .filter((node) => node.kind === 'oscillator' || node.kind === 'bufferSource')
      .map((source) => {
        const filter = source.connections.find((node) => node.kind === 'filter');
        const envelope = (filter || source).connections.find((node) => node.kind === 'gain');
        return {
          kind: source.kind,
          type: source.type || null,
          frequency: source.frequency.commands,
          filter: filter
            ? {
                type: filter.type,
                q: filter.Q.value,
                frequency: filter.frequency.commands,
              }
            : null,
          envelope: envelope.gain.commands,
          bus: envelope.connections.includes(uiBus)
            ? 'ui'
            : envelope.connections.includes(gameBus)
              ? 'game'
              : 'unknown',
          starts: source.starts,
          stops: source.stops,
        };
      }),
  );
}

const baseline = JSON.parse(
  await readFile(new URL('./fixtures/audio-v1.json', import.meta.url), 'utf8'),
);

function fixture(options = {}) {
  const context = new FakeAudioContext();
  let creations = 0;
  const engine = new AudioEngine({
    ...options,
    contextFactory: () => {
      creations += 1;
      return context;
    },
  });
  return { engine, context, creations: () => creations };
}

function deferred() {
  let resolve;
  const promise = new Promise((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

test('audio remains optional and creates no context until an explicit unlock', async () => {
  const { engine, context, creations } = fixture();
  engine.update({ mode: 'playing', elapsed: 2 });
  assert.equal(engine.cue('launch'), false);
  assert.equal(creations(), 0);
  assert.equal(engine.getStats().contextState, 'not-created');
  assert.equal(await engine.unlock(), true);
  assert.equal(await engine.unlock(), true);
  assert.equal(creations(), 1);
  assert.equal(context.resumeCalls, 1);
  assert.equal(engine.cue('not-a-cue'), false);
  engine.dispose();

  const unavailable = new AudioEngine({ contextFactory: () => null });
  assert.equal(await unavailable.unlock(), false);
  assert.doesNotThrow(() => unavailable.update({ mode: 'playing' }));
  assert.equal(unavailable.cue('pickup'), false);
});

test('simultaneous unlock gestures share one context and one resume promise', async () => {
  const { engine, context, creations } = fixture();
  const gate = deferred();
  context.resumeGate = gate.promise;
  const first = engine.unlock();
  const second = engine.unlock();
  assert.equal(first, second);
  assert.equal(creations(), 1);
  assert.equal(context.resumeCalls, 1);
  gate.resolve();
  assert.deepEqual(await Promise.all([first, second]), [true, true]);
  engine.dispose();
});

test('dispose during pending resume cannot reactivate or recreate audio', async () => {
  const { engine, context, creations } = fixture();
  const gate = deferred();
  context.resumeGate = gate.promise;
  const unlocking = engine.unlock();
  engine.dispose();
  engine.dispose();
  gate.resolve();
  assert.equal(await unlocking, false);
  assert.equal(await engine.unlock(), false);
  assert.equal(creations(), 1);
  assert.equal(context.closeCalls, 1);
  assert.ok(context.nodes.every((node) => node.disconnections === 1));
  assert.equal(engine.getStats().activeVoices, 0);
  assert.equal(engine.getStats().engineActive, false);
  assert.equal(engine.cue('finish'), false);
});

test('a rejected resume can retry on the same reusable graph', async () => {
  const { engine, context, creations } = fixture();
  context.failOperation = 'resume';
  assert.equal(await engine.unlock(), false);
  const allocated = context.nodes.length;
  assert.equal(await engine.unlock(), true);
  assert.equal(creations(), 1);
  assert.equal(context.nodes.length, allocated);
  assert.equal(context.resumeCalls, 2);
  engine.dispose();
});

test('partial graph allocation failures clean up every owned node and close the context', async () => {
  for (const failureAt of [1, 2, 6, 12]) {
    const { engine, context } = fixture();
    context.failOnAllocation = failureAt;
    assert.equal(await engine.unlock(), false);
    assert.equal(context.closeCalls, 1);
    assert.ok(context.nodes.every((node) => node.disconnections === 1));
    assert.equal(engine.getStats().contextState, 'not-created');
    assert.equal(engine.getStats().activeVoices, 0);
    engine.dispose();
  }
});

test('graph connection, buffer and source-start failures degrade to silence', async () => {
  for (const operation of ['connect', 'createBuffer', 'start']) {
    const { engine, context } = fixture();
    context.failOperation = operation;
    assert.equal(await engine.unlock(), false);
    assert.ok(context.nodes.every((node) => node.disconnections === 1));
    assert.equal(context.closeCalls, 1);
    assert.equal(engine.cue('ui'), false);
    engine.dispose();
  }
});

test('failed cue allocations and scheduling release partial voices without breaking the mixer', async () => {
  const { engine, context } = fixture();
  await engine.unlock();

  // The first countdown voice succeeds; the second source exists when its gain allocation fails.
  let firstNode = context.nodes.length;
  context.failOnAllocation = context.allocationAttempts + 4;
  assert.equal(engine.cue('countdown'), false);
  assert.equal(engine.getStats().activeVoices, 0);
  assert.ok(context.nodes.slice(firstNode).every((node) => node.disconnections === 1));

  for (const operation of [
    'connect',
    'setValueAtTime',
    'linearRampToValueAtTime',
    'start',
    'stop',
  ]) {
    firstNode = context.nodes.length;
    context.failOperation = operation;
    assert.equal(engine.cue('ui'), false);
    assert.equal(engine.getStats().activeVoices, 0);
    assert.ok(context.nodes.slice(firstNode).every((node) => node.disconnections === 1));
  }
  assert.equal(engine.cue('ui'), true, 'the healthy shared graph remains usable');
  engine.dispose();
});

test('voice cap steals the oldest cue and ended sources release exactly once', async () => {
  const { engine, context } = fixture();
  await engine.unlock();
  const firstNode = context.nodes.length;
  for (let count = 0; count < 5; count += 1) {
    assert.equal(engine.cue('pickup'), true);
    assert.ok(engine.getStats().activeVoices <= 8);
  }
  assert.equal(engine.getStats().activeVoices, 8);
  const firstSource = context.nodes[firstNode];
  assert.equal(firstSource.disconnections, 1);

  engine.resetForRun();
  const nextNode = context.nodes.length;
  engine.cue('ui');
  const source = context.nodes[nextNode];
  source.emitEnded();
  source.emitEnded();
  assert.equal(engine.getStats().activeVoices, 0);
  assert.equal(source.disconnections, 1);
  engine.dispose();
});

test('resetForRun clears the prior chord and restarts pickup progression while keeping preferences', async () => {
  const { engine, context } = fixture({ volume: 0.62 });
  await engine.unlock();
  engine.cue('pickup');
  engine.cue('pickup');
  engine.cue('finish');
  assert.equal(engine.getStats().activeVoices, 8);
  engine.resetForRun();
  assert.equal(engine.getStats().activeVoices, 0);
  const firstNode = context.nodes.length;
  engine.cue('pickup');
  assert.deepEqual(
    captureCueSchedule(context, firstNode, engine.graph.gameBus, engine.graph.uiBus),
    baseline.cues.find((cue) => cue.name === 'pickup').voices,
  );
  engine.setMuted(true);
  engine.setPaused(true);
  engine.resetForRun();
  assert.equal(engine.getStats().muted, true);
  assert.equal(engine.getStats().volume, 0.62);
  assert.equal(engine.paused, true);
  engine.dispose();
});

test('pause silences gameplay but permits UI; mute and zero volume suppress every cue', async () => {
  const { engine } = fixture();
  await engine.unlock();
  engine.cue('launch');
  engine.setPaused(true);
  assert.equal(engine.getStats().activeVoices, 0);
  assert.equal(engine.cue('launch'), false);
  assert.equal(engine.cue('ui'), true);
  engine.setMuted(true);
  assert.equal(engine.getStats().activeVoices, 0);
  assert.equal(engine.cue('ui'), false);
  engine.setMuted(false);
  engine.setVolume(0);
  assert.equal(engine.cue('ui'), false);
  engine.setVolume(1.4);
  assert.equal(engine.getStats().volume, 1);
  engine.setVolume(NaN);
  assert.equal(engine.getStats().volume, 0);
  engine.dispose();
});

test('frame updates reuse the graph and tolerate an interrupted AudioParam', async () => {
  const { engine, context } = fixture();
  await engine.unlock();
  const allocations = context.allocationAttempts;
  const buffers = context.buffers.length;
  for (let frame = 0; frame < 600; frame += 1) {
    engine.update({ mode: 'playing', elapsed: frame / 60, boost: frame % 2 === 0, throttle: 0.64 });
  }
  assert.equal(context.allocationAttempts, allocations);
  assert.equal(context.buffers.length, buffers);
  context.failOperation = 'setTargetAtTime';
  assert.doesNotThrow(() => engine.update({ mode: 'playing', elapsed: 20, boost: true }));
  engine.setPaused(true);
  engine.update({ mode: 'paused' });
  assert.equal(engine.getStats().engineActive, false);
  engine.dispose();
});

test('all authored cues and procedural noise preserve their v1 synthesis commands', async () => {
  const { engine, context } = fixture();
  await engine.unlock();
  assert.deepEqual(Array.from(context.buffers[0].getChannelData(0).slice(0, 24)), baseline.noise);
  for (const cue of baseline.cues) {
    engine.setPaused(true);
    engine.setPaused(false);
    const firstNode = context.nodes.length;
    assert.equal(engine.cue(cue.name), true);
    assert.deepEqual(
      captureCueSchedule(context, firstNode, engine.graph.gameBus, engine.graph.uiBus),
      cue.voices,
      `${cue.name} synthesis schedule must retain its approved frequencies/envelopes`,
    );
  }
  engine.dispose();
});
