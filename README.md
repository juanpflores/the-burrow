# The Burrow — Trial of the Last Reviewer

A Souls-like single-boss arena fight that runs entirely in the browser. You play
**Sir Hopsalot, the Last Reviewer**, descending into a corrupted repository to slay
**GLITCHMAW — The Unhandled Exception**, the bug gnawing at the last clean commit.

Dodge-roll through telegraphed attacks, manage stamina and healing flasks, and learn
the boss's two-phase moveset. Everything — the player, the boss, and every sprite — is
drawn to a canvas at runtime with no art assets.

## Features

- **Stamina-based combat** — light attacks, chainable light combos, and heavy attacks,
  each gated by a shared stamina pool with delayed regen.
- **Dodge-roll with i-frames** — 0.35s of invincibility on a 0.4s roll, the core defensive tool.
- **Two boss phases** — GLITCHMAW enrages at 50% HP, speeding up and unlocking two new attacks.
- **Six telegraphed boss attacks**, themed after version-control pain:
  Null Pointer Lunge, Stack Overflow Slam, Merge Conflict Spray, Memory Leak Pools,
  Infinite Loop Spin (phase 2), and Segfault Beam (phase 2).
- **Stagger system** — pile on enough damage in a window to briefly stagger the boss.
- **Healing flasks**, a poise/hurt-lock system, screen shake, particles, and damage numbers.
- **Procedural pixel sprites** — all character and boss frames are generated in code.

## Controls

| Action | Keys |
| --- | --- |
| Move | `WASD` / Arrow keys |
| Roll (dodge) | `Space` |
| Light attack | `J` / `Z` |
| Heavy attack | `K` / `X` |
| Drink healing flask | `H` / `C` |
| Confirm (menus) | `Enter` / `Space` |

Start with 100 HP, 100 stamina, and 4 flasks (each heals 45 HP over a ~1.2s interruptible channel).

## Getting started

Requires [Node.js](https://nodejs.org/) (18+).

```bash
npm install      # install dependencies
npm run dev      # start the Vite dev server
```

Then open the URL Vite prints (typically http://localhost:5173).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload. |
| `npm run build` | Type-check (`tsc`) and build a production bundle. |
| `npm run preview` | Serve the production build locally. |

## Tech stack

- **TypeScript** — strict, no game framework.
- **Vite** — dev server and bundler.
- **HTML5 Canvas** — all rendering; no external art or audio assets.

## Project structure

```
index.html              # canvas mount point
src/
  main.ts               # bootstrap + game-flow state machine (title/intro/fight/death/victory)
  style.css             # layout and DOM-overlay styling
  game/
    engine.ts           # core update loop: player, combat, collisions, hazards
    boss.ts             # GLITCHMAW AI, attack sequencing, two-phase behavior
    constants.ts        # all tuning values (arena, player, boss, attacks, palette)
    types.ts            # shared game-state and entity interfaces
    utils.ts            # vector/math helpers
  ui/
    renderer.ts         # canvas drawing of arena, entities, telegraphs, effects
    hud.ts              # HP / stamina / flask / boss health bars
    input.ts            # keyboard input manager
    screens.ts          # title, death, and victory DOM overlays
  sprites/
    pixel.ts            # procedural pixel-art helpers
    rabbit.ts           # Sir Hopsalot sprite generation
    bug.ts              # GLITCHMAW sprite generation
```

## Tuning

Combat feel lives in [`src/game/constants.ts`](src/game/constants.ts) — player speed,
stamina costs, attack damage and reach, every boss attack's telegraph/recovery timing,
phase thresholds, and the color palette. Adjust values there to rebalance the fight.
