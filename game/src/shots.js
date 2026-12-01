// The screenshot scenes behind ?shot=title|day|night|end. Each plays the real rules forward
// from a fresh world with a scripted pilot at the controls — a careful little survivor who
// gathers, builds a fire and defends it — so every frame is a moment a real game can reach,
// and the same seed always reaches the same one.

import { DAY_SECONDS, FIELD, PLAYER, STEP } from './config.js';
import { ACTION_BUILD_FIRE, ACTION_BUILD_WALL, ACTION_EAT } from './input.js';
import { PHASE_NIGHT } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const CENTRE = { x: FIELD.width / 2, y: FIELD.height / 2 };

function steer(input, from, to, arrive = 12) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  input.move.x = Math.abs(dx) < 7 ? 0 : Math.sign(dx);
  input.move.y = Math.abs(dy) < 7 ? 0 : Math.sign(dy);
  input.aim.x = to.x;
  input.aim.y = to.y;
  return Math.hypot(dx, dy) <= arrive;
}

function stockedNode(state, kinds) {
  let best = null;
  let bestDist = Infinity;
  for (const node of state.nodes) {
    if (node.amount <= 0 || !kinds.includes(node.kind)) continue;
    const d = Math.hypot(node.x - state.player.x, node.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = node;
    }
  }
  return best;
}

function nearestShade(state) {
  let best = null;
  let bestDist = Infinity;
  for (const shade of state.shades) {
    const d = Math.hypot(shade.x - state.player.x, shade.y - state.player.y);
    if (d < bestDist) {
      bestDist = d;
      best = shade;
    }
  }
  return best;
}

/** One pilot decision, written into the scripted input. With `hold` set, the night pilot
 * stands its ground at the fire instead of chasing — the pose the night scene ends in. */
function pilot(world, input, hold = false) {
  const state = world.state;
  const player = state.player;
  input.move.x = 0;
  input.move.y = 0;
  input.gather = false;
  input.swing = false;

  if (player.hunger < 52 && player.berries > 0) input.actions |= ACTION_EAT;

  const fire = world.nearestFire(player.x, player.y);

  if (state.phase === PHASE_NIGHT) {
    const shade = nearestShade(state);
    if (hold && fire) {
      // Stand and face the nearest shade without chasing or swinging: the night closes in
      // around the firelight, which is the frame the scene wants.
      steer(input, player, { x: fire.x + 34, y: fire.y + 24 });
      if (shade) {
        input.aim.x = shade.x;
        input.aim.y = shade.y;
      }
      return;
    }
    if (player.health < 42 && fire) {
      steer(input, player, { x: fire.x + 26, y: fire.y + 18 });
      if (shade) {
        input.aim.x = shade.x;
        input.aim.y = shade.y;
        if (Math.hypot(shade.x - player.x, shade.y - player.y) < PLAYER.swingRange + 16) input.swing = true;
      }
      return;
    }
    if (shade) {
      const d = Math.hypot(shade.x - player.x, shade.y - player.y);
      if (d > PLAYER.swingRange - 6) steer(input, player, shade, 8);
      else {
        input.aim.x = shade.x;
        input.aim.y = shade.y;
        input.swing = true;
      }
      return;
    }
    if (fire) steer(input, player, { x: fire.x + 30, y: fire.y + 22 });
    return;
  }

  // Daylight: stock up, then raise the camp.
  if (!fire) {
    if (player.wood >= 5) {
      if (steer(input, player, { x: CENTRE.x - 30, y: CENTRE.y + 64 }, 16)) {
        input.move.x = 0;
        input.move.y = -1;
        input.actions |= ACTION_BUILD_FIRE;
      }
      return;
    }
    gatherFrom(world, input, ['tree', 'rock']);
    return;
  }
  const walls = state.builds.filter((b) => b.kind === 'wall').length;
  if (walls === 0 && player.wood >= 3) {
    if (steer(input, player, { x: fire.x, y: fire.y + 96 }, 14)) {
      input.move.x = 0;
      input.move.y = -1;
      input.actions |= ACTION_BUILD_WALL;
    }
    return;
  }
  if (player.wood < 11) {
    gatherFrom(world, input, ['tree', 'rock']);
    return;
  }
  if (player.berries < 3) {
    gatherFrom(world, input, ['bush']);
    return;
  }
  steer(input, player, { x: fire.x + 44, y: fire.y + 30 });
}

function gatherFrom(world, input, kinds) {
  const state = world.state;
  const player = state.player;
  const node = stockedNode(state, kinds);
  if (!node) return;
  const arrived = steer(input, player, node, PLAYER.gatherRange - 14);
  if (arrived) {
    input.move.x = 0;
    input.move.y = 0;
    input.aim.x = node.x;
    input.aim.y = node.y;
    input.gather = true;
  }
}

function run(world, input, seconds, usePilot, holdSeconds = 0) {
  const steps = Math.round(seconds / STEP);
  const holdSteps = Math.round(holdSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (usePilot) pilot(world, input, i >= steps - holdSteps);
    world.step(STEP, input);
    if (world.state.over) break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it and the best score
 * to show. `input` is the scripted input the pilot drives.
 */
export function stageShot(name, world, input) {
  world.reset();
  if (name === 'day') {
    run(world, input, 46, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    run(world, input, DAY_SECONDS + 24, true, 12);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    run(world, input, DAY_SECONDS + 60, false);
    return { screen: SCREEN_OVER, best: 0 };
  }
  run(world, input, 4, false);
  return { screen: SCREEN_TITLE, best: 0 };
}
