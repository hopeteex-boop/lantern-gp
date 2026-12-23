// render.js — all drawing: night-market track, karts, items, HUD, minimap,
// title / countdown / results screens. Canvas 2D, no assets.

import { CENTERLINE, SAMPLES, ROAD_HALF, SHORTCUT, STALLS, LANTERNS, BOOST_PADS, WORLD } from './track.js';
import { ITEMS } from './items.js';

const VIEW_W = 1280, VIEW_H = 800;

function roadPath(ctx) {
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
}

export function drawWorld(ctx, state, time) {
  const cam = state.camera;
  ctx.save();
  ctx.translate(VIEW_W / 2 - cam.x, VIEW_H / 2 - cam.y);

  // Ground: deep night-market indigo with a subtle plaza grid.
  ctx.fillStyle = '#211a4d';
  ctx.fillRect(cam.x - VIEW_W / 2 - 40, cam.y - VIEW_H / 2 - 40, VIEW_W + 80, VIEW_H + 80);
  ctx.strokeStyle = 'rgba(255,255,255,0.045)';
  ctx.lineWidth = 2;
  for (let x = Math.floor((cam.x - VIEW_W / 2) / 130) * 130; x < cam.x + VIEW_W / 2 + 130; x += 130) {
    ctx.beginPath(); ctx.moveTo(x, cam.y - VIEW_H / 2 - 40); ctx.lineTo(x, cam.y + VIEW_H / 2 + 40); ctx.stroke();
  }
  for (let y = Math.floor((cam.y - VIEW_H / 2) / 130) * 130; y < cam.y + VIEW_H / 2 + 130; y += 130) {
    ctx.beginPath(); ctx.moveTo(cam.x - VIEW_W / 2 - 40, y); ctx.lineTo(cam.x + VIEW_W / 2 + 40, y); ctx.stroke();
  }

  drawStalls(ctx, cam);
  drawShortcut(ctx);
  drawRoad(ctx, time);
  drawBoostPads(ctx, time);
  drawLanterns(ctx, time);
  drawItemBoxes(ctx, state.boxes, time);
  drawHazards(ctx, state.hazards);
  drawStartGantry(ctx);
  for (const k of state.karts) drawKart(ctx, k, time);
  drawParticles(ctx, state.particles);
  ctx.restore();
}

function drawStalls(ctx, cam) {
  for (const s of STALLS) {
    if (Math.abs(s.x - cam.x) > VIEW_W / 2 + 160 || Math.abs(s.y - cam.y) > VIEW_H / 2 + 160) continue;
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-s.w / 2 + 6, -s.h / 2 + 8, s.w, s.h);
    ctx.fillStyle = '#3a2c5e';
    ctx.fillRect(-s.w / 2, -s.h / 2, s.w, s.h);
    // Striped awning.
    const stripes = 6;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 ? '#f6ead8' : s.awning;
      ctx.fillRect(-s.w / 2 + (s.w / stripes) * i, -s.h / 2, s.w / stripes, s.h * 0.52);
    }
    // Warm counter light + goods dots.
    ctx.fillStyle = 'rgba(255,190,90,0.85)';
    ctx.fillRect(-s.w / 2 + 5, s.h * 0.08, s.w - 10, s.h * 0.34);
    ctx.fillStyle = 'rgba(90,40,20,0.8)';
    for (let i = 0; i < 5; i++) ctx.fillRect(-s.w / 2 + 9 + i * (s.w - 18) / 5, s.h * 0.16, 7, 7);
    ctx.restore();
  }
}

