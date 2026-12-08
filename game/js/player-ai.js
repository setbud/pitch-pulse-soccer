// Tactical outfield AI: dynamic formation anchors, support runs, passing-triangle evaluation, and structured pressing.

import { DIFFICULTY_PROFILES, PITCH, TEAMS } from './config.js';
import { getPlayerById } from './match-state.js';
import { executePass, executeShot, performTackle, updatePlayerLocomotion } from './player-physics.js';
import { applyFormationAnchors, getTeamMentality, MENTALITIES } from './tactics-engine.js';

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function findBestPassTarget(passer, state, aimAngle = null) {
  let best = null;
  let bestScore = -Infinity;
  const attackDir = TEAMS[passer.team].attackDir;

  for (let i = 0; i < state.players.length; i += 1) {
    const mate = state.players[i];
    if (mate.team !== passer.team || mate.id === passer.id) continue;

    const dx = mate.x - passer.x;
    const dy = mate.y - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 42 || dist > 620) continue;

    const angleToMate = Math.atan2(dy, dx);
    let alignBonus = 0;
    if (aimAngle !== null) {
      let diff = Math.abs(angleToMate - aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > 1.05) continue; // Outside reasonable directional cone
      alignBonus = (1 - diff / 1.05) * 140;
    }

    // Measure openness: nearest opponent to receiver and passing lane clearance
    let minOppDist = 300;
    let laneBlocked = 0;
    for (let j = 0; j < state.players.length; j += 1) {
      const opp = state.players[j];
      if (opp.team === passer.team) continue;
      const dOpp = Math.hypot(opp.x - mate.x, opp.y - mate.y);
      if (dOpp < minOppDist) minOppDist = dOpp;

      // Project opponent onto pass segment
      const t = clamp(((opp.x - passer.x) * dx + (opp.y - passer.y) * dy) / (dist * dist), 0.1, 0.9);
      const px = passer.x + dx * t;
      const py = passer.y + dy * t;
      const perpDist = Math.hypot(opp.x - px, opp.y - py);
      if (perpDist < 28) laneBlocked += 55;
    }

    const forwardGain = (dx * attackDir) / 14;
    const gkPenalty = mate.role === 'GK' ? -45 : 0;
    const distScore = 45 - Math.abs(dist - 210) * 0.12;
    const score = alignBonus + Math.min(110, minOppDist * 0.65) + forwardGain + distScore + gkPenalty - laneBlocked;

    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

export function computeFormationTarget(player, state) {
  const ball = state.ball;
  const ballNormX = clamp((ball.x - PITCH.left) / PITCH.width, 0, 1);
  const ballNormY = clamp((ball.y - PITCH.top) / PITCH.height, 0, 1);
  const attackDir = TEAMS[player.team].attackDir;
  const teamHasBall = state.possessionTeam === player.team;
  const mentality = getTeamMentality(state, player.team);

  // Shift entire team shape smoothly with the ball along pitch length + live mentality line bias
  const xShift =
    (ballNormX - 0.5) * 0.44 +
    (teamHasBall ? attackDir * 0.1 : -attackDir * 0.08) +
    attackDir * mentality.xShiftBias;
  let targetNormX = clamp(player.anchorX + xShift, 0.09, 0.91);
  let targetNormY = clamp(player.anchorY + (ballNormY - 0.5) * 0.36, 0.1, 0.9);

  // Off-the-ball tactical intelligence when team has possession:
  // Wingers stretch wide into channels; striker darts diagonally behind defenders!
  if (teamHasBall) {
    if (player.role === 'ST') {
      targetNormX = clamp(ballNormX + attackDir * mentality.runForwardBias, 0.14, 0.89);
      targetNormY = clamp(0.5 + (ballNormY < 0.5 ? 0.16 : -0.16), 0.2, 0.8);
    } else if (player.role === 'LM') {
      targetNormX = clamp(ballNormX + attackDir * (mentality.runForwardBias * 0.72), 0.14, 0.88);
      targetNormY = 0.18 + Math.sin(state.simTime * 1.4) * 0.05;
    } else if (player.role === 'RM') {
      targetNormX = clamp(ballNormX + attackDir * (mentality.runForwardBias * 0.72), 0.14, 0.88);
      targetNormY = 0.82 - Math.sin(state.simTime * 1.4) * 0.05;
    }
  } else {
    // Compact defensive shape between ball and own goal
    if (player.role === 'LCB' || player.role === 'RCB') {
      const ownGoalNorm = player.team === 'home' ? 0.05 : 0.95;
      const lineDepth = mentality.id === 'defend' ? 0.36 : mentality.id === 'attack' ? 0.54 : 0.46;
      targetNormX = ownGoalNorm + (ballNormX - ownGoalNorm) * lineDepth;
      targetNormX = player.team === 'home' ? clamp(targetNormX, 0.12, 0.48) : clamp(targetNormX, 0.52, 0.88);
    }
  }

  return {
    x: PITCH.left + targetNormX * PITCH.width,
    y: PITCH.top + targetNormY * PITCH.height,
  };
}

function assignTeamPressRoles(state, teamKey) {
  const ball = state.ball;
  const outfield = state.players.filter((p) => p.team === teamKey && p.role !== 'GK');
  outfield.sort(
    (a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y)
  );
  return {
    primaryPresserId: outfield[0] ? outfield[0].id : null,
    supportCoverId: outfield[1] ? outfield[1].id : null,
  };
}

function steerTowardPoint(player, tx, ty, wantsSprint, dt, hasBall, speedScale = 1) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 10) {
    updatePlayerLocomotion(player, 0, 0, false, dt, hasBall, speedScale);
    return;
  }
  const sprint = wantsSprint && dist > 56 && player.stamina > 28;
  updatePlayerLocomotion(player, dx / dist, dy / dist, sprint, dt, hasBall, speedScale);
}

