// Player locomotion, stamina/sprint fatigue, ball dribbling, passing, shooting, and tackling.

import { PHYSICS, PITCH, TEAMS } from './config.js';
import { kickBall } from './ball-physics.js';
import { getPlayerById, spawnComicPopup, spawnGrassBlades, spawnShotBurst, spawnTurfDust } from './match-state.js';
import { bumpPlayerRating, computeShotXG, recordShotAnalytics } from './match-analytics.js';
import { addTurfSkidMark, triggerPhotographerFlashes } from './weather-lighting.js';

export function createRosterPlayers(teamKey) {
  const team = TEAMS[teamKey];
  return team.roster.map((spec, idx) => ({
    id: `${teamKey}-${spec.num}`,
    team: teamKey,
    index: idx,
    num: spec.num,
    name: spec.name,
    role: spec.role,
    trait: spec.trait ?? 'none',
    anchorX: spec.ax,
    anchorY: spec.ay,
    pace: spec.pace,
    power: spec.power,
    x: PITCH.left + spec.ax * PITCH.width,
    y: PITCH.top + spec.ay * PITCH.height,
    vx: 0,
    vy: 0,
    facing: team.attackDir > 0 ? 0 : Math.PI,
    radius: PHYSICS.playerRadius,
    stamina: 100,
    stridePhase: idx * 0.9,
    kickAnimTimer: 0,
    tackleTimer: 0,
    tackleCooldown: 0,
    slideDirX: 0,
    slideDirY: 0,
    stunTimer: 0,
    pickupCooldown: 0,
    diveTimer: 0,
    diveCooldown: 0,
    diveDirY: 0,
    yellowCards: 0,
    aiDecisionTimer: 0.12 * idx,
  }));
}

export function placePlayersForKickoff(state, kickoffTeam) {
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    const team = TEAMS[p.team];
    let normX = p.anchorX;
    // Keep players on their own half for kickoff discipline
    if (p.team === 'home') {
      normX = Math.min(0.47, normX);
    } else {
      normX = Math.max(0.53, normX);
    }
    p.x = PITCH.left + normX * PITCH.width;
    p.y = PITCH.top + p.anchorY * PITCH.height;
    p.vx = 0;
    p.vy = 0;
    p.facing = team.attackDir > 0 ? 0 : Math.PI;
    p.tackleTimer = 0;
    p.stunTimer = 0;
    p.diveTimer = 0;
    p.pickupCooldown = 0;
    p.stamina = Math.min(100, p.stamina + 25);

    if (p.role === 'ST' && p.team === kickoffTeam) {
      p.x = PITCH.centerX - team.attackDir * 14;
      p.y = PITCH.centerY;
    } else if (p.role === 'ST') {
      p.x = PITCH.centerX - team.attackDir * (PITCH.centerCircleRadius + 14);
      p.y = PITCH.centerY;
    }
  }
}

