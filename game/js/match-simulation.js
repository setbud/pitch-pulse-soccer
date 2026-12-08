// Core fixed-timestep match simulation integrating player control, AI, ball physics, set pieces, and clock.

import { PITCH, TEAMS } from './config.js';
import { advanceMatchClock } from './match-clock.js';
import { updateBallPhysics } from './ball-physics.js';
import {
  executePass,
  executeShot,
  performTackle,
  resolvePlayerCollisions,
  updateBallControlAndDribble,
  updatePlayerLocomotion,
} from './player-physics.js';
import { findBestPassTarget, updateOutfieldAI } from './player-ai.js';
import { updateGoalkeeperAI } from './goalkeeper-ai.js';
import { beginSetPiece, updateSetPieceAndRestarts } from './set-pieces.js';
import {
  getActivePlayer,
  getPlayerById,
  recordGoalEvent,
  selectNearestHomeOutfieldPlayer,
  showBanner,
  spawnComicPopup,
  updateParticlesAndEffects,
} from './match-state.js';

function resolveHumanAimAngle(player, inputState) {
  if (inputState.mouseActive) {
    const dx = inputState.mouseX - player.x;
    const dy = inputState.mouseY - player.y;
    if (Math.hypot(dx, dy) > 14) {
      return Math.atan2(dy, dx);
    }
  }
  if (Math.hypot(inputState.moveX, inputState.moveY) > 0.15) {
    return Math.atan2(inputState.moveY, inputState.moveX);
  }
  return player.facing;
}

function stepHumanPlayer(state, dt, inputState, callbacks) {
  if (state.phase !== 'playing') return;

  const active = getActivePlayer(state);
  if (!active) return;

  const hasBall = state.carrierId === active.id;

  // Player switch shortcut (Q / Tab) when not carrying the ball
  if (inputState.switchPressed && !hasBall) {
    selectNearestHomeOutfieldPlayer(state, state.ball.x, state.ball.y, active.id);
  }

  // Auto-switch to nearest home defender if opponent holds ball far from active player
  const carrier = getPlayerById(state, state.carrierId);
  if (!hasBall && carrier && carrier.team === 'away') {
    const activeDist = Math.hypot(active.x - state.ball.x, active.y - state.ball.y);
    if (activeDist > 210) {
      selectNearestHomeOutfieldPlayer(state, state.ball.x, state.ball.y, null);
    }
  }

  const current = getActivePlayer(state);
  if (!current) return;
  const currentHasBall = state.carrierId === current.id;

  updatePlayerLocomotion(current, inputState.moveX, inputState.moveY, inputState.sprint, dt, currentHasBall, 1.0);

  const aimAngle = resolveHumanAimAngle(current, inputState);
  if (currentHasBall && inputState.mouseActive) {
    // Allow subtle cursor-aim steering while standing or preparing a shot/pass
    if (Math.hypot(inputState.moveX, inputState.moveY) < 0.15) {
      current.facing = aimAngle;
    }
  }

  // Update pass-target preview indicator for tactical visual clarity
  state.passIndicator = currentHasBall ? findBestPassTarget(current, state, aimAngle) : null;
  state.isChargingShot = currentHasBall && inputState.chargingShot;
  state.shotCharge = state.isChargingShot ? inputState.chargeRatio ?? 0 : 0;
  state.pressCommandActive = !currentHasBall && inputState.pressHeld;

  if (currentHasBall) {
    if (inputState.passPressed) {
      const target = findBestPassTarget(current, state, aimAngle);
      executePass(state, current, aimAngle, target, false, callbacks);
      state.isChargingShot = false;
      state.shotCharge = 0;
    } else if (inputState.lobPressed) {
      const target = findBestPassTarget(current, state, aimAngle);
      executePass(state, current, aimAngle, target, true, callbacks);
      state.isChargingShot = false;
      state.shotCharge = 0;
    } else if (inputState.shootReleased) {
      executeShot(state, current, aimAngle, inputState.releasedChargeRatio, callbacks);
      state.isChargingShot = false;
      state.shotCharge = 0;
    }
  } else {
    if (inputState.tacklePressed) {
      const isSlide = inputState.sprint && current.stamina > 18;
      performTackle(state, current, isSlide, callbacks);
    } else if (inputState.passPressed) {
      // Quick switch to nearest defender when clicking Left Mouse off the ball
      selectNearestHomeOutfieldPlayer(state, state.ball.x, state.ball.y, null);
    }
  }
}

