// Set-piece orchestration: kickoff, sideline throw-ins, goal kicks, and corner kicks.

import { PITCH, TEAMS } from './config.js';
import { resetBallToSpot } from './ball-physics.js';
import { getPlayerById, getTeamGoalkeeper, showBanner } from './match-state.js';
import { executePass, executeShot, placePlayersForKickoff } from './player-physics.js';
import { findBestPassTarget } from './player-ai.js';

export function startKickoff(state, teamKey, callbacks = {}) {
  state.phase = 'kickoff';
  state.phaseTimer = 0.75;
  state.kickoffTeam = teamKey;
  state.carrierId = null;
  state.possessionTeam = null;
  state.setPiece = null;
  state.lastPasserId = null;
  state.lastPassTeam = null;
  state.passTargetId = null;
  state.isChargingShot = false;
  state.shotCharge = 0;
  state.hitStopTimer = 0;
  state.banner.visible = false;
  state.banner.timer = 0;
  state.statusPill = `KICKOFF · ${TEAMS[teamKey].code}`;

  placePlayersForKickoff(state, teamKey);
  resetBallToSpot(state.ball, PITCH.centerX, PITCH.centerY);

  // Always focus active control cleanly on the Home striker ready at center circle
  const homeStriker = state.players.find((p) => p.team === 'home' && p.role === 'ST');
  if (homeStriker) {
    state.activePlayerId = homeStriker.id;
  }
  if (callbacks.onWhistle) callbacks.onWhistle('single');
}

export function beginSetPiece(state, kind, spotX, spotY, takingTeam, callbacks = {}) {
  state.phase = 'set_piece';
  state.carrierId = null;
  state.lastPasserId = null;
  state.passTargetId = null;

  let taker = null;
  if (kind === 'goal_kick') {
    taker = getTeamGoalkeeper(state, takingTeam);
  } else {
    // Pick nearest outfield player from taking team
    let bestD = Infinity;
    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      if (p.team !== takingTeam || p.role === 'GK') continue;
      const d = Math.hypot(p.x - spotX, p.y - spotY);
      if (d < bestD) {
        bestD = d;
        taker = p;
      }
    }
  }

  resetBallToSpot(state.ball, spotX, spotY);
  if (taker) {
    const inwardX = spotX < PITCH.centerX ? 14 : -14;
    const inwardY = spotY < PITCH.centerY ? 12 : -12;
    taker.x = kind === 'throw_in' ? spotX : spotX - inwardX * 0.8;
    taker.y = kind === 'throw_in' ? (spotY <= PITCH.top + 8 ? PITCH.top - 10 : PITCH.bottom + 10) : spotY - inwardY * 0.5;
    taker.vx = 0;
    taker.vy = 0;
    taker.facing = Math.atan2(PITCH.centerY - taker.y, PITCH.centerX - taker.x);
    if (takingTeam === 'home' && taker.role !== 'GK') {
      state.activePlayerId = taker.id;
    }
  }

  // Push opposing players back slightly for clean restart space
  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    if (p.team === takingTeam) continue;
    const dx = p.x - spotX;
    const dy = p.y - spotY;
    const d = Math.hypot(dx, dy);
    if (d < 92 && d > 0.1) {
      p.x = spotX + (dx / d) * 96;
      p.y = spotY + (dy / d) * 96;
      p.vx = 0;
      p.vy = 0;
    }
  }

  const labels = {
    throw_in: 'THROW-IN',
    goal_kick: 'GOAL KICK',
    corner_kick: 'CORNER KICK',
    free_kick: 'FREE KICK',
    penalty_kick: 'PENALTY KICK',
  };
  const label = labels[kind] ?? 'RESTART';
  state.statusPill = `${label} · ${TEAMS[takingTeam].code}`;
  showBanner(
    state,
    label,
    TEAMS[takingTeam].name,
    kind === 'penalty_kick' ? 'YELLOW CARD · SPOT KICK!' : kind === 'free_kick' ? 'YELLOW CARD · DIRECT FREE KICK' : 'GET INTO POSITION',
    takingTeam,
    1.15
  );

  state.setPiece = {
    kind,
    spotX,
    spotY,
    takingTeam,
    takerId: taker ? taker.id : null,
    timer: takingTeam === 'home' ? 1.85 : 0.85,
  };

  if (callbacks.onWhistle) callbacks.onWhistle('short');
}

export function updateSetPieceAndRestarts(state, dt, inputState, callbacks = {}) {
  if (state.phase === 'kickoff') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      state.phase = 'playing';
      state.statusPill = '';
      const kicker = state.players.find((p) => p.team === state.kickoffTeam && p.role === 'ST');
      if (kicker) {
        state.carrierId = kicker.id;
        state.possessionTeam = kicker.team;
      }
    }
    return;
  }

  if (state.phase === 'goal_celebration') {
    state.phaseTimer -= dt;
    const skipPressed =
      state.phaseTimer < 1.95 &&
      (inputState.passPressed || inputState.tacklePressed || inputState.shootReleased);
    if (state.phaseTimer <= 0 || skipPressed) {
      startKickoff(state, state.kickoffTeam, callbacks);
    }
    return;
  }

  if (state.phase === 'halftime') {
    state.phaseTimer -= dt;
    if (state.phaseTimer <= 0) {
      startKickoff(state, 'away', callbacks);
    }
    return;
  }

  if (state.phase !== 'set_piece' || !state.setPiece) return;

  const sp = state.setPiece;
  sp.timer -= dt;
  const taker = getPlayerById(state, sp.takerId);
  const humanTriggered = sp.takingTeam === 'home' && (inputState.passPressed || inputState.lobPressed || inputState.shootReleased);

  if (sp.timer <= 0 || humanTriggered) {
    state.phase = 'playing';
    state.statusPill = '';
    if (taker) {
      if (sp.kind === 'penalty_kick' || sp.kind === 'free_kick') {
        const goalX = sp.takingTeam === 'home' ? PITCH.right : PITCH.left;
        const aimAngle = Math.atan2(PITCH.centerY - 36 - taker.y, goalX - taker.x);
        executeShot(state, taker, aimAngle, sp.kind === 'penalty_kick' ? 0.72 : 0.64, callbacks);
      } else {
        const target = findBestPassTarget(taker, state, null);
        const aimAngle = target
          ? Math.atan2(target.y - taker.y, target.x - taker.x)
          : Math.atan2(PITCH.centerY - taker.y, PITCH.centerX - taker.x);
        const isLofted = sp.kind === 'corner_kick' || sp.kind === 'goal_kick';
        executePass(state, taker, aimAngle, target, isLofted, callbacks);
      }
    }
    state.setPiece = null;
  }
}
