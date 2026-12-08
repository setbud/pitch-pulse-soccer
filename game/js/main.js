// Main orchestration entry for Pitch Pulse: canvas rendering loop, club selection sync, audio hooks, and shot mode.

import { applyMatchClubs, PHYSICS, VIEWPORT } from './config.js';
import { createSeededRng } from './random.js';
import { createMatchState } from './match-state.js';
import { stepMatchSimulation } from './match-simulation.js';
import { createPitchRenderer } from './pitch-renderer.js';
import {
  renderParticles,
  renderPlayers,
  renderSoccerBall,
  renderTacticalOverlays,
} from './entity-renderer.js';
import { createInputController } from './input-controls.js';
import { createTouchController } from './touch-controls.js';
import { createCrowdAudio } from './crowd-audio.js';
import { createHudController } from './hud-controller.js';
import { startKickoff } from './set-pieces.js';
import { stageShotScene } from './shot-scenes.js';

const canvas = document.getElementById('pitch-canvas');
const ctx = canvas.getContext('2d');
const pitchRenderer = createPitchRenderer();
const audio = createCrowdAudio();

const query = new URLSearchParams(window.location.search);
const shotParam = query.get('shot');
const seedParam = Number(query.get('seed')) || Date.now();

let rng = createSeededRng(seedParam);
let matchState = null;

const audioCallbacks = {
  onKick(intensity) {
    audio.playKick(intensity);
  },
  onWhistle(kind) {
    audio.playWhistle(kind);
  },
  onPostHit() {
    audio.playPostClang();
  },
  onTackle(isSlide) {
    audio.playTackle(isSlide);
  },
  onSave() {
    audio.playCrowdGasp();
  },
  onGoal() {
    audio.playGoalFanfare();
    audio.playWhistle('single');
  },
  onFullTime(state) {
    hud.openFulltimeDialog(state);
  },
};

function previewTeamsOnPitch(homeClubId, awayClubId) {
  applyMatchClubs(homeClubId, awayClubId);
  pitchRenderer.syncTeamColors();
  const opts = hud.getSelectedOptions();
  matchState = createMatchState({
    durationSec: opts.durationSec,
    difficulty: opts.difficulty,
    startInSetup: true,
  });
  renderFrame(matchState);
  hud.syncHud(matchState);
}

function startNewMatch(options) {
  audio.unlock();
  applyMatchClubs(options.homeClubId, options.awayClubId);
  pitchRenderer.syncTeamColors();
  hud.syncTeamBranding();
  rng = createSeededRng(Date.now());
  matchState = createMatchState({
    durationSec: options.durationSec,
    difficulty: options.difficulty,
    startInSetup: false,
  });
  startKickoff(matchState, 'home', audioCallbacks);
  hud.closeAllDialogs();
  hud.syncHud(matchState);
}

function openMainMenu() {
  if (matchState) {
    matchState.phase = 'setup';
  }
}

function togglePause() {
  if (!matchState) return;
  if (matchState.phase === 'setup' || matchState.phase === 'fulltime') return;
  if (matchState.phase === 'paused') {
    matchState.phase = matchState.previousPhase;
    hud.closeAllDialogs();
  } else {
    matchState.previousPhase = matchState.phase;
    matchState.phase = 'paused';
    hud.openPauseDialog();
  }
}

function resumeMatch() {
  if (matchState && matchState.phase === 'paused') {
    matchState.phase = matchState.previousPhase;
  }
}

function restartMatch() {
  const opts = hud.getSelectedOptions();
  startNewMatch(opts);
}

function toggleMute() {
  audio.unlock();
  const isMuted = audio.toggleMute();
  hud.setMutedVisual(isMuted);
}

const hud = createHudController({
  onStartMatch: startNewMatch,
  onTeamsChanged: previewTeamsOnPitch,
  onOpenMainMenu: openMainMenu,
  onTogglePause: togglePause,
  onResumeMatch: resumeMatch,
  onRestartMatch: restartMatch,
  onToggleMute: toggleMute,
});

const input = createInputController(canvas, {
  onUserGesture: () => audio.unlock(),
  onTogglePause: togglePause,
  onRestart: restartMatch,
  onToggleMute: toggleMute,
});

createTouchController(input, {
  onUserGesture: () => audio.unlock(),
});

function renderFrame(state) {
  ctx.save();

  if (state.cameraShake > 0.2) {
    const shakeX = Math.sin(state.simTime * 74) * state.cameraShake * 0.55;
    const shakeY = Math.cos(state.simTime * 61) * state.cameraShake * 0.45;
    ctx.translate(shakeX, shakeY);
  }

  pitchRenderer.renderBackground(ctx, state);
  renderTacticalOverlays(ctx, state);
  renderPlayers(ctx, state);
  renderSoccerBall(ctx, state);
  pitchRenderer.renderGoals(ctx, state);
  renderParticles(ctx, state);

  ctx.restore();
}

// Deterministic screenshot staging mode (?shot=match|attack|goal|fulltime)
if (shotParam) {
  applyMatchClubs('crimson', 'alba');
  pitchRenderer.syncTeamColors();
  hud.syncTeamBranding();
  matchState = stageShotScene(shotParam, Number(query.get('seed')) || 7);
  renderFrame(matchState);
  hud.syncHud(matchState);
  if (matchState.phase === 'fulltime') {
    hud.openFulltimeDialog(matchState);
  }
} else {
  // Interactive live mode: stage vibrant pitch behind Main Menu Team Selector
  applyMatchClubs('crimson', 'alba');
  pitchRenderer.syncTeamColors();
  hud.syncTeamBranding();
  matchState = createMatchState({
    durationSec: 180,
    difficulty: 'pro',
    startInSetup: true,
  });
  renderFrame(matchState);
  hud.syncHud(matchState);
  hud.openSetupDialog();

  let lastFrameMs = performance.now();
  let accumulator = 0;

  function animationTick(nowMs) {
    // Schedule next frame first so an unexpected error can never freeze the match loop
    requestAnimationFrame(animationTick);

    const frameSec = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;
    accumulator += frameSec;

    try {
      while (accumulator >= PHYSICS.fixedDt) {
        input.step(PHYSICS.fixedDt);
        const stepInput = {
          ...input.state,
          chargeRatio: input.getChargeRatio(),
        };
        stepMatchSimulation(matchState, PHYSICS.fixedDt, stepInput, rng, audioCallbacks);
        input.consumeEdges();
        accumulator -= PHYSICS.fixedDt;
      }

      audio.updateCrowdAmbience(matchState.crowdExcitement);
      renderFrame(matchState);
      hud.syncHud(matchState);
    } catch (err) {
      console.error('Pitch Pulse tick recovered:', err);
    }
  }

  requestAnimationFrame(animationTick);
}

// Expose read-only inspection snapshot for local playtesting verification
window.__pitchPulse = {
  getState: () => matchState,
  viewport: VIEWPORT,
};
