// Central match state, roster initialization, statistics tracking, and particle emitters.

import { PITCH, TEAMS } from './config.js';
import { createMatchClock } from './match-clock.js';
import { createBall, resetBallToSpot } from './ball-physics.js';
import { createRosterPlayers, placePlayersForKickoff } from './player-physics.js';
import { applyFormationAnchors, createTacticsState } from './tactics-engine.js';
import { createWeatherState, triggerPhotographerFlashes } from './weather-lighting.js';
import { createReplayBuffer } from './replay-recorder.js';
import { markLatestShotAsGoal } from './match-analytics.js';

function createEmptyTeamStats() {
  return {
    possessionSec: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    tacklesWon: 0,
    saves: 0,
    xg: 0,
  };
}

export function createMatchState(options = {}) {
  const durationSec = options.durationSec ?? 180;
  const difficulty = options.difficulty ?? 'pro';
  const weatherMode = options.weatherMode ?? 'golden';
  const homeFormation = options.homeFormation ?? '2-2-1';
  const homePlayers = createRosterPlayers('home');
  const awayPlayers = createRosterPlayers('away');
  const players = [...homePlayers, ...awayPlayers];

  const state = {
    phase: options.startInSetup ? 'setup' : 'kickoff',
    previousPhase: 'playing',
    matchMode: options.matchMode ?? 'quick', // 'quick' | 'cup' | 'shootout'
    difficulty,
    durationSec,
    score: { home: 0, away: 0 },
    clock: createMatchClock(durationSec),
    ball: createBall(),
    players,
    activePlayerId: homePlayers[5].id, // Start controlling the home striker
    possessionTeam: null,
    carrierId: null,
    lastTouchTeam: 'home',
    lastTouchPlayer: homePlayers[5],
    lastPasserId: null,
    lastPassTeam: null,
    passTargetId: null,
    kickoffTeam: 'home',
    setPiece: null,
    phaseTimer: 0,
    simTime: 0,
    crowdExcitement: 0.24,
    cameraShake: 0,
    hitStopTimer: 0,
    lastShotSpeedKmh: 0,
    lastShotPlacement: '',
    lastShotXG: 0,
    tactics: createTacticsState(homeFormation, options.homeMentality ?? 'balanced'),
    weather: createWeatherState(weatherMode, options.seed ?? 2026),
    replay: createReplayBuffer(),
    cup: options.cup ?? null,
    shootout: null,
    shotEvents: [],
    playerRatings: {},
    yellowCards: { home: 0, away: 0 },
    commentary: {
      text: 'Welcome to Pitch Pulse Stadium — live 2.5D Cup coverage!',
      mood: 'live',
      updatedAt: 0,
    },
    passTriangle: null,
    shotArcPreview: [],
    netRipple: {
      left: { energy: 0, impactY: PITCH.centerY },
      right: { energy: 0, impactY: PITCH.centerY },
    },
    banner: {
      visible: false,
      tag: '',
      title: '',
      subtext: '',
      team: 'neutral',
      timer: 0,
    },
    statusPill: '',
    stats: {
      home: createEmptyTeamStats(),
      away: createEmptyTeamStats(),
    },
    goals: [],
    particles: [],
    comicPopups: [],
    shotCharge: 0,
    isChargingShot: false,
    pressCommandActive: false,
    passIndicator: null,
  };

  applyFormationAnchors(state, 'home', homeFormation);
  placePlayersForKickoff(state, 'home');
  resetBallToSpot(state.ball, PITCH.centerX, PITCH.centerY);
  return state;
}

export function getPlayerById(state, id) {
  if (!id) return null;
  for (let i = 0; i < state.players.length; i += 1) {
    if (state.players[i].id === id) return state.players[i];
  }
  return null;
}

export function getActivePlayer(state) {
  return getPlayerById(state, state.activePlayerId) ?? state.players[5];
}

export function getTeamPlayers(state, teamKey) {
  return state.players.filter((p) => p.team === teamKey);
}

export function getTeamGoalkeeper(state, teamKey) {
  return state.players.find((p) => p.team === teamKey && p.role === 'GK') ?? null;
}

export function selectNearestHomeOutfieldPlayer(state, targetX, targetY, excludeId = null) {
  let best = null;
  let bestDistSq = Infinity;
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    if (p.team !== 'home' || p.role === 'GK' || p.id === excludeId) continue;
    const dx = p.x - targetX;
    const dy = p.y - targetY;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = p;
    }
  }
  if (best) state.activePlayerId = best.id;
  return best;
}

