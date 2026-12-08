// 4-Club Inked Cup knockout bracket engine: Semifinals -> Cup Final -> Trophy Ceremony.

import { CLUB_LIST, CLUBS } from './config.js';
import { createSeededRng } from './random.js';

export function createCupTournament(userClubId = 'crimson', seed = Date.now()) {
  const rng = createSeededRng(seed);
  const userClub = CLUBS[userClubId] ?? CLUBS.crimson;
  const others = CLUB_LIST.filter((c) => c.id !== userClub.id);

  // Pair user against a rival in Semifinal 1, remaining two clubs clash in Semifinal 2
  const semi1Away = others[0] ?? CLUBS.alba;
  const semi2Home = others[1] ?? CLUBS.solar;
  const semi2Away = others[2] ?? CLUBS.violet;

  // Pre-simulate Semifinal 2 score with realistic cup drama
  const s2h = Math.floor(rng.range(1, 4));
  let s2a = Math.floor(rng.range(0, 4));
  if (s2h === s2a) s2a = s2h === 3 ? 2 : s2h + 1;
  const semi2Winner = s2h > s2a ? semi2Home : semi2Away;

  return {
    active: true,
    stage: 'semifinal', // 'semifinal' | 'final' | 'complete'
    userClubId: userClub.id,
    semi1: {
      homeId: userClub.id,
      awayId: semi1Away.id,
      homeScore: null,
      awayScore: null,
      penHome: null,
      penAway: null,
      winnerId: null,
    },
    semi2: {
      homeId: semi2Home.id,
      awayId: semi2Away.id,
      homeScore: s2h,
      awayScore: s2a,
      winnerId: semi2Winner.id,
    },
    final: {
      homeId: null,
      awayId: semi2Winner.id,
      homeScore: null,
      awayScore: null,
      penHome: null,
      penAway: null,
      winnerId: null,
    },
    championId: null,
  };
}

export function getCupCurrentOpponentId(cup) {
  if (!cup || !cup.active) return 'alba';
  if (cup.stage === 'semifinal') return cup.semi1.awayId;
  return cup.final.awayId;
}

export function getCupStageLabel(cup) {
  if (!cup || !cup.active) return '';
  if (cup.stage === 'semifinal') return 'INKED CUP · SEMIFINAL';
  if (cup.stage === 'final') return 'INKED CUP · FINAL';
  return cup.championId === cup.userClubId ? 'INKED CUP CHAMPIONS!' : 'INKED CUP RUNNER-UP';
}

export function recordCupMatchResult(cup, homeScore, awayScore, shootout = null) {
  if (!cup || !cup.active) return null;

  let userWon = homeScore > awayScore;
  if (homeScore === awayScore && shootout) {
    userWon = shootout.homeScore > shootout.awayScore;
  }

  if (cup.stage === 'semifinal') {
    cup.semi1.homeScore = homeScore;
    cup.semi1.awayScore = awayScore;
    if (shootout) {
      cup.semi1.penHome = shootout.homeScore;
      cup.semi1.penAway = shootout.awayScore;
    }
    cup.semi1.winnerId = userWon ? cup.semi1.homeId : cup.semi1.awayId;
    cup.final.homeId = cup.semi1.winnerId;

    if (userWon) {
      cup.stage = 'final';
      return { advancedToFinal: true, eliminated: false, wonCup: false };
    }
    cup.stage = 'complete';
    cup.championId = cup.semi2.winnerId;
    return { advancedToFinal: false, eliminated: true, wonCup: false };
  }

  if (cup.stage === 'final') {
    cup.final.homeScore = homeScore;
    cup.final.awayScore = awayScore;
    if (shootout) {
      cup.final.penHome = shootout.homeScore;
      cup.final.penAway = shootout.awayScore;
    }
    cup.final.winnerId = userWon ? cup.final.homeId : cup.final.awayId;
    cup.championId = cup.final.winnerId;
    cup.stage = 'complete';
    return { advancedToFinal: false, eliminated: !userWon, wonCup: userWon };
  }

  return null;
}

export function buildDemoCupFinalState() {
  const cup = createCupTournament('crimson', 19);
  cup.semi1.homeId = 'crimson';
  cup.semi1.awayId = 'solar';
  cup.semi1.homeScore = 2;
  cup.semi1.awayScore = 1;
  cup.semi1.winnerId = 'crimson';
  cup.semi2.homeId = 'alba';
  cup.semi2.awayId = 'violet';
  cup.semi2.homeScore = 3;
  cup.semi2.awayScore = 2;
  cup.semi2.winnerId = 'alba';
  cup.final.homeId = 'crimson';
  cup.final.awayId = 'alba';
  cup.stage = 'final';
  return cup;
}