function drawShortcut(ctx) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#4a3a2c';
  ctx.lineWidth = SHORTCUT.half * 2 + 16;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y); ctx.lineTo(SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke();
  ctx.strokeStyle = '#5d4a36';
  ctx.lineWidth = SHORTCUT.half * 2;
  ctx.beginPath(); ctx.moveTo(SHORTCUT.a.x, SHORTCUT.a.y); ctx.lineTo(SHORTCUT.b.x, SHORTCUT.b.y); ctx.stroke();
  // Plank lines + crates.
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 3;
  for (let t = 0.08; t < 1; t += 0.09) {
    const x = SHORTCUT.a.x + (SHORTCUT.b.x - SHORTCUT.a.x) * t;
    const y = SHORTCUT.a.y + (SHORTCUT.b.y - SHORTCUT.a.y) * t;
    ctx.beginPath(); ctx.moveTo(x - 44, y + 18); ctx.lineTo(x + 44, y - 18); ctx.stroke();
  }
  for (const c of SHORTCUT.crates) {
    ctx.fillStyle = '#9c6b3f';
    ctx.fillRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = 4;
    ctx.strokeRect(c.x - c.r, c.y - c.r, c.r * 2, c.r * 2);
    ctx.beginPath();
    ctx.moveTo(c.x - c.r, c.y - c.r); ctx.lineTo(c.x + c.r, c.y + c.r);
    ctx.moveTo(c.x + c.r, c.y - c.r); ctx.lineTo(c.x - c.r, c.y + c.r);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate((SHORTCUT.a.x + SHORTCUT.b.x) / 2 + 88, (SHORTCUT.a.y + SHORTCUT.b.y) / 2);
  ctx.rotate(-Math.PI / 2 + 0.52);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('ALLEY SHORTCUT', 0, 0);
  ctx.restore();
}

function drawRoad(ctx, time) {
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Kerb: wide red/white dashed underlay peeking out at the edges.
  roadPath(ctx);
  ctx.strokeStyle = '#e2483d'; ctx.lineWidth = ROAD_HALF * 2 + 30; ctx.stroke();
  roadPath(ctx);
  ctx.setLineDash([42, 42]); ctx.lineDashOffset = 42;
  ctx.strokeStyle = '#f6ead8'; ctx.lineWidth = ROAD_HALF * 2 + 30; ctx.stroke();
  ctx.setLineDash([]);
  // Asphalt.
  roadPath(ctx);
  ctx.strokeStyle = '#33304f'; ctx.lineWidth = ROAD_HALF * 2; ctx.stroke();
  roadPath(ctx);
  ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = ROAD_HALF * 1.2; ctx.stroke();
  // Centre dashes.
  roadPath(ctx);
  ctx.setLineDash([34, 40]);
  ctx.strokeStyle = 'rgba(255,224,138,0.75)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.setLineDash([]);
  // Start / finish checker strip.
  const p = CENTERLINE[0];
  ctx.save();
  ctx.translate(p.x, p.y); ctx.rotate(p.angle);
  const sq = 16;
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 12; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#14102e' : '#ffffff';
      ctx.fillRect(-sq * 1.5 + r * sq, -ROAD_HALF + c * sq, sq, sq);
    }
  }
  ctx.restore();
}

function drawBoostPads(ctx, time) {
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(time * 6) * 0.25;
    ctx.fillStyle = `rgba(255,150,40,${0.85 * pulse})`;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-22 + i * 20, -26); ctx.lineTo(2 + i * 20, 0); ctx.lineTo(-22 + i * 20, 26);
      ctx.lineTo(-10 + i * 20, 0); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
}

