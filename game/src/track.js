// track.js — the Lantern Bay harbor circuit: segment road with curves and
// hills, roadside scenery, lantern item-box rows, and minimap geometry.

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // half-width of the road in world units
export const DRAW_DIST = 72;         // segments drawn ahead of the camera
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // projection depth (field of view)
export const PLAYER_Z = CAM_H * CAM_DEPTH;
export const TOTAL_LAPS = 3;

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const lastY = (segs) => (segs.length === 0 ? 0 : segs[segs.length - 1].p2.world.y);

function addSegment(segs, curve, y) {
  const n = segs.length;
  segs.push({
    index: n,
    curve,
    p1: { world: { y: lastY(segs), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    boxes: [],
    cars: [],
    clip: 0,
    looped: false,
    fog: 0,
    alt: Math.floor(n / RUMBLE) % 2 === 0,
  });
}

function addRoad(segs, enter, hold, leave, curve, dy) {
  const startY = lastY(segs);
  const endY = startY + dy * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segs, easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  for (let n = 0; n < hold; n++) addSegment(segs, curve, easeInOut(startY, endY, (enter + n) / total));
  for (let n = 0; n < leave; n++) addSegment(segs, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
}

// Deterministic scenery so every run (and every screenshot) looks the same.
function scatterScenery(segs) {
  const kinds = ['lantern', 'pine', 'lantern', 'crate', 'pine', 'banner', 'lantern', 'rock'];
  for (let i = 0; i < segs.length; i++) {
    const seg = segs[i];
    if (i % 4 === 0) seg.sprites.push({ kind: 'lantern', offset: -1.55 });
    if (i % 4 === 2) seg.sprites.push({ kind: 'lantern', offset: 1.55 });
    if (i % 7 === 3) seg.sprites.push({ kind: kinds[i % kinds.length], offset: i % 14 < 7 ? -2.6 : 2.6 });
    if (i % 11 === 5) seg.sprites.push({ kind: 'pine', offset: i % 22 < 11 ? 3.4 : -3.4 });
    if (i % 17 === 8) seg.sprites.push({ kind: 'banner', offset: i % 34 < 17 ? -2.1 : 2.1 });
  }
  // Grandstand + crates around the start/finish straight.
  for (let i = 0; i < 10; i++) {
    segs[i].sprites.push({ kind: 'stand', offset: -3.1 });
    segs[(segs.length - 6 + i) % segs.length].sprites.push({ kind: 'stand', offset: 3.1 });
  }
}

// Lantern item boxes: rows of three across the road, first row just past
// the start gantry so the grid shot shows what you pick up.
function placeItemBoxes(segs) {
  const rows = [10, 52, 96, 140, 184, 228, 268];
  for (const at of rows) {
    if (at >= segs.length) continue;
    for (const offset of [-0.62, 0, 0.62]) {
      segs[at].boxes.push({ offset, active: true, respawn: 0, row: at });
    }
  }
}

export function buildTrack() {
  const segs = [];
  addRoad(segs, 18, 18, 18, 0, 0);        // start straight under the gantry
  addRoad(segs, 22, 22, 22, 2.2, 6);      // sweeping right up the hill
  addRoad(segs, 16, 16, 16, -3.4, -4);    // left dip toward the water
  addRoad(segs, 24, 24, 24, 4.6, 10);     // lighthouse climb, tight right
  addRoad(segs, 18, 18, 18, -2.0, -12);   // downhill left, boost country
  addRoad(segs, 20, 20, 20, 3.2, 4);      // harbor S-bend right
  addRoad(segs, 20, 20, 20, -4.8, -2);    // hairpin left past the crates
  addRoad(segs, 16, 16, 16, 1.6, -2);     // gentle right onto the straight
  // Close the loop: ease the height back to the start line's level.
  const drop = -lastY(segs) / SEG_LEN;
  addRoad(segs, 14, 14, 14, 0, drop);
  scatterScenery(segs);
  placeItemBoxes(segs);
  const trackLength = segs.length * SEG_LEN;
  return { segments: segs, trackLength };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEG_LEN) % n;
  return track.segments[(idx + n) % n];
}

export function wrapZ(track, z) {
  const L = track.trackLength;
  return ((z % L) + L) % L;
}

// Stylised harbor-circuit outline for the minimap: one point per segment,
// progress around the loop is progress around the lap. The wobbled radius
// gives the bay its bends — lighthouse climb, hairpin and harbor straight.
export function minimapPoints(track) {
  const n = track.segments.length;
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = 0.37 + 0.09 * Math.sin(3 * t + 1.1) + 0.045 * Math.cos(5 * t);
    pts.push({
      x: 0.5 + Math.cos(t) * r * 1.08,
      y: 0.52 + Math.sin(t) * r * 0.94,
    });
  }
  return pts;
}

export function lapOf(total, trackLength) {
  if (total < 0) return 1;
  return clamp(Math.floor(total / trackLength) + 1, 1, TOTAL_LAPS);
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return m + ':' + rest.toFixed(1).padStart(4, '0');
}
