// Gobble Rush — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 620 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** How far the turkey must run, in metres, to escape. */
export const ESCAPE_DISTANCE = 1000;

/** The turkey runs at this screen x; the world scrolls past it. */
export const TURKEY_X = 230;

export const TURKEY = {
  width: 64,
  height: 58,
  slideHeight: 30,
  gravity: 2800,
  jumpSpeed: 820,
  /** Holding jump past this long adds no more lift. */
  jumpHoldTime: 0.15,
  /** A jump pressed this long before landing still fires. */
  jumpBuffer: 0.12,
  /** After leaving the ground the turkey may still jump for this long. */
  coyoteTime: 0.1,
  invulnerable: 1.6,
  stumbleSlow: 0.55,
};

export const LIVES = 3;

/** The farmer starts this far behind the turkey (pixels); 0 means caught. */
export const FARMER = {
  startGap: 210,
  /** Gap closed each time the turkey stumbles. */
  gainOnHit: 78,
  /** Gap the turkey wins back per clean second of running. */
  recoverPerSecond: 14,
  /** Hiding in a haystack pushes the farmer back this far. */
  hidePushback: 90,
};

/** Base scroll speed (px/s) and how much faster each stage runs. */
export const SPEED = { base: 330, perStage: 55, sprint: 1.35 };

export const STAMINA = { max: 100, drain: 38, regen: 22 };

/** Metres where each stage begins; stage names shown in the HUD. */
export const STAGES = [
  { at: 0, name: 'FARMYARD', sub: 'Run for the fence!' },
  { at: 350, name: 'BARN', sub: 'Through the hayloft!' },
  { at: 700, name: 'KITCHEN', sub: 'Past the oven — almost free!' },
];

export const SPAWN = {
  /** Seconds between obstacle groups at stage 0; shrinks per stage.
   * Kept roomy on purpose: a jump carries ~230 px, and the turkey needs a
   * full trigger distance (140 px) of clear ground after landing. */
  gap: 1.45,
  gapPerStage: -0.14,
  minGap: 0.9,
  /** Seconds between pickups. */
  pickupGap: 0.9,
  knifeLead: 0.55,
};

export const SCORE = {
  perMetre: 1,
  corn: 10,
  pie: 25,
  feather: 50,
  hide: 25,
  stageBonus: 150,
};

/** Autumn palette per stage: sky top/bottom, ground, far hills, accents. */
export const PALETTES = [
  {
    skyTop: '#f7b733', skyBottom: '#fde9c8', sun: '#fff3b0',
    hills: '#c98a3d', hillsFar: '#e0a458', ground: '#a9713a', groundTop: '#c98f4e',
    fence: '#7a4a26', accent: '#d2691e',
  },
  {
    skyTop: '#8a5a2e', skyBottom: '#d9a05b', sun: '#ffe9a8',
    hills: '#6e4522', hillsFar: '#96683a', ground: '#7d5a33', groundTop: '#a97c46',
    fence: '#5d3a1e', accent: '#e8a33c',
  },
  {
    skyTop: '#3d2b3d', skyBottom: '#c96f3f', sun: '#ffd9a0',
    hills: '#5a3a44', hillsFar: '#7d4a3a', ground: '#8a5a44', groundTop: '#b07a5e',
    fence: '#4a2c22', accent: '#e5534b',
  },
];

export const COLORS = {
  turkeyBody: '#8a5230',
  turkeyDark: '#6e3f22',
  tail: ['#a0522d', '#d2691e', '#e8a33c', '#c96f3f'],
  head: '#e8dcc8',
  wattle: '#e5534b',
  beak: '#f2a93b',
  farmerShirt: '#4a7d3a',
  farmerOveralls: '#3a5a8a',
  farmerSkin: '#e8b88a',
  farmerHat: '#c9a227',
  knifeBlade: '#dfe5ec',
  knifeHandle: '#5d3a1e',
  flame: '#ff9d2e',
  flameCore: '#ffe066',
  corn: '#f2c94c',
  pie: '#e88ca0',
  featherGold: '#ffd94a',
  hudPanel: 'rgba(20, 14, 8, 0.62)',
  text: '#fff8ec',
  muted: '#e8d9b8',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-rush.best';
