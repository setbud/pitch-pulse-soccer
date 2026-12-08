// Deterministic autopilot showcase scenes (?shot=match|attack|goal|fulltime&seed=7) driven by the real simulation engine.

import { PHYSICS, PITCH } from './config.js';
import { createSeededRng } from './random.js';
import { createMatchState, getActivePlayer, getPlayerById } from './match-state.js';
import { findBestPassTarget } from './player-ai.js';
import { stepMatchSimulation } from './match-simulation.js';
import { buildDemoCupFinalState } from './cup-tournament.js';

function createEmptyInput() {
  return {
    moveX: 0,
    moveY: 0,
    sprint: false,
    mouseX: PITCH.right - 20,
    mouseY: PITCH.centerY,
    mouseActive: false,
    passPressed: false,
    lobPressed: false,
    tacklePressed: false,
    pressHeld: false,
    switchPressed: false,
    chargingShot: false,
    chargeRatio: 0,
    shootReleased: false,
    releasedChargeRatio: 0,
  };
}

function buildAutopilotInput(state, chargeState, rng) {
  const inp = createEmptyInput();
  const active = getActivePlayer(state);
  if (!active || state.phase !== 'playing') return inp;

  const hasBall = state.carrierId === active.id;
  const ball = state.ball;

  if (hasBall) {
    const distGoal = Math.hypot(PITCH.right - active.x, PITCH.centerY - active.y);
    let nearestOppDist = Infinity;
    for (let i = 0; i < state.players.length; i += 1) {
      const opp = state.players[i];
      if (opp.team !== 'away') continue;
      const d = Math.hypot(opp.x - active.x, opp.y - active.y);
      if (d < nearestOppDist) nearestOppDist = d;
    }

    if (distGoal < 305 && Math.abs(active.y - PITCH.centerY) < 175) {
      const awayGk = state.players.find((m) => m.team === 'away' && m.role === 'GK');
      const farCorner = awayGk && awayGk.y > PITCH.centerY ? -58 : 58;
      inp.mouseActive = true;
      inp.mouseX = PITCH.right;
      inp.mouseY = PITCH.centerY + farCorner;
      chargeState.ticks += 1;
      if (chargeState.ticks < 22) {
        inp.chargingShot = true;
        inp.chargeRatio = Math.min(0.84, chargeState.ticks / 25);
      } else {
        inp.shootReleased = true;
        inp.releasedChargeRatio = 0.76;
        chargeState.ticks = 0;
      }
      inp.moveX = 0.65;
      inp.moveY = (PITCH.centerY - active.y) * 0.003;
      return inp;
    }

    chargeState.ticks = 0;
    const mate = findBestPassTarget(active, state, 0);
    const shouldPass =
      mate &&
      ((nearestOppDist < 76 && rng.next() < 0.25) ||
        (mate.x > active.x + 68 && rng.next() < 0.11));
    if (shouldPass) {
      inp.mouseActive = true;
      inp.mouseX = mate.x;
      inp.mouseY = mate.y;
      if (mate.x - active.x > 190 && rng.next() < 0.35) {
        inp.lobPressed = true;
      } else {
        inp.passPressed = true;
      }
      return inp;
    }

    inp.moveX = 1;
    inp.moveY = Math.sin(state.simTime * 2.1) * 0.48;
    inp.sprint = active.stamina > 34;
    return inp;
  }

  chargeState.ticks = 0;
  const dx = ball.x - active.x;
  const dy = ball.y - active.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 6) {
    inp.moveX = dx / dist;
    inp.moveY = dy / dist;
    inp.sprint = dist > 55 && active.stamina > 25;
  }
  const carrier = getPlayerById(state, state.carrierId);
  if (carrier && carrier.team === 'away') {
    inp.pressHeld = true;
    if (dist < 34) inp.tacklePressed = true;
  }
  return inp;
}