function updateAdaptiveCpuManager(state, callbacks) {
  if (!state.tactics || !state.clock) return;
  const progress = state.clock.elapsedSec / Math.max(1, state.clock.durationSec);
  const diff = state.score.away - state.score.home;
  let desiredMentality = 'balanced';
  let desiredFormation = '2-2-1';

  if (progress > 0.62 && diff < 0) {
    desiredMentality = 'attack';
    desiredFormation = '1-2-2';
  } else if (progress > 0.72 && diff > 0) {
    desiredMentality = 'defend';
    desiredFormation = '3-1-1';
  }

  if (state.tactics.awayMentality !== desiredMentality) {
    state.tactics.awayMentality = desiredMentality;
    applyFormationAnchors(state, 'away', desiredFormation);
    if (callbacks.onCpuTacticsShift) {
      callbacks.onCpuTacticsShift('away', MENTALITIES[desiredMentality].label);
    }
  }
}

export function updateOutfieldAI(state, dt, rng, callbacks = {}) {
  if (state.phase !== 'playing') return;
  updateAdaptiveCpuManager(state, callbacks);

  const profile = DIFFICULTY_PROFILES[state.difficulty] ?? DIFFICULTY_PROFILES.pro;
  const awayRoles = assignTeamPressRoles(state, 'away');
  const homeRoles = assignTeamPressRoles(state, 'home');
  const ball = state.ball;
  const carrier = getPlayerById(state, state.carrierId);

  // Pick secondary home presser when human holds Press command (L / Space) while defending
  let secondaryHomePresserId = null;
  if (state.pressCommandActive && state.possessionTeam === 'away') {
    let bestD = Infinity;
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (p.team !== 'home' || p.role === 'GK' || p.id === state.activePlayerId) continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bestD) {
        bestD = d;
        secondaryHomePresserId = p.id;
      }
    }
  }

  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    if (p.role === 'GK') continue;
    if (p.team === 'home' && p.id === state.activePlayerId) continue;

    const hasBall = state.carrierId === p.id;
    const speedScale = p.team === 'away' ? profile.aiSpeedFactor : 0.96;

    // 1. AI with possession (Away team or occasional Home AI if carrier switch delayed)
    if (hasBall) {
      runBallCarrierAI(p, state, dt, profile, rng, callbacks);
      continue;
    }

    // 2. Receiving an incoming pass targeted at this player
    if (state.passTargetId === p.id && !state.carrierId) {
      const interceptX = ball.x + ball.vx * 0.22;
      const interceptY = ball.y + ball.vy * 0.22;
      steerTowardPoint(p, interceptX, interceptY, true, dt, false, speedScale);
      continue;
    }

    // 3. Home teammates off the ball
    if (p.team === 'home') {
      if (p.id === secondaryHomePresserId) {
        const pressX = ball.x + (PITCH.left - ball.x) * 0.06;
        steerTowardPoint(p, pressX, ball.y, true, dt, false, 0.98);
        if (carrier && carrier.team === 'away' && Math.hypot(carrier.x - p.x, carrier.y - p.y) < 34 && rng.next() < dt * 2.5) {
          performTackle(state, p, false, callbacks);
        }
      } else if (!state.carrierId && p.id === homeRoles.primaryPresserId && Math.hypot(p.x - ball.x, p.y - ball.y) < 120) {
        steerTowardPoint(p, ball.x, ball.y, true, dt, false, 0.95);
      } else {
        const anchor = computeFormationTarget(p, state);
        steerTowardPoint(p, anchor.x, anchor.y, state.possessionTeam === 'home', dt, false, 0.94);
      }
      continue;
    }

    // 4. Away team defending / pressing (structured: 1 active presser closing directly onto ball + 1 cover + 3 markers)
    if (p.id === awayRoles.primaryPresserId) {
      const carrierSpeed = carrier ? Math.hypot(carrier.vx, carrier.vy) : 0;
      const leadDist = carrier && carrierSpeed > 35 ? 10 : 0;
      const pressTargetX = carrier ? carrier.x + Math.cos(carrier.facing) * leadDist : ball.x;
      const pressTargetY = carrier ? carrier.y + Math.sin(carrier.facing) * leadDist : ball.y;
      const distToCarrier = carrier ? Math.hypot(carrier.x - p.x, carrier.y - p.y) : Math.hypot(ball.x - p.x, ball.y - p.y);
      steerTowardPoint(p, pressTargetX, pressTargetY, distToCarrier > 36, dt, false, speedScale);

      if (
        carrier &&
        carrier.team === 'home' &&
        distToCarrier < 38 &&
        p.tackleCooldown <= 0 &&
        rng.next() < dt * ((carrierSpeed < 30 ? 7.5 : 4.2) * profile.aiPressAggression)
      ) {
        performTackle(state, p, false, callbacks);
      }
    } else if (p.id === awayRoles.supportCoverId && state.possessionTeam === 'home') {
      // Shadow passing lane — and squeeze in to double-team if carrier stalls!
      const carrierSpeed = carrier ? Math.hypot(carrier.vx, carrier.vy) : 100;
      if (carrier && carrierSpeed < 25) {
        const squeezeX = carrier.x + 28;
        const squeezeY = carrier.y + (p.y < carrier.y ? -22 : 22);
        steerTowardPoint(p, squeezeX, squeezeY, true, dt, false, speedScale * 0.96);
      } else {
        const anchor = computeFormationTarget(p, state);
        const coverX = anchor.x * 0.55 + (ball.x + 110) * 0.45;
        const coverY = anchor.y * 0.6 + ball.y * 0.4;
        steerTowardPoint(p, coverX, coverY, false, dt, false, speedScale);
      }
    } else {
      const anchor = computeFormationTarget(p, state);
      steerTowardPoint(p, anchor.x, anchor.y, false, dt, false, speedScale);
    }
  }
}

