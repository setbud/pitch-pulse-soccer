// Match clock mapping real play seconds to a 90:00 soccer clock with half-time and full-time.

export function createMatchClock(durationSec = 180) {
  return {
    durationSec,
    elapsedSec: 0,
    half: 1,
    halftimeTriggered: false,
    fulltimeTriggered: false,
  };
}

export function advanceMatchClock(state, dt, callbacks = {}) {
  if (state.phase !== 'playing') return;

  const clock = state.clock;
  clock.elapsedSec = Math.min(clock.durationSec, clock.elapsedSec + dt);

  const halfPoint = clock.durationSec * 0.5;
  if (!clock.halftimeTriggered && clock.elapsedSec >= halfPoint) {
    clock.halftimeTriggered = true;
    clock.half = 2;
    if (callbacks.onHalfTime) callbacks.onHalfTime();
    return;
  }

  if (!clock.fulltimeTriggered && clock.elapsedSec >= clock.durationSec) {
    clock.fulltimeTriggered = true;
    if (callbacks.onFullTime) callbacks.onFullTime();
  }
}

export function formatClockDisplay(clock) {
  const ratio = clock.durationSec > 0 ? Math.min(1, clock.elapsedSec / clock.durationSec) : 0;
  const virtualTotalSeconds = Math.floor(ratio * 90 * 60);
  const mins = Math.floor(virtualTotalSeconds / 60);
  const secs = virtualTotalSeconds % 60;
  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
  return {
    timeText: `${pad(mins)}:${pad(secs)}`,
    halfLabel: clock.fulltimeTriggered ? 'FT' : clock.half === 1 ? '1ST' : '2ND',
    minute: mins,
  };
}
