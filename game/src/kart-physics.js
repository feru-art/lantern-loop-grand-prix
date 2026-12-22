// Kart feel: velocity with grip, drift that charges a tiered mini-boost,
// slipstream, kart-to-kart bumps and a hit that spins you exactly once.

export const KART_RADIUS = 27;

export function createKart(definition, slot) {
  return {
    id: definition.id,
    name: definition.name,
    color: definition.color,
    dark: definition.dark,
    number: definition.number,
    isPlayer: Boolean(definition.isPlayer),
    x: slot.x, y: slot.y, angle: slot.angle,
    vx: 0, vy: 0,
    progress: slot.progress,
    trackIndex: 0,
    lap: 1,
    position: definition.number,
    finished: false,
    finishTime: 0,
    item: null,
    shieldTime: 0,
    boostTime: 0,
    boostTier: 0,
    magnetTime: 0,
    spinTime: 0,
    invulnerableTime: 0,
    drifting: false,
    driftCharge: 0,
    driftDirection: 0,
    slipstream: 0,
    offTrack: false,
    onDirt: false,
    wheelSpin: 0,
    itemDelay: 0,
    skill: definition.skill || 1,
    laneSeed: definition.laneSeed || 0,
  };
}

export function kartSpeed(kart) {
  return Math.hypot(kart.vx, kart.vy);
}

export function forwardSpeed(kart) {
  return kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
}

// A hit spins the kart once for about a second, then brief invulnerability
// stops chain-stuns. A bubble shield eats the hit instead.
export function applySpinOnce(kart, events) {
  if (kart.spinTime > 0 || kart.invulnerableTime > 0 || kart.finished) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.invulnerableTime = 1.2;
    events.push({ type: 'shieldPop', kart });
    return false;
  }
  kart.spinTime = 0.95;
  kart.invulnerableTime = 2.1;
  kart.boostTime = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  events.push({ type: 'spin', kart });
  return true;
}

export function grantBoost(kart, seconds, tier = 1) {
  kart.boostTime = Math.max(kart.boostTime, seconds);
  kart.boostTier = Math.max(kart.boostTier, tier);
}

// Holding drift through a corner charges sparks: blue, then orange, then a
// long violet boost on release. Drifting with intent is the fast line.
export function updateDriftBoost(kart, input, dt, events) {
  const speed = forwardSpeed(kart);
  const wantsDrift = input.drift && Math.abs(input.steer) > 0.1 && speed > 190 && kart.spinTime <= 0;
  if (wantsDrift && !kart.drifting) {
    kart.drifting = true;
    kart.driftDirection = Math.sign(input.steer);
    kart.driftCharge = 0;
  }
  if (kart.drifting) {
    if (!input.drift || speed < 120) {
      const tier = kart.driftCharge >= 1.5 ? 3 : kart.driftCharge >= 0.7 ? 2 : kart.driftCharge >= 0.3 ? 1 : 0;
      if (tier > 0) {
        grantBoost(kart, 0.45 + tier * 0.35, tier);
        events.push({ type: 'driftBoost', kart, tier });
      }
      kart.drifting = false;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
    }
  }
  return kart.drifting ? Math.min(3, 1 + Math.floor(kart.driftCharge / 0.7)) : 0;
}

export function updateKartPhysics(kart, input, surface, dt, events) {
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  if (kart.boostTime <= 0) kart.boostTier = 0;
  kart.magnetTime = Math.max(0, kart.magnetTime - dt);
  kart.invulnerableTime = Math.max(0, kart.invulnerableTime - dt);
  kart.offTrack = surface === 'grass';
  kart.onDirt = surface === 'dirt';

  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.angle += dt * 11;
    kart.vx *= Math.pow(0.12, dt);
    kart.vy *= Math.pow(0.12, dt);
    kart.x += kart.vx * dt;
    kart.y += kart.vy * dt;
    return;
  }

  updateDriftBoost(kart, input, dt, events);

  const speed = forwardSpeed(kart);
  const boosting = kart.boostTime > 0;
  let topSpeed = boosting ? 620 + kart.boostTier * 35 : 438;
  if (kart.magnetTime > 0) topSpeed = Math.max(topSpeed, 565);
  if (surface === 'grass' && !boosting) topSpeed = 196;
  if (surface === 'dirt' && !boosting) topSpeed = 272;

  const steerAuthority = Math.min(1, Math.abs(speed) / 150) * (speed < 0 ? -1 : 1);
  const turnRate = kart.drifting ? 3.55 : 2.55;
  kart.angle += input.steer * turnRate * steerAuthority * dt * (kart.drifting ? 1 : 1 - Math.min(0.35, Math.abs(speed) / 1600));

  const fx = Math.cos(kart.angle);
  const fy = Math.sin(kart.angle);
  let forward = kart.vx * fx + kart.vy * fy;
  let lateral = -kart.vx * fy + kart.vy * fx;

  if (input.throttle > 0) forward += (boosting ? 620 : 405) * input.throttle * dt;
  if (input.brake > 0) forward -= (forward > 20 ? 620 : 300) * input.brake * dt;
  if (boosting) forward += 520 * dt;
  if (kart.magnetTime > 0) forward += 330 * dt;

  const drag = surface === 'grass' ? 1.15 : surface === 'dirt' ? 0.62 : 0.32;
  forward -= forward * drag * dt * (Math.abs(forward) > topSpeed ? 2.4 : 0.35);
  forward = Math.max(-175, Math.min(topSpeed + 90, forward));

  // Grip: lateral velocity bleeds away fast normally, slowly while drifting,
  // which is what makes the kart slide wide with its nose tucked in.
  const grip = kart.drifting ? 2.1 : 8.5;
  lateral *= Math.exp(-grip * dt);

  kart.vx = fx * forward - fy * lateral;
  kart.vy = fy * forward + fx * lateral;
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.wheelSpin += forward * dt * 0.09;
}

// Sitting in a rival's wake charges a small slingshot boost.
export function updateSlipstream(kart, racers, dt, events) {
  let inWake = false;
  for (const other of racers) {
    if (other === kart || other.finished) continue;
    const dx = other.x - kart.x;
    const dy = other.y - kart.y;
    const ahead = dx * Math.cos(kart.angle) + dy * Math.sin(kart.angle);
    const side = Math.abs(-dx * Math.sin(kart.angle) + dy * Math.cos(kart.angle));
    if (ahead > 55 && ahead < 165 && side < 42 && forwardSpeed(kart) > 260) inWake = true;
  }
  kart.slipstream = inWake ? Math.min(1, kart.slipstream + dt * 0.8) : Math.max(0, kart.slipstream - dt * 1.6);
  if (kart.slipstream >= 1) {
    kart.slipstream = 0;
    grantBoost(kart, 0.7, 1);
    events.push({ type: 'slipstream', kart });
  }
  return inWake;
}

export function applyKartBumps(racers) {
  for (let i = 0; i < racers.length; i++) {
    for (let j = i + 1; j < racers.length; j++) {
      const a = racers[i];
      const b = racers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = KART_RADIUS * 2 - 6;
      if (dist > 0.01 && dist < minDist) {
        const push = (minDist - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const exchange = ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny) * 0.42;
        a.vx += nx * exchange; a.vy += ny * exchange;
        b.vx -= nx * exchange; b.vy -= ny * exchange;
      }
    }
  }
}