export function stepMatchSimulation(state, dt, inputState, rng, callbacks = {}) {
  state.simTime += dt;

  if (state.phase === 'setup' || state.phase === 'paused' || state.phase === 'fulltime') {
    updateParticlesAndEffects(state, dt);
    return;
  }

  // Micro hit-stop freeze on booming power shots and goals for crisp arcade impact weight
  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    updateParticlesAndEffects(state, dt);
    return;
  }

  // Handle kickoff countdowns, goal celebrations, half-time breather, and set pieces
  updateSetPieceAndRestarts(state, dt, inputState, callbacks);

  // During goal celebration, scoring team sprints in joyful victory pose toward the corner!
  if (state.phase === 'goal_celebration') {
    const scoringTeam = state.kickoffTeam === 'home' ? 'away' : 'home';
    const cornerX = scoringTeam === 'home' ? PITCH.right - 90 : PITCH.left + 90;
    const cornerY = PITCH.top + 68;
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (p.team === scoringTeam && p.role !== 'GK') {
        const dx = cornerX - p.x;
        const dy = cornerY - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 28) {
          updatePlayerLocomotion(p, dx / d, dy / d, false, dt, false, 0.72);
        } else {
          updatePlayerLocomotion(p, 0, 0, false, dt, false, 0.5);
        }
      } else {
        updatePlayerLocomotion(p, 0, 0, false, dt, false, 0.5);
      }
    }
  }

  if (state.phase === 'playing') {
    stepHumanPlayer(state, dt, inputState, callbacks);
    updateOutfieldAI(state, dt, rng, callbacks);
    updateGoalkeeperAI(state, dt, callbacks);
    resolvePlayerCollisions(state);
    updateBallControlAndDribble(state, dt, callbacks);
  }

  updateBallPhysics(state, dt, {
    onPostHit(intensity) {
      state.cameraShake = Math.max(state.cameraShake, 5.5);
      state.crowdExcitement = Math.min(0.95, state.crowdExcitement + 0.3);
      spawnComicPopup(state, 'CLANG!', state.ball.x, state.ball.y, '#fb7185', '#ffffff');
      if (callbacks.onPostHit) callbacks.onPostHit(intensity);
    },
    onBounce(vz) {
      if (vz > 80 && callbacks.onKick) callbacks.onKick(0.24);
    },
    onGoal(scoringTeam) {
      recordGoalEvent(state, scoringTeam, rng);
      if (callbacks.onGoal) callbacks.onGoal(scoringTeam);
    },
    onOutOfBounds(kind, spotX, spotY, takingTeam) {
      beginSetPiece(state, kind, spotX, spotY, takingTeam, callbacks);
    },
  });

  advanceMatchClock(state, dt, {
    onHalfTime() {
      state.phase = 'halftime';
      state.phaseTimer = 2.0;
      state.carrierId = null;
      state.statusPill = 'HALF TIME';
      showBanner(state, 'HALF TIME', `${TEAMS.home.code} ${state.score.home} - ${state.score.away} ${TEAMS.away.code}`, 'SECOND HALF COMING UP', 'neutral', 1.9);
      if (callbacks.onWhistle) callbacks.onWhistle('double');
    },
    onFullTime() {
      state.phase = 'fulltime';
      state.carrierId = null;
      state.statusPill = 'FULL TIME';
      state.crowdExcitement = 0.88;
      if (callbacks.onWhistle) callbacks.onWhistle('triple');
      if (callbacks.onFullTime) callbacks.onFullTime(state);
    },
  });

  updateParticlesAndEffects(state, dt);
}
