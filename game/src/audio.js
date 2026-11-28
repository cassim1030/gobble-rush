// All sound is synthesised with WebAudio: no audio files, no network, nothing to
// load. A gobble, a jump, a pickup, a hit and a fanfare, each a few oscillators.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      return null;
    }
    return context;
  }

  /** A short tone that slides from `from` Hz to `to` Hz. */
  function tone({ from, to = from, at = 0, dur = 0.12, type = 'sine', gain = 0.16 }) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx || ctx.state === 'suspended') return;
    const t0 = ctx.currentTime + at;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    jump() {
      tone({ from: 280, to: 620, dur: 0.14, type: 'triangle', gain: 0.14 });
    },
    land() {
      tone({ from: 160, to: 90, dur: 0.07, type: 'sine', gain: 0.08 });
    },
    pickup(kind) {
      if (kind === 'feather') {
        tone({ from: 880, to: 880, dur: 0.09, gain: 0.14 });
        tone({ from: 1318, to: 1318, at: 0.08, dur: 0.12, gain: 0.14 });
      } else if (kind === 'pie') {
        tone({ from: 660, to: 990, dur: 0.12, type: 'triangle', gain: 0.14 });
      } else {
        tone({ from: 740, to: 1108, dur: 0.09, type: 'triangle', gain: 0.12 });
      }
    },
    hide() {
      tone({ from: 520, to: 340, dur: 0.18, type: 'sine', gain: 0.1 });
    },
    hit() {
      tone({ from: 220, to: 55, dur: 0.28, type: 'sawtooth', gain: 0.2 });
      tone({ from: 110, to: 40, dur: 0.3, type: 'square', gain: 0.1 });
    },
    gobble() {
      // Two low clucks, the turkey's own voice.
      tone({ from: 300, to: 180, dur: 0.07, type: 'square', gain: 0.09 });
      tone({ from: 320, to: 170, at: 0.09, dur: 0.07, type: 'square', gain: 0.09 });
    },
    stage() {
      tone({ from: 523, to: 523, dur: 0.1, gain: 0.12 });
      tone({ from: 659, to: 659, at: 0.1, dur: 0.1, gain: 0.12 });
      tone({ from: 784, to: 784, at: 0.2, dur: 0.16, gain: 0.12 });
    },
    win() {
      [523, 659, 784, 1046].forEach((f, i) =>
        tone({ from: f, to: f, at: i * 0.12, dur: 0.18, type: 'triangle', gain: 0.14 }),
      );
    },
    caught() {
      [392, 330, 262, 196].forEach((f, i) =>
        tone({ from: f, to: f * 0.94, at: i * 0.16, dur: 0.2, type: 'sawtooth', gain: 0.1 }),
      );
    },
  };
}
