// Tactical formations, live mentality profiles, chalk pass-triangle detection, and curved shot-arc prediction.

import { PHYSICS, PITCH, TEAMS } from './config.js';
import { computeWindForce } from './weather-lighting.js';

export const FORMATIONS = {
  '2-2-1': {
    id: '2-2-1',
    name: '2-2-1 DIAMOND',
    homeAnchors: [
      { ax: 0.04, ay: 0.5 },
      { ax: 0.24, ay: 0.3 },
      { ax: 0.24, ay: 0.7 },
      { ax: 0.48, ay: 0.2 },
      { ax: 0.48, ay: 0.8 },
      { ax: 0.67, ay: 0.5 },
    ],
  },
  '1-2-2': {
    id: '1-2-2',
    name: '1-2-2 BLITZ',
    homeAnchors: [
      { ax: 0.04, ay: 0.5 },
      { ax: 0.22, ay: 0.5 },
      { ax: 0.44, ay: 0.24 },
      { ax: 0.44, ay: 0.76 },
      { ax: 0.68, ay: 0.33 },
      { ax: 0.68, ay: 0.67 },
    ],
  },
  '2-1-2': {
    id: '2-1-2',
    name: '2-1-2 WINGERS',
    homeAnchors: [
      { ax: 0.04, ay: 0.5 },
      { ax: 0.23, ay: 0.32 },
      { ax: 0.23, ay: 0.68 },
      { ax: 0.46, ay: 0.5 },
      { ax: 0.66, ay: 0.2 },
      { ax: 0.66, ay: 0.8 },
    ],
  },
  '3-1-1': {
    id: '3-1-1',
    name: '3-1-1 COUNTER',
    homeAnchors: [
      { ax: 0.04, ay: 0.5 },
      { ax: 0.22, ay: 0.22 },
      { ax: 0.2, ay: 0.5 },
      { ax: 0.22, ay: 0.78 },
      { ax: 0.47, ay: 0.5 },
      { ax: 0.68, ay: 0.5 },
    ],
  },
};

export const MENTALITIES = {
  defend: {
    id: 'defend',
    label: 'DEFEND',
    shortLabel: 'DEF',
    xShiftBias: -0.09,
    pressAggressionScale: 0.78,
    runForwardBias: 0.12,
    staminaReserve: 34,
  },
  balanced: {
    id: 'balanced',
    label: 'BALANCED',
    shortLabel: 'BAL',
    xShiftBias: 0.0,
    pressAggressionScale: 1.0,
    runForwardBias: 0.2,
    staminaReserve: 26,
  },
  attack: {
    id: 'attack',
    label: 'ALL-OUT',
    shortLabel: 'ATK',
    xShiftBias: 0.11,
    pressAggressionScale: 1.24,
    runForwardBias: 0.28,
    staminaReserve: 16,
  },
};

export function createTacticsState(formationId = '2-2-1', mentalityId = 'balanced') {
  return {
    homeFormation: FORMATIONS[formationId] ? formationId : '2-2-1',
    awayFormation: '2-2-1',
    homeMentality: MENTALITIES[mentalityId] ? mentalityId : 'balanced',
    awayMentality: 'balanced',
  };
}

export function applyFormationAnchors(state, teamKey, formationId) {
  const form = FORMATIONS[formationId] ?? FORMATIONS['2-2-1'];
  if (state.tactics) {
    if (teamKey === 'home') state.tactics.homeFormation = form.id;
    else state.tactics.awayFormation = form.id;
  }
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    if (p.team !== teamKey) continue;
    const base = form.homeAnchors[p.index] ?? form.homeAnchors[0];
    p.anchorX = teamKey === 'home' ? base.ax : 1 - base.ax;
    p.anchorY = base.ay;
  }
}

