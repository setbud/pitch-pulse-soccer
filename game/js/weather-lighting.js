// Dynamic stadium atmospheres (Golden Hour, Floodlight Night, Daylight, Storm Rain), wind vectors, rain droplets, skid marks, and camera flashes.

import { PITCH, VIEWPORT } from './config.js';
import { createSeededRng } from './random.js';

export const ATMOSPHERES = {
  golden: {
    id: 'golden',
    label: 'GOLDEN HOUR',
    standsBg: '#c9a679',
    standsWall: '#b2875a',
    pressBox: '#9c7149',
    apronGreen: '#33753b',
    grassLight: '#59b14c',
    grassDark: '#4d9f43',
    sunTint: 'rgba(255, 198, 108, 0.24)',
    shadowTint: 'rgba(54, 30, 56, 0.22)',
    floodlightColor: 'rgba(255, 224, 150, 0.22)',
    floodlightCore: '#fff3c4',
    floodlightsOn: true,
    turfDragScale: 1.0,
    windBase: 11,
  },
  night: {
    id: 'night',
    label: 'FLOODLIGHT NIGHT',
    standsBg: '#2e3852',
    standsWall: '#232c42',
    pressBox: '#1c2438',
    apronGreen: '#1e5b34',
    grassLight: '#37984d',
    grassDark: '#2e8442',
    sunTint: 'rgba(120, 180, 255, 0.08)',
    shadowTint: 'rgba(10, 15, 34, 0.44)',
    floodlightColor: 'rgba(218, 240, 255, 0.24)',
    floodlightCore: '#f0f9ff',
    floodlightsOn: true,
    turfDragScale: 1.0,
    windBase: 9,
  },
  daylight: {
    id: 'daylight',
    label: 'SUNLIT PARK',
    standsBg: '#d6c1a3',
    standsWall: '#c5ab87',
    pressBox: '#b49771',
    apronGreen: '#3b8242',
    grassLight: '#5bb450',
    grassDark: '#4fa346',
    sunTint: 'rgba(255, 249, 206, 0.16)',
    shadowTint: 'rgba(36, 25, 20, 0.13)',
    floodlightColor: 'rgba(255, 245, 200, 0)',
    floodlightCore: '#e2e8f0',
    floodlightsOn: false,
    turfDragScale: 1.0,
    windBase: 7,
  },
  rain: {
    id: 'rain',
    label: 'STORM RAIN',
    standsBg: '#465463',
    standsWall: '#394654',
    pressBox: '#2d3946',
    apronGreen: '#26663d',
    grassLight: '#3d8f4f',
    grassDark: '#347d44',
    sunTint: 'rgba(148, 197, 232, 0.12)',
    shadowTint: 'rgba(18, 30, 46, 0.34)',
    floodlightColor: 'rgba(204, 232, 255, 0.22)',
    floodlightCore: '#e0f2fe',
    floodlightsOn: true,
    turfDragScale: 0.84,
    windBase: 22,
  },
};

export function createWeatherState(mode = 'golden', seed = 2026) {
  const preset = ATMOSPHERES[mode] ?? ATMOSPHERES.golden;
  const rng = createSeededRng(seed + mode.length * 97);
  const windAngle = mode === 'rain' ? -0.45 : -0.32;
  const windSpeedKmh = preset.windBase;

  const droplets = [];
  for (let i = 0; i < 85; i += 1) {
    droplets.push({
      x: rng.range(0, VIEWPORT.width),
      y: rng.range(0, VIEWPORT.height),
      len: rng.range(10, 18),
      speed: rng.range(430, 620),
    });
  }

  const motes = [];
  for (let i = 0; i < 34; i += 1) {
    motes.push({
      x: rng.range(PITCH.left, PITCH.right),
      y: rng.range(PITCH.top, PITCH.bottom),
      r: rng.range(1.6, 3.2),
      phase: rng.range(0, Math.PI * 2),
      speed: rng.range(12, 28),
    });
  }

  return {
    mode: preset.id,
    windAngle,
    windSpeedKmh,
    windX: Math.cos(windAngle) * windSpeedKmh,
    windY: Math.sin(windAngle) * windSpeedKmh,
    droplets,
    motes,
    puddles: [],
    skidMarks: [],
    cameraFlashes: [],
  };
}

export function getAtmospherePreset(weather) {
  return ATMOSPHERES[weather?.mode] ?? ATMOSPHERES.golden;
}

export function computeWindForce(weather) {
  if (!weather) return { ax: 0, ay: 0 };
  // Gentle, realistic lateral air-drift acceleration in px/s^2 for airborne passes & shots
  return {
    ax: weather.windX * 2.1,
    ay: weather.windY * 2.1,
  };
}

