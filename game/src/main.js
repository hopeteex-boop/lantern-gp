// main.js — Lantern GP game loop: title, countdown, race, results.
// Keyboard + mouse (click buttons / hold to accelerate), WebAudio bleeps,
// drift sparks and boost trails. ?shot=start|play|end|title stages a scene
// for the entry screenshots; ?seed= fixes the item rolls there.

import { CENTERLINE, SAMPLES, TOTAL_LAPS } from './track.js';
import { makeKarts, driveKart, aiInput, bumpKarts } from './karts.js';
import { makeItemBoxes, useItem, stepItems } from './items.js';
import { drawWorld, drawHud, drawTitle, drawCountdown, drawResults } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const state = {
  phase: 'title',           // title | countdown | race | results
  karts: makeKarts(),
  boxes: makeItemBoxes(),
  hazards: [],
  particles: [],
  positions: new Map(),
  camera: { x: 1300, y: 850 },
  raceTime: 0, countdownT: 0, resultsT: 0,
  banner: '', bannerT: 0,
  time: 0,
};

const keys = {};
let mouseDown = false;
addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  ensureAudio();
  if (state.phase === 'title' && (e.code === 'Enter' || e.code === 'Space')) startCountdown();
  else if (state.phase === 'results' && e.code === 'KeyR') resetToTitle();
  else if (state.phase === 'race' && e.code === 'Space') firePlayerItem();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('mousedown', () => {
  mouseDown = true; ensureAudio();
  if (state.phase === 'title') startCountdown();
  else if (state.phase === 'results') resetToTitle();
});
addEventListener('mouseup', () => { mouseDown = false; });

// ---- tiny WebAudio bleeps ---------------------------------------------------
let audio = null;
function ensureAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  if (audio && audio.state === 'suspended') audio.resume();
}
function beep(freq, dur = 0.12, type = 'square', gain = 0.05) {
  if (!audio) return;
  const osc = audio.createOscillator(), g = audio.createGain();
  osc.type = type; osc.frequency.value = freq;
  g.gain.setValueAtTime(gain, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  osc.connect(g).connect(audio.destination);
  osc.start(); osc.stop(audio.currentTime + dur);
}

// ---- race flow ---------------------------------------------------------------
function resetRace() {
  state.karts = makeKarts();
  state.boxes = makeItemBoxes();
  state.hazards = [];
  state.particles = [];
  state.raceTime = 0;
  state.banner = ''; state.bannerT = 0;
  updatePositions();
  snapCamera();
}
function resetToTitle() { resetRace(); state.phase = 'title'; }
function startCountdown() {
  resetRace();
  state.phase = 'countdown';
  state.countdownT = 3.6;
}
function firePlayerItem() {
  const player = state.karts[0];
  const used = useItem(player, state.hazards);
  if (used) { beep(880, 0.1); burst(player.x, player.y, '#ffd23f', 10); }
}
function showBanner(text, seconds = 1.8) { state.banner = text; state.bannerT = seconds; }

function updatePositions() {
  const order = [...state.karts].sort((a, b) => b.progress - a.progress);
  state.positions = new Map(order.map((k, i) => [k.id, i + 1]));
}

function snapCamera() {
  const p = state.karts[0];
  state.camera.x = clamp(p.x, 640, 2600 - 640);
  state.camera.y = clamp(p.y, 400, 1700 - 400);
}
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function burst(x, y, colour, n, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, s = speed * (0.35 + Math.random());
    state.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      r: 2.5 + Math.random() * 3.5, colour,
      life: 0.55, maxLife: 0.55,
    });
  }
}

function playerInput() {
  return {
    throttle: !!(keys.ArrowUp || keys.KeyW || mouseDown),
    brake: !!(keys.ArrowDown || keys.KeyS),
    steer: (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0),
    drift: !!(keys.ShiftLeft || keys.ShiftRight),
  };
}

