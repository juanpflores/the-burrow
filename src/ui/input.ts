import type { InputState } from '../game/types';

/**
 * Keyboard input manager.
 *
 * Held keys (movement) are level-triggered; action keys are edge-triggered
 * "pressed" flags that latch until consumed once per frame.
 *
 * Controls: WASD/arrows move, Space roll, J/Z light attack, K/X heavy attack,
 * H/C heal flask, Enter confirm.
 */
export class InputManager {
  private held = new Set<string>();
  private state: InputState = {
    up: false, down: false, left: false, right: false,
    attackPressed: false, heavyPressed: false,
    rollPressed: false, healPressed: false,
    confirmPressed: false,
  };

  constructor() {
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => this.held.clear());
  }

  private onKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (this.isGameKey(code)) e.preventDefault();
    if (this.held.has(code)) return; // ignore key repeat
    this.held.add(code);

    switch (code) {
      case 'Space':
        this.state.rollPressed = true;
        this.state.confirmPressed = true;
        break;
      case 'KeyJ':
      case 'KeyZ':
        this.state.attackPressed = true;
        break;
      case 'KeyK':
      case 'KeyX':
        this.state.heavyPressed = true;
        break;
      case 'KeyH':
      case 'KeyC':
        this.state.healPressed = true;
        break;
      case 'Enter':
        this.state.confirmPressed = true;
        break;
    }
  }

  private onKeyUp(e: KeyboardEvent): void {
    this.held.delete(e.code);
  }

  private isGameKey(code: string): boolean {
    return [
      'KeyW', 'KeyA', 'KeyS', 'KeyD',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'Space', 'KeyJ', 'KeyZ', 'KeyK', 'KeyX', 'KeyH', 'KeyC', 'Enter',
    ].includes(code);
  }

  /** Current input snapshot (movement is live; pressed flags latch until consumed). */
  getState(): InputState {
    this.state.up = this.held.has('KeyW') || this.held.has('ArrowUp');
    this.state.down = this.held.has('KeyS') || this.held.has('ArrowDown');
    this.state.left = this.held.has('KeyA') || this.held.has('ArrowLeft');
    this.state.right = this.held.has('KeyD') || this.held.has('ArrowRight');
    return this.state;
  }

  /** Clear edge-triggered flags; call once at the end of each frame. */
  consumePressed(): void {
    this.state.attackPressed = false;
    this.state.heavyPressed = false;
    this.state.rollPressed = false;
    this.state.healPressed = false;
    this.state.confirmPressed = false;
  }
}