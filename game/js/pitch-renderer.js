// Rickstyle 2.5D broadcast diorama stadium renderer: atmospheric sky, tiered stands, corner floodlights, dugouts, photographers, 3D goals, and radar.

import { ADVERTISING_BOARDS, PITCH, TEAMS, VIEWPORT } from './config.js';
import { createSeededRng } from './random.js';
import { BROADCAST_BOUNDS, projectPoint, traceProjectedArc, traceProjectedPolyline } from './broadcast-camera.js';
import { getAtmospherePreset } from './weather-lighting.js';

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
      if (roll < 0.52) shirt = team.crowdPrimary;
      else if (roll < 0.78) shirt = team.crowdAccent;
      else if (roll < 0.91) shirt = '#f4a261';
      seats.push({
        x: x + rng.range(-1.6, 1.6),
        y: yPos + rng.range(-1.0, 1.0),
        shirt,
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.32,
        scarfColor: team.crowdAccent,
        row: rowIndex,
        tier: 'far',
      });
    }
  }

  // Tiered far grandstand flanking the central press box / scoreboard
  for (let r = 0; r < 3; r += 1) {
    const y = 78 + r * 17;
    addRow(156, 424, y, 16, r, 0.88);
    addRow(856, 1124, y, 16, r, 0.12);
  }

  // Bottom stands cleanly flanking the tactical radar between HUD cards
  for (let r = 0; r < 2; r += 1) {
    const y = 664 + r * 18;
    addRow(236, 404, y, 17, r, 0.86);
    addRow(580, 666, y, 17, r, 0.14);
  }

  // Perspective-angled left & right ultras terraces behind goals
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 16; i += 1) {
      const v = i / 15;
      const wy = PITCH.top + 12 + v * (PITCH.height - 24);
      if (Math.abs(wy - PITCH.centerY) < PITCH.goalWidth * 0.5 + 26) continue;
      const lp = projectPoint(PITCH.left - 70 - row * 22, wy, 0);
      const rp = projectPoint(PITCH.right + 70 + row * 22, wy, 0);
      if (lp.sx > 12) {
        seats.push({
          x: lp.sx + rng.range(-1.2, 1.2),
          y: lp.sy + rng.range(-1.2, 1.2),
          shirt: rng.next() < 0.72 ? TEAMS.home.kit.crowdPrimary : TEAMS.home.kit.crowdAccent,
          phase: rng.range(0, Math.PI * 2),
          hasScarf: rng.next() < 0.36,
          scarfColor: TEAMS.home.kit.crowdAccent,
          row,
          tier: 'side',
        });
      }
      if (rp.sx < VIEWPORT.width - 12) {
        seats.push({
          x: rp.sx + rng.range(-1.2, 1.2),
          y: rp.sy + rng.range(-1.2, 1.2),
          shirt: rng.next() < 0.72 ? TEAMS.away.kit.crowdPrimary : TEAMS.away.kit.crowdAccent,
          phase: rng.range(0, Math.PI * 2),
          hasScarf: rng.next() < 0.36,
          scarfColor: TEAMS.away.kit.crowdAccent,
          row,
          tier: 'side',
        });
      }
    }
  }

  return seats;
}

