// Keyboard input: arrows/WASD drive, Shift drifts, Space fires the held item.
// Also a touch-free, mouse-free mapping so keyboard alone plays the whole race.

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered, cleared each frame
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      this.pressed.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }

  /** Player control for this frame: { throttle, steer, drift, fire }. */
  control() {
    const k = this.keys;
    const up = k.has('ArrowUp') || k.has('KeyW');
    const down = k.has('ArrowDown') || k.has('KeyS');
    let steer = 0;
    if (k.has('ArrowLeft') || k.has('KeyA')) steer -= 1;
    if (k.has('ArrowRight') || k.has('KeyD')) steer += 1;
    return {
      throttle: up ? 1 : down ? -1 : 0,
      steer,
      drift: k.has('ShiftLeft') || k.has('ShiftRight'),
      fire: this.pressed.has('Space') || this.pressed.has('KeyE'),
    };
  }

  /** True only on the frame a key went down. */
  tapped(code) { return this.pressed.has(code); }

  endFrame() { this.pressed.clear(); }
}
