// input.js — one clear job: keyboard and mouse, turned into a plain
// input frame the simulation reads. No game logic lives here.

/** Fresh input state: keys held, mouse position, clicks queued. */
export function createInput() {
  return {
    keys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    clicked: null,
    scanPressed: false,
    collectHeld: false,
  };
}

/** Wire keyboard and mouse listeners onto the window and canvas. */
export function attachInput(input, canvas, onKey) {
  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    input.keys.add(event.key.toLowerCase());
    if (event.key.toLowerCase() === 'e') input.scanPressed = true;
    if (event.key.toLowerCase() === 'f') input.collectHeld = true;
    if (onKey) onKey(event.key.toLowerCase());
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
    if (event.key.toLowerCase() === 'f') input.collectHeld = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    input.mouseDown = true;
    const rect = canvas.getBoundingClientRect();
    input.clicked = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

/** Read the held keys into the frame the simulation steps with. */
export function readInputFrame(input) {
  const keys = input.keys;
  const turn = (keys.has('a') || keys.has('arrowleft') ? -1 : 0)
    + (keys.has('d') || keys.has('arrowright') ? 1 : 0);
  const thrust = keys.has('w') || keys.has('arrowup');
  const brake = keys.has('s') || keys.has('arrowdown');
  const frame = {
    thrust,
    turn,
    brake,
    scan: input.scanPressed,
    collect: input.collectHeld || input.mouseDown,
  };
  input.scanPressed = false;
  return frame;
}

/** Take and clear the queued canvas click, if any. */
export function takeClick(input) {
  const click = input.clicked;
  input.clicked = null;
  return click;
}
