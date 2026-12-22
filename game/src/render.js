// All drawing: a pre-rendered festival circuit (grass, plaza, curbs, checker
// line, lantern stalls), then karts, items, particles and effects per frame.

import { TRACK_HALF_WIDTH, WORLD, seededRandom } from './track.js';
import { ITEMS } from './items.js';

export const VIEW = { width: 1152, height: 648 };

function ribbon(ctx, samples, halfWidth, fill) {
  ctx.beginPath();
  samples.forEach((s, i) => {
    const x = s.x - Math.sin(s.angle) * halfWidth;
    const y = s.y + Math.cos(s.angle) * halfWidth;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  for (let i = samples.length - 1; i >= 0; i--) {
    const s = samples[i];
    ctx.lineTo(s.x + Math.sin(s.angle) * halfWidth, s.y - Math.cos(s.angle) * halfWidth);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function strokeEdge(ctx, samples, lateral, width, style, dash = []) {
  ctx.beginPath();
  samples.forEach((s, i) => {
    const x = s.x - Math.sin(s.angle) * lateral;
    const y = s.y + Math.cos(s.angle) * lateral;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.setLineDash(dash);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawCurbs(ctx, samples) {
  for (const side of [-1, 1]) {
    for (let i = 0; i < samples.length; i += 8) {
      const s = samples[i];
      const t = samples[(i + 8) % samples.length];
      ctx.beginPath();
      ctx.moveTo(s.x - Math.sin(s.angle) * TRACK_HALF_WIDTH * side, s.y + Math.cos(s.angle) * TRACK_HALF_WIDTH * side);
      ctx.lineTo(t.x - Math.sin(t.angle) * TRACK_HALF_WIDTH * side, t.y + Math.cos(t.angle) * TRACK_HALF_WIDTH * side);
      ctx.lineWidth = 17;
      ctx.strokeStyle = Math.floor(i / 8) % 2 ? '#e53935' : '#fafafa';
      ctx.stroke();
    }
  }
}

function drawCheckerLine(ctx, track) {
  const s = track.samples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const rows = 3;
  const cols = 12;
  const cellW = 15;
  const cellH = (TRACK_HALF_WIDTH * 2) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#212121' : '#ffffff';
      ctx.fillRect(-cellW * rows / 2 + r * cellW, -TRACK_HALF_WIDTH + c * cellH, cellW, cellH);
    }
  }
  ctx.restore();
}

function drawStartGantry(ctx, track) {
  const s = track.samples[6];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#4e342e';
    ctx.fillRect(-9, side * (TRACK_HALF_WIDTH + 26) - 9, 18, 18);
    ctx.fillStyle = '#ffb300';
    ctx.beginPath();
    ctx.arc(0, side * (TRACK_HALF_WIDTH + 26), 13, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#6a1b9a';
  ctx.fillRect(-26, -TRACK_HALF_WIDTH - 34, 52, TRACK_HALF_WIDTH * 2 + 68);
  ctx.fillStyle = '#ffd54f';
  ctx.fillRect(-26, -TRACK_HALF_WIDTH - 34, 52, 7);
  ctx.fillRect(-26, TRACK_HALF_WIDTH + 27, 52, 7);
  ctx.save();
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★ LANTERN LOOP ★', 0, 1);
  ctx.restore();
  ctx.restore();
}

function drawShortcutDirt(ctx, track) {
  const sc = track.shortcut;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sc.ax, sc.ay);
  ctx.lineTo(sc.bx, sc.by);
  ctx.lineWidth = sc.halfWidth * 2 + 22;
  ctx.strokeStyle = '#a1887f';
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(sc.ax, sc.ay);
  ctx.lineTo(sc.bx, sc.by);
  ctx.lineWidth = sc.halfWidth * 2;
  ctx.strokeStyle = '#d7a86e';
  ctx.stroke();
  ctx.setLineDash([26, 30]);
  ctx.beginPath();
  ctx.moveTo(sc.ax, sc.ay);
  ctx.lineTo(sc.bx, sc.by);
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#8d6e63';
  ctx.stroke();
  ctx.setLineDash([]);
  // Wooden sign at the entrance so the shortcut is found by trying.
  ctx.save();
  ctx.translate(sc.signX, sc.signY);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(-5, 0, 10, 54);
  ctx.fillStyle = '#ffb300';
  ctx.strokeStyle = '#4e342e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(-86, -42, 172, 46, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3e2723';
  ctx.font = '900 25px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -18);
  ctx.restore();
}

function distanceToTrack(track, x, y) {
  let best = Infinity;
  for (let i = 0; i < track.count; i += 6) {
    const s = track.samples[i];
    best = Math.min(best, Math.hypot(s.x - x, s.y - y));
  }
  const sc = track.shortcut;
  const t = Math.max(0, Math.min(1, ((x - sc.ax) * (sc.bx - sc.ax) + (y - sc.ay) * (sc.by - sc.ay)) / ((sc.bx - sc.ax) ** 2 + (sc.by - sc.ay) ** 2)));
  best = Math.min(best, Math.hypot(x - (sc.ax + (sc.bx - sc.ax) * t), y - (sc.ay + (sc.by - sc.ay) * t)));
  return best;
}

function drawFestivalDecor(ctx, track) {
  const random = seededRandom(777);
  const stallColors = ['#ef5350', '#42a5f5', '#66bb6a', '#ffee58', '#ab47bc', '#ff9800', '#26a69a'];
  let placed = 0;
  for (let tries = 0; tries < 900 && placed < 46; tries++) {
    const x = 90 + random() * (WORLD.width - 180);
    const y = 90 + random() * (WORLD.height - 180);
    if (distanceToTrack(track, x, y) < TRACK_HALF_WIDTH + 105) continue;
    const kind = random();
    if (kind < 0.42) {
      // Market stall with a striped awning.
      const w = 92 + random() * 50;
      const h = 62 + random() * 30;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((random() - 0.5) * 0.7);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(-w / 2 + 8, -h / 2 + 10, w, h);
      ctx.fillStyle = '#fff3e0';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      const color = stallColors[Math.floor(random() * stallColors.length)];
      for (let stripe = 0; stripe < 6; stripe++) {
        ctx.fillStyle = stripe % 2 ? '#ffffff' : color;
        ctx.fillRect(-w / 2 + stripe * w / 6, -h / 2, w / 6, h * 0.52);
      }
      ctx.fillStyle = '#6d4c41';
      ctx.fillRect(-w / 2, h * 0.08, w, 7);
      ctx.restore();
    } else if (kind < 0.78) {
      // Round festival tree with lantern dots.
      const r = 42 + random() * 34;
      ctx.fillStyle = 'rgba(0,0,0,0.2)';
      ctx.beginPath(); ctx.arc(x + 9, y + 12, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = random() < 0.5 ? '#2e7d32' : '#388e3c';
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#43a047';
      ctx.beginPath(); ctx.arc(x - r * 0.25, y - r * 0.25, r * 0.62, 0, Math.PI * 2); ctx.fill();
      for (let dot = 0; dot < 7; dot++) {
        ctx.fillStyle = stallColors[Math.floor(random() * stallColors.length)];
        ctx.beginPath();
        ctx.arc(x + (random() - 0.5) * r * 1.5, y + (random() - 0.5) * r * 1.5, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Lantern pole.
      ctx.strokeStyle = '#4e342e';
      ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(x, y + 34); ctx.lineTo(x, y - 34); ctx.stroke();
      ctx.fillStyle = stallColors[Math.floor(random() * stallColors.length)];
      ctx.beginPath(); ctx.ellipse(x, y - 46, 17, 23, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,236,179,0.85)';
      ctx.beginPath(); ctx.ellipse(x, y - 46, 8, 13, 0, 0, Math.PI * 2); ctx.fill();
    }
    placed++;
  }
  // String lights sagging across the infield plaza.
  const random2 = seededRandom(4242);
  for (let line = 0; line < 9; line++) {
    const x1 = 500 + random2() * 1600;
    const y1 = 450 + random2() * 900;
    if (distanceToTrack(track, x1, y1) < TRACK_HALF_WIDTH + 60) continue;
    const x2 = x1 + 260 + random2() * 320;
    const y2 = y1 + (random2() - 0.5) * 260;
    ctx.strokeStyle = 'rgba(62,39,35,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + 46, x2, y2);
    ctx.stroke();
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      const px = (1 - t) ** 2 * x1 + 2 * (1 - t) * t * (x1 + x2) / 2 + t * t * x2;
      const py = (1 - t) ** 2 * y1 + 2 * (1 - t) * t * ((y1 + y2) / 2 + 46) + t * t * y2;
      ctx.fillStyle = stallColors[i % stallColors.length];
      ctx.beginPath(); ctx.ellipse(px, py + 10, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}

export function prerenderTrackSurface(track) {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext('2d');
  const grass = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  grass.addColorStop(0, '#66bb6a');
  grass.addColorStop(0.55, '#43a047');
  grass.addColorStop(1, '#2e7d32');
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const random = seededRandom(1234);
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(27,94,32,0.16)';
    ctx.beginPath();
    ctx.ellipse(random() * WORLD.width, random() * WORLD.height, 60 + random() * 170, 34 + random() * 90, random() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sandy festival plaza in the infield.
  ctx.fillStyle = '#ffe0b2';
  ctx.beginPath(); ctx.ellipse(1300, 920, 520, 330, -0.12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffcc80';
  ctx.beginPath(); ctx.ellipse(1300, 920, 400, 240, -0.12, 0, Math.PI * 2); ctx.fill();

  drawShortcutDirt(ctx, track);
  ribbon(ctx, track.samples, TRACK_HALF_WIDTH + 20, '#78909c');
  ribbon(ctx, track.samples, TRACK_HALF_WIDTH, '#455a64');
  ribbon(ctx, track.samples, TRACK_HALF_WIDTH - 26, '#546e7a');
  drawCurbs(ctx, track.samples);
  strokeEdge(ctx, track.samples, TRACK_HALF_WIDTH - 4, 6, '#ffffff');
  strokeEdge(ctx, track.samples, -TRACK_HALF_WIDTH + 4, 6, '#ffffff');
  strokeEdge(ctx, track.samples, 0, 6, 'rgba(255,241,118,0.75)', [34, 42]);
  drawCheckerLine(ctx, track);
  drawFestivalDecor(ctx, track);
  drawStartGantry(ctx, track);
  return canvas;
}

function drawItemPads(ctx, race) {
  const pulse = 1 + Math.sin(race.time * 5) * 0.09;
  for (const pad of race.track.itemPads) {
    if (pad.cooldown > 0) continue;
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(race.time * 1.6);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = 'rgba(255,213,79,0.32)';
    ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7e57c2';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -27); ctx.lineTo(21, 0); ctx.lineTo(0, 27); ctx.lineTo(-21, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.rotate(-race.time * 1.6);
    ctx.fillStyle = '#ffd54f';
    ctx.font = '900 27px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 0, 1);
    ctx.restore();
  }
  for (const pad of race.track.boostPads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(255,87,34,0.88)';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 14, -34);
      ctx.lineTo(i * 30 + 16, 0);
      ctx.lineTo(i * 30 - 14, 34);
      ctx.lineTo(i * 30 - 2, 0);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }
}

function drawKart(ctx, race, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // Soft shadow sells the slight top-down tilt.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(7, 13, 40, 24, kart.angle, 0, Math.PI * 2); ctx.fill();
  if (kart.isPlayer) {
    ctx.strokeStyle = 'rgba(255,213,79,0.95)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(0, 0, 47 + Math.sin(race.time * 6) * 3, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.rotate(kart.angle);
  if (kart.boostTime > 0) {
    const flame = 34 + Math.sin(race.time * 42 + kart.number) * 10 + kart.boostTier * 9;
    const colors = ['#42a5f5', '#ff9800', '#ab47bc'];
    ctx.fillStyle = colors[Math.min(2, kart.boostTier - 1)] || '#ff9800';
    ctx.beginPath();
    ctx.moveTo(-34, -13); ctx.lineTo(-34 - flame, 0); ctx.lineTo(-34, 13);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff9c4';
    ctx.beginPath();
    ctx.moveTo(-34, -7); ctx.lineTo(-34 - flame * 0.55, 0); ctx.lineTo(-34, 7);
    ctx.closePath(); ctx.fill();
  }
  // Wheels with spinning spokes.
  for (const [wx, wy] of [[24, -27], [24, 27], [-24, -28], [-24, 28]]) {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.fillStyle = '#212121';
    ctx.beginPath(); ctx.roundRect(-13, -8, 26, 16, 6); ctx.fill();
    ctx.strokeStyle = '#eeeeee';
    ctx.lineWidth = 3;
    ctx.rotate(kart.wheelSpin);
    ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -5); ctx.lineTo(0, 5); ctx.stroke();
    ctx.restore();
  }
  // Body, nose, seat and spoiler in the racer's own colours.
  ctx.fillStyle = kart.color;
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.quadraticCurveTo(40, -20, 18, -23);
  ctx.lineTo(-24, -23);
  ctx.quadraticCurveTo(-38, -20, -38, 0);
  ctx.quadraticCurveTo(-38, 20, -24, 23);
  ctx.lineTo(18, 23);
  ctx.quadraticCurveTo(40, 20, 42, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = kart.dark;
  ctx.fillRect(-42, -27, 13, 54);
  ctx.strokeRect(-42, -27, 13, 54);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(6, -5, 34, 10);
  ctx.fillStyle = '#37474f';
  ctx.beginPath(); ctx.roundRect(-24, -16, 30, 32, 9); ctx.fill();
  // Driver: suit, helmet, visor.
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.arc(-6, 0, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(2, 0, 14, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#eceff1';
  ctx.beginPath(); ctx.arc(2, 0, 14, -0.7, 0.7); ctx.lineTo(2, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.roundRect(7, -9, 9, 18, 4); ctx.fill();
  // Number roundel on the nose.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(27, 0, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.font = '900 14px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(kart.number), 27, 1);
  ctx.restore();

  if (kart.shieldTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.fillStyle = 'rgba(79,195,247,0.20)';
    ctx.strokeStyle = 'rgba(179,229,252,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 52, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(-18, -24, 13, 7, -0.7, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  if (kart.magnetTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    ctx.strokeStyle = 'rgba(233,30,99,0.8)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, 44 + i * 13 + Math.sin(race.time * 9 + i) * 3, race.time * 4 + i, race.time * 4 + i + 3.6);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (kart.spinTime > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y - 46);
    ctx.fillStyle = '#ffd54f';
    ctx.font = '900 24px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = race.time * 9 + i * 2.1;
      ctx.fillText('★', Math.cos(a) * 26, Math.sin(a) * 8);
    }
    ctx.restore();
  }
  // Name tag: YOU in gold, rivals small but readable.
  ctx.save();
  ctx.translate(kart.x, kart.y - 58);
  ctx.font = kart.isPlayer ? '900 19px "Arial Black", Arial, sans-serif' : '900 14px "Arial Black", Arial, sans-serif';
  const label = kart.isPlayer ? '▼ YOU' : kart.name;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(230,81,0,0.92)' : 'rgba(38,50,56,0.78)';
  ctx.beginPath(); ctx.roundRect(-w / 2, -13, w, 26, 8); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function drawProjectilesAndSlicks(ctx, race) {
  for (const slick of race.slicks) {
    ctx.save();
    ctx.translate(slick.x, slick.y);
    ctx.fillStyle = 'rgba(49,27,146,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 34, 24, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(179,157,219,0.8)';
    ctx.beginPath(); ctx.ellipse(-9, -6, 13, 7, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  for (const p of race.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = '#ff5722';
    ctx.beginPath();
    ctx.moveTo(-16, -8); ctx.lineTo(-42 - Math.sin(race.time * 40) * 8, 0); ctx.lineTo(-16, 8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffb300';
    ctx.strokeStyle = '#bf360c';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, 21, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.ellipse(2, 0, 10, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

export function spawnParticles(race, x, y, color, count, speed = 130, life = 0.7, size = 6) {
  for (let i = 0; i < count; i++) {
    const angle = race.random() * Math.PI * 2;
    const velocity = speed * (0.35 + race.random());
    race.particles.push({
      x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - 40,
      life: life * (0.6 + race.random() * 0.8), maxLife: life, color, size: size * (0.6 + race.random()),
    });
  }
}

function drawParticles(ctx, race, dt) {
  for (const particle of race.particles) {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 190 * dt;
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  race.particles = race.particles.filter((p) => p.life > 0);
}

export function cameraForPlayer(race) {
  const player = race.player;
  const lookX = player.x + Math.cos(player.angle) * 90;
  const lookY = player.y + Math.sin(player.angle) * 90;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, lookX - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, lookY - VIEW.height / 2)),
  };
}

export function drawRaceScene(ctx, race, surface, dt) {
  const camera = cameraForPlayer(race);
  ctx.fillStyle = '#2e7d32';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);
  ctx.drawImage(surface, 0, 0);
  drawItemPads(ctx, race);
  drawProjectilesAndSlicks(ctx, race);
  const ordered = [...race.racers].sort((a, b) => a.y - b.y);
  for (const kart of ordered) drawKart(ctx, race, kart);
  drawParticles(ctx, race, dt);
  ctx.restore();
  return camera;
}

export function itemGlyph(item) {
  return ITEMS[item] ? ITEMS[item].glyph : '';
}
