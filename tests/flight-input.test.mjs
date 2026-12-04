import assert from 'node:assert/strict';
import test from 'node:test';
import { FlightInput } from '../src/input/flight-input.js';

const ACTIONS = ['left', 'right', 'up', 'down', 'boost'];

// These are isolated event ports, not a document or a browser implementation.
// Each port implements only the element metadata consumed by FlightInput.
function buttonPort(action = null) {
  const button = new EventTarget();
  button.dataset = action ? { steer: action } : {};
  button.closest = (selector) => {
    if (selector === 'button,a') {
      return button;
    }
    if (selector === 'button[data-steer]' && action) {
      return button;
    }
    return null;
  };
  button.setPointerCapture = () => {};
  return button;
}

function dispatch(port, type, properties = {}) {
  const event = new Event(type, { cancelable: true });
  for (const [key, value] of Object.entries(properties)) {
    Object.defineProperty(event, key, { value });
  }
  port.dispatchEvent(event);
  return event;
}

function fixture(t) {
  const host = new EventTarget();
  const buttons = Object.fromEntries(ACTIONS.map((action) => [action, buttonPort(action)]));
  const commands = [];
  const changes = [];
  const context = { mode: 'playing', dialog: null, inputCount: 0 };
  const input = new FlightInput({
    host,
    buttons: Object.values(buttons),
    getMode: () => context.mode,
    getDialogId: () => context.dialog,
    onCommand: (command) => commands.push(command),
    onChange: (value) => changes.push({ ...value }),
    onInput: () => {
      context.inputCount += 1;
    },
  });
  t.after(() => input.dispose());
  const key = (type, code, properties = {}) => dispatch(host, type, { code, ...properties });
  return { host, buttons, commands, changes, context, input, key };
}

function assertIdle(input) {
  assert.deepEqual(input.value, Object.fromEntries(ACTIONS.map((action) => [action, false])));
}

test('Ctrl, Meta and Alt combinations never capture browser shortcuts or issue game commands', (t) => {
  const { input, buttons, commands, context, changes, key } = fixture(t);
  for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
    for (const code of ['KeyW', 'KeyC', 'KeyM', 'KeyP', 'Escape', 'Space', 'Enter', 'ShiftLeft']) {
      const event = key('keydown', code, { [modifier]: true, target: buttons.up });
      assert.equal(event.defaultPrevented, false, `${modifier} + ${code}`);
    }
  }
  assertIdle(input);
  assert.deepEqual(commands, []);
  assert.equal(context.inputCount, 0);
  assert.equal(changes.length, 0);

  key('keydown', 'ShiftLeft', { shiftKey: true });
  key('keydown', 'KeyW', { shiftKey: true });
  assert.equal(input.value.boost, true);
  assert.equal(input.value.up, true);
  key('keyup', 'ShiftLeft');
  assert.equal(input.value.boost, false);
  assert.equal(input.value.up, true);
});

test('Space and Enter hold every focused flight control until their own keyup', (t) => {
  const { input, buttons, context, key } = fixture(t);
  for (const action of ACTIONS) {
    for (const code of ['Space', 'Enter']) {
      const before = context.inputCount;
      const event = key('keydown', code, { target: buttons[action] });
      assert.equal(event.defaultPrevented, true);
      assert.deepEqual(
        input.value,
        Object.fromEntries(ACTIONS.map((name) => [name, name === action])),
      );
      key('keydown', code, { target: buttons[action], repeat: true });
      assert.equal(context.inputCount, before + 1);
      assert.equal(input.value[action], true);
      key('keyup', code);
      assertIdle(input);
    }
  }
});

test('keyboard bindings, activation keys and pointer IDs retain independent ownership', (t) => {
  const { input, buttons, host, key } = fixture(t);
  key('keydown', 'KeyW');
  key('keydown', 'Space', { target: buttons.up });
  key('keydown', 'Enter', { target: buttons.up });
  dispatch(buttons.up, 'pointerdown', { pointerId: 7 });
  dispatch(buttons.up, 'pointerdown', { pointerId: 8 });
  key('keyup', 'KeyW');
  key('keyup', 'Space');
  assert.equal(input.value.up, true);
  key('keyup', 'Enter');
  assert.equal(input.value.up, true);
  dispatch(host, 'pointerup', { pointerId: 7 });
  assert.equal(input.value.up, true);
  dispatch(host, 'pointerup', { pointerId: 8 });
  assertIdle(input);

  key('keydown', 'ShiftLeft', { shiftKey: true });
  key('keydown', 'Space', { target: buttons.left, shiftKey: true });
  assert.equal(input.value.left, true);
  assert.equal(input.value.boost, true);
  key('keyup', 'Space');
  assert.equal(input.value.left, false);
  assert.equal(input.value.boost, true);
});

