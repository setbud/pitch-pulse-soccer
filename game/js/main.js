// Main orchestration entry for Pitch Pulse V2: 2.5D broadcast renderer, Inked Cup & shootout flows, instant replay, and live tactics.

import { applyMatchClubs, PHYSICS, VIEWPORT } from './config.js';
import { createSeededRng } from './random.js';
import { createMatchState, showBanner } from './match-state.js';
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
import { getReplayRenderState } from './replay-recorder.js';
import { renderShootoutOverlay, startPenaltyShootout } from './penalty-shootout.js';
import { createCupTournament, getCupCurrentOpponentId, recordCupMatchResult } from './cup-tournament.js';
import { MENTALITIES } from './tactics-engine.js';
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
let activeCup = null;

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
  onReplayStart() {
    audio.playReplayWhoosh();
  },
  onFullTime(state) {
    let cupOutcome = null;
    if (state.cup && state.cup.active) {
      cupOutcome = recordCupMatchResult(state.cup, state.score.home, state.score.away, state.shootout);
    }
    hud.openFulltimeDialog(state, cupOutcome);
  },
};

function previewOptionsOnPitch(opts) {
  applyMatchClubs(opts.homeClubId, opts.awayClubId);
  pitchRenderer.syncTeamColors();
  matchState = createMatchState({
    durationSec: opts.durationSec,
    difficulty: opts.difficulty,
    homeFormation: opts.homeFormation,
    weatherMode: opts.weatherMode,
    startInSetup: true,
  });
  renderFrame(matchState);
  hud.syncHud(matchState);
}

function startNewMatch(options, reuseCup = false) {
  audio.unlock();
  let awayClubId = options.awayClubId;

  if (options.matchMode === 'cup') {
    if (!reuseCup || !activeCup || activeCup.stage === 'complete') {
      activeCup = createCupTournament(options.homeClubId, Date.now());
    }
    awayClubId = getCupCurrentOpponentId(activeCup);
  } else {
    activeCup = null;
  }

  applyMatchClubs(options.homeClubId, awayClubId);
  pitchRenderer.syncTeamColors();
  hud.syncTeamBranding();
  rng = createSeededRng(Date.now());

  matchState = createMatchState({
    matchMode: options.matchMode,
    durationSec: options.durationSec,
    difficulty: options.difficulty,
    homeFormation: options.homeFormation,
    weatherMode: options.weatherMode,
    cup: activeCup,
    startInSetup: false,
  });

  if (options.matchMode === 'shootout') {
    startPenaltyShootout(matchState, audioCallbacks);
  } else {
    startKickoff(matchState, 'home', audioCallbacks);
  }
  hud.closeAllDialogs();
  hud.syncHud(matchState);
}

function advanceCupFinal() {
  const opts = hud.getSelectedOptions();
  startNewMatch({ ...opts, matchMode: 'cup' }, true);
}

function setLiveMentality(mentalityId) {
  if (!matchState || !matchState.tactics || !MENTALITIES[mentalityId]) return;
  matchState.tactics.homeMentality = mentalityId;
  showBanner(matchState, 'TACTICS', MENTALITIES[mentalityId].label, `FORMATION ${matchState.tactics.homeFormation}`, 'neutral', 0.95);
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
  startNewMatch(opts, false);
}

function toggleMute() {
  audio.unlock();
  const isMuted = audio.toggleMute();
  hud.setMutedVisual(isMuted);
}

const hud = createHudController({
  onStartMatch: (opts) => startNewMatch(opts, false),
  onAdvanceCup: advanceCupFinal,
  onPreviewChanged: previewOptionsOnPitch,
  onSetMentality: setLiveMentality,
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
  onSetMentality: setLiveMentality,
});

createTouchController(input, {
  onUserGesture: () => audio.unlock(),
});

function renderFrame(state) {
  const drawState = state.phase === 'replay' ? getReplayRenderState(state) : state;

  ctx.save();
  if (drawState.cameraShake > 0.2 && !drawState.isReplayFrame) {
    const shakeX = Math.sin(drawState.simTime * 74) * drawState.cameraShake * 0.55;
    const shakeY = Math.cos(drawState.simTime * 61) * drawState.cameraShake * 0.45;
    ctx.translate(shakeX, shakeY);
  }

  pitchRenderer.renderBackground(ctx, drawState);
  if (!drawState.isReplayFrame) {
    renderTacticalOverlays(ctx, drawState);
  }
  renderPlayers(ctx, drawState);
  renderSoccerBall(ctx, drawState);
  pitchRenderer.renderGoals(ctx, drawState);
  renderParticles(ctx, drawState);
  renderShootoutOverlay(ctx, drawState);
  pitchRenderer.renderAtmosphereForeground(ctx, drawState);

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
    const cupOutcome =
      matchState.cup && matchState.cup.active
        ? recordCupMatchResult(matchState.cup, matchState.score.home, matchState.score.away, matchState.shootout)
        : null;
    hud.openFulltimeDialog(matchState, cupOutcome);
  }
} else {
  applyMatchClubs('crimson', 'alba');
  pitchRenderer.syncTeamColors();
  hud.syncTeamBranding();
  matchState = createMatchState({
    durationSec: 180,
    difficulty: 'pro',
    homeFormation: '2-2-1',
    weatherMode: 'golden',
    startInSetup: true,
  });
  renderFrame(matchState);
  hud.syncHud(matchState);
  hud.openSetupDialog();

  let lastFrameMs = performance.now();
  let accumulator = 0;

  function animationTick(nowMs) {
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

      audio.updateCrowdAmbience(matchState.crowdExcitement, matchState.weather?.mode === 'rain');
      renderFrame(matchState);
      hud.syncHud(matchState);
    } catch (err) {
      console.error('Pitch Pulse tick recovered:', err);
    }
  }

  requestAnimationFrame(animationTick);
}

window.__pitchPulse = {
  getState: () => matchState,
  viewport: VIEWPORT,
};
