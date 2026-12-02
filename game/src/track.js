// Neon Drift Loop — the circuit. A closed Catmull-Rom spline through the
// control points, sampled into a polyline; everything about "where is the
// track" (nearest point, distance from the centreline, gates, start line)
// is answered from those samples.

import { CONFIG } from './config.js';

// Sample a closed Catmull-Rom spline. Returns an array of {x, y} points,
// evenly indexed around the loop, sample 0 sitting on the start line.
export function buildTrackSamples(points, count) {
  const n = points.length;
  const raw = [];
  const per = Math.max(2, Math.floor(count / n));
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n];
    const p1 = points[i];
    const p2 = points[(i + 1) % n];
    const p3 = points[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per;
      const t2 = t * t;
      const t3 = t2 * t;
      raw.push({
        x: 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  // Resample to exactly `count` evenly spaced points so progress is uniform.
  const total = polylineLength(raw);
  const step = total / count;
  const out = [];
  let acc = 0;
  let seg = 0;
  let segLen = dist(raw[0], raw[1]);
  for (let k = 0; k < count; k++) {
    const target = k * step;
    while (acc + segLen < target) {
      acc += segLen;
      seg = (seg + 1) % raw.length;
      segLen = dist(raw[seg], raw[(seg + 1) % raw.length]);
    }
    const f = segLen === 0 ? 0 : (target - acc) / segLen;
    const a = raw[seg];
    const b = raw[(seg + 1) % raw.length];
    out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f });
  }
  return out;
}

function dist(a, b) {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function polylineLength(pts) {
  let total = 0;
  for (let i = 0; i < pts.length; i++) total += dist(pts[i], pts[(i + 1) % pts.length]);
  return total;
}

// Direction of travel at a sample (unit vector), from its neighbours.
export function sampleTangent(samples, i) {
  const n = samples.length;
  const a = samples[(i - 1 + n) % n];
  const b = samples[(i + 1) % n];
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / len, y: (b.y - a.y) / len };
}

// Unit normal pointing to the left of travel at a sample.
export function sampleNormal(samples, i) {
  const t = sampleTangent(samples, i);
  return { x: -t.y, y: t.x };
}

// Nearest sample index to (x, y), searching outward from a hint index so a
// car that cuts across the infield cannot teleport its progress forward.
export function nearestSample(samples, x, y, hint, window = 90) {
  const n = samples.length;
  let best = hint;
  let bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = (((hint + k) % n) + n) % n;
    const dx = samples[i].x - x;
    const dy = samples[i].y - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  // If the hint has gone stale (car respawned, or a big jump), fall back to
  // a full scan so the answer is still the true nearest point.
  if (bestD > 220 * 220) {
    for (let i = 0; i < n; i++) {
      const dx = samples[i].x - x;
      const dy = samples[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
  }
  return { index: best, distance: Math.sqrt(bestD) };
}

export class Track {
  constructor() {
    this.samples = buildTrackSamples(CONFIG.trackPoints, CONFIG.trackSamples);
    this.count = this.samples.length;
    this.halfWidth = CONFIG.trackWidth / 2;
    this.gates = CONFIG.gateFractions.map((f) => {
      const i = Math.floor(f * this.count) % this.count;
      return { index: i, x: this.samples[i].x, y: this.samples[i].y };
    });
    const s0 = this.samples[0];
    const t0 = sampleTangent(this.samples, 0);
    this.start = { x: s0.x, y: s0.y, angle: Math.atan2(t0.y, t0.x) };
  }

  nearest(x, y, hint) {
    return nearestSample(this.samples, x, y, hint);
  }

  pointAt(i) {
    return this.samples[((i % this.count) + this.count) % this.count];
  }

  // Signed distance from the centreline: positive outside the loop's left.
  lateralOffset(x, y, hint) {
    const near = this.nearest(x, y, hint);
    const p = this.samples[near.index];
    const n = sampleNormal(this.samples, near.index);
    return { index: near.index, distance: near.distance, offset: (x - p.x) * n.x + (y - p.y) * n.y };
  }
}
