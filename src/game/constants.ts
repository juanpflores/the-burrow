// ======================================================
// The Burrow — tuning constants
// ======================================================

// ---- arena ----
export const ARENA_WIDTH = 960;
export const ARENA_HEIGHT = 640;
export const ARENA_INSET = 28;          // crumbling edge — entities can't enter this band

// ---- player ----
export const PLAYER_RADIUS = 12;
export const PLAYER_MAX_HP = 100;
export const PLAYER_MAX_STAMINA = 100;
export const PLAYER_SPEED = 220;        // px/s
export const PLAYER_MAX_FLASKS = 4;
export const FLASK_HEAL = 45;
export const FLASK_CHANNEL_TIME = 1.2;  // seconds, interruptible

export const ROLL_SPEED = 420;
export const ROLL_DURATION = 0.4;
export const ROLL_IFRAMES = 0.35;
export const ROLL_STAMINA_COST = 30;

export const LIGHT_ATTACK_STAMINA = 20;
export const HEAVY_ATTACK_STAMINA = 40;
export const LIGHT_ATTACK_DAMAGE = 22;
export const LIGHT_COMBO_DAMAGE = 28;
export const HEAVY_ATTACK_DAMAGE = 45;
export const LIGHT_ATTACK_REACH = 46;
export const HEAVY_ATTACK_REACH = 60;
export const ATTACK_CONE_DEG = 70;      // total cone angle
export const LIGHT_ATTACK_DURATION = 0.32;
export const LIGHT_ATTACK_HIT_START = 0.1;  // active frame window
export const LIGHT_ATTACK_HIT_END = 0.22;
export const HEAVY_ATTACK_DURATION = 0.6;
export const HEAVY_ATTACK_HIT_START = 0.28;
export const HEAVY_ATTACK_HIT_END = 0.45;
export const COMBO_WINDOW = 0.45;       // seconds after light attack ends to chain

export const STAMINA_REGEN = 35;        // per second
export const STAMINA_REGEN_DELAY = 0.6; // seconds after spending stamina

export const PLAYER_HURT_LOCK = 0.25;
export const PLAYER_KNOCKBACK = 160;

// ---- boss ----
export const BOSS_RADIUS = 52;
export const BOSS_MAX_HP = 1000;
export const BOSS_WALK_SPEED = 95;
export const BOSS_CONTACT_DPS = 12;     // touching the boss body
export const BOSS_STAGGER_THRESHOLD = 120;
export const BOSS_STAGGER_DURATION = 1.4;
export const PHASE2_HP_FRACTION = 0.5;
export const PHASE2_SPEED_MULT = 1.25;  // attack pacing multiplier
export const ENRAGE_DURATION = 1.5;     // invulnerable roar

// per-attack tuning
export const LUNGE = {
  telegraph: 0.7,
  dashTime: 0.35,
  recover: 0.8,
  speed: 700,
  damage: 26,
  hitRadius: 58,
};

export const SLAM = {
  telegraph: 0.9,
  jumpTime: 0.45,
  recover: 1.0,
  damage: 30,           // direct landing hit
  shockwaveDamage: 18,
  shockwaveSpeed: 260,
  shockwaveMaxRadius: 230,
  shockwaveWidth: 26,
  landRadius: 80,
};

export const SPRAY = {
  telegraph: 0.6,
  fireTime: 0.5,
  recover: 0.9,
  count: 10,            // projectiles per volley
  volleys: 2,
  projectileSpeed: 240,
  projectileRadius: 8,
  projectileDamage: 12,
  projectileLife: 4,
};

export const POOLS = {
  telegraph: 0.7,
  spitTime: 0.6,
  recover: 0.8,
  count: 4,
  poolRadius: 46,
  poolDps: 16,
  poolLife: 8,
  minInterval: 12,      // boss won't repeat this attack within ~12s
};

export const SPIN = {
  telegraph: 0.8,
  spinTime: 2.4,
  recover: 1.1,
  speed: 230,           // chase speed while spinning
  damage: 14,           // per hit tick
  hitInterval: 0.5,     // min seconds between hits on player
  hitRadius: 78,
};

export const BEAM = {
  telegraph: 1.0,
  beamTime: 2.6,
  recover: 1.2,
  rotateSpeed: 1.5,     // radians/s
  damage: 10,           // per tick when caught in beam
  tickInterval: 0.25,
  length: 420,
  width: 30,
};

// boss cooldown between attacks (seconds)
export const BOSS_COOLDOWN_MIN = 1.2;
export const BOSS_COOLDOWN_MAX = 2.2;

// ---- effects ----
export const SHAKE_LIGHT = 0.15;
export const SHAKE_HEAVY = 0.3;
export const SHAKE_SLAM = 0.45;

// ---- grim palette ----
export const COLORS = {
  bg: '#0a0a0f',
  floorDark: '#16141c',
  floorMid: '#1d1a24',
  floorLight: '#252130',
  crack: '#0d0c12',
  bone: '#cfc8b8',
  boneDim: '#7d7868',
  corruption: '#1d6b2e',
  corruptionGlow: '#39ff5e',
  blood: '#a31621',
  bloodBright: '#e0303f',
  telegraph: 'rgba(224, 48, 63, 0.28)',
  telegraphEdge: 'rgba(224, 48, 63, 0.85)',
  poolFill: 'rgba(57, 255, 94, 0.18)',
  poolEdge: 'rgba(57, 255, 94, 0.5)',
  projectile: '#39ff5e',
  shockwave: 'rgba(255, 140, 60, 0.8)',
  hudHp: '#9c1a24',
  hudHpBg: '#2a0c10',
  hudStamina: '#3f7d3a',
  hudStaminaBg: '#11210f',
  bossBar: '#8c1620',
  bossBarBg: '#1a0608',
  bossBarPhase2: '#2fae4d',
  gold: '#d8b25c',
  textDim: '#8a8576',
} as const;