export function getTeamMentality(state, teamKey) {
  const id = teamKey === 'home' ? state.tactics?.homeMentality : state.tactics?.awayMentality;
  return MENTALITIES[id] ?? MENTALITIES.balanced;
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function computePassTriangle(carrier, state, aimAngle = null) {
  if (!carrier) return null;
  const attackDir = TEAMS[carrier.team].attackDir;
  const candidates = [];

  for (let i = 0; i < state.players.length; i += 1) {
    const mate = state.players[i];
    if (mate.team !== carrier.team || mate.id === carrier.id || mate.role === 'GK') continue;

    const dx = mate.x - carrier.x;
    const dy = mate.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 48 || dist > 560) continue;

    let minOppDist = 300;
    let laneBlocked = 0;
    for (let j = 0; j < state.players.length; j += 1) {
      const opp = state.players[j];
      if (opp.team === carrier.team) continue;
      const dOpp = Math.hypot(opp.x - mate.x, opp.y - mate.y);
      if (dOpp < minOppDist) minOppDist = dOpp;

      const t = clamp(((opp.x - carrier.x) * dx + (opp.y - carrier.y) * dy) / (dist * dist), 0.1, 0.9);
      const px = carrier.x + dx * t;
      const py = carrier.y + dy * t;
      if (Math.hypot(opp.x - px, opp.y - py) < 26) laneBlocked += 52;
    }

    let alignBonus = 0;
    if (aimAngle !== null) {
      let diff = Math.abs(Math.atan2(dy, dx) - aimAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      alignBonus = Math.max(-40, (1 - diff / 1.25) * 115);
    }

    const forwardGain = (dx * attackDir) / 12;
    const score = alignBonus + Math.min(100, minOppDist * 0.65) + forwardGain - laneBlocked - dist * 0.08;
    candidates.push({ mate, score, dist, laneOpen: laneBlocked === 0 });
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length === 0) return null;

  const primary = candidates[0].mate;
  const secondary = candidates[1] ? candidates[1].mate : null;

  // Suggest an off-ball channel run chevron for the most forward open teammate
  let runner = secondary ?? primary;
  if (primary && secondary) {
    runner = (secondary.x - primary.x) * attackDir > 0 ? secondary : primary;
  }
  const runTargetX = clamp(runner.x + attackDir * 86, PITCH.left + 44, PITCH.right - 44);
  const runTargetY = clamp(runner.y + (runner.y < PITCH.centerY ? -14 : 14), PITCH.top + 38, PITCH.bottom - 38);

  return {
    carrier,
    primary,
    secondary,
    runner,
    runTargetX,
    runTargetY,
  };
}

export function predictShotArc(shooter, aimAngle, chargeRatio, weather) {
  if (!shooter) return [];
  const clampedCharge = Math.max(0.12, Math.min(1, chargeRatio));
  const fatiguePenalty = shooter.stamina < PHYSICS.staminaLowThreshold ? 0.9 : 1.0;
  const speed =
    (PHYSICS.shotMinSpeed + (PHYSICS.shotMaxSpeed - PHYSICS.shotMinSpeed) * clampedCharge) *
    shooter.power *
    fatiguePenalty;
  const vz0 =
    PHYSICS.shotMinVertical +
    (PHYSICS.shotMaxVertical - PHYSICS.shotMinVertical) * Math.pow(clampedCharge, 1.15);

  const goalCenterDir = shooter.y < PITCH.centerY ? 1 : -1;
  let spin = goalCenterDir * (0.55 + clampedCharge * 1.05) * (shooter.team === 'home' ? 1 : -1);

  let x = shooter.x + Math.cos(aimAngle) * (shooter.radius + PHYSICS.ballRadius + 3);
  let y = shooter.y + Math.sin(aimAngle) * (shooter.radius + PHYSICS.ballRadius + 3);
  let z = 3;
  let vx = Math.cos(aimAngle) * speed;
  let vy = Math.sin(aimAngle) * speed;
  let vz = vz0;
  const wind = computeWindForce(weather);
  const dt = 0.032;
  const points = [{ x, y, z }];

  for (let step = 0; step < 15; step += 1) {
    const hs = Math.hypot(vx, vy);
    if (hs > 80 && Math.abs(spin) > 0.01) {
      const curve = spin * PHYSICS.ballSpinAcceleration * 1.15 * dt;
      vx += (-vy / hs) * curve;
      vy += (vx / hs) * curve;
      spin *= Math.max(0, 1 - dt * 1.45);
    }
    if (z > 4) {
      vx += wind.ax * dt;
      vy += wind.ay * dt;
    }
    x += vx * dt;
    y += vy * dt;
    z = Math.max(0, z + vz * dt);
    vz -= PHYSICS.gravityZ * dt;
    const drag = z > 1 ? PHYSICS.ballAirDrag : PHYSICS.ballTurfDrag;
    const f = Math.max(0, 1 - drag * dt);
    vx *= f;
    vy *= f;
    points.push({ x, y, z });
    if (x < PITCH.left - 8 || x > PITCH.right + 8) break;
  }
  return points;
}
