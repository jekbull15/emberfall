// EMBERFALL — every tuning number and colour in one place.
// The clearing is one fixed 1280x720 logical field; the renderer scales it to the window,
// so no rule below depends on the visitor's screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** One full day: daylight to gather and build, then a night to survive. Five nights win. */
export const DAY_SECONDS = 78;
export const NIGHT_SECONDS = 58;
export const NIGHTS_TO_WIN = 5;

export const PLAYER = {
  radius: 15,
  speed: 218,
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second; an empty belly then eats health instead. */
  hungerDrain: 0.42,
  starveDamage: 2.4,
  /** Seconds of gathering (holding E by a tree, bush or rock) per harvest. */
  gatherSeconds: 0.75,
  gatherRange: 52,
  /** The axe: reach, arc damage, cooldown and the knockback it lands with. */
  swingRange: 62,
  swingDamage: 11,
  swingCooldown: 0.42,
  swingKnockback: 190,
  invulnerable: 0.9,
  /** Standing in firelight at night slowly mends wounds. */
  fireHeal: 2.6,
  fireRange: 118,
};

export const FOOD = { berryHunger: 26 };

export const BUILD = {
  campfire: { wood: 5, label: 'Campfire' },
  wall: { wood: 3, label: 'Wall' },
  spikes: { wood: 4, label: 'Spikes' },
  wallHealth: 46,
  spikeDamage: 9,
  /** Firelight pushes the dark back this far and slows what walks in it. */
  fireLight: 168,
  playerLight: 84,
};

export const WORLD_COUNT = { trees: 15, bushes: 9, rocks: 6 };
export const HARVEST = { treeWood: 2, bushBerries: 2, rockWood: 1 };

export const SHADE = {
  radius: 16,
  health: 33,
  speed: 148,
  speedPerNight: 9,
  damage: 11,
  attackCooldown: 0.85,
  /** How many shades a night sends in total, and how often the next one slips in. */
  perNightBase: 3,
  perNightStep: 2,
  spawnInterval: 5.6,
  /** Inside firelight a shade moves at this fraction of its speed. */
  litSlowdown: 0.45,
  /** Shades keep this far from a campfire's heart unless they are already hunting. */
  fireShy: 96,
};

export const PALETTE = {
  grassDay: '#5d8a48',
  grassDayDark: '#527a3e',
  grassNight: '#1d2b26',
  dirt: '#8a6b48',
  trunk: '#6d4c2f',
  leaf: '#3e6b2f',
  leafLight: '#4c7d38',
  berry: '#c94f6d',
  rock: '#8d9299',
  rockDark: '#6d7178',
  cloak: '#e0a458',
  cloakDark: '#b57e3a',
  skin: '#f2c89b',
  shade: '#17141f',
  shadeEye: '#ff5d47',
  fireCore: '#ffd23e',
  fireMid: '#ff8c42',
  fireOuter: '#e5534b',
  wood: '#a9743f',
  panel: 'rgba(16, 20, 16, 0.72)',
  panelEdge: 'rgba(255, 255, 255, 0.16)',
  text: '#f4efe4',
  muted: '#c9c2ae',
  health: '#e5534b',
  hunger: '#f2a541',
  night: '#8fa8ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run (nights survived) is kept between visits, this browser only. */
export const BEST_KEY = 'emberfall.best';