export function updatePlayerLocomotion(player, moveX, moveY, wantsSprint, dt, hasBall, speedScale = 1) {
  if (player.kickAnimTimer > 0) player.kickAnimTimer = Math.max(0, player.kickAnimTimer - dt);
  if (player.tackleCooldown > 0) player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
  if (player.pickupCooldown > 0) player.pickupCooldown = Math.max(0, player.pickupCooldown - dt);
  if (player.stunTimer > 0) player.stunTimer = Math.max(0, player.stunTimer - dt);
  if (player.diveTimer > 0) player.diveTimer = Math.max(0, player.diveTimer - dt);
  if (player.diveCooldown > 0) player.diveCooldown = Math.max(0, player.diveCooldown - dt);

  // Active slide or lunge tackle overrides normal steering
  if (player.tackleTimer > 0) {
    player.tackleTimer = Math.max(0, player.tackleTimer - dt);
    const burst = 315 * (0.45 + 0.55 * (player.tackleTimer / PHYSICS.tackleDuration));
    player.vx = player.slideDirX * burst;
    player.vy = player.slideDirY * burst;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampPlayerToArena(player);
    return;
  }

  // Goalkeeper dive overrides normal steering
  if (player.diveTimer > 0) {
    player.vx *= 0.88;
    player.vy = player.diveDirY * PHYSICS.keeperDiveSpeed * (0.4 + 0.6 * (player.diveTimer / 0.38));
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    clampPlayerToArena(player);
    return;
  }

  const inputLen = Math.hypot(moveX, moveY);
  const nx = inputLen > 0.01 ? moveX / inputLen : 0;
  const ny = inputLen > 0.01 ? moveY / inputLen : 0;

  const canSprint = wantsSprint && inputLen > 0.15 && player.stamina > 6 && player.stunTimer <= 0;
  if (canSprint) {
    player.stamina = Math.max(0, player.stamina - PHYSICS.staminaDrainPerSec * dt);
  } else if (inputLen > 0.15) {
    player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRecoverJog * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PHYSICS.staminaRecoverIdle * dt);
  }

  const fatigueFactor = player.stamina < PHYSICS.staminaLowThreshold ? 0.82 : 1.0;
  const stunFactor = player.stunTimer > 0 ? 0.42 : 1.0;
  const carrierFactor = hasBall ? PHYSICS.playerCarrierPenalty : 1.0;

  const maxSpeed =
    (PHYSICS.playerBaseSpeed + (canSprint ? PHYSICS.playerSprintBonus : 0)) *
    player.pace *
    fatigueFactor *
    stunFactor *
    carrierFactor *
    speedScale;

  const targetVx = nx * maxSpeed;
  const targetVy = ny * maxSpeed;
  const accelStep = PHYSICS.playerAccel * dt;

  const dvx = targetVx - player.vx;
  const dvy = targetVy - player.vy;
  const dvLen = Math.hypot(dvx, dvy);
  if (dvLen <= accelStep) {
    player.vx = targetVx;
    player.vy = targetVy;
  } else {
    player.vx += (dvx / dvLen) * accelStep;
    player.vy += (dvy / dvLen) * accelStep;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
  clampPlayerToArena(player);

  const speed = Math.hypot(player.vx, player.vy);
  if (speed > 12) {
    player.facing = Math.atan2(player.vy, player.vx);
    player.stridePhase += speed * dt * 0.095;
  }
}

export function clampPlayerToArena(player) {
  const padX = 10;
  const padY = 18;
  player.x = Math.max(PITCH.left - padX, Math.min(PITCH.right + padX, player.x));
  player.y = Math.max(PITCH.top - padY, Math.min(PITCH.bottom + padY, player.y));
}

export function resolvePlayerCollisions(state) {
  const players = state.players;
  const minDist = PHYSICS.playerRadius * 1.95;
  for (let i = 0; i < players.length; i += 1) {
    for (let j = i + 1; j < players.length; j += 1) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.01 && dist < minDist) {
        const overlap = (minDist - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;
      }
    }
  }
}

