import type { GameState, BossAttackId } from './types';
import {
  ARENA_WIDTH, ARENA_HEIGHT, ARENA_INSET,
  BOSS_WALK_SPEED, PHASE2_HP_FRACTION, PHASE2_SPEED_MULT, ENRAGE_DURATION,
  LUNGE, SLAM, SPRAY, POOLS, SPIN, BEAM,
  BOSS_COOLDOWN_MIN, BOSS_COOLDOWN_MAX,
  SHAKE_SLAM, SHAKE_HEAVY,
  COLORS,
} from './constants';
import { vec, vecNorm, vecDist, vecScale, clamp, angleTo, randRange } from './utils';
import { damagePlayer, damagePlayerDot, spawnParticles } from './engine';

// ======================================================
// GLITCHMAW boss AI
//
// Each attack runs telegraph → active → recover, driven by
// boss.attackTimer; per-attack scratch data lives in boss.attackData.
// Telegraph geometry is written into attackData so the renderer can draw it.
// ======================================================

/** Phase-aware pacing multiplier: phase 2 telegraphs and recoveries are shorter. */
function pace(state: GameState): number {
  return state.boss.phase === 2 ? 1 / PHASE2_SPEED_MULT : 1;
}

export function updateBoss(state: GameState, dt: number): void {
  const b = state.boss;
  b.animTime += dt;
  b.hitFlash = Math.max(0, b.hitFlash - dt);
  b.enrageFlash = Math.max(0, b.enrageFlash - dt);

  // ---- phase-2 transition check (interrupts everything except dying) ----
  if (b.phase === 1 && b.hp <= b.maxHp * PHASE2_HP_FRACTION && b.anim !== 'dying' && b.anim !== 'enrage') {
    enterPhaseTwo(state);
    return;
  }

  switch (b.anim) {
    case 'dying':
      return;

    case 'enrage': {
      // invulnerable roar; shudder in place
      if (Math.random() < 0.5) {
        spawnParticles(state, b.pos, COLORS.corruptionGlow, 2, 200, 3);
      }
      if (b.animTime >= ENRAGE_DURATION) {
        b.anim = 'idle';
        b.animTime = 0;
        b.attackCooldown = 0.8;
      }
      return;
    }

    case 'hurt': {
      // staggered — attackCooldown doubles as the stagger timer
      b.attackCooldown -= dt;
      if (b.attackCooldown <= 0) {
        b.anim = 'idle';
        b.animTime = 0;
        b.attackCooldown = 1.0;
      }
      return;
    }
  }

  // ---- executing an attack ----
  if (b.currentAttack) {
    b.attackTimer += dt;
    switch (b.currentAttack) {
      case 'nullPointerLunge': updateNullPointerLunge(state, dt); break;
      case 'stackOverflowSlam': updateStackOverflowSlam(state, dt); break;
      case 'mergeConflictSpray': updateMergeConflictSpray(state, dt); break;
      case 'memoryLeakPools': updateMemoryLeakPools(state, dt); break;
      case 'infiniteLoopSpin': updateInfiniteLoopSpin(state, dt); break;
      case 'segfaultBeam': updateSegfaultBeam(state, dt); break;
    }
    return;
  }

  // ---- between attacks: stalk the player ----
  b.attackCooldown -= dt;
  const toPlayer = vecNorm(vec(state.player.pos.x - b.pos.x, state.player.pos.y - b.pos.y));
  b.facing = toPlayer;
  const dist = vecDist(b.pos, state.player.pos);

  if (b.attackCooldown <= 0) {
    startAttack(state, chooseAttack(state));
    return;
  }

  // walk toward the player, keeping a slight standoff
  if (dist > b.radius + 70) {
    moveBoss(state, vecScale(toPlayer, BOSS_WALK_SPEED), dt);
    if (b.anim !== 'walk') {
      b.anim = 'walk';
      b.animTime = 0;
    }
  } else if (b.anim !== 'idle') {
    b.anim = 'idle';
    b.animTime = 0;
  }
}

