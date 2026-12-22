// main.js — Lantern Bay Grand Prix race state and game loop: countdown,
// player driving with drift boost, AI field, item boxes, laps that cannot
// be cheated by reversing, standings, finish and restart.

import { buildTrack, minimapPoints, segmentAt, wrapZ, lapOf, SEG_LEN, TOTAL_LAPS } from './track.js';
import { makeKarts, driveAI, standings, positionOf, spinKart } from './karts.js';
import { ITEMS, drawItem, useItem } from './items.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { makeRenderer } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const track = buildTrack();
const minimap = minimapPoints(track);
const renderer = makeRenderer(canvas, track, minimap);
const audio = makeAudio();
const MAX_SPEED = SEG_LEN * 60;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const state = {
  phase: 'menu',           // menu | countdown | race | paused | finish
  karts: makeKarts(),
  oils: [],
  sparks: [],
  particles: [],
  time: 0,
  raceTime: 0,
  countdown: 0,
  lastCount: 4,
  lap: 1,
  bestLap: 0,
  lapStart: 0,
  position: 5,
  banner: '',
  bannerT: 0,
  popup: '',
  popupT: 0,
  driftCharge: 0,
  drifting: false,
  offRoad: false,
  wrongWay: false,
  shake: 0,
  skyOffset: 0,
  hillOffset: 0,
  maxSpeed: MAX_SPEED,
  shot: null,
  bumpCooldown: 0,
};
state.player = state.karts[0];

const btnStart = document.getElementById('btn-start');
const btnPause = document.getElementById('btn-pause');
const btnMute = document.getElementById('btn-mute');
const btnRestart = document.getElementById('btn-restart');
const buttons = document.getElementById('buttons');
const hint = document.getElementById('hint');

function refreshButtons() {
  const inRace = state.phase === 'race' || state.phase === 'countdown' || state.phase === 'paused';
  btnStart.classList.toggle('hidden', inRace);
  btnStart.textContent = state.phase === 'finish' ? '↻ RACE AGAIN' : '▶ START RACE';
  btnPause.textContent = state.phase === 'paused' ? '▶ Resume' : '❚❚ Pause';
  btnMute.textContent = audio.muted ? '✕ Sound off' : '♪ Sound on';
  buttons.classList.toggle('hidden', !!state.shot && state.phase !== 'finish');
  if (state.shot && state.phase === 'finish') {
    btnPause.classList.add('hidden');
    btnMute.classList.add('hidden');
    btnRestart.classList.add('hidden');
    btnStart.classList.remove('hidden');
  }
  hint.classList.toggle('hidden', !!state.shot);
}

function resetRace() {
  state.karts = makeKarts();
  state.player = state.karts[0];
  state.oils = [];
  state.sparks = [];
  state.particles = [];
  state.raceTime = 0;
  state.lap = 1;
  state.bestLap = 0;
  state.lapStart = 0;
  state.position = 5;
  state.banner = '';
  state.popup = '';
  state.driftCharge = 0;
  state.drifting = false;
  state.wrongWay = false;
  state.shake = 0;
  for (const seg of track.segments) {
    for (const box of seg.boxes) { box.active = true; box.respawn = 0; }
  }
}

function startRace() {
  audio.unlock();
  resetRace();
  state.phase = 'countdown';
  state.countdown = 3.45;
  state.lastCount = 4;
  refreshButtons();
}

function showBanner(msg, seconds = 2.2) {
  state.banner = msg;
  state.bannerT = seconds;
}
function showPopup(msg, seconds = 2.4) {
  state.popup = msg;
  state.popupT = seconds;
}

function burst(x, y, colors, n = 16) {
  for (let i = 0; i < n; i++) {
    state.particles.push({
      x, y,
      vx: (Math.random() - 0.5) * 340,
      vy: -Math.random() * 260 - 40,
      life: 0.8 + Math.random() * 0.4,
      size: 3 + Math.random() * 5,
      color: colors[i % colors.length],
      rect: Math.random() < 0.4,
      gravity: 420,
    });
  }
}

