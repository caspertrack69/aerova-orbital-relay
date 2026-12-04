import { DisposableScope } from '../core/disposable-scope.js';
import { InputState, KEY_BINDINGS } from './input-state.js';

/** Browser input adapter. It emits commands; it never changes game/UI state. */
export class FlightInput {
  constructor({ host, buttons, getMode, getDialogId, onCommand, onChange, onInput }) {
    this.state = new InputState();
    this.scope = new DisposableScope(host);
    this.onChange = onChange;
    this.buttonKeys = new Map();
    const steeringButtons = new Set(buttons);
    const publish = () => onChange(this.state.value);

    this.scope.listen(host, 'keydown', (event) => {
      // Leave browser and operating-system shortcuts alone. Shift remains thrust.
      if (event.ctrlKey || event.metaKey || event.altKey) {
        return;
      }
      const editable = event.target?.closest?.('input,select,textarea,[contenteditable="true"]');
      if (editable) {
        return;
      }

      // A held activation key keeps its original owner, even after focus moves.
      // Blur releases its action; repeats cannot turn that same press into thrust.
      if (event.repeat && this.buttonKeys.has(event.code)) {
        event.preventDefault();
        return;
      }
      const dialog = getDialogId();
      if (event.code === 'KeyM' && !event.repeat) {
        onCommand('mute');
        return;
      }
      if (event.code === 'KeyP' && !event.repeat && dialog === 'pause-dialog') {
        event.preventDefault();
        onCommand('resume');
        return;
      }
      if (['Escape', 'KeyP'].includes(event.code) && !event.repeat && !dialog) {
        if (['playing', 'countdown', 'paused'].includes(getMode())) {
          event.preventDefault();
          onCommand(getMode() === 'paused' ? 'resume' : 'pause');
        }
        return;
      }
      if (event.code === 'KeyC' && !event.repeat && getMode() === 'playing' && !dialog) {
        onCommand('camera');
        return;
      }
      const button = event.target?.closest?.('button[data-steer]');
      if (
        ['Space', 'Enter'].includes(event.code) &&
        steeringButtons.has(button) &&
        getMode() === 'playing' &&
        !dialog
      ) {
        event.preventDefault();
        if (event.repeat || !this.state.keyDown(event.code, button.dataset.steer)) {
          return;
        }
        this.buttonKeys.set(event.code, button);
        publish();
        onInput();
        return;
      }
      // Preserve native keyboard activation of a focused button/link.
      if (event.code === 'Space' && event.target?.closest?.('button,a')) {
        return;
      }
      if (getMode() === 'playing' && !dialog && Object.hasOwn(KEY_BINDINGS, event.code)) {
        event.preventDefault();
        this.state.keyDown(event.code);
        publish();
        onInput();
      }
    });
    this.scope.listen(host, 'keyup', (event) => {
      this.state.keyUp(event.code);
      this.buttonKeys.delete(event.code);
      publish();
    });
    this.scope.listen(host, 'blur', () => this.clear());

    const release = (event) => {
      this.state.pointerUp(event.pointerId);
      publish();
    };
    for (const button of steeringButtons) {
      this.scope.listen(button, 'blur', () => {
        for (const [code, owner] of this.buttonKeys) {
          if (owner === button) {
            this.state.keyUp(code);
          }
        }
        publish();
      });
      this.scope.listen(button, 'pointerdown', (event) => {
        if (getMode() !== 'playing' || getDialogId()) {
          return;
        }
        event.preventDefault();
        if (!this.state.pointerDown(event.pointerId, button.dataset.steer)) {
          return;
        }
        try {
          button.setPointerCapture?.(event.pointerId);
        } catch {
          // Global pointerup and blur cleanup also release uncaptured pointers.
        }
        publish();
        onInput();
      });
      this.scope.listen(button, 'pointercancel', release);
      this.scope.listen(button, 'lostpointercapture', release);
    }
    this.scope.listen(host, 'pointerup', release);
    this.scope.listen(host, 'pointercancel', release);
  }

  get value() {
    return this.state.value;
  }

  clear() {
    this.state.clear();
    this.buttonKeys.clear();
    this.onChange(this.state.value);
  }

  dispose() {
    if (this.scope.disposed) {
      return;
    }
    this.clear();
    this.scope.dispose();
  }
}
