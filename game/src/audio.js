// Procedural WebAudio: engine hum that follows your speed, pickup chimes,
// boost whoosh, spin thud, countdown beeps and a festival pluck loop.
// No audio files, nothing loaded; starts on the first user gesture.

export function createFestivalAudio() {
  return { ctx: null, master: null, engine: null, engineGain: null, muted: false, nextPluck: 0, pluckStep: 0 };
}

export function startAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio.ctx = new Ctx();
  audio.master = audio.ctx.createGain();
  audio.master.gain.value = audio.muted ? 0 : 0.5;
  audio.master.connect(audio.ctx.destination);
  audio.engine = audio.ctx.createOscillator();
  audio.engine.type = 'sawtooth';
  audio.engine.frequency.value = 70;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 520;
  audio.engineGain = audio.ctx.createGain();
  audio.engineGain.gain.value = 0.0;
  audio.engine.connect(filter).connect(audio.engineGain).connect(audio.master);
  audio.engine.start();
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

function tone(audio, frequency, seconds, type = 'sine', volume = 0.22, slideTo = 0, delay = 0) {
  if (!audio.ctx) return;
  const start = audio.ctx.currentTime + delay;
  const osc = audio.ctx.createOscillator();
  const gain = audio.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(audio.master);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function playPickupChime(audio) {
  tone(audio, 880, 0.12, 'triangle', 0.25);
  tone(audio, 1318, 0.18, 'triangle', 0.25, 0, 0.08);
}

export function playBoostWhoosh(audio, tier = 1) {
  tone(audio, 320, 0.45, 'sawtooth', 0.16, 900 + tier * 260);
}

export function playSpinThud(audio) {
  tone(audio, 180, 0.35, 'square', 0.2, 60);
  tone(audio, 1200, 0.5, 'sine', 0.12, 300, 0.05);
}

export function playCountdownBeep(audio, go) {
  tone(audio, go ? 1046 : 523, go ? 0.55 : 0.22, 'triangle', 0.3);
}

export function playFinishFanfare(audio) {
  [523, 659, 784, 1046, 784, 1046].forEach((note, i) => tone(audio, note, 0.34, 'triangle', 0.28, 0, i * 0.16));
}

const PLUCK_SCALE = [523, 587, 659, 784, 880, 784, 659, 587];

export function updateAudio(audio, race, playerSpeed) {
  if (!audio.ctx) return;
  const racing = race.phase === 'racing';
  audio.engine.frequency.value = 65 + Math.abs(playerSpeed) * 0.42;
  audio.engineGain.gain.value = racing && !race.paused ? 0.045 : 0.012;
  if (racing && audio.ctx.currentTime >= audio.nextPluck) {
    audio.nextPluck = audio.ctx.currentTime + 0.42;
    const note = PLUCK_SCALE[audio.pluckStep % PLUCK_SCALE.length];
    audio.pluckStep++;
    tone(audio, note, 0.3, 'triangle', 0.07);
    if (audio.pluckStep % 4 === 0) tone(audio, note / 2, 0.5, 'sine', 0.09);
  }
}