export function addTurfSkidMark(state, x, y, dirX, dirY) {
  if (!state.weather) return;
  state.weather.skidMarks.push({
    x,
    y,
    angle: Math.atan2(dirY, dirX),
    len: 24,
    alpha: 0.42,
  });
  if (state.weather.skidMarks.length > 26) {
    state.weather.skidMarks.shift();
  }
}

export function triggerPhotographerFlashes(state, count = 5, nearGoalSide = 'both') {
  if (!state.weather) return;
  const spots = [];
  if (nearGoalSide === 'left' || nearGoalSide === 'both') {
    spots.push(
      { x: PITCH.left - 34, y: PITCH.top + 48 },
      { x: PITCH.left - 34, y: PITCH.top + 112 },
      { x: PITCH.left - 34, y: PITCH.bottom - 52 },
      { x: PITCH.left - 34, y: PITCH.bottom - 116 }
    );
  }
  if (nearGoalSide === 'right' || nearGoalSide === 'both') {
    spots.push(
      { x: PITCH.right + 34, y: PITCH.top + 48 },
      { x: PITCH.right + 34, y: PITCH.top + 112 },
      { x: PITCH.right + 34, y: PITCH.bottom - 52 },
      { x: PITCH.right + 34, y: PITCH.bottom - 116 }
    );
  }
  for (let i = 0; i < Math.min(count, spots.length); i += 1) {
    const idx = (Math.floor(state.simTime * 19) + i * 3) % spots.length;
    const spot = spots[idx];
    state.weather.cameraFlashes.push({
      x: spot.x,
      y: spot.y,
      life: 0.24 + (i % 3) * 0.06,
      maxLife: 0.34,
      radius: 16 + (i % 3) * 6,
    });
  }
}

export function updateWeatherEffects(state, dt) {
  const weather = state.weather;
  if (!weather) return;
  const preset = getAtmospherePreset(weather);

  // Subtle organic wind gusts over match time
  const gust = Math.sin(state.simTime * 0.38) * 3.5 + Math.cos(state.simTime * 0.17) * 2;
  weather.windSpeedKmh = Math.max(4, Math.round(preset.windBase + gust));
  const angleDrift = Math.sin(state.simTime * 0.22) * 0.26;
  const angle = weather.windAngle + angleDrift;
  weather.windX = Math.cos(angle) * weather.windSpeedKmh;
  weather.windY = Math.sin(angle) * weather.windSpeedKmh;

  // Update rain streaks and puddle ripples in Storm Rain mode
  if (weather.mode === 'rain') {
    for (let i = 0; i < weather.droplets.length; i += 1) {
      const d = weather.droplets[i];
      d.x += (weather.windX * 4.5 - 65) * dt;
      d.y += d.speed * dt;
      if (d.y > VIEWPORT.height + 16) {
        d.y = -14;
        d.x = ((d.x % VIEWPORT.width) + VIEWPORT.width) % VIEWPORT.width;
        if (weather.puddles.length < 18 && d.x > PITCH.left && d.x < PITCH.right) {
          weather.puddles.push({
            x: d.x,
            y: PITCH.top + ((d.x * 13.7 + state.simTime * 120) % PITCH.height),
            r: 2,
            life: 0.36,
            maxLife: 0.36,
          });
        }
      }
      if (d.x < -20) d.x = VIEWPORT.width + 10;
      if (d.x > VIEWPORT.width + 20) d.x = -10;
    }

    for (let i = weather.puddles.length - 1; i >= 0; i -= 1) {
      const p = weather.puddles[i];
      p.life -= dt;
      p.r += dt * 24;
      if (p.life <= 0) weather.puddles.splice(i, 1);
    }
  } else if (weather.mode === 'golden') {
    for (let i = 0; i < weather.motes.length; i += 1) {
      const m = weather.motes[i];
      m.x += (weather.windX * 0.7 + m.speed * 0.35) * dt;
      m.y += Math.sin(state.simTime * 1.8 + m.phase) * 9 * dt;
      if (m.x > PITCH.right + 20) m.x = PITCH.left - 10;
      if (m.x < PITCH.left - 20) m.x = PITCH.right + 10;
    }
  }

  // Decay camera flash bursts
  for (let i = weather.cameraFlashes.length - 1; i >= 0; i -= 1) {
    weather.cameraFlashes[i].life -= dt;
    if (weather.cameraFlashes[i].life <= 0) {
      weather.cameraFlashes.splice(i, 1);
    }
  }
}

export function formatWindLabel(weather) {
  if (!weather) return 'WIND 10 KM/H';
  const a = Math.atan2(weather.windY, weather.windX);
  const dirs = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗'];
  const idx = Math.round(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI / 4)) % 8;
  return `${dirs[idx]} ${weather.windSpeedKmh} KM/H`;
}
