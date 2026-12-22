// render.js — pseudo-3D harbor road, firefly karts, scenery, item boxes
// and the full race HUD (lap counter, position, standings, minimap, item
// slot, speedometer, banners, countdown and finish trophy screen).

import { SEG_LEN, ROAD_W, DRAW_DIST, CAM_H, CAM_DEPTH, PLAYER_Z, TOTAL_LAPS, segmentAt, wrapZ, lapOf, formatTime } from './track.js';
import { ITEMS } from './items.js';
import { standings } from './karts.js';

const W = 1280, H = 800;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * W / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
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

function panel(ctx, x, y, w, h, fill = 'rgba(16,24,52,0.93)') {
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
}

function text(ctx, str, x, y, size, color = '#fff7e6', align = 'left', weight = 900) {
  ctx.font = weight + ' ' + size + 'px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(10,16,38,0.75)';
  ctx.fillText(str, x + 2, y + 3);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function ordinal(n) {
  return n + (n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th');
}

// ---- scenery sprites -------------------------------------------------------

function drawLantern(ctx, x, y, s, time, seed) {
  const h = 1250 * s;
  ctx.fillStyle = '#26324f';
  ctx.fillRect(x - 28 * s, y - h, 56 * s, h);
  ctx.fillRect(x - 130 * s, y - h, 260 * s, 42 * s);
  const glow = 0.75 + Math.sin(time * 3 + seed) * 0.25;
  ctx.fillStyle = 'rgba(255,209,102,' + (0.28 * glow) + ')';
  ctx.beginPath(); ctx.arc(x, y - h + 150 * s, 190 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, x - 78 * s, y - h + 52 * s, 156 * s, 196 * s, 46 * s); ctx.fill();
  ctx.strokeStyle = '#b51f4d'; ctx.lineWidth = Math.max(2, 20 * s);
  roundRect(ctx, x - 78 * s, y - h + 52 * s, 156 * s, 196 * s, 46 * s); ctx.stroke();
  ctx.fillStyle = '#ef476f';
  ctx.beginPath(); ctx.arc(x, y - h + 150 * s, 34 * s, 0, 7); ctx.fill();
}

function drawPine(ctx, x, y, s) {
  ctx.fillStyle = '#5b3a29';
  ctx.fillRect(x - 42 * s, y - 420 * s, 84 * s, 420 * s);
  const tiers = [[560, 420], [460, 760], [340, 1080]];
  for (const [w, top] of tiers) {
    ctx.fillStyle = top > 900 ? '#1d7a5f' : '#17604c';
    ctx.beginPath();
    ctx.moveTo(x - w * s, y - (top - 380) * s);
    ctx.lineTo(x + w * s, y - (top - 380) * s);
    ctx.lineTo(x, y - top * s);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x, y - 1120 * s, 42 * s, 0, 7); ctx.fill();
}

function drawCrate(ctx, x, y, s) {
  ctx.fillStyle = '#b07d4f';
  ctx.fillRect(x - 300 * s, y - 520 * s, 600 * s, 520 * s);
  ctx.fillStyle = '#96683e';
  ctx.fillRect(x - 300 * s, y - 880 * s, 480 * s, 370 * s);
  ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = Math.max(2, 26 * s);
  ctx.strokeRect(x - 300 * s, y - 520 * s, 600 * s, 520 * s);
  ctx.beginPath();
  ctx.moveTo(x - 300 * s, y - 520 * s); ctx.lineTo(x + 300 * s, y);
  ctx.moveTo(x + 300 * s, y - 520 * s); ctx.lineTo(x - 300 * s, y);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x + 60 * s, y - 1000 * s, 66 * s, 0, 7); ctx.fill();
}

function drawBanner(ctx, x, y, s, seed) {
  ctx.fillStyle = '#26324f';
  ctx.fillRect(x - 24 * s, y - 1150 * s, 48 * s, 1150 * s);
  const cols = ['#ef476f', '#ffd166', '#2ec4b6'];
  ctx.fillStyle = cols[Math.abs(seed) % 3];
  ctx.beginPath();
  ctx.moveTo(x, y - 1150 * s);
  ctx.lineTo(x + 520 * s, y - 1020 * s);
  ctx.lineTo(x, y - 850 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e6';
  ctx.beginPath(); ctx.arc(x + 170 * s, y - 1015 * s, 58 * s, 0, 7); ctx.fill();
}

function drawStand(ctx, x, y, s, seed) {
  ctx.fillStyle = '#33415e';
  ctx.fillRect(x - 700 * s, y - 760 * s, 1400 * s, 760 * s);
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  ctx.moveTo(x - 780 * s, y - 760 * s); ctx.lineTo(x + 780 * s, y - 760 * s);
  ctx.lineTo(x + 560 * s, y - 1020 * s); ctx.lineTo(x - 560 * s, y - 1020 * s);
  ctx.closePath(); ctx.fill();
  const cols = ['#ffd166', '#2ec4b6', '#fff7e6', '#f4845f', '#9b5de5'];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 12; c++) {
      ctx.fillStyle = cols[(r * 3 + c + seed) % cols.length];
      ctx.beginPath();
      ctx.arc(x + (-600 + c * 108) * s, y - (640 - r * 150) * s, 42 * s, 0, 7);
      ctx.fill();
    }
  }
}

