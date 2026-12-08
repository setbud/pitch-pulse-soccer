// Deterministic autopilot scenes (?shot=match|attack|goal|fulltime&seed=1) running the real simulation engine.

import { PHYSICS, PITCH } from './config.js';
import { createSeededRng } from './random.js';
import { createMatchState, getActivePlayer, getPlayerById } from './match-state.js';
import { findBestPassTarget } from './player-ai.js';
import { stepMatchSimulation } from './match-simulation.js';

function createEmptyInput() {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    mouseX: PITCH.right - 20,
    mouseY: PITCH.centerY,
    mouseActive: false,
    passPressed: false,
    lobPressed: false,
    tacklePressed: false,
    pressHeld: false,
    switchPressed: false,
    chargingShot: false,
    chargeRatio: 0,
    shootReleased: false,
    releasedChargeRatio: 0,
  };
}

function buildAutopilotInput(state, chargeState, rng) {
  const inp = createEmptyInput();
  const active = getActivePlayer(state);
  if (!active || state.phase !== 'playing') return inp;

  const hasBall = state.carrierId === active.id;
  const ball = state.ball;

  if (hasBall) {
    const distGoal = Math.hypot(PITCH.right - active.x, PITCH.centerY - active.y);
    // Find nearest away defender pressure
    let nearestOppDist = Infinity;
    for (let i = 0; i < state.players.length; i += 1) {
      const opp = state.players[i];
      if (opp.team !== 'away') continue;
      const d = Math.hypot(opp.x - active.x, opp.y - active.y);
      if (d < nearestOppDist) nearestOppDist = d;
    }

    // Charge and fire a rising corner shot when approaching the penalty area
    if (distGoal < 305 && Math.abs(active.y - PITCH.centerY) < 175) {
      const awayGk = state.players.find((m) => m.team === 'away' && m.role === 'GK');
      const farCorner = awayGk && awayGk.y > PITCH.centerY ? -58 : 58;
      inp.mouseActive = true;
      inp.mouseX = PITCH.right;
      inp.mouseY = PITCH.centerY + farCorner;
      chargeState.ticks += 1;
      if (chargeState.ticks < 22) {
        inp.chargingShot = true;
        inp.chargeRatio = Math.min(0.82, chargeState.ticks / 26);
      } else {
        inp.shootReleased = true;
        inp.releasedChargeRatio = 0.72;
        chargeState.ticks = 0;
      }
      inp.moveX = 0.65;
      inp.moveY = (PITCH.centerY - active.y) * 0.003;
      return inp;
    }

    chargeState.ticks = 0;

    // Build real passing triangles: pass forward or release under pressure
    const mate = findBestPassTarget(active, state, 0);
    const shouldPass =
      mate &&
      ((nearestOppDist < 72 && rng.next() < 0.24) ||
        (mate.x > active.x + 70 && rng.next() < 0.095));
    if (shouldPass) {
      inp.mouseActive = true;
      inp.mouseX = mate.x;
      inp.mouseY = mate.y;
      if (mate.x - active.x > 190 && rng.next() < 0.35) {
        inp.lobPressed = true;
      } else {
        inp.passPressed = true;
      }
      return inp;
    }

    // Dribble purposefully forward toward open channel
    inp.moveX = 1;
    inp.moveY = Math.sin(state.simTime * 2.1) * 0.48;
    inp.sprint = active.stamina > 34;
    return inp;
  }

  chargeState.ticks = 0;
  // Defend or chase loose ball with smart pressing
  const dx = ball.x - active.x;
  const dy = ball.y - active.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 6) {
    inp.moveX = dx / dist;
    inp.moveY = dy / dist;
    inp.sprint = dist > 55 && active.stamina > 25;
  }
  const carrier = getPlayerById(state, state.carrierId);
  if (carrier && carrier.team === 'away') {
    inp.pressHeld = true;
    if (dist < 34) inp.tacklePressed = true;
  }
  return inp;
}

export function stageShotScene(shotName, seed = 7) {
  const rng = createSeededRng(seed);
  const state = createMatchState({
    durationSec: 120,
    difficulty: 'pro',
    startInSetup: false,
  });

  const dt = PHYSICS.fixedDt;
  const chargeState = { ticks: 0 };
  const maxSteps = shotName === 'fulltime' ? 120 * 60 + 2400 : 115 * 60;

  let captured = false;

  for (let step = 0; step < maxSteps; step += 1) {
    const inp = buildAutopilotInput(state, chargeState, rng);
    stepMatchSimulation(state, dt, inp, rng, {});

    if (shotName === 'match') {
      // Crisp live attacking buildup with Home holding possession, pass target visible, and active clock
      if (
        step > 60 * 18 &&
        state.phase === 'playing' &&
        !state.banner.visible &&
        state.possessionTeam === 'home' &&
        state.passIndicator !== null &&
        state.ball.x > PITCH.centerX - 120 &&
        state.ball.x < PITCH.right - 220
      ) {
        captured = true;
        break;
      }
    } else if (shotName === 'attack') {
      // Rising charged shot with sweeping golden arc soaring toward the right goal while keeper reacts
      if (
        state.phase === 'playing' &&
        state.ball.isShot &&
        state.ball.shotTeam === 'home' &&
        state.ball.z > 20 &&
        state.ball.x > PITCH.right - 220 &&
        state.ball.x < PITCH.right - 36 &&
        state.ball.trail.length >= 6
      ) {
        captured = true;
        break;
      }
    } else if (shotName === 'goal') {
      // Right after a goal crosses the line, rippling the net with crowd & confetti erupting
      if (state.phase === 'goal_celebration' && state.phaseTimer < 2.02 && state.phaseTimer > 1.45) {
        captured = true;
        break;
      }
    } else if (shotName === 'fulltime') {
      if (state.phase === 'fulltime') {
        captured = true;
        break;
      }
    }
  }

  // If a seed didn't hit an exact highlight frame on first pass, step a fresh deterministic seed
  if (!captured && seed < 40) {
    return stageShotScene(shotName, seed + 5);
  }

  return state;
}