// ======================================================
// attack selection
// ======================================================

export function chooseAttack(state: GameState): BossAttackId {
  const b = state.boss;
  const dist = vecDist(b.pos, state.player.pos);

  const weights: Array<[BossAttackId, number]> = [];

  // lunge: favored at long range
  weights.push(['nullPointerLunge', dist > 250 ? 4 : 1.5]);
  // slam: favored at mid range
  weights.push(['stackOverflowSlam', dist > 120 && dist < 320 ? 3 : 1]);
  // spray: any range
  weights.push(['mergeConflictSpray', 2]);
  // pools: only if not used recently (~12s)
  const lastPools = b.attackData['lastPoolsTime'] ?? -999;
  if (state.time - lastPools > POOLS.minInterval) {
    weights.push(['memoryLeakPools', 2.5]);
  }
  // phase-2 exclusives
  if (b.phase === 2) {
    weights.push(['infiniteLoopSpin', dist < 260 ? 3.5 : 2]);
    weights.push(['segfaultBeam', 2.5]);
  }

  const total = weights.reduce((sum, [, w]) => sum + w, 0);
  let roll = Math.random() * total;
  for (const [id, w] of weights) {
    roll -= w;
    if (roll <= 0) return id;
  }
  return 'mergeConflictSpray';
}

function startAttack(state: GameState, id: BossAttackId): void {
  const b = state.boss;
  const lastPools = b.attackData['lastPoolsTime'] ?? -999;
  b.currentAttack = id;
  b.attackTimer = 0;
  b.attackData = { lastPoolsTime: lastPools };
  b.anim = 'telegraph';
  b.animTime = 0;
  b.vel = vec(0, 0);
  b.facing = vecNorm(vec(state.player.pos.x - b.pos.x, state.player.pos.y - b.pos.y));
}

function endAttack(state: GameState): void {
  const b = state.boss;
  const lastPools = b.attackData['lastPoolsTime'] ?? -999;
  b.currentAttack = null;
  b.attackTimer = 0;
  b.attackData = { lastPoolsTime: lastPools };
  b.anim = 'idle';
  b.animTime = 0;
  b.attackCooldown = randRange(BOSS_COOLDOWN_MIN, BOSS_COOLDOWN_MAX) * pace(state);
}

function setAnim(state: GameState, anim: 'telegraph' | 'attack' | 'recover'): void {
  const b = state.boss;
  if (b.anim !== anim) {
    b.anim = anim;
    b.animTime = 0;
  }
}

function moveBoss(state: GameState, vel: { x: number; y: number }, dt: number): void {
  const b = state.boss;
  b.pos.x += vel.x * dt;
  b.pos.y += vel.y * dt;
  const min = ARENA_INSET + b.radius;
  b.pos.x = clamp(b.pos.x, min, ARENA_WIDTH - min);
  b.pos.y = clamp(b.pos.y, min, ARENA_HEIGHT - min);
}

// ======================================================
// phase 2
// ======================================================

export function enterPhaseTwo(state: GameState): void {
  const b = state.boss;
  b.phase = 2;
  b.anim = 'enrage';
  b.animTime = 0;
  b.currentAttack = null;
  b.attackTimer = 0;
  b.attackData = {};
  b.vel = vec(0, 0);
  b.enrageFlash = ENRAGE_DURATION;
  b.staggerDamage = 0;
  state.screenShake = Math.max(state.screenShake, SHAKE_SLAM);
  spawnParticles(state, b.pos, COLORS.corruptionGlow, 40, 260, 4);
  spawnParticles(state, b.pos, COLORS.bloodBright, 16, 180, 3);
}

// ======================================================
// attack: NULL POINTER LUNGE
// telegraph crouch → dash at player's snapshotted position → recover
// ======================================================