function drawRock(ctx, x, y, s) {
  ctx.fillStyle = '#5d6b8a';
  ctx.beginPath();
  ctx.moveTo(x - 420 * s, y); ctx.lineTo(x - 180 * s, y - 520 * s);
  ctx.lineTo(x + 180 * s, y - 640 * s); ctx.lineTo(x + 460 * s, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7686a8';
  ctx.beginPath();
  ctx.moveTo(x - 180 * s, y - 520 * s); ctx.lineTo(x + 180 * s, y - 640 * s);
  ctx.lineTo(x + 240 * s, y - 200 * s); ctx.lineTo(x - 60 * s, y - 160 * s);
  ctx.closePath(); ctx.fill();
}

function drawSprite(ctx, kind, x, y, s, time, seed) {
  if (kind === 'lantern') drawLantern(ctx, x, y, s, time, seed);
  else if (kind === 'pine') drawPine(ctx, x, y, s);
  else if (kind === 'crate') drawCrate(ctx, x, y, s);
  else if (kind === 'banner') drawBanner(ctx, x, y, s, seed);
  else if (kind === 'stand') drawStand(ctx, x, y, s, seed);
  else drawRock(ctx, x, y, s);
}

// ---- karts -----------------------------------------------------------------

export function drawKart(ctx, x, yBottom, w, kart, opts = {}) {
  const h = w * 0.8;
  const tilt = opts.tilt || 0;
  ctx.save();
  ctx.translate(x, yBottom - h * 0.42);
  if (opts.spinAngle) ctx.rotate(opts.spinAngle);
  else ctx.rotate(tilt * 0.07);
  ctx.translate(-x, -(yBottom - h * 0.42));
  // shadow
  ctx.fillStyle = 'rgba(8,12,30,0.35)';
  ctx.beginPath(); ctx.ellipse(x, yBottom - h * 0.03, w * 0.52, h * 0.1, 0, 0, 7); ctx.fill();
  // boost flames
  if (kart.boost > 0) {
    const fl = w * (0.34 + Math.sin((opts.time || 0) * 31 + kart.id) * 0.08);
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ff8500';
      ctx.beginPath();
      ctx.moveTo(x + side * w * 0.2 - w * 0.09, yBottom - h * 0.16);
      ctx.lineTo(x + side * w * 0.2 + w * 0.09, yBottom - h * 0.16);
      ctx.lineTo(x + side * w * 0.2, yBottom - h * 0.16 + fl);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(x + side * w * 0.2 - w * 0.045, yBottom - h * 0.16);
      ctx.lineTo(x + side * w * 0.2 + w * 0.045, yBottom - h * 0.16);
      ctx.lineTo(x + side * w * 0.2, yBottom - h * 0.16 + fl * 0.62);
      ctx.closePath(); ctx.fill();
    }
  }
  // wheels
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#1b1e2e';
    roundRect(ctx, x + side * w * 0.5 - w * 0.13, yBottom - h * 0.42, w * 0.26, h * 0.42, w * 0.09); ctx.fill();
    ctx.fillStyle = '#e8e6df';
    ctx.beginPath(); ctx.arc(x + side * w * 0.5, yBottom - h * 0.2, w * 0.07, 0, 7); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x + side * w * 0.5, yBottom - h * 0.2, w * 0.038, 0, 7); ctx.fill();
  }
  // body shell
  ctx.fillStyle = kart.dark;
  roundRect(ctx, x - w * 0.46, yBottom - h * 0.52, w * 0.92, h * 0.4, w * 0.14); ctx.fill();
  ctx.fillStyle = kart.color;
  roundRect(ctx, x - w * 0.46, yBottom - h * 0.62, w * 0.92, h * 0.42, w * 0.16); ctx.fill();
  // rear wing + stripe, tucked behind the seat
  ctx.fillStyle = kart.dark;
  roundRect(ctx, x - w * 0.44, yBottom - h * 0.74, w * 0.88, h * 0.09, w * 0.04); ctx.fill();
  ctx.fillRect(x - w * 0.05, yBottom - h * 0.67, w * 0.1, h * 0.12);
  ctx.fillStyle = '#fff7e6';
  ctx.fillRect(x - w * 0.44, yBottom - h * 0.74, w * 0.88, h * 0.03);
  // exhausts
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#8d99ae';
    ctx.beginPath(); ctx.arc(x + side * w * 0.2, yBottom - h * 0.17, w * 0.065, 0, 7); ctx.fill();
    ctx.fillStyle = '#2b2d42';
    ctx.beginPath(); ctx.arc(x + side * w * 0.2, yBottom - h * 0.17, w * 0.04, 0, 7); ctx.fill();
  }
  // seat + driver
  ctx.fillStyle = '#26324f';
  roundRect(ctx, x - w * 0.24, yBottom - h * 0.86, w * 0.48, h * 0.34, w * 0.12); ctx.fill();
  ctx.fillStyle = kart.dark;
  roundRect(ctx, x - w * 0.17, yBottom - h * 0.84, w * 0.34, h * 0.3, w * 0.1); ctx.fill();
  // arms
  ctx.strokeStyle = kart.dark; ctx.lineWidth = Math.max(3, w * 0.07); ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(x + side * w * 0.14, yBottom - h * 0.78);
    ctx.lineTo(x + side * w * 0.34, yBottom - h * 0.58);
    ctx.stroke();
  }
  // helmet with firefly antenna lantern
  const hy = yBottom - h * 0.98;
  ctx.strokeStyle = '#26324f'; ctx.lineWidth = Math.max(2, w * 0.03);
  ctx.beginPath(); ctx.moveTo(x, hy - w * 0.16); ctx.quadraticCurveTo(x + w * 0.16, hy - w * 0.34, x + w * 0.26, hy - w * 0.3); ctx.stroke();
  ctx.fillStyle = 'rgba(255,209,102,0.35)';
  ctx.beginPath(); ctx.arc(x + w * 0.28, hy - w * 0.29, w * 0.13, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(x + w * 0.28, hy - w * 0.29, w * 0.065, 0, 7); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(x, hy, w * 0.19, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,247,230,0.85)';
  ctx.beginPath(); ctx.arc(x - w * 0.07, hy - w * 0.08, w * 0.04, 0, 7); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.fillRect(x - w * 0.19, hy + w * 0.1, w * 0.38, w * 0.07);
  // name plate
  ctx.fillStyle = '#fff7e6';
  roundRect(ctx, x - w * 0.17, yBottom - h * 0.44, w * 0.34, h * 0.17, w * 0.05); ctx.fill();
  if (w > 70) text(ctx, kart.isPlayer ? 'YOU' : kart.name, x, yBottom - h * 0.355, Math.max(11, w * 0.11), '#14213d', 'center');
  if (kart.bumpFlash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.55, kart.bumpFlash * 2) + ')';
    roundRect(ctx, x - w * 0.52, yBottom - h * 1.05, w * 1.04, h * 1.05, w * 0.18); ctx.fill();
  }
  ctx.restore();
  // bubble shield
  if (kart.shield > 0) {
    ctx.strokeStyle = 'rgba(46,196,182,0.95)'; ctx.lineWidth = Math.max(3, w * 0.035);
    ctx.fillStyle = 'rgba(46,196,182,0.16)';
    ctx.beginPath(); ctx.ellipse(x, yBottom - h * 0.52, w * 0.62, h * 0.66, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(x - w * 0.34, yBottom - h * 0.92, w * 0.06, 0, 7); ctx.fill();
  }
  // rival name tag
  if (!kart.isPlayer && w > 46 && opts.tag !== false) {
    const label = kart.name;
    ctx.font = '900 ' + Math.max(12, Math.min(20, w * 0.14)) + 'px "Trebuchet MS", Verdana, sans-serif';
    const tw = ctx.measureText(label).width + 18;
    ctx.fillStyle = 'rgba(16,24,52,0.82)';
    roundRect(ctx, x - tw / 2, yBottom - h * 1.32, tw, 26, 13); ctx.fill();
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x - tw / 2 + 13, yBottom - h * 1.32 + 13, 6, 0, 7); ctx.fill();
    text(ctx, label, x + 7, yBottom - h * 1.32 + 13, Math.max(12, Math.min(20, w * 0.14)), '#fff7e6', 'center');
  }
}

