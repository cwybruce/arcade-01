// Starlight Salvage — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 668 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const DRONE = {
  width: 92,
  height: 30,
  speed: 640,
  invulnerable: 1.6,
};

export const LIVES = 3;

/** A star-shard: the thing you catch. Small shards are gold, big cores are cyan and rare. */
export const SHARD = {
  size: 22,
  bigSize: 32,
  bigChance: 0.14,
  points: 10,
  bigPoints: 30,
  speed: 205,
  speedPerWave: 20,
  speedJitter: 70,
  interval: 0.85,
  intervalScale: 0.9,
  minInterval: 0.32,
};

/** Space debris: one hit costs a credit (unless the shield eats it). */
export const DEBRIS = {
  minSize: 26,
  maxSize: 48,
  speed: 235,
  speedPerWave: 28,
  speedJitter: 80,
  interval: 1.15,
  intervalScale: 0.9,
  minInterval: 0.38,
};

/** Power-ups: shield, magnet, slow-time. One spawns every few seconds. */
export const POWERUP = {
  size: 26,
  speed: 170,
  interval: 8.5,
  intervalJitter: 3.0,
  shieldSeconds: 12,
  magnetSeconds: 6,
  slowSeconds: 5,
  slowFactor: 0.55,
  magnetRadius: 280,
};

/** Combo: every 8 catches in a row raises the score multiplier by one. */
export const COMBO = { perMultiplier: 8, maxMultiplier: 5 };

/** Seconds of play per wave, and the last wave: speeds and spawn rates stop growing there. */
export const WAVE = { seconds: 20, max: 12 };

/** How many falling things and particles can exist at once; pools are allocated once, at boot. */
export const POOL_SIZE = 96;
export const PARTICLE_POOL = 240;
export const POPUP_POOL = 24;

export const PALETTE = {
  backdrop: '#070b1d',
  skyTop: '#0b1030',
  skyBottom: '#131a3d',
  nebulaA: '#3b2a6e',
  nebulaB: '#123a5e',
  ground: '#1c2340',
  groundLine: '#3d5a99',
  drone: '#7ef0ff',
  droneDark: '#2b7f9e',
  shard: '#ffd76a',
  core: '#6ef3ff',
  debris: '#ff5a4e',
  debrisDark: '#8f2f28',
  shield: '#7aa8ff',
  magnet: '#d08cff',
  slow: '#7dffb0',
  panel: '#12172e',
  text: '#f2f6ff',
  muted: '#9aa5c4',
  danger: '#ff6b5e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-salvage.best';
