// Rickstyle hand-inked 3D diorama stadium renderer: sunlit mowed turf, inked terraces, bean-head crowd, 3D inked goals, and comic radar.

import { ADVERTISING_BOARDS, PITCH, TEAMS, VIEWPORT } from './config.js';
import { createSeededRng } from './random.js';

const INK = '#241914';
const CREAM = '#faf4e6';

function createBeanCrowdSeats() {
  const rng = createSeededRng(20261207);
  const seats = [];

  function addRow(xStart, xEnd, yPos, step, rowIndex, homeBias) {
    for (let x = xStart; x <= xEnd; x += step) {
      const isHome = rng.next() < homeBias;
      const team = isHome ? TEAMS.home.kit : TEAMS.away.kit;
      const roll = rng.next();
      let shirt = '#64748b';
      if (roll < 0.5) shirt = team.crowdPrimary;
      else if (roll < 0.76) shirt = team.crowdAccent;
      else if (roll < 0.9) shirt = '#f4a261';
      seats.push({
        x: x + rng.range(-1.8, 1.8),
        y: yPos + rng.range(-1.2, 1.2),
        shirt,
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.3,
        scarfColor: team.crowdAccent,
        row: rowIndex,
      });
    }
  }

  // Top inked stands flanking scoreboard & top-right toolbar bay
  for (let r = 0; r < 3; r += 1) {
    const y = 18 + r * 17;
    addRow(86, 420, y, 17, r, 0.86);
    addRow(860, 1102, y, 17, r, 0.14);
  }

  // Bottom stands flanking the hand-inked tactical radar cleanly between HUD cards
  for (let r = 0; r < 3; r += 1) {
    const y = PITCH.bottom + 34 + r * 16;
    addRow(234, 408, y, 17, r, 0.86);
    addRow(576, 668, y, 17, r, 0.14);
  }

  // Left & right ultras terraces behind goals
  for (let c = 0; c < 2; c += 1) {
    const lx = 19 + c * 18;
    const rx = VIEWPORT.width - 19 - c * 18;
    for (let y = PITCH.top + 8; y <= PITCH.bottom - 8; y += 18) {
      if (Math.abs(y - PITCH.centerY) < PITCH.goalWidth * 0.5 + 24) continue;
      seats.push({
        x: lx,
        y: y + rng.range(-1.8, 1.8),
        shirt: rng.next() < 0.72 ? TEAMS.home.kit.crowdPrimary : TEAMS.home.kit.crowdAccent,
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.38,
        scarfColor: TEAMS.home.kit.crowdAccent,
        row: c,
      });
      seats.push({
        x: rx,
        y: y + rng.range(-1.8, 1.8),
        shirt: rng.next() < 0.72 ? TEAMS.away.kit.crowdPrimary : TEAMS.away.kit.crowdAccent,
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.38,
        scarfColor: TEAMS.away.kit.crowdAccent,
        row: c,
      });
    }
  }

  return seats;
}

