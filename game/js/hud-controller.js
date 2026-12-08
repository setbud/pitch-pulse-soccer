// Broadcast HUD, 4-club Main Menu (Mode/Formation/Atmosphere), live tactical telemetry, and Full-Time xG/Shot-Map/MOTM/Cup controller.

import { CLUB_LIST, CLUBS, TEAMS } from './config.js';
import { formatClockDisplay } from './match-clock.js';
import { getActivePlayer } from './match-state.js';
import { computeManOfTheMatch, renderMotmPortraitCanvas, renderShotMapCanvas } from './match-analytics.js';
import { formatWindLabel, getAtmospherePreset } from './weather-lighting.js';
import { getCupStageLabel } from './cup-tournament.js';

function createClubCrestSvg(crest, size = 22) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'team-crest-svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('aria-hidden', 'true');

  const shield = document.createElementNS(ns, 'path');
  shield.setAttribute('d', 'M12 2L4 5.2v6.3c0 5 3.4 8.9 8 10.5 4.6-1.6 8-5.5 8-10.5V5.2L12 2z');
  shield.setAttribute('fill', crest.fill);
  shield.setAttribute('stroke', crest.stroke);
  shield.setAttribute('stroke-width', '2');
  svg.appendChild(shield);

  const glyph = document.createElementNS(ns, 'path');
  glyph.setAttribute('fill', crest.glyphColor);
  if (crest.glyph === 'chevron') {
    glyph.setAttribute('d', 'M6.5 8.5l5.5 3 5.5-3v2.8l-5.5 3-5.5-3V8.5z');
  } else if (crest.glyph === 'star') {
    glyph.setAttribute('d', 'M12 6.5l1.6 3.2 3.5.5-2.5 2.4.6 3.5L12 14.4l-3.2 1.7.6-3.5-2.5-2.4 3.5-.5L12 6.5z');
  } else if (crest.glyph === 'bolt') {
    glyph.setAttribute('d', 'M13.2 5.5L7.6 13h3.6l-1 5.5L16.4 11h-3.6l.4-5.5z');
  } else {
    glyph.setAttribute('d', 'M6.5 14.5L5.5 9l3.3 2.3L12 7.2l3.2 4.1L18.5 9l-1 5.5h-11z');
  }
  svg.appendChild(glyph);
  return svg;
}

