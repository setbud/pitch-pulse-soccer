// Circular frame recorder for 0.45x slow-motion instant goal replays with golden flight ribbon.

const MAX_REPLAY_FRAMES = 140;

export function createReplayBuffer() {
  return {
    frames: [],
    active: false,
    playbackCursor: 0,
    playbackSpeed: 0.45,
    scoringTeam: 'home',
    caption: '',
  };
}

export function captureReplayFrame(state) {
  const rec = state.replay;
  if (!rec || rec.active) return;

  const snap = {
    simTime: state.simTime,
    ball: {
      x: state.ball.x,
      y: state.ball.y,
      z: state.ball.z,
      vx: state.ball.vx,
      vy: state.ball.vy,
      vz: state.ball.vz,
      rollAngle: state.ball.rollAngle,
      impactSquash: state.ball.impactSquash,
      isShot: state.ball.isShot,
      radius: state.ball.radius,
      trail: state.ball.trail.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z, speed: pt.speed })),
    },
    netRipple: {
      left: { ...state.netRipple.left },
      right: { ...state.netRipple.right },
    },
    players: state.players.map((p) => ({
      id: p.id,
      team: p.team,
      index: p.index,
      num: p.num,
      name: p.name,
      role: p.role,
      trait: p.trait,
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      stridePhase: p.stridePhase,
      kickAnimTimer: p.kickAnimTimer,
      tackleTimer: p.tackleTimer,
      stunTimer: p.stunTimer,
      diveTimer: p.diveTimer,
      diveDirY: p.diveDirY,
      stamina: p.stamina,
    })),
  };

  rec.frames.push(snap);
  if (rec.frames.length > MAX_REPLAY_FRAMES) {
    rec.frames.shift();
  }
}

export function beginInstantReplay(state, scoringTeam, caption = '') {
  const rec = state.replay;
  if (!rec || rec.frames.length < 36) return false;
  rec.active = true;
  // Replay the final ~1.7 seconds leading directly into the net bulge
  rec.playbackCursor = Math.max(0, rec.frames.length - 102);
  rec.scoringTeam = scoringTeam;
  rec.caption = caption;
  return true;
}

export function stepInstantReplay(state, dt, skipPressed = false) {
  const rec = state.replay;
  if (!rec || !rec.active) return false;

  if (skipPressed) {
    rec.active = false;
    rec.frames.length = 0;
    return false;
  }

  rec.playbackCursor += dt * 60 * rec.playbackSpeed;
  if (rec.playbackCursor >= rec.frames.length - 1) {
    rec.active = false;
    rec.frames.length = 0;
    return false;
  }
  return true;
}

export function getReplayRenderState(state) {
  const rec = state.replay;
  if (!rec || !rec.active || rec.frames.length === 0) return state;

  const idx = Math.max(0, Math.min(rec.frames.length - 1, Math.floor(rec.playbackCursor)));
  const snap = rec.frames[idx];
  return {
    ...state,
    simTime: snap.simTime,
    ball: snap.ball,
    players: snap.players,
    netRipple: snap.netRipple,
    isReplayFrame: true,
    replayProgress: idx / Math.max(1, rec.frames.length - 1),
  };
}
