// Interactive 5-kick + Sudden Death Penalty Shootout engine with aiming reticle, power meter, and diving keepers.

import { PITCH, TEAMS } from './config.js';
import { kickBall, resetBallToSpot } from './ball-physics.js';
import { showBanner, spawnComicPopup, spawnGoalConfetti, spawnShotBurst } from './match-state.js';
import { projectPoint } from './broadcast-camera.js';

const SPOT_X = PITCH.right - PITCH.penaltySpotOffset;
const SPOT_Y = PITCH.centerY;
const GOAL_TOP = PITCH.centerY - PITCH.goalWidth * 0.5 + 14;
const GOAL_BOT = PITCH.centerY + PITCH.goalWidth * 0.5 - 14;

export function startPenaltyShootout(state, callbacks = {}) {
  state.phase = 'shootout';
  state.carrierId = null;
  state.possessionTeam = null;
  state.isChargingShot = false;
  state.shotCharge = 0;

  state.shootout = {
    turnTeam: 'home', // 'home' (user kicks) | 'away' (user dives as keeper)
    round: 1,
    homeKicks: [], // boolean[]
    awayKicks: [],
    homeScore: 0,
    awayScore: 0,
    subPhase: 'aim', // 'aim' | 'flight' | 'result'
    timer: 0,
    aimY: PITCH.centerY,
    aimDir: 1,
    keeperTargetY: PITCH.centerY,
    shotTargetY: PITCH.centerY,
    shotPower: 0.72,
    winnerTeam: null,
  };

  arrangeShootoutPlayers(state);
  state.statusPill = 'PENALTY SHOOTOUT';
  showBanner(state, 'PENALTY SHOOTOUT', 'SUDDEN GLORY', 'AIM & SHOOT (K / CLICK) · DIVE (W / S)', 'neutral', 1.8);
  if (callbacks.onWhistle) callbacks.onWhistle('single');
}

function arrangeShootoutPlayers(state) {
  const so = state.shootout;
  const kickerTeam = so.turnTeam;
  const keeperTeam = kickerTeam === 'home' ? 'away' : 'home';

  const kicker = state.players.find((p) => p.team === kickerTeam && p.role === 'ST');
  const keeper = state.players.find((p) => p.team === keeperTeam && p.role === 'GK');

  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    p.vx = 0;
    p.vy = 0;
    p.diveTimer = 0;
    p.tackleTimer = 0;
    p.stunTimer = 0;
    if (p === kicker) {
      p.x = SPOT_X - 42;
      p.y = SPOT_Y;
      p.facing = 0;
      if (p.team === 'home') state.activePlayerId = p.id;
    } else if (p === keeper) {
      p.x = PITCH.right - 14;
      p.y = PITCH.centerY;
      p.facing = Math.PI;
      if (p.team === 'home') state.activePlayerId = p.id;
    } else {
      // Waiting teammates lined up dramatically along center circle
      const slot = p.index;
      p.x = PITCH.centerX - 18 - (p.team === 'home' ? 0 : 28);
      p.y = PITCH.centerY - 90 + slot * 36;
      p.facing = 0;
    }
  }

  resetBallToSpot(state.ball, SPOT_X, SPOT_Y);
  so.subPhase = 'aim';
  so.timer = kickerTeam === 'away' ? 1.15 : 0;
  so.aimY = PITCH.centerY;
  so.keeperTargetY = PITCH.centerY;
}

function isShootoutDecided(so) {
  const hTaken = so.homeKicks.length;
  const aTaken = so.awayKicks.length;
  if (hTaken <= 5 && aTaken <= 5) {
    const hLeft = 5 - hTaken;
    const aLeft = 5 - aTaken;
    if (so.homeScore > so.awayScore + aLeft) return 'home';
    if (so.awayScore > so.homeScore + hLeft) return 'away';
    if (hTaken === 5 && aTaken === 5 && so.homeScore !== so.awayScore) {
      return so.homeScore > so.awayScore ? 'home' : 'away';
    }
    return null;
  }
  // Sudden death after 5 kicks each
  if (hTaken === aTaken && so.homeScore !== so.awayScore) {
    return so.homeScore > so.awayScore ? 'home' : 'away';
  }
  return null;
}