export function updateNullPointerLunge(state: GameState, dt: number): void {
  const b = state.boss;
  const p = pace(state);
  const tele = LUNGE.telegraph * p;
  const t = b.attackTimer;

  if (t < tele) {
    setAnim(state, 'telegraph');
    // live-aim during telegraph; renderer draws a dash line
    b.facing = vecNorm(vec(state.player.pos.x - b.pos.x, state.player.pos.y - b.pos.y));
    b.attackData['teleX'] = b.pos.x + b.facing.x * LUNGE.speed * LUNGE.dashTime;
    b.attackData['teleY'] = b.pos.y + b.facing.y * LUNGE.speed * LUNGE.dashTime;
    return;
  }

  if (t < tele + LUNGE.dashTime) {
    setAnim(state, 'attack');
    if (!b.attackData['dashing']) {
      b.attackData['dashing'] = 1;
      b.attackData['dirX'] = b.facing.x;
      b.attackData['dirY'] = b.facing.y;
    }
    moveBoss(state, vec(b.attackData['dirX'] * LUNGE.speed, b.attackData['dirY'] * LUNGE.speed), dt);
    // hit check (single hit per dash)
    if (!b.attackData['didHit']) {
      const d = vecDist(b.pos, state.player.pos);
      if (d < LUNGE.hitRadius + state.player.radius) {
        b.attackData['didHit'] = 1;
        damagePlayer(state, LUNGE.damage, b.pos);
      }
    }
    return;
  }

  if (t < tele + LUNGE.dashTime + LUNGE.recover * p) {
    setAnim(state, 'recover');
    return;
  }
  endAttack(state);
}

// ======================================================
// attack: STACK OVERFLOW SLAM
// telegraph circle at player's position → leap there → shockwave ring
// ======================================================

export function updateStackOverflowSlam(state: GameState, dt: number): void {
  const b = state.boss;
  const p = pace(state);
  const tele = SLAM.telegraph * p;
  const t = b.attackTimer;

  if (t < tele) {
    setAnim(state, 'telegraph');
    // lock target point partway through the telegraph
    if (t < tele * 0.6 || !b.attackData['locked']) {
      b.attackData['targetX'] = state.player.pos.x;
      b.attackData['targetY'] = state.player.pos.y;
      if (t >= tele * 0.6) b.attackData['locked'] = 1;
    }
    return;
  }

  const tx = b.attackData['targetX'] ?? b.pos.x;
  const ty = b.attackData['targetY'] ?? b.pos.y;

  if (t < tele + SLAM.jumpTime) {
    setAnim(state, 'attack');
    if (!b.attackData['startX']) {
      b.attackData['startX'] = b.pos.x;
      b.attackData['startY'] = b.pos.y;
    }
    // interpolate the leap (renderer raises the sprite with airborne arc)
    const k = (t - tele) / SLAM.jumpTime;
    b.pos.x = b.attackData['startX'] + (tx - b.attackData['startX']) * k;
    b.pos.y = b.attackData['startY'] + (ty - b.attackData['startY']) * k;
    b.attackData['airborne'] = Math.sin(k * Math.PI); // 0→1→0 height factor
    void dt;
    return;
  }

  if (!b.attackData['landed']) {
    // impact frame
    b.attackData['landed'] = 1;
    b.attackData['airborne'] = 0;
    const min = ARENA_INSET + b.radius;
    b.pos.x = clamp(b.pos.x, min, ARENA_WIDTH - min);
    b.pos.y = clamp(b.pos.y, min, ARENA_HEIGHT - min);
    state.screenShake = Math.max(state.screenShake, SHAKE_SLAM);
    spawnParticles(state, b.pos, '#aa8855', 24, 200, 4);
    // direct landing hit
    const d = vecDist(b.pos, state.player.pos);
    if (d < SLAM.landRadius + state.player.radius) {
      damagePlayer(state, SLAM.damage, b.pos);
    }
    // expanding shockwave ring
    state.shockwaves.push({
      pos: vec(b.pos.x, b.pos.y),
      radius: b.radius * 0.6,
      maxRadius: SLAM.shockwaveMaxRadius,
      speed: SLAM.shockwaveSpeed,
      damage: SLAM.shockwaveDamage,
      width: SLAM.shockwaveWidth,
      hasHitPlayer: false,
    });
  }

  if (t < tele + SLAM.jumpTime + SLAM.recover * p) {
    setAnim(state, 'recover');
    return;
  }
  endAttack(state);
}

