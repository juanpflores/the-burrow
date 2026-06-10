// ---- geometry ----
export interface Vec2 { x: number; y: number; }

// ---- game flow ----
export type GamePhase = 'title' | 'intro' | 'fighting' | 'playerDead' | 'bossDying' | 'victory';

// ---- player ----
export type PlayerAnim = 'idle' | 'run' | 'roll' | 'attack' | 'heavyAttack' | 'hurt' | 'heal' | 'dead';

export interface PlayerState {
  pos: Vec2;                 // arena coordinates (pixels)
  vel: Vec2;
  facing: Vec2;              // normalized facing direction
  radius: number;            // collision radius (12)
  hp: number;                // max 100
  maxHp: number;
  stamina: number;           // max 100; roll costs 30, light attack 20, heavy 40
  maxStamina: number;
  flasks: number;            // healing flasks remaining, start 4, heal 45 hp
  maxFlasks: number;
  anim: PlayerAnim;
  animTime: number;          // seconds elapsed in current anim
  animLock: number;          // seconds remaining of action lock (can't act)
  iFrames: number;           // seconds of invincibility remaining (roll grants 0.35s)
  attackDidHit: boolean;     // prevents one swing hitting multiple times
  comboWindow: number;       // seconds remaining to chain a second light attack
  hitFlash: number;          // seconds of red damage flash remaining
  staminaRegenDelay: number; // seconds before stamina regen resumes
}

// ---- boss ----
export type BossAttackId =
  | 'nullPointerLunge'     // fast dash toward player, telegraphed crouch
  | 'stackOverflowSlam'    // jump + AoE shockwave ring at landing point
  | 'mergeConflictSpray'   // radial spread of glitch projectiles
  | 'memoryLeakPools'      // spits acid pools that linger on the floor
  | 'infiniteLoopSpin'     // phase-2 only: spinning multi-hit chase
  | 'segfaultBeam';        // phase-2 only: rotating glitch beam

export type BossAnim = 'idle' | 'walk' | 'telegraph' | 'attack' | 'recover' | 'hurt' | 'enrage' | 'dying';

export interface BossState {
  pos: Vec2;
  vel: Vec2;
  facing: Vec2;
  radius: number;            // body collision radius (52)
  hp: number;                // max 1000
  maxHp: number;
  phase: 1 | 2;              // phase 2 triggers at <= 50% hp (enrage)
  anim: BossAnim;
  animTime: number;
  currentAttack: BossAttackId | null;
  attackTimer: number;       // seconds into current attack sequence
  attackCooldown: number;    // seconds until boss may pick a new attack
  attackData: Record<string, number>; // per-attack scratch values (e.g. slam target x/y)
  staggerDamage: number;     // accumulates; >= 120 causes brief stagger (hurt anim)
  hitFlash: number;
  enrageFlash: number;       // visual timer during phase transition
}

// ---- transient combat objects ----
export interface Projectile {
  pos: Vec2; vel: Vec2; radius: number; damage: number;
  life: number;              // seconds remaining
  kind: 'glitch' | 'beamTick';
}

export interface HazardPool {
  pos: Vec2; radius: number; damagePerSecond: number; life: number; maxLife: number;
}

export interface Shockwave {
  pos: Vec2; radius: number; maxRadius: number; speed: number;
  damage: number; width: number; hasHitPlayer: boolean;
}

export interface Particle {
  pos: Vec2; vel: Vec2; life: number; maxLife: number;
  size: number; color: string;
}

export interface DamageNumber {
  pos: Vec2; value: number; life: number; color: string;
}

// ---- world ----
export interface GameState {
  phase: GamePhase;
  time: number;              // total elapsed seconds
  player: PlayerState;
  boss: BossState;
  projectiles: Projectile[];
  pools: HazardPool[];
  shockwaves: Shockwave[];
  particles: Particle[];
  damageNumbers: DamageNumber[];
  screenShake: number;       // seconds of shake remaining
  bossNameRevealed: boolean; // controls boss health bar / name banner
  deathCount: number;        // persists across retries within session
}

// ---- input ----
export interface InputState {
  up: boolean; down: boolean; left: boolean; right: boolean;
  attackPressed: boolean; heavyPressed: boolean;
  rollPressed: boolean; healPressed: boolean;
  confirmPressed: boolean;   // Enter/Space on menus
}

// ---- sprites ----
export interface SpriteSheet {
  canvas: HTMLCanvasElement;  // horizontal strip of frames
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  fps: number;
  loop: boolean;
}
export type PlayerSprites = Record<PlayerAnim, SpriteSheet>;
export type BossSprites = Record<BossAnim, SpriteSheet>;