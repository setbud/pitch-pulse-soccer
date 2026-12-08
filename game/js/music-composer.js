// Original procedural WebAudio stadium soundtrack: upbeat Main Menu theme & adaptive matchday crowd-drum/horn chant engine.

const MENU_MELODY = [
  523.25, 0, 659.25, 783.99, 659.25, 0, 587.33, 523.25,
  440.0, 0, 523.25, 659.25, 587.33, 0, 392.0, 0,
  523.25, 659.25, 783.99, 880.0, 783.99, 659.25, 587.33, 659.25,
  523.25, 0, 392.0, 440.0, 523.25, 0, 0, 0,
];

const MENU_BASS = [
  130.81, 0, 196.0, 0, 130.81, 0, 196.0, 0,
  110.0, 0, 164.81, 0, 146.83, 0, 196.0, 0,
  130.81, 0, 196.0, 0, 174.61, 0, 196.0, 0,
  130.81, 0, 146.83, 0, 130.81, 0, 196.0, 0,
];

const CHANT_BRASS = [392.0, 392.0, 440.0, 392.0, 523.25, 493.88, 0, 0];

export function createMusicComposer() {
  let ctx = null;
  let masterGain = null;
  let muted = false;
  let mode = 'idle'; // 'idle' | 'menu' | 'match'
  let stepIndex = 0;
  let timerId = null;
  let excitement = 0.25;

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return true;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.34;
      masterGain.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function playSynthTone(freq, startTime, duration, type, volume, cutoff = 1800) {
    if (!ctx || !masterGain || freq <= 0) return;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startTime);

    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(volume, startTime + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(masterGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playStadiumDrum(startTime, accent = false) {
    if (!ctx || !masterGain) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accent ? 115 : 88, startTime);
    osc.frequency.exponentialRampToValueAtTime(38, startTime + 0.14);
    env.gain.setValueAtTime(accent ? 0.28 : 0.18, startTime);
    env.gain.exponentialRampToValueAtTime(0.001, startTime + 0.16);
    osc.connect(env);
    env.connect(masterGain);
    osc.start(startTime);
    osc.stop(startTime + 0.17);
  }

  function playCrowdClap(startTime, volume = 0.09) {
    if (!ctx || !masterGain) return;
    const len = Math.floor(ctx.sampleRate * 0.09);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1450;
    filter.Q.value = 1.2;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start(startTime);
  }

  function tickStep() {
    if (!ctx || muted || mode === 'idle') return;
    try {
      const now = ctx.currentTime + 0.01;
      if (mode === 'menu') {
        const idx = stepIndex % MENU_MELODY.length;
        const mel = MENU_MELODY[idx];
        const bass = MENU_BASS[idx];
        if (mel > 0) playSynthTone(mel, now, 0.17, 'triangle', 0.14, 2400);
        if (bass > 0) playSynthTone(bass, now, 0.22, 'sine', 0.18, 650);
        if (idx % 4 === 0) playStadiumDrum(now, true);
        if (idx % 4 === 2) playCrowdClap(now, 0.075);
      } else if (mode === 'match') {
        // Dynamic stadium drum-and-clap cadence ("boom-boom-CLAP!") intensifying with match excitement
        const beat = stepIndex % 16;
        const activeBoost = 0.45 + excitement * 0.85;
        if (beat === 0 || beat === 2 || beat === 8 || beat === 10) {
          playStadiumDrum(now, beat === 0 || beat === 8);
        }
        if (beat === 4 || beat === 12) {
          playCrowdClap(now, 0.065 * activeBoost);
        }
        // Subtle brass stadium fanfare chant when crowd hype climbs high
        if (excitement > 0.56 && beat % 2 === 0) {
          const note = CHANT_BRASS[(beat / 2) % CHANT_BRASS.length];
          if (note > 0) {
            playSynthTone(note, now, 0.24, 'sawtooth', 0.042 * excitement, 1150);
          }
        }
      }
      stepIndex += 1;
    } catch {
      // Never allow music loop errors to affect gameplay
    }
  }

  function startLoop() {
    if (timerId !== null) return;
    timerId = window.setInterval(tickStep, 195);
  }

  return {
    unlock() {
      if (ensureContext()) startLoop();
    },
    setMode(nextMode) {
      mode = nextMode;
      if (mode !== 'idle' && ctx) startLoop();
    },
    setExcitement(val) {
      excitement = Math.max(0, Math.min(1, val));
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted ? 0 : 0.34, ctx.currentTime, 0.04);
      }
    },
  };
}
