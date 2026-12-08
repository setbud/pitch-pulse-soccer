// Real-time Expected Goals (xG), shot-location telemetry, player match ratings, MOTM portrait & mini shot-map canvas rendering.

import { PITCH, TEAMS } from './config.js';

const INK = '#241914';

export function computeShotXG(shooter, state, chargeRatio = 0.65) {
  if (!shooter) return 0.12;
  const targetGoalX = shooter.team === 'home' ? PITCH.right : PITCH.left;
  const dx = Math.abs(targetGoalX - shooter.x);
  const dy = Math.abs(PITCH.centerY - shooter.y);
  const dist = Math.hypot(dx, dy);

  // Angle openness toward the two goalposts
  const gTop = PITCH.centerY - PITCH.goalWidth * 0.5;
  const gBot = PITCH.centerY + PITCH.goalWidth * 0.5;
  const a1 = Math.atan2(gTop - shooter.y, targetGoalX - shooter.x);
  const a2 = Math.atan2(gBot - shooter.y, targetGoalX - shooter.x);
  let openAngle = Math.abs(a2 - a1);
  if (openAngle > Math.PI) openAngle = Math.PI * 2 - openAngle;

  // Defender pressure within blocking cone
  let pressure = 0;
  for (let i = 0; i < state.players.length; i += 1) {
    const opp = state.players[i];
    if (opp.team === shooter.team || opp.role === 'GK') continue;
    const dOpp = Math.hypot(opp.x - shooter.x, opp.y - shooter.y);
    if (dOpp < 55) pressure += (55 - dOpp) / 55;
  }

  const distFactor = Math.max(0, 1 - dist / 460);
  const angleFactor = Math.min(1, openAngle / 0.85);
  const raw = (0.04 + distFactor * 0.42 + angleFactor * 0.32 + chargeRatio * 0.08 - pressure * 0.14) * 0.56;
  return Math.max(0.03, Math.min(0.62, Math.round(raw * 100) / 100));
}

export function recordShotAnalytics(state, shooter, xg, isOnTarget, speedKmh) {
  if (!state.shotEvents) state.shotEvents = [];
  const minute = Math.max(
    1,
    Math.min(90, Math.ceil(((state.clock?.elapsedSec ?? 0) / Math.max(1, state.clock?.durationSec ?? 180)) * 90))
  );
  const ev = {
    team: shooter.team,
    playerId: shooter.id,
    scorerName: shooter.name,
    scorerNum: shooter.num,
    x: shooter.x,
    y: shooter.y,
    normX: Math.max(0, Math.min(1, (shooter.x - PITCH.left) / PITCH.width)),
    normY: Math.max(0, Math.min(1, (shooter.y - PITCH.top) / PITCH.height)),
    xg,
    onTarget: Boolean(isOnTarget),
    isGoal: false,
    speedKmh,
    minute,
  };
  state.shotEvents.push(ev);
  state.stats[shooter.team].xg = Math.round(((state.stats[shooter.team].xg ?? 0) + xg) * 100) / 100;
  state.lastShotXG = xg;
  bumpPlayerRating(state, shooter.id, isOnTarget ? 0.25 : 0.08);
  return ev;
}

export function markLatestShotOnTarget(state, shotTeam) {
  if (!shotTeam) return;
  if (!state.ball.shotOnTargetCounted) {
    state.ball.shotOnTargetCounted = true;
    state.stats[shotTeam].shotsOnTarget += 1;
  }
  if (!state.shotEvents) return;
  for (let i = state.shotEvents.length - 1; i >= 0; i -= 1) {
    if (state.shotEvents[i].team === shotTeam) {
      state.shotEvents[i].onTarget = true;
      return;
    }
  }
}

export function markLatestShotAsGoal(state, scoringTeam, scorer) {
  if (!state.shotEvents) state.shotEvents = [];
  markLatestShotOnTarget(state, scoringTeam);
  for (let i = state.shotEvents.length - 1; i >= 0; i -= 1) {
    const ev = state.shotEvents[i];
    if (ev.team === scoringTeam && !ev.isGoal) {
      ev.isGoal = true;
      ev.onTarget = true;
      bumpPlayerRating(state, ev.playerId, 1.15);
      return ev;
    }
  }
  // Walk-in dribble goal without explicit shot call
  if (scorer) {
    const ev = recordShotAnalytics(state, scorer, 0.58, true, state.lastShotSpeedKmh || 84);
    ev.isGoal = true;
    bumpPlayerRating(state, scorer.id, 1.15);
    return ev;
  }
  return null;
}

export function bumpPlayerRating(state, playerId, delta) {
  if (!playerId) return;
  if (!state.playerRatings) state.playerRatings = {};
  const prev = state.playerRatings[playerId] ?? 6.5;
  state.playerRatings[playerId] = Math.max(5.5, Math.min(9.9, Math.round((prev + delta) * 10) / 10));
}

