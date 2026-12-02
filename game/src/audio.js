// Neon Drift Loop — sounds, synthesized live with WebAudio. No audio
// files, no network: every beep is an oscillator built in code.

export function makeSound() {
  const sound = {
    ctx: null,
    engine: null,
    engineGain: null,
    enabled: true,
  };

  // Browsers only let audio start after a user gesture; call from any
  // keydown / pointerdown handler before playing anything.
  sound.ensure = function () {
    if (sound.ctx) {
      if (sound.ctx.state === 'suspended') sound.ctx.resume();
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      sound.ctx = new Ctx();
      const osc = sound.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      const filter = sound.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      const gain = sound.ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(sound.ctx.destination);
      osc.start();
      sound.engine = osc;
      sound.engineGain = gain;
    } catch (err) {
      sound.enabled = false;
    }
  };

  sound.engineLevel = function (level, racing) {
    if (!sound.ctx || !sound.engine) return;
    const t = sound.ctx.currentTime;
    sound.engineGain.gain.setTargetAtTime(racing ? 0.045 + level * 0.05 : 0, t, 0.08);
    sound.engine.frequency.setTargetAtTime(55 + level * 165, t, 0.08);
  };

  sound.beep = function (freq, seconds, when) {
    if (!sound.ctx || !sound.enabled) return;
    try {
      const t = sound.ctx.currentTime + (when || 0);
      const osc = sound.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const gain = sound.ctx.createGain();
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
      osc.connect(gain);
      gain.connect(sound.ctx.destination);
      osc.start(t);
      osc.stop(t + seconds + 0.02);
    } catch (err) {
      /* sound is decoration; a failure never stops the game */
    }
  };

  sound.countdownBeep = function (go) {
    sound.beep(go ? 880 : 440, go ? 0.45 : 0.16);
  };

  sound.checkpoint = function () {
    sound.beep(660, 0.1);
    sound.beep(990, 0.14, 0.09);
  };

  sound.scrape = function () {
    sound.beep(180, 0.07);
  };

  sound.fanfare = function () {
    [523, 659, 784, 1047].forEach((f, i) => sound.beep(f, 0.22, i * 0.13));
  };

  return sound;
}
