// Rival drivers: each follows its own racing line with a personal lane,
// brakes for hairpins, drifts the sharp corners and uses items with intent.

import { trackPointAt } from './track.js';
import { forwardSpeed } from './kart-physics.js';
import { useHeldItem } from './items.js';

function angleDifference(a, b) {
  const diff = a - b;
  return Math.atan2(Math.sin(diff), Math.cos(diff));
}

// Light rubber-banding keeps the pack in frame without deciding the race:
// far behind gets a nudge, far ahead eases off, the player is never touched.
export function rubberBandFactor(kart, player) {
  const gap = player.progress - kart.progress;
  return Math.max(0.93, Math.min(1.07, 1 + gap * 0.00045));
}

export function updateRivalRacingLine(race, kart, dt, events) {
  const track = race.track;
  const speed = Math.max(0, forwardSpeed(kart));
  const lookAhead = 26 + speed * 0.14;
  const lane = Math.sin(race.time * 0.35 + kart.laneSeed) * 44 + Math.sin(kart.progress * 0.01 + kart.laneSeed) * 22;
  const target = trackPointAt(track, kart.trackIndex + lookAhead, lane);
  const wanted = Math.atan2(target.y - kart.y, target.x - kart.x);
  const steer = Math.max(-1, Math.min(1, angleDifference(wanted, kart.angle) * 2.1));

  let sharpness = 0;
  for (let offset = 10; offset < 70; offset += 10) {
    sharpness = Math.max(sharpness, Math.abs(trackPointAt(track, kart.trackIndex + offset).curve));
  }
  const cornerSpeed = sharpness > 0.055 ? 255 : sharpness > 0.035 ? 330 : 460;
  const pace = kart.skill * rubberBandFactor(kart, race.player);
  const throttle = speed < cornerSpeed * pace ? 1 : 0;
  const brake = speed > cornerSpeed * pace + 55 ? 0.8 : 0;
  const drift = sharpness > 0.04 && speed > 300 && Math.abs(steer) > 0.45;

  if (kart.item) {
    kart.itemDelay -= dt;
    if (kart.itemDelay <= 0) useHeldItem(race, kart, events);
  }
  return { steer, throttle, brake, drift };
}

// The player kart drives itself in attract/demo scenes, on the same line
// logic as the rivals, so staged screenshots show a real race in motion.
export function autopilotInput(race, kart, dt, events) {
  return updateRivalRacingLine(race, kart, dt, events);
}
