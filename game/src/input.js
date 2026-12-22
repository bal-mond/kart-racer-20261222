// input.js — keyboard (arrows/WASD, Shift drift, Space item) and mouse
// steering. Exposes one polled state plus one-shot action callbacks.

export function makeInput(canvas, actions) {
  const keys = new Set();
  const state = {
    left: false, right: false, up: false, down: false,
    drift: false, mouseSteer: 0, mouseDown: false,
  };

  function refresh() {
    state.left = keys.has('ArrowLeft') || keys.has('KeyA');
    state.right = keys.has('ArrowRight') || keys.has('KeyD');
    state.up = keys.has('ArrowUp') || keys.has('KeyW');
    state.down = keys.has('ArrowDown') || keys.has('KeyS');
    state.drift = keys.has('ShiftLeft') || keys.has('ShiftRight');
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    refresh();
    if (e.code === 'Space') actions.onItem();
    if (e.code === 'KeyP' || e.code === 'Escape') actions.onPause();
    if (e.code === 'KeyM') actions.onMute();
    if (e.code === 'KeyR') actions.onRestart();
    if (e.code === 'Enter') actions.onStart();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); refresh(); });
  window.addEventListener('blur', () => { keys.clear(); state.mouseDown = false; state.mouseSteer = 0; refresh(); });

  canvas.addEventListener('pointerdown', (e) => {
    state.mouseDown = true;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    if (x < 0.2 && y > 0.72) actions.onItem();        // click the item slot
    else actions.onCanvasTap();
  });
  window.addEventListener('pointerup', () => { state.mouseDown = false; state.mouseSteer = 0; });
  canvas.addEventListener('pointermove', (e) => {
    if (!state.mouseDown) return;
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    state.mouseSteer = Math.max(-1, Math.min(1, (x - 0.5) * 2.4));
  });

  // Steering axis in [-1, 1]: keys win, mouse drag fills in.
  state.steerAxis = () => {
    const keyAxis = (state.right ? 1 : 0) - (state.left ? 1 : 0);
    return keyAxis !== 0 ? keyAxis : state.mouseSteer;
  };
  return state;
}
