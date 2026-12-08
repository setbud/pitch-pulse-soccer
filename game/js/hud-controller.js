// Broadcast HUD, 4-club Main Menu team selector, and native modal dialog controller for Pitch Pulse.

import { CLUB_LIST, CLUBS, TEAMS } from './config.js';
import { formatClockDisplay } from './match-clock.js';
import { getActivePlayer } from './match-state.js';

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
    btnMenuMute: document.getElementById('btn-menu-mute'),
    btnRestart: document.getElementById('btn-restart'),
    btnPause: document.getElementById('btn-pause'),
    dialogSetup: document.getElementById('dialog-setup'),
    dialogPause: document.getElementById('dialog-pause'),
    dialogFulltime: document.getElementById('dialog-fulltime'),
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
    btnPlayAgain: document.getElementById('btn-play-again'),
    btnFtSetup: document.getElementById('btn-ft-setup'),
    ftBadge: document.getElementById('fulltime-badge'),
    ftTitle: document.getElementById('fulltime-title'),
    ftHomeName: document.getElementById('ft-home-name'),
    ftAwayName: document.getElementById('ft-away-name'),
    ftHomeCrest: document.getElementById('ft-home-crest'),
    ftAwayCrest: document.getElementById('ft-away-crest'),
    ftHomeScore: document.getElementById('ft-home-score'),
    ftAwayScore: document.getElementById('ft-away-score'),
    ftStatsTable: document.getElementById('ft-stats-table'),
    ftGoalTimeline: document.getElementById('ft-goal-timeline'),
  };

  let selectedDuration = 180;
  let selectedDifficulty = 'pro';
  let homeClubIdx = 0; // Crimson Bay
  let awayClubIdx = 1; // Alba United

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

    // Update Main Menu cards
    els.setupHomeCrest.replaceChildren(createClubCrestSvg(homeClub.crest, 34));
    els.setupHomeName.textContent = homeClub.name;
    els.setupHomeStyle.textContent = homeClub.style;
    renderClubRatings(els.setupHomeRatings, homeClub);

    els.setupAwayCrest.replaceChildren(createClubCrestSvg(awayClub.crest, 34));
    els.setupAwayName.textContent = awayClub.name;
    els.setupAwayStyle.textContent = awayClub.style;
    renderClubRatings(els.setupAwayRatings, awayClub);

    // Update live Scoreboard & active-player accent colors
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
    if (callbacks.onTeamsChanged) {
      callbacks.onTeamsChanged(CLUB_LIST[homeClubIdx].id, CLUB_LIST[awayClubIdx].id);
    }
    syncTeamBranding();
  }

  els.homePrev.addEventListener('click', () => cycleClub('home', -1));
  els.homeNext.addEventListener('click', () => cycleClub('home', 1));
  els.awayPrev.addEventListener('click', () => cycleClub('away', -1));
  els.awayNext.addEventListener('click', () => cycleClub('away', 1));

  function bindSegmented(container, attr, onSelect) {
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

  bindSegmented(els.setupDuration, 'duration', (val) => {
    selectedDuration = Number(val) || 180;
  });

  bindSegmented(els.setupDifficulty, 'difficulty', (val) => {
    selectedDifficulty = val || 'pro';
  });

  function getSelectedOptions() {
    return {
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
    const total = Math.max(1, homeVal + awayVal);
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

  function openFulltimeDialog(state) {
    closeAllDialogs();
    els.ftHomeName.textContent = TEAMS.home.name;
    els.ftAwayName.textContent = TEAMS.away.name;
    els.ftHomeCrest.replaceChildren(createClubCrestSvg(TEAMS.home.crest, 30));
    els.ftAwayCrest.replaceChildren(createClubCrestSvg(TEAMS.away.crest, 30));
    els.ftHomeScore.textContent = String(state.score.home);
    els.ftAwayScore.textContent = String(state.score.away);
    els.ftBadge.textContent = `FULL TIME · 90:00 · ${state.difficulty.toUpperCase()}`;

    if (state.score.home > state.score.away) {
      els.ftTitle.textContent = `${TEAMS.home.name} WIN`;
    } else if (state.score.away > state.score.home) {
      els.ftTitle.textContent = `${TEAMS.away.name} WIN`;
    } else {
      els.ftTitle.textContent = 'FULL-TIME DRAW';
    }

    const totalPoss = Math.max(0.01, state.stats.home.possessionSec + state.stats.away.possessionSec);
    const homePoss = Math.round((state.stats.home.possessionSec / totalPoss) * 100);
    const awayPoss = 100 - homePoss;

    els.ftStatsTable.replaceChildren(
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
    els.half.textContent = formatted.halfLabel;
    els.clock.textContent = formatted.timeText;

    if (state.statusPill) {
      els.statusPill.hidden = false;
      els.statusPill.textContent = state.statusPill;
    } else {
      els.statusPill.hidden = true;
    }

    if (state.banner.visible) {
      els.banner.hidden = false;
      els.banner.dataset.team = state.banner.team;
      els.bannerTag.textContent = state.banner.tag;
      els.bannerTitle.textContent = state.banner.title;
      els.bannerSub.textContent = state.banner.subtext;
    } else {
      els.banner.hidden = true;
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

  syncTeamBranding();

  return {
    syncHud,
    syncTeamBranding,
    openSetupDialog,
    openPauseDialog,
    openFulltimeDialog,
    closeAllDialogs,
    setMutedVisual,
    getSelectedOptions,
  };
}
