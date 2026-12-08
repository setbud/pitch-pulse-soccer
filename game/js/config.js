// Core geometry, team rosters, kits, physics constants, and difficulty profiles for Pitch Pulse.

export const VIEWPORT = {
  width: 1280,
  height: 720,
};

export const PITCH = {
  left: 96,
  top: 102,
  width: 1088,
  height: 520,
  get right() {
    return this.left + this.width;
  },
  get bottom() {
    return this.top + this.height;
  },
  get centerX() {
    return this.left + this.width * 0.5;
  },
  get centerY() {
    return this.top + this.height * 0.5;
  },
  centerCircleRadius: 74,
  penaltyBoxWidth: 164,
  penaltyBoxHeight: 316,
  goalBoxWidth: 56,
  goalBoxHeight: 184,
  penaltySpotOffset: 114,
  cornerArcRadius: 20,
  goalWidth: 160,
  goalDepth: 44,
  goalHeight: 64,
};

export const PHYSICS = {
  fixedDt: 1 / 60,
  ballRadius: 8.5,
  playerRadius: 15.5,
  gravityZ: 540,
  ballTurfDrag: 1.52,
  ballAirDrag: 0.34,
  ballBounceRestitution: 0.56,
  ballSpinAcceleration: 135,
  maxBallSpeed: 810,
  playerBaseSpeed: 188,
  playerSprintBonus: 74,
  playerCarrierPenalty: 0.92,
  playerAccel: 940,
  staminaDrainPerSec: 26,
  staminaRecoverIdle: 18,
  staminaRecoverJog: 10,
  staminaLowThreshold: 22,
  tackleDuration: 0.28,
  tackleCooldown: 0.88,
  tackleReach: 34,
  passBaseSpeed: 425,
  passMaxSpeed: 580,
  lobBaseSpeed: 350,
  lobVerticalSpeed: 230,
  shotMinSpeed: 470,
  shotMaxSpeed: 785,
  shotMaxChargeSec: 0.78,
  shotMinVertical: 72,
  shotMaxVertical: 232,
  keeperDiveSpeed: 232,
  keeperCatchRadius: 18,
};

export const DIFFICULTY_PROFILES = {
  amateur: {
    label: 'Amateur',
    aiSpeedFactor: 0.84,
    aiReactionDelay: 0.32,
    aiPassAccuracy: 0.84,
    aiShotAccuracy: 0.76,
    aiPressAggression: 0.62,
    keeperReflex: 0.72,
  },
  pro: {
    label: 'Pro',
    aiSpeedFactor: 0.96,
    aiReactionDelay: 0.16,
    aiPassAccuracy: 0.93,
    aiShotAccuracy: 0.88,
    aiPressAggression: 0.84,
    keeperReflex: 0.88,
  },
  champion: {
    label: 'Champion',
    aiSpeedFactor: 1.04,
    aiReactionDelay: 0.08,
    aiPassAccuracy: 0.97,
    aiShotAccuracy: 0.94,
    aiPressAggression: 0.98,
    keeperReflex: 0.97,
  },
};

