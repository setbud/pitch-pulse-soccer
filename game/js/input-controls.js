// Keyboard and mouse input handling: movement, 2.5D unprojected cursor aiming, shot charge, passing, tackling, and live tactics shortcuts.

import { PHYSICS, VIEWPORT } from './config.js';
import { unprojectScreen } from './broadcast-camera.js';

export function createInputController(canvas, handlers = {}) {
  const keys = new Set();
  const touch = {
    moveX: 0,
    moveY: 0,
    autoSprint: false,
    sprintHeld: false,
    pressHeld: false,
  };
  const state = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    mouseX: VIEWPORT.width * 0.65,
    mouseY: VIEWPORT.height * 0.5,
    mouseActive: false,
    passPressed: false,
    lobPressed: false,
    tacklePressed: false,
    pressHeld: false,
    switchPressed: false,
    chargingShot: false,
    shotChargeSec: 0,
    shootReleased: false,
    releasedChargeRatio: 0,
  };

  function updateMouseCoords(event) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const screenX = ((event.clientX - rect.left) / rect.width) * VIEWPORT.width;
    const screenY = ((event.clientY - rect.top) / rect.height) * VIEWPORT.height;
    const world = unprojectScreen(screenX, screenY);
    state.mouseX = world.x;
    state.mouseY = world.y;
    state.mouseActive = true;
  }

  function onKeyDown(event) {
    const code = event.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      event.preventDefault();
    }
    if (event.repeat) return;

    if (code === 'KeyP' || code === 'Escape') {
      if (handlers.onTogglePause) handlers.onTogglePause();
      return;
    }
    if (code === 'KeyR') {
      if (handlers.onRestart) handlers.onRestart();
      return;
    }
    if (code === 'KeyM') {
      if (handlers.onToggleMute) handlers.onToggleMute();
      return;
    }
    if (code === 'KeyV') {
      if (handlers.onToggleVoice) handlers.onToggleVoice();
      return;
    }
    if (code === 'KeyF') {
      if (handlers.onToggleFullscreen) handlers.onToggleFullscreen();
      return;
    }
    if (code === 'Digit1') {
      if (handlers.onSetMentality) handlers.onSetMentality('defend');
      return;
    }
    if (code === 'Digit2') {
      if (handlers.onSetMentality) handlers.onSetMentality('balanced');
      return;
    }
    if (code === 'Digit3') {
      if (handlers.onSetMentality) handlers.onSetMentality('attack');
      return;
    }

    keys.add(code);
    if (handlers.onUserGesture) handlers.onUserGesture();

    if (code === 'KeyJ') state.passPressed = true;
    if (code === 'KeyU') state.lobPressed = true;
    if (code === 'KeyL' || code === 'Space') {
      state.tacklePressed = true;
      state.pressHeld = true;
    }
    if (code === 'KeyQ' || code === 'Tab') {
      event.preventDefault();
      state.switchPressed = true;
    }
    if (code === 'KeyK') {
      state.chargingShot = true;
      state.shotChargeSec = 0;
    }
  }

  function onKeyUp(event) {
    const code = event.code;
    keys.delete(code);

    if (code === 'KeyL' || code === 'Space') {
      state.pressHeld = keys.has('KeyL') || keys.has('Space');
    }
    if (code === 'KeyK' && state.chargingShot) {
      state.chargingShot = false;
      state.shootReleased = true;
      state.releasedChargeRatio = Math.min(1, state.shotChargeSec / PHYSICS.shotMaxChargeSec);
      state.shotChargeSec = 0;
    }
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch') return;
    updateMouseCoords(event);
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch') return;
    updateMouseCoords(event);
    if (handlers.onUserGesture) handlers.onUserGesture();
    if (event.button === 0) {
      state.passPressed = true;
    } else if (event.button === 1) {
      event.preventDefault();
      state.lobPressed = true;
    } else if (event.button === 2) {
      state.chargingShot = true;
      state.shotChargeSec = 0;
    }
  }

  function onPointerUp(event) {
    if (event.pointerType === 'touch') return;
    if (event.button === 2 && state.chargingShot) {
      state.chargingShot = false;
      state.shootReleased = true;
      state.releasedChargeRatio = Math.min(1, state.shotChargeSec / PHYSICS.shotMaxChargeSec);
      state.shotChargeSec = 0;
    }
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  function onBlur() {
    keys.clear();
    state.chargingShot = false;
    state.pressHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    state,
    step(dt) {
      const left = keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0;
      const right = keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0;
      const up = keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0;
      const down = keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0;
      const kbX = right - left;
      const kbY = down - up;

      if (Math.abs(kbX) > 0 || Math.abs(kbY) > 0) {
        state.moveX = kbX;
        state.moveY = kbY;
      } else {
        state.moveX = touch.moveX;
        state.moveY = touch.moveY;
      }

      state.sprint =
        keys.has('ShiftLeft') || keys.has('ShiftRight') || touch.sprintHeld || touch.autoSprint;
      state.pressHeld = keys.has('KeyL') || keys.has('Space') || touch.pressHeld;

      if (state.chargingShot) {
        state.shotChargeSec = Math.min(PHYSICS.shotMaxChargeSec, state.shotChargeSec + dt);
      }
    },
    setTouchMove(mx, my, autoSprint) {
      touch.moveX = mx;
      touch.moveY = my;
      touch.autoSprint = Boolean(autoSprint);
      if (Math.hypot(mx, my) > 0.1) state.mouseActive = false;
    },
    setTouchSprint(held) {
      touch.sprintHeld = Boolean(held);
    },
    triggerTouchPass() {
      state.mouseActive = false;
      state.passPressed = true;
    },
    triggerTouchLob() {
      state.mouseActive = false;
      state.lobPressed = true;
    },
    triggerTouchSwitch() {
      state.switchPressed = true;
    },
    beginTouchShotCharge() {
      state.mouseActive = false;
      state.chargingShot = true;
      state.shotChargeSec = 0;
    },
    releaseTouchShotCharge() {
      if (!state.chargingShot) return;
      state.chargingShot = false;
      state.shootReleased = true;
      state.releasedChargeRatio = Math.min(1, state.shotChargeSec / PHYSICS.shotMaxChargeSec);
      state.shotChargeSec = 0;
    },
    setTouchTacklePress(held) {
      touch.pressHeld = Boolean(held);
      if (held) state.tacklePressed = true;
    },
    getChargeRatio() {
      return state.chargingShot ? Math.min(1, state.shotChargeSec / PHYSICS.shotMaxChargeSec) : 0;
    },
    consumeEdges() {
      state.passPressed = false;
      state.lobPressed = false;
      state.tacklePressed = false;
      state.switchPressed = false;
      state.shootReleased = false;
      state.releasedChargeRatio = 0;
    },
  };
}
