// Every tuning number and colour in one place. The playfield is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule depends on screen size.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Total laps to win. */
export const LAPS = 3;

/** Number of karts in the race, player included. */
export const KART_COUNT = 6;

export const KART = {
  accel: 520,
  brake: 720,
  maxSpeed: 340,
  boostSpeed: 480,
  reverseSpeed: -110,
  turnRate: 2.6,             // radians a second at full speed
  driftTurnBonus: 1.9,       // extra steering while drifting
  driftSlide: 0.55,          // sideways slip while drifting
  driftChargeTime: 0.9,      // seconds of drift for a mini-turbo
  driftBoostTime: 0.8,
  grassMaxSpeed: 130,
  wallBounce: 0.45,
  spinTime: 1.1,             // seconds a rocket or oil spin lasts
  radius: 14,
};

export const AI = {
  lookahead: 62,             // metres of track ahead the AI steers toward
  skillMin: 0.78,            // slowest AI's top-speed fraction
  skillMax: 0.99,            // fastest AI's
  rubberBandAhead: 0.97,     // AI ahead of the player runs at this fraction
  rubberBandBehind: 1.06,    // AI behind the player runs at this fraction
  fireRange: 260,
  useItemDelay: 0.9,
};

export const ITEM = {
  boxRespawn: 4.0,
  boostTime: 1.5,
  rocketSpeed: 560,
  rocketLife: 2.6,
  oilLife: 7.0,
  shieldTime: 3.0,
  weightBoost: 0.34,
  weightRocket: 0.30,
  weightOil: 0.18,
  weightShield: 0.18,
};

/** Seconds of countdown before the lights go green. */
export const COUNTDOWN = 3.2;

export const PALETTE = {
  sky: '#101725',
  grass: '#1d3a24',
  grass2: '#224429',
  road: '#3a3f4d',
  roadAlt: '#414757',
  kerbRed: '#d5483f',
  kerbWhite: '#e8e4d8',
  startLine: '#f2f0e8',
  text: '#eef1f5',
  panel: 'rgba(14,18,28,0.82)',
  muted: '#8b93a3',
  gold: '#f2c94c',
  boost: '#ffb54a',
};

/** Karts, distinct by colour and name (original names, no commercial game). */
export const ROSTER = [
  { name: 'You',       color: '#4fc3f7', accent: '#1266a8', isPlayer: true },
  { name: 'Vexa',      color: '#e5534b', accent: '#7a1f1c' },
  { name: 'Boltz',     color: '#f2c94c', accent: '#8a6a12' },
  { name: 'Mossling',  color: '#5fd08a', accent: '#1d5c38' },
  { name: 'Nyxie',     color: '#b28cf2', accent: '#4d2d7a' },
  { name: 'Crank',     color: '#f28a5f', accent: '#8a3c1e' },
];

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