export function showBanner(state, tag, title, subtext, team = 'neutral', duration = 2.0) {
  state.banner.visible = true;
  state.banner.tag = tag;
  state.banner.title = title;
  state.banner.subtext = subtext;
  state.banner.team = team;
  state.banner.timer = duration;
}

export function spawnTurfDust(state, x, y, count = 6, color = 'rgba(220, 232, 198, 0.72)') {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + ((state.simTime * 13 + i) % 1) * 0.6;
    const speed = 28 + ((i * 19) % 45);
    state.particles.push({
      kind: 'dust',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 2.5 + (i % 3),
      life: 0.32 + (i % 3) * 0.08,
      maxLife: 0.48,
      color,
    });
  }
}

export function spawnShotBurst(state, x, y, teamKey) {
  const color = teamKey === 'home' ? '#facc15' : '#60a5fa';
  // Expanding shockwave ring on booming strike
  state.particles.push({
    kind: 'ring',
    x,
    y,
    vx: 0,
    vy: 0,
    size: 8,
    maxSize: 38,
    life: 0.26,
    maxLife: 0.26,
    color,
  });
  for (let i = 0; i < 12; i += 1) {
    const angle = (Math.PI * 2 * i) / 12;
    const speed = 72 + (i % 3) * 38;
    state.particles.push({
      kind: 'spark',
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: 3.4,
      life: 0.3,
      maxLife: 0.3,
      color,
    });
  }
}

export function spawnComicPopup(state, text, x, y, bgColor = '#ffb703', textColor = '#241914') {
  state.comicPopups.push({
    text,
    x,
    y: y - 34,
    bgColor,
    textColor,
    life: 0.62,
    maxLife: 0.62,
    rot: ((state.comicPopups.length % 2 === 0 ? -1 : 1) * 0.09),
  });
}

export function spawnGrassBlades(state, x, y, dirX, dirY, count = 6) {
  for (let i = 0; i < count; i += 1) {
    const spread = (i - (count - 1) * 0.5) * 0.35;
    const baseAngle = Math.atan2(-dirY, -dirX) + spread;
    const speed = 42 + (i % 3) * 28;
    state.particles.push({
      kind: 'blade',
      x,
      y,
      vx: Math.cos(baseAngle) * speed,
      vy: Math.sin(baseAngle) * speed - 18,
      rot: baseAngle,
      vrot: (i % 2 === 0 ? 1 : -1) * 7,
      size: 4.5,
      life: 0.38,
      maxLife: 0.38,
      color: i % 2 === 0 ? '#4ade80' : '#22c55e',
    });
  }
}

export function spawnGoalConfetti(state, scoringTeam, rng) {
  const palette =
    scoringTeam === 'home'
      ? ['#e11d48', '#facc15', '#ffffff', '#fb7185']
      : ['#2563eb', '#f8fafc', '#38bdf8', '#facc15'];
  const goalX = scoringTeam === 'home' ? PITCH.right : PITCH.left;

  for (let i = 0; i < 72; i += 1) {
    const fromStands = i < 42;
    const x = fromStands ? rng.range(PITCH.left - 30, PITCH.right + 30) : goalX + rng.range(-55, 55);
    const y = fromStands
      ? i % 2 === 0
        ? rng.range(18, PITCH.top - 8)
        : rng.range(PITCH.bottom + 8, 700)
      : PITCH.centerY + rng.range(-95, 95);
    const vx = rng.range(-95, 95);
    const vy = fromStands ? (y < PITCH.centerY ? rng.range(24, 92) : rng.range(-92, -24)) : rng.range(-125, 125);
    state.particles.push({
      kind: 'confetti',
      x,
      y,
      vx,
      vy,
      rot: rng.range(0, Math.PI * 2),
      vrot: rng.range(-8, 8),
      size: rng.range(4.5, 8.5),
      life: rng.range(1.6, 2.7),
      maxLife: 2.7,
      color: palette[i % palette.length],
    });
  }
}

