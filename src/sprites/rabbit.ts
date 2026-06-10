import type { PlayerSprites } from '../game/types';
import { buildSheet } from './pixel';

// ======================================================
// Sir Hopsalot, the Last Reviewer — 16×16 pixel grids ×3
// ======================================================

const SCALE = 3;

const PALETTE: Record<string, string> = {
  w: '#dcd6cc', // fur
  W: '#f2eee6', // fur highlight
  g: '#a09a8c', // fur shade
  p: '#d898a0', // inner ear
  e: '#1a1a22', // eye
  x: '#e0303f', // dead/hurt eye
  s: '#c8501e', // knight scarf (CodeRabbit rust)
  S: '#8c3514', // scarf shade
  b: '#b8c4d0', // blade steel
  B: '#6e7a88', // blade shade
  h: '#6e4a2a', // hilt
  f: '#39ff5e', // flask glow
  o: '#2a6e3a', // flask glass
  m: '#9fb8c8', // slash arc motion
};

/** Pad a sparse grid out to a full 16×16 character frame. */
function f(...rows: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < 16; i++) {
    out.push((rows[i] ?? '').padEnd(16, '.').slice(0, 16));
  }
  return out;
}

// ---- idle (2 frames, ear twitch) ----

const IDLE_A = f(
  '...w...w........',
  '...wp..wp.......',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww.h....',
  '.gwwwwwwwwhbb...',
  '..wwwwwwww..b...',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

const IDLE_B = f(
  '...w............',
  '...wp..ww.......',
  '...wp..wpw......',
  '....w...w.......',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww.h....',
  '.gwwwwwwwwhbb...',
  '..wwwwwwww..b...',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

// ---- run (4 frames, bounding gait) ----

const RUN_A = f(
  '...w...w........',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww.h....',
  '.gwwwwwwwwhbb...',
  '..wwwwwwww..b...',
  '.gww....wwg.....',
  'gw........wg....',
);

const RUN_B = f(
  '',
  '...w...w........',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww.h....',
  '.gwwwwwwwwhbb...',
  '..wwwwwwww..b...',
  '...gwwwwg.......',
  '....gwwg........',
);

const RUN_C = f(
  '...w...w........',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww.h....',
  '.gwwwwwwwwhbb...',
  '..wwwwwwww..b...',
  '..gww.ww.g......',
  '...wg...gw......',
);

const RUN_D = f(
  '',
  '...w...w........',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww.h....',
  '.gwwwwwwwwhbb...',
  '..gwwwwwww..b...',
  '...gwwwwg.......',
  '',
);

// ---- roll (4 frames, tucked ball rotation) ----

const ROLL_A = f(
  '',
  '',
  '',
  '.....wwww.......',
  '...wwWWwwww.....',
  '..wwWWwwwwww....',
  '..wwwwwwwsww....',
  '..wwwwwwsSww....',
  '..wwwwwsswww....',
  '..wwwwwwwwww....',
  '...wwwwwwww.....',
  '.....wwww.......',
);

const ROLL_B = f(
  '',
  '',
  '',
  '.....wwww.......',
  '...wwwwWWww.....',
  '..wwwwwwWWww....',
  '..wswwwwwwww....',
  '..wsSwwwwwww....',
  '..wsswwwwwww....',
  '..wwwwwwwwww....',
  '...wwwwwwww.....',
  '.....wwww.......',
);

const ROLL_C = f(
  '',
  '',
  '',
  '.....wwww.......',
  '...wwwwwwww.....',
  '..wswwwwwwww....',
  '..wsswwwwwww....',
  '..wwwwwwWWww....',
  '..wwwwwwwWWw....',
  '..wwwwwwwwww....',
  '...wwwwwwww.....',
  '.....wwww.......',
);

const ROLL_D = f(
  '',
  '',
  '',
  '.....wsww.......',
  '...wwsswwww.....',
  '..wwwwwwwwww....',
  '..wwwwwwwwww....',
  '..wWWwwwwwww....',
  '..wwWWwwwwww....',
  '..wwwwwwwwww....',
  '...wwwwwwww.....',
  '.....wwww.......',
);

// ---- light attack (3 frames, carrot-blade slash) ----

const ATK_A = f(
  '...w...w....b...',
  '...wp..wp..bb...',
  '...wp..wp.bb....',
  '....w..w..h.....',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww......',
  '.gwwwwwwww......',
  '..wwwwwwww......',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

const ATK_B = f(
  '...w...w........',
  '...wp..wp.......',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww...m...',
  '..wWWWWWwe..m...',
  '..wWWWWWww.m....',
  '...sssss........',
  '..swwwwwShbbbbB.',
  '.wwwwwwwww......',
  '.wwwwwwwww......',
  '.gwwwwwwww......',
  '..wwwwwwww......',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

const ATK_C = f(
  '...w...w........',
  '...wp..wp.......',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwwwh.....',
  '.gwwwwwwww.bb...',
  '..wwwwwwww..bb..',
  '..gww..wwg...B..',
  '.ggww..wwgg.....',
);

// ---- heavy attack (4 frames, overhead two-paw slam) ----

const HVY_A = f(
  '',
  '',
  '...w...w........',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.wwwwwwwww......',
  '.gwwwwwwww......',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

const HVY_B = f(
  '......bb........',
  '......bb........',
  '......hh........',
  '...w..ww.w......',
  '...wp.ww.wp.....',
  '....w.ww.w......',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.gwwwwwwww......',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

const HVY_C = f(
  '......BB........',
  '......bb........',
  '......bb........',
  '......bb........',
  '......hh........',
  '...w..ww.w......',
  '...wp.ww.wp.....',
  '....w.ww.w......',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS.......',
  '.wwwwwwwww......',
  '.ggww..wwgg.....',
);

const HVY_D = f(
  '',
  '',
  '',
  '...w...w........',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe......',
  '..wWWWWWww......',
  '...sssss........',
  '..swwwwwS..mm...',
  '.wwwwwwwwwhbbbB.',
  '.gwwwwwwww.mm...',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

// ---- hurt (1 frame, recoil, X eyes) ----

const HURT = f(
  '..w...w.........',
  '..wp..wp........',
  '..wp..wp........',
  '...w..w.........',
  '..wwwwww........',
  '.wWWWWWwx.......',
  '.wWWWWWww.......',
  '..sssss.........',
  '.swwwwwS........',
  'wwwwwwwww.......',
  'wwwwwwwww.h.....',
  'gwwwwwwwwhbb....',
  '.wwwwwwww..b....',
  '.gww..wwg.......',
  'ggww..wwgg......',
);

// ---- heal (2 frames, drinking glowing flask) ----

const HEAL_A = f(
  '...w...w........',
  '...wp..wp.......',
  '...wp..wp.......',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe.f....',
  '..wWWWWWwwofo...',
  '...sssss...o....',
  '..swwwwwSww.....',
  '.wwwwwwwww......',
  '.wwwwwwwww......',
  '.gwwwwwwww......',
  '..wwwwwwww......',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

const HEAL_B = f(
  '...w...w...f....',
  '...wp..wp.f.f...',
  '...wp..wp..f....',
  '....w..w........',
  '...wwwwww.......',
  '..wWWWWWwe.f....',
  '..wWWWWWwwofo...',
  '...sssss...o....',
  '..swwwwwSww.....',
  '.wwwwwwwww......',
  '.wwwwwwwww......',
  '.gwwwwwwww......',
  '..wwwwwwww......',
  '..gww..wwg......',
  '.ggww..wwgg.....',
);

// ---- dead (1 frame, collapsed) ----

const DEAD = f(
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '',
  '......x..x......',
  '..wwwwwwwwww....',
  '.wwwwwwwwwwww...',
  'w.wwwwwwwwwwws..',
  '..g..g...g..g...',
);

export function createRabbitSprites(): PlayerSprites {
  return {
    idle: buildSheet([IDLE_A, IDLE_B], PALETTE, SCALE, 2, true),
    run: buildSheet([RUN_A, RUN_B, RUN_C, RUN_D], PALETTE, SCALE, 10, true),
    roll: buildSheet([ROLL_A, ROLL_B, ROLL_C, ROLL_D], PALETTE, SCALE, 10, true),
    attack: buildSheet([ATK_A, ATK_B, ATK_C], PALETTE, SCALE, 10, false),
    heavyAttack: buildSheet([HVY_A, HVY_B, HVY_C, HVY_D], PALETTE, SCALE, 7, false),
    hurt: buildSheet([HURT], PALETTE, SCALE, 1, false),
    heal: buildSheet([HEAL_A, HEAL_B], PALETTE, SCALE, 4, true),
    dead: buildSheet([DEAD], PALETTE, SCALE, 1, false),
  };
}