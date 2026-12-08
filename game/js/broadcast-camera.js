// 2.5D broadcast perspective camera projection mapping pitch world (x, y, z) to screen coordinates and back.

import { PITCH, VIEWPORT } from './config.js';

const FAR_Y = 172;
const NEAR_Y = 616;
const FAR_HALF_W = 478;
const NEAR_HALF_W = 566;
const FAR_SCALE = 0.85;
const NEAR_SCALE = 1.07;

function perspProgress(v) {
  // Subtle perspective foreshortening: far half occupies ~46% height, near half ~54%
  const clamped = Math.max(-0.5, Math.min(1.45, v));
  return (clamped * 0.86) / (1 - clamped * 0.14);
}

function inversePerspProgress(p) {
  const clamped = Math.max(-0.5, Math.min(1.45, p));
  return clamped / (0.86 + clamped * 0.14);
}

export function projectPoint(x, y, z = 0) {
  const u = (x - PITCH.centerX) / (PITCH.width * 0.5);
  const v = (y - PITCH.top) / PITCH.height;
  const p = perspProgress(v);
  const halfW = FAR_HALF_W + (NEAR_HALF_W - FAR_HALF_W) * p;
  const scale = FAR_SCALE + (NEAR_SCALE - FAR_SCALE) * p;
  const sx = VIEWPORT.width * 0.5 + u * halfW;
  const sy = FAR_Y + (NEAR_Y - FAR_Y) * p - z * scale * 1.06;
  return { sx, sy, scale, p };
}

export function unprojectScreen(sx, sy) {
  const p = (sy - FAR_Y) / (NEAR_Y - FAR_Y);
  const v = inversePerspProgress(p);
  const halfW = FAR_HALF_W + (NEAR_HALF_W - FAR_HALF_W) * Math.max(-0.5, Math.min(1.45, p));
  const u = (sx - VIEWPORT.width * 0.5) / Math.max(120, halfW);
  return {
    x: PITCH.centerX + u * (PITCH.width * 0.5),
    y: PITCH.top + v * PITCH.height,
  };
}

export function traceProjectedPolyline(ctx, points, closePath = false) {
  if (!points || points.length === 0) return;
  for (let i = 0; i < points.length; i += 1) {
    const pt = projectPoint(points[i].x, points[i].y, points[i].z ?? 0);
    if (i === 0) ctx.moveTo(pt.sx, pt.sy);
    else ctx.lineTo(pt.sx, pt.sy);
  }
  if (closePath) ctx.closePath();
}

export function traceProjectedArc(ctx, cx, cy, radius, startAng, endAng, segments = 32) {
  for (let i = 0; i <= segments; i += 1) {
    const a = startAng + ((endAng - startAng) * i) / segments;
    const pt = projectPoint(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, 0);
    if (i === 0) ctx.moveTo(pt.sx, pt.sy);
    else ctx.lineTo(pt.sx, pt.sy);
  }
}

export const BROADCAST_BOUNDS = {
  farY: FAR_Y,
  nearY: NEAR_Y,
  farHalfW: FAR_HALF_W,
  nearHalfW: NEAR_HALF_W,
};
