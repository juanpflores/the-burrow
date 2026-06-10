import type { BossSprites } from '../game/types';
import { seededRandom } from '../game/utils';
import { buildSheet } from './pixel';

// ======================================================
// GLITCHMAW, The Unhandled Exception — 32×32 grids ×4
// Drawn onto character grids then fed through buildSheet.
// Faces right by default (renderer mirrors for left).
// ======================================================

const SCALE = 4;
const N = 32;

// phase-1 palette: chitin black-purple, error-red eyes, glitch-green veins
const PALETTE_P1: Record<string, string> = {
  c: '#2a1f33', // chitin base
  C: '#473a59', // chitin highlight
  d: '#191223', // chitin shadow
  l: '#3c2f4a', // legs
  m: '#5c4a70', // mandibles
  e: '#a31621', // eye dim
  E: '#ff2e3e', // eye bright
  g: '#1d6b2e', // corruption vein
  G: '#39ff5e', // glitch bright
  W: '#e8e4f0', // hurt flash
};

// phase-2 palette: corrupted green-on-black, carapace cracked open
const PALETTE_P2: Record<string, string> = {
  c: '#101c14', // blackened chitin
  C: '#1d6b2e', // green-lit ridge
  d: '#070d09',
  l: '#16301f',
  m: '#2fae4d',
  e: '#c41a28',
  E: '#ff2e3e',
  g: '#2fae4d',
  G: '#39ff5e',
  W: '#d6ffe0',
};

// ---- tiny char-grid toolkit ----

type Grid = string[][];

function makeGrid(): Grid {
  return Array.from({ length: N }, () => Array<string>(N).fill('.'));
}

function set(g: Grid, x: number, y: number, ch: string): void {
  const xi = Math.round(x);
  const yi = Math.round(y);
  if (xi < 0 || xi >= N || yi < 0 || yi >= N) return;
  g[yi][xi] = ch;
}

function ellipse(g: Grid, cx: number, cy: number, rx: number, ry: number, ch: string): void {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const nx = (x - cx) / rx;
      const ny = (y - cy) / ry;
      if (nx * nx + ny * ny <= 1) set(g, x, y, ch);
    }
  }
}

function line(g: Grid, x0: number, y0: number, x1: number, y1: number, ch: string): void {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    set(g, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ch);
  }
}

function toFrame(g: Grid): string[] {
  return g.map((row) => row.join(''));
}

// ---- bug body assembly ----

interface BugOpts {
  legSwing?: number;      // px offset of leg tips (walk cycle)
  mandible?: number;      // 0 closed, 1 ajar, 2 wide
  eyesBright?: boolean;
  headExt?: number;       // head pushed forward (attack lunge)
  slump?: boolean;        // recover pose
  raiseForelegs?: boolean;
  cracks?: number;        // 0..3 carapace cracks (enrage)
}

function buildBug(o: BugOpts = {}): Grid {
  const g = makeGrid();
  const swing = o.legSwing ?? 0;
  const ext = o.headExt ?? 0;
  const cy = o.slump ? 18 : 16;
  const ry = o.slump ? 5 : 6;

  // legs first (under body) — 3 pairs anchored along the abdomen/thorax
  const anchors = [9, 14, 19];
  anchors.forEach((ax, i) => {
    const ph = i % 2 === 0 ? swing : -swing;
    const fore = i === 2 && o.raiseForelegs;
    // top leg
    line(g, ax, cy - ry + 1, ax + 2 + ph, cy - ry - 3, 'l');
    line(g, ax + 2 + ph, cy - ry - 3, ax + 4 + ph, fore ? cy - ry - 8 : cy - ry - 5, 'l');
    // bottom leg
    line(g, ax, cy + ry - 1, ax + 2 - ph, cy + ry + 3, 'l');
    line(g, ax + 2 - ph, cy + ry + 3, ax + 4 - ph, fore ? cy + ry + 8 : cy + ry + 5, 'l');
  });

  // abdomen, thorax, head
  ellipse(g, 11, cy, 9, ry, 'c');
  ellipse(g, 20, cy, 5, Math.min(5, ry), 'c');
  ellipse(g, 26 + ext, cy, 3.4, 3.2, 'c');

  // shading along bottom, highlight ridge along top
  ellipse(g, 11, cy + 3, 7, 2.4, 'd');
  ellipse(g, 11, cy - 3, 6, 1.6, 'C');
  ellipse(g, 20, cy - 2, 3, 1.2, 'C');

  // corruption veins on abdomen
  line(g, 5, cy + 1, 9, cy - 2, 'g');
  line(g, 9, cy - 2, 13, cy + 2, 'g');
  set(g, 7, cy, 'G');
  set(g, 12, cy + 1, 'G');

  // carapace cracks (enrage) — glitch green splitting open
  const cracks = o.cracks ?? 0;
  if (cracks >= 1) {
    line(g, 8, cy - 4, 12, cy, 'G');
    line(g, 12, cy, 10, cy + 4, 'G');
  }
  if (cracks >= 2) {
    line(g, 15, cy - 5, 17, cy - 1, 'G');
    line(g, 17, cy - 1, 14, cy + 3, 'G');
    line(g, 20, cy - 3, 22, cy + 2, 'G');
  }
  if (cracks >= 3) {
    line(g, 4, cy - 2, 7, cy + 3, 'G');
    ellipse(g, 11, cy, 3, 2, 'G');
    set(g, 11, cy, 'g');
  }

  // eyes
  const eye = o.eyesBright ? 'E' : 'e';
  set(g, 27 + ext, cy - 2, eye);
  set(g, 28 + ext, cy - 2, eye);
  set(g, 27 + ext, cy + 2, eye);
  set(g, 28 + ext, cy + 2, eye);
  if (o.eyesBright) {
    set(g, 26 + ext, cy - 2, 'E');
    set(g, 26 + ext, cy + 2, 'E');
  }

  // mandibles
  const mo = o.mandible ?? 0;
  const hx = 29 + ext;
  line(g, hx, cy - 2, hx + 2, cy - 3 - mo, 'm');
  line(g, hx + 2, cy - 3 - mo, hx + 3, cy - 1 - mo, 'm');
  line(g, hx, cy + 2, hx + 2, cy + 3 + mo, 'm');
  line(g, hx + 2, cy + 3 + mo, hx + 3, cy + 1 + mo, 'm');

  return g;
}

