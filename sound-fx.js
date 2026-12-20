const SoundFX = (() => {
  let ctx = null;
  let enabled = true;

  function getCtx() {
    if (!enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = 'sine', delay = 0, gainPeak = 0.12) {
    const audioCtx = getCtx();
    if (!audioCtx) return;

    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  return {
    click() {
      tone(620, 0.06, 'triangle', 0, 0.08);
    },
    correct() {
      tone(523.25, 0.12, 'sine', 0, 0.12);     // C5
      tone(659.25, 0.12, 'sine', 0.09, 0.12);  // E5
      tone(783.99, 0.22, 'sine', 0.18, 0.14);  // G5
    },
    wrong() {
      tone(260, 0.16, 'sawtooth', 0, 0.09);
      tone(195, 0.24, 'sawtooth', 0.12, 0.08);
    },
    complete() {
      tone(523.25, 0.12, 'triangle', 0, 0.12);
      tone(659.25, 0.12, 'triangle', 0.11, 0.12);
      tone(783.99, 0.12, 'triangle', 0.22, 0.12);
      tone(1046.5, 0.35, 'triangle', 0.33, 0.14);
    },
    setEnabled(v) {
      enabled = Boolean(v);
    },
    isEnabled() {
      return enabled;
    }
  };
})();
