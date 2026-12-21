// Aurora Rescue · 极光救援 — every tuning number and colour in one place.
// The world is metres: x east, z north (forward), y altitude above the frozen fjord.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };
export const STEP = 1 / 60; // fixed simulation step, seconds

export const PLANE = {
  minSpeed: 38, // m/s, below this the wing stops flying
  maxSpeed: 132, // m/s at full throttle, level flight
  climbRate: 0.62, // max pitch, radians
  rollRate: 1.9, // radians per second toward the banked angle
  maxRoll: 0.95, // radians of bank
  turnRate: 0.62, // radians per second at full bank and cruise speed
  fuelBurnIdle: 0.09, // fuel points per second at closed throttle
  fuelBurnFull: 0.3, // fuel points per second at full throttle
  fuelStart: 100,
  stallSpeed: 52, // below this the nose drops on its own
  crates: 6, // supply crates carried for mission 1
};

export const HOME_STRIP = {
  x: -850, // centre line, metres east
  z0: 100, // threshold (south end)
  z1: 700, // far end
  halfWidth: 16,
};

export const LAKE_STRIP = {
  x: -200,
  z0: 8600,
  z1: 9200,
  halfWidth: 16,
};

export const WORLD = {
  fjordX: 300, // the frozen fjord winds around this centre line
  hillX: 1200, // ground starts rising beyond this |x|
  hillHeight: 520,
  worldEndZ: 10000,
};

// Missions: each has a name, a short brief, and its targets.
// Camp = { x, z } on the ice, marked by a signal flare. Ring = { x, y, z, r }.
export const MISSIONS = [
  {
    id: 'supply',
    name: '空投补给',
    nameEn: 'Supply Drop',
    brief: '飞过 5 个登山者营地，按空格空投补给箱，落在信号弹 45 米内才算数。',
    briefEn: 'Drop a crate within 45 m of each climber camp flare.',
    parSeconds: 95,
    camps: [
      { x: -300, z: 1500 },
      { x: 420, z: 2100 },
      { x: -520, z: 2700 },
      { x: 180, z: 3300 },
      { x: -120, z: 4000 },
    ],
    rings: [],
  },
  {
    id: 'aurora',
    name: '极光之环',
    nameEn: 'Aurora Rings',
    brief: '在冰峰之间穿过 6 个极光之环，别撞上冰刺。',
    briefEn: 'Thread 6 aurora rings between the ice spires.',
    parSeconds: 85,
    camps: [],
    rings: [
      { x: -350, y: 260, z: 4700, r: 26 },
      { x: 380, y: 300, z: 5200, r: 26 },
      { x: -380, y: 240, z: 5700, r: 26 },
      { x: 400, y: 320, z: 6200, r: 26 },
      { x: -300, y: 280, z: 6700, r: 26 },
      { x: 150, y: 300, z: 7200, r: 26 },
    ],
  },
  {
    id: 'landing',
    name: '冰湖迫降救援',
    nameEn: 'Frozen Lake Rescue',
    brief: '最后一程：对准冰湖跑道，平稳落下，接走等待救援的登山者。',
    briefEn: 'Final leg: land gently on the frozen lake to pick up survivors.',
    parSeconds: 90,
    camps: [],
    rings: [],
  },
];

export const SCORE = {
  crate: 150,
  ring: 100,
  landingBase: 150,
  landingQualityMax: 150, // smooth + centred + slow = full bonus
  timeBonusPerSecond: 2, // per second under par, per mission
};

export const COLORS = {
  skyTop: '#0a1230',
  skyMid: '#1b2f5e',
  skyLow: '#3d5a8a',
  horizonGlow: '#7fb8a8',
  moon: '#f4f1de',
  star: '#dfe8ff',
  auroraA: '#39f2a8',
  auroraB: '#4fd8ff',
  auroraC: '#b57bff',
  snowNear: '#dfe9f5',
  snowMid: '#c3d4ea',
  snowFar: '#9db4d4',
  snowShade: '#8fa8cc',
  fjordIce: '#5fa8d8',
  fjordDeep: '#2f6fae',
  pine: '#1d4a33',
  pineSnow: '#cfe0ea',
  spire: '#a8c8e8',
  spireShade: '#6f93c4',
  rock: '#5a6270',
  stripIce: '#a9c6e8',
  stripMark: '#ffe9a8',
  flare: '#ff7a3c',
  flareGreen: '#58d68d',
  campTent: '#e4572e',
  ringNext: '#39f2a8',
  ringDone: '#58d68d',
  ringTodo: '#4fd8ff',
  crate: '#c98a3f',
  planeBody: '#f2f5f8',
  planeAccent: '#e4572e',
  planeStripe: '#2f8fd0',
  planeDark: '#22303e',
  hudPanel: 'rgba(8, 20, 44, 0.62)',
  hudText: '#eaf6ff',
  hudAmber: '#ffcf3f',
  hudRed: '#ff5a4e',
  hudGreen: '#58d68d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'aurora-rescue.best';
