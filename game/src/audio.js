// Tiny synthesised sound effects: short oscillator blips shaped by an envelope, so the game
// needs no audio files. The context wakes on the first user gesture; the screenshot scenes
// never create one, and every call is safe before that (it simply stays silent).

export function createAudio() {
  let context = null;
  let master = null;

  function wake() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  }

  /** One tone: frequency glides from `from` to `to` over `seconds`, then fades out. */
  function tone(from, to, seconds, type = 'square', volume = 1) {
    if (!context || !master) return;
    const now = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }

  return {
    wake,
    chop() {
      tone(180, 70, 0.08, 'square', 0.7);
    },
    pickup() {
      tone(520, 880, 0.09, 'sine', 0.8);
    },
    eat() {
      tone(300, 190, 0.12, 'triangle', 0.9);
      setTimeout(() => tone(340, 220, 0.1, 'triangle', 0.7), 70);
    },
    swing() {
      tone(700, 180, 0.11, 'sawtooth', 0.35);
    },
    hit() {
      tone(140, 60, 0.16, 'sawtooth', 0.9);
    },
    shadeHit() {
      tone(420, 90, 0.14, 'square', 0.6);
    },
    shadeDie() {
      tone(300, 40, 0.4, 'sawtooth', 0.7);
    },
    build() {
      tone(220, 330, 0.1, 'square', 0.7);
      setTimeout(() => tone(260, 390, 0.12, 'square', 0.7), 80);
    },
    denied() {
      tone(160, 120, 0.12, 'square', 0.5);
    },
    dawn() {
      tone(523, 523, 0.16, 'sine', 0.8);
      setTimeout(() => tone(659, 659, 0.16, 'sine', 0.8), 130);
      setTimeout(() => tone(784, 784, 0.3, 'sine', 0.9), 260);
    },
    nightfall() {
      tone(392, 196, 0.5, 'sine', 0.7);
    },
    over() {
      tone(330, 82, 0.9, 'triangle', 0.9);
    },
    win() {
      tone(523, 523, 0.14, 'sine', 0.8);
      setTimeout(() => tone(659, 659, 0.14, 'sine', 0.8), 120);
      setTimeout(() => tone(784, 784, 0.14, 'sine', 0.8), 240);
      setTimeout(() => tone(1047, 1047, 0.4, 'sine', 0.9), 360);
    },
  };
}