export function executePass(state, passer, targetAngle, targetPlayer, isLob, callbacks = {}) {
  if (!passer) return;
  const ball = state.ball;
  let angle = targetAngle;
  let speed = isLob ? PHYSICS.lobBaseSpeed : PHYSICS.passBaseSpeed;

  if (targetPlayer) {
    // Lead the pass slightly ahead of the moving teammate
    const dist = Math.hypot(targetPlayer.x - passer.x, targetPlayer.y - passer.y);
    const travelSec = Math.min(0.65, dist / (isLob ? 360 : 460));
    const leadX = targetPlayer.x + targetPlayer.vx * travelSec * 0.62;
    const leadY = targetPlayer.y + targetPlayer.vy * travelSec * 0.62;
    angle = Math.atan2(leadY - passer.y, leadX - passer.x);
    speed = isLob
      ? Math.max(290, Math.min(480, dist * 1.35 + 115))
      : Math.max(PHYSICS.passBaseSpeed, Math.min(PHYSICS.passMaxSpeed, dist * 1.45 + 195));
  }

  const vz = isLob ? PHYSICS.lobVerticalSpeed : 22;
  const spin = isLob ? 0.25 : 0;

  passer.facing = angle;
  passer.kickAnimTimer = 0.2;
  passer.pickupCooldown = 0.24;
  state.carrierId = null;
  state.lastTouchTeam = passer.team;
  state.lastTouchPlayer = passer;
  state.lastPasserId = passer.id;
  state.lastPassTeam = passer.team;
  state.passTargetId = targetPlayer ? targetPlayer.id : null;
  state.stats[passer.team].passesAttempted += 1;

  ball.x = passer.x + Math.cos(angle) * (passer.radius + ball.radius + 2);
  ball.y = passer.y + Math.sin(angle) * (passer.radius + ball.radius + 2);
  ball.z = 2;
  kickBall(ball, Math.cos(angle) * speed, Math.sin(angle) * speed, vz, spin, {
    isShot: false,
    team: passer.team,
  });

  if (passer.team === 'home' && targetPlayer && targetPlayer.role !== 'GK') {
    state.activePlayerId = targetPlayer.id;
  }
  if (callbacks.onPass && targetPlayer) callbacks.onPass(passer, targetPlayer);
  if (callbacks.onKick) callbacks.onKick(isLob ? 0.72 : 0.48);
}

export function executeShot(state, shooter, aimAngle, chargeRatio, callbacks = {}) {
  if (!shooter) return;
  const ball = state.ball;
  const clampedCharge = Math.max(0.12, Math.min(1, chargeRatio));
  const fatiguePenalty = shooter.stamina < PHYSICS.staminaLowThreshold ? 0.9 : 1.0;

  const speed =
    (PHYSICS.shotMinSpeed + (PHYSICS.shotMaxSpeed - PHYSICS.shotMinSpeed) * clampedCharge) *
    shooter.power *
    fatiguePenalty;
  const vz =
    PHYSICS.shotMinVertical +
    (PHYSICS.shotMaxVertical - PHYSICS.shotMinVertical) * Math.pow(clampedCharge, 1.15);

  // Subtle top-corner Magnus curl based on shooter position relative to goal center
  const goalCenterDir = shooter.y < PITCH.centerY ? 1 : -1;
  const spin = goalCenterDir * (0.55 + clampedCharge * 1.05) * (shooter.team === 'home' ? 1 : -1);

  shooter.facing = aimAngle;
  shooter.kickAnimTimer = 0.28;
  shooter.pickupCooldown = 0.3;
  state.carrierId = null;
  state.lastTouchTeam = shooter.team;
  state.lastTouchPlayer = shooter;
  state.lastPasserId = null;
  state.passTargetId = null;
  state.stats[shooter.team].shots += 1;

  // Record shot attempt & realistic Expected Goals (onTarget is confirmed on real saves, goals, or woodwork!)
  const speedKmh = Math.round(58 + (speed / PHYSICS.maxBallSpeed) * 66);
  const xg = computeShotXG(shooter, state, clampedCharge);
  recordShotAnalytics(state, shooter, xg, false, speedKmh);

  ball.x = shooter.x + Math.cos(aimAngle) * (shooter.radius + ball.radius + 3);
  ball.y = shooter.y + Math.sin(aimAngle) * (shooter.radius + ball.radius + 3);
  ball.z = 3;
  kickBall(ball, Math.cos(aimAngle) * speed, Math.sin(aimAngle) * speed, vz, spin, {
    isShot: true,
    team: shooter.team,
  });

  state.crowdExcitement = Math.min(0.92, state.crowdExcitement + 0.32 + clampedCharge * 0.2);
  state.lastShotSpeedKmh = speedKmh;
  spawnGrassBlades(state, shooter.x, shooter.y, Math.cos(aimAngle), Math.sin(aimAngle), 6);
  if (clampedCharge > 0.52) {
    state.cameraShake = Math.max(state.cameraShake, 4.8);
    state.hitStopTimer = 0.028;
    spawnShotBurst(state, ball.x, ball.y, shooter.team);
    // Offset BOOM! behind the striker's kicking boot so the shooter's bean-head remains 100% readable!
    const popOffsetX = -Math.cos(aimAngle) * 44;
    const popOffsetY = -Math.sin(aimAngle) * 24 - 16;
    spawnComicPopup(
      state,
      clampedCharge > 0.7 ? 'BOOM!' : 'WHAM!',
      shooter.x + popOffsetX,
      shooter.y + popOffsetY,
      '#ffb703',
      '#241914'
    );
    triggerPhotographerFlashes(state, 3, shooter.team === 'home' ? 'right' : 'left');
    if (callbacks.onPowerShot) callbacks.onPowerShot(shooter, speedKmh);
  }
  if (callbacks.onKick) callbacks.onKick(0.7 + clampedCharge * 0.3);
}

