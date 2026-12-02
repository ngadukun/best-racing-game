// Neon Drift Loop — car physics. One model drives the player and the AI
// rival: a velocity vector split into forward and lateral parts, so a car
// grips the road when it steers gently and slides when it drifts.

export function makeCar(spec, x, y, angle) {
  return {
    spec,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    // Progress along the track, in samples, unwrapped across laps.
    progress: 0,
    sampleHint: 0,
    drifting: false,
    offTrack: false,
    scraping: false,
    speed: 0,
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Drive one physics step. `ctl` is {steer:-1..1, throttle:0..1, brake:0..1,
// drift:boolean}. `track` answers where the road is. Returns events the
// game loop turns into particles and sound: {drift, scrape, offTrack}.
export function stepCar(car, ctl, dt, track) {
  const events = { drift: false, scrape: false, offTrack: false };
  const dirX = Math.cos(car.angle);
  const dirY = Math.sin(car.angle);
  const perX = -dirY;
  const perY = dirX;

  // Split velocity into forward and sideways parts.
  let vf = car.vx * dirX + car.vy * dirY;
  let vl = car.vx * perX + car.vy * perY;

  const onRoad = track.nearest(car.x, car.y, car.sampleHint);
  const offRoad = onRoad.distance > track.halfWidth;
  car.offTrack = offRoad;

  // Steering: strong at low speed so a car pinned on a wall can still turn
  // its wheels and escape, calmer flat out, dead when reversing fast.
  const speedAbs = Math.abs(vf);
  const steerAuthority = clamp(0.38 + speedAbs / 170, 0, 1) * (1 - 0.32 * clamp(speedAbs / car.spec.topSpeed, 0, 1));
  const steerRate = 2.7 * steerAuthority * (vf < -5 ? -1 : 1);
  car.angle += ctl.steer * steerRate * dt;

  // Recompute the forward axis after steering.
  const ndx = Math.cos(car.angle);
  const ndy = Math.sin(car.angle);
  const npx = -ndy;
  const npy = ndx;
  vf = car.vx * ndx + car.vy * ndy;
  vl = car.vx * npx + car.vy * npy;

  // Throttle, brake, reverse.
  const grip = offRoad ? 0.45 : 1;
  if (ctl.throttle > 0) vf += car.spec.accel * grip * ctl.throttle * dt;
  if (ctl.brake > 0) {
    if (vf > 5) vf -= car.spec.brake * ctl.brake * dt;
    else vf -= car.spec.accel * 0.55 * ctl.brake * dt; // reverse
  }
  if (vf > car.spec.topSpeed) vf = car.spec.topSpeed;
  if (vf < -car.spec.reverseTop) vf = -car.spec.reverseTop;

  // Drag: gentle on the road, heavy on the grass.
  const drag = offRoad ? 1.5 : 0.28;
  vf *= Math.exp(-drag * dt);
  if (Math.abs(vf) < 2 && ctl.throttle === 0 && ctl.brake === 0) vf = 0;

  // Lateral grip: the drift switch (or a hard steer at speed) lets the
  // tail step out; otherwise the tyres kill sideways velocity fast.
  car.drifting = ctl.drift && speedAbs > 190;
  const hardSteer = Math.abs(ctl.steer) > 0.85 && speedAbs > 320;
  const lateralGrip = car.drifting || hardSteer ? 1.4 : 8.5;
  vl *= Math.exp(-lateralGrip * dt);
  if (car.drifting) events.drift = true;

  car.vx = ndx * vf + npx * vl;
  car.vy = ndy * vf + npy * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Track edges: a soft wall past the grass. Push the car back onto the
  // road, kill the outward speed, and flag a scrape for sparks + sound.
  const after = track.nearest(car.x, car.y, onRoad.index);
  const wall = track.halfWidth + 42;
  if (after.distance > wall) {
    const p = track.samples[after.index];
    const nx = (car.x - p.x) / after.distance;
    const ny = (car.y - p.y) / after.distance;
    car.x = p.x + nx * wall;
    car.y = p.y + ny * wall;
    const outward = car.vx * nx + car.vy * ny;
    if (outward > 0) {
      car.vx -= nx * outward * 1.4;
      car.vy -= ny * outward * 1.4;
    }
    car.vx *= 0.82;
    car.vy *= 0.82;
    car.scraping = true;
    events.scrape = true;
  } else {
    car.scraping = false;
  }

  // Unwrapped progress: the nearest sample, stepped so a single frame can
  // never jump the car more than half a lap along the track.
  const now = track.nearest(car.x, car.y, car.sampleHint);
  let delta = now.index - car.sampleHint;
  const n = track.count;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  delta = clamp(delta, -60, 60);
  car.progress += delta;
  car.sampleHint = now.index;
  car.speed = Math.hypot(car.vx, car.vy);
  if (offRoad) events.offTrack = true;
  return events;
}

// Reset a car to the start line, facing along the track.
export function resetCar(car, track, backOffset) {
  const s = track.start;
  const i = backOffset || 0;
  const idx = ((0 - i) % track.count + track.count) % track.count;
  const p = track.pointAt(idx);
  const t = track.samples[(idx + 1) % track.count];
  car.x = p.x;
  car.y = p.y;
  car.angle = Math.atan2(t.y - p.y, t.x - p.x);
  car.vx = 0;
  car.vy = 0;
  car.progress = -i;
  car.sampleHint = idx;
  car.speed = 0;
  car.drifting = false;
  car.offTrack = false;
  car.scraping = false;
}
