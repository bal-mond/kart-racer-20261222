// audio.js — every sound is synthesized with WebAudio: engine hum pitched
// by speed, a harbor music loop, and item / bump / countdown effects.

export function makeAudio() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let muted = false, musicTimer = 0, noteStep = 0;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    engineOsc.connect(filter).connect(engineGain).connect(master);
    engineOsc.start();
    return true;
  }

  function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
    if (!ensure()) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Cheerful harbor loop: pentatonic plucks over a soft bass pulse.
  const MELODY = [523, 587, 659, 784, 659, 587, 523, 440, 523, 659, 784, 880, 784, 659, 587, 523];
  const BASS = [131, 196, 165, 196];
  function updateMusic(dt, playing) {
    if (!ctx || muted || !playing) return;
    musicTimer -= dt;
    if (musicTimer <= 0) {
      musicTimer = 0.21;
      tone(MELODY[noteStep % MELODY.length], 0.19, 'triangle', 0.1);
      if (noteStep % 4 === 0) tone(BASS[(noteStep / 4) % BASS.length | 0], 0.5, 'sine', 0.14);
      noteStep++;
    }
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    engine(speedPercent, racing) {
      if (!ctx || !engineOsc) return;
      const target = racing && !muted ? 0.035 + speedPercent * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speedPercent * 165, ctx.currentTime, 0.05);
    },
    updateMusic,
    countBeep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.16); },
    pickup() { tone(784, 0.12, 'triangle', 0.2); tone(1175, 0.18, 'triangle', 0.2, null, 0.09); },
    boost() { tone(300, 0.45, 'sawtooth', 0.16, 980); },
    shield() { tone(520, 0.3, 'sine', 0.2, 780); },
    oil() { tone(220, 0.3, 'sine', 0.18, 110); },
    spark() { tone(1400, 0.35, 'square', 0.1, 500); },
    bump() { tone(120, 0.16, 'square', 0.22, 60); },
    spin() { tone(700, 0.6, 'triangle', 0.2, 180); },
    lap(final) { tone(659, 0.16, 'triangle', 0.2); tone(final ? 1047 : 880, 0.3, 'triangle', 0.2, null, 0.14); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.42, 'triangle', 0.22, null, i * 0.16)); },
  };
}
