import type { GameState, InputState, PlayerState, BossState, Vec2 } from './types';
import {
  ARENA_WIDTH, ARENA_HEIGHT, ARENA_INSET,
  PLAYER_RADIUS, PLAYER_MAX_HP, PLAYER_MAX_STAMINA, PLAYER_SPEED,
  PLAYER_MAX_FLASKS, FLASK_HEAL, FLASK_CHANNEL_TIME,
  ROLL_SPEED, ROLL_DURATION, ROLL_IFRAMES, ROLL_STAMINA_COST,
  LIGHT_ATTACK_STAMINA, HEAVY_ATTACK_STAMINA,
  LIGHT_ATTACK_DAMAGE, LIGHT_COMBO_DAMAGE, HEAVY_ATTACK_DAMAGE,
  LIGHT_ATTACK_REACH, HEAVY_ATTACK_REACH, ATTACK_CONE_DEG,
  LIGHT_ATTACK_DURATION, LIGHT_ATTACK_HIT_START, LIGHT_ATTACK_HIT_END,
  HEAVY_ATTACK_DURATION, HEAVY_ATTACK_HIT_START, HEAVY_ATTACK_HIT_END,
  COMBO_WINDOW, STAMINA_REGEN, STAMINA_REGEN_DELAY,
  PLAYER_HURT_LOCK, PLAYER_KNOCKBACK,
  BOSS_RADIUS, BOSS_MAX_HP, BOSS_CONTACT_DPS,
  BOSS_STAGGER_THRESHOLD, BOSS_STAGGER_DURATION,
  SHAKE_LIGHT, SHAKE_HEAVY,
  COLORS,
} from './constants';
import {
  vec, vecNorm, vecDist, vecScale, clamp, angleTo, angleDiff, randRange,
} from './utils';
import { updateBoss } from './boss';

// ======================================================
// state construction
// ======================================================

function createPlayer(): PlayerState {
  return {
    pos: vec(ARENA_WIDTH / 2, ARENA_HEIGHT - 110),
    vel: vec(0, 0),
    facing: vec(0, -1),
    radius: PLAYER_RADIUS,
    hp: PLAYER_MAX_HP,
    maxHp: PLAYER_MAX_HP,
    stamina: PLAYER_MAX_STAMINA,
    maxStamina: PLAYER_MAX_STAMINA,
    flasks: PLAYER_MAX_FLASKS,
    maxFlasks: PLAYER_MAX_FLASKS,
    anim: 'idle',
    animTime: 0,
    animLock: 0,
    iFrames: 0,
    attackDidHit: false,
    comboWindow: 0,
    hitFlash: 0,
    staminaRegenDelay: 0,
  };
}

function createBoss(): BossState {
  return {
    pos: vec(ARENA_WIDTH / 2, 170),
    vel: vec(0, 0),
    facing: vec(0, 1),
    radius: BOSS_RADIUS,
    hp: BOSS_MAX_HP,
    maxHp: BOSS_MAX_HP,
    phase: 1,
    anim: 'idle',
    animTime: 0,
    currentAttack: null,
    attackTimer: 0,
    attackCooldown: 2.0,
    attackData: {},
    staggerDamage: 0,
    hitFlash: 0,
    enrageFlash: 0,
  };
}

export function createInitialState(deathCount: number): GameState {
  return {
    phase: 'title',
    time: 0,
    player: createPlayer(),
    boss: createBoss(),
    projectiles: [],
    pools: [],
    shockwaves: [],
    particles: [],
    damageNumbers: [],
    screenShake: 0,
    bossNameRevealed: false,
    deathCount,
  };
}

// ======================================================
// shared combat helpers (also used by boss.ts)
// ======================================================

export function spawnParticles(
  state: GameState, pos: Vec2, color: string, count: number, speed: number, size = 3,
): void {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = randRange(speed * 0.4, speed);
    const life = randRange(0.3, 0.8);
    state.particles.push({
      pos: vec(pos.x, pos.y),
      vel: vec(Math.cos(a) * s, Math.sin(a) * s),
      life, maxLife: life,
      size: randRange(size * 0.6, size * 1.4),
      color,
    });
  }
}