function runBallCarrierAI(player, state, dt, profile, rng, callbacks) {
  const targetGoalX = player.team === 'home' ? PITCH.right : PITCH.left;
  const attackDir = TEAMS[player.team].attackDir;
  const dxGoal = targetGoalX - player.x;
  const dyGoal = PITCH.centerY - player.y;
  const distToGoal = Math.hypot(dxGoal, dyGoal);

  // Check nearest opposing defender pressure
  let nearestOppDist = Infinity;
  let oppBlockingX = 0;
  let oppBlockingY = 0;
  for (let i = 0; i < state.players.length; i += 1) {
    const opp = state.players[i];
    if (opp.team === player.team) continue;
    const d = Math.hypot(opp.x - player.x, opp.y - player.y);
    if (d < nearestOppDist) {
      nearestOppDist = d;
      oppBlockingX = opp.x - player.x;
      oppBlockingY = opp.y - player.y;
    }
  }

  player.aiDecisionTimer -= dt;
  if (player.aiDecisionTimer <= 0) {
    player.aiDecisionTimer = profile.aiReactionDelay + rng.range(0.14, 0.34);

    // 1. Shoot if inside or near shooting zone with a clear angle (aiming for far corner with realistic spread)
    const inShotRange = distToGoal < 325 && Math.abs(player.y - PITCH.centerY) < 185;
    if (inShotRange && (distToGoal < 225 || rng.next() < 0.56)) {
      const oppGk = state.players.find((m) => m.team !== player.team && m.role === 'GK');
      const farCorner = oppGk && oppGk.y > PITCH.centerY ? -58 : 58;
      const pressureSpread = (nearestOppDist < 60 ? 28 : 14) + (1 - profile.aiShotAccuracy) * 75;
      const aimY = PITCH.centerY + farCorner + rng.range(-pressureSpread, pressureSpread);
      const aimAngle = Math.atan2(aimY - player.y, targetGoalX - player.x);
      const charge = clamp(0.46 + (distToGoal / 380) * 0.36 + rng.range(-0.07, 0.09), 0.38, 0.86);
      executeShot(state, player, aimAngle, charge, callbacks);
      return;
    }

    // 2. Pass when pressed closely OR when a teammate is well ahead in space
    const bestMate = findBestPassTarget(player, state, null);
    const mateProgress = bestMate ? (bestMate.x - player.x) * attackDir : -100;
    const underPressure = nearestOppDist < 68;
    const goodForwardPass = bestMate && mateProgress > 75 && rng.next() < 0.65;

    if (bestMate && (underPressure || goodForwardPass)) {
      const isLob = mateProgress > 170 && rng.next() < 0.35;
      const angleToMate = Math.atan2(bestMate.y - player.y, bestMate.x - player.x);
      executePass(state, player, angleToMate, bestMate, isLob, callbacks);
      return;
    }
  }

  // 3. Otherwise dribble purposefully toward goal / open wing, evading closest defender
  let driveX = dxGoal / Math.max(1, distToGoal);
  let driveY = (PITCH.centerY + (player.y < PITCH.centerY ? -55 : 55) - player.y) / 260;

  if (nearestOppDist < 85 && nearestOppDist > 1) {
    // Sidestep laterally away from oncoming tackler
    driveX -= (oppBlockingX / nearestOppDist) * 0.45;
    driveY -= (oppBlockingY / nearestOppDist) * 0.72;
  }

  const wantsSprint = nearestOppDist > 90 && player.stamina > 36;
  updatePlayerLocomotion(player, driveX, driveY, wantsSprint, dt, true, profile.aiSpeedFactor);
}
