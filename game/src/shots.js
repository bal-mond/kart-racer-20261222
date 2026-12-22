// shots.js — deterministic screenshot presets (?shot=grid|race|item|finish).
// Each arranges a real race state — grid, mid-race drift, item moment and
// finish — so screenshots are honest renders of the game's own code.

function burst(state, cx, cy, colors, n, spread = 180) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x: cx + Math.sin(i * 2.39) * spread,
      y: cy + Math.cos(i * 1.71) * spread * 0.45,
      vx: Math.sin(i * 3.1) * 60,
      vy: -40 - (i % 5) * 22,
      life: 0.85,
      size: 4 + (i % 4) * 2,
      color: colors[i % colors.length],
      rect: i % 3 === 0,
      gravity: 130,
    });
  }
}

function place(state, deltas) {
  // deltas: map of kart id -> [distance from player, road offset]
  for (const kart of state.karts) {
    const d = deltas[kart.id];
    if (!d) continue;
    kart.total = state.player.total + d[0];
    kart.offset = d[1];
    kart.speed = state.maxSpeed * 0.82;
  }
}

export function applyShot(state, name, track) {
  const L = track.trackLength;
  state.shot = name;
  state.particles = [];
  state.banner = '';
  state.popup = '';
  if (name === 'grid') {
    state.phase = 'countdown';
    state.countdown = 2.55;
    state.raceTime = 0;
    state.player.item = null;
    return true;
  }
  if (name === 'race') {
    state.phase = 'race';
    state.player.total = L + 129 * 200;      // lap 2, left dip, boxes ahead
    state.player.offset = 0.18;
    state.player.speed = state.maxSpeed * 1.02;
    state.player.boost = 1.4;
    state.player.item = 'spark';
    state.player.steerVis = -0.7;
    state.driftCharge = 0.82;
    state.raceTime = 74.6;
    state.bestLap = 71.2;
    state.banner = 'LAP 2';
    state.bannerT = 2;
    place(state, {
      1: [3400, 0.5], 2: [1950, -0.12], 3: [-2600, -0.2], 4: [-8200, 0.3],
      5: [-17500, -0.45], 6: [-28900, 0.15], 7: [-41000, -0.1],
    });
    burst(state, 520, 690, ['#ffd166', '#2ec4b6', '#fff7e6'], 22, 150);
    return true;
  }
  if (name === 'item') {
    state.phase = 'race';
    state.player.total = L + 88 * 200;       // item-box row just ahead
    state.player.offset = -0.12;
    state.player.speed = state.maxSpeed * 0.86;
    state.player.item = 'spark';
    state.player.shield = 4;
    state.player.steerVis = 0.35;
    state.raceTime = 96.3;
    state.bestLap = 71.2;
    state.popup = '+ HOMING SPARK — SPACE TO FIRE!';
    state.popupT = 3;
    place(state, {
      1: [6100, 0.3], 2: [4200, -0.45], 3: [2650, 0.38], 4: [-3200, 0.4],
      5: [-9800, -0.3], 6: [-21000, 0.2], 7: [-33000, -0.5],
    });
    const victim = state.karts[3];
    victim.spin = 0.85;
    victim.speed = state.maxSpeed * 0.3;
    state.oils.push({ total: state.player.total + 2150, offset: 0.38, owner: 0, age: 3 });
    burst(state, 640, 610, ['#ef476f', '#ffd166', '#2ec4b6'], 18, 170);
    return true;
  }
  if (name === 'finish') {
    state.phase = 'finish';
    state.player.total = 3 * L - 3400;       // crossing under the gantry
    state.player.offset = -0.08;
    state.player.speed = state.maxSpeed * 0.94;
    state.player.boost = 0.9;
    state.player.item = null;
    state.player.finished = true;
    state.player.finishTime = 218.4;
    state.raceTime = 218.4;
    state.bestLap = 70.8;
    place(state, {
      1: [3880, 0.3], 2: [3720, -0.55], 3: [-1500, 0.25], 4: [-4600, -0.35],
      5: [-11200, 0.1], 6: [-19800, -0.2], 7: [-30500, 0.45],
    });
    const times = { 1: 219.6, 2: 220.9, 3: 224.1, 4: 228.7 };
    for (const kart of state.karts) {
      if (times[kart.id]) { kart.finished = true; kart.finishTime = times[kart.id]; }
    }
    burst(state, 430, 240, ['#ffd166', '#ef476f', '#2ec4b6', '#fff7e6'], 26, 280);
    burst(state, 720, 190, ['#ffd166', '#9b5de5', '#2ec4b6'], 18, 220);
    return true;
  }
  return false;
}
