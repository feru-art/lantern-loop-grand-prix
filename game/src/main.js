// Lantern Loop Grand Prix: an original festival kart racer. Eight karts,
// three laps, drift boosts, comeback items and a dirt shortcut, all in
// plain canvas with no libraries and no network.

import { TOTAL_LAPS, buildLanternLoopTrack, trackPointAt } from './track.js';
import { checkFinish, countLapCrossing, createRaceState, ordinal, showToast, startCountdown, updateRacePositions } from './race-state.js';
import { applyKartBumps, forwardSpeed, grantBoost, updateKartPhysics, updateSlipstream } from './kart-physics.js';
import { ITEMS, collectItemPads, updateProjectilesAndSlicks, useHeldItem } from './items.js';
import { autopilotInput, updateRivalRacingLine } from './ai-racers.js';
import { VIEW, drawRaceScene, prerenderTrackSurface, spawnParticles } from './render.js';
import { drawRaceHud, drawResultsPanel, drawTitlePanel } from './hud.js';
import { bindKeyboardAndMouse, consumePresses, createInputState, readDrivingInput } from './input.js';
import { createFestivalAudio, playBoostWhoosh, playCountdownBeep, playFinishFanfare, playPickupChime, playSpinThud, startAudio, toggleMute, updateAudio } from './audio.js';

const canvas = document.getElementById('race-canvas');
const ctx = canvas.getContext('2d');
const track = buildLanternLoopTrack();
const surface = prerenderTrackSurface(track);
const input = createInputState();
const audio = createFestivalAudio();
let race = createRaceState(track);
let lastCountdownSecond = 4;

bindKeyboardAndMouse(canvas, input);

function resetRace(scene = '') {
  race = createRaceState(track);
  race.scene = scene;
  lastCountdownSecond = 4;
  if (scene) stageScreenshotScene(scene);
  return race;
}

function handleEvents(events) {
  for (const event of events) {
    const kart = event.kart;
    if (event.type === 'pickup' && kart.isPlayer) {
      showToast(race, `★ ${ITEMS[event.item].name}!`);
      playPickupChime(audio);
      spawnParticles(race, event.x, event.y, '#ffd54f', 16, 150, 0.6, 6);
    } else if (event.type === 'useItem' && kart.isPlayer) {
      showToast(race, `${ITEMS[event.item].glyph} ${ITEMS[event.item].name}!`);
      if (event.item === 'chili' || event.item === 'magnet') playBoostWhoosh(audio, 3);
    } else if (event.type === 'driftBoost') {
      if (kart.isPlayer) { showToast(race, 'DRIFT BOOST!'); playBoostWhoosh(audio, event.tier); }
      spawnParticles(race, kart.x, kart.y, ['#42a5f5', '#ff9800', '#ab47bc'][event.tier - 1], 14, 120, 0.5, 6);
    } else if (event.type === 'boostPad' && kart.isPlayer) {
      showToast(race, 'BOOST PAD!');
      playBoostWhoosh(audio, 2);
    } else if (event.type === 'slipstream' && kart.isPlayer) {
      showToast(race, 'SLIPSTREAM BOOST!');
      playBoostWhoosh(audio, 1);
    } else if (event.type === 'spin') {
      spawnParticles(race, kart.x, kart.y, '#ffd54f', 18, 170, 0.8, 7);
      if (kart.isPlayer) { showToast(race, 'SPUN OUT!'); playSpinThud(audio); }
    } else if (event.type === 'shieldPop') {
      spawnParticles(race, kart.x, kart.y, '#81d4fa', 20, 180, 0.7, 6);
      if (kart.isPlayer) showToast(race, 'BUBBLE SAVED YOU!');
    } else if (event.type === 'rocketHit') {
      spawnParticles(race, event.x, event.y, '#ffb300', 24, 220, 0.8, 8);
    } else if (event.type === 'finish') {
      spawnParticles(race, kart.x, kart.y, '#ffd54f', 60, 300, 1.4, 8);
      spawnParticles(race, kart.x, kart.y, kart.color, 40, 240, 1.2, 7);
      if (kart.isPlayer) playFinishFanfare(audio);
    }
  }
}