export function computeManOfTheMatch(state) {
  const ratings = state.playerRatings ?? {};
  const winningTeam =
    state.score.home > state.score.away ? 'home' : state.score.away > state.score.home ? 'away' : null;

  let best = state.players[5] ?? state.players[0];
  let bestScore = -1;

  for (let i = 0; i < state.players.length; i += 1) {
    const p = state.players[i];
    const base = Math.min(8.2, ratings[p.id] ?? 6.5);
    const goalCount = state.goals.filter((g) => g.team === p.team && g.scorerNum === p.num).length;
    const winBonus = winningTeam && p.team === winningTeam ? 0.35 : 0;
    const total = Math.min(9.8, Math.round((base + goalCount * 0.72 + winBonus) * 10) / 10);
    if (total > bestScore) {
      bestScore = total;
      best = p;
    }
  }

  const goalsScored = state.goals.filter((g) => g.team === best.team && g.scorerNum === best.num).length;
  return {
    player: best,
    rating: Math.max(7.2, Math.min(9.9, bestScore)),
    goalsScored,
    teamCode: TEAMS[best.team].code,
    teamColor: TEAMS[best.team].kit.crowdPrimary,
  };
}

export function renderShotMapCanvas(canvas, state) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  // Hand-inked miniature pitch card
  ctx.fillStyle = '#4fa346';
  ctx.fillRect(0, 0, w, h);
  const stripes = 8;
  const sw = w / stripes;
  for (let i = 0; i < stripes; i += 1) {
    if (i % 2 === 0) {
      ctx.fillStyle = '#5bb450';
      ctx.fillRect(i * sw, 0, sw, h);
    }
  }

  const pad = 10;
  const pw = w - pad * 2;
  const ph = h - pad * 2;

  ctx.strokeStyle = '#fffdf8';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(pad, pad, pw, ph);
  ctx.beginPath();
  ctx.moveTo(pad + pw * 0.5, pad);
  ctx.lineTo(pad + pw * 0.5, pad + ph);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(pad + pw * 0.5, pad + ph * 0.5, 16, 0, Math.PI * 2);
  ctx.stroke();

  const boxW = pw * 0.16;
  const boxH = ph * 0.56;
  const boxY = pad + (ph - boxH) * 0.5;
  ctx.strokeRect(pad, boxY, boxW, boxH);
  ctx.strokeRect(pad + pw - boxW, boxY, boxW, boxH);

  // Plot every recorded shot with size proportional to xG
  const events = state.shotEvents ?? [];
  for (let i = 0; i < events.length; i += 1) {
    const ev = events[i];
    const sx = pad + ev.normX * pw;
    const sy = pad + ev.normY * ph;
    const r = Math.max(4, Math.min(9.5, 3.8 + ev.xg * 8.5));
    const teamColor = TEAMS[ev.team].kit.crowdPrimary;

    if (ev.isGoal) {
      // Bold gold-ringed star/goal dot with vector line to goal
      const gx = ev.team === 'home' ? pad + pw : pad;
      ctx.strokeStyle = 'rgba(255, 214, 10, 0.72)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(gx, pad + ph * 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#ffb703';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = teamColor;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.52, 0, Math.PI * 2);
      ctx.fill();
    } else if (ev.onTarget) {
      ctx.fillStyle = teamColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(255, 253, 248, 0.45)';
      ctx.strokeStyle = teamColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
}

export function renderMotmPortraitCanvas(canvas, motm) {
  if (!canvas || !motm || !motm.player) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const p = motm.player;
  const kit = TEAMS[p.team].kit;

  // Starburst backdrop
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255, 183, 3, 0.35)';
  ctx.beginPath();
  ctx.arc(w * 0.5, h * 0.55, 28, 0, Math.PI * 2);
  ctx.fill();

  const cx = w * 0.5;
  const cy = h * 0.56;

  // Cream sticker halo
  ctx.fillStyle = '#faf4e6';
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 17, 0, Math.PI * 2);
  ctx.arc(cx, cy + 12, 16, 0, Math.PI * 2);
  ctx.fill();

  // Jersey shoulders
  ctx.fillStyle = p.role === 'GK' ? kit.keeperJersey : kit.jersey;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 17, 15, 11, 0, Math.PI, Math.PI * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Pure white bean head
  ctx.fillStyle = '#fffdf8';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(cx, cy - 7, 13.5, 11.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Headband / tuft / cap
  if (p.trait === 'band') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(cx - 11, cy - 15);
    ctx.lineTo(cx + 11, cy - 15);
    ctx.stroke();
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  } else if (p.trait === 'tuft') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(cx - 3, cy - 18);
    ctx.lineTo(cx, cy - 24);
    ctx.lineTo(cx + 4, cy - 18);
    ctx.closePath();
    ctx.fill();
  }

  // Joyful >< eyes & big grin!
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 7, cy - 9.5);
  ctx.lineTo(cx - 3.5, cy - 7.5);
  ctx.lineTo(cx - 7, cy - 5.5);
  ctx.moveTo(cx + 7, cy - 9.5);
  ctx.lineTo(cx + 3.5, cy - 7.5);
  ctx.lineTo(cx + 7, cy - 5.5);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy - 2.2, 5.2, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 4, cy - 2.1, 8, 2);
}