export function performTackle(state, tackler, isSlide, callbacks = {}) {
  if (!tackler || tackler.tackleCooldown > 0 || tackler.stunTimer > 0) return false;

  const ball = state.ball;
  const dx = ball.x - tackler.x;
  const dy = ball.y - tackler.y;
  const distToBall = Math.hypot(dx, dy);

  const dirAngle = distToBall < 140 ? Math.atan2(dy, dx) : tackler.facing;
  tackler.facing = dirAngle;
  tackler.slideDirX = Math.cos(dirAngle);
  tackler.slideDirY = Math.sin(dirAngle);
  tackler.tackleTimer = isSlide ? PHYSICS.tackleDuration : PHYSICS.tackleDuration * 0.65;
  tackler.tackleCooldown = PHYSICS.tackleCooldown;
  tackler.stamina = Math.max(0, tackler.stamina - (isSlide ? 14 : 8));

  spawnTurfDust(state, tackler.x, tackler.y, isSlide ? 9 : 5);
  if (isSlide) {
    spawnGrassBlades(state, tackler.x, tackler.y, tackler.slideDirX, tackler.slideDirY, 7);
    addTurfSkidMark(state, tackler.x, tackler.y, tackler.slideDirX, tackler.slideDirY);
  }
  if (callbacks.onTackle) callbacks.onTackle(isSlide);

  // Check immediate dispossession of nearby ball carrier (plus foul/yellow-card detection on reckless slide from behind!)
  const carrier = getPlayerById(state, state.carrierId);
  if (carrier && carrier.team !== tackler.team) {
    const reach = isSlide ? PHYSICS.tackleReach + 12 : PHYSICS.tackleReach;
    const distCarrier = Math.hypot(carrier.x - tackler.x, carrier.y - tackler.y);
    if (distCarrier <= reach) {
      if (isSlide && distCarrier > 12) {
        const toCarrierX = (carrier.x - tackler.x) / distCarrier;
        const toCarrierY = (carrier.y - tackler.y) / distCarrier;
        const fromBehindDot = toCarrierX * Math.cos(carrier.facing) + toCarrierY * Math.sin(carrier.facing);
        if (fromBehindDot > 0.76) {
          tackler.yellowCards = (tackler.yellowCards ?? 0) + 1;
          if (state.yellowCards) state.yellowCards[tackler.team] += 1;
          spawnComicPopup(state, 'YELLOW CARD!', tackler.x, tackler.y - 12, '#facc15', '#241914');
          if (callbacks.onFoul) callbacks.onFoul(tackler, carrier);
          return false;
        }
      }
      carrier.stunTimer = 0.58;
      carrier.pickupCooldown = 0.62;
      state.carrierId = tackler.id;
      state.possessionTeam = tackler.team;
      state.lastTouchTeam = tackler.team;
      state.lastTouchPlayer = tackler;
      state.stats[tackler.team].tacklesWon += 1;
      bumpPlayerRating(state, tackler.id, 0.25);
      state.cameraShake = Math.max(state.cameraShake, 3.2);
      spawnComicPopup(state, 'YOINK!', tackler.x, tackler.y, '#faf4e6', '#241914');
      if (tackler.team === 'home' && tackler.role !== 'GK') {
        state.activePlayerId = tackler.id;
      }
      return true;
    }
  }
  return false;
}

