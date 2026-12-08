// Simplified context-sensitive mobile gamepad: analog stick with auto-sprint rim + 3 ergonomic thumb buttons (Attack: SHOOT/PASS/LOB · Defense: TKL/SWP/PRS).

export function createTouchController(inputController, handlers = {}) {
  const padEl = document.getElementById('touch-gamepad');
  const clusterEl = document.getElementById('touch-cluster');
  const stickZone = document.getElementById('touch-stick-zone');
  const stickKnob = document.getElementById('touch-stick-knob');
  const btnPass = document.getElementById('touch-btn-pass');
  const btnShoot = document.getElementById('touch-btn-shoot');
  const btnAux = document.getElementById('touch-btn-aux');

  if (!padEl || !stickZone || !stickKnob) {
    return { syncContext() {}, reset() {} };
  }

  let stickPointerId = null;
  let stickCenterX = 0;
  let stickCenterY = 0;
  let currentMode = 'attack';
  const maxRadius = 42;

  function isOffense() {
    return handlers.isHomePossession ? handlers.isHomePossession() : true;
  }

  function enableTouchMode() {
    document.body.classList.add('is-touch');
    if (handlers.onUserGesture) handlers.onUserGesture();
  }

  window.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType === 'touch') enableTouchMode();
      else if (event.pointerType === 'mouse') document.body.classList.remove('is-touch');
    },
    { passive: true }
  );

  function updateStickVector(clientX, clientY) {
    const dx = clientX - stickCenterX;
    const dy = clientY - stickCenterY;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 2 ? Math.cos(angle) * clamped : 0;
    const ky = dist > 2 ? Math.sin(angle) * clamped : 0;

    stickKnob.style.transform = `translate(${kx.toFixed(1)}px, ${ky.toFixed(1)}px)`;

    const norm = clamped / maxRadius;
    if (norm < 0.14) {
      stickZone.classList.remove('is-sprinting');
      inputController.setTouchMove(0, 0, false);
    } else {
      // Pushing joystick cleanly past 72% engages smooth automatic sprint!
      const autoSprint = norm > 0.72;
      stickZone.classList.toggle('is-sprinting', autoSprint);
      inputController.setTouchMove(Math.cos(angle) * norm, Math.sin(angle) * norm, autoSprint);
    }
  }

  function resetStick() {
    stickPointerId = null;
    stickKnob.style.transform = 'translate(0px, 0px)';
    stickZone.classList.remove('is-active', 'is-sprinting');
    inputController.setTouchMove(0, 0, false);
  }

  stickZone.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    enableTouchMode();
    if (stickPointerId !== null) return;
    stickPointerId = event.pointerId;
    stickZone.setPointerCapture(event.pointerId);
    const rect = stickZone.getBoundingClientRect();
    stickCenterX = rect.left + rect.width * 0.5;
    stickCenterY = rect.top + rect.height * 0.5;
    stickZone.classList.add('is-active');
    updateStickVector(event.clientX, event.clientY);
  });

  stickZone.addEventListener('pointermove', (event) => {
    if (event.pointerId !== stickPointerId) return;
    event.preventDefault();
    updateStickVector(event.clientX, event.clientY);
  });

  stickZone.addEventListener('pointerup', (event) => {
    if (event.pointerId !== stickPointerId) return;
    resetStick();
  });

  stickZone.addEventListener('pointercancel', (event) => {
    if (event.pointerId !== stickPointerId) return;
    resetStick();
  });

  function bindHoldButton(btn, onDown, onUp) {
    if (!btn) return;
    let activeId = null;

    btn.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      enableTouchMode();
      activeId = event.pointerId;
      btn.setPointerCapture(event.pointerId);
      btn.classList.add('is-pressed');
      if (onDown) onDown();
    });

    function release(event) {
      if (event.pointerId !== activeId) return;
      activeId = null;
      btn.classList.remove('is-pressed');
      if (onUp) onUp();
    }

    btn.addEventListener('pointerup', release);
    btn.addEventListener('pointercancel', release);
  }

  // Primary button: SHOOT (charge & release) on offense / TACKLE on defense
  bindHoldButton(
    btnShoot,
    () => {
      if (isOffense()) {
        inputController.beginTouchShotCharge();
      } else {
        inputController.setTouchTacklePress(true);
      }
    },
    () => {
      inputController.releaseTouchShotCharge();
      inputController.setTouchTacklePress(false);
    }
  );

  // Secondary button: PASS on offense / SWITCH player on defense
  bindHoldButton(
    btnPass,
    () => {
      if (isOffense()) {
        inputController.triggerTouchPass();
      } else {
        inputController.triggerTouchSwitch();
      }
    },
    null
  );

  // Aux button: LOB on offense / TEAM PRESS on defense
  bindHoldButton(
    btnAux,
    () => {
      if (isOffense()) {
        inputController.triggerTouchLob();
      } else {
        inputController.setTouchTacklePress(true);
      }
    },
    () => {
      inputController.setTouchTacklePress(false);
    }
  );

  function syncContext(hasBall) {
    const nextMode = hasBall ? 'attack' : 'defense';
    if (nextMode === currentMode) return;
    currentMode = nextMode;
    if (clusterEl) clusterEl.dataset.mode = nextMode;
    if (btnShoot) btnShoot.textContent = hasBall ? 'SHOOT' : 'TACKLE';
    if (btnPass) btnPass.textContent = hasBall ? 'PASS' : 'SWITCH';
    if (btnAux) btnAux.textContent = hasBall ? 'LOB' : 'PRESS';
  }

  return {
    reset: resetStick,
    syncContext,
  };
}