function drawItemBox(ctx, x, y, s, time, seed) {
  const bob = Math.sin(time * 2.6 + seed) * 70 * s;
  const w = 450 * s, h = 450 * s;
  const top = y - h - 210 * s + bob;
  ctx.fillStyle = 'rgba(8,12,30,0.3)';
  ctx.beginPath(); ctx.ellipse(x, y, w * 0.42, h * 0.12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,209,102,0.3)';
  ctx.beginPath(); ctx.arc(x, top + h / 2, w * 0.72, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, x - w / 2, top, w, h, w * 0.18); ctx.fill();
  ctx.strokeStyle = '#b51f4d'; ctx.lineWidth = Math.max(2, 44 * s);
  roundRect(ctx, x - w / 2, top, w, h, w * 0.18); ctx.stroke();
  ctx.fillStyle = '#ef476f';
  ctx.beginPath(); ctx.arc(x, top + h / 2, w * 0.2, 0, 7); ctx.fill();
  text(ctx, '?', x, top + h / 2 + 2, Math.max(14, w * 0.42), '#fff7e6', 'center');
}

function drawOil(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(24,22,48,0.88)';
  ctx.beginPath(); ctx.ellipse(x, y, 560 * s, 150 * s, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(155,93,229,0.55)';
  ctx.beginPath(); ctx.ellipse(x - 150 * s, y - 24 * s, 210 * s, 52 * s, -0.2, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(46,196,182,0.5)';
  ctx.beginPath(); ctx.ellipse(x + 190 * s, y + 18 * s, 150 * s, 40 * s, 0.15, 0, 7); ctx.fill();
}

function drawSpark(ctx, x, y, s, time) {
  const r = 260 * s * (1 + Math.sin(time * 14) * 0.15);
  ctx.fillStyle = 'rgba(239,71,111,0.35)';
  ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, 7); ctx.fill();
  ctx.fillStyle = '#ef476f';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + time * 4;
    const rr = i % 2 === 0 ? r : r * 0.45;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff7e6';
  ctx.beginPath(); ctx.arc(x, y, r * 0.34, 0, 7); ctx.fill();
}

// ---- sky + road ------------------------------------------------------------

function drawSky(ctx, state) {
  // Banded dusk sky: flat poster colours, kind to screenshot file sizes.
  const bands = ['#23255e', '#37306e', '#54397f', '#7b4b94', '#a8558a', '#d1667a', '#ef7d6b', '#f49a63', '#f4a261'];
  const bandH = Math.ceil(H / bands.length);
  bands.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, i * bandH, W, bandH + 1);
  });
  // low sun with harbor glow
  ctx.fillStyle = 'rgba(255,209,102,0.3)';
  ctx.beginPath(); ctx.arc(W * 0.64, H * 0.4, 118, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(W * 0.64, H * 0.4, 66, 0, 7); ctx.fill();
  // clouds drifting with the curves
  ctx.fillStyle = 'rgba(255,214,196,0.85)';
  const off = (state.skyOffset * 30) % 420;
  for (let i = -1; i < 5; i++) {
    const cx = i * 360 - off + (i % 2) * 90;
    const cy = 74 + (Math.abs(i) % 3) * 52;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 104, 26, 0, 0, 7);
    ctx.ellipse(cx + 62, cy - 16, 72, 22, 0, 0, 7);
    ctx.ellipse(cx - 70, cy - 8, 62, 18, 0, 0, 7);
    ctx.fill();
  }
  // distant lighthouse + hills silhouette
  const hillOff = (state.hillOffset * 55) % 640;
  ctx.fillStyle = '#3d3566';
  ctx.beginPath();
  ctx.moveTo(0, H * 0.56);
  for (let x = 0; x <= W; x += 80) {
    ctx.lineTo(x, H * 0.56 - 54 - Math.sin((x + hillOff) * 0.008) * 44 - Math.cos((x + hillOff) * 0.003) * 26);
  }
  ctx.lineTo(W, H * 0.62); ctx.lineTo(0, H * 0.62);
  ctx.closePath(); ctx.fill();
  const lx = W * 0.745 - (state.hillOffset * 12 % 120);
  ctx.fillStyle = '#fff7e6';
  ctx.fillRect(lx, H * 0.34, 26, 118);
  ctx.fillStyle = '#ef476f';
  ctx.fillRect(lx, H * 0.34 + 28, 26, 22);
  ctx.fillRect(lx, H * 0.34 + 72, 26, 22);
  ctx.fillRect(lx - 5, H * 0.34 - 18, 36, 18);
  ctx.fillStyle = 'rgba(255,209,102,0.5)';
  ctx.beginPath();
  ctx.moveTo(lx + 13, H * 0.34 - 8);
  ctx.lineTo(lx - 190, H * 0.34 + 42);
  ctx.lineTo(lx - 190, H * 0.34 + 92);
  ctx.closePath(); ctx.fill();
  // fireflies
  ctx.fillStyle = '#ffe29a';
  for (let i = 0; i < 26; i++) {
    const fx = (i * 173 + Math.sin(state.time * 0.7 + i) * 26 + W) % W;
    const fy = 120 + ((i * 97) % 330) + Math.cos(state.time * 0.9 + i * 2) * 12;
    ctx.globalAlpha = 0.35 + 0.3 * Math.sin(state.time * 2.4 + i * 1.7);
    ctx.beginPath(); ctx.arc(fx, fy, 3, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawGantry(ctx, seg, time) {
  const p = seg.p1;
  const s = p.screen.scale * W / 2;
  const y = p.screen.y;
  const leftX = p.screen.x - s * ROAD_W * 1.28;
  const rightX = p.screen.x + s * ROAD_W * 1.28;
  const postH = 2400 * s;
  if (postH < 24) return;
  ctx.fillStyle = '#26324f';
  ctx.fillRect(leftX - 70 * s, y - postH, 140 * s, postH);
  ctx.fillRect(rightX - 70 * s, y - postH, 140 * s, postH);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(leftX, y - postH, 120 * s, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(rightX, y - postH, 120 * s, 0, 7); ctx.fill();
  const bw = rightX - leftX, bh = Math.max(30, 560 * s);
  const by = y - postH - bh * 0.25;
  ctx.fillStyle = '#14213d';
  roundRect(ctx, leftX, by, bw, bh, bh * 0.22); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = Math.max(2, 34 * s);
  roundRect(ctx, leftX, by, bw, bh, bh * 0.22); ctx.stroke();
  // checker strip
  const cells = 16, cw = bw / cells;
  for (let i = 0; i < cells; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#fff7e6' : '#14213d';
    ctx.fillRect(leftX + i * cw, by + bh - bh * 0.24, cw, bh * 0.24);
  }
  if (bh > 44) text(ctx, '★ LANTERN BAY ★ FINISH ★', (leftX + rightX) / 2, by + bh * 0.36, Math.min(52, bh * 0.44), '#ffd166', 'center');
  void time;
}

function drawRoad(ctx, state, track) {
  const player = state.player;
  // Menu/countdown use a pulled-back grid camera so all eight karts on the
  // starting grid are in frame; racing uses the chase camera.
  const gridCam = state.phase === 'menu' || state.phase === 'countdown';
  const camBack = gridCam ? 3150 : 0;
  const camOffset = gridCam ? 0 : player.offset;
  const position = wrapZ(track, player.total - camBack);
  const baseSeg = segmentAt(track, position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(track, position + PLAYER_Z);
  const playerPct = ((position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.round(Math.pow(n / DRAW_DIST, 2) * 0.5 * 12) / 12;
    seg.clip = maxY;
    const camZ = position - (seg.looped ? track.trackLength : 0);
    project(seg.p1, camOffset * ROAD_W - x, playerY + CAM_H, camZ);
    project(seg.p2, camOffset * ROAD_W - x - dx, playerY + CAM_H, camZ);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    // ground: harbor grass alternating with sandy shore bands
    ctx.fillStyle = seg.alt ? '#2a9d7a' : '#248a6b';
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    ctx.fillStyle = seg.alt ? '#e9c46a' : '#dfba5c';
    polygon(ctx, p1.x - p1.w * 1.32, p1.y, p1.x + p1.w * 1.32, p1.y, p2.x + p2.w * 1.32, p2.y, p2.x - p2.w * 1.32, p2.y, ctx.fillStyle);
    // rumble strips
    const r1 = p1.w / 7, r2 = p2.w / 7;
    const rumble = seg.alt ? '#ef476f' : '#fff7e6';
    polygon(ctx, p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, rumble);
    polygon(ctx, p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, rumble);
    // asphalt
    polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, seg.alt ? '#3d405b' : '#434766');
    // start/finish checker line
    if (seg.index === 0) {
      const cells = 10;
      for (let i = 0; i < cells; i++) {
        const a = -1 + (i / cells) * 2, b = -1 + ((i + 1) / cells) * 2;
        polygon(ctx,
          p1.x + a * p1.w, p1.y, p1.x + b * p1.w, p1.y,
          p2.x + b * p2.w, p2.y, p2.x + a * p2.w, p2.y,
          i % 2 === 0 ? '#fff7e6' : '#14213d');
      }
    } else if (seg.alt) {
      const l1 = p1.w / 42, l2 = p2.w / 42;
      for (const lane of [-0.36, 0.36]) {
        polygon(ctx,
          p1.x + lane * p1.w - l1, p1.y, p1.x + lane * p1.w + l1, p1.y,
          p2.x + lane * p2.w + l2, p2.y, p2.x + lane * p2.w - l2, p2.y, '#ffe29a');
      }
    }
    if (seg.fog > 0.03) {
      ctx.fillStyle = 'rgba(244,162,97,' + seg.fog + ')';
      ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    }
    drawn.push(seg);
    maxY = p1.y;
  }

  // Things standing on the road, far to near.
  const things = [];
  const relSeg = (total) => {
    const delta = total - (player.total - camBack);
    if (delta < -500 || delta > DRAW_DIST * SEG_LEN) return null;
    const seg = segmentAt(track, wrapZ(track, total));
    if (!drawn.includes(seg)) return null;
    return { seg, delta };
  };
  for (const kart of state.karts) {
    if (kart.isPlayer && !gridCam) continue;
    const at = relSeg(kart.total);
    if (at) things.push({ kind: 'kart', kart, ...at });
  }
  for (const oil of state.oils) {
    const at = relSeg(oil.total);
    if (at) things.push({ kind: 'oil', oil, ...at });
  }
  for (const spark of state.sparks) {
    const at = relSeg(spark.total);
    if (at) things.push({ kind: 'spark', spark, ...at });
  }
  things.sort((a, b) => b.delta - a.delta);

  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    const p1 = seg.p1.screen;
    const s = seg.p1.screen.scale * W / 2;
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
    for (const spr of seg.sprites) {
      const sx = p1.x + s * spr.offset * ROAD_W;
      if (sx > -500 && sx < W + 500) drawSprite(ctx, spr.kind, sx, p1.y, s, state.time, seg.index);
    }
    if (seg.index === 0) drawGantry(ctx, seg, state.time);
    for (const box of seg.boxes) {
      if (!box.active) continue;
      drawItemBox(ctx, p1.x + s * box.offset * ROAD_W, p1.y, s, state.time, seg.index + box.offset * 4);
    }
    for (const thing of things) {
      if (thing.seg !== seg) continue;
      if (thing.kind === 'oil') {
        drawOil(ctx, p1.x + s * thing.oil.offset * ROAD_W, p1.y, s);
      } else if (thing.kind === 'spark') {
        drawSpark(ctx, p1.x + s * thing.spark.offset * ROAD_W, p1.y - 620 * s, s, state.time);
      } else {
        const kart = thing.kart;
        const kw = clamp(s * 780, 8, 430);
        const kx = p1.x + s * kart.offset * ROAD_W;
        drawKart(ctx, kx, p1.y, kw, kart, {
          tilt: kart.steerVis,
          time: state.time,
          spinAngle: kart.spin > 0 ? (1.25 - kart.spin) * 9 : 0,
        });
      }
    }
    ctx.restore();
  }
  return playerSeg;
}

// ---- HUD -------------------------------------------------------------------

function drawMinimap(ctx, state, track, minimap) {
  const x = 18, y = 134, w = 176, h = 176;
  panel(ctx, x, y, w, h);
  text(ctx, 'TRACK', x + w / 2, y + 20, 17, '#ffd166', 'center');
  const px = (p) => x + 18 + p.x * (w - 36);
  const py = (p) => y + 40 + p.y * (h - 58);
  ctx.strokeStyle = '#fff7e6'; ctx.lineWidth = 9; ctx.lineJoin = 'round';
  ctx.beginPath();
  minimap.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#3d405b'; ctx.lineWidth = 5;
  ctx.beginPath();
  minimap.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p), py(p)); else ctx.lineTo(px(p), py(p)); });
  ctx.closePath(); ctx.stroke();
  // finish tick
  const f = minimap[0];
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(px(f) - 7, py(f) - 3, 14, 6);
  for (const kart of state.karts) {
    const idx = Math.floor(wrapZ(track, kart.total) / SEG_LEN) % minimap.length;
    const p = minimap[idx];
    ctx.fillStyle = kart.color;
    ctx.strokeStyle = kart.isPlayer ? '#ffffff' : '#14213d';
    ctx.lineWidth = kart.isPlayer ? 3 : 2;
    ctx.beginPath(); ctx.arc(px(p), py(p), kart.isPlayer ? 8 : 6, 0, 7); ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, state) {
  const order = standings(state.karts);
  const x = 1006, y = 16, w = 256, h = 58 + order.length * 27;
  panel(ctx, x, y, w, h);
  text(ctx, 'POS', x + 18, y + 30, 20, '#ffd166');
  text(ctx, ordinal(state.position) + ' / 8', x + w - 16, y + 30, 34, '#ffffff', 'right');
  order.forEach((kart, i) => {
    const ry = y + 66 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.3)';
      roundRect(ctx, x + 8, ry - 12, w - 16, 24, 8); ctx.fill();
    }
    text(ctx, String(i + 1), x + 24, ry, 18, '#ffd166', 'center');
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x + 52, ry, 8, 0, 7); ctx.fill();
    text(ctx, kart.name, x + 70, ry, 18, kart.isPlayer ? '#ffd166' : '#fff7e6');
    if (kart.finished) text(ctx, 'FIN', x + w - 16, ry, 15, '#2ec4b6', 'right');
  });
}

