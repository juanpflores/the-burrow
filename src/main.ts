import './style.css';
import type { GameState, InputState } from './game/types';
import { Engine } from './game/engine';
import { createRabbitSprites } from './sprites/rabbit';
import { createBugSprites } from './sprites/bug';
import { InputManager } from './ui/input';
import { Renderer } from './ui/renderer';
import { Hud } from './ui/hud';
import { Screens } from './ui/screens';

const FIXED_DT = 1 / 60;
const MAX_FRAME_DELTA = 0.25; // cap to avoid spiral-of-death after tab sleep
const INTRO_DURATION = 2.6;   // letterbox + name reveal

// ---- bootstrap ----

const canvas = document.querySelector<HTMLCanvasElement>('#game');
const overlay = document.querySelector<HTMLElement>('#overlay');
if (!canvas || !overlay) throw new Error('Missing #game canvas or #overlay element');

const engine = new Engine(0);
const renderer = new Renderer(canvas, createRabbitSprites(), createBugSprites(false), createBugSprites(true));
const hud = new Hud();
const screens = new Screens(overlay);
const input = new InputManager();
const ctx = canvas.getContext('2d')!;

let introTimer = 0;
let endScreenDelay = 0; // brief pause before death/victory overlay accepts input

screens.showTitle();

// ---- phase state machine (menus, transitions) ----

function handlePhase(state: GameState, inp: InputState): void {
  switch (state.phase) {
    case 'title': {
      if (inp.confirmPressed) {
        startFight(state.deathCount);
      }
      break;
    }

    case 'intro': {
      introTimer += FIXED_DT;
      if (introTimer > 1.0 && !engine.state.bossNameRevealed) {
        engine.state.bossNameRevealed = true;
      }
      if (introTimer >= INTRO_DURATION || inp.confirmPressed) {
        engine.state.bossNameRevealed = true;
        engine.state.phase = 'fighting';
      }
      break;
    }

    case 'playerDead': {
      endScreenDelay += FIXED_DT;
      if (endScreenDelay > 1.2 && !overlay!.classList.contains('visible')) {
        screens.showDeath(state.deathCount);
      }
      if (endScreenDelay > 1.6 && inp.confirmPressed) {
        startFight(state.deathCount);
      }
      break;
    }

    case 'victory': {
      endScreenDelay += FIXED_DT;
      if (endScreenDelay > 0.8 && !overlay!.classList.contains('visible')) {
        screens.showVictory();
      }
      if (endScreenDelay > 1.4 && inp.confirmPressed) {
        startFight(state.deathCount);
      }
      break;
    }

    case 'fighting':
    case 'bossDying':
      endScreenDelay = 0;
      break;
  }
}

function startFight(deathCount: number): void {
  engine.reset(deathCount);
  hud.reset();
  screens.hide();
  introTimer = 0;
  endScreenDelay = 0;
  engine.state.phase = 'intro';
}

// ---- fixed-timestep loop ----

let lastTime = performance.now();
let accumulator = 0;

function frame(now: number): void {
  let delta = (now - lastTime) / 1000;
  lastTime = now;
  if (delta > MAX_FRAME_DELTA) delta = MAX_FRAME_DELTA;
  accumulator += delta;

  while (accumulator >= FIXED_DT) {
    const inp = input.getState();
    handlePhase(engine.state, inp);
    engine.update(FIXED_DT, inp);
    input.consumePressed();
    accumulator -= FIXED_DT;
  }

  renderer.render(engine.state);
  hud.draw(ctx, engine.state);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);