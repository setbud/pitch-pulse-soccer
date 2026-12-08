// 3D soccer ball physics: lofted vertical arcs, Magnus curl spin, wind drift, wet turf drag, post clangs, and goal detection.

import { PHYSICS, PITCH } from './config.js';
import { computeWindForce, getAtmospherePreset } from './weather-lighting.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    spin: 0,
    rollAngle: 0,
    radius: PHYSICS.ballRadius,
    impactSquash: 0,
    isShot: false,
    shotTeam: null,
    shotOnTargetCounted: false,
    trail: [],
  };
}

export function resetBallToSpot(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spin = 0;
  ball.isShot = false;
  ball.shotTeam = null;
  ball.shotOnTargetCounted = false;
  ball.trail.length = 0;
}

export function kickBall(ball, vx, vy, vz = 0, spin = 0, options = {}) {
  const speed2d = Math.hypot(vx, vy);
  const scale = speed2d > PHYSICS.maxBallSpeed ? PHYSICS.maxBallSpeed / speed2d : 1;
  ball.vx = vx * scale;
  ball.vy = vy * scale;
  ball.vz = Math.max(0, vz);
  ball.spin = spin;
  ball.impactSquash = options.isShot ? 0.34 : 0.16;
  ball.isShot = Boolean(options.isShot);
  ball.shotTeam = options.isShot ? options.team ?? null : null;
  ball.shotOnTargetCounted = false;
}

function recordTrailPoint(ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 210 || ball.z > 6) {
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, speed });
    if (ball.trail.length > 22) ball.trail.shift();
  } else if (ball.trail.length > 0) {
    ball.trail.shift();
  }
}

function resolvePostCollision(ball, postX, postY, callbacks) {
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const dist = Math.hypot(dx, dy);
  const minDist = ball.radius + 5.5;
  if (dist > 0.001 && dist < minDist && ball.z <= PITCH.goalHeight + 4) {
    const nx = dx / dist;
    const ny = dy / dist;
    ball.x = postX + nx * minDist;
    ball.y = postY + ny * minDist;
    const vn = ball.vx * nx + ball.vy * ny;
    if (vn < 0) {
      ball.vx -= 1.78 * vn * nx;
      ball.vy -= 1.78 * vn * ny;
      ball.vx *= 0.85;
      ball.vy *= 0.85;
      if (callbacks.onPostHit) callbacks.onPostHit(Math.abs(vn));
    }
    return true;
  }
  return false;
}