function buildHandInkedStadiumLayer() {
  const offscreen = document.createElement('canvas');
  offscreen.width = VIEWPORT.width;
  offscreen.height = VIEWPORT.height;
  const ctx = offscreen.getContext('2d');

  // Warm kraft-cardboard & sunlit parchment stadium diorama backdrop
  ctx.fillStyle = '#d6c1a3';
  ctx.fillRect(0, 0, VIEWPORT.width, VIEWPORT.height);

  // Warm sandstone concrete grandstands around all four sides
  ctx.fillStyle = '#c5ab87';
  ctx.fillRect(0, 0, VIEWPORT.width, PITCH.top - 22);
  ctx.fillRect(0, PITCH.bottom + 18, VIEWPORT.width, VIEWPORT.height - (PITCH.bottom + 18));
  ctx.fillRect(0, PITCH.top - 22, PITCH.left - 44, PITCH.height + 40);
  ctx.fillRect(PITCH.right + 44, PITCH.top - 22, VIEWPORT.width - (PITCH.right + 44), PITCH.height + 40);

  // Hand-inked terrace step lines & subtle crosshatching
  ctx.strokeStyle = 'rgba(36, 25, 20, 0.22)';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 3; r += 1) {
    ctx.beginPath();
    ctx.moveTo(64, 27 + r * 17);
    ctx.lineTo(1124, 27 + r * 17);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(36, 25, 20, 0.08)';
  ctx.lineWidth = 1;
  for (let hx = -100; hx < VIEWPORT.width + 100; hx += 18) {
    ctx.beginPath();
    ctx.moveTo(hx, 0);
    ctx.lineTo(hx + 45, PITCH.top - 22);
    ctx.stroke();
  }

  // Inked press-box bay behind top scoreboard
  ctx.fillStyle = '#b49771';
  ctx.fillRect(434, 0, 412, PITCH.top - 24);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(434, 2, 412, PITCH.top - 26);

  // Outer inked wall framing the sunlit stadium bowl
  const apronPadX = 48;
  const apronPadY = 22;
  const bowlX = PITCH.left - apronPadX;
  const bowlY = PITCH.top - apronPadY;
  const bowlW = PITCH.width + apronPadX * 2;
  const bowlH = PITCH.height + apronPadY * 2;

  ctx.fillStyle = '#3b8242';
  ctx.fillRect(bowlX, bowlY, bowlW, bowlH);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(bowlX, bowlY, bowlW, bowlH);

  // Vibrant sunlit meadow mowed stripes (bright, warm storybook grass!)
  const stripeCount = 12;
  const stripeW = PITCH.width / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#5bb450' : '#4fa346';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 0.5, PITCH.height);
  }
  // Subtle cross-mow sunlit bands
  const bandH = PITCH.height / 6;
  for (let j = 0; j < 6; j += 1) {
    if (j % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 252, 220, 0.055)';
      ctx.fillRect(PITCH.left, PITCH.top + j * bandH, PITCH.width, bandH);
    }
  }

  // Hand-drawn ink grass tufts & warm paper speckle across the turf
  const tuftRng = createSeededRng(4242);
  ctx.strokeStyle = 'rgba(36, 25, 20, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 95; i += 1) {
    const gx = tuftRng.range(PITCH.left + 12, PITCH.right - 12);
    const gy = tuftRng.range(PITCH.top + 12, PITCH.bottom - 12);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2.5, gy - 4.5);
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + 2.5, gy - 4);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 248, 220, 0.065)';
  for (let i = 0; i < 1200; i += 1) {
    ctx.fillRect(tuftRng.range(bowlX, bowlX + bowlW), tuftRng.range(bowlY, bowlY + bowlH), 2, 2);
  }

  // Subtle worn clay/earth patina inside both goal mouths
  for (const gx of [PITCH.left + 20, PITCH.right - 20]) {
    const wear = ctx.createRadialGradient(gx, PITCH.centerY, 6, gx, PITCH.centerY, 48);
    wear.addColorStop(0, 'rgba(186, 152, 92, 0.34)');
    wear.addColorStop(1, 'rgba(186, 152, 92, 0)');
    ctx.fillStyle = wear;
    ctx.beginPath();
    ctx.arc(gx, PITCH.centerY, 48, 0, Math.PI * 2);
    ctx.fill();
  }

  // Warm golden-key sunlight wash (bright top-left key + soft warm shadows)
  const sunlight = ctx.createRadialGradient(
    PITCH.centerX - 80,
    PITCH.centerY - 90,
    80,
    PITCH.centerX,
    PITCH.centerY,
    700
  );
  sunlight.addColorStop(0, 'rgba(255, 249, 206, 0.15)');
  sunlight.addColorStop(0.65, 'rgba(255, 249, 206, 0)');
  sunlight.addColorStop(1, 'rgba(36, 25, 20, 0.14)');
  ctx.fillStyle = sunlight;
  ctx.fillRect(bowlX, bowlY, bowlW, bowlH);

  // Crisp chalk pitch markings with subtle dark-ink under-stroke for hand-inked pop!
  function strokeChalk(drawPath) {
    ctx.strokeStyle = 'rgba(36, 25, 20, 0.35)';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    drawPath();
    ctx.stroke();

    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    drawPath();
    ctx.stroke();
  }

  strokeChalk(() => {
    ctx.rect(PITCH.left, PITCH.top, PITCH.width, PITCH.height);
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
  });

  strokeChalk(() => {
    ctx.arc(PITCH.centerX, PITCH.centerY, PITCH.centerCircleRadius, 0, Math.PI * 2);
  });

  const penTop = PITCH.centerY - PITCH.penaltyBoxHeight * 0.5;
  const goalBoxTop = PITCH.centerY - PITCH.goalBoxHeight * 0.5;
  const arcRadius = 70;
  const dxArc = PITCH.penaltyBoxWidth - PITCH.penaltySpotOffset;
  const arcHalfAngle = Math.acos(dxArc / arcRadius);

  strokeChalk(() => {
    ctx.rect(PITCH.left, penTop, PITCH.penaltyBoxWidth, PITCH.penaltyBoxHeight);
    ctx.rect(PITCH.left, goalBoxTop, PITCH.goalBoxWidth, PITCH.goalBoxHeight);
    ctx.rect(PITCH.right - PITCH.penaltyBoxWidth, penTop, PITCH.penaltyBoxWidth, PITCH.penaltyBoxHeight);
    ctx.rect(PITCH.right - PITCH.goalBoxWidth, goalBoxTop, PITCH.goalBoxWidth, PITCH.goalBoxHeight);
  });

  strokeChalk(() => {
    ctx.arc(PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, arcRadius, -arcHalfAngle, arcHalfAngle);
  });
  strokeChalk(() => {
    ctx.arc(PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, arcRadius, Math.PI - arcHalfAngle, Math.PI + arcHalfAngle);
  });

  const cr = PITCH.cornerArcRadius;
  strokeChalk(() => ctx.arc(PITCH.left, PITCH.top, cr, 0, Math.PI * 0.5));
  strokeChalk(() => ctx.arc(PITCH.right, PITCH.top, cr, Math.PI * 0.5, Math.PI));
  strokeChalk(() => ctx.arc(PITCH.right, PITCH.bottom, cr, Math.PI, Math.PI * 1.5));
  strokeChalk(() => ctx.arc(PITCH.left, PITCH.bottom, cr, Math.PI * 1.5, Math.PI * 2));

  // Center spot & penalty spots
  for (const [sx, sy, sr] of [
    [PITCH.centerX, PITCH.centerY, 5],
    [PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 4],
    [PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 4],
  ]) {
    ctx.fillStyle = '#fffdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  return offscreen;
}

