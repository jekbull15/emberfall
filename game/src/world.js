// EMBERFALL's simulation: one clearing, one survivor, and what the dark sends after her.
// Fixed-step updates only — no rendering, no DOM — so the same seed and the same inputs
// always play out the same way (the screenshot scenes lean on that).

import {
  BUILD,
  DAY_SECONDS,
  FIELD,
  FOOD,
  HARVEST,
  NIGHT_SECONDS,
  NIGHTS_TO_WIN,
  PLAYER,
  SHADE,
  WORLD_COUNT,
} from './config.js';

export const EVENT_CHOP = 1;
export const EVENT_PICKUP = 2;
export const EVENT_EAT = 4;
export const EVENT_SWING = 8;
export const EVENT_HIT_SHADE = 16;
export const EVENT_SHADE_DIE = 32;
export const EVENT_PLAYER_HIT = 64;
export const EVENT_BUILD = 128;
export const EVENT_DENIED = 256;
export const EVENT_NIGHTFALL = 512;
export const EVENT_DAWN = 1024;
export const EVENT_OVER = 2048;
export const EVENT_WIN = 4096;

export const PHASE_DAY = 'day';
export const PHASE_NIGHT = 'night';

const MARGIN = 26;

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function createWorld(random) {
  const state = {
    time: 0,
    phase: PHASE_DAY,
    phaseTime: 0,
    day: 1,
    nightsSurvived: 0,
    player: null,
    nodes: [],
    builds: [],
    shades: [],
    particles: [],
    floaters: [],
    shadesToSpawn: 0,
    shadesSpawned: 0,
    spawnTimer: 0,
    banner: null,
    shake: 0,
    over: false,
    won: false,
  };

  function scatter(count, kind, stocked) {
    const placed = [];
    let guard = 0;
    while (placed.length < count && guard < 600) {
      guard += 1;
      const point = {
        kind,
        x: random.range(70, FIELD.width - 70),
        y: random.range(120, FIELD.height - 60),
        amount: stocked,
        stocked,
        sway: random.range(0, Math.PI * 2),
      };
      if (Math.hypot(point.x - FIELD.width / 2, point.y - FIELD.height / 2) < 92) continue;
      if (state.nodes.some((n) => Math.hypot(n.x - point.x, n.y - point.y) < 74)) continue;
      if (placed.some((n) => Math.hypot(n.x - point.x, n.y - point.y) < 74)) continue;
      placed.push(point);
    }
    state.nodes.push(...placed);
  }

  function reset() {
    state.time = 0;
    state.phase = PHASE_DAY;
    state.phaseTime = 0;
    state.day = 1;
    state.nightsSurvived = 0;
    state.player = {
      x: FIELD.width / 2,
      y: FIELD.height / 2 + 30,
      vx: 0,
      vy: 0,
      face: -Math.PI / 2,
      moving: false,
      health: PLAYER.maxHealth,
      hunger: PLAYER.maxHunger,
      wood: 0,
      berries: 0,
      invuln: 0,
      swingCd: 0,
      swingAnim: 0,
      gatherTarget: null,
      gatherProgress: 0,
      chopTick: 0,
    };
    state.nodes = [];
    scatter(WORLD_COUNT.trees, 'tree', 3);
    scatter(WORLD_COUNT.bushes, 'bush', 2);
    scatter(WORLD_COUNT.rocks, 'rock', 2);
    state.builds = [];
    state.shades = [];
    state.particles = [];
    state.floaters = [];
    state.shadesToSpawn = 0;
    state.shadesSpawned = 0;
    state.spawnTimer = 0;
    state.banner = { title: 'Day 1', sub: 'Gather wood and berries before dark', t: 3.4 };
    state.shake = 0;
    state.over = false;
    state.won = false;
  }

  function burst(x, y, count, color, speed, life, size, gravity = 0) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.range(0, Math.PI * 2);
      const v = random.range(speed * 0.3, speed);
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.35,
        life: random.range(life * 0.5, life),
        maxLife: life,
        size: random.range(size * 0.5, size),
        color,
        gravity,
      });
    }
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, life: 1.15 });
  }

  function nearestNode(x, y, kinds) {
    let best = null;
    let bestDist = Infinity;
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      if (kinds && !kinds.includes(node.kind)) continue;
      const d = Math.hypot(node.x - x, node.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function nearestFire(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const build of state.builds) {
      if (build.kind !== 'fire') continue;
      const d = Math.hypot(build.x - x, build.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = build;
      }
    }
    return best;
  }

  function inFirelight(x, y) {
    return state.builds.some(
      (b) => b.kind === 'fire' && Math.hypot(b.x - x, b.y - y) < BUILD.fireLight,
    );
  }

  function harvest(node) {
    const player = state.player;
    node.amount -= 1;
    if (node.kind === 'tree') {
      player.wood += HARVEST.treeWood;
      floater(node.x, node.y - 44, `+${HARVEST.treeWood} wood`, '#e8c07a');
      burst(node.x, node.y - 30, 10, '#7a5a34', 90, 0.5, 3, 260);
    } else if (node.kind === 'bush') {
      player.berries += HARVEST.bushBerries;
      floater(node.x, node.y - 30, `+${HARVEST.bushBerries} berries`, '#ff8fab');
      burst(node.x, node.y - 12, 8, '#c94f6d', 70, 0.45, 3, 160);
    } else {
      player.wood += HARVEST.rockWood;
      floater(node.x, node.y - 26, `+${HARVEST.rockWood} wood`, '#d8dde3');
      burst(node.x, node.y - 10, 8, '#9aa0a8', 80, 0.4, 3, 300);
    }
  }

  function tryBuild(kind) {
    const player = state.player;
    const def = kind === 'fire' ? BUILD.campfire : BUILD[kind];
    const cost = def.wood;
    if (player.wood < cost) return EVENT_DENIED;
    const x = player.x + Math.cos(player.face) * 48;
    const y = player.y + Math.sin(player.face) * 48;
    if (x < 34 || x > FIELD.width - 34 || y < 96 || y > FIELD.height - 30) return EVENT_DENIED;
    if (state.builds.some((b) => Math.hypot(b.x - x, b.y - y) < 40)) return EVENT_DENIED;
    player.wood -= cost;
    state.builds.push({
      kind,
      x,
      y,
      health: kind === 'wall' ? BUILD.wallHealth : 1,
      maxHealth: kind === 'wall' ? BUILD.wallHealth : 1,
      phase: random.range(0, Math.PI * 2),
    });
    burst(x, y, 12, '#c9a06a', 80, 0.5, 3, 200);
    floater(x, y - 30, def.label, '#f4efe4');
    return EVENT_BUILD;
  }

  function spawnShade() {
    const player = state.player;
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 12; tries += 1) {
      const side = random.int(0, 3);
      if (side === 0) { x = random.range(0, FIELD.width); y = 40; }
      else if (side === 1) { x = random.range(0, FIELD.width); y = FIELD.height - 16; }
      else if (side === 2) { x = 16; y = random.range(90, FIELD.height - 20); }
      else { x = FIELD.width - 16; y = random.range(90, FIELD.height - 20); }
      if (Math.hypot(x - player.x, y - player.y) > 300) break;
    }
    state.shades.push({
      x,
      y,
      vx: 0,
      vy: 0,
      health: SHADE.health + state.nightsSurvived * 4,
      maxHealth: SHADE.health + state.nightsSurvived * 4,
      attackCd: 0,
      spikeCd: 0,
      wobble: random.range(0, Math.PI * 2),
    });
    state.shadesSpawned += 1;
  }

  function stepPlayer(dt, input) {
    const player = state.player;
    let events = 0;
    const move = input.direction();
    const length = Math.hypot(move.x, move.y);
    player.moving = length > 0;
    if (length > 0) {
      player.vx = (move.x / length) * PLAYER.speed;
      player.vy = (move.y / length) * PLAYER.speed;
      player.face = Math.atan2(move.y, move.x);
    } else {
      player.vx = 0;
      player.vy = 0;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;

    // Solid things push back: trees, rocks and anything built.
    const solids = [
      ...state.nodes.filter((n) => n.kind !== 'bush'),
      ...state.builds.filter((b) => b.kind !== 'spikes'),
    ];
    for (const solid of solids) {
      const d = Math.hypot(player.x - solid.x, player.y - solid.y);
      const min = PLAYER.radius + 16;
      if (d > 0.01 && d < min) {
        player.x = solid.x + ((player.x - solid.x) / d) * min;
        player.y = solid.y + ((player.y - solid.y) / d) * min;
      }
    }
    player.x = Math.min(FIELD.width - MARGIN, Math.max(MARGIN, player.x));
    player.y = Math.min(FIELD.height - MARGIN, Math.max(84, player.y));

    // One-shot actions: eat and build.
    const actions = input.takeActions();
    if (actions & 4) {
      if (player.berries > 0 && player.hunger < PLAYER.maxHunger - 1) {
        player.berries -= 1;
        player.hunger = Math.min(PLAYER.maxHunger, player.hunger + FOOD.berryHunger);
        events |= EVENT_EAT;
        burst(player.x, player.y - 18, 6, '#ff8fab', 50, 0.4, 3, 120);
      } else {
        events |= EVENT_DENIED;
      }
    }
    if (actions & 8) events |= tryBuild('fire');
    if (actions & 16) events |= tryBuild('wall');
    if (actions & 32) events |= tryBuild('spikes');

    // Gathering: hold E beside something stocked.
    player.gatherTarget = null;
    if (input.gathering()) {
      const node = nearestNode(player.x, player.y, null);
      if (node && Math.hypot(node.x - player.x, node.y - player.y) < PLAYER.gatherRange) {
        player.gatherTarget = node;
        player.face = Math.atan2(node.y - player.y, node.x - player.x);
        player.gatherProgress += dt;
        player.chopTick -= dt;
        if (player.chopTick <= 0) {
          player.chopTick = 0.24;
          events |= EVENT_CHOP;
          burst(node.x, node.y - 16, 3, '#8a6b48', 60, 0.3, 2, 240);
        }
        if (player.gatherProgress >= PLAYER.gatherSeconds) {
          player.gatherProgress = 0;
          harvest(node);
          events |= EVENT_PICKUP;
        }
      } else {
        player.gatherProgress = Math.max(0, player.gatherProgress - dt * 2);
      }
    } else {
      player.gatherProgress = Math.max(0, player.gatherProgress - dt * 2);
    }

    // The axe.
    player.swingCd -= dt;
    player.swingAnim = Math.max(0, player.swingAnim - dt);
    if (input.takeSwing() && player.swingCd <= 0) {
      player.swingCd = PLAYER.swingCooldown;
      player.swingAnim = 0.18;
      events |= EVENT_SWING;
      for (const shade of state.shades) {
        const d = Math.hypot(shade.x - player.x, shade.y - player.y);
        if (d > PLAYER.swingRange + SHADE.radius) continue;
        const angle = Math.atan2(shade.y - player.y, shade.x - player.x);
        let diff = Math.abs(angle - player.face) % (Math.PI * 2);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > 1.15) continue;
        shade.health -= PLAYER.swingDamage;
        shade.vx += Math.cos(angle) * PLAYER.swingKnockback;
        shade.vy += Math.sin(angle) * PLAYER.swingKnockback;
        burst(shade.x, shade.y, 7, '#4a4364', 110, 0.4, 4, 60);
        events |= EVENT_HIT_SHADE;
        if (shade.health <= 0) {
          burst(shade.x, shade.y, 18, '#2c2742', 130, 0.7, 5, 40);
          floater(shade.x, shade.y - 22, 'shade banished', '#b9aef0');
          events |= EVENT_SHADE_DIE;
        }
      }
      state.shades = state.shades.filter((s) => s.health > 0);
    }

    // Hunger, starving, and the fire's slow mending.
    player.hunger = Math.max(0, player.hunger - PLAYER.hungerDrain * dt);
    if (player.hunger <= 0) player.health -= PLAYER.starveDamage * dt;
    const fire = nearestFire(player.x, player.y);
    if (fire && Math.hypot(fire.x - player.x, fire.y - player.y) < PLAYER.fireRange) {
      player.health = Math.min(PLAYER.maxHealth, player.health + PLAYER.fireHeal * dt);
      if (random.chance(dt * 2.2)) {
        state.particles.push({
          x: fire.x + random.range(-9, 9),
          y: fire.y - 10,
          vx: random.range(-7, 7),
          vy: random.range(-46, -26),
          life: random.range(0.5, 1),
          maxLife: 1,
          size: random.range(1.6, 3),
          color: '#ffb35c',
          gravity: -30,
        });
      }
    }
    player.invuln = Math.max(0, player.invuln - dt);
    if (player.health <= 0) {
      player.health = 0;
      state.over = true;
      events |= EVENT_OVER;
      burst(player.x, player.y, 26, '#e0a458', 130, 0.8, 4, 120);
    }
    return events;
  }

  function stepShades(dt) {
    let events = 0;
    const player = state.player;
    if (state.phase === PHASE_NIGHT && state.shadesSpawned < state.shadesToSpawn) {
      state.spawnTimer -= dt;
      if (state.spawnTimer <= 0) {
        state.spawnTimer = SHADE.spawnInterval * random.range(0.7, 1.3);
        spawnShade();
      }
    }
    for (const shade of state.shades) {
      shade.wobble += dt * 3.1;
      shade.attackCd -= dt;
      shade.spikeCd -= dt;
      const toPlayer = Math.hypot(player.x - shade.x, player.y - shade.y);
      let mx = (player.x - shade.x) / (toPlayer || 1);
      let my = (player.y - shade.y) / (toPlayer || 1);

      // Firelight is pain: shades slow inside it and skirt wide of a campfire
      // unless their prey is already close.
      let speed = SHADE.speed + state.nightsSurvived * SHADE.speedPerNight;
      if (inFirelight(shade.x, shade.y)) speed *= SHADE.litSlowdown;
      const fire = nearestFire(shade.x, shade.y);
      if (fire && toPlayer > 130) {
        const fd = Math.hypot(fire.x - shade.x, fire.y - shade.y);
        if (fd < SHADE.fireShy + 60) {
          mx += ((shade.x - fire.x) / (fd || 1)) * 1.4;
          my += ((shade.y - fire.y) / (fd || 1)) * 1.4;
        }
      }

      // A wall in the way gets torn at instead of walked through.
      let blocked = null;
      for (const build of state.builds) {
        if (build.kind !== 'wall') continue;
        if (Math.hypot(build.x - shade.x, build.y - shade.y) < SHADE.radius + 20) blocked = build;
      }
      if (blocked) {
        shade.vx *= 0.8;
        shade.vy *= 0.8;
        if (shade.attackCd <= 0) {
          shade.attackCd = SHADE.attackCooldown;
          blocked.health -= SHADE.damage;
          burst(blocked.x, blocked.y - 8, 5, '#a9743f', 80, 0.35, 3, 220);
          if (blocked.health <= 0) {
            burst(blocked.x, blocked.y, 16, '#8a6b48', 110, 0.55, 4, 240);
            state.builds = state.builds.filter((b) => b !== blocked);
          }
        }
      } else {
        const ml = Math.hypot(mx, my) || 1;
        shade.vx += ((mx / ml) * speed - shade.vx) * Math.min(1, dt * 4);
        shade.vy += ((my / ml) * speed - shade.vy) * Math.min(1, dt * 4);
      }
      shade.x += shade.vx * dt;
      shade.y += shade.vy * dt;
      shade.x = Math.min(FIELD.width - 12, Math.max(12, shade.x));
      shade.y = Math.min(FIELD.height - 12, Math.max(70, shade.y));

      // Spikes bite anything that stands on them.
      for (const build of state.builds) {
        if (build.kind !== 'spikes') continue;
        if (Math.hypot(build.x - shade.x, build.y - shade.y) < 24 && shade.spikeCd <= 0) {
          shade.spikeCd = 0.5;
          shade.health -= BUILD.spikeDamage;
          burst(shade.x, shade.y, 5, '#4a4364', 90, 0.35, 3, 60);
          events |= EVENT_HIT_SHADE;
          if (shade.health <= 0) events |= EVENT_SHADE_DIE;
        }
      }

      // Claws.
      if (toPlayer < SHADE.radius + PLAYER.radius + 4 && shade.attackCd <= 0) {
        shade.attackCd = SHADE.attackCooldown;
        if (player.invuln <= 0 && !state.over) {
          player.health -= SHADE.damage;
          player.invuln = PLAYER.invulnerable;
          state.shake = 0.35;
          burst(player.x, player.y - 6, 9, '#e5534b', 110, 0.4, 3, 140);
          events |= EVENT_PLAYER_HIT;
          if (player.health <= 0) {
            player.health = 0;
            state.over = true;
            events |= EVENT_OVER;
          }
        }
      }
    }
    if (state.shades.some((s) => s.health <= 0)) {
      for (const shade of state.shades) {
        if (shade.health <= 0) burst(shade.x, shade.y, 14, '#2c2742', 120, 0.6, 5, 40);
      }
      state.shades = state.shades.filter((s) => s.health > 0);
    }
    return events;
  }

  function stepPhase(dt) {
    let events = 0;
    state.phaseTime += dt;
    const length = state.phase === PHASE_DAY ? DAY_SECONDS : NIGHT_SECONDS;
    if (state.phaseTime < length) return events;
    state.phaseTime = 0;
    if (state.phase === PHASE_DAY) {
      state.phase = PHASE_NIGHT;
      state.shadesToSpawn = SHADE.perNightBase + (state.day - 1) * SHADE.perNightStep + 2;
      state.shadesSpawned = 0;
      state.spawnTimer = 1.2;
      state.banner = {
        title: `Night ${state.day}`,
        sub: state.day === 1 ? 'The shades are coming — stay by the fire' : 'The dark sends more of them',
        t: 3.6,
      };
      events |= EVENT_NIGHTFALL;
    } else {
      // Dawn: whatever is left of the night burns away.
      for (const shade of state.shades) burst(shade.x, shade.y, 10, '#ffb35c', 90, 0.6, 4, 30);
      state.shades = [];
      state.nightsSurvived += 1;
      if (state.nightsSurvived >= NIGHTS_TO_WIN) {
        state.won = true;
        state.banner = { title: 'Dawn of the sixth day', sub: 'You survived the Emberfall', t: 5 };
        events |= EVENT_WIN;
      } else {
        state.day += 1;
        state.phase = PHASE_DAY;
        for (const node of state.nodes) node.amount = node.stocked;
        state.banner = {
          title: `Day ${state.day}`,
          sub: `${NIGHTS_TO_WIN - state.nightsSurvived} night${NIGHTS_TO_WIN - state.nightsSurvived === 1 ? '' : 's'} to go`,
          t: 3.4,
        };
        events |= EVENT_DAWN;
      }
    }
    return events;
  }

  function step(dt, input) {
    state.time += dt;
    let events = 0;
    if (!state.over && !state.won) {
      events |= stepPlayer(dt, input);
      events |= stepShades(dt);
      if (!state.over && !state.won) events |= stepPhase(dt);
    }
    for (const particle of state.particles) {
      particle.life -= dt;
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    state.particles = state.particles.filter((p) => p.life > 0);
    for (const floater of state.floaters) {
      floater.life -= dt;
      floater.y -= 26 * dt;
    }
    state.floaters = state.floaters.filter((f) => f.life > 0);
    if (state.banner) {
      state.banner.t -= dt;
      if (state.banner.t <= 0) state.banner = null;
    }
    state.shake = Math.max(0, state.shake - dt);
    return events;
  }

  reset();
  return { state, reset, step, nearestNode, nearestFire };
}
