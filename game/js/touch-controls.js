// Multi-touch mobile gamepad: left-thumb analog virtual joystick & right-thumb action buttons.

export function createTouchController(inputController, handlers = {}) {
  const padEl = document.getElementById('touch-gamepad');
  const stickZone = document.getElementById('touch-stick-zone');
  const stickKnob = document.getElementById('touch-stick-knob');
  const btnPass = document.getElementById('touch-btn-pass');
  const btnShoot = document.getElementById('touch-btn-shoot');
  const btnLob = document.getElementById('touch-btn-lob');
  const btnTackle = document.getElementById('touch-btn-tackle');
  const btnSprint = document.getElementById('touch-btn-sprint');
  const btnSwitch = document.getElementById('touch-btn-switch');

  if (!padEl || !stickZone || !stickKnob) {
    return { destroy() {} };
  }

  let stickPointerId = null;
  let stickCenterX = 0;
  let stickCenterY = 0;
  const maxRadius = 42;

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
      inputController.setTouchMove(0, 0, false);
    } else {
      // Pushing joystick cleanly to the outer rim (>88%) engages smooth auto-sprint
      inputController.setTouchMove(Math.cos(angle) * norm, Math.sin(angle) * norm, norm > 0.88);
    }
  }

  function resetStick() {
    stickPointerId = null;
    stickKnob.style.transform = 'translate(0px, 0px)';
    stickZone.classList.remove('is-active');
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

  bindHoldButton(btnPass, () => inputController.triggerTouchPass(), null);
  bindHoldButton(btnLob, () => inputController.triggerTouchLob(), null);
  bindHoldButton(btnSwitch, () => inputController.triggerTouchSwitch(), null);
  bindHoldButton(
    btnShoot,
    () => inputController.beginTouchShotCharge(),
    () => inputController.releaseTouchShotCharge()
  );
  bindHoldButton(
    btnTackle,
    () => inputController.setTouchTacklePress(true),
    () => inputController.setTouchTacklePress(false)
  );
  bindHoldButton(
    btnSprint,
    () => inputController.setTouchSprint(true),
    () => inputController.setTouchSprint(false)
  );

  return {
    reset: resetStick,
  };
}
