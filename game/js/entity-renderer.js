// Rickstyle 2D bean-head cutout athletes, 2.5D chalk pass-triangles, curved Magnus shot-arc previews, soaring ball, and comic bursts.

import { TEAMS } from './config.js';
import { getActivePlayer } from './match-state.js';
import { projectPoint } from './broadcast-camera.js';

const INK = '#241914';
const LIMB_BROWN = '#2e2019';
const CREAM_RIM = '#faf4e6';
const HEAD_WHITE = '#fffdf8';

export function renderTacticalOverlays(ctx, state) {
  const active = getActivePlayer(state);
  if (!active || state.phase === 'shootout') return;

  // 1. Hand-drawn Chalk Pass-Triangle & Off-Ball Winger Run Chevron when carrying the ball!
  if (state.carrierId === active.id && state.passTriangle) {
    const tri = state.passTriangle;
    const pC = projectPoint(tri.carrier.x, tri.carrier.y, 0);
    const p1 = projectPoint(tri.primary.x, tri.primary.y, 0);

    ctx.save();
    // Secondary chalk triangle connecting carrier -> primary -> secondary (crisp hand-drawn chalk!)
    if (tri.secondary) {
      const p2 = projectPoint(tri.secondary.x, tri.secondary.y, 0);
      ctx.fillStyle = 'rgba(255, 248, 210, 0.12)';
      ctx.beginPath();
      ctx.moveTo(pC.sx, pC.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(36, 25, 20, 0.36)';
      ctx.lineWidth = 4.2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(pC.sx, pC.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 253, 248, 0.84)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(pC.sx, pC.sy);
      ctx.lineTo(p2.sx, p2.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();

      // Secondary open ring
      ctx.setLineDash([]);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(p2.sx, p2.sy + 1, 16 * p2.scale, 9.5 * p2.scale, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 253, 248, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // Off-ball winger run arrow (curved chalk chevron showing attacking channel run)
    if (tri.runner) {
      const pRunStart = projectPoint(tri.runner.x, tri.runner.y, 0);
      const pRunEnd = projectPoint(tri.runTargetX, tri.runTargetY, 0);
      ctx.strokeStyle = 'rgba(255, 214, 10, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.moveTo(pRunStart.sx, pRunStart.sy);
      ctx.lineTo(pRunEnd.sx, pRunEnd.sy);
      ctx.stroke();
      ctx.setLineDash([]);

      const ang = Math.atan2(pRunEnd.sy - pRunStart.sy, pRunEnd.sx - pRunStart.sx);
      ctx.fillStyle = '#ffd60a';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pRunEnd.sx, pRunEnd.sy);
      ctx.lineTo(pRunEnd.sx - Math.cos(ang - 0.5) * 10, pRunEnd.sy - Math.sin(ang - 0.5) * 10);
      ctx.lineTo(pRunEnd.sx - Math.cos(ang + 0.5) * 10, pRunEnd.sy - Math.sin(ang + 0.5) * 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Primary pass-target dashed gold-ink line & receiver ring
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(pC.sx, pC.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.stroke();

    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pC.sx, pC.sy);
    ctx.lineTo(p1.sx, p1.sy);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.ellipse(p1.sx, p1.sy + 1, 19 * p1.scale, 11.2 * p1.scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Predicted Curved Magnus + Wind Shot-Arc preview while charging a shot!
  if (state.isChargingShot && state.shotArcPreview && state.shotArcPreview.length > 2) {
    ctx.save();
    for (let i = 1; i < state.shotArcPreview.length; i += 1) {
      const a = projectPoint(state.shotArcPreview[i - 1].x, state.shotArcPreview[i - 1].y, state.shotArcPreview[i - 1].z);
      const b = projectPoint(state.shotArcPreview[i].x, state.shotArcPreview[i].y, state.shotArcPreview[i].z);
      const t = 1 - i / state.shotArcPreview.length;
      ctx.strokeStyle = `rgba(255, 214, 10, ${(0.28 + t * 0.65).toFixed(2)})`;
      ctx.lineWidth = 2.2 + t * 2.6;
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();
    }
    const endPt = state.shotArcPreview[state.shotArcPreview.length - 1];
    const ep = projectPoint(endPt.x, endPt.y, endPt.z);
    ctx.fillStyle = '#ffb703';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(ep.sx, ep.sy, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. Active player gold cutout footplate, stamina arc, and aim arrow (projected in 2.5D!)
  const pA = projectPoint(active.x, active.y, 0);
  ctx.save();
  const rx = 20 * pA.scale;
  const ry = 11.5 * pA.scale;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.ellipse(pA.sx, pA.sy + 1, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffb703';
  ctx.lineWidth = 2.6;
  ctx.stroke();

  const staRatio = Math.max(0, Math.min(1, active.stamina / 100));
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.ellipse(pA.sx, pA.sy + 2, rx + 5, ry + 3.2, 0, Math.PI * 0.18, Math.PI * 0.18 + Math.PI * 0.64 * staRatio);
  ctx.stroke();
  ctx.strokeStyle = staRatio > 0.3 ? '#4ade80' : '#fb8500';
  ctx.lineWidth = 3;
  ctx.stroke();

  const ang = active.facing;
  const tipX = pA.sx + Math.cos(ang) * (rx + 13);
  const tipY = pA.sy + 1 + Math.sin(ang) * (ry + 8);
  ctx.fillStyle = '#ffb703';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(pA.sx + Math.cos(ang - 0.34) * (rx + 2), pA.sy + 1 + Math.sin(ang - 0.34) * (ry + 2));
  ctx.lineTo(pA.sx + Math.cos(ang + 0.34) * (rx + 2), pA.sy + 1 + Math.sin(ang + 0.34) * (ry + 2));
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 4. Comic-inked shot charge power bar beneath boots
  if (state.isChargingShot && state.shotCharge > 0.01) {
    const pwr = Math.min(1, state.shotCharge);
    const barW = 56;
    const barH = 8;
    const bx = pA.sx - barW * 0.5;
    const by = pA.sy + 18;

    ctx.fillStyle = CREAM_RIM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.4;
    ctx.fillRect(bx - 2, by - 2, barW + 4, barH + 4);
    ctx.strokeRect(bx - 2, by - 2, barW + 4, barH + 4);

    const grad = ctx.createLinearGradient(bx, by, bx + barW, by);
    grad.addColorStop(0, '#4ade80');
    grad.addColorStop(0.55, '#ffb703');
    grad.addColorStop(1, '#e63946');
    ctx.fillStyle = grad;
    ctx.fillRect(bx, by, barW * pwr, barH);

    ctx.fillStyle = INK;
    ctx.fillRect(bx + barW * 0.74, by - 2, 2.5, barH + 4);
  }
  ctx.restore();
}

function drawBeanFace(ctx, headX, headY, lookX, expression, trait, teamKey) {
  const eyeY = headY - 0.5;
  const eyeSpread = 3.8;
  const leftEyeX = headX - eyeSpread + lookX * 1.4;
  const rightEyeX = headX + eyeSpread + lookX * 1.4;

  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.9;
  ctx.lineCap = 'round';
  if (expression === 'fierce') {
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 2.6, eyeY - 5.2);
    ctx.lineTo(leftEyeX + 2.2, eyeY - 3.6);
    ctx.moveTo(rightEyeX + 2.6, eyeY - 5.2);
    ctx.lineTo(rightEyeX - 2.2, eyeY - 3.6);
    ctx.stroke();
  } else if (expression === 'shock') {
    ctx.beginPath();
    ctx.arc(leftEyeX, eyeY - 4.4, 2.4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rightEyeX, eyeY - 4.4, 2.4, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.arc(leftEyeX, eyeY - 3.6, 2.3, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rightEyeX, eyeY - 3.6, 2.3, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  if (expression === 'laugh') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 2.2, eyeY - 1.6);
    ctx.lineTo(leftEyeX + 1.2, eyeY);
    ctx.lineTo(leftEyeX - 2.2, eyeY + 1.6);
    ctx.moveTo(rightEyeX + 2.2, eyeY - 1.6);
    ctx.lineTo(rightEyeX - 1.2, eyeY);
    ctx.lineTo(rightEyeX + 2.2, eyeY + 1.6);
    ctx.stroke();
  } else if (expression === 'shock') {
    for (const ex of [leftEyeX, rightEyeX]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(ex, eyeY, 2.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(ex + lookX * 0.6, eyeY, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (expression === 'dizzy') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(leftEyeX - 2.3, eyeY);
    ctx.lineTo(leftEyeX + 2.3, eyeY);
    ctx.moveTo(rightEyeX - 2.3, eyeY);
    ctx.lineTo(rightEyeX + 2.3, eyeY);
    ctx.stroke();
  } else {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(leftEyeX, eyeY, 1.55, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(rightEyeX, eyeY, 1.55, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (expression === 'fierce') {
      ctx.fillStyle = HEAD_WHITE;
      ctx.fillRect(leftEyeX - 2.2, eyeY - 3, 4.4, 2);
      ctx.fillRect(rightEyeX - 2.2, eyeY - 3, 4.4, 2);
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - 2.2, eyeY - 1);
      ctx.lineTo(leftEyeX + 2.2, eyeY - 1);
      ctx.moveTo(rightEyeX - 2.2, eyeY - 1);
      ctx.lineTo(rightEyeX + 2.2, eyeY - 1);
      ctx.stroke();
    }
  }

  if (trait === 'stache') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(headX - 2 + lookX, headY + 2.6, 2.5, 1.1, -0.15, 0, Math.PI * 2);
    ctx.ellipse(headX + 2 + lookX, headY + 2.6, 2.5, 1.1, 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  const mouthX = headX + lookX * 1.1;
  const mouthY = headY + 4.3;
  if (expression === 'laugh' || expression === 'fierce') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 0.5, 4.4, 0, Math.PI);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(mouthX - 3.3, mouthY - 0.4, 6.6, 1.7);
  } else if (expression === 'shock') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + 0.5, 2.5, 3.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expression === 'dizzy') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + 2.8, 3.6, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  } else {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(mouthX, mouthY - 0.8, 3.2, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  if (trait === 'beard') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(headX, headY + 2.8, 8.2, 0.3, Math.PI - 0.3);
    ctx.fill();
  }

  if (trait === 'band') {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(headX - 9, headY - 6.6);
    ctx.lineTo(headX + 9, headY - 6.6);
    ctx.stroke();
    ctx.strokeStyle = teamKey === 'home' ? '#ffb703' : '#38bdf8';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  } else if (trait === 'cap') {
    ctx.fillStyle = teamKey === 'home' ? '#241914' : '#3b0764';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(headX, headY - 6.4, 8.2, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(headX + (lookX >= 0 ? 1 : -1) * 4, headY - 6.6);
    ctx.lineTo(headX + (lookX >= 0 ? 1 : -1) * 13, headY - 5.4);
    ctx.stroke();
  } else if (trait === 'tuft') {
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.moveTo(headX - 3, headY - 9);
    ctx.lineTo(headX - 1, headY - 14.5);
    ctx.lineTo(headX + 2, headY - 10);
    ctx.lineTo(headX + 5, headY - 13.5);
    ctx.lineTo(headX + 4, headY - 8.8);
    ctx.closePath();
    ctx.fill();
  } else if (trait === 'curls') {
    ctx.fillStyle = INK;
    for (const cx of [-5, 0, 5]) {
      ctx.beginPath();
      ctx.arc(headX + cx, headY - 9.2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawBeanCutoutAthlete(ctx, p, state, isActive, isCarrier) {
  const teamKit = TEAMS[p.team].kit;
  const isGK = p.role === 'GK';
  const jerseyColor = isGK ? teamKit.keeperJersey : teamKit.jersey;
  const stripeColor = isGK ? teamKit.keeperStripe : teamKit.stripe;
  const shortsColor = isGK ? '#241914' : teamKit.shorts;

  const proj = projectPoint(p.x, p.y, 0);
  const s = proj.scale * 1.18;

  const speed = Math.hypot(p.vx, p.vy);
  const lookX = Math.max(-1, Math.min(1, (state.ball.x - p.x) / 140));
  const dirSign = Math.cos(p.facing) >= 0 ? 1 : -1;
  const stride = speed > 14 ? Math.sin(p.stridePhase) : 0;
  const hop = speed > 14 ? Math.abs(Math.cos(p.stridePhase)) * 3.2 : 0;

  const isCelebrating =
    state.phase === 'goal_celebration' &&
    p.team === (state.kickoffTeam === 'home' ? 'away' : 'home') &&
    !isGK;
  const isConceding = state.phase === 'goal_celebration' && p.team === state.kickoffTeam;
  const isCharging = isActive && state.isChargingShot;
  const isDiving = isGK && p.diveTimer > 0;
  const isSliding = p.tackleTimer > 0;

  let expression = 'neutral';
  if (isCelebrating) expression = 'laugh';
  else if (isConceding || p.stunTimer > 0) expression = 'dizzy';
  else if (isDiving || (isGK && state.ball.isShot && Math.hypot(state.ball.x - p.x, state.ball.y - p.y) < 250)) {
    expression = 'shock';
  } else if (isCharging || p.kickAnimTimer > 0 || isSliding) {
    expression = 'fierce';
  }

  ctx.save();
  ctx.translate(proj.sx, proj.sy);
  ctx.scale(s, s);

  // Angled stadium cast shadow (longer in Golden Hour & Floodlight Night!)
  const isNight = state.weather?.mode === 'night';
  const isGolden = state.weather?.mode === 'golden';
  const shadowOffX = isGolden ? 7 : isNight ? 4 : 2;
  const shadowRx = isDiving || isSliding ? 22 : isGolden ? 17 : 14;
  ctx.fillStyle = isNight ? 'rgba(8, 12, 24, 0.44)' : 'rgba(36, 25, 20, 0.34)';
  ctx.beginPath();
  ctx.ellipse(shadowOffX, 4, shadowRx, 7, isGolden ? 0.14 : 0, 0, Math.PI * 2);
  ctx.fill();

  // Comic sprint speed lines behind fast runners
  if (speed > 215 && !isDiving && !isCelebrating) {
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-dirSign * 14, -22);
    ctx.lineTo(-dirSign * 26, -22);
    ctx.moveTo(-dirSign * 12, -14);
    ctx.lineTo(-dirSign * 23, -14);
    ctx.stroke();
  }

  if (isDiving) {
    const diveAngle = p.diveDirY > 0 ? 1.08 : -1.08;
    const airLift = 13 * Math.sin((p.diveTimer / 0.36) * Math.PI);

    // Bold comic speed lines behind outstretched flying goalkeeper
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-6, -12 - p.diveDirY * 14);
    ctx.lineTo(-6, -12 - p.diveDirY * 36);
    ctx.moveTo(6, -16 - p.diveDirY * 12);
    ctx.lineTo(6, -16 - p.diveDirY * 32);
    ctx.stroke();
    ctx.strokeStyle = CREAM_RIM;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    ctx.translate(0, -10 - airLift);
    ctx.rotate(diveAngle);

    // Extra crisp paper-cutout halo behind outstretched diving body & gloves so keeper pops clearly!
    ctx.fillStyle = CREAM_RIM;
    ctx.beginPath();
    ctx.ellipse(0, -32, 16.5, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const leanX = isSliding ? dirSign * 5 : (p.vx / 260) * 3.2;
    const celebHop = isCelebrating ? Math.abs(Math.sin(state.simTime * 11 + p.index)) * 8 : 0;
    ctx.translate(leanX, -hop - celebHop + (isSliding ? 4 : 0));
  }

  // Cream Paper Sticker Cutout Halo behind torso + bean head
  ctx.fillStyle = CREAM_RIM;
  ctx.beginPath();
  ctx.ellipse(0, -17, 13.5, 12.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -33, 13.8, 12.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const legSwing = stride * 7.2;
  let frontFootX = dirSign * legSwing;
  let frontFootY = 2 - Math.max(0, stride) * 3.4;
  let backFootX = -dirSign * legSwing;
  let backFootY = 2 - Math.max(0, -stride) * 3.4;

  if (isCharging) {
    backFootX = -dirSign * (9 + state.shotCharge * 6);
    backFootY = -2 - state.shotCharge * 3;
    frontFootX = dirSign * 3;
    frontFootY = 2;
  } else if (p.kickAnimTimer > 0) {
    frontFootX = dirSign * 13.5;
    frontFootY = -3.5;
    backFootX = -dirSign * 4;
    backFootY = 2;
  } else if (isSliding) {
    frontFootX = dirSign * 15;
    frontFootY = 1;
    backFootX = -dirSign * 6;
    backFootY = 2;
  }

  ctx.strokeStyle = LIMB_BROWN;
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-3.6, -8);
  ctx.lineTo(backFootX, backFootY - 1);
  ctx.moveTo(3.6, -8);
  ctx.lineTo(frontFootX, frontFootY - 1);
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(backFootX + dirSign * 1.5, backFootY, 4.4, 2.7, 0, 0, Math.PI * 2);
  ctx.ellipse(frontFootX + dirSign * 1.5, frontFootY, 4.6, 2.7, 0, 0, Math.PI * 2);
  ctx.fill();

  const armSwing = -stride * 5.2;
  ctx.strokeStyle = LIMB_BROWN;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (isCelebrating) {
    ctx.moveTo(-8, -21);
    ctx.lineTo(-14, -37 - Math.sin(state.simTime * 15) * 3);
    ctx.moveTo(8, -21);
    ctx.lineTo(14, -37 - Math.cos(state.simTime * 15) * 3);
  } else if (isDiving) {
    ctx.moveTo(-7, -21);
    ctx.lineTo(-10, -46);
    ctx.moveTo(7, -21);
    ctx.lineTo(10, -46);
  } else if (isGK) {
    ctx.moveTo(-8, -20);
    ctx.lineTo(-13, -15);
    ctx.moveTo(8, -20);
    ctx.lineTo(13, -15);
  } else {
    ctx.moveTo(-8, -20);
    ctx.lineTo(-11 - armSwing * 0.45, -13 + armSwing * 0.25);
    ctx.moveTo(8, -20);
    ctx.lineTo(11 + armSwing * 0.45, -13 - armSwing * 0.25);
  }
  ctx.stroke();

  if (isGK) {
    ctx.fillStyle = isDiving ? '#fef08a' : '#ffffff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.1;
    const gxL = isDiving ? -10 : -13;
    const gyL = isDiving ? -47 : -15;
    const gxR = isDiving ? 10 : 13;
    const gyR = isDiving ? -47 : -15;
    const gr = isDiving ? 5.6 : 4.5;
    ctx.beginPath();
    ctx.arc(gxL, gyL, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gxR, gyR, gr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-7.5, -24);
  ctx.bezierCurveTo(-10.5, -16, -10.5, -9, -8, -7);
  ctx.lineTo(8, -7);
  ctx.bezierCurveTo(10.5, -9, 10.5, -16, 7.5, -24);
  ctx.closePath();

  ctx.fillStyle = jerseyColor;
  ctx.fill();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = shortsColor;
  ctx.fillRect(-12, -12.5, 24, 7);

  ctx.fillStyle = stripeColor;
  if (teamKit.pattern !== 'sash') {
    ctx.fillRect(-12, -24, 24, 3.6);
    ctx.fillRect(-12, -14.2, 24, 2);
  } else {
    ctx.beginPath();
    ctx.moveTo(-11, -12.5);
    ctx.lineTo(-4, -12.5);
    ctx.lineTo(10, -24.5);
    ctx.lineTo(3, -24.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  ctx.font = '900 10px "Arial Black", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = INK;
  ctx.strokeText(String(p.num), 0, -17.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.num), 0, -17.5);

  const headX = 0;
  const headY = -33;
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.ellipse(headX, headY + 1.1, 11.4, 9.6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = HEAD_WHITE;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(headX, headY, 10.8, 9.1, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(218, 206, 188, 0.32)';
  ctx.beginPath();
  ctx.ellipse(headX, headY + 5.6, 7.6, 2.6, 0, 0, Math.PI * 2);
  ctx.fill();

  drawBeanFace(ctx, headX, headY, lookX, expression, p.trait, p.team);

  if (isActive && !isDiving) {
    ctx.fillStyle = isCarrier ? '#ffb703' : '#fffdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -47);
    ctx.lineTo(-6, -55);
    ctx.lineTo(6, -55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

export function renderSoccerBall(ctx, state) {
  const ball = state.ball;
  const safeZ = Math.max(0, Number.isFinite(ball.z) ? ball.z : 0);
  const groundProj = projectPoint(ball.x, ball.y, 0);
  const airProj = projectPoint(ball.x, ball.y, safeZ);
  const scale = Math.max(0.4, airProj.scale * (1 + safeZ * 0.015));
  const r = Math.max(2.5, (ball.radius || 8.5) * scale);

  ctx.save();

  // 1. 2.5D ground shadow path & sweeping golden Magnus flight ribbon!
  if (ball.trail.length > 2) {
    if (ball.isShot || ball.z > 8) {
      ctx.strokeStyle = 'rgba(20, 14, 12, 0.28)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i < ball.trail.length; i += 1) {
        const gp = projectPoint(ball.trail[i].x, ball.trail[i].y, 0);
        if (i === 0) ctx.moveTo(gp.sx, gp.sy + 3);
        else ctx.lineTo(gp.sx, gp.sy + 3);
      }
      ctx.lineTo(groundProj.sx, groundProj.sy + 3);
      ctx.stroke();
    }

    for (let i = 1; i < ball.trail.length; i += 1) {
      const prev = projectPoint(ball.trail[i - 1].x, ball.trail[i - 1].y, ball.trail[i - 1].z);
      const curr = projectPoint(ball.trail[i].x, ball.trail[i].y, ball.trail[i].z);
      const ratio = i / ball.trail.length;
      const isLoft = ball.trail[i].z > 8 || ball.isShot;
      ctx.strokeStyle = isLoft
        ? `rgba(255, 183, 3, ${(ratio * 0.92).toFixed(2)})`
        : `rgba(255, 253, 248, ${(ratio * 0.72).toFixed(2)})`;
      ctx.lineWidth = Math.max(2.2, ratio * (isLoft ? 13 : 7.5));
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.sx, prev.sy);
      ctx.lineTo(curr.sx, curr.sy);
      ctx.stroke();

      // Inner glowing white core on booming curved shots!
      if (isLoft && ratio > 0.35) {
        ctx.strokeStyle = `rgba(255, 253, 248, ${(ratio * 0.72).toFixed(2)})`;
        ctx.lineWidth = Math.max(1.2, ratio * 5);
        ctx.stroke();
      }
    }
  }

  // 2. Separated ground shadow on grass
  const shadowScale = Math.max(0.48, 1 - safeZ * 0.0065) * groundProj.scale;
  const shadowAlpha = Math.max(0.24, 0.5 - safeZ * 0.004);
  const shadowX = groundProj.sx + safeZ * 0.26 + 2;
  const shadowY = groundProj.sy + 4;
  ctx.fillStyle = `rgba(24, 16, 12, ${shadowAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(shadowX, shadowY, ball.radius * 1.25 * shadowScale, ball.radius * 0.72 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Elevation dashed cue & cream sticker halo when soaring high
  if (safeZ > 10) {
    ctx.strokeStyle = 'rgba(36, 25, 20, 0.75)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(shadowX, shadowY);
    ctx.lineTo(airProj.sx, airProj.sy + r);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = CREAM_RIM;
    ctx.beginPath();
    ctx.arc(airProj.sx, airProj.sy, r + 3.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Inked Soccer Ball with elastic Squash & Stretch!
  ctx.translate(airProj.sx, airProj.sy);
  const speed = Math.hypot(ball.vx, ball.vy);
  const stretch = Math.min(0.25, (ball.impactSquash || 0) * 0.65 + (speed > 460 ? 0.1 : 0));
  if (stretch > 0.01 && speed > 40) {
    const flightAngle = Math.atan2(ball.vy - ball.vz * 0.45, ball.vx);
    ctx.rotate(flightAngle);
    ctx.scale(1 + stretch, 1 - stretch * 0.72);
    ctx.rotate(-flightAngle);
  }

  ctx.fillStyle = '#fffdf8';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r - 0.8, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(ball.rollAngle);
  ctx.fillStyle = INK;
  ctx.beginPath();
  for (let k = 0; k < 5; k += 1) {
    const a = (k * Math.PI * 2) / 5;
    const px = Math.cos(a) * (r * 0.42);
    const py = Math.sin(a) * (r * 0.42);
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  for (let k = 0; k < 5; k += 1) {
    const a = (k * Math.PI * 2) / 5 + 0.32;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

export function renderPlayers(ctx, state) {
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (let i = 0; i < sorted.length; i += 1) {
    const p = sorted[i];
    drawBeanCutoutAthlete(ctx, p, state, p.id === state.activePlayerId, p.id === state.carrierId);
  }
}

function drawComicBurstPopup(ctx, pop) {
  const proj = projectPoint(pop.x, pop.y, 18);
  const progress = 1 - pop.life / pop.maxLife;
  const scale = (progress < 0.22 ? 0.65 + (progress / 0.22) * 0.45 : 1.05 - progress * 0.1) * proj.scale;
  const alpha = pop.life < 0.15 ? pop.life / 0.15 : 1;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(proj.sx, proj.sy);
  ctx.rotate(pop.rot);
  ctx.scale(scale, scale);

  ctx.font = '900 12.5px "Arial Black", "Impact", system-ui, sans-serif';
  const textW = ctx.measureText(pop.text).width;
  // Auto-size starburst horizontally to fit any callout text with zero clipping!
  const outerRx = Math.max(40, textW * 0.68 + 18);
  const innerRx = outerRx * 0.76;
  const outerRy = 25;
  const innerRy = 17;

  const spikes = 12;
  ctx.fillStyle = pop.bgColor;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i += 1) {
    const rx = i % 2 === 0 ? outerRx : innerRx;
    const ry = i % 2 === 0 ? outerRy : innerRy;
    const ang = (i * Math.PI) / spikes;
    const x = Math.cos(ang) * rx;
    const y = Math.sin(ang) * ry;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = pop.textColor;
  ctx.fillText(pop.text, 0, 1);

  ctx.restore();
}

export function renderParticles(ctx, state) {
  for (let i = 0; i < state.particles.length; i += 1) {
    const pt = state.particles[i];
    const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    const proj = pt.kind === 'confetti' ? { sx: pt.x, sy: pt.y, scale: 1 } : projectPoint(pt.x, pt.y, 2);

    ctx.save();
    ctx.globalAlpha = alpha;
    if (pt.kind === 'ring') {
      ctx.strokeStyle = INK;
      ctx.lineWidth = 4.2 * alpha;
      ctx.beginPath();
      ctx.ellipse(proj.sx, proj.sy, pt.size * proj.scale, pt.size * proj.scale * 0.78, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 2.2 * alpha;
      ctx.stroke();
    } else if (pt.kind === 'confetti') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.1;
      ctx.translate(proj.sx, proj.sy);
      ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size * 0.5, -pt.size * 0.3, pt.size, pt.size * 0.6);
      ctx.strokeRect(-pt.size * 0.5, -pt.size * 0.3, pt.size, pt.size * 0.6);
    } else if (pt.kind === 'blade') {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1;
      ctx.translate(proj.sx, proj.sy);
      ctx.rotate(pt.rot);
      ctx.fillRect(-pt.size * 0.5, -1.4, pt.size, 2.8);
      ctx.strokeRect(-pt.size * 0.5, -1.4, pt.size, 2.8);
    } else {
      ctx.fillStyle = pt.color;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(proj.sx, proj.sy, pt.size * (0.5 + 0.5 * alpha) * proj.scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (state.comicPopups) {
    for (let i = 0; i < state.comicPopups.length; i += 1) {
      drawComicBurstPopup(ctx, state.comicPopups[i]);
    }
  }
}