const input = makeInput(canvas, {
  onItem() {
    audio.unlock();
    if (state.phase !== 'race' || !state.player.item) return;
    const key = state.player.item;
    const msg = useItem(state, state.player);
    if (msg) showPopup(msg);
    if (key === 'boost') audio.boost();
    else if (key === 'shield') audio.shield();
    else if (key === 'oil') audio.oil();
    else if (key === 'spark') audio.spark();
  },
  onPause() {
    if (state.phase === 'race') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'race';
    refreshButtons();
  },
  onMute() { audio.toggleMute(); refreshButtons(); },
  onRestart() { if (state.phase !== 'menu') startRace(); },
  onStart() { if (state.phase === 'menu' || state.phase === 'finish') startRace(); },
  onCanvasTap() {
    audio.unlock();
    if (state.phase === 'menu' || state.phase === 'finish') startRace();
  },
});

btnStart.addEventListener('click', startRace);
btnRestart.addEventListener('click', startRace);
btnPause.addEventListener('click', () => {
  if (state.phase === 'race') state.phase = 'paused';
  else if (state.phase === 'paused') state.phase = 'race';
  refreshButtons();
});
btnMute.addEventListener('click', () => { audio.unlock(); audio.toggleMute(); refreshButtons(); });

// ---- per-frame updates -----------------------------------------------------

function updateCountdown(dt) {
  state.countdown -= dt;
  const n = Math.ceil(state.countdown);
  if (n !== state.lastCount && n >= 1 && n <= 3) {
    state.lastCount = n;
    audio.countBeep(false);
  }
  // Drivers rev on the grid; nobody moves until GO.
  state.player.steerVis = input.steerAxis() * 0.5;
  if (state.countdown <= 0) {
    state.phase = 'race';
    audio.countBeep(true);
    showBanner('GO! GO! GO!', 1.6);
    refreshButtons();
  }
}

function updatePlayer(dt) {
  const p = state.player;
  const seg = segmentAt(track, wrapZ(track, p.total));
  const speedPct = Math.abs(p.speed) / MAX_SPEED;
  const steer = input.steerAxis();
  p.steerVis += (steer - p.steerVis) * Math.min(1, dt * 10);

  if (p.boost > 0) p.boost -= dt;
  if (p.shield > 0) p.shield -= dt;
  if (p.bumpFlash > 0) p.bumpFlash -= dt;

  if (p.spin > 0) {
    p.spin -= dt;
    p.speed = Math.max(0, p.speed - MAX_SPEED * 1.5 * dt);
    p.total += p.speed * dt;
    state.driftCharge = 0;
    return;
  }

  // Drift: hold Shift while steering at speed, release for a boost burst.
  const wantDrift = input.drift && steer !== 0 && p.speed > MAX_SPEED * 0.42;
  if (wantDrift) {
    state.drifting = true;
    state.driftCharge = clamp(state.driftCharge + dt * 0.75, 0, 1);
    p.speed -= MAX_SPEED * 0.1 * dt;
    if (Math.random() < 0.75) {
      state.particles.push({
        x: 640 - steer * 120 + (Math.random() - 0.5) * 130,
        y: 742 + Math.random() * 22,
        vx: -steer * 190, vy: -60 - Math.random() * 90,
        life: 0.45, size: 3 + Math.random() * 4,
        color: state.driftCharge > 0.65 ? '#ff8500' : '#2ec4b6',
        rect: false, gravity: 260,
      });
    }
  } else {
    if (state.drifting && state.driftCharge > 0.32) {
      p.boost = Math.max(p.boost, state.driftCharge * 1.7);
      showPopup('DRIFT BOOST!', 1.2);
      audio.boost();
    }
    state.drifting = false;
    state.driftCharge = Math.max(0, state.driftCharge - dt * 2.4);
  }

  const steerRate = dt * (1.55 + speedPct * 0.9) * (state.drifting ? 1.5 : 1);
  p.offset += steer * steerRate * clamp(speedPct * 1.6, 0.25, 1);
  // Centrifugal push throws you wide in fast bends.
  p.offset -= dt * 2 * speedPct * seg.curve * 0.028 * speedPct * 10 * 0.1;
  p.offset = clamp(p.offset, -2.15, 2.15);

  const topSpeed = p.boost > 0 ? MAX_SPEED * 1.3 : MAX_SPEED;
  if (input.up || input.mouseDown) {
    p.speed += MAX_SPEED * (p.boost > 0 ? 0.85 : 0.52) * dt;
  } else if (input.down) {
    p.speed -= MAX_SPEED * (p.speed > 0 ? 1.15 : 0.4) * dt;
  } else {
    p.speed -= MAX_SPEED * 0.16 * dt;
    if (p.boost > 0) p.speed += MAX_SPEED * 0.55 * dt;
  }
  state.offRoad = Math.abs(p.offset) > 1.02;
  if (state.offRoad && p.speed > MAX_SPEED * 0.3) {
    p.speed -= MAX_SPEED * 0.85 * dt;
    state.shake = Math.max(state.shake, 0.35);
  }
  p.speed = clamp(p.speed, -MAX_SPEED * 0.22, topSpeed);
  if (!input.down && p.speed < 0) p.speed = Math.min(0, p.speed + MAX_SPEED * 0.5 * dt);

  const prevTotal = p.total;
  p.total += p.speed * dt;
  state.wrongWay = p.speed < -MAX_SPEED * 0.05 && p.total > 0;

  // Lap counting from total distance travelled: reversing subtracts, so
  // backing over the line can never invent a lap. Quarter checkpoints
  // must be passed in order before the finish counts.
  const checkpoints = clamp(Math.floor(p.total / (track.trackLength / 4)), 0, TOTAL_LAPS * 4 - 1);
  const newLap = lapOf(p.total, track.trackLength);
  if (newLap > state.lap && prevTotal > 0) {
    const lapTime = state.raceTime - state.lapStart;
    if (!state.bestLap || lapTime < state.bestLap) state.bestLap = lapTime;
    state.lapStart = state.raceTime;
    state.lap = newLap;
    if (newLap === TOTAL_LAPS) { showBanner('🏁 FINAL LAP!'); audio.lap(true); }
    else { showBanner('LAP ' + newLap); audio.lap(false); }
  }
  if (!p.finished && p.total >= TOTAL_LAPS * track.trackLength && checkpoints >= TOTAL_LAPS * 4 - 1) {
    finishPlayer();
  }
}