export const CLUBS = {
  crimson: {
    id: 'crimson',
    name: 'CRIMSON BAY',
    code: 'CRB',
    style: 'BALANCED ATTACK',
    ratings: { pace: 88, shot: 90, pass: 86 },
    kit: {
      jersey: '#e63946',
      stripe: '#ffb703',
      shorts: '#1d2d44',
      number: '#ffffff',
      keeperJersey: '#fb8500',
      keeperStripe: '#241914',
      crowdPrimary: '#e63946',
      crowdAccent: '#ffb703',
      pattern: 'trim',
    },
    crest: { fill: '#e63946', stroke: '#ffb703', glyph: 'chevron', glyphColor: '#ffb703' },
    players: [
      { num: 1, name: 'KORS', role: 'GK', pace: 0.92, power: 0.95, trait: 'cap' },
      { num: 4, name: 'SILVA', role: 'LCB', pace: 0.96, power: 0.92, trait: 'stache' },
      { num: 5, name: 'OKAFOR', role: 'RCB', pace: 0.95, power: 0.94, trait: 'beard' },
      { num: 7, name: 'SATO', role: 'LM', pace: 1.05, power: 0.96, trait: 'tuft' },
      { num: 10, name: 'MOREL', role: 'RM', pace: 1.03, power: 1.0, trait: 'curls' },
      { num: 9, name: 'VANCE', role: 'ST', pace: 1.07, power: 1.08, trait: 'band' },
    ],
  },
  alba: {
    id: 'alba',
    name: 'ALBA UNITED',
    code: 'ALB',
    style: 'TIKI-TAKA PASSING',
    ratings: { pace: 86, shot: 85, pass: 93 },
    kit: {
      jersey: '#fffdf8',
      stripe: '#2563eb',
      shorts: '#1d4ed8',
      number: '#241914',
      keeperJersey: '#8338ec',
      keeperStripe: '#fffdf8',
      crowdPrimary: '#2563eb',
      crowdAccent: '#fffdf8',
      pattern: 'sash',
    },
    crest: { fill: '#fffdf8', stroke: '#2563eb', glyph: 'star', glyphColor: '#2563eb' },
    players: [
      { num: 1, name: 'NOVAK', role: 'GK', pace: 0.92, power: 0.95, trait: 'cap' },
      { num: 3, name: 'LIND', role: 'LCB', pace: 0.96, power: 0.92, trait: 'tuft' },
      { num: 6, name: 'DUARTE', role: 'RCB', pace: 0.95, power: 0.94, trait: 'stache' },
      { num: 8, name: 'TARIQ', role: 'LM', pace: 1.03, power: 0.96, trait: 'beard' },
      { num: 11, name: 'CHEN', role: 'RM', pace: 1.05, power: 1.0, trait: 'curls' },
      { num: 19, name: 'BELL', role: 'ST', pace: 1.06, power: 1.06, trait: 'band' },
    ],
  },
  solar: {
    id: 'solar',
    name: 'SOLAR FLARE',
    code: 'SOL',
    style: 'BLITZ COUNTER',
    ratings: { pace: 94, shot: 88, pass: 84 },
    kit: {
      jersey: '#f97316',
      stripe: '#241914',
      shorts: '#241914',
      number: '#ffffff',
      keeperJersey: '#0ea5e9',
      keeperStripe: '#fffdf8',
      crowdPrimary: '#f97316',
      crowdAccent: '#fde047',
      pattern: 'sash',
    },
    crest: { fill: '#f97316', stroke: '#241914', glyph: 'bolt', glyphColor: '#fef08a' },
    players: [
      { num: 1, name: 'DIAZ', role: 'GK', pace: 0.95, power: 0.95, trait: 'cap' },
      { num: 2, name: 'KATO', role: 'LCB', pace: 1.0, power: 0.91, trait: 'tuft' },
      { num: 4, name: 'BANDA', role: 'RCB', pace: 0.99, power: 0.93, trait: 'beard' },
      { num: 14, name: 'CRUZ', role: 'LM', pace: 1.09, power: 0.95, trait: 'band' },
      { num: 17, name: 'SOLIS', role: 'RM', pace: 1.08, power: 0.98, trait: 'curls' },
      { num: 10, name: 'RAYO', role: 'ST', pace: 1.11, power: 1.05, trait: 'stache' },
    ],
  },
  violet: {
    id: 'violet',
    name: 'VIOLET CROWN',
    code: 'VLC',
    style: 'POWER STRIKERS',
    ratings: { pace: 85, shot: 94, pass: 87 },
    kit: {
      jersey: '#7c3aed',
      stripe: '#facc15',
      shorts: '#3b0764',
      number: '#ffffff',
      keeperJersey: '#14b8a6',
      keeperStripe: '#241914',
      crowdPrimary: '#7c3aed',
      crowdAccent: '#facc15',
      pattern: 'trim',
    },
    crest: { fill: '#7c3aed', stroke: '#facc15', glyph: 'crown', glyphColor: '#facc15' },
    players: [
      { num: 1, name: 'ORLOV', role: 'GK', pace: 0.92, power: 0.98, trait: 'cap' },
      { num: 5, name: 'MEYER', role: 'LCB', pace: 0.94, power: 0.97, trait: 'beard' },
      { num: 6, name: 'COSTA', role: 'RCB', pace: 0.94, power: 0.98, trait: 'stache' },
      { num: 8, name: 'NDIAYE', role: 'LM', pace: 1.02, power: 1.02, trait: 'curls' },
      { num: 11, name: 'VALE', role: 'RM', pace: 1.02, power: 1.04, trait: 'tuft' },
      { num: 9, name: 'DRAGO', role: 'ST', pace: 1.04, power: 1.13, trait: 'band' },
    ],
  },
};

export const CLUB_LIST = [CLUBS.crimson, CLUBS.alba, CLUBS.solar, CLUBS.violet];

const HOME_ANCHORS = [
  { ax: 0.04, ay: 0.5 },
  { ax: 0.24, ay: 0.3 },
  { ax: 0.24, ay: 0.7 },
  { ax: 0.48, ay: 0.22 },
  { ax: 0.48, ay: 0.78 },
  { ax: 0.66, ay: 0.5 },
];

const AWAY_ANCHORS = [
  { ax: 0.96, ay: 0.5 },
  { ax: 0.76, ay: 0.3 },
  { ax: 0.76, ay: 0.7 },
  { ax: 0.52, ay: 0.22 },
  { ax: 0.52, ay: 0.78 },
  { ax: 0.34, ay: 0.5 },
];

function buildTeamSlot(teamKey, club) {
  const anchors = teamKey === 'home' ? HOME_ANCHORS : AWAY_ANCHORS;
  return {
    key: teamKey,
    clubId: club.id,
    name: club.name,
    code: club.code,
    style: club.style,
    attackDir: teamKey === 'home' ? 1 : -1,
    kit: { ...club.kit },
    crest: { ...club.crest },
    roster: club.players.map((p, idx) => ({
      ...p,
      ax: anchors[idx].ax,
      ay: anchors[idx].ay,
    })),
  };
}

export const TEAMS = {
  home: buildTeamSlot('home', CLUBS.crimson),
  away: buildTeamSlot('away', CLUBS.alba),
};

export function applyMatchClubs(homeClubId = 'crimson', awayClubId = 'alba') {
  const homeClub = CLUBS[homeClubId] ?? CLUBS.crimson;
  let awayClub = CLUBS[awayClubId] ?? CLUBS.alba;
  if (awayClub.id === homeClub.id) {
    awayClub = CLUB_LIST.find((c) => c.id !== homeClub.id) ?? CLUBS.alba;
  }
  Object.assign(TEAMS.home, buildTeamSlot('home', homeClub));
  Object.assign(TEAMS.away, buildTeamSlot('away', awayClub));
}

export const ADVERTISING_BOARDS = [
  { label: 'PITCH PULSE', bg: '#fff3d6', accent: '#e63946' },
  { label: 'TOP BINS!', bg: '#dbeafe', accent: '#1d4ed8' },
  { label: 'NO HANDS!', bg: '#fef08a', accent: '#241914' },
  { label: 'GRASS FED', bg: '#dcfce7', accent: '#15803d' },
];