export function stepPenaltyShootout(state, dt, inputState, rng, callbacks = {}) {
  const so = state.shootout;
  if (!so || state.phase !== 'shootout') return;

  const kickerTeam = so.turnTeam;
  const keeperTeam = kickerTeam === 'home' ? 'away' : 'home';
  const kicker = state.players.find((p) => p.team === kickerTeam && p.role === 'ST');
  const keeper = state.players.find((p) => p.team === keeperTeam && p.role === 'GK');

  if (so.subPhase === 'aim') {
    if (kickerTeam === 'home') {
      // User controls target aim inside goal mouth (W/S, Mouse Y, or oscillating reticle)
      if (inputState.mouseActive) {
        so.aimY = Math.max(GOAL_TOP, Math.min(GOAL_BOT, inputState.mouseY));
      } else if (Math.abs(inputState.moveY) > 0.1) {
        so.aimY = Math.max(GOAL_TOP, Math.min(GOAL_BOT, so.aimY + inputState.moveY * 210 * dt));
      } else {
        so.aimY += so.aimDir * 135 * dt;
        if (so.aimY >= GOAL_BOT) so.aimDir = -1;
        if (so.aimY <= GOAL_TOP) so.aimDir = 1;
      }

      state.isChargingShot = inputState.chargingShot;
      state.shotCharge = inputState.chargingShot ? inputState.chargeRatio ?? 0.5 : 0;

      const fire = inputState.shootReleased || inputState.passPressed || inputState.tacklePressed;
      if (fire) {
        const power = inputState.shootReleased ? Math.max(0.45, inputState.releasedChargeRatio) : 0.72;
        so.shotTargetY = so.aimY;
        so.shotPower = power;
        // AI keeper chooses corner with realistic ~26% correct-side anticipation
        const guessRoll = rng.next();
        const farSide = so.shotTargetY < PITCH.centerY ? 52 : -52;
        so.keeperTargetY =
          guessRoll < 0.26
            ? so.shotTargetY + rng.range(-12, 12)
            : PITCH.centerY + farSide;
        launchPenaltyStrike(state, kicker, keeper, so, callbacks);
      }
    } else {
      // Away CPU prepares penalty while user aims keeper dive!
      if (inputState.mouseActive) {
        so.keeperTargetY = Math.max(GOAL_TOP, Math.min(GOAL_BOT, inputState.mouseY));
      } else if (Math.abs(inputState.moveY) > 0.1) {
        so.keeperTargetY = Math.max(GOAL_TOP, Math.min(GOAL_BOT, so.keeperTargetY + inputState.moveY * 220 * dt));
      }
      if (keeper) {
        keeper.y += (so.keeperTargetY - keeper.y) * Math.min(1, dt * 8);
      }
      so.timer -= dt;
      if (so.timer <= 0) {
        so.shotTargetY = PITCH.centerY + (rng.next() < 0.5 ? -1 : 1) * rng.range(24, 58);
        so.shotPower = rng.range(0.6, 0.85);
        launchPenaltyStrike(state, kicker, keeper, so, callbacks);
      }
    }
    return;
  }

  if (so.subPhase === 'flight') {
    const ball = state.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z = Math.max(0, ball.z + ball.vz * dt);
    ball.vz -= 420 * dt;
    ball.rollAngle += 18 * dt;
    ball.trail.push({ x: ball.x, y: ball.y, z: ball.z, speed: 680 });
    if (ball.trail.length > 16) ball.trail.shift();

    if (keeper) {
      const diveLerp = kickerTeam === 'home' ? 7.4 : 10.5;
      keeper.y += (so.keeperTargetY - keeper.y) * Math.min(1, dt * diveLerp);
      keeper.diveTimer = Math.max(0, keeper.diveTimer - dt);
    }

    if (ball.x >= PITCH.right - 10) {
      const distSave = keeper ? Math.abs(keeper.y - ball.y) : 999;
      const isSaved = distSave < 18.5;
      const scored = !isSaved;

      if (kickerTeam === 'home') {
        so.homeKicks.push(scored);
        if (scored) so.homeScore += 1;
      } else {
        so.awayKicks.push(scored);
        if (scored) so.awayScore += 1;
      }

      if (scored) {
        state.netRipple.right.energy = 1.0;
        state.netRipple.right.impactY = ball.y;
        state.cameraShake = 9;
        state.crowdExcitement = 1.0;
        spawnGoalConfetti(state, kickerTeam, rng);
        spawnComicPopup(state, 'TOP BINS!', ball.x - 24, ball.y, '#ffb703', '#241914');
        showBanner(state, 'PENALTY SCORED!', TEAMS[kickerTeam].name, `SHOOTOUT ${so.homeScore} - ${so.awayScore}`, kickerTeam, 1.35);
        if (callbacks.onGoal) callbacks.onGoal(kickerTeam);
      } else {
        ball.vx = -190;
        ball.vy = (ball.y - keeper.y) * 5;
        state.cameraShake = 6;
        spawnComicPopup(state, 'SAVED!', keeper.x - 16, keeper.y, '#38bdf8', '#241914');
        showBanner(state, 'SUPER SAVE!', TEAMS[keeperTeam].name, `SHOOTOUT ${so.homeScore} - ${so.awayScore}`, keeperTeam, 1.35);
        if (callbacks.onSave) callbacks.onSave();
      }

      so.subPhase = 'result';
      so.timer = 1.45;
    }
    return;
  }

  if (so.subPhase === 'result') {
    so.timer -= dt;
    if (so.timer <= 0) {
      const winner = isShootoutDecided(so);
      if (winner) {
        so.winnerTeam = winner;
        state.phase = 'fulltime';
        state.statusPill = 'FULL TIME · PENS';
        if (callbacks.onWhistle) callbacks.onWhistle('triple');
        if (callbacks.onFullTime) callbacks.onFullTime(state);
      } else {
        so.turnTeam = so.turnTeam === 'home' ? 'away' : 'home';
        if (so.turnTeam === 'home') so.round += 1;
        arrangeShootoutPlayers(state);
      }
    }
  }
}