function drawSkyBackdrop(ctx, mode) {
  const skyH = 74;
  const grad = ctx.createLinearGradient(0, 0, 0, skyH);
  if (mode === 'night') {
    grad.addColorStop(0, '#090f24');
    grad.addColorStop(0.55, '#16254c');
    grad.addColorStop(1, '#263b69');
  } else if (mode === 'rain') {
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.6, '#334155');
    grad.addColorStop(1, '#475569');
  } else if (mode === 'daylight') {
    grad.addColorStop(0, '#38bdf8');
    grad.addColorStop(0.65, '#93c5fd');
    grad.addColorStop(1, '#e0f2fe');
  } else {
    // Signature Golden Hour sunset sky!
    grad.addColorStop(0, '#302b5e');
    grad.addColorStop(0.38, '#8d4365');
    grad.addColorStop(0.72, '#e88255');
    grad.addColorStop(1, '#ffd584');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEWPORT.width, skyH);

  // Subtle stylized sky details (stars at night, warm sunset sun/clouds in golden hour)
  const rng = createSeededRng(7711);
  if (mode === 'night') {
    ctx.fillStyle = 'rgba(255, 253, 240, 0.72)';
    for (let i = 0; i < 42; i += 1) {
      const sx = rng.range(20, VIEWPORT.width - 20);
      const sy = rng.range(6, 46);
      const r = rng.range(0.7, 1.6);
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (mode === 'golden') {
    // Glowing low sun peeking above the left-center roof horizon
    const sunGrad = ctx.createRadialGradient(310, 56, 8, 310, 56, 130);
    sunGrad.addColorStop(0, 'rgba(255, 248, 210, 0.85)');
    sunGrad.addColorStop(0.35, 'rgba(255, 198, 112, 0.42)');
    sunGrad.addColorStop(1, 'rgba(255, 160, 90, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(140, 0, 340, skyH);

    // Inked wispy sunset clouds
    ctx.fillStyle = 'rgba(255, 232, 190, 0.34)';
    for (const [cx, cy, cw] of [
      [210, 26, 95],
      [980, 22, 110],
      [1130, 36, 80],
    ]) {
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, 11, 6);
      ctx.fill();
    }
  } else if (mode === 'daylight') {
    ctx.fillStyle = 'rgba(255, 253, 248, 0.75)';
    for (const [cx, cy, cw] of [
      [180, 20, 90],
      [340, 32, 72],
      [960, 18, 105],
      [1120, 30, 75],
    ]) {
      ctx.beginPath();
      ctx.roundRect(cx, cy, cw, 12, 6);
      ctx.fill();
    }
  }
}

function drawFloodlightTower(ctx, baseX, baseY, leanDir, preset) {
  ctx.save();
  const topX = baseX + leanDir * 24;
  const topY = 14;

  // Steel lattice tower legs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(baseX - 10, baseY);
  ctx.lineTo(topX - 4, topY + 12);
  ctx.moveTo(baseX + 10, baseY);
  ctx.lineTo(topX + 4, topY + 12);
  ctx.stroke();

  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Cross-bracing rungs
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  for (let i = 1; i <= 4; i += 1) {
    const t = i / 5;
    const y = baseY + (topY + 12 - baseY) * t;
    const xL = baseX - 10 + (topX - 4 - (baseX - 10)) * t;
    const xR = baseX + 10 + (topX + 4 - (baseX + 10)) * t;
    ctx.beginPath();
    ctx.moveTo(xL, y);
    ctx.lineTo(xR, y);
    ctx.stroke();
  }

  // Light head panel housing
  const headW = 42;
  const headH = 18;
  ctx.translate(topX, topY + 8);
  ctx.rotate(leanDir * 0.16);
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(-headW * 0.5, -headH * 0.5, headW, headH, 4);
  ctx.fill();
  ctx.stroke();

  // 2x4 glowing halogen bulbs
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 4; c += 1) {
      const bx = -13.5 + c * 9;
      const by = -3.8 + r * 7.6;
      ctx.fillStyle = preset.floodlightsOn ? preset.floodlightCore : '#cbd5e1';
      ctx.beginPath();
      ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Warm bulb halo bloom when floodlights are active
  if (preset.floodlightsOn) {
    const bloom = ctx.createRadialGradient(0, 0, 4, 0, 0, 48);
    bloom.addColorStop(0, preset.floodlightColor);
    bloom.addColorStop(1, 'rgba(255, 240, 200, 0)');
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, 0, 48, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function buildHandInkedStadiumLayer(mode) {
  const preset = getAtmospherePreset({ mode });
  const offscreen = document.createElement('canvas');
  offscreen.width = VIEWPORT.width;
  offscreen.height = VIEWPORT.height;
  const ctx = offscreen.getContext('2d');

  // 1. Atmospheric sky strip at the top horizon
  drawSkyBackdrop(ctx, mode);

  // 2. Main stadium masonry & tiered grandstand bowl backdrop
  ctx.fillStyle = preset.standsBg;
  ctx.fillRect(0, 62, VIEWPORT.width, VIEWPORT.height - 62);

  // Architectural roof fascia along the far grandstand
  ctx.fillStyle = preset.pressBox;
  ctx.fillRect(108, 42, VIEWPORT.width - 216, 22);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(108, 42, VIEWPORT.width - 216, 22);

  // Roof support trusses
  ctx.strokeStyle = 'rgba(36, 25, 20, 0.35)';
  ctx.lineWidth = 2;
  for (let tx = 148; tx <= VIEWPORT.width - 148; tx += 64) {
    ctx.beginPath();
    ctx.moveTo(tx, 42);
    ctx.lineTo(tx, 64);
    ctx.stroke();
  }

  // Far grandstand tiered concrete terrace steps
  ctx.fillStyle = preset.standsWall;
  ctx.fillRect(132, 64, VIEWPORT.width - 264, 72);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(132, 64, VIEWPORT.width - 264, 72);

  ctx.strokeStyle = 'rgba(36, 25, 20, 0.28)';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 3; r += 1) {
    ctx.beginPath();
    ctx.moveTo(132, 85 + r * 17);
    ctx.lineTo(VIEWPORT.width - 132, 85 + r * 17);
    ctx.stroke();
  }

  // Central inked Press Gantry behind Scoreboard
  ctx.fillStyle = preset.pressBox;
  ctx.fillRect(434, 24, 412, 110);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.strokeRect(434, 24, 412, 110);

  // Subtle architectural crosshatching on upper masonry
  ctx.strokeStyle = 'rgba(36, 25, 20, 0.08)';
  ctx.lineWidth = 1;
  for (let hx = 132; hx < VIEWPORT.width - 132; hx += 18) {
    ctx.beginPath();
    ctx.moveTo(hx, 64);
    ctx.lineTo(hx + 24, 134);
    ctx.stroke();
  }

  // 3. Architectural angled side-stand concrete terraces framing left & right wings
  const leftStandOuterTL = { sx: 6, sy: 152 };
  const leftStandInnerTL = projectPoint(PITCH.left - 60, PITCH.top - 22, 0);
  const leftStandInnerBL = projectPoint(PITCH.left - 60, PITCH.bottom + 20, 0);
  const leftStandOuterBL = { sx: 6, sy: 634 };
  ctx.fillStyle = preset.standsWall;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(leftStandOuterTL.sx, leftStandOuterTL.sy);
  ctx.lineTo(leftStandInnerTL.sx, leftStandInnerTL.sy);
  ctx.lineTo(leftStandInnerBL.sx, leftStandInnerBL.sy);
  ctx.lineTo(leftStandOuterBL.sx, leftStandOuterBL.sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const rightStandOuterTR = { sx: VIEWPORT.width - 6, sy: 152 };
  const rightStandInnerTR = projectPoint(PITCH.right + 60, PITCH.top - 22, 0);
  const rightStandInnerBR = projectPoint(PITCH.right + 60, PITCH.bottom + 20, 0);
  const rightStandOuterBR = { sx: VIEWPORT.width - 6, sy: 634 };
  ctx.beginPath();
  ctx.moveTo(rightStandInnerTR.sx, rightStandInnerTR.sy);
  ctx.lineTo(rightStandOuterTR.sx, rightStandOuterTR.sy);
  ctx.lineTo(rightStandOuterBR.sx, rightStandOuterBR.sy);
  ctx.lineTo(rightStandInnerBR.sx, rightStandInnerBR.sy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Perspective-projected green stadium bowl apron
  const apronTL = projectPoint(PITCH.left - 58, PITCH.top - 26, 0);
  const apronTR = projectPoint(PITCH.right + 58, PITCH.top - 26, 0);
  const apronBR = projectPoint(PITCH.right + 58, PITCH.bottom + 24, 0);
  const apronBL = projectPoint(PITCH.left - 58, PITCH.bottom + 24, 0);

  ctx.fillStyle = preset.apronGreen;
  ctx.beginPath();
  ctx.moveTo(apronTL.sx, apronTL.sy);
  ctx.lineTo(apronTR.sx, apronTR.sy);
  ctx.lineTo(apronBR.sx, apronBR.sy);
  ctx.lineTo(apronBL.sx, apronBL.sy);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // 4. 2.5D Perspective foreshortened mowed turf stripes (12 crisp converging trapezoids!)
  const stripeCount = 12;
  const stripeW = PITCH.width / stripeCount;
  for (let i = 0; i < stripeCount; i += 1) {
    const x0 = PITCH.left + i * stripeW;
    const x1 = x0 + stripeW + 0.6;
    const pTL = projectPoint(x0, PITCH.top, 0);
    const pTR = projectPoint(x1, PITCH.top, 0);
    const pBR = projectPoint(x1, PITCH.bottom, 0);
    const pBL = projectPoint(x0, PITCH.bottom, 0);
    ctx.fillStyle = i % 2 === 0 ? preset.grassLight : preset.grassDark;
    ctx.beginPath();
    ctx.moveTo(pTL.sx, pTL.sy);
    ctx.lineTo(pTR.sx, pTR.sy);
    ctx.lineTo(pBR.sx, pBR.sy);
    ctx.lineTo(pBL.sx, pBL.sy);
    ctx.closePath();
    ctx.fill();
  }

  // Cross-mow horizontal bands in perspective
  const bandCount = 6;
  const bandH = PITCH.height / bandCount;
  for (let j = 0; j < bandCount; j += 1) {
    if (j % 2 !== 0) continue;
    const y0 = PITCH.top + j * bandH;
    const y1 = y0 + bandH;
    const pTL = projectPoint(PITCH.left, y0, 0);
    const pTR = projectPoint(PITCH.right, y0, 0);
    const pBR = projectPoint(PITCH.right, y1, 0);
    const pBL = projectPoint(PITCH.left, y1, 0);
    ctx.fillStyle = 'rgba(255, 252, 220, 0.05)';
    ctx.beginPath();
    ctx.moveTo(pTL.sx, pTL.sy);
    ctx.lineTo(pTR.sx, pTR.sy);
    ctx.lineTo(pBR.sx, pBR.sy);
    ctx.lineTo(pBL.sx, pBL.sy);
    ctx.closePath();
    ctx.fill();
  }

  // Hand-drawn ink grass tufts across the perspective turf
  const tuftRng = createSeededRng(4242);
  ctx.strokeStyle = 'rgba(36, 25, 20, 0.14)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 90; i += 1) {
    const gx = tuftRng.range(PITCH.left + 14, PITCH.right - 14);
    const gy = tuftRng.range(PITCH.top + 14, PITCH.bottom - 14);
    const pt = projectPoint(gx, gy, 0);
    ctx.beginPath();
    ctx.moveTo(pt.sx, pt.sy);
    ctx.lineTo(pt.sx - 2.3 * pt.scale, pt.sy - 4.2 * pt.scale);
    ctx.moveTo(pt.sx, pt.sy);
    ctx.lineTo(pt.sx + 2.3 * pt.scale, pt.sy - 3.8 * pt.scale);
    ctx.stroke();
  }

  // Subtle worn clay patina inside both goal mouths
  for (const gx of [PITCH.left + 20, PITCH.right - 20]) {
    const pt = projectPoint(gx, PITCH.centerY, 0);
    const wear = ctx.createRadialGradient(pt.sx, pt.sy, 5, pt.sx, pt.sy, 44);
    wear.addColorStop(0, 'rgba(186, 152, 92, 0.34)');
    wear.addColorStop(1, 'rgba(186, 152, 92, 0)');
    ctx.fillStyle = wear;
    ctx.beginPath();
    ctx.ellipse(pt.sx, pt.sy, 42, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Ambient directional lighting gradient across the turf bowl
  const bowlGrad = ctx.createRadialGradient(
    VIEWPORT.width * 0.46,
    BROADCAST_BOUNDS.farY + 120,
    70,
    VIEWPORT.width * 0.5,
    390,
    660
  );
  bowlGrad.addColorStop(0, preset.sunTint);
  bowlGrad.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
  bowlGrad.addColorStop(1, preset.shadowTint);
  ctx.fillStyle = bowlGrad;
  ctx.beginPath();
  ctx.moveTo(apronTL.sx, apronTL.sy);
  ctx.lineTo(apronTR.sx, apronTR.sy);
  ctx.lineTo(apronBR.sx, apronBR.sy);
  ctx.lineTo(apronBL.sx, apronBL.sy);
  ctx.closePath();
  ctx.fill();

  // 5. Crisp 2.5D perspective chalk pitch markings with hand-inked under-stroke
  function strokeChalk(drawPath) {
    ctx.strokeStyle = 'rgba(36, 25, 20, 0.38)';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    drawPath();
    ctx.stroke();

    ctx.strokeStyle = '#fffdf8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    drawPath();
    ctx.stroke();
  }

  // Outer pitch rectangle + halfway line
  strokeChalk(() => {
    traceProjectedPolyline(
      ctx,
      [
        { x: PITCH.left, y: PITCH.top },
        { x: PITCH.right, y: PITCH.top },
        { x: PITCH.right, y: PITCH.bottom },
        { x: PITCH.left, y: PITCH.bottom },
      ],
      true
    );
    traceProjectedPolyline(ctx, [
      { x: PITCH.centerX, y: PITCH.top },
      { x: PITCH.centerX, y: PITCH.bottom },
    ]);
  });

  // Perspective center circle
  strokeChalk(() => {
    traceProjectedArc(ctx, PITCH.centerX, PITCH.centerY, PITCH.centerCircleRadius, 0, Math.PI * 2, 48);
  });

  const penTop = PITCH.centerY - PITCH.penaltyBoxHeight * 0.5;
  const penBot = PITCH.centerY + PITCH.penaltyBoxHeight * 0.5;
  const goalBoxTop = PITCH.centerY - PITCH.goalBoxHeight * 0.5;
  const goalBoxBot = PITCH.centerY + PITCH.goalBoxHeight * 0.5;
  const arcRadius = 70;
  const dxArc = PITCH.penaltyBoxWidth - PITCH.penaltySpotOffset;
  const arcHalfAngle = Math.acos(dxArc / arcRadius);

  // Left & Right penalty boxes + 6-yard goal boxes
  strokeChalk(() => {
    traceProjectedPolyline(
      ctx,
      [
        { x: PITCH.left, y: penTop },
        { x: PITCH.left + PITCH.penaltyBoxWidth, y: penTop },
        { x: PITCH.left + PITCH.penaltyBoxWidth, y: penBot },
        { x: PITCH.left, y: penBot },
      ],
      false
    );
    traceProjectedPolyline(
      ctx,
      [
        { x: PITCH.left, y: goalBoxTop },
        { x: PITCH.left + PITCH.goalBoxWidth, y: goalBoxTop },
        { x: PITCH.left + PITCH.goalBoxWidth, y: goalBoxBot },
        { x: PITCH.left, y: goalBoxBot },
      ],
      false
    );
    traceProjectedPolyline(
      ctx,
      [
        { x: PITCH.right, y: penTop },
        { x: PITCH.right - PITCH.penaltyBoxWidth, y: penTop },
        { x: PITCH.right - PITCH.penaltyBoxWidth, y: penBot },
        { x: PITCH.right, y: penBot },
      ],
      false
    );
    traceProjectedPolyline(
      ctx,
      [
        { x: PITCH.right, y: goalBoxTop },
        { x: PITCH.right - PITCH.goalBoxWidth, y: goalBoxTop },
        { x: PITCH.right - PITCH.goalBoxWidth, y: goalBoxBot },
        { x: PITCH.right, y: goalBoxBot },
      ],
      false
    );
  });

  // Penalty D-arcs
  strokeChalk(() => {
    traceProjectedArc(ctx, PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, arcRadius, -arcHalfAngle, arcHalfAngle, 20);
  });
  strokeChalk(() => {
    traceProjectedArc(
      ctx,
      PITCH.right - PITCH.penaltySpotOffset,
      PITCH.centerY,
      arcRadius,
      Math.PI - arcHalfAngle,
      Math.PI + arcHalfAngle,
      20
    );
  });

  // Corner arcs
  const cr = PITCH.cornerArcRadius;
  strokeChalk(() => traceProjectedArc(ctx, PITCH.left, PITCH.top, cr, 0, Math.PI * 0.5, 10));
  strokeChalk(() => traceProjectedArc(ctx, PITCH.right, PITCH.top, cr, Math.PI * 0.5, Math.PI, 10));
  strokeChalk(() => traceProjectedArc(ctx, PITCH.right, PITCH.bottom, cr, Math.PI, Math.PI * 1.5, 10));
  strokeChalk(() => traceProjectedArc(ctx, PITCH.left, PITCH.bottom, cr, Math.PI * 1.5, Math.PI * 2, 10));

  // Center spot & penalty spots
  for (const [sx, sy, sr] of [
    [PITCH.centerX, PITCH.centerY, 5],
    [PITCH.left + PITCH.penaltySpotOffset, PITCH.centerY, 4],
    [PITCH.right - PITCH.penaltySpotOffset, PITCH.centerY, 4],
  ]) {
    const pt = projectPoint(sx, sy, 0);
    ctx.fillStyle = '#fffdf8';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(pt.sx, pt.sy, sr * pt.scale, sr * pt.scale * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 6. Towering Corner Floodlight Stanchions at far-left & far-right stadium corners!
  drawFloodlightTower(ctx, 118, 152, -1, preset);
  drawFloodlightTower(ctx, VIEWPORT.width - 118, 152, 1, preset);

  return offscreen;
}

export function createPitchRenderer() {
  const layerCache = {};
  let seats = createBeanCrowdSeats();

  function getStaticLayer(mode) {
    const key = mode || 'golden';
    if (!layerCache[key]) {
      layerCache[key] = buildHandInkedStadiumLayer(key);
    }
    return layerCache[key];
  }

  function drawWavingFlags(ctx, state) {
    const t = state.simTime;
    const exc = state.crowdExcitement;
    const isGoal = state.phase === 'goal_celebration';
    const windBias = (state.weather?.windX ?? 10) * 0.14;
    const speed = isGoal ? 12.5 : 4.6 + exc * 3.5;

    const hk = TEAMS.home.kit;
    const ak = TEAMS.away.kit;
    const flags = [
      { x: 204, y: 76, primary: hk.crowdPrimary, accent: hk.crowdAccent, dir: 1 },
      { x: 374, y: 76, primary: hk.crowdPrimary, accent: hk.crowdAccent, dir: 1 },
      { x: 910, y: 76, primary: ak.crowdPrimary, accent: ak.crowdAccent, dir: -1 },
      { x: 1076, y: 76, primary: ak.crowdPrimary, accent: ak.crowdAccent, dir: -1 },
    ];

    for (let i = 0; i < flags.length; i += 1) {
      const f = flags[i];
      const sway = Math.sin(t * speed + i * 1.7) * (isGoal ? 9 : 4.5) + windBias;
      const poleTopX = f.x + sway * 0.35;
      const poleTopY = f.y - (isGoal ? 20 : 15);

      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y + 6);
      ctx.lineTo(poleTopX, poleTopY);
      ctx.stroke();

      const tipX = poleTopX + f.dir * 25;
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

  function drawTeamDugouts(ctx, state) {
    const isGoal = state.phase === 'goal_celebration';
    const dugouts = [
      { x: 462, y: 138, kit: TEAMS.home.kit, label: TEAMS.home.code },
      { x: 742, y: 138, kit: TEAMS.away.kit, label: TEAMS.away.code },
    ];

    for (let d = 0; d < dugouts.length; d += 1) {
      const dg = dugouts[d];
      // Dugout shelter bench
      ctx.fillStyle = 'rgba(30, 41, 59, 0.82)';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(dg.x, dg.y - 16, 76, 18, 4);
      ctx.fill();
      ctx.stroke();

      // Shelter roof accent bar
      ctx.fillStyle = dg.kit.crowdPrimary;
      ctx.fillRect(dg.x + 2, dg.y - 16, 72, 4.5);

      // 3 miniature bean-head subs + animated coach jumping on goals!
      for (let s = 0; s < 3; s += 1) {
        const sx = dg.x + 16 + s * 22;
        const hop = isGoal ? Math.abs(Math.sin(state.simTime * 13 + s + d * 2)) * 5 : 0;
        const sy = dg.y - 5 - hop;

        ctx.fillStyle = s === 0 ? '#334155' : dg.kit.jersey;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(sx, sy + 2.5, 5, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#fffdf8';
        ctx.beginPath();
        ctx.ellipse(sx, sy - 2.2, 3.8, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  function drawPhotographers(ctx, state) {
    const spots = [
      { wx: PITCH.left - 34, wy: PITCH.top + 52, dir: 1 },
      { wx: PITCH.left - 34, wy: PITCH.bottom - 52, dir: 1 },
      { wx: PITCH.right + 34, wy: PITCH.top + 52, dir: -1 },
      { wx: PITCH.right + 34, wy: PITCH.bottom - 52, dir: -1 },
    ];
    for (let i = 0; i < spots.length; i += 1) {
      const sp = spots[i];
      const pt = projectPoint(sp.wx, sp.wy, 0);
      ctx.save();
      ctx.translate(pt.sx, pt.sy);
      // Bean-head photographer + camera lens
      ctx.fillStyle = '#334155';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 2, 5.5, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fffdf8';
      ctx.beginPath();
      ctx.ellipse(0, -4, 4.4, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inked DSLR camera pointing onto pitch
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sp.dir > 0 ? 3 : -10, -4.5, 7, 4.8);
      ctx.strokeRect(sp.dir > 0 ? 3 : -10, -4.5, 7, 4.8);
      ctx.restore();
    }
  }

  function drawBeanSpectators(ctx, state) {
    const t = state.simTime;
    const exc = state.crowdExcitement;
    const isGoal = state.phase === 'goal_celebration';

    for (let i = 0; i < seats.length; i += 1) {
      const s = seats[i];
      // Mexican stadium wave ripples horizontally across the far stand on goals!
      const wavePhase = isGoal ? Math.max(0, Math.sin(t * 7.5 - s.x * 0.014)) * 7.5 : 0;
      const jumpAmp = isGoal ? 5.2 : 0.7 + exc * 2.5;
      const jumpFreq = isGoal ? 12.5 : 3.5 + exc * 3.4;
      const bob = Math.abs(Math.sin(t * jumpFreq + s.phase)) * jumpAmp + wavePhase;
      const sy = s.y - bob;

      // Inked pill torso
      ctx.fillStyle = s.shirt;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(s.x, sy + 4.2, 5.8, 4.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (isGoal || (exc > 0.62 && i % 3 === 0)) {
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(s.x - 4.2, sy + 1.8);
        ctx.lineTo(s.x - 7, sy - 4.5);
        ctx.moveTo(s.x + 4.2, sy + 1.8);
        ctx.lineTo(s.x + 7, sy - 4.5);
        ctx.stroke();
      }

      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(s.x, sy - 1.5, 4.3, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = INK;
      ctx.fillRect(s.x - 1.9, sy - 2.3, 1.2, 1.7);
      ctx.fillRect(s.x + 0.7, sy - 2.3, 1.2, 1.7);

      if (s.hasScarf && (isGoal || exc > 0.5)) {
        const wave = Math.sin(t * 14 + s.phase) * 5;
        ctx.strokeStyle = INK;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(s.x - 5.5, sy - 5.2);
        ctx.lineTo(s.x + 5.5, sy - 8 + wave * 0.35);
        ctx.stroke();
        ctx.strokeStyle = s.scarfColor;
        ctx.lineWidth = 1.9;
        ctx.stroke();
      }
    }

    drawWavingFlags(ctx, state);
  }

  function drawInkedAdBoards(ctx, state) {
    const isGoal = state.phase === 'goal_celebration';
    const segCount = 8;
    const segW = PITCH.width / segCount;

    // Far touchline LED boards projected cleanly along the top edge
    const farY = PITCH.top - 12;
    const nearY = PITCH.bottom + 9;
    const rows = [
      { wy: farY, h: 13 },
      { wy: nearY, h: 15 },
    ];

    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let i = 0; i < segCount; i += 1) {
        const wx0 = PITCH.left + i * segW + 3;
        const wx1 = PITCH.left + (i + 1) * segW - 3;
        const p0 = projectPoint(wx0, row.wy, 0);
        const p1 = projectPoint(wx1, row.wy, 0);
        const w = p1.sx - p0.sx;
        const y = p0.sy - row.h * 0.5;
        const brand = ADVERTISING_BOARDS[(i + r * 2) % ADVERTISING_BOARDS.length];
        const flashOn = isGoal && Math.floor(state.simTime * 8 + i) % 2 === 0;

        ctx.fillStyle = flashOn ? '#ffb703' : isGoal ? '#e63946' : brand.bg;
        ctx.fillRect(p0.sx, y, w, row.h);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 2;
        ctx.strokeRect(p0.sx, y, w, row.h);

        ctx.fillStyle = flashOn ? INK : isGoal ? '#fffdf8' : brand.accent;
        ctx.font = `900 ${r === 0 ? 7.8 : 8.5}px "Arial Black", "Segoe UI", system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isGoal ? 'GOAL!! · TOP BINS' : brand.label, p0.sx + w * 0.5, y + row.h * 0.5 + 0.5);
      }
    }
  }

  function drawTurfSkidMarks(ctx, state) {
    const marks = state.weather?.skidMarks;
    if (!marks || marks.length === 0) return;
    ctx.save();
    for (let i = 0; i < marks.length; i += 1) {
      const m = marks[i];
      const p0 = projectPoint(m.x, m.y, 0);
      const p1 = projectPoint(m.x + Math.cos(m.angle) * m.len, m.y + Math.sin(m.angle) * m.len, 0);
      ctx.strokeStyle = `rgba(68, 52, 34, ${m.alpha})`;
      ctx.lineWidth = 4.2 * p0.scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawCornerFlags(ctx, state) {
    const corners = [
      [PITCH.left, PITCH.top],
      [PITCH.right, PITCH.top],
      [PITCH.right, PITCH.bottom],
      [PITCH.left, PITCH.bottom],
    ];
    const windDir = (state.weather?.windX ?? 10) >= 0 ? 1 : -1;
    const windAmp = Math.min(1.6, Math.max(0.6, (state.weather?.windSpeedKmh ?? 10) / 12));
    const wave = Math.sin(state.simTime * (5 + windAmp * 3)) * 3.2 * windAmp;

    for (let i = 0; i < corners.length; i += 1) {
      const [cx, cy] = corners[i];
      const base = projectPoint(cx, cy, 0);
      const poleH = 21 * base.scale;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(base.sx, base.sy);
      ctx.lineTo(base.sx, base.sy - poleH);
      ctx.stroke();

      ctx.fillStyle = i % 2 === 0 ? '#ffb703' : '#e63946';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(base.sx, base.sy - poleH);
      ctx.lineTo(base.sx + windDir * 14 * base.scale, base.sy - poleH + 4 + wave * 0.45);
      ctx.lineTo(base.sx, base.sy - poleH + 10);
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
    const barZ = PITCH.goalHeight * 0.62;
    const backTopZ = barZ * 0.72;

    const fT0 = projectPoint(xLine, goalTop, 0);
    const fB0 = projectPoint(xLine, goalBot, 0);
    const fT1 = projectPoint(xLine, goalTop, barZ);
    const fB1 = projectPoint(xLine, goalBot, barZ);

    const bT0 = projectPoint(backX, goalTop, 0);
    const bB0 = projectPoint(backX, goalBot, 0);
    const bT1 = projectPoint(backX, goalTop, backTopZ);
    const bB1 = projectPoint(backX, goalBot, backTopZ);

    const ripple = state.netRipple[side];
    const bulgeWave = ripple.energy > 0.01 ? Math.sin(state.simTime * 34) * ripple.energy * 14 : 0;

    ctx.save();

    // Soft shaded interior ground pocket
    ctx.fillStyle = 'rgba(20, 16, 14, 0.28)';
    ctx.beginPath();
    ctx.moveTo(fT0.sx, fT0.sy);
    ctx.lineTo(bT0.sx, bT0.sy);
    ctx.lineTo(bB0.sx, bB0.sy);
    ctx.lineTo(fB0.sx, fB0.sy);
    ctx.closePath();
    ctx.fill();

    // Inked ground frame
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(fT0.sx, fT0.sy);
    ctx.lineTo(bT0.sx, bT0.sy);
    ctx.lineTo(bB0.sx, bB0.sy);
    ctx.lineTo(fB0.sx, fB0.sy);
    ctx.stroke();

    // 3D perspective net mesh with live impact bulge (crisp & slightly translucent so diving keepers pop cleanly!)
    ctx.strokeStyle = 'rgba(255, 253, 248, 0.56)';
    ctx.lineWidth = 1.25;
    const rows = 9;
    for (let r = 0; r <= rows; r += 1) {
      const frac = r / rows;
      const wy = goalTop + PITCH.goalWidth * frac;
      const distImpact = Math.abs(wy - ripple.impactY);
      const localBulge = distImpact < 62 ? bulgeWave * (1 - distImpact / 62) : 0;
      const pFrontTop = projectPoint(xLine, wy, barZ);
      const pMidTop = projectPoint(xLine + dir * depth * 0.52 + dir * localBulge * 0.55, wy, barZ * 0.9);
      const pBackTop = projectPoint(backX + dir * localBulge, wy, backTopZ);
      const pBackBot = projectPoint(backX + dir * localBulge * 0.7, wy, 0);

      ctx.beginPath();
      ctx.moveTo(pFrontTop.sx, pFrontTop.sy);
      ctx.quadraticCurveTo(pMidTop.sx, pMidTop.sy, pBackTop.sx, pBackTop.sy);
      ctx.lineTo(pBackBot.sx, pBackBot.sy);
      ctx.stroke();
    }

    const cols = 4;
    for (let c = 1; c <= cols; c += 1) {
      const t = c / cols;
      const wx = xLine + dir * depth * t;
      const wz = barZ * (1 - t * 0.28);
      const pTop = projectPoint(wx, goalTop, wz);
      const pMid = projectPoint(wx + dir * bulgeWave * t, ripple.impactY, wz);
      const pBot = projectPoint(wx, goalBot, wz);
      ctx.beginPath();
      ctx.moveTo(pTop.sx, pTop.sy);
      ctx.quadraticCurveTo(pMid.sx, pMid.sy, pBot.sx, pBot.sy);
      ctx.stroke();
    }

    function inkedPole(drawFn, width = 5.2) {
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

    // Back roof supports
    inkedPole(() => {
      ctx.moveTo(fT1.sx, fT1.sy);
      ctx.lineTo(bT1.sx, bT1.sy);
      ctx.lineTo(bB1.sx, bB1.sy);
      ctx.lineTo(fB1.sx, fB1.sy);
    }, 2.8);

    inkedPole(() => {
      ctx.moveTo(bT1.sx, bT1.sy);
      ctx.lineTo(bT0.sx, bT0.sy);
      ctx.moveTo(bB1.sx, bB1.sy);
      ctx.lineTo(bB0.sx, bB0.sy);
    }, 2.4);

    // Bold front goalposts & elevated crossbar
    inkedPole(() => {
      ctx.moveTo(fT0.sx, fT0.sy);
      ctx.lineTo(fT1.sx, fT1.sy);
      ctx.lineTo(fB1.sx, fB1.sy);
      ctx.lineTo(fB0.sx, fB0.sy);
    }, 5.2);

    ctx.restore();
  }

  function drawInkedRadar(ctx, state) {
    const rw = 142;
    const rh = 62;
    const rx = 422;
    const ry = 648;

    ctx.save();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(rx + 3, ry + 3, rw, rh, 7);
    ctx.fill();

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

    const preset = getAtmospherePreset(state.weather);
    ctx.fillStyle = preset.grassLight;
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
    ctx.arc(bx, by, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function renderAtmosphereForeground(ctx, state) {
    const weather = state.weather;
    if (!weather) return;
    const preset = getAtmospherePreset(weather);

    ctx.save();

    // 1. Volumetric stadium floodlight cones from the 4 corners!
    if (preset.floodlightsOn) {
      const cones = [
        { ox: 100, oy: 22, tx: 480, ty: 380, spread: 210 },
        { ox: VIEWPORT.width - 100, oy: 22, tx: VIEWPORT.width - 480, ty: 380, spread: 210 },
      ];
      for (let i = 0; i < cones.length; i += 1) {
        const c = cones[i];
        const grad = ctx.createLinearGradient(c.ox, c.oy, c.tx, c.ty);
        grad.addColorStop(0, preset.floodlightColor);
        grad.addColorStop(0.55, weather.mode === 'night' ? 'rgba(210, 236, 255, 0.08)' : 'rgba(255, 224, 150, 0.06)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(c.ox - 16, c.oy);
        ctx.lineTo(c.ox + 16, c.oy);
        ctx.lineTo(c.tx + c.spread, c.ty + 150);
        ctx.lineTo(c.tx - c.spread, c.ty + 150);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 2. Golden Hour floating warm dust motes
    if (weather.mode === 'golden') {
      ctx.fillStyle = 'rgba(255, 236, 170, 0.42)';
      for (let i = 0; i < weather.motes.length; i += 1) {
        const m = weather.motes[i];
        const pt = projectPoint(m.x, m.y, 18);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 3. Storm Rain slanted droplets & turf puddle splash ripples
    if (weather.mode === 'rain') {
      ctx.strokeStyle = 'rgba(210, 238, 255, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < weather.droplets.length; i += 1) {
        const d = weather.droplets[i];
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 4, d.y + d.len);
      }
      ctx.stroke();

      for (let i = 0; i < weather.puddles.length; i += 1) {
        const pd = weather.puddles[i];
        const pt = projectPoint(pd.x, pd.y, 0);
        const alpha = (pd.life / pd.maxLife) * 0.45;
        ctx.strokeStyle = `rgba(224, 242, 254, ${alpha.toFixed(2)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(pt.sx, pt.sy, pd.r, pd.r * 0.55, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 4. Crisp Hand-Inked 4-Point Comic Star Photographer Camera Flashes (never blurry blobs!)
    for (let i = 0; i < weather.cameraFlashes.length; i += 1) {
      const fl = weather.cameraFlashes[i];
      const pt = projectPoint(fl.x, fl.y, 8);
      const a = Math.max(0, Math.min(1, fl.life / fl.maxLife));
      const spikeR = fl.radius * (0.7 + a * 0.55);
      const innerR = spikeR * 0.24;

      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(pt.sx, pt.sy);
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = INK;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < 8; k += 1) {
        const rad = k % 2 === 0 ? spikeR : innerR;
        const ang = (k * Math.PI) / 4;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Warm golden lens sparkle core
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(0, 0, innerR * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 5. Instant Replay 0.45x Broadcast Frame Overlay
    if (state.isReplayFrame) {
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 4;
      const m = 18;
      const len = 34;
      ctx.beginPath();
      // 4 viewfinder corner brackets
      ctx.moveTo(m, m + len);
      ctx.lineTo(m, m);
      ctx.lineTo(m + len, m);
      ctx.moveTo(VIEWPORT.width - m - len, m);
      ctx.lineTo(VIEWPORT.width - m, m);
      ctx.lineTo(VIEWPORT.width - m, m + len);
      ctx.moveTo(m, VIEWPORT.height - m - len);
      ctx.lineTo(m, VIEWPORT.height - m);
      ctx.lineTo(m + len, VIEWPORT.height - m);
      ctx.moveTo(VIEWPORT.width - m - len, VIEWPORT.height - m);
      ctx.lineTo(VIEWPORT.width - m, VIEWPORT.height - m);
      ctx.lineTo(VIEWPORT.width - m, VIEWPORT.height - m - len);
      ctx.stroke();

      // Top-left REPLAY pill
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.roundRect(30, 26, 224, 32, 8);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(48, 42, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffdf8';
      ctx.font = '900 12px "Arial Black", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('INSTANT REPLAY · 0.45X', 62, 42.5);
    }

    ctx.restore();
  }

  return {
    syncTeamColors() {
      seats = createBeanCrowdSeats();
    },
    renderBackground(ctx, state) {
      const mode = state.weather?.mode ?? 'golden';
      ctx.drawImage(getStaticLayer(mode), 0, 0);
      drawBeanSpectators(ctx, state);
      drawTeamDugouts(ctx, state);
      drawPhotographers(ctx, state);
      drawInkedAdBoards(ctx, state);
      drawTurfSkidMarks(ctx, state);
      drawCornerFlags(ctx, state);
      drawInkedRadar(ctx, state);
    },
    renderGoals(ctx, state) {
      drawInkedGoal3D(ctx, 'left', state);
      drawInkedGoal3D(ctx, 'right', state);
    },
    renderAtmosphereForeground,
  };
}
