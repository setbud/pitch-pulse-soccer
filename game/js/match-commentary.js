// Live Matchday Broadcast Commentator: witty on-screen ticker + hilarious procedural WebAudio cartoon gibberish announcer voice!

import { TEAMS } from './config.js';

// Vowel formant pairs [F1, F2] in Hz for authentic cartoon "ba/bo/bi/bu/wa/ya" gibberish syllables
const VOWEL_FORMANTS = [
  [730, 1090], // "aa"
  [530, 1840], // "eh"
  [270, 2290], // "ee"
  [570, 840],  // "oo"
  [440, 1020], // "uh"
  [660, 1720], // "ya"
];

export function createMatchCommentary() {
  let ctx = null;
  let masterGain = null;
  let voiceEnabled = true;
  let muted = false;
  let lastSpokenMs = 0;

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
      masterGain.gain.value = muted || !voiceEnabled ? 0 : 0.48;
      masterGain.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function speakGibberish(mood = 'live', priority = 'normal') {
    if (muted || !voiceEnabled) return;
    const nowMs = Date.now();
    const cooldown = priority === 'high' ? 420 : 1400;
    if (nowMs - lastSpokenMs < cooldown) return;
    if (!ensureContext() || !ctx || !masterGain) return;
    lastSpokenMs = nowMs;

    try {
      const baseNow = ctx.currentTime + 0.015;
      const syllableCount =
        mood === 'goal' ? 11 : mood === 'hype' ? 8 : mood === 'card' ? 7 : mood === 'tactics' ? 5 : 6;
      const basePitch =
        mood === 'goal' ? 275 : mood === 'hype' ? 255 : mood === 'card' ? 185 : mood === 'tactics' ? 235 : 225;
      const stepSec = mood === 'goal' ? 0.072 : mood === 'hype' ? 0.064 : 0.076;

      let cursor = baseNow;
      for (let i = 0; i < syllableCount; i += 1) {
        const isClimax = mood === 'goal' && (i === 2 || i === syllableCount - 2);
        const dur = isClimax ? 0.19 : stepSec * (0.78 + ((i * 37) % 10) * 0.032);
        const vowel = VOWEL_FORMANTS[(Math.floor(nowMs / 17) + i * 5) % VOWEL_FORMANTS.length];

        // Expressive cartoon announcer pitch contour (rising on hype, ecstatic swoop on goals!)
        let pitchMult = 0.9 + ((i * 29 + nowMs) % 11) * 0.042;
        if (mood === 'goal') {
          pitchMult = isClimax ? 1.52 : 1.08 + Math.sin(i * 0.85) * 0.28;
        } else if (mood === 'hype') {
          pitchMult = 0.95 + (i / syllableCount) * 0.42;
        } else if (mood === 'card') {
          pitchMult = i % 2 === 0 ? 0.85 : 1.28;
        }

        const startFreq = basePitch * pitchMult;
        const endFreq = startFreq * (isClimax ? 1.18 : i % 2 === 0 ? 1.09 : 0.92);

        const osc = ctx.createOscillator();
        osc.type = i % 3 === 0 ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(startFreq, cursor);
        osc.frequency.exponentialRampToValueAtTime(Math.max(90, endFreq), cursor + dur);

        // Dual vowel formant resonators so it sounds like funny rapid cartoon jabber ("bada-bup-wa-zoo!")
        const f1 = ctx.createBiquadFilter();
        f1.type = 'bandpass';
        f1.frequency.setValueAtTime(vowel[0], cursor);
        f1.Q.value = 3.6;

        const f2 = ctx.createBiquadFilter();
        f2.type = 'bandpass';
        f2.frequency.setValueAtTime(vowel[1], cursor);
        f2.Q.value = 4.2;

        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, cursor);
        env.gain.linearRampToValueAtTime(isClimax ? 0.38 : 0.28, cursor + 0.012);
        env.gain.exponentialRampToValueAtTime(0.001, cursor + dur);

        osc.connect(f1);
        osc.connect(f2);
        f1.connect(env);
        f2.connect(env);
        env.connect(masterGain);

        osc.start(cursor);
        osc.stop(cursor + dur + 0.015);

        cursor += dur + (i % 3 === 2 ? 0.032 : 0.014);
      }
    } catch {
      // Never allow audio errors to disrupt gameplay
    }
  }

  function pushLine(state, text, mood = 'live', priority = 'normal', allowSpeak = true) {
    if (!state) return;
    state.commentary = {
      text,
      mood,
      updatedAt: state.simTime ?? 0,
    };
    if (allowSpeak) {
      speakGibberish(mood, priority);
    }
  }

  return {
    unlock: ensureContext,
    onKickoff(state, kickoffTeam) {
      const home = TEAMS.home.name;
      const away = TEAMS.away.name;
      const stage = state.cup?.active ? (state.cup.stage === 'final' ? 'Inked Cup Final' : 'Inked Cup Semifinal') : 'Matchday';
      pushLine(state, `BADA-BUP! ${stage}: ${home} vs ${away} — ${TEAMS[kickoffTeam].name} kick off!`, 'live', 'normal', true);
    },
    onPassBuildUp(state, passer, receiver) {
      if (!passer || !receiver) return;
      const lines = [
        `Crisp triangle! #${passer.num} ${passer.name} links up with ${receiver.name} in space.`,
        `Bip-bop pass! ${passer.name} threads it cleanly to ${receiver.name}!`,
        `Woop-woop! ${passer.name} switches the play to ${receiver.name}!`,
      ];
      const pick = lines[Math.floor((state.simTime * 7) % lines.length)];
      pushLine(state, pick, 'live', 'normal', true);
    },
    onPowerShot(state, shooter, speedKmh) {
      if (!shooter) return;
      pushLine(state, `WHOA-BAP! ${shooter.name} unleashes a ${speedKmh} km/h curler!`, 'hype', 'normal', true);
    },
    onSave(state, keeper) {
      if (!keeper) return;
      pushLine(state, `YOWZA!! ${keeper.name} flings across goal — SUPER SAVE!`, 'hype', 'high', true);
    },
    onPostHit(state) {
      pushLine(state, 'BONK-CLANG!! Off the woodwork — inches from top bins!', 'hype', 'high', true);
    },
    onGoal(state, scoringTeam, goalEvent) {
      const club = TEAMS[scoringTeam].name;
      const scorer = goalEvent ? `#${goalEvent.scorerNum} ${goalEvent.scorerName}` : club;
      const speed = goalEvent?.speedKmh ?? 108;
      pushLine(state, `GOOO-BADA-BINS!! ${scorer} rockets it at ${speed} km/h! ${club} erupt!`, 'goal', 'high', true);
    },
    onFoul(state, offender, isYellow, isPenalty) {
      const who = offender ? `#${offender.num} ${offender.name}` : 'Defender';
      const restart = isPenalty ? 'PENALTY KICK!' : 'Direct free kick!';
      const card = isYellow ? 'YELLOW CARD! ' : '';
      pushLine(state, `OOPS-BOP! Late lunge by ${who}! ${card}${restart}`, 'card', 'high', true);
    },
    onTacticalShift(state, teamKey, mentalityLabel) {
      const club = TEAMS[teamKey].name;
      pushLine(state, `BAP-BAP! ${club} bench signals ${mentalityLabel}!`, 'tactics', 'normal', true);
    },
    onShootoutStart(state) {
      pushLine(state, 'WOO-HOO! Twelve yards for glory — Penalty Shootout!', 'hype', 'high', true);
    },
    onFullTime(state) {
      const winner =
        state.score.home > state.score.away
          ? `${TEAMS.home.name} triumph ${state.score.home}-${state.score.away}!`
          : state.score.away > state.score.home
            ? `${TEAMS.away.name} edge it ${state.score.away}-${state.score.home}!`
            : `All square at ${state.score.home}-${state.score.away}!`;
      pushLine(state, `PEEP-PEEP-PEEEEP! Full time — ${winner}`, 'goal', 'high', true);
    },
    setMuted(nextMuted) {
      muted = Boolean(nextMuted);
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted || !voiceEnabled ? 0 : 0.48, ctx.currentTime, 0.03);
      }
    },
    toggleVoice() {
      voiceEnabled = !voiceEnabled;
      if (masterGain && ctx) {
        masterGain.gain.setTargetAtTime(muted || !voiceEnabled ? 0 : 0.48, ctx.currentTime, 0.03);
      }
      if (voiceEnabled && !muted) {
        speakGibberish('tactics', 'high');
      }
      return voiceEnabled;
    },
    isVoiceEnabled() {
      return voiceEnabled;
    },
  };
}