function launchPenaltyStrike(state, kicker, keeper, so, callbacks) {
  const dx = PITCH.right - SPOT_X;
  const dy = so.shotTargetY - SPOT_Y;
  const angle = Math.atan2(dy, dx);
  const speed = 560 + so.shotPower * 210;
  if (kicker) {
    kicker.x = SPOT_X - 18;
    kicker.kickAnimTimer = 0.28;
  }
  if (keeper) {
    keeper.diveTimer = 0.36;
    keeper.diveDirY = so.keeperTargetY >= keeper.y ? 1 : -1;
  }
  kickBall(state.ball, Math.cos(angle) * speed, Math.sin(angle) * speed, 95 + so.shotPower * 90, 0, {
    isShot: true,
    team: so.turnTeam,
  });
  spawnShotBurst(state, SPOT_X, SPOT_Y, so.turnTeam);
  spawnComicPopup(state, 'BOOM!', SPOT_X - 24, SPOT_Y, '#ffb703', '#241914');
  state.isChargingShot = false;
  state.shotCharge = 0;
  so.subPhase = 'flight';
  if (callbacks.onKick) callbacks.onKick(0.95);
}

export function renderShootoutOverlay(ctx, state) {
  const so = state.shootout;
  if (!so || state.phase !== 'shootout') return;

  ctx.save();
  // Aiming target reticle inside the goal mouth during aim phase
  if (so.subPhase === 'aim') {
    const isUserKicking = so.turnTeam === 'home';
    const ty = isUserKicking ? so.aimY : so.keeperTargetY;
    const pSpot = projectPoint(SPOT_X, SPOT_Y, 0);
    const pAim = projectPoint(PITCH.right - 6, ty, 20);

    // Guide dotted line from penalty spot to target
    if (isUserKicking) {
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.78)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(pSpot.sx, pSpot.sy);
      ctx.lineTo(pAim.sx, pAim.sy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Comic target crosshair
    ctx.strokeStyle = '#241914';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(pAim.sx, pAim.sy, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = isUserKicking ? '#ffb703' : '#38bdf8';
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.fillStyle = isUserKicking ? '#e63946' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(pAim.sx, pAim.sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top-center penalty shootout pips tray cleanly beneath the scoreboard
  const trayW = 310;
  const trayH = 34;
  const rx = (1280 - trayW) * 0.5;
  const ry = PITCH.top + 8;

  ctx.fillStyle = '#241914';
  ctx.beginPath();
  ctx.roundRect(rx + 3, ry + 3, trayW, trayH, 10);
  ctx.fill();

  ctx.fillStyle = '#faf4e6';
  ctx.strokeStyle = '#241914';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.roundRect(rx, ry, trayW, trayH, 10);
  ctx.fill();
  ctx.stroke();

  const slots = Math.max(5, so.homeKicks.length, so.awayKicks.length);
  for (let i = 0; i < slots; i += 1) {
    const hx = rx + 26 + i * 22;
    const ax = rx + trayW - 26 - (slots - 1 - i) * 22;
    drawKickPip(ctx, hx, ry + 17, so.homeKicks[i]);
    drawKickPip(ctx, ax, ry + 17, so.awayKicks[i]);
  }

  ctx.font = '900 12px "Arial Black", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#241914';
  ctx.fillText(`PENS ${so.homeScore}-${so.awayScore}`, rx + trayW * 0.5, ry + 17.5);
  ctx.restore();
}

function drawKickPip(ctx, x, y, result) {
  ctx.beginPath();
  ctx.arc(x, y, 6.5, 0, Math.PI * 2);
  if (result === true) {
    ctx.fillStyle = '#22c55e';
  } else if (result === false) {
    ctx.fillStyle = '#e63946';
  } else {
    ctx.fillStyle = '#e2d5bd';
  }
  ctx.fill();
  ctx.strokeStyle = '#241914';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}
