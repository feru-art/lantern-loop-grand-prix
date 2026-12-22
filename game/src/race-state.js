// Race bookkeeping: grid, lap counting that cannot be cheated backwards,
// live positions, countdown, finish order and results.

import { TOTAL_LAPS, TRACK_HALF_WIDTH, gridSlot, nearestTrackPoint, seededRandom, shortcutProgress } from './track.js';
import { createKart } from './kart-physics.js';

export const RACER_DEFINITIONS = [
  { id: 'pico', name: 'PICO', color: '#ff7043', dark: '#bf360c', number: 1, skill: 0.985, laneSeed: 1.1 },
  { id: 'mira', name: 'MIRA', color: '#ab47bc', dark: '#6a1b9a', number: 2, skill: 0.975, laneSeed: 2.4 },
  { id: 'sora', name: 'SORA', color: '#29b6f6', dark: '#0277bd', number: 3, skill: 0.965, laneSeed: 3.9 },
  { id: 'bima', name: 'BIMA', color: '#66bb6a', dark: '#2e7d32', number: 4, skill: 0.955, laneSeed: 5.2 },
  { id: 'nara', name: 'NARA', color: '#ffee58', dark: '#f9a825', number: 5, skill: 0.945, laneSeed: 0.6 },
  { id: 'tito', name: 'TITO', color: '#ef5350', dark: '#b71c1c', number: 6, skill: 0.935, laneSeed: 4.4 },
  { id: 'lulu', name: 'LULU', color: '#26a69a', dark: '#00695c', number: 7, skill: 0.925, laneSeed: 2.9 },
  { id: 'you', name: 'YOU', color: '#ffd54f', dark: '#e65100', number: 8, isPlayer: true, skill: 1, laneSeed: 0 },
];

export function createRaceState(track, seed = 20261222) {
  const racers = RACER_DEFINITIONS.map((definition, slot) => {
    const kart = createKart(definition, gridSlot(track, slot));
    kart.trackIndex = ((Math.round(kart.progress) % track.count) + track.count) % track.count;
    return kart;
  });
  return {
    track,
    racers,
    player: racers[racers.length - 1],
    phase: 'title', // title -> countdown -> racing -> finished
    countdown: 3.6,
    time: 0,
    lapStartedAt: 0,
    bestLap: 0,
    lastLap: 0,
    projectiles: [],
    slicks: [],
    particles: [],
    toast: '',
    toastTime: 0,
    message: '',
    messageTime: 0,
    random: seededRandom(seed),
    finishOrder: [],
    paused: false,
    scene: '',
  };
}

export function startCountdown(race) {
  race.phase = 'countdown';
  race.countdown = 3.6;
}

// Progress is unwrapped against the kart's own history, so driving backwards
// over the line or cutting the infield never gains a lap.
export function countLapCrossing(race, kart) {
  const track = race.track;
  const near = nearestTrackPoint(track, kart.x, kart.y, kart.trackIndex);
  kart.trackIndex = near.index;
  const cut = shortcutProgress(track, kart.x, kart.y);
  let surface = near.distance <= TRACK_HALF_WIDTH ? 'track' : 'grass';
  let candidate = near.index;
  if (cut.onDirt && near.distance > TRACK_HALF_WIDTH - 18) {
    surface = 'dirt';
    candidate = cut.index;
  }
  const lapBase = Math.floor(kart.progress / track.count) * track.count;
  let best = candidate + lapBase;
  for (const shift of [-track.count, 0, track.count]) {
    const value = candidate + lapBase + shift;
    if (Math.abs(value - kart.progress) < Math.abs(best - kart.progress)) best = value;
  }
  // A kart may gain at most a few samples per step; anything larger is a cut.
  const maxGain = 14;
  kart.progress = Math.max(kart.progress - 30, Math.min(kart.progress + maxGain, best));
  kart.lap = Math.max(1, Math.min(TOTAL_LAPS, Math.floor(kart.progress / track.count) + 1));
  return surface;
}

export function updateRacePositions(race) {
  const ordered = [...race.racers].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ordered.forEach((kart, i) => { kart.position = i + 1; });
  return ordered;
}

export function checkFinish(race, kart, events) {
  if (!kart.finished && kart.progress >= TOTAL_LAPS * race.track.count) {
    kart.finished = true;
    kart.finishTime = race.time;
    race.finishOrder.push(kart);
    events.push({ type: 'finish', kart });
    if (kart.isPlayer) finishRace(race);
  }
}

export function finishRace(race) {
  race.phase = 'finished';
  race.message = race.player.position === 1 ? 'FINISH 1st!' : `FINISH ${ordinal(race.player.position)}`;
  race.messageTime = 999;
}

export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function formatRaceTime(seconds) {
  if (!seconds || seconds <= 0) return '--:--.-';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return `${minutes}:${rest.toFixed(1).padStart(4, '0')}`;
}

export function showToast(race, text) {
  race.toast = text;
  race.toastTime = 2.2;
}