export function updateBallPhysics(state, dt, callbacks = {}) {
  const ball = state.ball;
  const prevX = ball.x;
  const prevY = ball.y;

  // Decay elastic squash-and-stretch impulse
  if (ball.impactSquash > 0) {
    ball.impactSquash = Math.max(0, ball.impactSquash - dt * 2.4);
  }

  // If a player currently controls the ball, still check walk-in goal-line crossings!
  if (state.carrierId) {
    ball.trail.length = 0;
    if (state.phase === 'playing') {
      const gTop = PITCH.centerY - PITCH.goalWidth * 0.5;
      const gBot = PITCH.centerY + PITCH.goalWidth * 0.5;
      const inMouth = ball.y > gTop + 4 && ball.y < gBot - 4;
      if (inMouth && ball.x > PITCH.right + 2) {
        if (callbacks.onGoal) callbacks.onGoal('home');
      } else if (inMouth && ball.x < PITCH.left - 2) {
        if (callbacks.onGoal) callbacks.onGoal('away');
      }
    }
    return;
  }

  // Apply Magnus-style curve perpendicular to horizontal velocity while moving fast
  const horizSpeed = Math.hypot(ball.vx, ball.vy);
  if (horizSpeed > 80 && Math.abs(ball.spin) > 0.01) {
    const perpX = -ball.vy / horizSpeed;
    const perpY = ball.vx / horizSpeed;
    const curve = ball.spin * PHYSICS.ballSpinAcceleration * 1.15 * dt;
    ball.vx += perpX * curve;
    ball.vy += perpY * curve;
    ball.spin *= Math.max(0, 1 - dt * 1.45);
  }

  // Apply dynamic stadium wind drift to lofted passes and rising shots
  if (ball.z > 4 && state.weather) {
    const wind = computeWindForce(state.weather);
    ball.vx += wind.ax * dt;
    ball.vy += wind.ay * dt;
  }

  // Integrate 3D position
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  // Vertical gravity and turf bounce (always clamp z >= 0 even when a steep falling shot crosses 0 in one tick!)
  if (ball.z > 0 || ball.vz > 0) {
    ball.vz -= PHYSICS.gravityZ * dt;
  }
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -48) {
      ball.vz = -ball.vz * PHYSICS.ballBounceRestitution;
      ball.impactSquash = Math.min(0.28, Math.abs(ball.vz) / 620);
      if (callbacks.onBounce) callbacks.onBounce(ball.vz);
    } else if (ball.vz < 0) {
      ball.vz = 0;
    }
  }

  // Horizontal air vs turf drag (wet Storm Rain turf has lower drag for slick skidding passes!)
  const preset = getAtmospherePreset(state.weather);
  const turfDrag = PHYSICS.ballTurfDrag * preset.turfDragScale;
  const drag = ball.z > 1 ? PHYSICS.ballAirDrag : turfDrag;
  const factor = Math.max(0, 1 - drag * dt);
  ball.vx *= factor;
  ball.vy *= factor;

  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
    ball.isShot = false;
  }

  ball.rollAngle += Math.hypot(ball.vx, ball.vy) * dt * 0.14;
  recordTrailPoint(ball);

  // During goal celebration keep ball damped smoothly inside the goal net pocket
  const goalTop = PITCH.centerY - PITCH.goalWidth * 0.5;
  const goalBottom = PITCH.centerY + PITCH.goalWidth * 0.5;

  if (state.phase === 'goal_celebration') {
    const leftNetBack = PITCH.left - PITCH.goalDepth + ball.radius;
    const rightNetBack = PITCH.right + PITCH.goalDepth - ball.radius;
    if (ball.x < leftNetBack) {
      ball.x = leftNetBack;
      ball.vx = Math.abs(ball.vx) * 0.25;
    } else if (ball.x > rightNetBack) {
      ball.x = rightNetBack;
      ball.vx = -Math.abs(ball.vx) * 0.25;
    }
    if (ball.y < goalTop + ball.radius) {
      ball.y = goalTop + ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.3;
    } else if (ball.y > goalBottom - ball.radius) {
      ball.y = goalBottom - ball.radius;
      ball.vy = -Math.abs(ball.vy) * 0.3;
    }
    ball.vx *= Math.max(0, 1 - dt * 4.5);
    ball.vy *= Math.max(0, 1 - dt * 4.5);
    return;
  }

  if (state.phase !== 'playing') return;

  // Goal posts collision checks (4 posts)
  resolvePostCollision(ball, PITCH.left, goalTop, callbacks);
  resolvePostCollision(ball, PITCH.left, goalBottom, callbacks);
  resolvePostCollision(ball, PITCH.right, goalTop, callbacks);
  resolvePostCollision(ball, PITCH.right, goalBottom, callbacks);

  const inGoalMouthY = ball.y > goalTop + ball.radius * 0.35 && ball.y < goalBottom - ball.radius * 0.35;

  // Crossbar collision when crossing goal line right at crossbar height
  const crossedRight = prevX <= PITCH.right && ball.x > PITCH.right;
  const crossedLeft = prevX >= PITCH.left && ball.x < PITCH.left;
  if ((crossedRight || crossedLeft) && inGoalMouthY && ball.z >= PITCH.goalHeight - 5 && ball.z <= PITCH.goalHeight + 7) {
    ball.vx = -ball.vx * 0.65;
    ball.vz = Math.abs(ball.vz) * 0.5 + 85;
    ball.x = crossedRight ? PITCH.right - ball.radius : PITCH.left + ball.radius;
    if (callbacks.onPostHit) callbacks.onPostHit(320);
    return;
  }

  // Goal-line crossing detection
  if (ball.x - ball.radius > PITCH.right && inGoalMouthY && ball.z < PITCH.goalHeight) {
    if (callbacks.onGoal) callbacks.onGoal('home');
    return;
  }
  if (ball.x + ball.radius < PITCH.left && inGoalMouthY && ball.z < PITCH.goalHeight) {
    if (callbacks.onGoal) callbacks.onGoal('away');
    return;
  }

  // Out of bounds: Sidelines -> Throw-in
  if (ball.y < PITCH.top - ball.radius || ball.y > PITCH.bottom + ball.radius) {
    const clampedX = Math.max(PITCH.left + 26, Math.min(PITCH.right - 26, prevX));
    const edgeY = ball.y < PITCH.top ? PITCH.top + 2 : PITCH.bottom - 2;
    const takingTeam = state.lastTouchTeam === 'home' ? 'away' : 'home';
    if (callbacks.onOutOfBounds) {
      callbacks.onOutOfBounds('throw_in', clampedX, edgeY, takingTeam);
    }
    return;
  }

  // Out of bounds: Endlines outside goal (or sailed over crossbar) -> Corner Kick or Goal Kick
  if (ball.x < PITCH.left - ball.radius) {
    // Left goal belongs to home team
    if (state.lastTouchTeam === 'home') {
      const cornerY = ball.y < PITCH.centerY ? PITCH.top + 6 : PITCH.bottom - 6;
      if (callbacks.onOutOfBounds) callbacks.onOutOfBounds('corner_kick', PITCH.left + 6, cornerY, 'away');
    } else {
      if (callbacks.onOutOfBounds) callbacks.onOutOfBounds('goal_kick', PITCH.left + 44, PITCH.centerY, 'home');
    }
    return;
  }

  if (ball.x > PITCH.right + ball.radius) {
    // Right goal belongs to away team
    if (state.lastTouchTeam === 'away') {
      const cornerY = ball.y < PITCH.centerY ? PITCH.top + 6 : PITCH.bottom - 6;
      if (callbacks.onOutOfBounds) callbacks.onOutOfBounds('corner_kick', PITCH.right - 6, cornerY, 'home');
    } else {
      if (callbacks.onOutOfBounds) callbacks.onOutOfBounds('goal_kick', PITCH.right - 44, PITCH.centerY, 'away');
    }
  }
}