export function createHudController(callbacks = {}) {
  const els = {
    homePlate: document.getElementById('hud-home-plate'),
    awayPlate: document.getElementById('hud-away-plate'),
    homeCrest: document.getElementById('hud-home-crest'),
    awayCrest: document.getElementById('hud-away-crest'),
    homeCode: document.getElementById('hud-home-code'),
    awayCode: document.getElementById('hud-away-code'),
    homeScore: document.getElementById('hud-home-score'),
    awayScore: document.getElementById('hud-away-score'),
    half: document.getElementById('hud-half'),
    clock: document.getElementById('hud-clock'),
    statusPill: document.getElementById('hud-status-pill'),
    cupBadge: document.getElementById('hud-cup-badge'),
    formationBadge: document.getElementById('hud-formation-badge'),
    mentalityGroup: document.getElementById('hud-mentality-group'),
    windBadge: document.getElementById('hud-wind-badge'),
    atmoBadge: document.getElementById('hud-atmo-badge'),
    banner: document.getElementById('hud-banner'),
    bannerTag: document.getElementById('hud-banner-tag'),
    bannerTitle: document.getElementById('hud-banner-title'),
    bannerSub: document.getElementById('hud-banner-sub'),
    playerCard: document.getElementById('hud-player'),
    playerNum: document.getElementById('hud-player-num'),
    playerName: document.getElementById('hud-player-name'),
    playerRole: document.getElementById('hud-player-role'),
    staminaBar: document.getElementById('hud-stamina-bar'),
    powerBar: document.getElementById('hud-power-bar'),
    btnMute: document.getElementById('btn-mute'),
    btnVoice: document.getElementById('btn-voice'),
    btnFullscreen: document.getElementById('btn-fullscreen'),
    btnMenuMute: document.getElementById('btn-menu-mute'),
    btnRestart: document.getElementById('btn-restart'),
    btnPause: document.getElementById('btn-pause'),
    commentaryBox: document.getElementById('hud-commentary'),
    commentaryText: document.getElementById('hud-commentary-text'),
    dialogSetup: document.getElementById('dialog-setup'),
    dialogPause: document.getElementById('dialog-pause'),
    dialogFulltime: document.getElementById('dialog-fulltime'),
    setupMode: document.getElementById('setup-mode'),
    setupFormation: document.getElementById('setup-formation'),
    setupWeather: document.getElementById('setup-weather'),
    setupDuration: document.getElementById('setup-duration'),
    setupDifficulty: document.getElementById('setup-difficulty'),
    homePrev: document.getElementById('home-prev'),
    homeNext: document.getElementById('home-next'),
    awayPrev: document.getElementById('away-prev'),
    awayNext: document.getElementById('away-next'),
    setupHomeCrest: document.getElementById('setup-home-crest'),
    setupHomeName: document.getElementById('setup-home-name'),
    setupHomeStyle: document.getElementById('setup-home-style'),
    setupHomeRatings: document.getElementById('setup-home-ratings'),
    setupAwayCrest: document.getElementById('setup-away-crest'),
    setupAwayName: document.getElementById('setup-away-name'),
    setupAwayStyle: document.getElementById('setup-away-style'),
    setupAwayRatings: document.getElementById('setup-away-ratings'),
    btnKickoff: document.getElementById('btn-kickoff'),
    btnResume: document.getElementById('btn-resume'),
    btnPauseRestart: document.getElementById('btn-pause-restart'),
    btnPauseSetup: document.getElementById('btn-pause-setup'),
    btnCupNext: document.getElementById('btn-cup-next'),
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnFtSetup: document.getElementById('btn-ft-setup'),
    ftBadge: document.getElementById('fulltime-badge'),
    ftTrophyPill: document.getElementById('ft-trophy-pill'),
    ftTitle: document.getElementById('fulltime-title'),
    ftHomeName: document.getElementById('ft-home-name'),
    ftAwayName: document.getElementById('ft-away-name'),
    ftHomeCrest: document.getElementById('ft-home-crest'),
    ftAwayCrest: document.getElementById('ft-away-crest'),
    ftHomeScore: document.getElementById('ft-home-score'),
    ftAwayScore: document.getElementById('ft-away-score'),
    ftPensNote: document.getElementById('ft-pens-note'),
    ftMotmCanvas: document.getElementById('ft-motm-canvas'),
    ftMotmName: document.getElementById('ft-motm-name'),
    ftMotmSub: document.getElementById('ft-motm-sub'),
    ftMotmRating: document.getElementById('ft-motm-rating'),
    ftShotmapCanvas: document.getElementById('ft-shotmap-canvas'),
    ftCupBracket: document.getElementById('ft-cup-bracket'),
    ftStatsTable: document.getElementById('ft-stats-table'),
    ftGoalTimeline: document.getElementById('ft-goal-timeline'),
  };

  let selectedDuration = 180;
  let selectedDifficulty = 'pro';
  let selectedMode = 'quick';
  let selectedFormation = '2-2-1';
  let selectedWeather = 'golden';
  let homeClubIdx = 0;
  let awayClubIdx = 1;

  function renderClubRatings(container, club) {
    const color = club.kit.crowdPrimary;
    const rows = [
      ['PACE', club.ratings.pace],
      ['SHOT', club.ratings.shot],
      ['PASS', club.ratings.pass],
    ].map(([label, val]) => {
      const row = document.createElement('div');
      row.className = 'club-rating-row';
      const lbl = document.createElement('span');
      lbl.textContent = label;
      const track = document.createElement('div');
      track.className = 'club-rating-track';
      const fill = document.createElement('div');
      fill.className = 'club-rating-fill';
      fill.style.width = `${val}%`;
      fill.style.background = color;
      track.appendChild(fill);
      const num = document.createElement('span');
      num.textContent = String(val);
      row.append(lbl, track, num);
      return row;
    });
    container.replaceChildren(...rows);
  }

  function syncTeamBranding() {
    const homeClub = CLUB_LIST[homeClubIdx] ?? CLUBS.crimson;
    const awayClub = CLUB_LIST[awayClubIdx] ?? CLUBS.alba;

    els.setupHomeCrest.replaceChildren(createClubCrestSvg(homeClub.crest, 34));
    els.setupHomeName.textContent = homeClub.name;
    els.setupHomeStyle.textContent = homeClub.style;
    renderClubRatings(els.setupHomeRatings, homeClub);

    els.setupAwayCrest.replaceChildren(createClubCrestSvg(awayClub.crest, 34));
    els.setupAwayName.textContent = awayClub.name;
    els.setupAwayStyle.textContent = awayClub.style;
    renderClubRatings(els.setupAwayRatings, awayClub);

    els.homeCode.textContent = TEAMS.home.code;
    els.awayCode.textContent = TEAMS.away.code;
    els.homeCrest.replaceChildren(createClubCrestSvg(TEAMS.home.crest, 22));
    els.awayCrest.replaceChildren(createClubCrestSvg(TEAMS.away.crest, 22));
    els.homePlate.style.background = TEAMS.home.kit.crowdPrimary;
    els.awayPlate.style.background = TEAMS.away.kit.crowdPrimary;
    els.playerCard.style.borderLeftColor = TEAMS.home.kit.crowdPrimary;
  }

  function cycleClub(side, delta) {
    const n = CLUB_LIST.length;
    if (side === 'home') {
      homeClubIdx = (homeClubIdx + delta + n) % n;
      if (homeClubIdx === awayClubIdx) {
        homeClubIdx = (homeClubIdx + delta + n) % n;
      }
    } else {
      awayClubIdx = (awayClubIdx + delta + n) % n;
      if (awayClubIdx === homeClubIdx) {
        awayClubIdx = (awayClubIdx + delta + n) % n;
      }
    }
    notifyPreviewChanged();
    syncTeamBranding();
  }

  function notifyPreviewChanged() {
    if (callbacks.onPreviewChanged) {
      callbacks.onPreviewChanged(getSelectedOptions());
    }
  }

  els.homePrev.addEventListener('click', () => cycleClub('home', -1));
  els.homeNext.addEventListener('click', () => cycleClub('home', 1));
  els.awayPrev.addEventListener('click', () => cycleClub('away', -1));
  els.awayNext.addEventListener('click', () => cycleClub('away', 1));

  function bindSegmented(container, attr, onSelect) {
    if (!container) return;
    container.addEventListener('click', (event) => {
      const btn = event.target.closest('button');
      if (!btn || !btn.dataset[attr]) return;
      for (const child of container.querySelectorAll('button')) {
        const active = child === btn;
        child.classList.toggle('is-selected', active);
        child.setAttribute('aria-pressed', active ? 'true' : 'false');
      }
      onSelect(btn.dataset[attr]);
    });
  }

  bindSegmented(els.setupMode, 'mode', (val) => {
    selectedMode = val || 'quick';
    els.btnKickoff.textContent =
      selectedMode === 'cup' ? 'START INKED CUP!' : selectedMode === 'shootout' ? 'START SHOOTOUT!' : 'KICK OFF!';
  });

  bindSegmented(els.setupFormation, 'formation', (val) => {
    selectedFormation = val || '2-2-1';
    notifyPreviewChanged();
  });

  bindSegmented(els.setupWeather, 'weather', (val) => {
    selectedWeather = val || 'golden';
    notifyPreviewChanged();
  });

  bindSegmented(els.setupDuration, 'duration', (val) => {
    selectedDuration = Number(val) || 180;
  });

  bindSegmented(els.setupDifficulty, 'difficulty', (val) => {
    selectedDifficulty = val || 'pro';
  });

  if (els.mentalityGroup) {
    els.mentalityGroup.addEventListener('click', (event) => {
      const btn = event.target.closest('button');
      if (!btn || !btn.dataset.mentality) return;
      if (callbacks.onSetMentality) callbacks.onSetMentality(btn.dataset.mentality);
    });
  }

  function getSelectedOptions() {
    return {
      matchMode: selectedMode,
      homeFormation: selectedFormation,
      weatherMode: selectedWeather,
      durationSec: selectedDuration,
      difficulty: selectedDifficulty,
      homeClubId: CLUB_LIST[homeClubIdx].id,
      awayClubId: CLUB_LIST[awayClubIdx].id,
    };
  }

  els.btnKickoff.addEventListener('click', () => {
    if (els.dialogSetup.open) els.dialogSetup.close();
    if (callbacks.onStartMatch) callbacks.onStartMatch(getSelectedOptions());
  });

  els.btnMenuMute.addEventListener('click', () => {
    if (callbacks.onToggleMute) callbacks.onToggleMute();
  });

  els.btnPause.addEventListener('click', () => {
    if (callbacks.onTogglePause) callbacks.onTogglePause();
  });

  els.btnRestart.addEventListener('click', () => {
    if (callbacks.onRestartMatch) callbacks.onRestartMatch();
  });

  els.btnMute.addEventListener('click', () => {
    if (callbacks.onToggleMute) callbacks.onToggleMute();
  });

  if (els.btnVoice) {
    els.btnVoice.addEventListener('click', () => {
      if (callbacks.onToggleVoice) callbacks.onToggleVoice();
    });
  }

  if (els.btnFullscreen) {
    els.btnFullscreen.addEventListener('click', () => {
      if (callbacks.onToggleFullscreen) callbacks.onToggleFullscreen();
    });
  }

  els.btnResume.addEventListener('click', () => {
    if (els.dialogPause.open) els.dialogPause.close();
    if (callbacks.onResumeMatch) callbacks.onResumeMatch();
  });

  els.dialogPause.addEventListener('cancel', () => {
    if (callbacks.onResumeMatch) callbacks.onResumeMatch();
  });

  els.btnPauseRestart.addEventListener('click', () => {
    if (els.dialogPause.open) els.dialogPause.close();
    if (callbacks.onRestartMatch) callbacks.onRestartMatch();
  });

  els.btnPauseSetup.addEventListener('click', () => {
    if (els.dialogPause.open) els.dialogPause.close();
    if (callbacks.onOpenMainMenu) callbacks.onOpenMainMenu();
    openSetupDialog();
  });

  els.btnCupNext.addEventListener('click', () => {
    if (els.dialogFulltime.open) els.dialogFulltime.close();
    if (callbacks.onAdvanceCup) callbacks.onAdvanceCup();
  });

  els.btnPlayAgain.addEventListener('click', () => {
    if (els.dialogFulltime.open) els.dialogFulltime.close();
    if (callbacks.onRestartMatch) callbacks.onRestartMatch();
  });

  els.btnFtSetup.addEventListener('click', () => {
    if (els.dialogFulltime.open) els.dialogFulltime.close();
    if (callbacks.onOpenMainMenu) callbacks.onOpenMainMenu();
    openSetupDialog();
  });

  function closeAllDialogs() {
    if (els.dialogSetup.open) els.dialogSetup.close();
    if (els.dialogPause.open) els.dialogPause.close();
    if (els.dialogFulltime.open) els.dialogFulltime.close();
  }

  function openSetupDialog() {
    closeAllDialogs();
    syncTeamBranding();
    els.dialogSetup.showModal();
  }

  function openPauseDialog() {
    closeAllDialogs();
    els.dialogPause.showModal();
  }

  function renderStatRow(label, homeVal, awayVal, homeText, awayText) {
    const total = Math.max(0.01, homeVal + awayVal);
    const homePct = Math.round((homeVal / total) * 100);
    const awayPct = 100 - homePct;

    const row = document.createElement('div');
    row.className = 'stat-row';

    const left = document.createElement('span');
    left.className = 'stat-val stat-val--home';
    left.textContent = homeText;

    const mid = document.createElement('div');
    mid.className = 'stat-mid';
    const nameEl = document.createElement('span');
    nameEl.className = 'stat-name';
    nameEl.textContent = label;
    const bar = document.createElement('div');
    bar.className = 'stat-bar';
    const barH = document.createElement('div');
    barH.className = 'stat-bar__home';
    barH.style.width = `${homePct}%`;
    barH.style.background = TEAMS.home.kit.crowdPrimary;
    const barA = document.createElement('div');
    barA.className = 'stat-bar__away';
    barA.style.width = `${awayPct}%`;
    barA.style.background = TEAMS.away.kit.crowdPrimary;
    bar.append(barH, barA);
    mid.append(nameEl, bar);

    const right = document.createElement('span');
    right.className = 'stat-val stat-val--away';
    right.textContent = awayText;

    row.append(left, mid, right);
    return row;
  }

  function renderCupBracketBox(cup) {
    if (!cup || !cup.active) {
      els.ftCupBracket.hidden = true;
      return;
    }
    const cCode = (id) => (CLUBS[id] ? CLUBS[id].code : 'TBD');
    const fmtScore = (m) => (m.homeScore === null ? 'vs' : `${m.homeScore}-${m.awayScore}`);

    const title = document.createElement('div');
    title.className = 'cup-bracket-title';
    title.textContent = 'INKED CUP BRACKET';

    const row1 = document.createElement('div');
    row1.className = 'cup-bracket-row';
    row1.innerHTML = `<span>SF1: ${cCode(cup.semi1.homeId)} ${fmtScore(cup.semi1)} ${cCode(cup.semi1.awayId)}</span><span>SF2: ${cCode(cup.semi2.homeId)} ${fmtScore(cup.semi2)} ${cCode(cup.semi2.awayId)}</span>`;

    const row2 = document.createElement('div');
    row2.className = 'cup-bracket-row';
    const champName = cup.championId && CLUBS[cup.championId] ? CLUBS[cup.championId].code : 'TBD';
    row2.innerHTML = `<span>FINAL: ${cCode(cup.final.homeId)} ${fmtScore(cup.final)} ${cCode(cup.final.awayId)}</span><span>CUP: ${champName}</span>`;

    els.ftCupBracket.replaceChildren(title, row1, row2);
    els.ftCupBracket.hidden = false;
  }

  function openFulltimeDialog(state, cupOutcome = null) {
    closeAllDialogs();
    els.ftHomeName.textContent = TEAMS.home.name;
    els.ftAwayName.textContent = TEAMS.away.name;
    els.ftHomeCrest.replaceChildren(createClubCrestSvg(TEAMS.home.crest, 30));
    els.ftAwayCrest.replaceChildren(createClubCrestSvg(TEAMS.away.crest, 30));
    els.ftHomeScore.textContent = String(state.score.home);
    els.ftAwayScore.textContent = String(state.score.away);

    if (state.shootout && state.shootout.winnerTeam) {
      els.ftPensNote.hidden = false;
      els.ftPensNote.textContent = `(${state.shootout.homeScore}-${state.shootout.awayScore} PENS)`;
    } else {
      els.ftPensNote.hidden = true;
    }

    const cupStageText =
      state.cup && state.cup.active
        ? state.cup.stage === 'semifinal'
          ? ' · INKED CUP SEMIFINAL'
          : ' · INKED CUP FINAL'
        : '';
    els.ftBadge.textContent = `FULL TIME · 90:00 · ${state.difficulty.toUpperCase()}${cupStageText}`;

    const wonCup = Boolean(cupOutcome?.wonCup || (state.cup && state.cup.championId === state.cup.userClubId));
    els.ftTrophyPill.hidden = !wonCup;

    const homeWon =
      state.score.home > state.score.away ||
      (state.score.home === state.score.away && state.shootout?.winnerTeam === 'home');
    const awayWon =
      state.score.away > state.score.home ||
      (state.score.home === state.score.away && state.shootout?.winnerTeam === 'away');

    if (wonCup) {
      els.ftTitle.textContent = `${TEAMS.home.name} LIFT THE CUP!`;
    } else if (homeWon) {
      els.ftTitle.textContent = `${TEAMS.home.name} WIN`;
    } else if (awayWon) {
      els.ftTitle.textContent = `${TEAMS.away.name} WIN`;
    } else {
      els.ftTitle.textContent = 'FULL-TIME DRAW';
    }

    // Man of the Match Bean-Head Portrait Card
    const motm = computeManOfTheMatch(state);
    renderMotmPortraitCanvas(els.ftMotmCanvas, motm);
    els.ftMotmName.textContent = `#${motm.player.num} ${motm.player.name}`;
    els.ftMotmSub.textContent = `${motm.teamCode} · ${motm.goalsScored} GOAL${motm.goalsScored === 1 ? '' : 'S'} · ${motm.player.role}`;
    els.ftMotmRating.textContent = motm.rating.toFixed(1);

    // Hand-inked Mini Pitch Shot Map Canvas
    renderShotMapCanvas(els.ftShotmapCanvas, state);
    renderCupBracketBox(state.cup);

    els.btnCupNext.hidden = !cupOutcome?.advancedToFinal;
    els.btnPlayAgain.hidden = Boolean(cupOutcome?.advancedToFinal);

    const totalPoss = Math.max(0.01, state.stats.home.possessionSec + state.stats.away.possessionSec);
    const homePoss = Math.round((state.stats.home.possessionSec / totalPoss) * 100);
    const awayPoss = 100 - homePoss;
    const homeXG = Number(state.stats.home.xg ?? 0);
    const awayXG = Number(state.stats.away.xg ?? 0);

    els.ftStatsTable.replaceChildren(
      renderStatRow('Expected Goals (xG)', homeXG, awayXG, homeXG.toFixed(2), awayXG.toFixed(2)),
      renderStatRow('Possession', homePoss, awayPoss, `${homePoss}%`, `${awayPoss}%`),
      renderStatRow(
        'Shots (On Target)',
        state.stats.home.shots,
        state.stats.away.shots,
        `${state.stats.home.shots} (${state.stats.home.shotsOnTarget})`,
        `${state.stats.away.shots} (${state.stats.away.shotsOnTarget})`
      ),
      renderStatRow(
        'Passes Completed',
        state.stats.home.passesCompleted,
        state.stats.away.passesCompleted,
        `${state.stats.home.passesCompleted}/${state.stats.home.passesAttempted}`,
        `${state.stats.away.passesCompleted}/${state.stats.away.passesAttempted}`
      ),
      renderStatRow(
        'Tackles Won',
        state.stats.home.tacklesWon,
        state.stats.away.tacklesWon,
        String(state.stats.home.tacklesWon),
        String(state.stats.away.tacklesWon)
      ),
      renderStatRow(
        'Keeper Saves',
        state.stats.home.saves,
        state.stats.away.saves,
        String(state.stats.home.saves),
        String(state.stats.away.saves)
      )
    );

    const chips = state.goals.map((g) => {
      const chip = document.createElement('span');
      chip.className = `goal-chip goal-chip--${g.team}`;
      chip.textContent = `${g.minute}' ${g.scorerName} (#${g.scorerNum})`;
      return chip;
    });
    if (chips.length === 0) {
      const empty = document.createElement('span');
      empty.className = 'goal-chip';
      empty.textContent = 'Goalless tactical battle';
      chips.push(empty);
    }
    els.ftGoalTimeline.replaceChildren(...chips);

    els.dialogFulltime.showModal();
  }

  function syncHud(state) {
    els.homeScore.textContent = String(state.score.home);
    els.awayScore.textContent = String(state.score.away);

    const formatted = formatClockDisplay(state.clock);
    els.half.textContent = state.phase === 'shootout' ? 'PENS' : formatted.halfLabel;
    els.clock.textContent = state.phase === 'shootout' ? 'SO' : formatted.timeText;

    // Live Tactical & Stadium Telemetry Strip
    if (state.cup && state.cup.active) {
      els.cupBadge.hidden = false;
      els.cupBadge.textContent = state.cup.stage === 'final' ? 'CUP FINAL' : 'CUP SEMI';
    } else {
      els.cupBadge.hidden = true;
    }

    if (state.tactics) {
      els.formationBadge.textContent = state.tactics.homeFormation;
      for (const btn of els.mentalityGroup.querySelectorAll('button')) {
        btn.classList.toggle('is-active', btn.dataset.mentality === state.tactics.homeMentality);
      }
    }
    if (state.weather) {
      els.windBadge.textContent = formatWindLabel(state.weather);
      els.atmoBadge.textContent = getAtmospherePreset(state.weather).label;
    }

    if (state.statusPill) {
      els.statusPill.hidden = false;
      els.statusPill.textContent = state.statusPill;
    } else {
      els.statusPill.hidden = true;
    }

    if (state.banner.visible && state.phase !== 'replay') {
      els.banner.hidden = false;
      els.banner.dataset.team = state.banner.team;
      els.bannerTag.textContent = state.banner.tag;
      els.bannerTitle.textContent = state.banner.title;
      els.bannerSub.textContent = state.banner.subtext;
    } else {
      els.banner.hidden = true;
    }

    if (state.commentary && els.commentaryText && els.commentaryBox) {
      els.commentaryText.textContent = state.commentary.text;
      els.commentaryBox.dataset.mood = state.commentary.mood || 'live';
    }

    const active = getActivePlayer(state);
    if (active) {
      els.playerNum.textContent = String(active.num);
      els.playerName.textContent = active.name;
      els.playerRole.textContent = active.role;
      const staPct = Math.max(0, Math.min(100, Math.round(active.stamina)));
      els.staminaBar.style.width = `${staPct}%`;
      els.staminaBar.style.background =
        staPct > 28 ? 'linear-gradient(90deg, #16a34a, #4ade80)' : 'linear-gradient(90deg, #ea580c, #facc15)';
    }

    const pwrPct = state.isChargingShot ? Math.round(state.shotCharge * 100) : 0;
    els.powerBar.style.width = `${pwrPct}%`;
  }

  function setMutedVisual(isMuted) {
    els.btnMute.classList.toggle('is-muted', isMuted);
    els.btnMute.setAttribute('aria-pressed', isMuted ? 'true' : 'false');
    els.btnMute.setAttribute('aria-label', isMuted ? 'Unmute sound' : 'Mute sound');
    els.btnMenuMute.textContent = isMuted ? 'SOUND: OFF' : 'SOUND: ON';
    const waves = document.getElementById('icon-sound-waves');
    const slash = document.getElementById('icon-sound-slash');
    if (waves) waves.style.opacity = isMuted ? '0.2' : '1';
    if (slash) slash.hidden = !isMuted;
  }

  function setVoiceVisual(enabled) {
    if (!els.btnVoice) return;
    els.btnVoice.classList.toggle('is-muted', !enabled);
    els.btnVoice.setAttribute('aria-pressed', enabled ? 'true' : 'false');
    const slash = document.getElementById('icon-voice-slash');
    if (slash) slash.hidden = Boolean(enabled);
  }

  function setFullscreenVisual(isFs) {
    if (!els.btnFullscreen) return;
    els.btnFullscreen.setAttribute('aria-pressed', isFs ? 'true' : 'false');
    els.btnFullscreen.setAttribute('aria-label', isFs ? 'Exit fullscreen' : 'Enter fullscreen');
    const enterIcon = document.getElementById('icon-fs-enter');
    const exitIcon = document.getElementById('icon-fs-exit');
    if (enterIcon) enterIcon.hidden = Boolean(isFs);
    if (exitIcon) exitIcon.hidden = !isFs;
  }

  syncTeamBranding();

  return {
    syncHud,
    syncTeamBranding,
    openSetupDialog,
    openPauseDialog,
    openFulltimeDialog,
    closeAllDialogs,
    setMutedVisual,
    setVoiceVisual,
    setFullscreenVisual,
    getSelectedOptions,
  };
}
