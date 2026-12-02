// Neon Drift Loop — everything drawn on the canvas: the neon circuit, the
// cars, particles, the HUD and the title / countdown / results screens.

import { CONFIG } from './config.js';
import { sampleNormal, sampleTangent } from './track.js';

function fmtTime(seconds) {
  if (seconds == null || !isFinite(seconds)) return '--:--.--';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// The world-to-screen transform: fit the whole circuit in the canvas with
// a margin, so one screenshot always shows the full track.
export function makeView(track) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of track.samples) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  const pad = 110;
  const scale = Math.min(
    (CONFIG.canvasWidth - pad * 2) / (maxX - minX),
    (CONFIG.canvasHeight - pad * 2 - 70) / (maxY - minY),
  );
  const ox = (CONFIG.canvasWidth - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = 62 + (CONFIG.canvasHeight - 70 - (maxY - minY) * scale) / 2 - minY * scale;
  return { scale, ox, oy };
}

function pathOf(ctx, view, samples) {
  ctx.beginPath();
  samples.forEach((p, i) => {
    const x = p.x * view.scale + view.ox;
    const y = p.y * view.scale + view.oy;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
}

function drawTrack(ctx, view, track, now) {
  // Outer neon glow, then asphalt.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  pathOf(ctx, view, track.samples);
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
  ctx.lineWidth = (CONFIG.trackWidth + 26) * view.scale;
  ctx.stroke();
  ctx.strokeStyle = '#1a2236';
  ctx.lineWidth = CONFIG.trackWidth * view.scale;
  ctx.stroke();
  ctx.strokeStyle = '#232d47';
  ctx.lineWidth = (CONFIG.trackWidth - 14) * view.scale;
  ctx.stroke();

  // Centre dashes.
  ctx.setLineDash([26 * view.scale, 30 * view.scale]);
  pathOf(ctx, view, track.samples);
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.setLineDash([]);

  // Neon edge lines: cyan on the left, magenta on the right.
  for (const [side, color] of [[1, '#22d3ee'], [-1, '#f472b6']]) {
    ctx.beginPath();
    track.samples.forEach((p, i) => {
      const n = sampleNormal(track.samples, i);
      const x = (p.x + n.x * side * (CONFIG.trackWidth / 2 - 4)) * view.scale + view.ox;
      const y = (p.y + n.y * side * (CONFIG.trackWidth / 2 - 4)) * view.scale + view.oy;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Checkpoint gates: translucent green bars across the road.
  for (const gate of track.gates) {
    const p = track.samples[gate.index];
    const n = sampleNormal(track.samples, gate.index);
    const hw = CONFIG.trackWidth / 2;
    const pulse = 0.5 + 0.2 * Math.sin(now / 280);
    ctx.strokeStyle = `rgba(74, 222, 128, ${pulse})`;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo((p.x - n.x * hw) * view.scale + view.ox, (p.y - n.y * hw) * view.scale + view.oy);
    ctx.lineTo((p.x + n.x * hw) * view.scale + view.ox, (p.y + n.y * hw) * view.scale + view.oy);
    ctx.stroke();
  }

  // Start / finish line: a checkered band across the road at sample 0.
  const s = track.start;
  const n = sampleNormal(track.samples, 0);
  const hw = CONFIG.trackWidth / 2;
  const cols = 8;
  const rows = 2;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const along = (r - 0.5) * 9;
      const across = -hw + (c + 0.5) * (CONFIG.trackWidth / cols);
      const t = sampleTangent(track.samples, 0);
      const cx = s.x + t.x * along + n.x * across;
      const cy = s.y + t.y * along + n.y * across;
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(
        cx * view.scale + view.ox - (CONFIG.trackWidth / cols / 2) * view.scale - 1,
        cy * view.scale + view.oy - 5 * view.scale,
        (CONFIG.trackWidth / cols) * view.scale + 2,
        10 * view.scale,
      );
    }
  }
}

function drawCar(ctx, view, car, isPlayer) {
  const x = car.x * view.scale + view.ox;
  const y = car.y * view.scale + view.oy;
  const s = view.scale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(2, 4, 15 * s, 8 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#0b0f19';
  const wheelW = 9 * s;
  const wheelH = 5 * s;
  for (const [wx, wy] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
    ctx.fillRect(wx * s - wheelW / 2, wy * s - wheelH / 2, wheelW, wheelH);
  }
  // Body: a long nose, a cabin, a neon stripe.
  ctx.fillStyle = car.spec.color;
  roundRect(ctx, -17 * s, -8.5 * s, 34 * s, 17 * s, 5 * s);
  ctx.fill();
  ctx.fillStyle = car.spec.dark;
  roundRect(ctx, -6 * s, -6.5 * s, 11 * s, 13 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fillRect(-2 * s, -2.2 * s, 16 * s, 4.4 * s);
  // Headlight glow.
  ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
  ctx.beginPath();
  ctx.arc(17 * s, -5 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.arc(17 * s, 5 * s, 2.2 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Name tag above the car.
  ctx.font = `bold ${Math.round(11 * s + 4)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = isPlayer ? '#a5f3fc' : '#fbcfe8';
  ctx.fillText(car.spec.name, x, y - 18 * s);
}

function drawParticles(ctx, view, particles) {
  for (const p of particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = a * (p.kind === 'smoke' ? 0.35 : 0.9);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x * view.scale + view.ox, p.y * view.scale + view.oy, p.size * view.scale * (p.kind === 'smoke' ? 1 + (1 - a) * 1.6 : 1), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawSkids(ctx, view, skids) {
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.lineWidth = 3 * view.scale;
  ctx.lineCap = 'round';
  for (const s of skids) {
    ctx.globalAlpha = Math.max(0, s.life / 4) * 0.8;
    ctx.beginPath();
    ctx.moveTo(s.x1 * view.scale + view.ox, s.y1 * view.scale + view.oy);
    ctx.lineTo(s.x2 * view.scale + view.ox, s.y2 * view.scale + view.oy);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawHud(ctx, state) {
  const W = CONFIG.canvasWidth;
  ctx.textBaseline = 'alphabetic';
  // Top bar: lap, race time, best lap, position.
  panel(ctx, 12, 10, 560, 44);
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`LAP ${Math.min(state.lap, CONFIG.laps)}/${CONFIG.laps}`, 28, 39);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`TIME ${fmtTime(state.raceTime)}`, 150, 38);
  ctx.fillText(`BEST ${fmtTime(state.bestLap)}`, 320, 38);
  panel(ctx, W - 232, 10, 220, 44);
  ctx.textAlign = 'right';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = state.position === 1 ? '#4ade80' : '#fbbf24';
  ctx.fillText(state.position === 1 ? 'P1  LEADING' : 'P2  CHASING', W - 28, 39);

  // Speedo, bottom right: big number, small unit, drift flag.
  const kmh = Math.round(state.player.speed * CONFIG.kmhPerPx);
  panel(ctx, W - 208, CONFIG.canvasHeight - 78, 196, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(String(kmh), W - 76, CONFIG.canvasHeight - 26);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('km/h', W - 28, CONFIG.canvasHeight - 26);
  if (state.player.drifting) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f472b6';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('DRIFT!', W - 196, CONFIG.canvasHeight - 26);
  }

  // Off-track warning.
  if (state.player.offTrack && state.phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('OFF TRACK — GRASS SLOWS YOU DOWN', W / 2, 84);
  }
  // Checkpoint flash.
  if (state.flash && state.phase === 'race') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(state.flash, W / 2, 112);
  }
}

function drawTitle(ctx, state) {
  dim(ctx, 0.55);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#22d3ee';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('NEON DRIFT LOOP', CONFIG.canvasWidth / 2, 250);
  ctx.fillStyle = '#f472b6';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('3 LAPS · 4 CHECKPOINT GATES · ONE RIVAL · NO BRAKES ON THE HAIRPIN', CONFIG.canvasWidth / 2, 292);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Arrows / WASD — drive      SPACE — drift      P — pause      R — restart', CONFIG.canvasWidth / 2, 340);
  ctx.fillText('Pass every green gate in order. Cross the checkered line 3 times to finish.', CONFIG.canvasWidth / 2, 368);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(state.blink ? 'PRESS ENTER OR CLICK TO RACE' : '', CONFIG.canvasWidth / 2, 430);
}

function drawCountdown(ctx, state) {
  ctx.textAlign = 'center';
  const label = state.countdown > 0.5 ? String(Math.ceil(state.countdown)) : 'GO!';
  ctx.fillStyle = state.countdown > 0.5 ? '#fbbf24' : '#4ade80';
  ctx.font = 'bold 110px system-ui, sans-serif';
  ctx.fillText(label, CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2 + 40);
}

function drawResults(ctx, state) {
  dim(ctx, 0.6);
  const cx = CONFIG.canvasWidth / 2;
  panel(ctx, cx - 300, 150, 600, 380);
  ctx.textAlign = 'center';
  ctx.fillStyle = state.position === 1 ? '#4ade80' : '#f8fafc';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(state.position === 1 ? 'YOU WIN!' : 'RACE OVER', cx, 225);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(state.position === 1 ? 'You beat VEX around Neon Drift Loop.' : 'VEX took this one — the hairpin is yours next time.', cx, 262);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`TOTAL TIME   ${fmtTime(state.totalTime)}`, cx, 322);
  ctx.fillText(`BEST LAP   ${fmtTime(state.bestLap)}`, cx, 360);
  ctx.fillText(`FINISH   P${state.position} OF 2`, cx, 398);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(state.blink ? 'PRESS R OR CLICK TO RACE AGAIN' : '', cx, 470);
}

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(2, 6, 23, ${alpha})`;
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
}

export function render(ctx, state, track, view, particles, skids, now) {
  ctx.clearRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  // Backdrop: deep navy with a faint dot grid, the "grass" around the road.
  ctx.fillStyle = '#070a14';
  ctx.fillRect(0, 0, CONFIG.canvasWidth, CONFIG.canvasHeight);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.07)';
  for (let x = 20; x < CONFIG.canvasWidth; x += 40) {
    for (let y = 80; y < CONFIG.canvasHeight; y += 40) {
      ctx.fillRect(x, y, 2, 2);
    }
  }
  drawTrack(ctx, view, track, now);
  drawSkids(ctx, view, skids);
  drawParticles(ctx, view, particles);
  drawCar(ctx, view, state.rival, false);
  drawCar(ctx, view, state.player, true);
  if (state.phase === 'race' || state.phase === 'countdown' || state.phase === 'finished' || state.phase === 'paused') {
    drawHud(ctx, state);
  }
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'countdown') drawCountdown(ctx, state);
  if (state.phase === 'paused') {
    dim(ctx, 0.5);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 48px system-ui, sans-serif';
    ctx.fillText('PAUSED', CONFIG.canvasWidth / 2, CONFIG.canvasHeight / 2);
  }
  if (state.phase === 'finished') drawResults(ctx, state);
}
