// Keyboard and mouse input: WASD/arrows to drive, SHIFT to drift, SPACE or
// a click to use the held item, plus pause, restart and mute keys.

export function createInputState() {
  return {
    keys: new Set(),
    steer: 0, throttle: 0, brake: 0, drift: false,
    itemPressed: false, startPressed: false,
    pausePressed: false, restartPressed: false, mutePressed: false,
  };
}

export function bindKeyboardAndMouse(canvas, input) {
  const down = (event) => {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(key);
    if (key === ' ' || key === 'e') input.itemPressed = true;
    if (key === 'enter') input.startPressed = true;
    if (key === 'p' || key === 'escape') input.pausePressed = true;
    if (key === 'r') input.restartPressed = true;
    if (key === 'm') input.mutePressed = true;
  };
  const up = (event) => input.keys.delete(event.key.toLowerCase());
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointerdown', () => {
    input.startPressed = true;
    input.itemPressed = true;
  });
  window.addEventListener('blur', () => input.keys.clear());
}

export function readDrivingInput(input) {
  const keys = input.keys;
  const left = keys.has('a') || keys.has('arrowleft');
  const right = keys.has('d') || keys.has('arrowright');
  input.steer = (right ? 1 : 0) - (left ? 1 : 0);
  input.throttle = keys.has('w') || keys.has('arrowup') ? 1 : 0;
  input.brake = keys.has('s') || keys.has('arrowdown') ? 1 : 0;
  input.drift = keys.has('shift');
  return input;
}

export function consumePresses(input) {
  const presses = {
    item: input.itemPressed,
    start: input.startPressed,
    pause: input.pausePressed,
    restart: input.restartPressed,
    mute: input.mutePressed,
  };
  input.itemPressed = false;
  input.startPressed = false;
  input.pausePressed = false;
  input.restartPressed = false;
  input.mutePressed = false;
  return presses;
}