function drawItemSlot(ctx, state) {
  const x = 18, y = 648, w = 266, h = 134;
  const item = state.player.item ? ITEMS[state.player.item] : null;
  panel(ctx, x, y, w, h, item ? 'rgba(90,44,20,0.9)' : 'rgba(16,24,52,0.82)');
  text(ctx, 'ITEM  [SPACE]', x + w / 2, y + 22, 17, '#ffd166', 'center');
  if (item) {
    ctx.fillStyle = item.color;
    roundRect(ctx, x + 18, y + 42, 74, 74, 16); ctx.fill();
    ctx.strokeStyle = '#fff7e6'; ctx.lineWidth = 3;
    roundRect(ctx, x + 18, y + 42, 74, 74, 16); ctx.stroke();
    text(ctx, item.icon, x + 55, y + 80, 44, '#14213d', 'center');
    text(ctx, item.label, x + 104, y + 64, 19, '#ffffff');
    text(ctx, item.blurb, x + 104, y + 92, 14, '#ffe29a', 'left', 700);
  } else {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    roundRect(ctx, x + 18, y + 42, 74, 74, 16); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, '?', x + 55, y + 80, 44, '#ffd166', 'center');
    text(ctx, 'NO ITEM', x + 104, y + 64, 19, '#ffffff');
    text(ctx, 'Hit a glowing box!', x + 104, y + 92, 14, '#ffe29a', 'left', 700);
  }
}