function stepRace(dt) {
  state.raceTime += dt;
  const player = state.karts[0];
  for (const k of state.karts) {
    if (k.finished) { // victory lap cruise
      const input = aiInput(k, k.progress, state.time);
      k.pace = 0.55;
      driveKart(k, input, dt);
      continue;
    }
    if (k.isPlayer) {
      const lapBefore = k.lap;
      driveKart(k, playerInput(), dt);
      if (k.lap === 2 && lapBefore === 1) { showBanner('LAP 2'); beep(660, 0.15); }
      if (k.lap === TOTAL_LAPS && lapBefore === TOTAL_LAPS - 1) { showBanner('FINAL LAP!'); beep(990, 0.2); }
    } else {
      const input = aiInput(k, player.progress, state.time);
      k.pace = input.pace;
      driveKart(k, input, dt);
      // AI uses items on a timer: boost/shield at once, hazards when chased.
      k.itemTimer -= dt;
      if (k.item && k.itemTimer <= 0) {
        useItem(k, state.hazards);
        k.itemTimer = 2.5 + Math.random() * 4;
      }
    }
    if (k.lap > TOTAL_LAPS && !k.finished) {
      k.finished = true;
      k.finishTime = state.raceTime;
      if (k.isPlayer) {
        showBanner('FINISH!', 2.4);
        beep(784, 0.18); setTimeout(() => beep(1047, 0.3), 160);
        state.resultsT = 1.6;
      }
    }
    // Drift sparks + boost trail.
    if (k.driftDir !== 0 && Math.random() < 0.75) {
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 22, y: k.y - Math.sin(k.angle) * 22,
        vx: -k.vx * 0.25, vy: -k.vy * 0.25, r: 3.4,
        colour: k.driftT > 0.85 ? '#7ee0c2' : '#ffd23f', life: 0.4, maxLife: 0.4,
      });
    }
    if (k.boostT > 0 && Math.random() < 0.85) {
      state.particles.push({
        x: k.x - Math.cos(k.angle) * 30, y: k.y - Math.sin(k.angle) * 30,
        vx: -k.vx * 0.35, vy: -k.vy * 0.35, r: 5,
        colour: '#ff8c42', life: 0.35, maxLife: 0.35,
      });
    }
  }
  bumpKarts(state.karts);
  updatePositions();
  for (const ev of stepItems(state.karts, state.boxes, state.hazards, state.positions, dt)) {
    if (ev.type === 'pickup') {
      burst(ev.kart.x, ev.kart.y, '#ffd23f', 8, 90);
      if (ev.kart.isPlayer) beep(1175, 0.1);
    } else if (ev.type === 'spin') {
      burst(ev.kart.x, ev.kart.y, '#e2483d', 16);
      if (ev.kart.isPlayer) { showBanner(ev.kind === 'chili' ? 'CHILI BOMB!' : 'SOY SLICK!'); beep(196, 0.3, 'sawtooth'); }
    } else if (ev.type === 'shieldBlock') {
      burst(ev.kart.x, ev.kart.y, '#7ee0c2', 14);
      if (ev.kart.isPlayer) { showBanner('SHIELD BLOCKED IT!'); beep(523, 0.15); }
    } else if (ev.type === 'pad' && ev.kart.isPlayer) beep(740, 0.09);
  }
  if (player.finished) {
    state.resultsT -= dt;
    if (state.resultsT <= 0) state.phase = 'results';
  }
}