function stepRace(dt) {
  const events = [];
  race.toastTime = Math.max(0, race.toastTime - dt);

  if (race.phase === 'countdown') {
    race.countdown -= dt;
    const second = Math.ceil(race.countdown - 0.6);
    if (second !== lastCountdownSecond && second >= 0) {
      lastCountdownSecond = second;
      playCountdownBeep(audio, second === 0);
    }
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      race.lapStartedAt = 0;
    }
    return;
  }
  if (race.phase !== 'racing' && race.phase !== 'finished') return;

  race.time += dt;
  const playerLapBefore = race.player.lap;

  for (const kart of race.racers) {
    const surfaceKind = countLapCrossing(race, kart);
    let controls;
    if (kart.isPlayer && !race.scene) {
      controls = readDrivingInput(input);
    } else if (kart.isPlayer) {
      controls = autopilotInput(race, kart, dt, events);
    } else {
      controls = updateRivalRacingLine(race, kart, dt, events);
    }
    if (race.phase === 'finished' && kart.isPlayer) {
      controls = autopilotInput(race, kart, dt, events);
    }
    updateKartPhysics(kart, controls, surfaceKind, dt, events);
    if (kart.drifting && race.random() < 0.75) {
      spawnParticles(race, kart.x - Math.cos(kart.angle) * 30, kart.y - Math.sin(kart.angle) * 30, 'rgba(236,239,241,0.9)', 2, 46, 0.55, 8);
    }
    if (kart.boostTime > 0 && race.random() < 0.6) {
      spawnParticles(race, kart.x - Math.cos(kart.angle) * 44, kart.y - Math.sin(kart.angle) * 44, '#ffb300', 2, 60, 0.4, 6);
    }
    collectItemPads(race, kart, dt, events);
    updateSlipstream(kart, race.racers, dt, events);
    checkFinish(race, kart, events);
  }
  applyKartBumps(race.racers);
  updateProjectilesAndSlicks(race, dt, events);
  updateRacePositions(race);

  if (race.player.lap > playerLapBefore && race.phase === 'racing') {
    const lapTime = race.time - race.lapStartedAt;
    race.lastLap = lapTime;
    if (!race.bestLap || lapTime < race.bestLap) race.bestLap = lapTime;
    race.lapStartedAt = race.time;
    showToast(race, race.player.lap === TOTAL_LAPS ? '🏁 FINAL LAP!' : `LAP ${race.player.lap}/${TOTAL_LAPS}`);
  }
  handleEvents(events);
}

// Screenshot scenes stage real race states (grid, drift, item, finish) and
// let the same simulation run, so every shot is the game itself in motion.
function placeKart(kart, index, lateral, progress) {
  const point = trackPointAt(track, index, lateral);
  kart.x = point.x;
  kart.y = point.y;
  kart.angle = point.angle;
  kart.trackIndex = point.index;
  kart.progress = progress;
  kart.vx = Math.cos(point.angle) * 380;
  kart.vy = Math.sin(point.angle) * 380;
}