export function addDamageNumber(state: GameState, pos: Vec2, value: number, color: string): void {
  state.damageNumbers.push({
    pos: vec(pos.x + randRange(-8, 8), pos.y - 20),
    value: Math.round(value),
    life: 0.9,
    color,
  });
}

/**
 * Apply a discrete hit to the player. Respects i-frames, interrupts heal
 * channel, applies knockback away from `source`, triggers death.
 */
export function damagePlayer(state: GameState, amount: number, source: Vec2 | null): void {
  const p = state.player;
  if (state.phase !== 'fighting') return;
  if (p.iFrames > 0 || p.anim === 'dead') return;

  p.hp = Math.max(0, p.hp - amount);
  p.hitFlash = 0.25;
  addDamageNumber(state, p.pos, amount, COLORS.bloodBright);
  spawnParticles(state, p.pos, COLORS.bloodBright, 8, 130);
  state.screenShake = Math.max(state.screenShake, SHAKE_LIGHT);

  // interrupt any action (incl. heal channel — the flask is wasted)
  p.anim = 'hurt';
  p.animTime = 0;
  p.animLock = PLAYER_HURT_LOCK;
  p.comboWindow = 0;
  p.attackDidHit = false;

  if (source) {
    const away = vecNorm(vec(p.pos.x - source.x, p.pos.y - source.y));
    p.vel = vecScale(away, PLAYER_KNOCKBACK);
  }
  p.iFrames = 0.45; // brief post-hit mercy window

  if (p.hp <= 0) {
    p.anim = 'dead';
    p.animTime = 0;
    p.animLock = 999;
    state.phase = 'playerDead';
    state.deathCount += 1;
  }
}

/** Continuous damage (pools, contact, beam ticks) — no knockback, no numbers. */
export function damagePlayerDot(state: GameState, amount: number): void {
  const p = state.player;
  if (state.phase !== 'fighting') return;
  if (p.iFrames > 0 || p.anim === 'dead') return;
  p.hp = Math.max(0, p.hp - amount);
  p.hitFlash = Math.max(p.hitFlash, 0.1);
  if (p.hp <= 0) {
    p.anim = 'dead';
    p.animTime = 0;
    p.animLock = 999;
    state.phase = 'playerDead';
    state.deathCount += 1;
  }
}

// ======================================================
// engine
// ======================================================

export class Engine {
  private _state: GameState;
  private comboQueued = false;   // current light attack is the combo (2nd) hit
  private contactTick = 0;       // throttles boss-body contact damage

  constructor(deathCount = 0) {
    this._state = createInitialState(deathCount);
  }

  get state(): GameState {
    return this._state;
  }

  /** Fresh fight, preserving session death count. */
  reset(deathCount: number): void {
    this._state = createInitialState(deathCount);
    this.comboQueued = false;
    this.contactTick = 0;
  }

  // ---- master tick ----

  update(dt: number, input: InputState): void {
    const s = this._state;
    s.time += dt;

    if (s.phase === 'fighting') {
      this.updatePlayer(dt, input);
      updateBoss(s, dt);
      this.updateContactDamage(dt);
      this.checkBossDeath();
    } else if (s.phase === 'bossDying') {
      s.boss.animTime += dt;
      // glitch sparks streaming off the dissolving corpse
      if (Math.random() < 0.4) {
        spawnParticles(s, s.boss.pos, COLORS.corruptionGlow, 3, 120, 2.5);
      }
      if (s.boss.animTime > 2.4) {
        s.phase = 'victory';
      }
    } else if (s.phase === 'playerDead') {
      s.player.animTime += dt;
    } else {
      // title / intro / victory: keep idle anims breathing
      s.player.animTime += dt;
      s.boss.animTime += dt;
    }

    this.updateTransients(dt);
    s.screenShake = Math.max(0, s.screenShake - dt);
  }

  // ---- player systems ----

