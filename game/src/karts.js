// karts.js — the eight Lantern Bay racers: names, colours, grid slots and
// the AI drivers who steer, drift, grab items and rubber-band gently.

export const RACERS = [
  { name: 'YOU',   color: '#ffd166', dark: '#c98f1b', helmet: '#ef476f', skill: 1.0 },
  { name: 'MIRA',  color: '#ef476f', dark: '#b51f4d', helmet: '#ffd166', skill: 0.985 },
  { name: 'COBB',  color: '#2ec4b6', dark: '#178f83', helmet: '#14213d', skill: 0.972 },
  { name: 'JUNIPER', color: '#7bc950', dark: '#4c8a2a', helmet: '#fff3b0', skill: 0.965 },
  { name: 'OTTO',  color: '#4361ee', dark: '#2b3fa8', helmet: '#f4a261', skill: 0.958 },
  { name: 'PIP',   color: '#f4845f', dark: '#c25a36', helmet: '#2ec4b6', skill: 0.95 },
  { name: 'SABLE', color: '#9b5de5', dark: '#6d34b8', helmet: '#f1fa8c', skill: 0.943 },
  { name: 'WREN',  color: '#00bbf9', dark: '#0077a8', helmet: '#ef476f', skill: 0.936 },
];

// Grid order front-to-back; the player starts 5th with rivals to chase.
const GRID_ORDER = [1, 2, 3, 4, 0, 5, 6, 7];

export function makeKarts() {
  return RACERS.map((r, i) => {
    const slot = GRID_ORDER.indexOf(i);
    const row = Math.floor(slot / 4);
    return {
      id: i,
      name: r.name,
      color: r.color,
      dark: r.dark,
      helmet: r.helmet,
      skill: r.skill,
      isPlayer: i === 0,
      total: -420 - row * 980,                 // distance behind the line
      // Two rows of four, staggered so all eight karts read on the grid.
      offset: [-0.5, 0, 0.5, 1.02, -0.75, -0.25, 0.25, 0.72][slot],
      speed: 0,
      steerVis: 0,
      spin: 0,                                  // seconds of spin-out left
      boost: 0,
      shield: 0,
      item: null,
      itemTimer: 0,
      finished: false,
      finishTime: 0,
      wobble: i * 1.7,
      bumpFlash: 0,
    };
  });
}

export function standings(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}

export function positionOf(karts, kart) {
  return standings(karts).indexOf(kart) + 1;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// One AI driver step. `env` carries track facts main.js measured for us.
export function driveAI(kart, dt, env) {
  const { curve, playerTotal, maxSpeed, time } = env;
  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.speed = Math.max(0, kart.speed - maxSpeed * 1.6 * dt);
    kart.total += kart.speed * dt;
    return;
  }
  // Gentle rubber-banding keeps the pack honest but beatable.
  const gap = kart.total - playerTotal;
  let target = maxSpeed * kart.skill;
  if (gap < -9000) target *= 1.045;
  else if (gap > 9000) target *= 0.955;
  target *= 1 - Math.min(0.34, Math.abs(curve) * 0.055);   // brake for bends
  if (kart.boost > 0) { kart.boost -= dt; target = maxSpeed * 1.28; }
  if (kart.shield > 0) kart.shield -= dt;
  const accel = kart.speed < target ? maxSpeed * 0.42 : maxSpeed * 0.9;
  kart.speed += clamp(target - kart.speed, -accel * dt, accel * dt);
  // Racing line: lean into the bend, wander a little, dodge the edges.
  const line = clamp(-curve * 0.14 + Math.sin(time * 0.5 + kart.wobble) * 0.28, -0.78, 0.78);
  kart.offset += clamp(line - kart.offset, -dt * 0.9, dt * 0.9);
  kart.steerVis = clamp((line - kart.offset) * 2.2, -1, 1);
  kart.total += kart.speed * dt;
  // AI uses held items after a beat, mostly for boost or shield.
  if (kart.item) {
    kart.itemTimer -= dt;
    if (kart.itemTimer <= 0) {
      if (kart.item === 'boost') kart.boost = 1.6;
      if (kart.item === 'shield') kart.shield = 4;
      kart.item = null;
    }
  }
}

export function spinKart(kart) {
  if (kart.shield > 0) { kart.shield = 0; return false; }
  kart.spin = 1.25;
  kart.speed *= 0.25;
  return true;
}
