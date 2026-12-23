// items.js — item boxes and the four night-market items.
// Lantern = boost, Bubble Tea = shield, Chili Bomb = dropped spin trap,
// Soy Slick = dropped slide patch. Position-weighted: leaders get defence,
// the back of the pack gets comebacks.

import { ITEM_ROWS, BOOST_PADS } from './track.js';

export const ITEMS = {
  lantern: { label: 'LANTERN BOOST', colour: '#ffb347', glyph: 'L' },
  bubble: { label: 'BUBBLE SHIELD', colour: '#7ee0c2', glyph: 'B' },
  chili: { label: 'CHILI BOMB', colour: '#e2483d', glyph: 'C' },
  soy: { label: 'SOY SLICK', colour: '#8a5a33', glyph: 'S' },
};

export function makeItemBoxes() {
  return ITEM_ROWS.map((p) => ({ ...p, active: true, respawnT: 0, spin: Math.random() * 6 }));
}

export function rollItem(position, fieldSize) {
  const back = position / fieldSize; // 0 = leading, 1 = last
  const r = Math.random();
  if (back < 0.3) return r < 0.45 ? 'bubble' : r < 0.75 ? 'soy' : 'chili';
  if (back < 0.65) return r < 0.4 ? 'lantern' : r < 0.65 ? 'chili' : r < 0.85 ? 'bubble' : 'soy';
  return r < 0.55 ? 'lantern' : r < 0.85 ? 'chili' : 'bubble';
}

// Use the held item. Hazards drop behind the kart into `hazards`.
export function useItem(k, hazards) {
  if (!k.item || k.spinT > 0) return null;
  const item = k.item;
  k.item = null;
  const bx = k.x - Math.cos(k.angle) * 44;
  const by = k.y - Math.sin(k.angle) * 44;
  if (item === 'lantern') k.boostT = Math.max(k.boostT, 1.5);
  else if (item === 'bubble') k.shieldT = 7;
  else if (item === 'chili') hazards.push({ kind: 'chili', x: bx, y: by, r: 24, owner: k.id, armT: 0.7, life: 22 });
  else if (item === 'soy') hazards.push({ kind: 'soy', x: bx, y: by, r: 34, owner: k.id, armT: 0.7, life: 18 });
  return item;
}

// Per-frame item world: box pickups, hazard hits, boost pads.
// Returns events [{type, kart}] for sound / banner feedback.
export function stepItems(karts, boxes, hazards, positions, dt) {
  const events = [];
  for (const box of boxes) {
    box.spin += dt * 2.4;
    if (!box.active) {
      box.respawnT -= dt;
      if (box.respawnT <= 0) box.active = true;
      continue;
    }
    for (const k of karts) {
      if (k.item || k.finished) continue;
      if (Math.hypot(k.x - box.x, k.y - box.y) < 40) {
        box.active = false; box.respawnT = 6;
        k.item = rollItem(positions.get(k.id) ?? 4, karts.length);
        events.push({ type: 'pickup', kart: k });
        break;
      }
    }
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.armT -= dt; h.life -= dt;
    if (h.life <= 0) { hazards.splice(i, 1); continue; }
    if (h.armT > 0) continue;
    for (const k of karts) {
      if (k.id === h.owner && h.life > 20) continue;
      if (Math.hypot(k.x - h.x, k.y - h.y) < h.r + 18) {
        hazards.splice(i, 1);
        if (k.shieldT > 0) { k.shieldT = 0; events.push({ type: 'shieldBlock', kart: k }); }
        else if (k.spinT <= 0) {
          k.spinT = h.kind === 'chili' ? 1.25 : 0.95;   // exactly one spin
          k.boostT = 0;
          events.push({ type: 'spin', kart: k, kind: h.kind });
        }
        break;
      }
    }
  }
  for (const pad of BOOST_PADS) {
    for (const k of karts) {
      if (Math.hypot(k.x - pad.x, k.y - pad.y) < pad.r && k.boostT < 0.4) {
        k.boostT = 0.85;
        events.push({ type: 'pad', kart: k });
      }
    }
  }
  return events;
}
