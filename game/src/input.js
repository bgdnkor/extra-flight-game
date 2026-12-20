/**
 * Keyboard & mouse input controller for SKYLANCER: Aether Run v2.
 */
import { CANVAS_HEIGHT, CANVAS_WIDTH, clamp } from './config.js';
import { getUiButtons } from './renderer.js';

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  const state = {
    pitch: 0,
    roll: 0,
    boost: false,
    fireCannon: false,
    mouseDown: false,
    mousePitch: 0,
    mouseRoll: 0,
    aimOffsetX: 0,
    aimOffsetY: 0,
  };

  function recomputeAxes() {
    const up = keys.has('KeyW') || keys.has('ArrowUp');
    const down = keys.has('KeyS') || keys.has('ArrowDown');
    const left = keys.has('KeyA') || keys.has('ArrowLeft');
    const right = keys.has('KeyD') || keys.has('ArrowRight');
    state.pitch = (up ? 1 : 0) - (down ? 1 : 0);
    state.roll = (right ? 1 : 0) - (left ? 1 : 0);
    state.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
    state.fireCannon = keys.has('Space') || state.mouseDown;
  }

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((event.clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    };
  }

  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) e.preventDefault();
    callbacks.onUserGesture();

    if (!e.repeat) {
      if (code === 'KeyP' || code === 'Escape') callbacks.onTogglePause();
      else if (code === 'KeyM') callbacks.onToggleMute();
      else if (code === 'KeyC') callbacks.onToggleCamera();
      else if (code === 'KeyG') callbacks.onToggleGear();
      else if (code === 'KeyV') callbacks.onCycleFlaps();
      else if (code === 'KeyB' && callbacks.getScreen() === 'title') callbacks.onCycleBiome();
      else if (code === 'KeyH' && callbacks.getScreen() === 'title') callbacks.onToggleHangar();
      else if (code === 'KeyF') callbacks.onFireMissile();
      else if (code === 'KeyR') callbacks.onRestart();
      else if (code === 'KeyT') callbacks.onReturnTitle();
      else if (code === 'Enter') callbacks.onConfirm();
      else if (code === 'Space' && callbacks.getScreen() === 'title') callbacks.onConfirm();
      else if (code === 'ArrowLeft' && callbacks.getScreen() === 'title') callbacks.onCycleAirframe(-1);
      else if (code === 'ArrowRight' && callbacks.getScreen() === 'title') callbacks.onCycleAirframe(1);
    }

    keys.add(code);
    recomputeAxes();
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
    recomputeAxes();
  });

  canvas.addEventListener('mousemove', (e) => {
    const pos = toCanvasCoords(e);
    const nx = clamp((pos.x - CANVAS_WIDTH * 0.5) / (CANVAS_WIDTH * 0.5), -1, 1);
    const ny = clamp((pos.y - CANVAS_HEIGHT * 0.44) / (CANVAS_HEIGHT * 0.5), -1, 1);
    state.aimOffsetX = nx * 130;
    state.aimOffsetY = ny * 95;
    state.mouseRoll = Math.abs(nx) > 0.14 ? nx * 0.45 : 0;
    state.mousePitch = Math.abs(ny) > 0.14 ? -ny * 0.4 : 0;
  });

  canvas.addEventListener('mousedown', (e) => {
    callbacks.onUserGesture();
    const pos = toCanvasCoords(e);
    const screen = callbacks.getScreen();
    const buttons = getUiButtons(screen, callbacks.isHangarOpen ? callbacks.isHangarOpen() : false);

    for (let i = 0; i < buttons.length; i++) {
      const b = buttons[i];
      if (pos.x >= b.x && pos.x <= b.x + b.w && pos.y >= b.y && pos.y <= b.y + b.h) {
        callbacks.onUiButton(b);
        return;
      }
    }

    if (screen === 'play') {
      if (e.button === 2) callbacks.onFireMissile();
      else if (e.button === 0) {
        state.mouseDown = true;
        recomputeAxes();
      }
    }
  });

  window.addEventListener('mouseup', () => {
    if (state.mouseDown) {
      state.mouseDown = false;
      recomputeAxes();
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    getState() { return state; },
    reset() {
      keys.clear();
      state.mouseDown = false;
      state.mousePitch = 0;
      state.mouseRoll = 0;
      recomputeAxes();
    },
  };
}