export function stageShotScene(shotName, seed = 7) {
  const rng = createSeededRng(seed);
  // Showcase distinct authentic stadium atmospheres: Golden Hour for cover/goal/final, Floodlight Night for curling strike!
  const weatherMode = shotName === 'attack' ? 'night' : 'golden';
  const isCupFinal = shotName === 'fulltime' || shotName === 'match' || shotName === 'goal';
  const cup = isCupFinal ? buildDemoCupFinalState() : null;

  const state = createMatchState({
    matchMode: isCupFinal ? 'cup' : 'quick',
    durationSec: 120,
    difficulty: 'pro',
    homeFormation: '2-2-1',
    homeMentality: shotName === 'attack' ? 'attack' : 'balanced',
    weatherMode,
    cup,
    seed,
    startInSetup: false,
  });
  // Keep deterministic scene staging crisp without entering slow-mo replay mid-capture
  state.disableAutoReplay = true;

  const dt = PHYSICS.fixedDt;
  const chargeState = { ticks: 0 };
  const maxSteps = shotName === 'fulltime' ? 120 * 60 + 2400 : 115 * 60;

  let captured = false;

  for (let step = 0; step < maxSteps; step += 1) {
    const inp = buildAutopilotInput(state, chargeState, rng);
    stepMatchSimulation(state, dt, inp, rng, {
      onPass(passer, receiver) {
        state.commentary = {
          text: `Crisp triangle! #${passer.num} ${passer.name} links up with ${receiver.name} in space.`,
          mood: 'live',
          updatedAt: state.simTime,
        };
      },
      onPowerShot(shooter, speedKmh) {
        state.commentary = {
          text: `${shooter.name} unleashes a ${speedKmh} km/h curler toward the top corner!`,
          mood: 'hype',
          updatedAt: state.simTime,
        };
      },
      onGoal(scoringTeam, goalEvent) {
        const scorer = goalEvent ? `#${goalEvent.scorerNum} ${goalEvent.scorerName}` : 'VANCE';
        const spd = goalEvent?.speedKmh ?? 118;
        state.commentary = {
          text: `TOP BINS!! ${scorer} rifles it home at ${spd} km/h! The stands erupt!`,
          mood: 'goal',
          updatedAt: state.simTime,
        };
      },
    });

    if (shotName === 'match') {
      // Crisp 2.5D Golden Hour open-play buildup with wide-open carrier, zero overlapping players, clear ball & chalk pass-triangle!
      const carrier = getPlayerById(state, state.carrierId);
      let clearSpace = false;
      if (carrier) {
        let minAny = Infinity;
        for (let i = 0; i < state.players.length; i += 1) {
          const other = state.players[i];
          if (other.id === carrier.id) continue;
          const d = Math.hypot(other.x - carrier.x, other.y - carrier.y);
          if (d < minAny) minAny = d;
        }
        clearSpace = minAny > 58;
      }
      if (
        step > 60 * 14 &&
        state.phase === 'playing' &&
        !state.banner.visible &&
        state.possessionTeam === 'home' &&
        clearSpace &&
        state.passTriangle !== null &&
        state.passTriangle.secondary !== null &&
        state.ball.x > PITCH.centerX - 80 &&
        state.ball.x < PITCH.right - 210
      ) {
        if (!state.commentary || state.commentary.updatedAt === 0) {
          state.commentary = {
            text: `Inked Cup Final: Crimson Bay building a crisp passing triangle!`,
            mood: 'live',
            updatedAt: state.simTime,
          };
        }
        captured = true;
        break;
      }
    } else if (shotName === 'attack') {
      // Dramatic Floodlight Night rising curved shot with sweeping golden ribbon, BOOM! & diving keeper
      if (
        state.phase === 'playing' &&
        state.ball.isShot &&
        state.ball.shotTeam === 'home' &&
        state.ball.z > 22 &&
        state.ball.x > PITCH.right - 210 &&
        state.ball.x < PITCH.right - 46 &&
        state.ball.trail.length >= 7
      ) {
        captured = true;
        break;
      }
    } else if (shotName === 'goal') {
      // Goal eruption: ball bulging the rippling 3D net, TOP BINS! burst, lower-third Goal Ribbon & crowd wave
      if (state.phase === 'goal_celebration' && state.phaseTimer < 2.25 && state.phaseTimer > 1.7) {
        captured = true;
        break;
      }
    } else if (shotName === 'fulltime') {
      if (state.phase === 'fulltime' && state.score.home > state.score.away && state.goals.length >= 3) {
        captured = true;
        break;
      }
    }
  }

  if (!captured && seed < 55) {
    return stageShotScene(shotName, seed + 4);
  }

  return state;
}
