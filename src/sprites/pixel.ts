import type { SpriteSheet } from '../game/types';

/**
 * Build a sprite sheet (horizontal strip canvas) from ASCII pixel-grid frames.
 *
 * Each frame is an array of equal-length strings; each character maps through
 * `palette` to a CSS color. Characters not present in the palette (typically
 * '.' or ' ') are transparent.
 */
export function buildSheet(
  frames: string[][],
  palette: Record<string, string>,
  scale: number,
  fps = 8,
  loop = true,
): SpriteSheet {
  if (frames.length === 0) throw new Error('buildSheet: no frames');
  const gridH = frames[0].length;
  const gridW = frames[0][0].length;
  const frameWidth = gridW * scale;
  const frameHeight = gridH * scale;

  const canvas = document.createElement('canvas');
  canvas.width = frameWidth * frames.length;
  canvas.height = frameHeight;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  frames.forEach((frame, fi) => {
    const ox = fi * frameWidth;
    for (let y = 0; y < frame.length; y++) {
      const row = frame[y];
      for (let x = 0; x < row.length; x++) {
        const color = palette[row[x]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(ox + x * scale, y * scale, scale, scale);
      }
    }
  });

  return { canvas, frameWidth, frameHeight, frameCount: frames.length, fps, loop };
}

/** Return a new sheet with every frame mirrored horizontally (for facing left). */
export function mirrorSheet(sheet: SpriteSheet): SpriteSheet {
  const canvas = document.createElement('canvas');
  canvas.width = sheet.canvas.width;
  canvas.height = sheet.canvas.height;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < sheet.frameCount; i++) {
    ctx.save();
    ctx.translate(i * sheet.frameWidth + sheet.frameWidth, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(
      sheet.canvas,
      i * sheet.frameWidth, 0, sheet.frameWidth, sheet.frameHeight,
      0, 0, sheet.frameWidth, sheet.frameHeight,
    );
    ctx.restore();
  }
  return { ...sheet, canvas };
}

/** Pick the current frame index for a sheet given elapsed animation time. */
export function frameIndex(sheet: SpriteSheet, animTime: number): number {
  const raw = Math.floor(animTime * sheet.fps);
  if (sheet.loop) return raw % sheet.frameCount;
  return Math.min(raw, sheet.frameCount - 1);
}