  private updatePlayer(dt: number, input: InputState): void {
    const p = this._state.player;

    // timers
    p.animTime += dt;
    p.iFrames = Math.max(0, p.iFrames - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.comboWindow = Math.max(0, p.comboWindow - dt);
    p.staminaRegenDelay = Math.max(0, p.staminaRegenDelay - dt);

    // stamina regen (not while rolling/attacking)
    if (p.staminaRegenDelay <= 0 && p.animLock <= 0) {
      p.stamina = clamp(p.stamina + STAMINA_REGEN * dt, 0, p.maxStamina);
    }

    // action lock countdown + completion handling
    if (p.animLock > 0) {
      p.animLock -= dt;
      if (p.animLock <= 0) {
        p.animLock = 0;
        this.finishAction();
      }
    }

    const locked = p.animLock > 0;

    if (locked) {
      // locked actions still resolve motion/hits
      if (p.anim === 'roll') {
        this.movePlayer(p.vel, dt);
      } else if (p.anim === 'hurt') {
        this.movePlayer(p.vel, dt);
        p.vel = vecScale(p.vel, Math.max(0, 1 - 8 * dt)); // knockback damping
      } else if (p.anim === 'attack' || p.anim === 'heavyAttack') {
        this.resolvePlayerAttack();
        // slight forward step during swing
        this.movePlayer(vecScale(p.facing, 40), dt);
      }
      // heal: stand still, channel
      return;
    }

    // ---- free to act ----

    const move = vec(
      (input.right ? 1 : 0) - (input.left ? 1 : 0),
      (input.down ? 1 : 0) - (input.up ? 1 : 0),
    );
    const moving = move.x !== 0 || move.y !== 0;
    const dir = vecNorm(move);
    if (moving) p.facing = dir;

    // roll
    if (input.rollPressed && p.stamina >= ROLL_STAMINA_COST) {
      const rollDir = moving ? dir : p.facing;
      p.stamina -= ROLL_STAMINA_COST;
      p.staminaRegenDelay = STAMINA_REGEN_DELAY;
      p.anim = 'roll';
      p.animTime = 0;
      p.animLock = ROLL_DURATION;
      p.iFrames = ROLL_IFRAMES;
      p.facing = rollDir;
      p.vel = vecScale(rollDir, ROLL_SPEED);
      return;
    }

    // light attack (with combo chaining)
    if (input.attackPressed && p.stamina >= LIGHT_ATTACK_STAMINA) {
      this.comboQueued = p.comboWindow > 0;
      p.stamina -= LIGHT_ATTACK_STAMINA;
      p.staminaRegenDelay = STAMINA_REGEN_DELAY;
      p.anim = 'attack';
      p.animTime = 0;
      p.animLock = LIGHT_ATTACK_DURATION;
      p.attackDidHit = false;
      p.comboWindow = 0;
      this.facePlayerTowardBoss();
      return;
    }

    // heavy attack
    if (input.heavyPressed && p.stamina >= HEAVY_ATTACK_STAMINA) {
      this.comboQueued = false;
      p.stamina -= HEAVY_ATTACK_STAMINA;
      p.staminaRegenDelay = STAMINA_REGEN_DELAY;
      p.anim = 'heavyAttack';
      p.animTime = 0;
      p.animLock = HEAVY_ATTACK_DURATION;
      p.attackDidHit = false;
      p.comboWindow = 0;
      this.facePlayerTowardBoss();
      return;
    }

    // heal flask (1.2s channel; flask committed at start, wasted if interrupted)
    if (input.healPressed && p.flasks > 0 && p.hp < p.maxHp) {
      p.flasks -= 1;
      p.anim = 'heal';
      p.animTime = 0;
      p.animLock = FLASK_CHANNEL_TIME;
      p.vel = vec(0, 0);
      return;
    }

    // plain movement
    p.vel = vecScale(dir, PLAYER_SPEED);
    this.movePlayer(p.vel, dt);
    const next = moving ? 'run' : 'idle';
    if (p.anim !== next) {
      p.anim = next;
      p.animTime = 0;
    }
  }

  /** Called the moment an action lock expires. */
  private finishAction(): void {
    const p = this._state.player;
    switch (p.anim) {
      case 'attack':
        p.comboWindow = COMBO_WINDOW;
        break;
      case 'heal': {
        // channel completed — drink succeeds
        p.hp = clamp(p.hp + FLASK_HEAL, 0, p.maxHp);
        spawnParticles(this._state, p.pos, COLORS.corruptionGlow, 14, 90);
        addDamageNumber(this._state, p.pos, FLASK_HEAL, COLORS.corruptionGlow);
        break;
      }
      case 'dead':
        return; // never leaves dead
    }
    p.anim = 'idle';
    p.animTime = 0;
    p.vel = vec(0, 0);
  }

  /** Snap facing toward the boss if it's roughly in front (soft lock-on). */
  private facePlayerTowardBoss(): void {
    const s = this._state;
    const p = s.player;
    const toBoss = angleTo(p.pos, s.boss.pos);
    const facingAngle = Math.atan2(p.facing.y, p.facing.x);
    if (angleDiff(facingAngle, toBoss) < Math.PI / 2.5) {
      p.facing = vec(Math.cos(toBoss), Math.sin(toBoss));
    }
  }

  private movePlayer(vel: Vec2, dt: number): void {
    const s = this._state;
    const p = s.player;
    p.pos.x += vel.x * dt;
    p.pos.y += vel.y * dt;

    // arena bounds (crumbling edge inset)
    const min = ARENA_INSET + p.radius;
    p.pos.x = clamp(p.pos.x, min, ARENA_WIDTH - min);
    p.pos.y = clamp(p.pos.y, min, ARENA_HEIGHT - min);

    // can't pass through the boss body
    const b = s.boss;
    if (b.anim !== 'dying') {
      const d = vecDist(p.pos, b.pos);
      const minDist = p.radius + b.radius - 6; // slight overlap allowed for hits
      if (d < minDist && d > 0.001) {
        const push = vecNorm(vec(p.pos.x - b.pos.x, p.pos.y - b.pos.y));
        p.pos.x = b.pos.x + push.x * minDist;
        p.pos.y = b.pos.y + push.y * minDist;
        p.pos.x = clamp(p.pos.x, min, ARENA_WIDTH - min);
        p.pos.y = clamp(p.pos.y, min, ARENA_HEIGHT - min);
      }
    }
  }

  /** Resolve active frames of the current player swing against the boss. */
  private resolvePlayerAttack(): void {
    const s = this._state;
    const p = s.player;
    if (p.attackDidHit) return;

    const heavy = p.anim === 'heavyAttack';
    const t = p.animTime;
    const start = heavy ? HEAVY_ATTACK_HIT_START : LIGHT_ATTACK_HIT_START;
    const end = heavy ? HEAVY_ATTACK_HIT_END : LIGHT_ATTACK_HIT_END;
    if (t < start || t > end) return;

    const reach = heavy ? HEAVY_ATTACK_REACH : LIGHT_ATTACK_REACH;
    const b = s.boss;

    // cone check: boss circle vs arc from player
    const dist = vecDist(p.pos, b.pos);
    if (dist - b.radius > reach) return;
    const toBoss = angleTo(p.pos, b.pos);
    const facingAngle = Math.atan2(p.facing.y, p.facing.x);
    const halfCone = (ATTACK_CONE_DEG / 2) * (Math.PI / 180);
    // widen tolerance by the angular size of the boss body
    const angularPad = Math.atan2(b.radius * 0.8, Math.max(dist, 1));
    if (angleDiff(facingAngle, toBoss) > halfCone + angularPad) return;

    p.attackDidHit = true;
    const damage = heavy
      ? HEAVY_ATTACK_DAMAGE
      : this.comboQueued ? LIGHT_COMBO_DAMAGE : LIGHT_ATTACK_DAMAGE;
    this.damageBoss(damage);

    const hitPos = vec(
      p.pos.x + Math.cos(toBoss) * (dist - b.radius * 0.5),
      p.pos.y + Math.sin(toBoss) * (dist - b.radius * 0.5),
    );
    spawnParticles(s, hitPos, COLORS.corruptionGlow, heavy ? 16 : 9, heavy ? 180 : 120);
    addDamageNumber(s, hitPos, damage, heavy ? '#ffd866' : '#f2eee6');
    if (heavy) s.screenShake = Math.max(s.screenShake, SHAKE_HEAVY);
  }

  /** Apply damage to the boss; handles stagger accumulation and death. */
  damageBoss(amount: number): void {
    const s = this._state;
    const b = s.boss;
    if (b.anim === 'dying' || b.anim === 'enrage') return; // enrage roar is invulnerable

    b.hp = Math.max(0, b.hp - amount);
    b.hitFlash = 0.15;
    b.staggerDamage += amount;

    if (b.hp > 0 && b.staggerDamage >= BOSS_STAGGER_THRESHOLD && b.anim !== 'hurt') {
      b.staggerDamage = 0;
      b.anim = 'hurt';
      b.animTime = 0;
      b.currentAttack = null;
      b.attackTimer = 0;
      b.attackCooldown = BOSS_STAGGER_DURATION;
      b.attackData = {};
      spawnParticles(s, b.pos, '#e8e4f0', 18, 160, 4);
    }
  }

  private checkBossDeath(): void {
    const s = this._state;
    const b = s.boss;
    if (b.hp <= 0 && s.phase === 'fighting') {
      s.phase = 'bossDying';
      b.anim = 'dying';
      b.animTime = 0;
      b.currentAttack = null;
      b.attackData = {};
      // clear all threats
      s.projectiles = [];
      s.pools = [];
      s.shockwaves = [];
      s.screenShake = 0.5;
      spawnParticles(s, b.pos, COLORS.corruptionGlow, 50, 220, 4);
    }
  }

  /** Touching the boss body grinds the player down. */
  private updateContactDamage(dt: number): void {
    const s = this._state;
    const p = s.player;
    const b = s.boss;
    if (b.anim === 'dying') return;
    const d = vecDist(p.pos, b.pos);
    if (d < p.radius + b.radius - 14) {
      damagePlayerDot(s, BOSS_CONTACT_DPS * dt);
      this.contactTick += dt;
      if (this.contactTick > 0.4) {
        this.contactTick = 0;
        spawnParticles(s, p.pos, COLORS.bloodBright, 3, 80, 2);
      }
    } else {
      this.contactTick = 0;
    }
  }

  // ---- transient combat objects ----

  private updateTransients(dt: number): void {
    const s = this._state;
    const p = s.player;
    const fighting = s.phase === 'fighting';

    // projectiles
    for (let i = s.projectiles.length - 1; i >= 0; i--) {
      const pr = s.projectiles[i];
      pr.pos.x += pr.vel.x * dt;
      pr.pos.y += pr.vel.y * dt;
      pr.life -= dt;

      const out =
        pr.pos.x < -40 || pr.pos.x > ARENA_WIDTH + 40 ||
        pr.pos.y < -40 || pr.pos.y > ARENA_HEIGHT + 40;

      if (fighting && vecDist(pr.pos, p.pos) < pr.radius + p.radius && p.iFrames <= 0) {
        damagePlayer(s, pr.damage, pr.pos);
        spawnParticles(s, pr.pos, COLORS.projectile, 6, 110, 2.5);
        s.projectiles.splice(i, 1);
        continue;
      }
      if (pr.life <= 0 || out) s.projectiles.splice(i, 1);
    }

    // hazard pools
    for (let i = s.pools.length - 1; i >= 0; i--) {
      const pool = s.pools[i];
      pool.life -= dt;
      if (fighting && vecDist(pool.pos, p.pos) < pool.radius + p.radius * 0.5) {
        damagePlayerDot(s, pool.damagePerSecond * dt);
      }
      if (pool.life <= 0) s.pools.splice(i, 1);
    }

    // shockwaves (expanding rings — dodgeable with i-frames)
    for (let i = s.shockwaves.length - 1; i >= 0; i--) {
      const w = s.shockwaves[i];
      w.radius += w.speed * dt;
      if (fighting && !w.hasHitPlayer) {
        const d = vecDist(w.pos, p.pos);
        if (Math.abs(d - w.radius) < w.width / 2 + p.radius) {
          if (p.iFrames <= 0) {
            w.hasHitPlayer = true;
            damagePlayer(s, w.damage, w.pos);
          }
        }
      }
      if (w.radius >= w.maxRadius) s.shockwaves.splice(i, 1);
    }

    // particles
    for (let i = s.particles.length - 1; i >= 0; i--) {
      const pt = s.particles[i];
      pt.pos.x += pt.vel.x * dt;
      pt.pos.y += pt.vel.y * dt;
      pt.vel = vecScale(pt.vel, Math.max(0, 1 - 3 * dt));
      pt.life -= dt;
      if (pt.life <= 0) s.particles.splice(i, 1);
    }

    // damage numbers
    for (let i = s.damageNumbers.length - 1; i >= 0; i--) {
      const dn = s.damageNumbers[i];
      dn.pos.y -= 34 * dt;
      dn.life -= dt;
      if (dn.life <= 0) s.damageNumbers.splice(i, 1);
    }
  }
}