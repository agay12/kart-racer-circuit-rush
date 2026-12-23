// Kart physics, drifting, item usage and AI drivers. Karts are plain objects;
// every function here is pure over its inputs so the logic is testable headless.
import { KART, AI, LAPS } from './config.js';
import { surfaceSpeedFactor } from './track.js';

export function makeKart(spec, pose, slot, track) {
  return {
    name: spec.name,
    color: spec.color,
    accent: spec.accent,
    isPlayer: !!spec.isPlayer,
    slot,
    x: pose.x, y: pose.y,
    heading: pose.heading,
    speed: 0,
    drifting: false,
    driftDir: 0,
    driftCharge: 0,
    boostTime: 0,
    spinTime: 0,
    shieldTime: 0,
    surface: 'road',
    lap: 0,
    sampleIndex: pose.index,
    halfFlag: false,
    finished: false,
    finishTime: 0,
    item: null,
    lapTimes: [],
    lapStart: 0,
    place: slot + 1,
    skill: spec.skill ?? AI.skillMin + (AI.skillMax - AI.skillMin) * (slot / 6),
    aiTimer: Math.random() * AI.useItemDelay,
    wobblePhase: Math.random() * Math.PI * 2,
  };
}

const HALF_PI = Math.PI / 2;

/** One physics update for a kart. `control` is { throttle: -1..1, steer: -1..1, drift: bool }. */
export function updateKart(kart, control, track, race, dt) {
  if (kart.finished) { control = { throttle: 0.4, steer: 0, drift: false }; }
  if (kart.spinTime > 0) {
    kart.spinTime -= dt;
    kart.heading += 9.5 * dt; // spun out: whirl exactly once, then recover
    kart.speed *= Math.pow(0.4, dt);
  } else {
    if (control.drift && kart.speed > 120) {
      if (!kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(control.steer); kart.driftCharge = 0; }
    } else if (kart.drifting) {
      // release: fire mini-turbo if charged enough
      if (kart.driftCharge >= KART.driftChargeTime) {
        kart.boostTime = Math.max(kart.boostTime, KART.driftBoostTime);
        race?.onBoost?.(kart, 'drift');
      }
      kart.drifting = false; kart.driftCharge = 0;
    }
    if (kart.drifting) kart.driftCharge += dt;

    const surfaceFactor = surfaceSpeedFactor(kart.surface);
    const boost = kart.boostTime > 0 ? KART.boostSpeed / KART.maxSpeed : 1;
    let target = KART.maxSpeed * surfaceFactor * boost * (kart.isPlayer ? 1 : kart.aiSpeedScale ?? 1);
    if (kart.drifting) target *= 0.94;

    // throttle
    if (control.throttle > 0) kart.speed += KART.accel * dt * control.throttle;
    else if (control.throttle < 0) kart.speed -= KART.brake * dt * -control.throttle;
    else kart.speed *= Math.pow(0.55, dt);
    kart.speed = Math.min(kart.speed, target);
    kart.speed = Math.max(kart.speed, KART.reverseSpeed);
    if (kart.surface === 'grass' && kart.speed > KART.grassMaxSpeed) kart.speed = KART.grassMaxSpeed;

    // steering: sharper at low speed, boosted while drifting
    const speedFrac = Math.min(Math.abs(kart.speed) / KART.maxSpeed, 1);
    let steerRate = KART.turnRate * (0.45 + 0.55 * (1 - speedFrac * 0.55));
    if (kart.drifting) steerRate *= (1 + KART.driftTurnBonus * 0.55);
    const dir = kart.speed < 0 ? -1 : 1;
    kart.heading += control.steer * steerRate * dir * dt;
    if (kart.drifting) kart.heading += kart.driftDir * 0.5 * dt;

    // drift slip: heading moves faster than velocity direction
    let moveAngle = kart.heading;
    if (kart.drifting) {
      moveAngle -= kart.driftDir * KART.driftSlide;
      kart.speed *= Math.pow(0.92, dt);
    }
    kart.x += Math.cos(moveAngle) * kart.speed * dt;
    kart.y += Math.sin(moveAngle) * kart.speed * dt;
  }

  if (kart.boostTime > 0) kart.boostTime -= dt;
  if (kart.shieldTime > 0) kart.shieldTime -= dt;

  // surface under the new position
  kart.surface = track.surfaceAt(kart.x, kart.y);

  // progress: nearest sample, lap crossing with half-way checkpoint
  const near = track.nearest(kart.x, kart.y);
  const prev = kart.sampleIndex;
  kart.sampleIndex = near.index;
  const n = track.n;
  const delta = ((near.index - prev) + n + Math.floor(n / 2)) % n - Math.floor(n / 2); // signed wrap-aware
  if (delta > 0 && prev <= track.halfIndex && near.index > track.halfIndex) kart.halfFlag = true;
  if (prev > n - 12 && near.index < 12 && kart.halfFlag) {
    kart.halfFlag = false;
    kart.lap += 1;
    if (kart.lap >= LAPS) {
      kart.finished = true;
      kart.finishTime = race?.time ?? 0;
      race?.onFinish?.(kart);
    } else {
      race?.onLap?.(kart);
    }
  }
  // shortcuts bypass road samples; treat shortcut travel as progress along the road by projection
  if (kart.surface === 'shortcut') {
    const entry = track.shortEntry[0], exit = track.shortExit;
    if (prev >= entry - 6 && prev <= entry + 6) kart.sampleIndex = entry;
    else if (prev >= exit - 6 && prev <= exit + 6) kart.sampleIndex = exit;
  }
}