// ======================================================
// attack: MERGE CONFLICT SPRAY
// telegraph → 2 radial volleys of glitch projectiles, offset half-step
// ======================================================

export function updateMergeConflictSpray(state: GameState, _dt: number): void {
  const b = state.boss;
  const p = pace(state);
  const tele = SPRAY.telegraph * p;
  const t = b.attackTimer;

  if (t < tele) {
    setAnim(state, 'telegraph');
    return;
  }

  if (t < tele + SPRAY.fireTime) {
    setAnim(state, 'attack');
    const volleysFired = b.attackData['volleys'] ?? 0;
    const volleyInterval = SPRAY.fireTime / SPRAY.volleys;
    if (t - tele >= volleysFired * volleyInterval && volleysFired < SPRAY.volleys) {
      b.attackData['volleys'] = volleysFired + 1;
      const baseAngle = angleTo(b.pos, state.player.pos) + (volleysFired * Math.PI) / SPRAY.count;
      for (let i = 0; i < SPRAY.count; i++) {
        const a = baseAngle + (i / SPRAY.count) * Math.PI * 2;
        state.projectiles.push({
          pos: vec(b.pos.x + Math.cos(a) * (b.radius + 6), b.pos.y + Math.sin(a) * (b.radius + 6)),
          vel: vec(Math.cos(a) * SPRAY.projectileSpeed, Math.sin(a) * SPRAY.projectileSpeed),
          radius: SPRAY.projectileRadius,
          damage: SPRAY.projectileDamage,
          life: SPRAY.projectileLife,
          kind: 'glitch',
        });
      }
      spawnParticles(state, b.pos, COLORS.projectile, 10, 140, 2.5);
    }
    return;
  }

  if (t < tele + SPRAY.fireTime + SPRAY.recover * p) {
    setAnim(state, 'recover');
    return;
  }
  endAttack(state);
}

// ======================================================
// attack: MEMORY LEAK POOLS
// telegraph → spit 4 acid pools (one at player, rest scattered)
// ======================================================

export function updateMemoryLeakPools(state: GameState, _dt: number): void {
  const b = state.boss;
  const p = pace(state);
  const tele = POOLS.telegraph * p;
  const t = b.attackTimer;

  if (t < tele) {
    setAnim(state, 'telegraph');
    return;
  }

  if (t < tele + POOLS.spitTime) {
    setAnim(state, 'attack');
    const spat = b.attackData['spat'] ?? 0;
    const interval = POOLS.spitTime / POOLS.count;
    if (t - tele >= spat * interval && spat < POOLS.count) {
      b.attackData['spat'] = spat + 1;
      let target;
      if (spat === 0) {
        target = vec(state.player.pos.x, state.player.pos.y);
      } else {
        const a = Math.random() * Math.PI * 2;
        const r = randRange(70, 240);
        target = vec(state.player.pos.x + Math.cos(a) * r, state.player.pos.y + Math.sin(a) * r);
      }
      const min = ARENA_INSET + POOLS.poolRadius * 0.5;
      target.x = clamp(target.x, min, ARENA_WIDTH - min);
      target.y = clamp(target.y, min, ARENA_HEIGHT - min);
      state.pools.push({
        pos: target,
        radius: POOLS.poolRadius,
        damagePerSecond: POOLS.poolDps,
        life: POOLS.poolLife,
        maxLife: POOLS.poolLife,
      });
      spawnParticles(state, target, COLORS.corruptionGlow, 8, 100, 3);
    }
    return;
  }

  if (t < tele + POOLS.spitTime + POOLS.recover * p) {
    setAnim(state, 'recover');
    return;
  }
  b.attackData['lastPoolsTime'] = state.time;
  endAttack(state);
}

