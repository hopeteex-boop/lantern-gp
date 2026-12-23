// track.js — the night-market circuit: centerline, shortcut alley, stalls, lanterns.
// World is 2600 x 1700. The road is a closed Catmull-Rom loop sampled into points;
// every kart measures its race progress against the nearest sample.

export const WORLD = { w: 2600, h: 1700 };
export const ROAD_HALF = 96;          // half the road width
export const TOTAL_LAPS = 5;

// Control points, clockwise from the start straight (bottom). The tight hairpin
// at the top-right is where the market-alley shortcut cuts across.
const CONTROL = [
  [520, 1380], [1050, 1420], [1560, 1380], [2050, 1240], [2280, 980],
  [2220, 700], [1920, 560], [2050, 330], [1760, 240], [1330, 330],
  [1080, 560], [760, 470], [470, 620], [330, 920], [360, 1200],
];

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

// Sampled centerline: [{x, y, angle}] with a tangent angle per sample.
export const CENTERLINE = (() => {
  const pts = [];
  const per = 28;
  for (let i = 0; i < CONTROL.length; i++) {
    const p0 = CONTROL[(i - 1 + CONTROL.length) % CONTROL.length];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % CONTROL.length];
    const p3 = CONTROL[(i + 2) % CONTROL.length];
    for (let j = 0; j < per; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / per);
      pts.push({ x, y, angle: 0 });
    }
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    pts[i].angle = Math.atan2(b.y - a.y, b.x - a.x);
  }
  // Rotate so sample 0 sits on the start straight: the grid forms up on
  // flat road and lap counting crosses exactly at the gantry.
  return pts.slice(24).concat(pts.slice(0, 24));
})();

export const SAMPLES = CENTERLINE.length;

// The shortcut: a narrow alley between the stalls that cuts the top-right
// hairpin. Shorter, but crates and a soy-slick patch punish a sloppy line.
export const SHORTCUT = {
  a: { x: 1965, y: 545 },
  b: { x: 1810, y: 285 },
  half: 52,
  crates: [
    { x: 1925, y: 470, r: 26 }, { x: 1885, y: 405, r: 24 }, { x: 1850, y: 345, r: 22 },
  ],
};

export function distToSegment(px, py, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - a.x) * dx + (py - a.y) * dy) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = a.x + t * dx, cy = a.y + t * dy;
  return Math.hypot(px - cx, py - cy);
}

// Nearest centerline sample near a kart's last known index (window search, so
// progress can never teleport across the loop). Returns {index, dist}.
export function nearestSample(x, y, hint) {
  let best = hint, bestD = Infinity;
  // Narrow window: a wide one lets a nearby parallel stretch of track
  // ratchet progress forward sample by sample at the hairpin.
  for (let k = -8; k <= 12; k++) {
    const i = (hint + k + SAMPLES) % SAMPLES;
    const p = CENTERLINE[i];
    const d = (p.x - x) * (p.x - x) + (p.y - y) * (p.y - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return { index: best, dist: Math.sqrt(bestD) };
}

export function onRoad(x, y, sampleDist) {
  if (sampleDist <= ROAD_HALF) return true;
  return distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) <= SHORTCUT.half;
}

// Boost pads on the racing line: sample index + lane offset.
export const BOOST_PADS = [
  { sample: 46, lane: -38 }, { sample: 150, lane: 34 },
  { sample: 252, lane: -30 }, { sample: 318, lane: 36 },
].map(({ sample, lane }) => {
  const p = CENTERLINE[sample % SAMPLES];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  return { x: p.x + nx * lane, y: p.y + ny * lane, angle: p.angle, r: 34 };
});

// Item-box rows across the road at four points of the lap.
export const ITEM_ROWS = [90, 196, 292, 330].map((sample) => {
  const p = CENTERLINE[sample % SAMPLES];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  return [-56, 0, 56].map((lane) => ({ x: p.x + nx * lane, y: p.y + ny * lane }));
}).flat();

// Market stalls: deterministic scatter kept clear of the road, each with a
// striped awning colour. Drawn as little night-market booths with warm light.
export const STALLS = (() => {
  const stalls = [];
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const awnings = ['#e2483d', '#f2a541', '#2ea8a0', '#7c5cd6', '#e86aa8', '#4f9dde'];
  let guard = 0;
  while (stalls.length < 90 && guard++ < 4000) {
    const x = 90 + rand() * (WORLD.w - 180);
    const y = 90 + rand() * (WORLD.h - 180);
    let clear = true;
    for (let i = 0; i < SAMPLES; i += 4) {
      const p = CENTERLINE[i];
      if ((p.x - x) ** 2 + (p.y - y) ** 2 < 215 ** 2) { clear = false; break; }
    }
    if (clear && distToSegment(x, y, SHORTCUT.a, SHORTCUT.b) < 150) clear = false;
    if (clear) for (const o of stalls) {
      if ((o.x - x) ** 2 + (o.y - y) ** 2 < 108 ** 2) { clear = false; break; }
    }
    if (!clear) continue;
    stalls.push({
      x, y, w: 74 + rand() * 46, h: 52 + rand() * 30,
      rot: Math.floor(rand() * 4) * Math.PI / 2 + (rand() - 0.5) * 0.24,
      awning: awnings[Math.floor(rand() * awnings.length)],
    });
  }
  return stalls;
})();

// Lantern strings along both road edges, every few samples.
export const LANTERNS = (() => {
  const out = [];
  const colours = ['#ffb347', '#ff6b5e', '#ffe08a', '#7ee0c2'];
  for (let i = 0; i < SAMPLES; i += 7) {
    const p = CENTERLINE[i];
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    for (const side of [-1, 1]) {
      out.push({
        x: p.x + nx * side * (ROAD_HALF + 26),
        y: p.y + ny * side * (ROAD_HALF + 26),
        colour: colours[(i / 7 + (side > 0 ? 2 : 0)) % colours.length],
      });
    }
  }
  return out;
})();

// Start grid: 8 slots in two columns behind the start line (sample 0 area).
export function gridSlot(i) {
  const sample = (SAMPLES - 13 - Math.floor(i / 2) * 11) % SAMPLES;
  const back = CENTERLINE[sample];
  const nx = -Math.sin(back.angle), ny = Math.cos(back.angle);
  const lane = i % 2 === 0 ? -44 : 44;
  return { x: back.x + nx * lane, y: back.y + ny * lane, angle: back.angle, sample };
}