export function updateBallControlAndDribble(state, dt, callbacks = {}) {
  const ball = state.ball;
  const carrier = getPlayerById(state, state.carrierId);

  if (carrier) {
    // Keep ball tucked smoothly in front of carrier's stride
    const dribbleOffset = carrier.radius + ball.radius + 2.5;
    const targetX = carrier.x + Math.cos(carrier.facing) * dribbleOffset;
    const targetY = carrier.y + Math.sin(carrier.facing) * dribbleOffset;
    ball.x += (targetX - ball.x) * Math.min(1, dt * 22);
    ball.y += (targetY - ball.y) * Math.min(1, dt * 22);
    ball.z = 0;
    ball.vx = carrier.vx;
    ball.vy = carrier.vy;
    ball.vz = 0;
    ball.rollAngle += Math.hypot(carrier.vx, carrier.vy) * dt * 0.14;

    state.possessionTeam = carrier.team;
    state.stats[carrier.team].possessionSec += dt;

    // Check active slide-tackle collision against carrier
    for (let i = 0; i < state.players.length; i += 1) {
      const defender = state.players[i];
      if (defender.team === carrier.team || defender.tackleTimer <= 0) continue;
      if (Math.hypot(defender.x - carrier.x, defender.y - carrier.y) <= PHYSICS.tackleReach + 4) {
        carrier.stunTimer = 0.55;
        carrier.pickupCooldown = 0.6;
        state.carrierId = defender.id;
        state.possessionTeam = defender.team;
        state.lastTouchTeam = defender.team;
        state.lastTouchPlayer = defender;
        state.stats[defender.team].tacklesWon += 1;
        spawnTurfDust(state, carrier.x, carrier.y, 8);
        if (defender.team === 'home' && defender.role !== 'GK') {
          state.activePlayerId = defender.id;
        }
        if (callbacks.onTackle) callbacks.onTackle(true);
        return;
      }
    }
    return;
  }

  // Loose ball pickup & pass reception (only when ball is low enough to control)
  if (ball.z > 20 || state.phase !== 'playing') return;

  let winner = null;
  let bestDist = Infinity;
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    if (p.pickupCooldown > 0 || p.stunTimer > 0) continue;
    const controlRadius = p.role === 'GK' ? PHYSICS.keeperCatchRadius : p.radius + ball.radius + 5;
    const dist = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (dist <= controlRadius && dist < bestDist) {
      bestDist = dist;
      winner = p;
    }
  }

  if (winner) {
    // Count completed pass if a teammate receives the ball cleanly
    if (
      state.lastPasserId &&
      state.lastPasserId !== winner.id &&
      state.lastPassTeam === winner.team
    ) {
      state.stats[winner.team].passesCompleted += 1;
      bumpPlayerRating(state, state.lastPasserId, 0.08);
      bumpPlayerRating(state, winner.id, 0.06);
    }
    state.lastPasserId = null;
    state.lastPassTeam = null;
    state.passTargetId = null;

    state.carrierId = winner.id;
    state.possessionTeam = winner.team;
    state.lastTouchTeam = winner.team;
    state.lastTouchPlayer = winner;
    ball.isShot = false;
    ball.vz = 0;
    ball.z = 0;

    if (winner.team === 'home' && winner.role !== 'GK') {
      state.activePlayerId = winner.id;
    }
  }
}
