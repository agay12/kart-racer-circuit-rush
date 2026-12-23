// The race state machine: countdown, running, finished. Owns karts, items,
// projectiles, standings, lap events and the simple race event log.
import { COUNTDOWN, KART_COUNT, LAPS, ROSTER, STEP } from './config.js';
import { Track } from './track.js';
import { makeKart, updateKart, resolveKartCollisions, aiControl } from './karts.js';
import { makeItemBoxes, updateItemBoxes, useItem, updateRockets, updateOils } from './items.js';

export class Race {
  constructor(seed = 1, skillOverride = null) {
    this.track = new Track();
    this.seed = seed;
    this.state = 'countdown';
    this.time = 0;
    this.countdown = COUNTDOWN;
    this.karts = [];
    this.rockets = [];
    this.oils = [];
    this.events = [];
    this.winner = null;
    this.results = [];

    const grid = this.track.startGrid(KART_COUNT);
    for (let i = 0; i < KART_COUNT; i++) {
      const spec = ROSTER[i];
      if (skillOverride && !spec.isPlayer) spec = { ...spec, skill: skillOverride(i) };
      this.karts.push(makeKart(spec, grid[i], i, this.track));
    }
    this.player = this.karts.find((k) => k.isPlayer);
    this.itemBoxes = makeItemBoxes(this.track);
    this.updatePlacements();
  }

  log(kind, kart, extra) {
    this.events.push({ t: this.time, kind, kart: kart.name, ...extra });
    if (this.events.length > 400) this.events.shift();
  }

  onLap(kart) { this.log('lap', kart, { lap: kart.lap }); }
  onFinish(kart) {
    this.results.push(kart);
    this.log('finish', kart, { place: this.results.length });
    if (!this.winner) this.winner = kart;
  }
  onBoost(kart, source) { this.log('boost', kart, { source }); }
  onPickup(kart, item) { this.log('pickup', kart, { item }); }
  onHit(kart, cause) { this.log('hit', kart, { cause }); }
  onBump() {}
  onShield() {}
  onShieldBlock(kart) { this.log('blocked', kart); }
  spawnRocket(kart) {
    this.rockets.push({
      x: kart.x + Math.cos(kart.heading) * 20,
      y: kart.y + Math.sin(kart.heading) * 20,
      heading: kart.heading,
      owner: kart,
      life: 2.6,
    });
    this.log('fire', kart, { item: 'rocket' });
  }
  spawnOil(kart) {
    this.oils.push({ x: kart.x, y: kart.y, life: 7.0, owner: kart });
    this.log('drop', kart, { item: 'oil' });
  }

  updatePlacements() {
    const order = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return this.track.progressOf(b) - this.track.progressOf(a);
    });
    order.forEach((k, i) => { k.place = i + 1; });
  }

  /** One fixed step. `playerControl` is null in demo/screenshot mode (all AI). */
  step(playerControl, rand, dt = STEP) {
    if (this.state === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) this.state = 'racing';
      return;
    }
    if (this.state === 'racing') this.time += dt;

    for (const kart of this.karts) {
      let control;
      if (kart.isPlayer && playerControl) {
        control = { ...playerControl };
        if (control.fire) useItem(kart, this);
      } else {
        control = aiControl(kart, this.track, this, dt, this.player);
        if (control.fire) useItem(kart, this);
      }
      updateKart(kart, control, this.track, this, dt);
    }
    resolveKartCollisions(this.karts, this);
    updateItemBoxes(this.itemBoxes, this.karts, this, dt, rand);
    updateRockets(this.rockets, this.karts, this, this.track, dt);
    updateOils(this.oils, this.karts, this, dt);
    this.updatePlacements();

    const allDone = this.karts.every((k) => k.finished);
    if (this.state === 'racing' && allDone) this.state = 'finished';
  }

  /** Fast-forward n steps with the player on AI autopilot (screenshot/test mode). */
  simulate(n, rand) {
    for (let i = 0; i < n; i++) this.step(null, rand);
    return this;
  }
}
