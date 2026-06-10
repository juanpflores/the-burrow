import type {
  GameState, PlayerSprites, BossSprites, SpriteSheet, Vec2, PlayerAnim, BossAnim,
} from '../game/types';
import {
  ARENA_WIDTH, ARENA_HEIGHT, ARENA_INSET,
  LUNGE, SLAM, SPIN, BEAM,
  COLORS,
} from '../game/constants';
import { seededRandom, clamp } from '../game/utils';
import { frameIndex, mirrorSheet } from '../sprites/pixel';

/**
 * Canvas renderer: grim corrupted-repository arena, sprite entities with
 * facing flip, telegraph indicators, transient effects, screen shake.
 */
export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private floor: HTMLCanvasElement;
  private playerSprites: PlayerSprites;
  private playerSpritesLeft: Record<PlayerAnim, SpriteSheet>;
  private bossSprites: BossSprites;
  private bossSpritesLeft: Record<BossAnim, SpriteSheet>;
  private bossSpritesP2: BossSprites;
  private bossSpritesP2Left: Record<BossAnim, SpriteSheet>;

  constructor(
    canvas: HTMLCanvasElement,
    playerSprites: PlayerSprites,
    bossSprites: BossSprites,
    bossSpritesP2: BossSprites,
  ) {
    canvas.width = ARENA_WIDTH;
    canvas.height = ARENA_HEIGHT;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;

    this.playerSprites = playerSprites;
    this.bossSprites = bossSprites;
    this.bossSpritesP2 = bossSpritesP2;
    this.playerSpritesLeft = this.mirrorAll(playerSprites);
    this.bossSpritesLeft = this.mirrorAll(bossSprites);
    this.bossSpritesP2Left = this.mirrorAll(bossSpritesP2);

    this.floor = this.prerenderFloor();
  }

  private mirrorAll<K extends string>(sheets: Record<K, SpriteSheet>): Record<K, SpriteSheet> {
    const out = {} as Record<K, SpriteSheet>;
    for (const key of Object.keys(sheets) as K[]) {
      out[key] = mirrorSheet(sheets[key]);
    }
    return out;
  }

  // ---- static floor pre-render ----

  private prerenderFloor(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = ARENA_WIDTH;
    c.height = ARENA_HEIGHT;
    const ctx = c.getContext('2d')!;
    const rand = seededRandom(0xdecafbad);

    // base void
    ctx.fillStyle = COLORS.bg;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    // cracked stone tiles
    const tile = 64;
    for (let ty = 0; ty < ARENA_HEIGHT / tile; ty++) {
      for (let tx = 0; tx < ARENA_WIDTH / tile; tx++) {
        const shade = rand();
        ctx.fillStyle = shade < 0.33 ? COLORS.floorDark : shade < 0.72 ? COLORS.floorMid : COLORS.floorLight;
        ctx.fillRect(tx * tile, ty * tile, tile, tile);
        // tile seams
        ctx.strokeStyle = COLORS.crack;
        ctx.lineWidth = 2;
        ctx.strokeRect(tx * tile + 0.5, ty * tile + 0.5, tile, tile);
        // random crack inside tile
        if (rand() < 0.45) {
          const x0 = tx * tile + rand() * tile;
          const y0 = ty * tile + rand() * tile;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          let x = x0;
          let y = y0;
          const segs = 2 + Math.floor(rand() * 3);
          for (let i = 0; i < segs; i++) {
            x += (rand() - 0.5) * 40;
            y += (rand() - 0.5) * 40;
            ctx.lineTo(x, y);
          }
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }
    }

    // glowing green corruption veins crawling across the floor
    for (let v = 0; v < 7; v++) {
      let x = rand() * ARENA_WIDTH;
      let y = rand() * ARENA_HEIGHT;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const segs = 6 + Math.floor(rand() * 6);
      for (let i = 0; i < segs; i++) {
        x += (rand() - 0.5) * 120;
        y += (rand() - 0.5) * 120;
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = COLORS.corruption;
      ctx.lineWidth = 2.5;
      ctx.globalAlpha = 0.55;
      ctx.stroke();
      ctx.strokeStyle = COLORS.corruptionGlow;
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.35;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // scattered bones & dead branches
    for (let i = 0; i < 26; i++) {
      const x = ARENA_INSET + rand() * (ARENA_WIDTH - ARENA_INSET * 2);
      const y = ARENA_INSET + rand() * (ARENA_HEIGHT - ARENA_INSET * 2);
      const kind = rand();
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rand() * Math.PI * 2);
      if (kind < 0.4) {
        // small bone
        ctx.fillStyle = COLORS.boneDim;
        ctx.fillRect(-7, -1.5, 14, 3);
        ctx.beginPath();
        ctx.arc(-7, -2, 2.5, 0, Math.PI * 2);
        ctx.arc(-7, 2, 2.5, 0, Math.PI * 2);
        ctx.arc(7, -2, 2.5, 0, Math.PI * 2);
        ctx.arc(7, 2, 2.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (kind < 0.6) {
        // skull-ish lump
        ctx.fillStyle = COLORS.boneDim;
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = COLORS.crack;
        ctx.fillRect(-3, -1, 2, 2);
        ctx.fillRect(1, -1, 2, 2);
      } else {
        // dead branch
        ctx.strokeStyle = '#3a3128';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.lineTo(10, 0);
        ctx.moveTo(2, 0);
        ctx.lineTo(8, -6);
        ctx.stroke();
      }
      ctx.restore();
    }

    // crumbling edge band + fog wall ring
    ctx.strokeStyle = 'rgba(57, 255, 94, 0.10)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ARENA_INSET - 8, ARENA_INSET - 8, ARENA_WIDTH - (ARENA_INSET - 8) * 2, ARENA_HEIGHT - (ARENA_INSET - 8) * 2);

    // vignette darkness
    const grad = ctx.createRadialGradient(
      ARENA_WIDTH / 2, ARENA_HEIGHT / 2, ARENA_HEIGHT * 0.32,
      ARENA_WIDTH / 2, ARENA_HEIGHT / 2, ARENA_HEIGHT * 0.78,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

    return c;
  }

  // ---- main render ----

  render(state: GameState): void {
    const ctx = this.ctx;
    ctx.save();
    this.applyShake(state);

    ctx.drawImage(this.floor, 0, 0);

    this.drawPools(state);
    this.drawTelegraphs(state);
    this.drawShockwaves(state);
    this.drawBoss(state);
    this.drawBeam(state);
    this.drawPlayer(state);
    this.drawProjectiles(state);
    this.drawParticles(state);
    this.drawDamageNumbers(state);

    ctx.restore();

    // intro letterbox bars (drawn unshaken)
    if (state.phase === 'intro') {
      const h = 64;
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, ARENA_WIDTH, h);
      ctx.fillRect(0, ARENA_HEIGHT - h, ARENA_WIDTH, h);
    }
  }

  private applyShake(state: GameState): void {
    if (state.screenShake > 0) {
      const mag = Math.min(state.screenShake, 0.4) * 22;
      this.ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
  }

  // ---- entities ----

  private drawSheet(sheet: SpriteSheet, pos: Vec2, animTime: number, yLift = 0): void {
    const fi = frameIndex(sheet, animTime);
    this.ctx.drawImage(
      sheet.canvas,
      fi * sheet.frameWidth, 0, sheet.frameWidth, sheet.frameHeight,
      Math.round(pos.x - sheet.frameWidth / 2),
      Math.round(pos.y - sheet.frameHeight / 2 - yLift),
      sheet.frameWidth, sheet.frameHeight,
    );
  }

  private drawShadow(pos: Vec2, rx: number, alpha = 0.4): void {
    const ctx = this.ctx;
    ctx.fillStyle = `rgba(0,0,0,${alpha})`;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + rx * 0.55, rx, rx * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawPlayer(state: GameState): void {
    const p = state.player;
    const ctx = this.ctx;
    const facingLeft = p.facing.x < -0.01;
    const sheets = facingLeft ? this.playerSpritesLeft : this.playerSprites;
    const sheet = sheets[p.anim];

    this.drawShadow(p.pos, p.radius + 4, 0.45);

    // i-frame ghosting
    if (p.iFrames > 0 && p.anim === 'roll') {
      ctx.globalAlpha = 0.65;
    }
    this.drawSheet(sheet, p.pos, p.animTime, 6);
    ctx.globalAlpha = 1;

    // damage flash
    if (p.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.hitFlash * 3) * 0.4;
      ctx.fillStyle = COLORS.bloodBright;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y - 6, p.radius + 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // heal channel glow ring
    if (p.anim === 'heal') {
      ctx.strokeStyle = COLORS.poolEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.pos.x, p.pos.y, p.radius + 10 + Math.sin(state.time * 8) * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  private drawBoss(state: GameState): void {
    const b = state.boss;
    const ctx = this.ctx;
    const facingLeft = b.facing.x < -0.01;
    const base = b.phase === 2
      ? (facingLeft ? this.bossSpritesP2Left : this.bossSpritesP2)
      : (facingLeft ? this.bossSpritesLeft : this.bossSprites);
    const sheet = base[b.anim];

    const airborne = b.attackData['airborne'] ?? 0;
    const lift = airborne * 70;
    const spinning = (b.attackData['spinning'] ?? 0) > 0;

    this.drawShadow(b.pos, b.radius * (1 - airborne * 0.4), 0.5);

    if (spinning) {
      ctx.save();
      ctx.translate(b.pos.x, b.pos.y - 10);
      ctx.rotate(state.time * 14);
      const fi = frameIndex(sheet, b.animTime);
      ctx.drawImage(
        sheet.canvas,
        fi * sheet.frameWidth, 0, sheet.frameWidth, sheet.frameHeight,
        -sheet.frameWidth / 2, -sheet.frameHeight / 2,
        sheet.frameWidth, sheet.frameHeight,
      );
      ctx.restore();
    } else {
      this.drawSheet(sheet, b.pos, b.animTime, 10 + lift);
    }

    // hit flash overlay
    if (b.hitFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.hitFlash * 4) * 0.4;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y - 10 - lift, b.radius * 0.9, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // enrage burst glow
    if (b.enrageFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, b.enrageFlash) * 0.35;
      ctx.fillStyle = COLORS.corruptionGlow;
      ctx.beginPath();
      ctx.arc(b.pos.x, b.pos.y - 10, b.radius * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---- telegraphs ----

  private drawTelegraphs(state: GameState): void {
    const b = state.boss;
    if (b.anim !== 'telegraph' || !b.currentAttack) return;
    const ctx = this.ctx;
    const pulse = 0.65 + Math.sin(state.time * 12) * 0.35;

    switch (b.currentAttack) {
      case 'nullPointerLunge': {
        const tx = b.attackData['teleX'];
        const ty = b.attackData['teleY'];
        if (tx === undefined) break;
        // dash corridor
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.strokeStyle = COLORS.telegraphEdge;
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(b.pos.x, b.pos.y);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = COLORS.telegraph;
        ctx.beginPath();
        ctx.arc(tx, ty, LUNGE.hitRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        break;
      }
      case 'stackOverflowSlam': {
        const tx = b.attackData['targetX'];
        const ty = b.attackData['targetY'];
        if (tx === undefined || ty === undefined) break;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = COLORS.telegraph;
        ctx.beginPath();
        ctx.arc(tx, ty, SLAM.landRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.telegraphEdge;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(tx, ty, SLAM.landRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'mergeConflictSpray':
      case 'memoryLeakPools': {
        // pulsing danger ring around the boss
        ctx.save();
        ctx.globalAlpha = pulse * 0.8;
        ctx.strokeStyle = COLORS.telegraphEdge;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.pos.x, b.pos.y, b.radius + 16, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'infiniteLoopSpin': {
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = COLORS.telegraph;
        ctx.beginPath();
        ctx.arc(b.pos.x, b.pos.y, SPIN.hitRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = COLORS.telegraphEdge;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(b.pos.x, b.pos.y, SPIN.hitRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        break;
      }
      case 'segfaultBeam': {
        const angle = b.attackData['angle'] ?? 0;
        ctx.save();
        ctx.globalAlpha = pulse * 0.8;
        ctx.strokeStyle = COLORS.telegraphEdge;
        ctx.lineWidth = 4;
        ctx.setLineDash([14, 10]);
        ctx.beginPath();
        ctx.moveTo(b.pos.x, b.pos.y);
        ctx.lineTo(b.pos.x + Math.cos(angle) * BEAM.length, b.pos.y + Math.sin(angle) * BEAM.length);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
        break;
      }
    }
  }

  private drawBeam(state: GameState): void {
    const b = state.boss;
    if ((b.attackData['beamOn'] ?? 0) <= 0) return;
    const angle = b.attackData['beamAngle'] ?? 0;
    const ctx = this.ctx;
    const ex = b.pos.x + Math.cos(angle) * BEAM.length;
    const ey = b.pos.y + Math.sin(angle) * BEAM.length;

    ctx.save();
    // outer glow
    ctx.strokeStyle = 'rgba(57, 255, 94, 0.25)';
    ctx.lineWidth = BEAM.width + 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.pos.x, b.pos.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    // core
    ctx.strokeStyle = 'rgba(57, 255, 94, 0.75)';
    ctx.lineWidth = BEAM.width * (0.7 + Math.sin(state.time * 30) * 0.15);
    ctx.beginPath();
    ctx.moveTo(b.pos.x, b.pos.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    // white-hot center
    ctx.strokeStyle = 'rgba(230, 255, 235, 0.9)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(b.pos.x, b.pos.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.restore();
  }

  // ---- transient effects ----

  private drawProjectiles(state: GameState): void {
    const ctx = this.ctx;
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.fillStyle = 'rgba(57, 255, 94, 0.25)';
      ctx.beginPath();
      ctx.arc(pr.pos.x, pr.pos.y, pr.radius + 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = COLORS.projectile;
      ctx.beginPath();
      ctx.arc(pr.pos.x, pr.pos.y, pr.radius, 0, Math.PI * 2);
      ctx.fill();
      // glitchy core
      ctx.fillStyle = '#d6ffe0';
      ctx.fillRect(pr.pos.x - 2, pr.pos.y - 2, 4, 4);
      ctx.restore();
    }
  }

  private drawPools(state: GameState): void {
    const ctx = this.ctx;
    for (const pool of state.pools) {
      const fade = clamp(pool.life / pool.maxLife, 0, 1);
      const wobble = 1 + Math.sin(state.time * 5 + pool.pos.x) * 0.04;
      ctx.save();
      ctx.globalAlpha = 0.45 + fade * 0.45;
      ctx.fillStyle = COLORS.poolFill;
      ctx.beginPath();
      ctx.ellipse(pool.pos.x, pool.pos.y, pool.radius * wobble, pool.radius * 0.72 * wobble, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = COLORS.poolEdge;
      ctx.lineWidth = 2;
      ctx.stroke();
      // bubbles
      const bub = Math.sin(state.time * 7 + pool.pos.y);
      if (bub > 0.4) {
        ctx.fillStyle = COLORS.corruptionGlow;
        ctx.globalAlpha = 0.5 * fade;
        ctx.beginPath();
        ctx.arc(pool.pos.x + Math.sin(pool.pos.x + state.time) * pool.radius * 0.4, pool.pos.y - 4, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private drawShockwaves(state: GameState): void {
    const ctx = this.ctx;
    for (const w of state.shockwaves) {
      const fade = 1 - w.radius / w.maxRadius;
      ctx.save();
      ctx.globalAlpha = 0.35 + fade * 0.55;
      ctx.strokeStyle = COLORS.shockwave;
      ctx.lineWidth = w.width;
      ctx.beginPath();
      ctx.arc(w.pos.x, w.pos.y, w.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = (0.35 + fade * 0.55) * 0.6;
      ctx.strokeStyle = '#ffd9a0';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawParticles(state: GameState): void {
    const ctx = this.ctx;
    for (const pt of state.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.pos.x - pt.size / 2, pt.pos.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  private drawDamageNumbers(state: GameState): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    for (const dn of state.damageNumbers) {
      ctx.globalAlpha = clamp(dn.life / 0.9, 0, 1);
      ctx.fillStyle = '#000';
      ctx.fillText(String(dn.value), dn.pos.x + 1, dn.pos.y + 1);
      ctx.fillStyle = dn.color;
      ctx.fillText(String(dn.value), dn.pos.x, dn.pos.y);
    }
    ctx.restore();
  }
}