function drawSpeed(ctx, state) {
  const cx = 1148, cy = 682, r = 84;
  ctx.fillStyle = 'rgba(16,24,52,0.85)';
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
  const pct = clamp(Math.abs(state.player.speed) / state.maxSpeed, 0, 1.3);
  ctx.strokeStyle = state.player.boost > 0 ? '#ff8500' : '#2ec4b6';
  ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.arc(cx, cy, r - 16, Math.PI * 0.78, Math.PI * 0.78 + pct * Math.PI * 1.44); ctx.stroke();
  const kmh = Math.round(Math.abs(state.player.speed) / state.maxSpeed * 148);
  text(ctx, String(kmh), cx, cy - 12, 46, '#ffffff', 'center');
  text(ctx, 'km/h', cx, cy + 26, 18, '#ffd166', 'center');
  if (state.player.boost > 0) text(ctx, 'BOOST!', cx, cy + 52, 18, '#ff8500', 'center');
}

function drawTrophy(ctx, cx, cy, s) {
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(cx - 52 * s, cy - 70 * s);
  ctx.lineTo(cx + 52 * s, cy - 70 * s);
  ctx.lineTo(cx + 38 * s, cy + 6 * s);
  ctx.quadraticCurveTo(cx, cy + 34 * s, cx - 38 * s, cy + 6 * s);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#c98f1b'; ctx.lineWidth = 9 * s;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + side * 62 * s, cy - 42 * s, 24 * s, side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5, side < 0 ? Math.PI * 1.5 : Math.PI * 0.5, side > 0);
    ctx.stroke();
  }
  ctx.fillStyle = '#c98f1b';
  ctx.fillRect(cx - 9 * s, cy + 26 * s, 18 * s, 34 * s);
  ctx.fillRect(cx - 38 * s, cy + 58 * s, 76 * s, 14 * s);
  ctx.fillStyle = '#ef476f';
  ctx.beginPath(); ctx.arc(cx, cy - 34 * s, 15 * s, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff7e6';
  ctx.beginPath(); ctx.arc(cx - 24 * s, cy - 54 * s, 8 * s, 0, 7); ctx.fill();
}