// ======================================================
// attack: INFINITE LOOP SPIN  (phase 2)
// telegraph → spinning multi-hit chase toward the player
// ======================================================

export function updateInfiniteLoopSpin(state: GameState, dt: number): void {
  const b = state.boss;
  const p = pace(state);
  const tele = SPIN.telegraph * p;
  const t = b.attackTimer;

  if (t < tele) {
    setAnim(state, 'telegraph');
    return;
  }

  if (t < tele + SPIN.spinTime) {
    setAnim(state, 'attack');
    b.attackData['spinning'] = 1; // renderer spins the sprite
    // chase the player
    const dir = vecNorm(vec(state.player.pos.x - b.pos.x, state.player.pos.y - b.pos.y));
    b.facing = dir;
    moveBoss(state, vecScale(dir, SPIN.speed), dt);
    // periodic hit ticks while overlapping the spin radius
    const lastHit = b.attackData['lastHit'] ?? -999;
    if (t - lastHit >= SPIN.hitInterval) {
      const d = vecDist(b.pos, state.player.pos);
      if (d < SPIN.hitRadius + state.player.radius && state.player.iFrames <= 0) {
        b.attackData['lastHit'] = t;
        damagePlayer(state, SPIN.damage, b.pos);
      }
    }
    if (Math.random() < 0.3) {
      spawnParticles(state, b.pos, COLORS.corruptionGlow, 2, 180, 2.5);
    }
    return;
  }

  b.attackData['spinning'] = 0;
  if (t < tele + SPIN.spinTime + SPIN.recover * p) {
    setAnim(state, 'recover');
    return;
  }
  endAttack(state);
}

// ======================================================
// attack: SEGFAULT BEAM  (phase 2)
// telegraph → rotating glitch beam sweeping the arena
// ======================================================

export function updateSegfaultBeam(state: GameState, _dt: number): void {
  const b = state.boss;
  const p = pace(state);
  const tele = BEAM.telegraph * p;
  const t = b.attackTimer;

  if (t < tele) {
    setAnim(state, 'telegraph');
    // start aimed at the player; sweep direction chosen once
    b.attackData['angle'] = angleTo(b.pos, state.player.pos);
    if (!b.attackData['sweepDir']) {
      b.attackData['sweepDir'] = Math.random() < 0.5 ? 1 : -1;
    }
    b.attackData['beamOn'] = 0;
    return;
  }

  if (t < tele + BEAM.beamTime) {
    setAnim(state, 'attack');
    b.attackData['beamOn'] = 1;
    const angle = (b.attackData['angle'] ?? 0) +
      (t - tele) * BEAM.rotateSpeed * (b.attackData['sweepDir'] ?? 1);
    b.attackData['beamAngle'] = angle;
    b.facing = vec(Math.cos(angle), Math.sin(angle));

    // beam collision: distance from player to the beam ray segment
    const lastTick = b.attackData['lastTick'] ?? -999;
    if (t - lastTick >= BEAM.tickInterval) {
      const pl = state.player;
      const dx = pl.pos.x - b.pos.x;
      const dy = pl.pos.y - b.pos.y;
      const along = dx * Math.cos(angle) + dy * Math.sin(angle);
      if (along > b.radius * 0.5 && along < BEAM.length) {
        const perp = Math.abs(-dx * Math.sin(angle) + dy * Math.cos(angle));
        if (perp < BEAM.width / 2 + pl.radius && pl.iFrames <= 0) {
          b.attackData['lastTick'] = t;
          damagePlayerDot(state, BEAM.damage);
          spawnParticles(state, pl.pos, COLORS.projectile, 4, 100, 2);
          state.screenShake = Math.max(state.screenShake, SHAKE_HEAVY * 0.5);
        }
      }
    }
    return;
  }

  b.attackData['beamOn'] = 0;
  if (t < tele + BEAM.beamTime + BEAM.recover * p) {
    setAnim(state, 'recover');
    return;
  }
  endAttack(state);
}
