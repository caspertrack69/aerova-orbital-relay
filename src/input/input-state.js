export const KEY_BINDINGS = Object.freeze({
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'boost',
  ShiftLeft: 'boost',
  ShiftRight: 'boost',
});
const ACTIONS = Object.freeze(['left', 'right', 'up', 'down', 'boost']);

/** Keyboard and multiple pointers may hold the same action independently. */
export class InputState {
  constructor() {
    this.keys = new Map();
    this.pointers = new Map();
    this.value = Object.fromEntries(ACTIONS.map((action) => [action, false]));
  }

  /** A focused control can assign its action to Space or Enter for this press. */
  keyDown(code, action = KEY_BINDINGS[code]) {
    if (!ACTIONS.includes(action)) {
      return false;
    }
    this.keys.set(code, action);
    this.refresh();
    return true;
  }

  keyUp(code) {
    this.keys.delete(code);
    this.refresh();
  }

  pointerDown(id, action) {
    if (!ACTIONS.includes(action)) {
      return false;
    }
    this.pointers.set(id, action);
    this.refresh();
    return true;
  }

  pointerUp(id) {
    this.pointers.delete(id);
    this.refresh();
  }

  refresh() {
    for (const action of ACTIONS) {
      this.value[action] = false;
    }
    for (const action of this.keys.values()) {
      this.value[action] = true;
    }
    for (const action of this.pointers.values()) {
      this.value[action] = true;
    }
  }

  clear() {
    this.keys.clear();
    this.pointers.clear();
    this.refresh();
  }
}