function drawLanterns(ctx, time) {
  for (const l of LANTERNS) {
    const glow = ctx.createRadialGradient(l.x, l.y, 2, l.x, l.y, 34);
    glow.addColorStop(0, l.colour + 'cc');
    glow.addColorStop(1, l.colour + '00');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(l.x, l.y, 34, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = l.colour;
    ctx.beginPath(); ctx.ellipse(l.x, l.y, 9, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(l.x - 3, l.y - 4, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawItemBoxes(ctx, boxes, time) {
  for (const box of boxes) {
    if (!box.active) continue;
    const bob = Math.sin(time * 3 + box.spin) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44);
    glow.addColorStop(0, 'rgba(255,210,63,0.55)');
    glow.addColorStop(1, 'rgba(255,210,63,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(Math.sin(box.spin) * 0.35);
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 4;
    roundRect(ctx, -21, -21, 42, 42, 9); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e2483d';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
  }
}

function drawHazards(ctx, hazards) {
  for (const h of hazards) {
    ctx.save(); ctx.translate(h.x, h.y);
    if (h.kind === 'chili') {
      ctx.fillStyle = 'rgba(226,72,61,0.25)';
      ctx.beginPath(); ctx.arc(0, 0, h.r + 8, 0, Math.PI * 2); ctx.fill();
      ctx.rotate(0.7);
      ctx.fillStyle = '#e2483d';
      ctx.beginPath(); ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#2e7d32'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(18, -4); ctx.quadraticCurveTo(28, -14, 24, -22); ctx.stroke();
      ctx.fillStyle = '#ffb347';
      ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('!', 0, 6);
    } else {
      ctx.fillStyle = 'rgba(70,42,22,0.88)';
      ctx.beginPath(); ctx.ellipse(0, 0, h.r + 10, h.r - 2, 0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,220,170,0.35)';
      ctx.beginPath(); ctx.ellipse(-10, -8, 16, 7, 0.4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }
}

function drawStartGantry(ctx) {
  const p = CENTERLINE[0];
  const nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
  ctx.save();
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#e2483d';
    ctx.fillRect(p.x + nx * side * (ROAD_HALF + 18) - 11, p.y + ny * side * (ROAD_HALF + 18) - 11, 22, 22);
  }
  // Overhead sign: posts at the road edges, banner kept screen-readable.
  ctx.translate(p.x, p.y);
  ctx.fillStyle = 'rgba(20,16,46,0.94)';
  roundRect(ctx, -178, -29, 356, 58, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ LANTERN GP ★', 0, 2);
  ctx.restore();
}

export function drawKart(ctx, k, time) {
  ctx.save();
  ctx.translate(k.x, k.y);
  // Shadow + boost flames.
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(3, 7, 30, 19, k.angle, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(k.angle);
  if (k.boostT > 0) {
    const flick = 26 + Math.sin(time * 40 + k.id) * 9;
    const flame = ctx.createLinearGradient(-24, 0, -24 - flick - 22, 0);
    flame.addColorStop(0, 'rgba(255,230,150,0.95)');
    flame.addColorStop(0.5, 'rgba(255,140,40,0.85)');
    flame.addColorStop(1, 'rgba(226,72,61,0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-24, -11); ctx.lineTo(-24 - flick - 24, 0); ctx.lineTo(-24, 11);
    ctx.closePath(); ctx.fill();
  }
  // Wheels.
  ctx.fillStyle = '#191924';
  for (const [wx, wy] of [[15, -19], [15, 19], [-16, -20], [-16, 20]]) {
    roundRect(ctx, wx - 9, wy - 6, 18, 12, 5); ctx.fill();
  }
  // Body: nose, cockpit tub, spoiler.
  ctx.fillStyle = k.colour;
  ctx.beginPath();
  ctx.moveTo(32, 0); ctx.quadraticCurveTo(30, -17, 12, -18);
  ctx.lineTo(-20, -17); ctx.quadraticCurveTo(-30, -16, -30, 0);
  ctx.quadraticCurveTo(-30, 16, -20, 17); ctx.lineTo(12, 18);
  ctx.quadraticCurveTo(30, 17, 32, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(16, -6, 12, 5, -0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#23233a';
  roundRect(ctx, -16, -13, 30, 26, 8); ctx.fill();
  ctx.fillStyle = k.colour;
  roundRect(ctx, -34, -22, 9, 44, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.stroke();
  // Driver: suit + helmet with visor stripe.
  ctx.fillStyle = '#2b2b45';
  ctx.beginPath(); ctx.arc(-2, 0, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = k.helmet;
  ctx.beginPath(); ctx.arc(1, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14102e';
  ctx.beginPath(); ctx.ellipse(6, 0, 5.5, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath(); ctx.ellipse(3, -5, 3.4, 2.2, -0.5, 0, Math.PI * 2); ctx.fill();
  // Racing number on the nose.
  ctx.fillStyle = 'rgba(20,16,46,0.9)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(k.id + 1), 20, 1);
  ctx.restore();

  // Shield bubble + name plate + player marker (screen-aligned).
  if (k.shieldT > 0) {
    ctx.strokeStyle = 'rgba(126,224,194,0.9)'; ctx.lineWidth = 4;
    ctx.fillStyle = 'rgba(126,224,194,0.16)';
    ctx.beginPath(); ctx.arc(k.x, k.y, 40, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = k.isPlayer ? '▼ YOU' : k.name;
  ctx.fillStyle = 'rgba(20,16,46,0.72)';
  const w = ctx.measureText(label).width + 14;
  roundRect(ctx, k.x - w / 2, k.y - 58, w, 21, 8); ctx.fill();
  ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
  ctx.fillText(label, k.x, k.y - 43);
  if (k.spinT > 0) {
    ctx.fillStyle = '#ffe08a';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('✦ ✦ ✦', k.x, k.y - 66);
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.colour;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---- HUD -----------------------------------------------------------------

export function drawHud(ctx, state) {
  const player = state.karts[0];
  const pos = state.positions.get(0) ?? 8;
  // Position + lap, top-left, big enough to read at thumbnail size.
  panel(ctx, 22, 20, 252, 118);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${pos}${ordinal(pos)}`, 40, 86);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, 5)}/5`, 158, 62);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#cfc8ff';
  ctx.fillText(formatTime(state.raceTime), 158, 92);
  ctx.fillText(`${Math.round(Math.abs(player.speed) * 0.36)} km/h`, 158, 118);

  // Held item, bottom-left.
  panel(ctx, 22, VIEW_H - 112, 252, 90);
  ctx.fillStyle = '#cfc8ff';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('ITEM  [SPACE]', 40, VIEW_H - 82);
  if (player.item) {
    const item = ITEMS[player.item];
    ctx.fillStyle = item.colour;
    roundRect(ctx, 40, VIEW_H - 72, 44, 44, 9); ctx.fill();
    ctx.fillStyle = '#14102e';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(item.glyph, 62, VIEW_H - 39);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(item.label, 96, VIEW_H - 43);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('drive through a ? box', 40, VIEW_H - 42);
  }

  drawMinimap(ctx, state);
  drawStandings(ctx, state);

  if (state.banner && state.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, state.bannerT);
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,16,46,0.9)';
    ctx.strokeText(state.banner, VIEW_W / 2, 190);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(state.banner, VIEW_W / 2, 190);
    ctx.restore();
  }
  if (player.offroad && state.phase === 'race') {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff9d8a';
    ctx.fillText('OFF TRACK — stalls slow you down!', VIEW_W / 2, VIEW_H - 34);
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,16,46,0.78)';
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.55)'; ctx.lineWidth = 3; ctx.stroke();
}

function drawMinimap(ctx, state) {
  const mx = VIEW_W - 292, my = VIEW_H - 212, mw = 268, mh = 188;
  panel(ctx, mx - 12, my - 12, mw + 24, mh + 24);
  const sx = mw / WORLD.w, sy = mh / WORLD.h;
  ctx.strokeStyle = '#8f86c9'; ctx.lineWidth = 7; ctx.lineJoin = 'round';
  ctx.beginPath();
  CENTERLINE.forEach((p, i) => {
    const x = mx + p.x * sx, y = my + p.y * sy;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  });
  ctx.closePath(); ctx.stroke();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(mx + SHORTCUT.a.x * sx, my + SHORTCUT.a.y * sy);
  ctx.lineTo(mx + SHORTCUT.b.x * sx, my + SHORTCUT.b.y * sy);
  ctx.stroke();
  for (const k of state.karts) {
    ctx.fillStyle = k.colour;
    ctx.strokeStyle = '#14102e'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mx + k.x * sx, my + k.y * sy, k.isPlayer ? 8 : 6, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  }
}

function drawStandings(ctx, state) {
  const order = [...state.karts].sort((a, b) => b.progress - a.progress);
  panel(ctx, VIEW_W - 212, 20, 190, 44 + order.length * 27);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#cfc8ff';
  ctx.fillText('STANDINGS', VIEW_W - 192, 50);
  order.forEach((k, i) => {
    const y = 80 + i * 27;
    ctx.fillStyle = k.colour;
    ctx.beginPath(); ctx.arc(VIEW_W - 182, y - 6, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.font = `${k.isPlayer ? 'bold ' : ''}18px system-ui, sans-serif`;
    ctx.fillText(`${i + 1}. ${k.name}${k.finished ? ' ✓' : ''}`, VIEW_W - 166, y);
  });
}

// ---- Screens ---------------------------------------------------------------

export function drawTitle(ctx, state, time) {
  ctx.fillStyle = 'rgba(16,12,40,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 96px system-ui, sans-serif';
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(20,16,46,0.95)';
  ctx.strokeText('LANTERN GP', VIEW_W / 2, 210);
  const grad = ctx.createLinearGradient(0, 120, 0, 220);
  grad.addColorStop(0, '#ffe08a'); grad.addColorStop(1, '#ff8c42');
  ctx.fillStyle = grad;
  ctx.fillText('LANTERN GP', VIEW_W / 2, 210);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('Night-Market Kart — 5 laps · 8 karts · 12 lantern gates', VIEW_W / 2, 268);
  ctx.font = '25px system-ui, sans-serif';
  ctx.fillStyle = '#cfc8ff';
  const lines = [
    'Drive:  ↑ / W accelerate    ↓ / S brake & reverse    ← → / A D steer',
    'SHIFT drift (hold through a corner, release for a mini-boost)',
    'SPACE use item — Lantern Boost · Bubble Shield · Chili Bomb · Soy Slick',
    'Cut the alley shortcut if you dare: shorter, but crates bite.',
    'Finish all 5 laps ahead of Mei, Bo, Jun, Suki, Omar, Pia and Ren!',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 348 + i * 42));
  if (Math.sin(time * 4) > -0.25) {
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('PRESS ENTER TO RACE', VIEW_W / 2, 640);
  }
}

export function drawCountdown(ctx, n) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 190px system-ui, sans-serif';
  ctx.lineWidth = 22; ctx.strokeStyle = 'rgba(20,16,46,0.92)';
  const text = n > 0 ? String(n) : 'GO!';
  ctx.strokeText(text, VIEW_W / 2, VIEW_H / 2 + 40);
  ctx.fillStyle = n > 0 ? '#ffffff' : '#7ee081';
  ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 + 40);
}

export function drawResults(ctx, state) {
  const order = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  ctx.fillStyle = 'rgba(16,12,40,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, VIEW_W / 2 - 360, 92, 720, 600);
  ctx.textAlign = 'center';
  const playerPos = order.findIndex((k) => k.isPlayer) + 1;
  ctx.font = 'bold 47px system-ui, sans-serif';
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(playerPos === 1 ? '🏮 YOU WIN THE LANTERN GP!' : `FINISHED ${playerPos}${ordinal(playerPos)}`, VIEW_W / 2, 178);
  ctx.font = '25px system-ui, sans-serif';
  ctx.fillStyle = '#cfc8ff';
  ctx.fillText('Final standings — 5 laps of the night market', VIEW_W / 2, 222);
  order.forEach((k, i) => {
    const y = 282 + i * 46;
    if (k.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.18)';
      roundRect(ctx, VIEW_W / 2 - 290, y - 32, 580, 42, 10); ctx.fill();
    }
    ctx.fillStyle = k.colour;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 238, y - 8, 14, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#14102e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = `${k.isPlayer ? 'bold ' : ''}29px system-ui, sans-serif`;
    ctx.fillStyle = k.isPlayer ? '#ffd23f' : '#ffffff';
    ctx.fillText(`${i + 1}.  ${k.name}`, VIEW_W / 2 - 205, y);
    ctx.textAlign = 'right';
    ctx.fillText(k.finished ? formatTime(k.finishTime) : `lap ${Math.min(k.lap, 5)}`, VIEW_W / 2 + 262, y);
    ctx.textAlign = 'center';
  });
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillStyle = '#7ee081';
  ctx.fillText('PRESS R TO RACE AGAIN', VIEW_W / 2, 668);
}

export function ordinal(n) {
  return n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

export { SAMPLES };