export function updateParticlesAndEffects(state, dt) {
  if (state.cameraShake > 0) {
    state.cameraShake = Math.max(0, state.cameraShake - dt * 26);
  }
  state.netRipple.left.energy = Math.max(0, state.netRipple.left.energy - dt * 1.4);
  state.netRipple.right.energy = Math.max(0, state.netRipple.right.energy - dt * 1.4);

  if (state.banner.visible && state.banner.timer > 0) {
    state.banner.timer -= dt;
    if (state.banner.timer <= 0) {
      state.banner.visible = false;
    }
  }

  // Smooth crowd excitement decay back toward ambient baseline
  const targetAmbient =
    state.phase === 'goal_celebration'
      ? 1.0
      : Math.abs(state.ball.x - PITCH.centerX) > PITCH.width * 0.34
        ? 0.52
        : 0.22;
  state.crowdExcitement += (targetAmbient - state.crowdExcitement) * Math.min(1, dt * 2.4);

  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= 1 - dt * 1.8;
    pt.vy *= 1 - dt * 1.8;
    if (pt.kind === 'confetti' || pt.kind === 'blade') {
      pt.rot += pt.vrot * dt;
    }
    if (pt.kind === 'ring') {
      const progress = 1 - pt.life / pt.maxLife;
      pt.size = 8 + (pt.maxSize - 8) * progress;
    }
  }

  for (let i = state.comicPopups.length - 1; i >= 0; i -= 1) {
    const pop = state.comicPopups[i];
    pop.life -= dt;
    pop.y -= 18 * dt;
    if (pop.life <= 0) state.comicPopups.splice(i, 1);
  }
}

export function recordGoalEvent(state, scoringTeam, rng) {
  state.score[scoringTeam] += 1;
  const scorer =
    state.lastTouchPlayer && state.lastTouchPlayer.team === scoringTeam
      ? state.lastTouchPlayer
      : state.players.find((p) => p.team === scoringTeam && p.role === 'ST');
  const minute = Math.max(1, Math.min(90, Math.ceil((state.clock.elapsedSec / state.clock.durationSec) * 90)));

  const speedKmh = Math.max(66, Math.min(126, Math.round(state.lastShotSpeedKmh || 96)));
  const isUpper = state.ball.z > 16;
  const isCorner = Math.abs(state.ball.y - PITCH.centerY) > PITCH.goalWidth * 0.24;
  const placement = isUpper && isCorner ? 'TOP BINS' : isUpper ? 'RISING STRIKE' : isCorner ? 'INSIDE POST' : 'CLINICAL FINISH';
  state.lastShotPlacement = placement;

  const shotEv = markLatestShotAsGoal(state, scoringTeam, scorer);
  const xgVal = shotEv ? shotEv.xg : Math.max(0.18, state.lastShotXG || 0.32);

  state.goals.push({
    team: scoringTeam,
    minute,
    scorerName: scorer ? scorer.name : TEAMS[scoringTeam].code,
    scorerNum: scorer ? scorer.num : 9,
    speedKmh,
    xg: xgVal,
    placement,
  });

  state.phase = 'goal_celebration';
  state.phaseTimer = 2.4;
  state.hitStopTimer = 0.04;
  state.kickoffTeam = scoringTeam === 'home' ? 'away' : 'home';
  state.carrierId = null;
  state.isChargingShot = false;
  state.shotCharge = 0;
  state.crowdExcitement = 1.0;
  state.cameraShake = 12;

  const netSide = scoringTeam === 'home' ? 'right' : 'left';
  state.netRipple[netSide].energy = 1.0;
  state.netRipple[netSide].impactY = state.ball.y;

  // Clear lingering shot popups so TOP BINS! pops solo with crisp comic clarity
  state.comicPopups.length = 0;
  const burstLabel = isUpper && isCorner ? 'TOP BINS!' : isUpper ? 'ROCKET!' : 'SWISH!';
  const burstX = scoringTeam === 'home' ? PITCH.right - 22 : PITCH.left + 22;
  spawnComicPopup(state, burstLabel, burstX, state.ball.y - 12, '#ffb703', '#241914');
  triggerPhotographerFlashes(state, 6, netSide);

  showBanner(
    state,
    'GOAL!',
    TEAMS[scoringTeam].name,
    `#${scorer ? scorer.num : 9} ${scorer ? scorer.name : ''} · ${minute}' · ${speedKmh} KM/H · xG ${xgVal.toFixed(2)}`,
    scoringTeam,
    2.3
  );
  spawnGoalConfetti(state, scoringTeam, rng);
}
