// Item boxes, item rolls, rockets, oil slicks and shields.
import { ITEM, KART } from './config.js';

export function makeItemBoxes(track) {
  // Boxes sit in rows across the road every so often; deterministic placement.
  const boxes = [];
  const rows = [0.18, 0.43, 0.68];
  for (const frac of rows) {
    const idx = Math.floor(track.n * frac);
    for (let k = -1; k <= 1; k++) {
      const s = track.samples[idx];
      boxes.push({
        x: s[0] + s.nx * k * 52,
        y: s[1] + s.ny * k * 52,
        active: true,
        respawn: 0,
      });
    }
  }
  // one box on the shortcut, rewarding the risky line
  const s = track.shortcut[Math.floor(track.shortcut.length / 2)];
  boxes.push({ x: s[0], y: s[1], active: true, respawn: 0 });
  return boxes;
}

function rollItem(place, count, rand) {
  // trailing karts get the comeback items more often
  const behind = Math.max(0, (place - 1) / Math.max(1, count - 1)); // 0 leader .. 1 last
  const w = {
    boost: ITEM.weightBoost * (1 + behind * 1.2),
    rocket: ITEM.weightRocket * (1 + behind * 0.9),
    oil: ITEM.weightOil * (1 - behind * 0.4),
    shield: ITEM.weightShield,
  };
  const total = w.boost + w.rocket + w.oil + w.shield;
  let r = rand() * total;
  for (const k of ['boost', 'rocket', 'oil', 'shield']) {
    r -= w[k];
    if (r <= 0) return k;
  }
  return 'boost';
}

export function updateItemBoxes(boxes, karts, race, dt, rand) {
  for (const box of boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
      continue;
    }
    for (const kart of karts) {
      if (Math.hypot(box.x - kart.x, box.y - kart.y) < KART.radius + 14 && !kart.item) {
        box.active = false;
        box.respawn = ITEM.boxRespawn;
        kart.item = rollItem(kart.place, karts.length, rand);
        race?.onPickup?.(kart, kart.item);
        break;
      }
    }
  }
}

/** Use the kart's held item; returns any spawned projectile/hazard via the race. */
export function useItem(kart, race) {
  if (!kart.item || kart.spinTime > 0) return;
  const kind = kart.item;
  kart.item = null;
  if (kind === 'boost') {
    kart.boostTime = Math.max(kart.boostTime, ITEM.boostTime);
    race?.onBoost?.(kart, 'item');
  } else if (kind === 'shield') {
    kart.shieldTime = ITEM.shieldTime;
    race?.onShield?.(kart);
  } else if (kind === 'rocket') {
    race?.spawnRocket?.(kart);
  } else if (kind === 'oil') {
    race?.spawnOil?.(kart);
  }
}

export function updateRockets(rockets, karts, race, track, dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    r.life -= dt;
    r.x += Math.cos(r.heading) * ITEM.rocketSpeed * dt;
    r.y += Math.sin(r.heading) * ITEM.rocketSpeed * dt;
    let dead = r.life <= 0;
    if (!dead) for (const k of karts) {
      if (k === r.owner || k.finished) continue;
      if (Math.hypot(r.x - k.x, r.y - k.y) < KART.radius + 10) {
        dead = true;
        if (k.shieldTime > 0) { k.shieldTime = 0; race?.onShieldBlock?.(k); }
        else { k.spinTime = KART.spinTime; race?.onHit?.(k, 'rocket'); }
        break;
      }
    }
    if (dead) rockets.splice(i, 1);
  }
}

export function updateOils(oils, karts, race, dt) {
  for (let i = oils.length - 1; i >= 0; i--) {
    const o = oils[i];
    o.life -= dt;
    if (o.life <= 0) { oils.splice(i, 1); continue; }
    for (const k of karts) {
      if (k.finished) continue;
      if (Math.hypot(o.x - k.x, o.y - k.y) < KART.radius + 12) {
        if (k.shieldTime > 0) { k.shieldTime = 0; }
        else if (k.spinTime <= 0) { k.spinTime = KART.spinTime * 0.9; race?.onHit?.(k, 'oil'); }
        oils.splice(i, 1);
        break;
      }
    }
  }
}