function stageScreenshotScene(scene) {
  race.phase = 'racing';
  race.time = 19.6;
  if (scene === 'grid') {
    race.phase = 'countdown';
    race.countdown = 2.4;
    race.time = 0;
    race.player.item = null;
    updateRacePositions(race);
  } else if (scene === 'drift') {
    const base = Math.floor(track.count * 0.52);
    race.racers.forEach((kart, i) => {
      placeKart(kart, base + (7 - i) * 24 - 110, (i % 3 - 1) * 54, track.count + base + (7 - i) * 24 - 110);
      kart.lap = 2;
    });
    const player = race.player;
    placeKart(player, base + 30, -34, track.count + base + 30);
    player.lap = 2;
    player.angle += 0.42;
    player.drifting = true;
    player.driftCharge = 1.62;
    grantBoost(player, 0.9, 3);
    player.item = 'chili';
    const rival = race.racers[2];
    rival.spinTime = 0.8;
    rival.invulnerableTime = 2;
    showToast(race, 'DRIFT BOOST!');
    race.bestLap = 13.9;
    updateRacePositions(race);
  } else if (scene === 'item') {
    const entry = track.shortcut.entryIndex;
    race.racers.forEach((kart, i) => {
      placeKart(kart, entry - 190 + (7 - i) * 23, (i % 3 - 1) * 52, track.count + entry - 190 + (7 - i) * 23);
      kart.lap = 2;
    });
    const player = race.player;
    placeKart(player, entry - 64, 26, track.count + entry - 64);
    player.lap = 2;
    player.item = 'rocket';
    player.shieldTime = 8;
    race.projectiles.push({
      x: player.x + Math.cos(player.angle) * 150,
      y: player.y + Math.sin(player.angle) * 150,
      angle: player.angle, speed: 720, owner: player.id, life: 4,
    });
    race.slicks.push({ x: player.x - Math.cos(player.angle) * 120, y: player.y - Math.sin(player.angle) * 120, owner: 'mira', life: 18, born: 0 });
    showToast(race, '🏮 LANTERN ROCKET!');
    race.bestLap = 13.6;
    updateRacePositions(race);
  } else if (scene === 'finish') {
    race.racers.forEach((kart, i) => {
      placeKart(kart, -70 - i * 17, (i % 3 - 1) * 54, TOTAL_LAPS * track.count - 70 - i * 17);
      kart.lap = 3;
    });
    const player = race.player;
    placeKart(player, 26, 0, TOTAL_LAPS * track.count + 26);
    player.lap = 3;
    player.finished = true;
    player.finishTime = 41.9;
    race.finishOrder = [player];
    race.phase = 'finished';
    race.message = 'FINISH 1st!';
    race.time = 41.9;
    race.bestLap = 13.3;
    for (let i = 0; i < 90; i++) {
      spawnParticles(race, player.x + (race.random() - 0.5) * 520, player.y - 160 + race.random() * 200,
        ['#ffd54f', '#ef5350', '#42a5f5', '#66bb6a', '#ab47bc'][i % 5], 1, 60, 1.6, 8);
    }
    updateRacePositions(race);
  }
}

let lastTimestamp = performance.now();
let accumulator = 0;

function frame(timestamp) {
  const elapsed = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  const presses = consumePresses(input);

  if (presses.mute) toggleMute(audio);
  if (presses.restart) resetRace(race.scene);
  if (presses.pause && race.phase === 'racing') race.paused = !race.paused;
  if (presses.start) {
    startAudio(audio);
    if (race.phase === 'title') startCountdown(race);
  }
  if (presses.item && race.phase === 'racing' && !race.scene) {
    const events = [];
    useHeldItem(race, race.player, events);
    handleEvents(events);
  }

  if (!race.paused) {
    accumulator += elapsed;
    const step = 1 / 120;
    while (accumulator >= step) {
      stepRace(step);
      accumulator -= step;
    }
  }

  drawRaceScene(ctx, race, surface, race.paused ? 0 : elapsed);
  drawRaceHud(ctx, race);
  if (race.phase === 'title') drawTitlePanel(ctx, race);
  if (race.phase === 'finished') drawResultsPanel(ctx, race, updateRacePositions(race));
  if (race.paused) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED — P TO RESUME', VIEW.width / 2, VIEW.height / 2);
  }
  updateAudio(audio, race, forwardSpeed(race.player));
  requestAnimationFrame(frame);
}

const sceneParam = new URLSearchParams(window.location.search).get('scene') || '';
resetRace(['grid', 'drift', 'item', 'finish'].includes(sceneParam) ? sceneParam : '');
window.__lanternLoop = { get race() { return race; }, resetRace, ordinal };
requestAnimationFrame(frame);
