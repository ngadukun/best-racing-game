// Neon Drift Loop — the game loop. Owns the race state (title, countdown,
// race, paused, finished), lap + checkpoint logic, the AI rival VEX, and
// the particles. Rendering lives in render.js, physics in car.js.

import { CONFIG } from './config.js';
import { Track } from './track.js';
import { makeCar, resetCar, stepCar } from './car.js';
import { makeInput, driveControls } from './input.js';
import { makeSound } from './audio.js';
import { makeView, render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const track = new Track();
const view = makeView(track);
const input = makeInput(canvas);
const sound = makeSound();

const player = makeCar(CONFIG.player, track.start.x, track.start.y, track.start.angle);
const rival = makeCar(CONFIG.rival, track.start.x, track.start.y, track.start.angle);

const state = {
  phase: 'title', // title | countdown | race | paused | finished
  lap: 1,
  raceTime: 0,
  lapStart: 0,
  bestLap: null,
  totalTime: null,
  position: 1,
  countdown: CONFIG.countdownSeconds,
  flash: '',
  flashUntil: 0,
  blink: true,
  player,
  rival,
};

let particles = [];
let skids = [];
let gatesHit = 0;
let lastWholeSecond = -1;
let pausedFrom = 'race';
let lastNow = performance.now();

function resetRace() {
  resetCar(player, track, 14);
  resetCar(rival, track, 34);
  // The rival starts a car-length behind so the player sees it in the mirror.
  state.lap = 1;
  state.raceTime = 0;
  state.lapStart = 0;
  state.bestLap = null;
  state.totalTime = null;
  state.position = 1;
  state.countdown = CONFIG.countdownSeconds;
  gatesHit = 0;
  particles = [];
  skids = [];
  lastWholeSecond = -1;
  state.flash = '';
}

function startCountdown() {
  sound.ensure();
  resetRace();
  state.phase = 'countdown';
  sound.countdownBeep(false);
}

function finishRace() {
  state.phase = 'finished';
  state.totalTime = state.raceTime;
  sound.fanfare();
  sound.engineLevel(0, false);
}

function crossStartLine() {
  // A lap only counts when every gate was passed in order since the last
  // crossing — cutting the infield can never steal a lap.
  if (gatesHit < track.gates.length) {
    gatesHit = 0;
    return;
  }
  gatesHit = 0;
  const lapTime = state.raceTime - state.lapStart;
  if (state.bestLap === null || lapTime < state.bestLap) state.bestLap = lapTime;
  state.lapStart = state.raceTime;
  if (state.lap >= CONFIG.laps) {
    finishRace();
    return;
  }
  state.lap += 1;
  state.flash = `LAP ${state.lap} — ${lapTime.toFixed(2)}s`;
  state.flashUntil = performance.now() + 1800;
  sound.checkpoint();
}

function checkGates(car, isPlayer) {
  if (gatesHit >= track.gates.length) return;
  const gate = track.gates[gatesHit];
  const dx = car.x - gate.x;
  const dy = car.y - gate.y;
  if (dx * dx + dy * dy < CONFIG.gateRadius * CONFIG.gateRadius) {
    gatesHit += 1;
    if (isPlayer) {
      state.flash = `CHECKPOINT ${gatesHit}/${track.gates.length}`;
      state.flashUntil = performance.now() + 1200;
      sound.checkpoint();
    }
  }
}

// The rival drives the racing line: it steers at a point ahead on the
// centreline and lifts for tight corners, with a little rubber-banding so
// the field stays close for the whole race.
function rivalControls(dt) {
  const lookAhead = 46 + rival.speed * 0.14;
  const targetIndex = Math.floor(rival.sampleHint + lookAhead) % track.count;
  const target = track.pointAt(targetIndex);
  const desired = Math.atan2(target.y - rival.y, target.x - rival.x);
  let diff = desired - rival.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  // Corner ahead? Measure how much the line turns in the next stretch.
  const ahead = track.pointAt(Math.floor(rival.sampleHint + 150) % track.count);
  const near = track.pointAt(Math.floor(rival.sampleHint + 40) % track.count);
  const turn = Math.abs(
    Math.atan2(ahead.y - near.y, ahead.x - near.x) - Math.atan2(near.y - rival.y, near.x - rival.x),
  );
  let targetSpeed = rival.spec.topSpeed - Math.min(turn, 1.2) * 260;
  const progressGap = player.progress - rival.progress;
  if (progressGap > 130) targetSpeed *= 1.1; // behind: push a little harder
  if (progressGap < -130) targetSpeed *= 0.9; // ahead: ease off, keep it close
  const speed = Math.hypot(rival.vx, rival.vy);
  return {
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    throttle: speed < targetSpeed ? 1 : 0,
    brake: speed > targetSpeed + 25 ? 1 : 0,
    drift: false,
  };
}

function spawnDriftSmoke(car) {
  const bx = car.x - Math.cos(car.angle) * 14;
  const by = car.y - Math.sin(car.angle) * 14;
  for (let i = 0; i < 2; i++) {
    particles.push({
      kind: 'smoke',
      x: bx + (Math.random() - 0.5) * 10,
      y: by + (Math.random() - 0.5) * 10,
      size: 7 + Math.random() * 5,
      life: 0.7,
      maxLife: 0.7,
      color: '#cbd5e1',
    });
  }
}

function spawnSparks(car) {
  for (let i = 0; i < 3; i++) {
    particles.push({
      kind: 'spark',
      x: car.x + (Math.random() - 0.5) * 20,
      y: car.y + (Math.random() - 0.5) * 20,
      size: 2.5 + Math.random() * 2,
      life: 0.3,
      maxLife: 0.3,
      color: '#fde047',
    });
  }
}

function update(dt) {
  const now = performance.now();
  state.blink = Math.floor(now / 500) % 2 === 0;
  if (state.flash && now > state.flashUntil) state.flash = '';

  if (state.phase === 'title') {
    if (input.pressed.has('confirm') || input.click) {
      input.pressed.clear();
      input.click = null;
      startCountdown();
    }
    return;
  }

  if (state.phase === 'countdown') {
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    const after = Math.ceil(state.countdown);
    if (after < before && after > 0) sound.countdownBeep(false);
    if (state.countdown <= 0) {
      state.phase = 'race';
      state.raceTime = 0;
      state.lapStart = 0;
      sound.countdownBeep(true);
    }
    return;
  }

  if (state.phase === 'paused') {
    if (input.pressed.has('pause') || input.pressed.has('confirm')) {
      input.pressed.clear();
      state.phase = pausedFrom;
    }
    if (input.pressed.has('restart')) {
      input.pressed.clear();
      startCountdown();
    }
    return;
  }

  if (state.phase === 'finished') {
    if (input.pressed.has('restart') || input.pressed.has('confirm') || input.click) {
      input.pressed.clear();
      input.click = null;
      startCountdown();
    }
    return;
  }

  // Racing.
  if (input.pressed.has('pause')) {
    input.pressed.clear();
    pausedFrom = 'race';
    state.phase = 'paused';
    sound.engineLevel(0, false);
    return;
  }
  if (input.pressed.has('restart')) {
    input.pressed.clear();
    startCountdown();
    return;
  }

  state.raceTime += dt;
  const whole = Math.floor(state.raceTime);
  if (whole !== lastWholeSecond) lastWholeSecond = whole;

  const playerPrevProgress = player.progress;
  const ctl = driveControls(input);
  const events = stepCar(player, ctl, dt, track);
  if (events.drift) {
    spawnDriftSmoke(player);
    const px = player.x - Math.cos(player.angle) * 12;
    const py = player.y - Math.sin(player.angle) * 12;
    skids.push({ x1: px, y1: py, x2: px + player.vx * dt, y2: py + player.vy * dt, life: 4 });
  }
  if (events.scrape) {
    spawnSparks(player);
    sound.scrape();
  }
  checkGates(player, true);

  // Lap crossing: progress wrapped past a whole loop while racing.
  const lapCrossings = Math.floor(player.progress / track.count);
  const prevCrossings = Math.floor(playerPrevProgress / track.count);
  if (lapCrossings > prevCrossings && state.phase === 'race') crossStartLine();

  // The rival races too, on the same rules (its gates do not count laps —
  // its progress alone decides the position shown).
  stepCar(rival, rivalControls(dt), dt, track);

  state.position = player.progress >= rival.progress ? 1 : 2;

  // Particles age.
  for (const p of particles) p.life -= dt;
  particles = particles.filter((p) => p.life > 0);
  for (const s of skids) s.life -= dt;
  skids = skids.filter((s) => s.life > 0);

  sound.engineLevel(Math.min(1, player.speed / CONFIG.player.topSpeed), true);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  update(dt);
  input.pressed.clear();
  input.click = null;
  render(ctx, state, track, view, particles, skids, now);
  requestAnimationFrame(frame);
}

// A read-only window into the race for play-testing and debugging.
window.NEON_DRIFT = {
  state,
  track,
  get snapshot() {
    return {
      phase: state.phase,
      lap: state.lap,
      raceTime: state.raceTime,
      bestLap: state.bestLap,
      totalTime: state.totalTime,
      position: state.position,
      speedKmh: Math.round(player.speed * CONFIG.kmhPerPx),
      playerX: player.x,
      playerY: player.y,
      playerAngle: player.angle,
      playerProgress: player.progress,
      rivalProgress: rival.progress,
      gatesHit,
      countdown: state.countdown,
    };
  },
};

resetCar(player, track, 14);
resetCar(rival, track, 34);
requestAnimationFrame(frame);
