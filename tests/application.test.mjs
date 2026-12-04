import test from 'node:test';
import assert from 'node:assert/strict';
import { GameApplication, mountApplication } from '../src/app/game-application.js';
import { GameSession } from '../src/app/game-session.js';
import {
  createApplicationHarness,
  createApplicationPorts,
} from './helpers/application-harness.mjs';

test('application startup owns one adapter set and one RAF chain', (t) => {
  const { application, host, document, view, adapters, scheduler, renderer } =
    createApplicationHarness();
  t.after(() => application.dispose());
  assert.ok(application.session instanceof GameSession);

  application.start();
  application.start();
  assert.equal(view.mode, 'menu');
  assert.equal(view.bind.mock.callCount(), 1);
  for (const createAdapter of Object.values(adapters)) {
    assert.equal(createAdapter.mock.callCount(), 1);
  }
  assert.deepEqual(adapters.createView.mock.calls[0].arguments, [document, host]);
  assert.equal(scheduler.pendingCount, 1);

  scheduler.step();
  scheduler.step(16);
  application.start();
  assert.equal(renderer.update.mock.callCount(), 2);
  assert.equal(scheduler.pendingCount, 1);
  assert.equal(host.AEROVA.status().mode, 'menu');

  view.bindings.onAction('play');
  assert.equal(application.session.status().mode, 'countdown');
  assert.equal(view.mode, 'countdown');
  assert.equal(scheduler.pendingCount, 1);
});

test('a setup failure in direct start releases acquired adapters and lifecycle listeners once', (t) => {
  const { application, document, host, view, audio, input, adapters, scheduler } =
    createApplicationHarness();
  t.after(() => application.dispose());
  const failure = new Error('Synthetic settings presentation failure');
  view.renderSettings.mock.mockImplementationOnce(() => {
    assert.ok(host.listenerCount > 0);
    assert.ok(document.listenerCount > 0);
    throw failure;
  });

  assert.throws(
    () => application.start(),
    (error) => error === failure,
  );
  assert.equal(application.session.status().mode, 'disposed');
  assert.equal(host.listenerCount, 0);
  assert.equal(document.listenerCount, 0);
  assert.equal(Object.hasOwn(host, 'AEROVA'), false);
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(adapters.createRenderer.mock.callCount(), 0);

  application.dispose();
  application.start();
  for (const adapter of [view, audio, input]) {
    assert.equal(adapter.dispose.mock.callCount(), 1);
  }
  assert.equal(view.bind.mock.callCount(), 1);
});

test('a failed mount rolls back its owner so fresh adapters can remount the same document', (t) => {
  const first = createApplicationPorts();
  const failure = new Error('Synthetic binding setup failure');
  first.view.renderSettings.mock.mockImplementationOnce(() => {
    throw failure;
  });
  assert.throws(
    () => mountApplication(first.document, first.host, first),
    (error) => error === failure,
  );
  assert.equal(first.host.listenerCount, 0);
  assert.equal(first.document.listenerCount, 0);
  assert.equal(first.scheduler.pendingCount, 0);
  for (const adapter of [first.view, first.audio, first.input]) {
    assert.equal(adapter.dispose.mock.callCount(), 1);
  }

  const retry = createApplicationPorts({ surface: first });
  const mounted = mountApplication(first.document, first.host, retry);
  t.after(() => mounted.dispose());
  assert.equal(mounted.session.status().mode, 'menu');
  assert.equal(first.scheduler.pendingCount, 1);
  assert.equal(retry.view.bind.mock.callCount(), 1);
  assert.equal(mountApplication(first.document, first.host, retry), mounted);
  assert.equal(retry.adapters.createView.mock.callCount(), 1);
  assert.deepEqual(retry.adapters.createView.mock.calls[0].arguments, [first.document, first.host]);
});

test('constructor failure releases earlier adapter owners before another mount is attempted', (t) => {
  const first = createApplicationPorts();
  const failure = new Error('Synthetic input construction failure');
  first.adapters.createInput.mock.mockImplementationOnce(() => {
    throw failure;
  });
  assert.throws(
    () => new GameApplication(first),
    (error) => error === failure,
  );
  assert.equal(first.view.dispose.mock.callCount(), 1);
  assert.equal(first.audio.dispose.mock.callCount(), 1);
  assert.equal(first.input.dispose.mock.callCount(), 0);
  assert.equal(first.scheduler.pendingCount, 0);

  const retry = createApplicationPorts({ surface: first });
  const mounted = mountApplication(first.document, first.host, retry);
  t.after(() => mounted.dispose());
  assert.equal(mounted.session.status().mode, 'menu');
  assert.equal(first.scheduler.pendingCount, 1);
});

