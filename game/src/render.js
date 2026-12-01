// EMBERFALL's renderer: everything is drawn with canvas paths — layered canopies, a stone
// ring and live flame for the campfire, palisade walls, wispy shades with ember eyes — over
// a ground texture painted once at boot. Night is a lighting pass: darkness laid over the
// world with firelight and the survivor's own small glow cut back out of it.

import { BUILD, DAY_SECONDS, FIELD, FONT, NIGHT_SECONDS, NIGHTS_TO_WIN, PALETTE, PLAYER } from './config.js';
import { PHASE_NIGHT } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const W = FIELD.width;
const H = FIELD.height;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 0 in full day, 1 in full night; eases across the first and last seconds of each phase. */
function darknessOf(state) {
  const span = 7;
  if (state.phase === PHASE_NIGHT) {
    const total = NIGHT_SECONDS;
    if (state.phaseTime < span) return state.phaseTime / span;
    if (state.phaseTime > total - span) return Math.max(0, (total - state.phaseTime) / span);
    return 1;
  }
  return 0;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let scale = 1;
  let offsetX = 0;
  let offsetY = 0;

  // --- ground texture, painted once: grass mottling, dirt worn bare at the clearing heart ---
  const ground = document.createElement('canvas');
  ground.width = W;
  ground.height = H;
  {
    const g = ground.getContext('2d');
    const rng = createRandom(7101);
    g.fillStyle = PALETTE.grassDay;
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i += 1) {
      g.fillStyle = rng.chance(0.5) ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,230,0.045)';
      g.beginPath();
      g.ellipse(rng.range(0, W), rng.range(0, H), rng.range(18, 90), rng.range(10, 46), rng.range(0, 3), 0, Math.PI * 2);
      g.fill();
    }
    for (let i = 0; i < 5200; i += 1) {
      g.fillStyle = rng.chance(0.55) ? 'rgba(30,50,20,0.16)' : 'rgba(190,220,150,0.13)';
      g.fillRect(rng.range(0, W), rng.range(0, H), rng.range(1, 3), rng.range(2, 6));
    }
    const dirt = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 190);
    dirt.addColorStop(0, 'rgba(138,107,72,0.55)');
    dirt.addColorStop(1, 'rgba(138,107,72,0)');
    g.fillStyle = dirt;
    g.fillRect(0, 0, W, H);
  }

  // --- stars, fixed points with their own twinkle phases ---
  const stars = [];
  {
    const rng = createRandom(4242);
    for (let i = 0; i < 130; i += 1) {
      stars.push({ x: rng.range(0, W), y: rng.range(0, H * 0.92), r: rng.range(0.7, 1.9), p: rng.range(0, 6) });
    }
  }

  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = W;
  lightCanvas.height = H;
  const lightCtx = lightCanvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    scale = Math.min(canvas.width / W, canvas.height / H);
    offsetX = (canvas.width - W * scale) / 2;
    offsetY = (canvas.height - H * scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function drawTree(node, time) {
    const { x, y } = node;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(x + 6, y + 8, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    if (node.amount <= 0) {
      ctx.fillStyle = PALETTE.trunk;
      roundRect(ctx, x - 7, y - 8, 14, 16, 3);
      ctx.fill();
      ctx.fillStyle = '#8a6b48';
      ctx.beginPath();
      ctx.ellipse(x, y - 8, 7, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = PALETTE.trunk;
    roundRect(ctx, x - 5, y - 16, 10, 24, 3);
    ctx.fill();
    const sway = Math.sin(time * 0.9 + node.sway) * 2.2;
    const layers = [
      { dx: -20, dy: -34, r: 27 },
      { dx: 20, dy: -36, r: 29 },
      { dx: 0, dy: -58, r: 34 },
    ];
    for (const layer of layers) {
      ctx.fillStyle = PALETTE.leaf;
      ctx.beginPath();
      ctx.arc(x + layer.dx + sway, y + layer.dy, layer.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.leafLight;
    for (const layer of layers) {
      ctx.beginPath();
      ctx.arc(x + layer.dx - 7 + sway, y + layer.dy - 8, layer.r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBush(node, time) {
    const { x, y } = node;
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 6, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#40662f';
    ctx.beginPath();
    ctx.arc(x - 12, y - 4, 15, 0, Math.PI * 2);
    ctx.arc(x + 12, y - 5, 16, 0, Math.PI * 2);
    ctx.arc(x, y - 13, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#527d3a';
    ctx.beginPath();
    ctx.arc(x - 5, y - 12, 11, 0, Math.PI * 2);
    ctx.fill();
    if (node.amount > 0) {
      ctx.fillStyle = PALETTE.berry;
      const dots = [[-13, -10], [8, -18], [15, -4], [-2, -6], [3, -22]];
      const shown = node.amount === 2 ? dots : dots.slice(0, 3);
      for (const [dx, dy] of shown) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRock(node) {
    const { x, y } = node;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 7, 24, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = node.amount > 0 ? PALETTE.rock : PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(x - 22, y + 6);
    ctx.lineTo(x - 13, y - 13);
    ctx.lineTo(x + 3, y - 19);
    ctx.lineTo(x + 19, y - 8);
    ctx.lineTo(x + 22, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 13, y - 13);
    ctx.lineTo(x + 2, y - 4);
    ctx.lineTo(x + 19, y - 8);
    ctx.stroke();
  }

  function drawFire(build, time) {
    const { x, y } = build;
    const flicker = Math.sin(time * 11 + build.phase) * 0.5 + Math.sin(time * 23 + build.phase * 2) * 0.3;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 8, 27, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7c8288';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(x + Math.cos(a) * 21, y + Math.sin(a) * 9, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = PALETTE.trunk;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 13, y + 5);
    ctx.lineTo(x + 12, y - 2);
    ctx.moveTo(x + 13, y + 5);
    ctx.lineTo(x - 12, y - 2);
    ctx.stroke();
    const flame = (r, h, color, wob) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - r, y - 2);
      ctx.quadraticCurveTo(x - r * 0.4, y - h * 0.6, x + wob, y - h);
      ctx.quadraticCurveTo(x + r * 0.4, y - h * 0.6, x + r, y - 2);
      ctx.quadraticCurveTo(x, y + 3, x - r, y - 2);
      ctx.fill();
    };
    flame(13, 30 + flicker * 5, PALETTE.fireOuter, flicker * 3);
    flame(9, 21 + flicker * 4, PALETTE.fireMid, flicker * 2);
    flame(5, 13 + flicker * 3, PALETTE.fireCore, flicker);
  }

  function drawWall(build) {
    const { x, y } = build;
    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 10, 27, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = -2; i <= 2; i += 1) {
      const lx = x + i * 10;
      const h = 34 - Math.abs(i) * 2.4;
      ctx.fillStyle = i % 2 === 0 ? '#8a6136' : '#7a532c';
      roundRect(ctx, lx - 4.6, y - h, 9.2, h + 8, 4);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,235,200,0.25)';
      ctx.beginPath();
      ctx.ellipse(lx, y - h + 1, 4.4, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#5d4023';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - 25, y - 14);
    ctx.lineTo(x + 25, y - 14);
    ctx.stroke();
    if (build.health < build.maxHealth * 0.55) {
      ctx.strokeStyle = 'rgba(30,18,8,0.65)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x - 8, y - 26);
      ctx.lineTo(x - 2, y - 12);
      ctx.lineTo(x - 9, y - 2);
      ctx.moveTo(x + 12, y - 30);
      ctx.lineTo(x + 8, y - 16);
      ctx.stroke();
    }
  }

  function drawSpikes(build) {
    const { x, y } = build;
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 6, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9a743f';
    const stakes = [[-14, 2], [-5, -3], [4, 1], [13, -2], [0, 6], [-10, 8], [9, 8]];
    for (const [dx, dy] of stakes) {
      ctx.beginPath();
      ctx.moveTo(x + dx - 3.4, y + dy + 5);
      ctx.lineTo(x + dx, y + dy - 11);
      ctx.lineTo(x + dx + 3.4, y + dy + 5);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawShade(shade, time) {
    const { x, y } = shade;
    const bob = Math.sin(shade.wobble) * 3.4;
    const sway = Math.sin(shade.wobble * 0.7) * 5;
    // A cold violet halo first, so the shape separates from the dark it hunts in.
    const halo = ctx.createRadialGradient(x, y - 8 + bob, 4, x, y - 8 + bob, 40);
    halo.addColorStop(0, 'rgba(112, 92, 196, 0.34)');
    halo.addColorStop(1, 'rgba(112, 92, 196, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y - 8 + bob, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 15, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(x, y - 10 + bob, 5, x, y - 5 + bob, 38);
    grad.addColorStop(0, 'rgba(64,54,102,0.97)');
    grad.addColorStop(1, 'rgba(18,15,30,0.9)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(x - 19, y + 13 + bob);
    ctx.quadraticCurveTo(x - 21, y - 20 + bob, x + sway * 0.4, y - 28 + bob);
    ctx.quadraticCurveTo(x + 21, y - 20 + bob, x + 19, y + 13 + bob);
    ctx.quadraticCurveTo(x + 10, y + 5 + bob, x + 4, y + 14 + bob);
    ctx.quadraticCurveTo(x - 4, y + 5 + bob, x - 10, y + 14 + bob);
    ctx.quadraticCurveTo(x - 16, y + 6 + bob, x - 19, y + 13 + bob);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150, 130, 230, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    const facing = Math.atan2(shade.vy, shade.vx);
    const ex = Math.cos(facing) * 3.6;
    const ey = Math.sin(facing) * 1.8;
    ctx.fillStyle = PALETTE.shadeEye;
    ctx.shadowColor = PALETTE.shadeEye;
    ctx.shadowBlur = 11;
    ctx.beginPath();
    ctx.arc(x - 6.8 + ex, y - 12 + bob + ey, 3.1, 0, Math.PI * 2);
    ctx.arc(x + 6.8 + ex, y - 12 + bob + ey, 3.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (shade.health < shade.maxHealth) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      roundRect(ctx, x - 17, y - 42 + bob, 34, 5, 2);
      ctx.fill();
      ctx.fillStyle = '#b9aef0';
      roundRect(ctx, x - 17, y - 42 + bob, 34 * (shade.health / shade.maxHealth), 5, 2);
      ctx.fill();
    }
  }

  function drawPlayer(state) {
    const player = state.player;
    const { x, y } = player;
    const time = state.time;
    const bob = player.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2.2) * 0.8;
    const blink = player.invuln > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.save();
    if (blink) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.26)';
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 13, 16, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // The axe swings in an arc ahead of her when she strikes or chops.
    const chopping = player.gatherTarget && player.gatherProgress > 0;
    const swingP = player.swingAnim > 0 ? 1 - player.swingAnim / 0.18 : -1;
    const chopP = chopping ? (Math.sin(time * 13) * 0.5 + 0.5) : -1;
    const armAngle = player.face + (swingP >= 0 ? -1.5 + swingP * 2.4 : chopP >= 0 ? -0.9 + chopP * 1.1 : 0.35);
    const handX = x + Math.cos(player.face) * 13;
    const handY = y - 2 + bob + Math.sin(player.face) * 8;
    ctx.strokeStyle = '#7a532c';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(handX + Math.cos(armAngle) * 17, handY + Math.sin(armAngle) * 17);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    const tipX = handX + Math.cos(armAngle) * 19;
    const tipY = handY + Math.sin(armAngle) * 19;
    ctx.arc(tipX, tipY, 4.6, armAngle - 0.7, armAngle + 1.5);
    ctx.lineTo(tipX, tipY);
    ctx.fill();
    // Cloak, hood and face.
    ctx.fillStyle = PALETTE.cloakDark;
    ctx.beginPath();
    ctx.moveTo(x - 12, y + 12);
    ctx.quadraticCurveTo(x - 13, y - 8 + bob, x, y - 12 + bob);
    ctx.quadraticCurveTo(x + 13, y - 8 + bob, x + 12, y + 12);
    ctx.quadraticCurveTo(x, y + 16, x - 12, y + 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.cloak;
    ctx.beginPath();
    ctx.moveTo(x - 9, y + 11);
    ctx.quadraticCurveTo(x - 10, y - 8 + bob, x, y - 11 + bob);
    ctx.quadraticCurveTo(x + 10, y - 8 + bob, x + 9, y + 11);
    ctx.quadraticCurveTo(x, y + 13.4, x - 9, y + 11);
    ctx.fill();
    ctx.fillStyle = PALETTE.skin;
    ctx.beginPath();
    ctx.arc(x + Math.cos(player.face) * 2.4, y - 12 + bob + Math.sin(player.face) * 1.4, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a33327';
    ctx.beginPath();
    ctx.arc(x, y - 15.4 + bob, 7.2, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Gathering ring over the node being worked.
    if (player.gatherTarget) {
      const node = player.gatherTarget;
      const p = Math.min(1, player.gatherProgress / PLAYER.gatherSeconds);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(node.x, node.y - 6, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffd23e';
      ctx.beginPath();
      ctx.arc(node.x, node.y - 6, 24, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawLighting(state, darkness) {
    if (darkness <= 0.01) return;
    const l = lightCtx;
    l.clearRect(0, 0, W, H);
    l.fillStyle = `rgba(7, 10, 30, ${0.78 * darkness})`;
    l.fillRect(0, 0, W, H);
    l.globalCompositeOperation = 'destination-out';
    const cut = (x, y, r, strength) => {
      const grad = l.createRadialGradient(x, y, r * 0.12, x, y, r);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      l.fillStyle = grad;
      l.beginPath();
      l.arc(x, y, r, 0, Math.PI * 2);
      l.fill();
    };
    cut(state.player.x, state.player.y, BUILD.playerLight, 0.85 * darkness);
    for (const build of state.builds) {
      if (build.kind !== 'fire') continue;
      const flicker = 1 + Math.sin(state.time * 9 + build.phase) * 0.05;
      cut(build.x, build.y, BUILD.fireLight * flicker, 0.95 * darkness);
    }
    l.globalCompositeOperation = 'source-over';
    ctx.drawImage(lightCanvas, 0, 0);
    // Warm halos over the flames themselves.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const build of state.builds) {
      if (build.kind !== 'fire') continue;
      const grad = ctx.createRadialGradient(build.x, build.y - 6, 4, build.x, build.y - 6, 74);
      grad.addColorStop(0, `rgba(255, 166, 66, ${0.32 * darkness + 0.1})`);
      grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(build.x, build.y - 6, 74, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Stars come out as the dark deepens.
    ctx.fillStyle = '#dfe8ff';
    for (const star of stars) {
      const tw = 0.5 + 0.5 * Math.sin(state.time * 1.7 + star.p);
      ctx.globalAlpha = darkness * (0.25 + 0.55 * tw);
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, w, h, fraction, color, icon) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (fraction > 0) {
      ctx.fillStyle = color;
      roundRect(ctx, x + 2.4, y + 2.4, Math.max(h - 4, (w - 4.8) * fraction), h - 4.8, (h - 4.8) / 2);
      ctx.fill();
    }
    ctx.font = `${h - 3}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(icon, x + 7, y + h / 2 + 0.5);
  }

  function drawHud(state) {
    const player = state.player;
    bar(18, 16, 218, 21, player.health / PLAYER.maxHealth, PALETTE.health, '♥');
    bar(18, 43, 218, 21, player.hunger / PLAYER.maxHunger, PALETTE.hunger, '🍗');
    if (player.hunger < 25) {
      ctx.fillStyle = '#ffb3a7';
      ctx.font = `600 12.5px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(player.berries > 0 ? 'Hungry — press F to eat a berry' : 'Starving — find a berry bush', 20, 78);
    }
    // Day / night medallion, top centre.
    const isNight = state.phase === PHASE_NIGHT;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, W / 2 - 126, 14, 252, 40, 20);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.stroke();
    ctx.font = `17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(isNight ? '🌙' : '☀️', W / 2 - 114, 35);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 15.5px ${FONT}`;
    const label = isNight
      ? `Night ${state.day} of ${NIGHTS_TO_WIN}`
      : `Day ${state.day} · night ${state.day} of ${NIGHTS_TO_WIN} ahead`;
    ctx.fillText(label, W / 2 - 80, 35);
    // A thin phase track under the medallion: how much of the phase is left.
    const total = isNight ? NIGHT_SECONDS : DAY_SECONDS;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, W / 2 - 104, 60, 208, 4.4, 2.2);
    ctx.fill();
    ctx.fillStyle = isNight ? PALETTE.night : '#ffd23e';
    roundRect(ctx, W / 2 - 104, 60, 208 * Math.max(0, 1 - state.phaseTime / total), 4.4, 2.2);
    ctx.fill();

    // Inventory + build bar, bottom centre.
    const slots = [
      { icon: '🪵', count: player.wood, hint: '' },
      { icon: '🫐', count: player.berries, hint: 'F eat' },
      { icon: '🔥', count: BUILD.campfire.wood, hint: '1 build' },
      { icon: '🧱', count: BUILD.wall.wood, hint: '2 build' },
      { icon: '⚔️', count: BUILD.spikes.wood, hint: '3 build' },
    ];
    const slotW = 86;
    const totalW = slots.length * slotW + (slots.length - 1) * 8;
    let sx = W / 2 - totalW / 2;
    const sy = H - 66;
    slots.forEach((slot, i) => {
      const afford = i < 2 || player.wood >= slot.count;
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, sx, sy, slotW, 52, 10);
      ctx.fill();
      ctx.strokeStyle = afford ? PALETTE.panelEdge : 'rgba(229, 83, 75, 0.45)';
      ctx.stroke();
      ctx.font = '19px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(slot.icon, sx + 9, sy + 21);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 17px ${FONT}`;
      ctx.fillText(i < 2 ? String(slot.count) : `${slot.count} 🪵`, sx + 38, sy + 21);
      if (slot.hint) {
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `11px ${FONT}`;
        ctx.fillText(slot.hint, sx + 10, sy + 41);
      }
      sx += slotW + 8;
    });
    ctx.fillStyle = 'rgba(244, 239, 228, 0.66)';
    ctx.font = `12.5px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('WASD move · E gather · Space/click swing · P pause', 18, H - 24);
    if (state.phase === PHASE_NIGHT) {
      ctx.fillStyle = 'rgba(185, 174, 240, 0.85)';
      ctx.textAlign = 'right';
      ctx.fillText(`Shades left tonight: ${state.shades.length + (state.shadesToSpawn - state.shadesSpawned)}`, W - 18, H - 24);
    }
  }

  function drawBanner(state) {
    if (!state.banner) return;
    const b = state.banner;
    const alpha = Math.min(1, b.t / 0.7, (3.6 - b.t) / 0.5 + 0.4);
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 40px Georgia, 'Times New Roman', serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 12;
    ctx.fillText(b.title, W / 2, 128);
    ctx.font = `16.5px ${FONT}`;
    ctx.fillStyle = '#efe6cf';
    ctx.fillText(b.sub, W / 2, 158);
    ctx.restore();
  }

  function centrePanel(title, titleColor, lines, accent) {
    ctx.fillStyle = 'rgba(5, 8, 6, 0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = titleColor;
    ctx.font = `700 74px Georgia, 'Times New Roman', serif`;
    ctx.fillText(title, W / 2, 238);
    ctx.shadowBlur = 8;
    ctx.fillStyle = accent;
    ctx.font = `italic 19px Georgia, 'Times New Roman', serif`;
    ctx.fillText('— survive five nights —', W / 2, 276);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = `16.5px ${FONT}`;
    lines.forEach((line, i) => {
      ctx.fillText(line, W / 2, 330 + i * 27);
    });
  }

  function draw(state, screen, best) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0d100c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, offsetX, offsetY);
    const shakeX = state.shake > 0 ? (Math.sin(state.time * 71) * state.shake * 9) : 0;
    const shakeY = state.shake > 0 ? (Math.cos(state.time * 83) * state.shake * 7) : 0;
    ctx.translate(shakeX, shakeY);

    const darkness = darknessOf(state);
    ctx.drawImage(ground, 0, 0);
    if (darkness > 0) {
      ctx.fillStyle = `rgba(24, 34, 54, ${darkness * 0.34})`;
      ctx.fillRect(0, 0, W, H);
    }

    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => (node.kind === 'tree' ? drawTree(node, state.time) : node.kind === 'bush' ? drawBush(node, state.time) : drawRock(node)) });
    for (const build of state.builds) drawables.push({ y: build.y, draw: () => (build.kind === 'fire' ? drawFire(build, state.time) : build.kind === 'wall' ? drawWall(build) : drawSpikes(build)) });
    for (const shade of state.shades) drawables.push({ y: shade.y, draw: () => drawShade(shade, state.time) });
    drawables.push({ y: state.player.y, draw: () => drawPlayer(state) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();

    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    drawLighting(state, darkness);

    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.font = `700 14.5px ${FONT}`;
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 4;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;

    // Hurt vignette.
    if (state.player.health < 34 && screen === SCREEN_PLAY) {
      const pulse = 0.16 + 0.1 * Math.sin(state.time * 5);
      const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
      grad.addColorStop(0, 'rgba(160, 20, 10, 0)');
      grad.addColorStop(1, `rgba(160, 20, 10, ${pulse + 0.14})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      drawHud(state);
      drawBanner(state);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(5, 8, 6, 0.55)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `700 44px Georgia, serif`;
      ctx.fillText('Paused', W / 2, H / 2 - 8);
      ctx.font = `16px ${FONT}`;
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('Press P or Esc to keep surviving', W / 2, H / 2 + 26);
    }
    if (screen === SCREEN_TITLE) {
      centrePanel('EMBERFALL', '#ffb35c', [
        'Gather wood and berries while the sun is up.',
        'Build a campfire and walls — at night the shades come hunting.',
        'Firelight slows them and mends you. Survive all five nights.',
        '',
        'WASD / arrows move · E gather · F eat · 1 / 2 / 3 build · Space or click to swing',
        best > 0 ? `Best so far: ${best} night${best === 1 ? '' : 's'} survived` : '',
        'Press Enter or click to begin',
      ], '#e8c07a');
    }
    if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(24, 4, 2, 0.5)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff8a7a';
      ctx.font = `700 62px Georgia, 'Times New Roman', serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = 14;
      ctx.fillText('The dark took you', W / 2, 252);
      ctx.shadowBlur = 0;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(`You survived ${state.nightsSurvived} of ${NIGHTS_TO_WIN} nights · Best: ${Math.max(best, state.nightsSurvived)}`, W / 2, 302);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15.5px ${FONT}`;
      ctx.fillText('Press Enter or click to try again', W / 2, 340);
    }
    if (screen === SCREEN_WIN) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, 'rgba(255, 178, 92, 0.28)');
      grad.addColorStop(1, 'rgba(255, 140, 66, 0.05)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd23e';
      ctx.font = `700 62px Georgia, 'Times New Roman', serif`;
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 14;
      ctx.fillText('You survived the Emberfall', W / 2, 252);
      ctx.shadowBlur = 0;
      ctx.fillStyle = PALETTE.text;
      ctx.font = `18px ${FONT}`;
      ctx.fillText(`All ${NIGHTS_TO_WIN} nights endured — the clearing is quiet again.`, W / 2, 302);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `15.5px ${FONT}`;
      ctx.fillText('Press Enter or click to play again', W / 2, 340);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw };
}