function finishPlayer() {
  const p = state.player;
  p.finished = true;
  p.finishTime = state.raceTime;
  state.phase = 'finish';
  audio.fanfare();
  burst(430, 260, ['#ffd166', '#ef476f', '#2ec4b6', '#fff7e6'], 46);
  burst(850, 200, ['#ffd166', '#9b5de5', '#2ec4b6'], 36);
  refreshButtons();
}

function updateField(dt) {
  for (const kart of state.karts) {
    if (kart.isPlayer) continue;
    if (kart.bumpFlash > 0) kart.bumpFlash -= dt;
    const seg = segmentAt(track, wrapZ(track, kart.total));
    driveAI(kart, dt, {
      curve: seg.curve,
      playerTotal: state.player.total,
      maxSpeed: MAX_SPEED,
      time: state.time,
    });
    if (!kart.finished && kart.total >= TOTAL_LAPS * track.trackLength) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
    }
  }
  // Kart-to-kart bumps: nobody drives through anybody.
  state.bumpCooldown -= dt;
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i], b = state.karts[j];
      const dz = a.total - b.total;
      const dx = a.offset - b.offset;
      if (Math.abs(dz) < 430 && Math.abs(dx) < 0.44) {
        const push = (dx >= 0 ? 1 : -1) * dt * 1.7;
        a.offset = clamp(a.offset + push, -1.5, 1.5);
        b.offset = clamp(b.offset - push, -1.5, 1.5);
        const slower = Math.min(a.speed, b.speed);
        if (a.speed > slower + 900) a.speed = slower + 900;
        if (b.speed > slower + 900) b.speed = slower + 900;
        a.bumpFlash = b.bumpFlash = 0.22;
        if ((a.isPlayer || b.isPlayer) && state.bumpCooldown <= 0) {
          state.bumpCooldown = 0.45;
          state.shake = Math.max(state.shake, 0.7);
          audio.bump();
          burst(640, 680, ['#fff7e6', '#ffd166'], 12);
        }
      }
    }
  }
}