test('button blur releases its activation without cancelling another source or retargeting repeats', (t) => {
  const { input, buttons, key } = fixture(t);
  key('keydown', 'ArrowUp');
  key('keydown', 'Space', { target: buttons.up });
  dispatch(buttons.up, 'blur');
  assert.equal(input.value.up, true);
  key('keyup', 'ArrowUp');
  assertIdle(input);

  key('keydown', 'Space', { repeat: true });
  key('keydown', 'Space', { target: buttons.right, repeat: true });
  assertIdle(input);
  key('keyup', 'Space');
  key('keydown', 'Space', { target: buttons.right });
  assert.equal(input.value.right, true);
  assert.equal(input.value.boost, false);
});

test('keyup always releases a held source after mode, focus, dialog and modifier changes', (t) => {
  const { input, buttons, context, key } = fixture(t);
  const editable = { closest: (selector) => (selector.startsWith('input,') ? editable : null) };
  key('keydown', 'KeyW');
  key('keydown', 'Space', { target: buttons.left });
  context.mode = 'paused';
  context.dialog = 'settings-dialog';
  key('keyup', 'KeyW', { target: editable, ctrlKey: true });
  key('keyup', 'Space', { target: editable, metaKey: true });
  assertIdle(input);
  context.mode = 'playing';
  context.dialog = null;
  key('keydown', 'Space');
  assert.equal(input.value.boost, true);
  assert.equal(input.value.left, false);
});

test('host blur and disposal clear every held source and remove event subscriptions', (t) => {
  const { input, buttons, host, commands, changes, context, key } = fixture(t);
  const hold = () => {
    key('keydown', 'KeyW');
    key('keydown', 'Enter', { target: buttons.left });
    dispatch(buttons.boost, 'pointerdown', { pointerId: 4 });
  };
  hold();
  dispatch(host, 'blur');
  assertIdle(input);
  hold();
  input.dispose();
  assertIdle(input);
  const changeCount = changes.length;
  const inputCount = context.inputCount;
  hold();
  key('keydown', 'KeyM');
  dispatch(host, 'pointerup', { pointerId: 4 });
  dispatch(buttons.left, 'blur');
  input.dispose();
  assertIdle(input);
  assert.deepEqual(commands, []);
  assert.equal(changes.length, changeCount);
  assert.equal(context.inputCount, inputCount);
});

test('pointer cancellation and failed capture leave other held sources intact', (t) => {
  const { input, buttons, host, key } = fixture(t);
  buttons.up.setPointerCapture = () => {
    throw new Error('Pointer capture is unavailable');
  };
  key('keydown', 'Space', { target: buttons.up });
  dispatch(buttons.up, 'pointerdown', { pointerId: 1 });
  dispatch(buttons.up, 'pointercancel', { pointerId: 1 });
  assert.equal(input.value.up, true);
  dispatch(buttons.up, 'pointerdown', { pointerId: 2 });
  key('keyup', 'Space');
  assert.equal(input.value.up, true);
  dispatch(buttons.up, 'lostpointercapture', { pointerId: 2 });
  assertIdle(input);
  dispatch(buttons.up, 'pointerdown', { pointerId: 3 });
  dispatch(host, 'pointerup', { pointerId: 3 });
  assertIdle(input);
});

test('ordinary buttons, editable controls and open dialogs retain their native key behavior', (t) => {
  const { input, buttons, context, commands, key } = fixture(t);
  const ordinary = buttonPort();
  const unregistered = buttonPort('left');
  const editable = { closest: (selector) => (selector.startsWith('input,') ? editable : null) };
  for (const target of [ordinary, unregistered, editable]) {
    for (const code of ['Space', 'Enter']) {
      assert.equal(key('keydown', code, { target }).defaultPrevented, false);
    }
  }
  key('keydown', 'KeyM', { target: editable });
  key('keydown', 'ArrowUp', { target: editable });
  context.dialog = 'settings-dialog';
  assert.equal(key('keydown', 'Space', { target: buttons.up }).defaultPrevented, false);
  assert.equal(key('keydown', 'Enter', { target: buttons.up }).defaultPrevented, false);
  key('keydown', 'KeyC');
  assertIdle(input);
  assert.deepEqual(commands, []);
});
