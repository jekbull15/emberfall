// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps, and the renderer paints what is there. Screens: title, play, paused, game over
// and victory. World events drive the little synthesised sounds and the announcements a
// screen reader hears.
//
// ?seed=N fixes the clearing. ?shot=title|day|night|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld,
  EVENT_BUILD,
  EVENT_CHOP,
  EVENT_DAWN,
  EVENT_DENIED,
  EVENT_EAT,
  EVENT_HIT_SHADE,
  EVENT_NIGHTFALL,
  EVENT_OVER,
  EVENT_PICKUP,
  EVENT_PLAYER_HIT,
  EVENT_SHADE_DIE,
  EVENT_SWING,
  EVENT_WIN,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput, createScriptedInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const input = createScriptedInput();
  const scene = stageShot(name, world, input);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const idle = createScriptedInput();
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Day 1. Gather wood and berries before dark.');
  }

  function finish(won) {
    if (world.state.nightsSurvived > best) {
      best = world.state.nightsSurvived;
      saveBest(best);
    }
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    announce(won ? 'You survived all five nights.' : `Game over. You survived ${world.state.nightsSurvived} nights.`);
  }

  function playEvents(events) {
    if (events & EVENT_CHOP) audio.chop();
    if (events & EVENT_PICKUP) audio.pickup();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_SWING) audio.swing();
    if (events & EVENT_HIT_SHADE) audio.shadeHit();
    if (events & EVENT_SHADE_DIE) audio.shadeDie();
    if (events & EVENT_PLAYER_HIT) audio.hit();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_DENIED) audio.denied();
    if (events & EVENT_NIGHTFALL) {
      audio.nightfall();
      announce(`Night ${world.state.day}. The shades are coming.`);
    }
    if (events & EVENT_DAWN) {
      audio.dawn();
      announce(`Dawn of day ${world.state.day}.`);
    }
    if (events & EVENT_OVER) {
      audio.over();
      finish(false);
    } else if (events & EVENT_WIN) {
      audio.win();
      finish(true);
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) audio.wake();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE) {
      // The clearing idles behind the title: the world steps with nobody at the controls,
      // but the clock and the survivor's needs are pinned, so it stays a calm first day.
      while (accumulator >= STEP) {
        world.step(STEP, idle);
        accumulator -= STEP;
      }
      world.state.phaseTime = 0;
      world.state.player.hunger = 100;
      world.state.player.health = 100;
    } else if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        playEvents(world.step(STEP, input));
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Enter or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
