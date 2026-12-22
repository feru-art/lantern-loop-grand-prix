// Festival items with comeback weighting: leaders draw defence, the back of
// the pack draws rockets, magnets and chili boosts that close the gap.

import { applySpinOnce, grantBoost } from './kart-physics.js';

export const ITEMS = {
  chili: { name: 'CHILI BOOST', short: 'BOOST', color: '#ff5722', glyph: '🌶' },
  bubble: { name: 'SOAP BUBBLE', short: 'SHIELD', color: '#4fc3f7', glyph: '◯' },
  ink: { name: 'INK SLICK', short: 'INK', color: '#5e35b1', glyph: '●' },
  rocket: { name: 'LANTERN ROCKET', short: 'ROCKET', color: '#ffb300', glyph: '🏮' },
  magnet: { name: 'MAGNET CHARM', short: 'MAGNET', color: '#e91e63', glyph: '🧲' },
};

export function awardComebackItem(position, fieldSize, random) {
  const roll = random();
  if (position <= 2) return roll < 0.55 ? 'bubble' : 'ink';
  if (position <= Math.ceil(fieldSize / 2)) {
    return roll < 0.36 ? 'chili' : roll < 0.68 ? 'rocket' : roll < 0.86 ? 'bubble' : 'ink';
  }
  return roll < 0.34 ? 'magnet' : roll < 0.64 ? 'chili' : 'rocket';
}

export function collectItemPads(race, kart, dt, events) {
  for (const pad of race.track.itemPads) {
    pad.cooldown = Math.max(0, pad.cooldown - dt / Math.max(1, race.racers.length));
    if (pad.cooldown > 0 || kart.item || kart.finished) continue;
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 46) {
      kart.item = awardComebackItem(kart.position, race.racers.length, race.random);
      kart.itemDelay = 0.8 + race.random() * 2.2;
      pad.cooldown = 7;
      events.push({ type: 'pickup', kart, item: kart.item, x: pad.x, y: pad.y });
    }
  }
  for (const pad of race.track.boostPads) {
    if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.boostTime <= 0.05) {
      grantBoost(kart, 0.85, 2);
      events.push({ type: 'boostPad', kart, x: pad.x, y: pad.y });
    }
  }
}

export function useHeldItem(race, kart, events) {
  if (!kart.item || kart.spinTime > 0 || kart.finished) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    grantBoost(kart, 1.7, 3);
  } else if (item === 'bubble') {
    kart.shieldTime = 9;
  } else if (item === 'magnet') {
    kart.magnetTime = 2.6;
    grantBoost(kart, 0.6, 2);
  } else if (item === 'ink') {
    race.slicks.push({
      x: kart.x - Math.cos(kart.angle) * 52,
      y: kart.y - Math.sin(kart.angle) * 52,
      owner: kart.id, life: 20, born: race.time,
    });
  } else if (item === 'rocket') {
    race.projectiles.push({
      x: kart.x + Math.cos(kart.angle) * 48,
      y: kart.y + Math.sin(kart.angle) * 48,
      angle: kart.angle, speed: 720, owner: kart.id, life: 4.5,
    });
  }
  events.push({ type: 'useItem', kart, item });
  return true;
}

function nearestRivalAhead(race, projectile) {
  let best = null;
  let bestScore = Infinity;
  for (const kart of race.racers) {
    if (kart.id === projectile.owner || kart.finished) continue;
    const dx = kart.x - projectile.x;
    const dy = kart.y - projectile.y;
    const dist = Math.hypot(dx, dy);
    const heading = Math.atan2(dy, dx);
    let diff = heading - projectile.angle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    if (dist < 760 && Math.abs(diff) < 1.15 && dist + Math.abs(diff) * 260 < bestScore) {
      bestScore = dist + Math.abs(diff) * 260;
      best = kart;
    }
  }
  return best;
}

export function updateProjectilesAndSlicks(race, dt, events) {
  for (const projectile of race.projectiles) {
    projectile.life -= dt;
    const target = nearestRivalAhead(race, projectile);
    if (target) {
      const wanted = Math.atan2(target.y - projectile.y, target.x - projectile.x);
      let diff = wanted - projectile.angle;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      projectile.angle += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff));
    }
    projectile.x += Math.cos(projectile.angle) * projectile.speed * dt;
    projectile.y += Math.sin(projectile.angle) * projectile.speed * dt;
    for (const kart of race.racers) {
      if (kart.id === projectile.owner || kart.finished) continue;
      if (Math.hypot(kart.x - projectile.x, kart.y - projectile.y) < 44) {
        applySpinOnce(kart, events);
        events.push({ type: 'rocketHit', kart, x: projectile.x, y: projectile.y });
        projectile.life = 0;
        break;
      }
    }
  }
  race.projectiles = race.projectiles.filter((p) => p.life > 0);

  for (const slick of race.slicks) {
    slick.life -= dt;
    for (const kart of race.racers) {
      if (race.time - slick.born < 1.1 && kart.id === slick.owner) continue;
      if (Math.hypot(kart.x - slick.x, kart.y - slick.y) < 40) {
        if (applySpinOnce(kart, events)) slick.life = Math.min(slick.life, 0.01);
      }
    }
  }
  race.slicks = race.slicks.filter((s) => s.life > 0);
}
