// Keyboard and mouse, read as one snapshot per frame. Movement is a direction (WASD or the
// arrow keys), gathering is E held down, eating is F, building is 1 / 2 / 3, the axe is Space
// or a mouse click, and a few one-shot actions (confirm, pause) are queued for the shell.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_FIRE = 8;
export const ACTION_BUILD_WALL = 16;
export const ACTION_BUILD_SPIKES = 32;

const KEY_ACTIONS = {
  Enter: ACTION_CONFIRM,
  Escape: ACTION_PAUSE,
  KeyP: ACTION_PAUSE,
  KeyF: ACTION_EAT,
  Digit1: ACTION_BUILD_FIRE,
  Digit2: ACTION_BUILD_WALL,
  Digit3: ACTION_BUILD_SPIKES,
};

export function createInput(canvas) {
  const held = new Set();
  let actions = 0;
  let swingQueued = false;
  let pointer = { x: 0, y: 0, down: false };

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) actions |= action;
    if (event.code === 'Space') {
      swingQueued = true;
      actions |= ACTION_CONFIRM;
      event.preventDefault();
    }
    if (event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
    pointer.down = false;
  });

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }
  canvas.addEventListener('pointermove', (event) => {
    const point = toField(event);
    pointer.x = point.x;
    pointer.y = point.y;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toField(event);
    pointer = { x: point.x, y: point.y, down: true };
    swingQueued = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    pointer.down = false;
  });

  return {
    /** Movement direction, each axis -1, 0 or 1 (not normalised; the world normalises). */
    direction() {
      let x = 0;
      let y = 0;
      if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
      if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
      if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
      if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
      return { x, y };
    },
    gathering() {
      return held.has('KeyE');
    },
    /** One-shot actions since the last call; reading clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** True once per Space press or click until read. */
    takeSwing() {
      const taken = swingQueued;
      swingQueued = false;
      return taken;
    },
    pointer() {
      return pointer;
    },
  };
}

/** A scripted input with the same shape, for the screenshot scenes: the pilot sets the fields. */
export function createScriptedInput() {
  const script = {
    move: { x: 0, y: 0 },
    gather: false,
    actions: 0,
    swing: false,
    aim: { x: 0, y: 0 },
    direction() {
      return script.move;
    },
    gathering() {
      return script.gather;
    },
    takeActions() {
      const taken = script.actions;
      script.actions = 0;
      return taken;
    },
    takeSwing() {
      const taken = script.swing;
      script.swing = false;
      return taken;
    },
    pointer() {
      return { x: script.aim.x, y: script.aim.y, down: false };
    },
  };
  return script;
}
