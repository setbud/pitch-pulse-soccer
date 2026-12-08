// Procedural WebAudio sound engine: dynamic stadium crowd roar, referee whistles, ball kicks, clangs, and synth fanfare.

export function createCrowdAudio() {
  let ctx = null;
  let masterGain = null;
  let crowdGain = null;
  let crowdFilter = null;
  let rainGain = null;
  let muted = false;
  let started = false;

  function ensureContext() {
    if (started) {
      if (ctx && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return Boolean(ctx);
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.72;
      masterGain.connect(ctx.destination);

      // Build continuous stadium crowd noise bed from looping pink-tinted buffer
      const bufferSize = ctx.sampleRate * 3;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < bufferSize; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        output[i] = (b0 + b1 + b2 + white * 0.02) * 0.55;
      }

      const crowdSource = ctx.createBufferSource();
      crowdSource.buffer = noiseBuffer;
      crowdSource.loop = true;

      crowdFilter = ctx.createBiquadFilter();
      crowdFilter.type = 'bandpass';
      crowdFilter.frequency.value = 540;
      crowdFilter.Q.value = 0.75;

      crowdGain = ctx.createGain();
      crowdGain.gain.value = 0.05;

      crowdSource.connect(crowdFilter);
      crowdFilter.connect(crowdGain);
      crowdGain.connect(masterGain);
      crowdSource.start();

      // Secondary high-pass rain bed for Storm Rain atmosphere
      const rainSource = ctx.createBufferSource();
      rainSource.buffer = noiseBuffer;
      rainSource.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'highpass';
      rainFilter.frequency.value = 1850;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSource.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(masterGain);
      rainSource.start();

      started = true;
      return true;
    } catch {
      return false;
    }
  }

  function playKick(intensity = 0.6) {
    if (!ensureContext() || muted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145 + intensity * 65, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

      gain.gain.setValueAtTime(0.24 * intensity + 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {
      // Audio playback must never interrupt the simulation loop
    }
  }

  function playWhistleBlast(startTime, duration) {
    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const env = ctx.createGain();

    oscA.type = 'sine';
    oscB.type = 'sine';
    oscA.frequency.setValueAtTime(2740, startTime);
    oscB.frequency.setValueAtTime(2910, startTime);

    lfo.frequency.setValueAtTime(34, startTime);
    lfoGain.gain.setValueAtTime(65, startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(oscA.frequency);

    env.gain.setValueAtTime(0.001, startTime);
    env.gain.linearRampToValueAtTime(0.11, startTime + 0.02);
    env.gain.setValueAtTime(0.1, startTime + Math.max(0.03, duration - 0.03));
    env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    oscA.connect(env);
    oscB.connect(env);
    env.connect(masterGain);

    oscA.start(startTime);
    oscB.start(startTime);
    lfo.start(startTime);
    oscA.stop(startTime + duration + 0.02);
    oscB.stop(startTime + duration + 0.02);
    lfo.stop(startTime + duration + 0.02);
  }

  function playWhistle(kind = 'single') {
    if (!ensureContext() || muted) return;
    try {
      const now = ctx.currentTime + 0.01;
      if (kind === 'short') {
        playWhistleBlast(now, 0.16);
      } else if (kind === 'double') {
        playWhistleBlast(now, 0.22);
        playWhistleBlast(now + 0.28, 0.42);
      } else if (kind === 'triple') {
        playWhistleBlast(now, 0.18);
        playWhistleBlast(now + 0.24, 0.18);
        playWhistleBlast(now + 0.48, 0.58);
      } else {
        playWhistleBlast(now, 0.34);
      }
    } catch {
      // Safe fallback
    }
  }

  function playPostClang() {
    if (!ensureContext() || muted) return;
    const now = ctx.currentTime;
    const freqs = [520, 1140, 1790];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      gain.gain.setValueAtTime(0.14 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.38);
    }
  }

  function playTackle(isSlide) {
    if (!ensureContext() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isSlide ? 160 : 120, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.14);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(gain);
    gain.connect(masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  function playGoalFanfare() {
    if (!ensureContext() || muted) return;
    try {
      const now = ctx.currentTime;
      const notes = [392.0, 493.88, 587.33, 783.99];
      for (let i = 0; i < notes.length; i += 1) {
        const t = now + i * 0.11;
        const dur = i === notes.length - 1 ? 0.55 : 0.13;
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(notes[i], t);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1600, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.095, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(masterGain);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      }
    } catch {
      // Safe fallback
    }
  }

  function playCrowdGasp() {
    if (!ensureContext() || muted || !crowdGain || !crowdFilter) return;
    const now = ctx.currentTime;
    crowdFilter.frequency.setTargetAtTime(1150, now, 0.08);
    crowdGain.gain.setTargetAtTime(0.24, now, 0.08);
  }

  function playReplayWhoosh() {
    if (!ensureContext() || muted) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
      osc.frequency.exponentialRampToValueAtTime(180, now + 0.3);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch {
      // Safe fallback
    }
  }

  function updateCrowdAmbience(excitement, isRain = false) {
    if (!started || !ctx || muted || !crowdGain || !crowdFilter) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, excitement));
    const targetFreq = 460 + clamped * 920;
    const targetGain = 0.045 + clamped * 0.24;
    crowdFilter.frequency.setTargetAtTime(targetFreq, now, 0.18);
    crowdGain.gain.setTargetAtTime(targetGain, now, 0.18);
    if (rainGain) {
      rainGain.gain.setTargetAtTime(isRain ? 0.085 : 0, now, 0.25);
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (masterGain && ctx) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, ctx.currentTime, 0.03);
    }
  }

  return {
    unlock: ensureContext,
    playKick,
    playWhistle,
    playPostClang,
    playTackle,
    playGoalFanfare,
    playCrowdGasp,
    playReplayWhoosh,
    updateCrowdAmbience,
    toggleMute() {
      setMuted(!muted);
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
