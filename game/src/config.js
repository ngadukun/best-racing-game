// Neon Drift Loop — tuning and track layout. One closed circuit, drawn from these
// control points; every other module reads the numbers from here.

export const CONFIG = {
  title: 'Neon Drift Loop',
  laps: 3,
  canvasWidth: 1280,
  canvasHeight: 720,
  // World the track lives in; the renderer fits it to the canvas.
  worldWidth: 1600,
  worldHeight: 1000,
  trackWidth: 120,
  trackSamples: 720,
  // Control points of the closed loop, clockwise from the start straight.
  // Shape: a fast bottom straight, a sweeping right side, a tight hairpin
  // top-left, and a chicane kink on the way home — corners that reward
  // braking early, straights that reward holding the throttle down.
  trackPoints: [
    [300, 740], [700, 820], [1100, 800], [1380, 600], [1420, 380],
    [1250, 210], [900, 170], [640, 240], [500, 380], [580, 520],
    [430, 610],
  ],
  // Checkpoint gates as fractions around the loop; a lap only counts after
  // the car has passed every gate in order, so cutting the infield is useless.
  gateFractions: [0.2, 0.4, 0.6, 0.8],
  gateRadius: 115,
  player: {
    color: '#22d3ee',
    dark: '#0e7490',
    name: 'YOU',
    topSpeed: 540,
    accel: 400,
    brake: 640,
    reverseTop: 160,
  },
  rival: {
    color: '#f472b6',
    dark: '#9d174d',
    name: 'VEX',
    topSpeed: 490,
    accel: 380,
    brake: 600,
    reverseTop: 140,
  },
  // Pixels per second shown as km/h: 1 px/s reads as 0.42 km/h, so flat out
  // on the straight shows a little over 220 km/h on the speedo.
  kmhPerPx: 0.42,
  countdownSeconds: 3,
};