test('disposal releases all owners and stale RAF callbacks even if a renderer cleanup throws', (t) => {
  const cleanupError = new Error('Synthetic renderer cleanup failure');
  const {
    application,
    host,
    document,
    view,
    audio,
    input,
    renderer,
    scheduler,
    observers,
    logger,
  } = createApplicationHarness({ rendererDisposeError: cleanupError });
  t.after(() => application.dispose());
  application.start();
  const staleFrame = scheduler.peek();
  assert.ok(host.listenerCount > 0);
  assert.ok(document.listenerCount > 0);
  assert.deepEqual(observers[0].observe.mock.calls[0].arguments, [view.canvas]);

  application.dispose();
  application.dispose();
  application.start();
  assert.equal(application.session.status().mode, 'disposed');
  assert.equal(scheduler.pendingCount, 0);
  assert.equal(scheduler.cancel.mock.callCount(), 1);
  assert.equal(host.listenerCount, 0);
  assert.equal(document.listenerCount, 0);
  assert.equal(Object.hasOwn(host, 'AEROVA'), false);
  assert.equal(view.bindings, null);
  for (const adapter of [view, audio, input, renderer]) {
    assert.equal(adapter.dispose.mock.callCount(), 1);
  }
  assert.equal(observers[0].disconnect.mock.callCount(), 1);
  assert.deepEqual(logger.warn.mock.calls[0].arguments[1], [cleanupError]);

  staleFrame(1000);
  host.dispatchEvent(new Event('resize'));
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(renderer.update.mock.callCount(), 0);
  assert.equal(renderer.resize.mock.callCount(), 0);
  assert.equal(scheduler.pendingCount, 0);
});

test('renderer initialization failure shows an actionable unsupported state without a RAF', (t) => {
  const failure = new Error('Synthetic renderer initialization failure');
  const { application, view, audio, input, host, scheduler, observers, logger, setHidden } =
    createApplicationHarness({ rendererError: failure });
  t.after(() => application.dispose());
  application.start();

  assert.equal(application.session.status().mode, 'unsupported');
  assert.equal(view.mode, 'unsupported');
  assert.deepEqual(view.text.mock.calls.at(-1).arguments, [
    'unsupported-message',
    'The graphics renderer could not start. Reload or try another browser.',
  ]);
  assert.equal(audio.setPaused.mock.calls.at(-1).arguments[0], true);
  assert.equal(input.clear.mock.callCount(), 1);
  assert.equal(logger.error.mock.calls[0].arguments[1], failure);
  assert.equal(observers.length, 0);
  assert.equal(scheduler.request.mock.callCount(), 0);

  setHidden(true);
  setHidden(false);
  host.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  application.handleAction('play');
  application.start();
  assert.equal(application.session.status().mode, 'unsupported');
  assert.equal(scheduler.pendingCount, 0);
});

test('pause and hidden-tab recovery freeze the real run and resume without wall-clock catch-up', (t) => {
  const { application, scheduler, view, audio, renderer, setHidden } = createApplicationHarness();
  t.after(() => application.dispose());
  application.start();
  scheduler.step();
  application.begin();
  scheduler.frames(66);
  assert.equal(application.session.status().mode, 'playing');
  const beforePause = application.session.status().elapsed;
  assert.ok(beforePause > 0);

  application.pause();
  scheduler.frames(20);
  assert.equal(view.dialogId, 'pause-dialog');
  assert.equal(application.session.status().elapsed, beforePause);
  assert.equal(audio.setPaused.mock.calls.at(-1).arguments[0], true);
  application.resume();
  scheduler.frames(10);
  assert.equal(application.session.status().mode, 'countdown');
  assert.equal(application.session.status().elapsed, beforePause);
  scheduler.frames(13);
  assert.equal(application.session.status().mode, 'playing');

  const beforeHidden = application.session.status().elapsed;
  const staleFrame = scheduler.peek();
  const renderedFrames = renderer.update.mock.callCount();
  const audioFrames = audio.update.mock.callCount();
  setHidden(true);
  assert.equal(application.session.status().mode, 'paused');
  assert.equal(scheduler.pendingCount, 0);
  scheduler.elapse(30_000);
  staleFrame(scheduler.now);
  assert.equal(application.session.status().elapsed, beforeHidden);
  assert.equal(renderer.update.mock.callCount(), renderedFrames);
  assert.equal(audio.update.mock.callCount(), audioFrames);

  setHidden(false);
  assert.equal(scheduler.pendingCount, 1);
  scheduler.step();
  assert.equal(application.session.status().mode, 'paused');
  assert.equal(application.session.status().elapsed, beforeHidden);
  application.resume();
  scheduler.frames(10);
  assert.equal(application.session.status().mode, 'countdown');
  assert.equal(application.session.status().elapsed, beforeHidden);
  scheduler.frames(13);
  const resumed = application.session.status();
  assert.equal(resumed.mode, 'playing');
  assert.ok(resumed.elapsed > beforeHidden);
  assert.ok(resumed.elapsed - beforeHidden < 0.25);
  assert.equal(scheduler.pendingCount, 1);
});

test('late audio unlock cannot play a cue in a quit, restarted, or disposed mission', async (t) => {
  for (const action of ['quit', 'restart', 'dispose']) {
    await t.test(action, async (t) => {
      const { application, audio, view, pendingUnlocks } = createApplicationHarness({
        deferAudioUnlock: true,
      });
      t.after(() => application.dispose());
      application.start();
      application.begin();
      assert.equal(pendingUnlocks.length, 1);

      if (action === 'restart') {
        application.pause();
        application.handleAction('restart');
        assert.equal(application.session.status().mode, 'countdown');
        assert.equal(pendingUnlocks.length, 2);
      } else {
        application[action]();
      }

      pendingUnlocks[0].resolve(true);
      await pendingUnlocks[0].promise;
      assert.equal(audio.cue.mock.callCount(), 0);
      assert.equal(view.notify.mock.callCount(), 0);

      if (action === 'restart') {
        pendingUnlocks[1].resolve(true);
        await pendingUnlocks[1].promise;
        assert.deepEqual(
          audio.cue.mock.calls.map((call) => call.arguments),
          [['countdown']],
        );
      }
    });
  }
});
