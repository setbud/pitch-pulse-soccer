// Goalkeeper AI: angle bisecting along goal arc, shot trajectory reading, diving saves, and distribution.

import { DIFFICULTY_PROFILES, PHYSICS, PITCH, TEAMS } from './config.js';
import { showBanner, spawnComicPopup, spawnShotBurst } from './match-state.js';
import { executePass, updatePlayerLocomotion } from './player-physics.js';
import { kickBall } from './ball-physics.js';
import { bumpPlayerRating, markLatestShotOnTarget } from './match-analytics.js';
import { triggerPhotographerFlashes } from './weather-lighting.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function predictBallYAtLine(ball, lineX) {
  if (Math.abs(ball.vx) < 35) return ball.y;
  const timeToLine = (lineX - ball.x) / ball.vx;
  if (timeToLine < 0 || timeToLine > 1.35) return null;
  return ball.y + ball.vy * timeToLine;
}

export function updateGoalkeeperAI(state, dt, callbacks = {}) {
  if (state.phase !== 'playing') return;

  const profile = DIFFICULTY_PROFILES[state.difficulty] ?? DIFFICULTY_PROFILES.pro;
  const ball = state.ball;
  const goalHalf = PITCH.goalWidth * 0.5;

  for (let i = 0; i < state.players.length; i += 1) {
    const gk = state.players[i];
    if (gk.role !== 'GK') continue;

    const isHome = gk.team === 'home';
    const goalLineX = isHome ? PITCH.left : PITCH.right;
    const standX = isHome ? PITCH.left + 22 : PITCH.right - 22;
    const reflex = isHome ? 0.88 : profile.keeperReflex;

    // 1. If goalkeeper holds the ball, quickly distribute to an open defender or midfielder
    if (state.carrierId === gk.id) {
      gk.aiDecisionTimer -= dt;
      updatePlayerLocomotion(gk, 0, 0, false, dt, true, 0.85);
      gk.facing = isHome ? 0 : Math.PI;
      if (gk.aiDecisionTimer <= 0) {
        const mates = state.players.filter((m) => m.team === gk.team && m.role !== 'GK');
        mates.sort((a, b) => Math.abs(a.x - gk.x) - Math.abs(b.x - gk.x));
        const target = mates[1] ?? mates[0];
        if (target) {
          const angle = Math.atan2(target.y - gk.y, target.x - gk.x);
          executePass(state, gk, angle, target, false, callbacks);
          gk.aiDecisionTimer = 0.65;
        }
      }
      continue;
    }

    // 2. Intercept incoming shots or loose balls inside the goal area
    const distToBall = Math.hypot(ball.x - gk.x, ball.y - gk.y);
    const ballHeadingToGoal = isHome ? ball.vx < -90 : ball.vx > 90;
    const reachRadius = gk.diveTimer > 0 ? PHYSICS.keeperCatchRadius + 6 : PHYSICS.keeperCatchRadius;

    if (!state.carrierId && distToBall <= reachRadius && ball.z < PITCH.goalHeight - 10 && gk.pickupCooldown <= 0) {
      const ballSpeed = Math.hypot(ball.vx, ball.vy);
      if (ballSpeed > 340) {
        // Diving parry deflection out wide!
        if (ball.isShot && ball.shotTeam) {
          markLatestShotOnTarget(state, ball.shotTeam);
        }
        const parryDirX = isHome ? 1 : -1;
        const parryDirY = ball.y >= PITCH.centerY ? 0.68 : -0.68;
        kickBall(ball, parryDirX * 265, parryDirY * 220, 95, 0, { isShot: false, team: gk.team });
        gk.pickupCooldown = 0.42;
        state.lastTouchTeam = gk.team;
        state.lastTouchPlayer = gk;
        state.stats[gk.team].saves += 1;
        bumpPlayerRating(state, gk.id, 0.55);
        triggerPhotographerFlashes(state, 3, isHome ? 'left' : 'right');
        state.crowdExcitement = Math.min(0.95, state.crowdExcitement + 0.35);
        state.cameraShake = Math.max(state.cameraShake, 4.5);
        spawnShotBurst(state, ball.x, ball.y, gk.team);
        spawnComicPopup(state, 'SAVE!', gk.x, gk.y, '#38bdf8', '#241914');
        showBanner(state, 'SAVE!', `${gk.name} PARRIES IT`, TEAMS[gk.team].name, gk.team, 1.15);
        if (callbacks.onSave) callbacks.onSave(gk);
      } else {
        // Clean catch
        if (ball.isShot && ball.shotTeam) {
          markLatestShotOnTarget(state, ball.shotTeam);
        }
        state.carrierId = gk.id;
        state.possessionTeam = gk.team;
        state.lastTouchTeam = gk.team;
        state.lastTouchPlayer = gk;
        gk.aiDecisionTimer = 0.55;
        ball.isShot = false;
        ball.z = 0;
        ball.vz = 0;
        if (ballSpeed > 180) {
          state.stats[gk.team].saves += 1;
          bumpPlayerRating(state, gk.id, 0.35);
          if (callbacks.onSave) callbacks.onSave(gk);
        }
      }
      continue;
    }

    // 3. Trigger lateral dive when a fast shot is heading toward a corner (with realistic commitment cooldown)
    const predictedY = ballHeadingToGoal ? predictBallYAtLine(ball, standX) : null;
    if (
      predictedY !== null &&
      gk.diveTimer <= 0 &&
      gk.diveCooldown <= 0 &&
      Math.abs(ball.x - goalLineX) < 250 &&
      Math.abs(predictedY - PITCH.centerY) < goalHalf + 14 &&
      Math.abs(predictedY - gk.y) > 22
    ) {
      gk.diveTimer = 0.36;
      gk.diveCooldown = 0.92;
      gk.diveDirY = predictedY > gk.y ? 1 : -1;
      gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
      updatePlayerLocomotion(gk, 0, gk.diveDirY, true, dt, false, 0.92 * reflex);
      continue;
    }

    // 4. Default positioning: bisect shot angle along the goal arc
    let targetY = clamp(
      PITCH.centerY + (ball.y - PITCH.centerY) * 0.36,
      PITCH.centerY - goalHalf + 24,
      PITCH.centerY + goalHalf - 24
    );
    let targetX = standX;

    if (predictedY !== null && Math.abs(ball.x - goalLineX) < 240 && Math.abs(predictedY - PITCH.centerY) < goalHalf + 12) {
      // Blend toward predicted line rather than teleporting instantaneously
      targetY = clamp(gk.y * 0.35 + predictedY * 0.65, PITCH.centerY - goalHalf + 18, PITCH.centerY + goalHalf - 18);
    } else if (Math.abs(ball.x - goalLineX) < 200) {
      targetX = standX + (isHome ? 12 : -12);
    }

    const dx = targetX - gk.x;
    const dy = targetY - gk.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) {
      updatePlayerLocomotion(gk, dx / dist, dy / dist, dist > 38, dt, false, 0.82 * reflex);
    } else {
      updatePlayerLocomotion(gk, 0, 0, false, dt, false, 0.8);
    }
    gk.facing = Math.atan2(ball.y - gk.y, ball.x - gk.x);
  }
}