function updateItems(dt) {
  for (const seg of track.segments) {
    for (const box of seg.boxes) {
      if (!box.active) {
        box.respawn -= dt;
        if (box.respawn <= 0) box.active = true;
      }
    }
  }
  // Pickups: drive through a glowing lantern box.
  for (const kart of state.karts) {
    if (kart.item || kart.spin > 0) continue;
    const seg = segmentAt(track, wrapZ(track, kart.total));
    for (const box of seg.boxes) {
      if (box.active && Math.abs(kart.offset - box.offset) < 0.36 && kart.speed > 600) {
        box.active = false;
        box.respawn = 6;
        kart.item = drawItem(positionOf(state.karts, kart), state.karts.length);
        kart.itemTimer = 1 + Math.random() * 2.5;
        if (kart.isPlayer) {
          showPopup('+ ' + ITEMS[kart.item].label + ' — SPACE TO USE!');
          audio.pickup();
          burst(640, 620, ['#ffd166', '#ef476f', '#fff7e6'], 20);
        }
        break;
      }
    }
  }
  // Oil slicks spin whoever crosses them (the dropper is safe briefly).
  state.oils = state.oils.filter((oil) => {
    oil.age += dt;
    if (oil.age > 28) return false;
    for (const kart of state.karts) {
      if (kart.id === oil.owner && oil.age < 1.6) continue;
      if (Math.abs(kart.total - oil.total) < 300 && Math.abs(kart.offset - oil.offset) < 0.4 && kart.speed > 1500) {
        const spun = spinKart(kart);
        if (kart.isPlayer) {
          showPopup(spun ? 'OIL! YOU SPIN OUT!' : 'SHIELD BLOCKED THE OIL!');
          if (spun) audio.spin();
        } else if (oil.owner === 0) {
          showPopup(kart.name + ' HIT YOUR OIL!');
        }
        return false;
      }
    }
    return true;
  });
  // Homing sparks chase the kart ahead of whoever fired them.
  state.sparks = state.sparks.filter((spark) => {
    spark.total += spark.speed * dt;
    const target = state.karts.find((k) => k.id === spark.targetId);
    if (!target || target.finished) return spark.total < state.player.total + 16000;
    spark.offset += clamp(target.offset - spark.offset, -dt * 2.2, dt * 2.2);
    if (spark.total >= target.total - 260) {
      const spun = spinKart(target);
      if (target.isPlayer) {
        showPopup(spun ? 'SPARK HIT — YOU SPIN!' : 'SHIELD BLOCKED THE SPARK!');
        if (spun) audio.spin();
      } else if (spark.owner === 0) {
        showPopup(spun ? 'SPARK HIT ' + target.name + '!' : target.name + ' BLOCKED IT!');
        burst(640, 430, ['#ef476f', '#ffd166'], 18);
      }
      return false;
    }
    return spark.total < target.total + 4000;
  });
}

function update(dt) {
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;
  if (state.popupT > 0) state.popupT -= dt;
  state.shake = Math.max(0, state.shake - dt * 2.2);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.gravity || 0) * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);

  if (state.phase === 'countdown') updateCountdown(dt);
  if (state.phase === 'race' || state.phase === 'finish') {
    if (state.phase === 'race') state.raceTime += dt;
    const prevPos = state.position;
    if (state.phase === 'race') updatePlayer(dt);
    else {
      // Victory cruise: keep rolling under the gantry confetti.
      state.player.speed = Math.max(MAX_SPEED * 0.35, state.player.speed - MAX_SPEED * 0.12 * dt);
      state.player.total += state.player.speed * dt;
      if (state.player.boost > 0) state.player.boost -= dt;
    }
    updateField(dt);
    updateItems(dt);
    state.position = positionOf(state.karts, state.player);
    state.lap = state.phase === 'finish' ? TOTAL_LAPS : lapOf(state.player.total, track.trackLength);
    if (state.phase === 'race' && state.position < prevPos && state.raceTime > 3) {
      showBanner('POSITION ' + state.position + (state.position === 1 ? 'st' : state.position === 2 ? 'nd' : state.position === 3 ? 'rd' : 'th') + '!', 1.5);
    }
  }
  const seg = segmentAt(track, wrapZ(track, state.player.total));
  const speedPct = Math.abs(state.player.speed) / MAX_SPEED;
  state.skyOffset += seg.curve * speedPct * dt * 0.35;
  state.hillOffset += seg.curve * speedPct * dt * 0.6;
  audio.engine(speedPct, state.phase === 'race');
  audio.updateMusic(dt, state.phase === 'race' || state.phase === 'countdown');
}

// Screenshot presets freeze a composed frame; normal play runs the loop.
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName && applyShot(state, shotName, track)) {
  state.position = positionOf(state.karts, state.player);
  state.lap = state.phase === 'finish' ? TOTAL_LAPS : lapOf(state.player.total, track.trackLength);
  refreshButtons();
  renderer.draw(state);
} else {
  refreshButtons();
  let last = performance.now();
  const frame = (now) => {
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    if (state.phase !== 'paused') update(dt);
    renderer.draw(state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

void standings;
