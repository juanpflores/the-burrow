import type { GameState } from '../game/types';
import { ARENA_WIDTH, ARENA_HEIGHT, COLORS } from '../game/constants';
import { clamp } from '../game/utils';

const BOSS_NAME = 'GLITCHMAW, THE UNHANDLED EXCEPTION';

/**
 * Canvas-drawn HUD: player HP/stamina bars + flask icons top-left,
 * Elden Ring–style boss name banner + segmented HP bar bottom-center,
 * death counter.
 */
export class Hud {
  private displayedBossHp = -1; // lag bar (white damage trail)

  draw(ctx: CanvasRenderingContext2D, state: GameState): void {
    if (state.phase === 'title') return;

    this.drawPlayerBars(ctx, state);
    if (state.bossNameRevealed) {
      this.drawBossBar(ctx, state);
    }
    this.drawDeathCounter(ctx, state);
  }

  // ---- player ----

  private drawPlayerBars(ctx: CanvasRenderingContext2D, state: GameState): void {
    const p = state.player;
    const x = 24;
    let y = 22;

    // HP bar
    const hpW = 220;
    const hpH = 14;
    this.bar(ctx, x, y, hpW, hpH, p.hp / p.maxHp, COLORS.hudHp, COLORS.hudHpBg);
    y += hpH + 6;

    // stamina bar
    const stW = 170;
    const stH = 9;
    this.bar(ctx, x, y, stW, stH, p.stamina / p.maxStamina, COLORS.hudStamina, COLORS.hudStaminaBg);
    y += stH + 12;

    // flask icons
    for (let i = 0; i < p.maxFlasks; i++) {
      const fx = x + i * 22;
      const full = i < p.flasks;
      ctx.save();
      // bottle body
      ctx.fillStyle = full ? COLORS.corruptionGlow : '#222a24';
      ctx.strokeStyle = full ? '#9affb4' : '#3a443c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(fx + 5, y);
      ctx.lineTo(fx + 11, y);
      ctx.lineTo(fx + 13, y + 6);
      ctx.lineTo(fx + 13, y + 14);
      ctx.lineTo(fx + 3, y + 14);
      ctx.lineTo(fx + 3, y + 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // neck
      ctx.fillStyle = full ? '#2a6e3a' : '#1c221d';
      ctx.fillRect(fx + 6, y - 4, 4, 4);
      ctx.restore();
    }
  }

  private bar(
    ctx: CanvasRenderingContext2D,
    x: number, y: number, w: number, h: number,
    frac: number, fill: string, bg: string,
  ): void {
    frac = clamp(frac, 0, 1);
    ctx.save();
    // backplate
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, w, h);
    // fill
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, w * frac, h);
    // top sheen
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(x, y, w * frac, Math.max(1, h * 0.3));
    // frame
    ctx.strokeStyle = '#4a4438';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 0.5, y - 0.5, w + 1, h + 1);
    ctx.restore();
  }

  // ---- boss ----

  private drawBossBar(ctx: CanvasRenderingContext2D, state: GameState): void {
    const b = state.boss;
    const w = ARENA_WIDTH * 0.62;
    const h = 12;
    const x = (ARENA_WIDTH - w) / 2;
    const y = ARENA_HEIGHT - 58;

    const frac = clamp(b.hp / b.maxHp, 0, 1);

    // lag bar easing
    if (this.displayedBossHp < 0) this.displayedBossHp = frac;
    this.displayedBossHp += (frac - this.displayedBossHp) * 0.06;
    if (this.displayedBossHp < frac) this.displayedBossHp = frac;

    ctx.save();

    // name banner
    ctx.font = '17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(BOSS_NAME, ARENA_WIDTH / 2 + 1, y - 9);
    ctx.fillStyle = b.phase === 2 ? COLORS.corruptionGlow : COLORS.bone;
    ctx.fillText(BOSS_NAME, ARENA_WIDTH / 2, y - 10);

    // backplate
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = COLORS.bossBarBg;
    ctx.fillRect(x, y, w, h);

    // white lag trail
    ctx.fillStyle = 'rgba(230, 225, 210, 0.55)';
    ctx.fillRect(x, y, w * this.displayedBossHp, h);

    // hp fill (phase tint)
    ctx.fillStyle = b.phase === 2 ? COLORS.bossBarPhase2 : COLORS.bossBar;
    ctx.fillRect(x, y, w * frac, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y, w * frac, 3);

    // segment ticks every 10%
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 10; i++) {
      const sx = x + (w * i) / 10;
      ctx.beginPath();
      ctx.moveTo(sx, y);
      ctx.lineTo(sx, y + h);
      ctx.stroke();
    }

    // ornate frame
    ctx.strokeStyle = b.phase === 2 ? '#2fae4d' : '#6e5a3a';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 1, y - 1, w + 2, h + 2);
    // end caps
    ctx.fillStyle = b.phase === 2 ? '#2fae4d' : '#6e5a3a';
    ctx.beginPath();
    ctx.arc(x - 6, y + h / 2, 3, 0, Math.PI * 2);
    ctx.arc(x + w + 6, y + h / 2, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawDeathCounter(ctx: CanvasRenderingContext2D, state: GameState): void {
    if (state.deathCount <= 0) return;
    ctx.save();
    ctx.font = '13px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(`deaths: ${state.deathCount}`, ARENA_WIDTH - 20, 30);
    ctx.restore();
  }

  /** Reset lag-bar memory between fights. */
  reset(): void {
    this.displayedBossHp = -1;
  }
}