function drawHud(ctx, state, track, minimap) {
  // lap + time
  panel(ctx, 18, 16, 212, 106);
  text(ctx, 'LAP', 38, 40, 20, '#ffd166');
  text(ctx, state.lap + ' / ' + TOTAL_LAPS, 212, 42, 40, '#ffffff', 'right');
  text(ctx, 'TIME  ' + formatTime(state.raceTime), 38, 76, 18, '#ffe29a');
  if (state.bestLap) text(ctx, 'BEST LAP  ' + formatTime(state.bestLap), 38, 100, 15, '#2ec4b6');
  drawMinimap(ctx, state, track, minimap);
  if (state.phase !== 'finish') drawStandings(ctx, state);
  drawItemSlot(ctx, state);
  drawSpeed(ctx, state);
  // drift charge
  if (state.driftCharge > 0.04) {
    const w = 238, bx = 812;
    panel(ctx, bx, 720, w, 40);
    ctx.fillStyle = state.driftCharge > 0.65 ? '#ff8500' : '#2ec4b6';
    roundRect(ctx, bx + 8, 740, (w - 16) * clamp(state.driftCharge, 0, 1), 13, 7); ctx.fill();
    text(ctx, 'DRIFT BOOST', bx + w / 2, 732, 15, '#ffd166', 'center');
  }
  // centre banner (lap calls, position changes, item popups)
  if (state.banner && state.bannerT > 0) {
    ctx.globalAlpha = clamp(state.bannerT, 0, 1);
    text(ctx, state.banner, W / 2, 148, 54, '#ffd166', 'center');
    ctx.globalAlpha = 1;
  }
  if (state.popup && state.popupT > 0) {
    ctx.globalAlpha = clamp(state.popupT, 0, 1);
    panel(ctx, W / 2 - 320, 196, 640, 56, 'rgba(90,44,20,0.94)');
    text(ctx, state.popup, W / 2, 224, 29, '#ffffff', 'center');
    ctx.globalAlpha = 1;
  }
  if (state.wrongWay) {
    panel(ctx, W / 2 - 170, 268, 340, 58, 'rgba(150,24,48,0.92)');
    text(ctx, '⚠ WRONG WAY!', W / 2, 297, 32, '#ffffff', 'center');
  }
  if (state.offRoad && state.phase === 'race') {
    text(ctx, 'SAND! Back on the road!', W / 2, 640, 24, '#ffe29a', 'center');
  }
}