export function createPitchRenderer() {
  const staticLayer = buildHandInkedStadiumLayer();
  let seats = createBeanCrowdSeats();

  function drawWavingFlags(ctx, state) {
    const t = state.simTime;
    const exc = state.crowdExcitement;
    const isGoal = state.phase === 'goal_celebration';
    const speed = isGoal ? 12 : 4.4 + exc * 3.5;

    const hk = TEAMS.home.kit;
    const ak = TEAMS.away.kit;
    const flags = [
      { x: 146, y: 24, primary: hk.crowdPrimary, accent: hk.crowdAccent, dir: 1 },
      { x: 354, y: 24, primary: hk.crowdPrimary, accent: hk.crowdAccent, dir: 1 },
      { x: 932, y: 24, primary: ak.crowdPrimary, accent: ak.crowdAccent, dir: -1 },
      { x: 1050, y: 24, primary: ak.crowdPrimary, accent: ak.crowdAccent, dir: -1 },
    ];

    for (let i = 0; i < flags.length; i += 1) {
      const f = flags[i];
      const sway = Math.sin(t * speed + i * 1.7) * (isGoal ? 9 : 4.5);
      const poleTopX = f.x + sway * 0.35;
      const poleTopY = f.y - (isGoal ? 18 : 14);

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y + 6);
      ctx.lineTo(poleTopX, poleTopY);
      ctx.stroke();

      const tipX = poleTopX + f.dir * 24;
      const tipY = poleTopY + 5 + sway * 0.45;
      ctx.fillStyle = f.primary;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(poleTopX, poleTopY);
      ctx.quadraticCurveTo(poleTopX + f.dir * 12, poleTopY - 3 - sway * 0.3, tipX, tipY);
      ctx.lineTo(poleTopX, poleTopY + 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = f.accent;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(poleTopX + f.dir * 2, poleTopY + 6);
      ctx.lineTo(tipX - f.dir * 5, tipY + 1);
      ctx.stroke();
    }
  }

  function drawBeanSpectators(ctx, state) {
    const t = state.simTime;
    const exc = state.crowdExcitement;
    const isGoal = state.phase === 'goal_celebration';

    for (let i = 0; i < seats.length; i += 1) {
      const s = seats[i];
      const jumpAmp = isGoal ? 6.2 : 0.7 + exc * 2.6;
      const jumpFreq = isGoal ? 12.5 : 3.5 + exc * 3.4;
      const bob = Math.abs(Math.sin(t * jumpFreq + s.phase)) * jumpAmp;
      const sy = s.y - bob;

      // Inked pill torso
      ctx.fillStyle = s.shirt;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(s.x, sy + 4.5, 6.2, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Chunky brown cheering arms raised on goals / excitement
      if (isGoal || (exc > 0.62 && i % 3 === 0)) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x - 4.5, sy + 2);
        ctx.lineTo(s.x - 7.5, sy - 4.5);
        ctx.moveTo(s.x + 4.5, sy + 2);
        ctx.lineTo(s.x + 7.5, sy - 4.5);
        ctx.stroke();
      }

      // Pure white slightly-wide Ricks-style bean head + thick ink outline + tiny oval eyes!
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(s.x, sy - 1.5, 4.5, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Tiny cartoon eyes
      ctx.fillStyle = INK;
      ctx.fillRect(s.x - 2, sy - 2.4, 1.3, 1.8);
      ctx.fillRect(s.x + 0.8, sy - 2.4, 1.3, 1.8);

      // Waving inked scarf
      if (s.hasScarf && (isGoal || exc > 0.52)) {
        const wave = Math.sin(t * 14 + s.phase) * 5;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.moveTo(s.x - 6, sy - 5.5);
        ctx.lineTo(s.x + 6, sy - 8.5 + wave * 0.35);
        ctx.stroke();
        ctx.strokeStyle = s.scarfColor;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
    }

    drawWavingFlags(ctx, state);

    // Comic white starburst flashes in the stands on goals
    if (isGoal) {
      for (let f = 0; f < 16; f += 1) {
        const pulse = Math.sin(t * 20 + f * 2.7);
        if (pulse > 0.72) {
          const seat = seats[(f * 23) % seats.length];
          ctx.fillStyle = '#fffdf8';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(seat.x, seat.y - 4, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  function drawInkedAdBoards(ctx, state) {
    const isGoal = state.phase === 'goal_celebration';
    const boardH = 15;
    const topY = PITCH.top - 22;
    const botY = PITCH.bottom + 8;
    const segCount = 8;
    const segW = PITCH.width / segCount;

    for (let row = 0; row < 2; row += 1) {
      const y = row === 0 ? topY : botY;
      for (let i = 0; i < segCount; i += 1) {
        const x = PITCH.left + i * segW;
        const brand = ADVERTISING_BOARDS[(i + row * 2) % ADVERTISING_BOARDS.length];
        const flashOn = isGoal && Math.floor(state.simTime * 8 + i) % 2 === 0;

        ctx.fillStyle = flashOn ? '#ffb703' : isGoal ? '#e63946' : brand.bg;
        ctx.fillRect(x + 2, y, segW - 4, boardH);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 2, y, segW - 4, boardH);

        ctx.fillStyle = flashOn ? INK : isGoal ? '#fffdf8' : brand.accent;
        ctx.font = '900 8.5px "Arial Black", "Segoe UI", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isGoal ? 'GOAL!! · TOP BINS' : brand.label, x + segW * 0.5, y + boardH * 0.5 + 0.5);
      }
    }
  }

  function drawCornerFlags(ctx, state) {
    const corners = [
      [PITCH.left, PITCH.top],
      [PITCH.right, PITCH.top],
      [PITCH.right, PITCH.bottom],
      [PITCH.left, PITCH.bottom],
    ];
    const wave = Math.sin(state.simTime * 5.6) * 3.5;

    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 19);
      ctx.stroke();

      ctx.fillStyle = i % 2 === 0 ? '#ffb703' : '#e63946';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 19);
      ctx.lineTo(cx + 14, cy - 15 + wave * 0.45);
      ctx.lineTo(cx, cy - 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  function drawInkedGoal3D(ctx, side, state) {
    const isLeft = side === 'left';
    const xLine = isLeft ? PITCH.left : PITCH.right;
    const dir = isLeft ? -1 : 1;
    const depth = PITCH.goalDepth;
    const goalTop = PITCH.centerY - PITCH.goalWidth * 0.5;
    const goalBot = PITCH.centerY + PITCH.goalWidth * 0.5;
    const backX = xLine + dir * depth;
    const barLift = 21;

    const ripple = state.netRipple[side];
    const bulgeWave = ripple.energy > 0.01 ? Math.sin(state.simTime * 34) * ripple.energy * 12 : 0;

    ctx.save();

    // Soft shaded interior box
    ctx.fillStyle = 'rgba(36, 25, 20, 0.24)';
    ctx.fillRect(isLeft ? backX : xLine, goalTop, depth, PITCH.goalWidth);

    // Inked ground frame
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(xLine, goalTop);
    ctx.lineTo(backX, goalTop);
    ctx.lineTo(backX, goalBot);
    ctx.lineTo(xLine, goalBot);
    ctx.stroke();

    // Hand-inked 3D net mesh
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.72)';
    ctx.lineWidth = 1.4;
    const rows = 9;
    for (let r = 0; r <= rows; r += 1) {
      const ny = goalTop + (PITCH.goalWidth * r) / rows;
      const distImpact = Math.abs(ny - ripple.impactY);
      const localBulge = distImpact < 58 ? bulgeWave * (1 - distImpact / 58) : 0;
      ctx.beginPath();
      ctx.moveTo(xLine, ny - barLift);
      ctx.quadraticCurveTo(
        xLine + dir * depth * 0.55 + dir * localBulge * 0.6,
        ny - barLift * 0.82,
        backX + dir * localBulge,
        ny - barLift * 0.45
      );
      ctx.lineTo(backX + dir * localBulge * 0.7, ny);
      ctx.stroke();
    }

    const cols = 4;
    for (let c = 1; c <= cols; c += 1) {
      const t = c / cols;
      const nx = xLine + dir * depth * t;
      const lift = barLift * (1 - t * 0.55);
      ctx.beginPath();
      ctx.moveTo(nx, goalTop - lift);
      ctx.quadraticCurveTo(nx + dir * bulgeWave * t, ripple.impactY - lift, nx, goalBot - lift);
      ctx.stroke();
    }

    // Back top roof frame (thick ink outline + cream-white bar)
    function inkedPole(drawFn, width = 5.5) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = INK;
      ctx.lineWidth = width + 3.6;
      ctx.beginPath();
      drawFn();
      ctx.stroke();

      ctx.strokeStyle = '#fffdf8';
      ctx.lineWidth = width;
      ctx.beginPath();
      drawFn();
      ctx.stroke();
    }

    inkedPole(() => {
      ctx.moveTo(xLine, goalTop - barLift);
      ctx.lineTo(backX, goalTop - barLift * 0.45);
      ctx.lineTo(backX, goalBot - barLift * 0.45);
      ctx.lineTo(xLine, goalBot - barLift);
    }, 2.8);

    inkedPole(() => {
      ctx.moveTo(backX, goalTop - barLift * 0.45);
      ctx.lineTo(backX, goalTop);
      ctx.moveTo(backX, goalBot - barLift * 0.45);
      ctx.lineTo(backX, goalBot);
    }, 2.4);

    // Bold front goalposts and elevated crossbar
    inkedPole(() => {
      ctx.moveTo(xLine, goalTop);
      ctx.lineTo(xLine, goalTop - barLift);
      ctx.lineTo(xLine, goalBot - barLift);
      ctx.lineTo(xLine, goalBot);
    }, 5);

    ctx.restore();
  }

  function drawInkedRadar(ctx, state) {
    const rw = 136;
    const rh = 62;
    const rx = 426;
    const ry = PITCH.bottom + 27;

    ctx.save();
    // Hard comic offset shadow
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(rx + 3, ry + 3, rw, rh, 7);
    ctx.fill();

    // Cream sticker bezel + thick ink border
    ctx.fillStyle = CREAM;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.roundRect(rx, ry, rw, rh, 7);
    ctx.fill();
    ctx.stroke();

    const pad = 5;
    const mx = rx + pad;
    const my = ry + pad;
    const mw = rw - pad * 2;
    const mh = rh - pad * 2;

    ctx.fillStyle = '#5bb450';
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(mx, my, mw, mh);

    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(mx + mw * 0.5, my);
    ctx.lineTo(mx + mw * 0.5, my + mh);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(mx + mw * 0.5, my + mh * 0.5, 7, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < state.players.length; i += 1) {
      const p = state.players[i];
      const nx = Math.max(0, Math.min(1, (p.x - PITCH.left) / PITCH.width));
      const ny = Math.max(0, Math.min(1, (p.y - PITCH.top) / PITCH.height));
      const px = mx + nx * mw;
      const py = my + ny * mh;
      ctx.fillStyle = p.team === 'home' ? TEAMS.home.kit.crowdPrimary : TEAMS.away.kit.crowdPrimary;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(px, py, p.id === state.activePlayerId ? 3.5 : 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    const bx = mx + Math.max(0, Math.min(1, (state.ball.x - PITCH.left) / PITCH.width)) * mw;
    const by = my + Math.max(0, Math.min(1, (state.ball.y - PITCH.top) / PITCH.height)) * mh;
    ctx.fillStyle = '#ffb703';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  return {
    syncTeamColors() {
      seats = createBeanCrowdSeats();
    },
    renderBackground(ctx, state) {
      ctx.drawImage(staticLayer, 0, 0);
      drawBeanSpectators(ctx, state);
      drawInkedAdBoards(ctx, state);
      drawCornerFlags(ctx, state);
      drawInkedRadar(ctx, state);
    },
    renderGoals(ctx, state) {
      drawInkedGoal3D(ctx, 'left', state);
      drawInkedGoal3D(ctx, 'right', state);
    },
  };
}
