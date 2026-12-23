// karts.js — kart physics (drive, drift, boost, spin) and the seven AI rivals.

import { CENTERLINE, SAMPLES, ROAD_HALF, SHORTCUT, nearestSample, onRoad, gridSlot } from './track.js';

export const RACERS = [
  { name: 'YOU', colour: '#ffd23f', helmet: '#e2483d' },
  { name: 'MEI', colour: '#ff6b9d', helmet: '#ffffff' },
  { name: 'BO', colour: '#4f9dde', helmet: '#ffd23f' },
  { name: 'JUN', colour: '#2ea8a0', helmet: '#173f5f' },
  { name: 'SUKI', colour: '#b388ff', helmet: '#ff6b9d' },
  { name: 'OMAR', colour: '#ff8c42', helmet: '#2ea8a0' },
  { name: 'PIA', colour: '#7ee081', helmet: '#e2483d' },
  { name: 'REN', colour: '#f2f2f2', helmet: '#4f9dde' },
];

export function makeKarts() {
  return RACERS.map((r, i) => {
    const slot = gridSlot(i);
    return {
      ...r, id: i, isPlayer: i === 0,
      x: slot.x, y: slot.y, angle: slot.angle,
      vx: 0, vy: 0, sample: slot.sample, sampleDist: 44,
      lap: 1, progress: slot.sample - SAMPLES, // negative until first crossing
      crossedHalf: false, finished: false, finishTime: 0,
      item: null, boostT: 0, spinT: 0, shieldT: 0, driftT: 0, driftDir: 0,
      skill: i === 0 ? 1 : 0.9 + ((i * 37) % 10) / 55,   // 0.90 .. 1.06
      lane: (i % 2 === 0 ? -1 : 1) * (18 + (i * 13) % 40),
      itemTimer: 2 + i, offroad: false, speed: 0,
    };
  });
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// One physics step. input = {throttle, brake, steer (-1..1), drift}
export function driveKart(k, input, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  const forwardSpeed = k.vx * fx + k.vy * fy;
  k.speed = forwardSpeed;

  if (k.spinT > 0) {
    k.spinT -= dt;
    k.angle += dt * 11;
    k.vx *= Math.pow(0.12, dt); k.vy *= Math.pow(0.12, dt);
  } else {
    const boosting = k.boostT > 0;
    if (boosting) k.boostT -= dt;
    const pace = k.isPlayer ? 1 : (k.pace ?? k.skill);
    const maxSpeed = (k.offroad && !boosting ? 150 : 335) * pace * (boosting ? 1.45 : 1);
    const accel = (boosting ? 450 : 265) * pace;
    if (input.throttle && forwardSpeed < maxSpeed) { k.vx += fx * accel * dt; k.vy += fy * accel * dt; }
    if (input.brake) {
      if (forwardSpeed > 30) { k.vx -= fx * 520 * dt; k.vy -= fy * 520 * dt; }
      else if (forwardSpeed > -130) { k.vx -= fx * 200 * dt; k.vy -= fy * 200 * dt; }
    }
    // Steering bites harder at speed; drifting turns sharper and slides.
    const grip = Math.min(1, Math.abs(forwardSpeed) / 170);
    const drifting = input.drift && Math.abs(forwardSpeed) > 185 && input.steer !== 0;
    if (drifting) {
      if (k.driftDir === 0) k.driftDir = input.steer;
      k.driftT += dt;
      k.angle += k.driftDir * 2.55 * grip * dt * Math.sign(forwardSpeed || 1);
    } else {
      if (k.driftDir !== 0 && k.driftT > 0.85) k.boostT = Math.max(k.boostT, 0.65); // drift mini-boost
      k.driftDir = 0; k.driftT = 0;
      k.angle += input.steer * 2.15 * grip * dt * Math.sign(forwardSpeed || 1);
    }
    // Split velocity into forward / lateral; lateral decays by grip.
    const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
    const fwd = k.vx * nfx + k.vy * nfy;
    const lat = -k.vx * nfy + k.vy * nfx;
    const latKeep = Math.pow(drifting ? 0.32 : 0.012, dt);
    k.vx = nfx * fwd - nfy * lat * latKeep;
    k.vy = nfy * fwd + nfx * lat * latKeep;
    const drag = Math.pow(k.offroad ? 0.42 : 0.78, dt);
    k.vx *= drag; k.vy *= drag;
  }
  if (k.shieldT > 0) k.shieldT -= dt;

  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = Math.max(46, Math.min(2600 - 46, k.x));
  k.y = Math.max(46, Math.min(1700 - 46, k.y));

  // Shortcut crates are solid: bounce off, lose speed.
  for (const c of SHORTCUT.crates) {
    const dx = k.x - c.x, dy = k.y - c.y;
    const d = Math.hypot(dx, dy);
    if (d > 0 && d < c.r + 20) {
      k.x = c.x + (dx / d) * (c.r + 20);
      k.y = c.y + (dy / d) * (c.r + 20);
      k.vx *= 0.35; k.vy *= 0.35;
    }
  }

  // Race progress from the nearest centerline sample.
  const near = nearestSample(k.x, k.y, k.sample);
  const prev = k.sample;
  k.sample = near.index; k.sampleDist = near.dist;
  k.offroad = !onRoad(k.x, k.y, near.dist);
  if (prev > SAMPLES * 0.75 && near.index < SAMPLES * 0.25 && k.crossedHalf) {
    k.lap += 1; k.crossedHalf = false;
  } else if (prev < SAMPLES * 0.25 && near.index > SAMPLES * 0.75 && k.lap > 1) {
    k.lap -= 1;
  }
  if (near.index > SAMPLES * 0.4 && near.index < SAMPLES * 0.6) k.crossedHalf = true;
  k.progress = (k.lap - 1) * SAMPLES + near.index;
}

// AI: chase a point ahead on the centerline, lane wandering by racer,
// mild rubber-banding so the pack stays a race, not a parade.
export function aiInput(k, playerProgress, time) {
  const look = 16 + Math.abs(k.speed) / 22;
  const idx = Math.floor(k.sample + look) % SAMPLES;
  const p = CENTERLINE[idx];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  const lane = k.lane + Math.sin(time * 0.35 + k.id * 1.7) * 26;
  const tx = p.x + nx * lane, ty = p.y + ny * lane;
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = wrapAngle(want - k.angle);
  const gap = (playerProgress - k.progress) / SAMPLES; // laps behind player
  const catchUp = Math.max(0.92, Math.min(1.1, 1 + gap * 0.16));
  const cornering = Math.abs(diff) > 0.55;
  // Stuck against a crate or stall: wiggle out in reverse, alternating lock;
  // after a few seconds a marshal shove points the kart back at the road.
  const dt = Math.min(0.1, Math.max(0, time - (k.lastAiT ?? time)));
  k.lastAiT = time;
  if (Math.abs(k.speed) < 26 && k.spinT <= 0) {
    k.stuckT = (k.stuckT ?? 0) + dt;
    if (k.stuckT > 2.6) {
      k.stuckT = 0;
      k.angle = want;
      k.boostT = Math.max(k.boostT, 0.55);
    }
    const phase = Math.sin(time * 2.6 + k.id * 2.1);
    return { throttle: phase > 0.35, brake: phase <= 0.35, steer: phase > 0 ? 1 : -1, drift: false, pace: k.skill };
  }
  if (Math.abs(k.speed) > 70) k.stuckT = 0;
  return {
    throttle: !(cornering && Math.abs(k.speed) > 235 * k.skill),
    brake: Math.abs(diff) > 1.15 && Math.abs(k.speed) > 205,
    steer: Math.max(-1, Math.min(1, diff * 2.4)),
    drift: Math.abs(diff) > 0.62 && Math.abs(k.speed) > 235,
    pace: k.skill * catchUp,
  };
}

// Kart-vs-kart bumps: gentle push apart, faster kart keeps its line.
export function bumpKarts(karts) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0 && d < 46) {
        const push = (46 - d) / 2;
        const ux = dx / d, uy = dy / d;
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
        if (rel < 0) {
          a.vx += ux * rel * 0.4; a.vy += uy * rel * 0.4;
          b.vx -= ux * rel * 0.4; b.vy -= uy * rel * 0.4;
        }
      }
    }
  }
}

export { ROAD_HALF };