function stepParticles(dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

function stepCamera(dt) {
  const p = state.karts[0];
  const lookX = p.x + p.vx * 0.32, lookY = p.y + p.vy * 0.32;
  const tx = clamp(lookX, 640, 2600 - 640);
  const ty = clamp(lookY, 400, 1700 - 400);
  const ease = Math.min(1, dt * 4.2);
  state.camera.x += (tx - state.camera.x) * ease;
  state.camera.y += (ty - state.camera.y) * ease;
}

// ---- screenshot staging --------------------------------------------------------
function stageShot(name) {
  resetRace();
  const place = (k, sample, lane, speed) => {
    const p = CENTERLINE[((sample % SAMPLES) + SAMPLES) % SAMPLES];
    const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
    k.x = p.x + nx * lane; k.y = p.y + ny * lane;
    k.angle = p.angle;
    k.vx = Math.cos(p.angle) * speed; k.vy = Math.sin(p.angle) * speed;
    k.sample = ((sample % SAMPLES) + SAMPLES) % SAMPLES;
    k.speed = speed;
    k.lap = 3; k.crossedHalf = true;
    k.progress = (k.lap - 1) * SAMPLES + k.sample;
  };
  if (name === 'title') {
    state.phase = 'title';
    state.karts.forEach((k, i) => place(k, -13 - Math.floor(i / 2) * 11, i % 2 ? 44 : -44, 0));
    snapCamera();
    state.camera.x = clamp(state.camera.x + 130, 640, 1960);
  } else if (name === 'start') {
    state.phase = 'countdown';
    state.countdownT = 2.4; // shows "2" over the grid
    snapCamera();
    state.camera.y = clamp(state.camera.y + 60, 400, 1300);
  } else if (name === 'play') {
    state.phase = 'race';
    state.raceTime = 41.6;
    // Pack mid-race on lap 2, player boosting through the item row.
    const spots = [[208, 0, 452], [201, -52, 338], [194, 48, 326], [216, 34, 342],
      [188, -40, 315], [222, -28, 346], [182, 55, 308], [228, 10, 350]];
    state.karts.forEach((k, i) => place(k, ...spots[i]));
    const player = state.karts[0];
    player.boostT = 1.1; player.item = 'chili'; player.shieldT = 0;
    state.karts[1].item = 'lantern';
    state.karts[3].shieldT = 5;
    state.hazards.push({ kind: 'chili', x: state.karts[2].x + 90, y: state.karts[2].y + 30, r: 24, owner: 4, armT: 0, life: 20 });
    state.hazards.push({ kind: 'soy', x: state.karts[4].x - 70, y: state.karts[4].y - 60, r: 34, owner: 6, armT: 0, life: 16 });
    showBanner('LAP 3', 2);
    snapCamera();
    for (let i = 0; i < 26; i++) stepParticles(0.016), burstTrailOnce();
  } else if (name === 'end') {
    state.phase = 'results';
    state.raceTime = 76.4;
    const times = [76.4, 78.1, 79.6, 81.3, 83.0, 85.2, 87.5, 90.1];
    state.karts.forEach((k, i) => {
      place(k, 16 - i * 5, i % 2 ? 44 : -44, 300 - i * 14);
      k.lap = 6; k.finished = true; k.finishTime = times[i];
      k.progress = 5 * SAMPLES + k.sample;
    });
    snapCamera();
  }
  updatePositions();
}
function burstTrailOnce() {
  const p = state.karts[0];
  state.particles.push({
    x: p.x - Math.cos(p.angle) * 32, y: p.y - Math.sin(p.angle) * 32,
    vx: -p.vx * 0.3 + (Math.random() - 0.5) * 60,
    vy: -p.vy * 0.3 + (Math.random() - 0.5) * 60,
    r: 5.5, colour: '#ff8c42', life: 0.5, maxLife: 0.5,
  });
}

// ---- main loop -------------------------------------------------------------------
if (shot) stageShot(shot); else resetRace();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  if (state.bannerT > 0) state.bannerT -= dt;

  if (!shot) {
    if (state.phase === 'countdown') {
      const before = Math.ceil(state.countdownT - 0.6);
      state.countdownT -= dt;
      const after = Math.ceil(state.countdownT - 0.6);
      if (after !== before && after >= 0) beep(after === 0 ? 1047 : 587, after === 0 ? 0.35 : 0.15);
      if (state.countdownT <= 0) { state.phase = 'race'; showBanner('GO!', 0.9); }
      stepCamera(dt);
    } else if (state.phase === 'race') {
      stepRace(dt);
      stepCamera(dt);
    } else if (state.phase === 'title') {
      // Slow pan over the market behind the title.
      state.camera.x = 1300 + Math.sin(state.time * 0.07) * 520;
      state.camera.y = 850 + Math.cos(state.time * 0.05) * 300;
    }
    stepParticles(dt);
  }

  drawWorld(ctx, state, state.time);
  if (state.phase === 'race' || state.phase === 'countdown') drawHud(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state, state.time);
  if (state.phase === 'countdown') {
    const n = Math.ceil(state.countdownT - 0.6);
    if (n >= 0) drawCountdown(ctx, n);
  }
  if (state.phase === 'results') drawResults(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
