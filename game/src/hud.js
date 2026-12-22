// Race HUD built to read at a glance: giant lap and position pills, a big
// item slot, speed, drift charge, toasts, minimap and the results panel.

import { TOTAL_LAPS, WORLD } from './track.js';
import { ITEMS } from './items.js';
import { formatRaceTime, ordinal } from './race-state.js';
import { forwardSpeed } from './kart-physics.js';
import { VIEW } from './render.js';

const FONT = '"Arial Black", Arial, sans-serif';

function pill(ctx, x, y, w, h, fill) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.stroke();
}

export function drawMinimap(ctx, race, x, y, w, h) {
  pill(ctx, x - 8, y - 8, w + 16, h + 16, 'rgba(27,60,34,0.88)');
  const sx = w / WORLD.width;
  const sy = h / WORLD.height;
  ctx.beginPath();
  race.track.samples.forEach((s, i) => {
    if (i === 0) ctx.moveTo(x + s.x * sx, y + s.y * sy);
    else ctx.lineTo(x + s.x * sx, y + s.y * sy);
  });
  ctx.closePath();
  ctx.lineWidth = 9;
  ctx.strokeStyle = '#eceff1';
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#546e7a';
  ctx.stroke();
  const sc = race.track.shortcut;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(x + sc.ax * sx, y + sc.ay * sy);
  ctx.lineTo(x + sc.bx * sx, y + sc.by * sy);
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffb300';
  ctx.stroke();
  ctx.setLineDash([]);
  const start = race.track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#212121';
  ctx.lineWidth = 2;
  ctx.fillRect(x + start.x * sx - 6, y + start.y * sy - 6, 12, 12);
  ctx.strokeRect(x + start.x * sx - 6, y + start.y * sy - 6, 12, 12);
  for (const kart of race.racers) {
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : '#263238';
    ctx.lineWidth = kart.isPlayer ? 3 : 2;
    ctx.beginPath();
    ctx.arc(x + kart.x * sx, y + kart.y * sy, kart.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawRaceHud(ctx, race) {
  const player = race.player;
  ctx.textBaseline = 'middle';

  pill(ctx, 18, 16, 252, 74, 'rgba(106,27,154,0.92)');
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 42px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText(`LAP ${player.lap}/${TOTAL_LAPS}`, 38, 54);

  pill(ctx, 286, 16, 238, 74, 'rgba(230,81,0,0.94)');
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 42px ${FONT}`;
  ctx.fillText(`POS ${player.position}/8`, 306, 54);

  pill(ctx, VIEW.width - 286, 16, 268, 74, 'rgba(38,50,56,0.88)');
  ctx.fillStyle = '#ffe082';
  ctx.font = `900 34px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatRaceTime(race.time), VIEW.width - 42, 42);
  ctx.fillStyle = '#b0bec5';
  ctx.font = `900 19px ${FONT}`;
  ctx.fillText(`BEST ${formatRaceTime(race.bestLap)}`, VIEW.width - 42, 72);

  // Item slot, bottom-left, with the item's name in words.
  pill(ctx, 18, VIEW.height - 132, 118, 114, 'rgba(38,50,56,0.92)');
  ctx.textAlign = 'center';
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.color;
    ctx.beginPath();
    ctx.arc(77, VIEW.height - 92, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '38px Arial, sans-serif';
    ctx.fillText(item.glyph, 77, VIEW.height - 90);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 19px ${FONT}`;
    ctx.fillText(item.short, 77, VIEW.height - 38);
  } else {
    ctx.fillStyle = '#78909c';
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText('ITEM', 77, VIEW.height - 92);
    ctx.font = `900 17px ${FONT}`;
    ctx.fillText('★ pads', 77, VIEW.height - 58);
  }
  if (player.shieldTime > 0) {
    pill(ctx, 148, VIEW.height - 132, 196, 52, 'rgba(2,119,189,0.92)');
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 22px ${FONT}`;
    ctx.fillText('◯ SHIELD ON', 246, VIEW.height - 105);
  }

  // Speed, bottom centre-right, clear of the minimap.
  const kmh = Math.round(Math.abs(forwardSpeed(player)) * 0.32);
  pill(ctx, VIEW.width - 452, VIEW.height - 104, 150, 86, 'rgba(38,50,56,0.88)');
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 44px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(String(kmh), VIEW.width - 377, VIEW.height - 68);
  ctx.fillStyle = '#b0bec5';
  ctx.font = `900 16px ${FONT}`;
  ctx.fillText('km/h', VIEW.width - 377, VIEW.height - 34);

  drawMinimap(ctx, race, VIEW.width - 252, VIEW.height - 196, 234, 162);

  // Drift charge bar: fills blue, orange, violet as the boost tiers up.
  if (player.drifting || player.boostTime > 0) {
    const charge = player.drifting ? Math.min(1, player.driftCharge / 1.5) : 1;
    const colors = ['#42a5f5', '#ff9800', '#ab47bc'];
    const tier = player.drifting ? Math.min(2, Math.floor(player.driftCharge / 0.7)) : Math.min(2, player.boostTier - 1);
    pill(ctx, VIEW.width / 2 - 268, VIEW.height - 84, 404, 54, 'rgba(38,50,56,0.9)');
    ctx.fillStyle = colors[Math.max(0, tier)];
    ctx.beginPath();
    ctx.roundRect(VIEW.width / 2 - 254, VIEW.height - 70, 376 * charge, 26, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 23px ${FONT}`;
    ctx.fillText(player.drifting ? 'DRIFT… RELEASE FOR BOOST!' : 'DRIFT BOOST!', VIEW.width / 2 - 66, VIEW.height - 57);
  } else if (player.slipstream > 0.15) {
    ctx.fillStyle = '#81d4fa';
    ctx.font = `900 26px ${FONT}`;
    ctx.fillText('SLIPSTREAM…', VIEW.width / 2, VIEW.height - 52);
  }

  if (race.toastTime > 0 && race.toast) {
    ctx.font = `900 40px ${FONT}`;
    const w = ctx.measureText(race.toast).width + 56;
    pill(ctx, VIEW.width / 2 - w / 2, 108, w, 66, 'rgba(255,143,0,0.95)');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(race.toast, VIEW.width / 2, 142);
  }

  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown - 0.6);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = n > 0 ? '#ffd54f' : '#69f0ae';
    ctx.strokeStyle = '#263238';
    ctx.lineWidth = 9;
    ctx.font = `900 132px ${FONT}`;
    const label = n > 0 ? String(n) : 'GO!';
    ctx.strokeText(label, VIEW.width / 2, 196);
    ctx.fillText(label, VIEW.width / 2, 196);
    ctx.font = `900 30px ${FONT}`;
    const banner = '3 LAPS · 8 KARTS · FIRST ACROSS THE LINE WINS';
    const bannerWidth = ctx.measureText(banner).width + 52;
    pill(ctx, VIEW.width / 2 - bannerWidth / 2, VIEW.height - 76, bannerWidth, 56, 'rgba(38,50,56,0.92)');
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner, VIEW.width / 2, VIEW.height - 47);
  }
}

export function drawTitlePanel(ctx, race) {
  ctx.fillStyle = 'rgba(24,12,48,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  pill(ctx, VIEW.width / 2 - 430, 66, 860, 470, 'rgba(49,27,92,0.94)');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd54f';
  ctx.font = `900 74px ${FONT}`;
  ctx.fillText('🏮 LANTERN LOOP', VIEW.width / 2, 140);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 40px ${FONT}`;
  ctx.fillText('GRAND PRIX', VIEW.width / 2, 198);
  ctx.font = '700 25px Arial, sans-serif';
  ctx.fillStyle = '#d1c4e9';
  ctx.fillText('8 karts · 3 laps · festival items · a dirt shortcut worth trying', VIEW.width / 2, 248);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 26px Arial, sans-serif';
  const lines = [
    'Drive:  WASD / Arrow keys        Drift:  hold SHIFT in corners',
    'Item:  SPACE or click            Pause: P      Restart: R      Mute: M',
    'Grab ★ pads — last place draws rockets and magnets, leaders draw shields.',
    'Drift to charge a boost. Cut the SHORTCUT dirt with boost, or crawl.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 308 + i * 42));
  const pulse = 1 + Math.sin(race.time * 4) * 0.03;
  ctx.save();
  ctx.translate(VIEW.width / 2, 492);
  ctx.scale(pulse, pulse);
  pill(ctx, -230, -34, 460, 68, '#e65100');
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 34px ${FONT}`;
  ctx.fillText('▶  CLICK OR PRESS ENTER', 0, 2);
  ctx.restore();
}

export function drawResultsPanel(ctx, race, ordered) {
  ctx.fillStyle = 'rgba(24,12,48,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd54f';
  ctx.strokeStyle = '#263238';
  ctx.lineWidth = 9;
  ctx.font = `900 92px ${FONT}`;
  ctx.strokeText(race.message || 'FINISH!', VIEW.width / 2, 118);
  ctx.fillText(race.message || 'FINISH!', VIEW.width / 2, 118);
  pill(ctx, VIEW.width / 2 - 270, 180, 540, 360, 'rgba(38,50,56,0.94)');
  ctx.font = `900 27px ${FONT}`;
  ordered.forEach((kart, i) => {
    const y = 216 + i * 40;
    ctx.fillStyle = kart.color;
    ctx.beginPath();
    ctx.arc(VIEW.width / 2 - 215, y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = kart.isPlayer ? '#ffd54f' : '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(`${ordinal(i + 1)}  ${kart.name}`, VIEW.width / 2 - 188, y);
    ctx.textAlign = 'right';
    ctx.fillText(kart.finished ? formatRaceTime(kart.finishTime) : `LAP ${kart.lap}`, VIEW.width / 2 + 225, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 28px ${FONT}`;
  ctx.fillText('PRESS R TO RACE AGAIN', VIEW.width / 2, 584);
}