/** Replace roughly `fraction` of body pixels with transparency (dying dissolve). */
function dissolve(src: Grid, fraction: number, seed: number, sparks: number): Grid {
  const rand = seededRandom(seed);
  const g = src.map((row) => [...row]);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      if (g[y][x] !== '.' && rand() < fraction) g[y][x] = '.';
    }
  }
  // scattered 0/1-glyph-like glitch sparks drifting off the corpse
  for (let i = 0; i < sparks; i++) {
    const x = Math.floor(rand() * N);
    const y = Math.floor(rand() * N);
    set(g, x, y, rand() < 0.5 ? 'G' : 'g');
  }
  return g;
}

/** Flash roughly half of the body pixels white (hurt recoil). */
function whiteFlash(src: Grid, seed: number): Grid {
  const rand = seededRandom(seed);
  const g = src.map((row) => [...row]);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const ch = g[y][x];
      if (ch !== '.' && ch !== 'e' && ch !== 'E' && rand() < 0.5) g[y][x] = 'W';
    }
  }
  return g;
}

// ---- sheet assembly ----

export function createBugSprites(phase2 = false): BossSprites {
  const pal = phase2 ? PALETTE_P2 : PALETTE_P1;
  const base = (o: BugOpts = {}) => toFrame(buildBug(o));

  const idle = [base({ mandible: 0 }), base({ mandible: 1 })];
  const walk = [
    base({ legSwing: -2 }),
    base({ legSwing: 0 }),
    base({ legSwing: 2 }),
    base({ legSwing: 0, mandible: 1 }),
  ];
  const telegraph = [
    base({ eyesBright: true, raiseForelegs: true, mandible: 1 }),
    base({ eyesBright: true, raiseForelegs: true, mandible: 2 }),
  ];
  const attack = [
    base({ eyesBright: true, mandible: 2, headExt: 0 }),
    base({ eyesBright: true, mandible: 2, headExt: 2 }),
    base({ eyesBright: true, mandible: 0, headExt: 3 }),
  ];
  const recover = [base({ slump: true, mandible: 1 })];
  const hurt = [toFrame(whiteFlash(buildBug({ mandible: 1 }), 1337))];
  const enrage = [
    base({ eyesBright: true, cracks: 1, mandible: 1 }),
    base({ eyesBright: true, cracks: 2, mandible: 2 }),
    base({ eyesBright: true, cracks: 3, mandible: 2, raiseForelegs: true }),
  ];
  const dyingBase = buildBug({ mandible: 2, cracks: 3 });
  const dying = [
    toFrame(dissolve(dyingBase, 0.15, 11, 6)),
    toFrame(dissolve(dyingBase, 0.4, 22, 12)),
    toFrame(dissolve(dyingBase, 0.65, 33, 18)),
    toFrame(dissolve(dyingBase, 0.88, 44, 24)),
  ];

  return {
    idle: buildSheet(idle, pal, SCALE, 2, true),
    walk: buildSheet(walk, pal, SCALE, 8, true),
    telegraph: buildSheet(telegraph, pal, SCALE, 6, true),
    attack: buildSheet(attack, pal, SCALE, 10, false),
    recover: buildSheet(recover, pal, SCALE, 1, false),
    hurt: buildSheet(hurt, pal, SCALE, 1, false),
    enrage: buildSheet(enrage, pal, SCALE, 6, true),
    dying: buildSheet(dying, pal, SCALE, 3, false),
  };
}