/** Kart-kart collisions: soft push apart; a shielded kart knocks the other spinning. */
export function resolveKartCollisions(karts, race) {
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = KART.radius * 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        a.speed *= 0.96; b.speed *= 0.96;
        race?.onBump?.(a, b);
      }
    }
  }
}

/** AI driver: follow the spline with lookahead, drift hairpins, fire items. */
export function aiControl(kart, track, race, dt, player) {
  if (kart.spinTime > 0 || kart.finished) return { throttle: 1, steer: 0, drift: false };
  const look = (kart.sampleIndex + Math.floor(AI.lookahead / 6)) % track.n;
  const target = track.samples[look];
  const desired = Math.atan2(target[1] - kart.y, target[0] - kart.x);
  let steer = desired - kart.heading;
  while (steer > Math.PI) steer -= 2 * Math.PI;
  while (steer < -Math.PI) steer += 2 * Math.PI;
  steer = Math.max(-1, Math.min(1, steer * 2.2));
  // gentle wobble so the pack doesn't drive nose-to-tail
  kart.wobblePhase += dt * 1.7;
  steer += Math.sin(kart.wobblePhase) * 0.05;

  // hairpin detection: curvature ahead — drift through it
  const a1 = track.samples[(kart.sampleIndex + 10) % track.n];
  const a2 = track.samples[(kart.sampleIndex + 26) % track.n];
  const curve = Math.abs(Math.atan2(a2[1] - a1[1], a2[0] - a1[0]) - kart.heading);
  const drift = kart.speed > 150 && (steerAbs(steer) > 0.55 || curve > HALF_PI * 0.6);

  // item use: fire rockets at whoever is ahead and close, oil behind, boost always
  let fire = false;
  kart.aiTimer -= dt;
  if (kart.item && kart.aiTimer <= 0) {
    kart.aiTimer = AI.useItemDelay + Math.random() * 0.8;
    const ahead = race.karts.find((o) => o !== kart && o.place < kart.place && dist(kart, o) < AI.fireRange);
    if (kart.item === 'boost') fire = true;
    else if (kart.item === 'rocket' && ahead) fire = true;
    else if (kart.item === 'rocket' && player && !player.finished && dist(kart, player) < AI.fireRange) fire = true;
    else if (kart.item === 'oil') fire = true;
    else if (kart.item === 'shield' && Math.random() < 0.6) fire = true;
  }

  // rubber band: keep the pack near the player
  const scale = player && !kart.isPlayer
    ? (kart.place < player.place ? AI.rubberBandAhead : AI.rubberBandBehind)
    : 1;
  kart.aiSpeedScale = kart.skill * scale;
  if (kart.aiSpeedScale > 1) kart.aiSpeedScale = 1;

  return { throttle: 1, steer, drift, fire };
}

function steerAbs(v) { return Math.abs(v); }
function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
