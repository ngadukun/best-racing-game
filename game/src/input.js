// Neon Drift Loop — keyboard and mouse input. The game reads this one
// object; nothing else touches key or pointer events.

const KEYMAP = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'drift',
  Enter: 'confirm',
  KeyR: 'restart',
  KeyP: 'pause',
  Escape: 'pause',
};

export function makeInput(canvas) {
  const keys = new Set();
  const input = {
    keys,
    // Last click inside the canvas, in canvas pixels, consumed by the game.
    click: null,
    // True on the frame a key goes down (for menus), cleared by the game.
    pressed: new Set(),
  };

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (action) {
      e.preventDefault();
      if (!keys.has(action)) input.pressed.add(action);
      keys.add(action);
    }
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  });
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.click = {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  });

  return input;
}

// Steering + pedals from the current key state: {steer, throttle, brake, drift}.
export function driveControls(input) {
  const left = input.keys.has('left') ? 1 : 0;
  const right = input.keys.has('right') ? 1 : 0;
  return {
    steer: right - left,
    throttle: input.keys.has('up') ? 1 : 0,
    brake: input.keys.has('down') ? 1 : 0,
    drift: input.keys.has('drift'),
  };
}