function drawTitle(ctx, state) {
  panel(ctx, W / 2 - 372, 16, 744, 96, 'rgba(16,24,52,0.9)');
  text(ctx, '🏮 LANTERN BAY GRAND PRIX 🏮', W / 2, 52, 41, '#ffd166', 'center');
  text(ctx, '8 firefly karts · 3 laps · lantern items · finish first!', W / 2, 90, 20, '#fff7e6', 'center', 700);
  void state;
}

function drawCountdown(ctx, state) {
  const n = Math.ceil(state.countdown);
  const label = state.countdown > 0.15 ? String(clamp(n, 1, 3)) : 'GO!';
  // Badge low over the foreground road so the grid and gantry stay clear.
  ctx.fillStyle = 'rgba(16,24,52,0.85)';
  ctx.beginPath(); ctx.arc(W / 2, 676, 60, 0, 7); ctx.fill();
  ctx.strokeStyle = label === 'GO!' ? '#2ec4b6' : '#ffd166'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.arc(W / 2, 676, 60, 0, 7); ctx.stroke();
  text(ctx, label, W / 2, 678, label === 'GO!' ? 50 : 74, label === 'GO!' ? '#2ec4b6' : '#ffd166', 'center');
  // start lights flanking the countdown badge
  for (let i = 0; i < 3; i++) {
    const lit = state.countdown <= 3 - i;
    for (const side of [-1, 1]) {
      ctx.fillStyle = lit ? (label === 'GO!' ? '#2ec4b6' : '#ef476f') : '#33415e';
      ctx.beginPath(); ctx.arc(W / 2 + side * (102 + i * 52), 676, 20, 0, 7); ctx.fill();
      ctx.strokeStyle = '#14213d'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(W / 2 + side * (102 + i * 52), 676, 20, 0, 7); ctx.stroke();
    }
  }
}

