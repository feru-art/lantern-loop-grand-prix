// Lantern Loop circuit geometry: one closed festival loop, a dirt shortcut
// that cuts the north hairpin, item pads on the racing line and boost pads
// placed on risky apexes. Pure geometry only; drawing lives in render.js.

export const WORLD = { width: 2600, height: 1800 };
export const TRACK_HALF_WIDTH = 108;
export const TOTAL_LAPS = 3;

const CONTROL_POINTS = [
  [700, 1450], [1150, 1490], [1600, 1430], [1960, 1260], [2070, 950],
  [1860, 700], [1960, 420], [1660, 250], [1260, 340], [950, 220],
  [620, 300], [430, 560], [660, 830], [520, 1110], [430, 1360],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildLanternLoopTrack() {
  const samples = [];
  const perSegment = 64;
  const n = CONTROL_POINTS.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL_POINTS[(i - 1 + n) % n];
    const p1 = CONTROL_POINTS[i];
    const p2 = CONTROL_POINTS[(i + 1) % n];
    const p3 = CONTROL_POINTS[(i + 2) % n];
    for (let j = 0; j < perSegment; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / perSegment);
      samples.push({ x, y, angle: 0, curve: 0 });
    }
  }
  const count = samples.length;
  let length = 0;
  for (let i = 0; i < count; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    const c = samples[(i + 2) % count];
    a.angle = Math.atan2(b.y - a.y, b.x - a.x);
    const turn = Math.atan2(c.y - b.y, c.x - b.x) - a.angle;
    a.curve = Math.atan2(Math.sin(turn), Math.cos(turn));
    length += Math.hypot(b.x - a.x, b.y - a.y);
  }
  const track = { samples, count, length, shortcut: null, itemPads: [], boostPads: [] };
  track.shortcut = buildShortcutWithDirt(track);
  track.itemPads = placeItemPadsOnRacingLine(track);
  track.boostPads = placeBoostPadsOnApexes(track);
  return track;
}

function nearestSampleIndex(track, x, y) {
  let best = 0;
  let bestDist = Infinity;
  for (let i = 0; i < track.count; i++) {
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  return best;
}

// The shortcut is a dirt chord across the north hairpin: shorter, but slow
// unless you carry a boost through it, so it rewards trying.
function buildShortcutWithDirt(track) {
  const entryIndex = nearestSampleIndex(track, 1810, 790);
  const exitIndex = nearestSampleIndex(track, 1580, 310);
  const a = track.samples[entryIndex];
  const b = track.samples[exitIndex];
  return {
    entryIndex, exitIndex,
    ax: a.x, ay: a.y, bx: b.x, by: b.y,
    halfWidth: 62,
    signX: a.x - 64, signY: a.y - 58,
  };
}

function padAt(track, fraction, lateral) {
  const i = Math.floor(fraction * track.count) % track.count;
  const s = track.samples[i];
  const nx = -Math.sin(s.angle);
  const ny = Math.cos(s.angle);
  return { x: s.x + nx * lateral, y: s.y + ny * lateral, angle: s.angle, index: i, cooldown: 0 };
}

function placeItemPadsOnRacingLine(track) {
  const pads = [];
  for (const fraction of [0.028, 0.11, 0.2, 0.34, 0.47, 0.6, 0.73, 0.86, 0.95]) {
    for (const lateral of [-58, 0, 58]) pads.push(padAt(track, fraction, lateral));
  }
  return pads;
}

function placeBoostPadsOnApexes(track) {
  return [0.155, 0.545, 0.795].map((fraction) => padAt(track, fraction, 0));
}

export function trackPointAt(track, index, lateral = 0) {
  const i = ((Math.round(index) % track.count) + track.count) % track.count;
  const s = track.samples[i];
  return {
    x: s.x - Math.sin(s.angle) * lateral,
    y: s.y + Math.cos(s.angle) * lateral,
    angle: s.angle,
    curve: s.curve,
    index: i,
  };
}

// Nearest centreline point, searched around the kart's last known index so
// progress can never teleport across the infield.
export function nearestTrackPoint(track, x, y, hintIndex) {
  let best = hintIndex;
  let bestDist = Infinity;
  for (let offset = -90; offset <= 90; offset++) {
    const i = ((hintIndex + offset) % track.count + track.count) % track.count;
    const s = track.samples[i];
    const d = (s.x - x) ** 2 + (s.y - y) ** 2;
    if (d < bestDist) { bestDist = d; best = i; }
  }
  const s = track.samples[best];
  const lateral = (x - s.x) * -Math.sin(s.angle) + (y - s.y) * Math.cos(s.angle);
  return { index: best, distance: Math.sqrt(bestDist), lateral, angle: s.angle };
}

export function shortcutProgress(track, x, y) {
  const sc = track.shortcut;
  const dx = sc.bx - sc.ax;
  const dy = sc.by - sc.ay;
  const len2 = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, ((x - sc.ax) * dx + (y - sc.ay) * dy) / len2));
  const px = sc.ax + dx * t;
  const py = sc.ay + dy * t;
  const distance = Math.hypot(x - px, y - py);
  let span = sc.exitIndex - sc.entryIndex;
  if (span < 0) span += track.count;
  return { t, distance, index: sc.entryIndex + span * t, onDirt: distance < sc.halfWidth };
}

// Grid slots behind the start line: two columns, player last for the comeback.
export function gridSlot(track, slot) {
  const row = Math.floor(slot / 2);
  const column = slot % 2 === 0 ? -48 : 48;
  const back = 76 + row * 98;
  const start = track.samples[0];
  const point = trackPointAt(track, -back / (track.length / track.count), column);
  return { x: point.x, y: point.y, angle: start.angle, progress: -back / (track.length / track.count) };
}

export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}