function drawFinish(ctx, state) {
  const order = standings(state.karts);
  const place = order.indexOf(state.player) + 1;
  text(ctx, '🏁 FINISH — ' + ordinal(place) + ' PLACE! 🏁', W / 2, 64, 58, '#ffd166', 'center');
  const x = 842, y = 118, w = 404, h = 492;
  panel(ctx, x, y, w, h, 'rgba(16,24,52,0.92)');
  drawTrophy(ctx, x + w / 2, y + 104, 1.05);
  text(ctx, place === 1 ? 'CHAMPION OF LANTERN BAY!' : 'GREAT RACE, ' + ordinal(place) + '!', x + w / 2, y + 204, 24, '#ffd166', 'center');
  text(ctx, 'Your time  ' + formatTime(state.player.finishTime || state.raceTime), x + w / 2, y + 238, 21, '#fff7e6', 'center', 700);
  order.forEach((kart, i) => {
    const ry = y + 278 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(255,209,102,0.32)';
      roundRect(ctx, x + 14, ry - 12, w - 28, 24, 8); ctx.fill();
    }
    text(ctx, ordinal(i + 1), x + 58, ry, 18, '#ffd166', 'right');
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(x + 82, ry, 8, 0, 7); ctx.fill();
    text(ctx, kart.name, x + 100, ry, 19, kart.isPlayer ? '#ffd166' : '#fff7e6');
    text(ctx, kart.finished ? formatTime(kart.finishTime) : 'racing…', x + w - 22, ry, 16, '#ffe29a', 'right', 700);
  });
}

function drawMenu(ctx, state) {
  drawTitle(ctx, state);
  panel(ctx, W / 2 - 380, 556, 760, 118, 'rgba(16,24,52,0.9)');
  text(ctx, 'Arrows / WASD drive · Shift drift for boost · Space uses item', W / 2, 592, 23, '#ffffff', 'center', 700);
  text(ctx, 'Grab glowing lantern boxes: boost, shield, oil slick, homing spark', W / 2, 628, 21, '#ffe29a', 'center', 700);
  text(ctx, 'Beat Mira, Cobb, Juniper, Otto, Pip, Sable and Wren over 3 laps!', W / 2, 660, 20, '#2ec4b6', 'center', 700);
}

export function makeRenderer(canvas, track, minimap) {
  const ctx = canvas.getContext('2d');
  return {
    draw(state) {
      ctx.save();
      if (state.shake > 0) {
        ctx.translate((Math.random() - 0.5) * state.shake * 14, (Math.random() - 0.5) * state.shake * 10);
      }
      drawSky(ctx, state);
      const playerSeg = drawRoad(ctx, state, track);
      // speed lines while boosting
      if (state.player.boost > 0 && state.phase === 'race') {
        ctx.strokeStyle = 'rgba(255,247,230,0.4)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2 + state.time * 2;
          const r1 = 330 + (i % 3) * 60, r2 = r1 + 64;
          ctx.beginPath();
          ctx.moveTo(W / 2 + Math.cos(a) * r1, 430 + Math.sin(a) * r1 * 0.62);
          ctx.lineTo(W / 2 + Math.cos(a) * r2, 430 + Math.sin(a) * r2 * 0.62);
          ctx.stroke();
        }
      }
      // screen-space particles (drift sparks, confetti, pickup burst)
      for (const p of state.particles) {
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = p.color;
        if (p.rect) ctx.fillRect(p.x, p.y, p.size, p.size * 0.55);
        else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      // The player's kart, big at the bottom centre (chase camera only;
      // the grid camera already drew it in formation with the field).
      if (state.phase !== 'menu' && state.phase !== 'countdown') {
        const bounce = Math.abs(state.player.speed) > 400 ? Math.sin(state.time * 26) * 2.2 : 0;
        const pw = state.phase === 'finish' ? 300 : 330;
        drawKart(ctx, W / 2 + state.player.steerVis * 26, H - 64 + bounce, pw, state.player, {
          tilt: state.player.steerVis,
          time: state.time,
          spinAngle: state.player.spin > 0 ? (1.25 - state.player.spin) * 9 : 0,
        });
      }
      ctx.restore();

      drawHud(ctx, state, track, minimap);
      if (state.phase === 'menu') drawMenu(ctx, state);
      if (state.phase === 'countdown') { drawTitle(ctx, state); drawCountdown(ctx, state); }
      if (state.phase === 'paused') {
        ctx.fillStyle = 'rgba(10,16,38,0.55)';
        ctx.fillRect(0, 0, W, H);
        text(ctx, '❚❚ PAUSED', W / 2, 340, 72, '#ffd166', 'center');
        text(ctx, 'Press P to keep racing', W / 2, 410, 28, '#fff7e6', 'center', 700);
      }
      if (state.phase === 'finish') drawFinish(ctx, state);
      void playerSeg;
      void lapOf;
    },
  };
}
