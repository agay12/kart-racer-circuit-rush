// Headless smoke test: run a full race with all-AI autopilot and check
// laps count, karts finish, no NaN drift, items fire. Run: node test/smoke.mjs
import { Race } from '../game/src/race.js';
import { makeRandom } from '../game/src/random.js';
import { LAPS } from '../game/src/config.js';

let failures = 0;
function check(name, ok, extra = '') {
  console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + (extra ? ' — ' + extra : ''));
  if (!ok) failures++;
}

for (const seed of [1, 2, 7]) {
  const race = new Race(seed);
  const rand = makeRandom(seed);
  const events = [];
  race.onPickup = (k, item) => events.push('pickup:' + item);
  race.onBoost = (k) => events.push('boost');
  race.onHit = (k, c) => events.push('hit:' + c);
  race.onLap = (k) => events.push('lap');
  race.onFinish = (k) => events.push('finish');
  const maxSteps = 60 * 600;
  let steps = 0;
  while (race.karts.some((k) => !k.finished) && steps < maxSteps) { race.step(null, rand); steps++; }

  const player = race.player;
  check(`seed ${seed}: race finished within 600s`, steps < maxSteps, `steps=${steps} time=${race.time.toFixed(1)}s`);
  check(`seed ${seed}: all karts finished`, race.karts.every((k) => k.finished));
  check(`seed ${seed}: player did ${LAPS} laps`, player.lap >= LAPS, `lap=${player.lap}`);
  check(`seed ${seed}: no NaN positions`, race.karts.every((k) => Number.isFinite(k.x) && Number.isFinite(k.y) && Number.isFinite(k.heading)));
  check(`seed ${seed}: player position sane 1..6`, player.place >= 1 && player.place <= 6, `place=${player.place}`);
  check(`seed ${seed}: pickups happened`, events.some((e) => e.startsWith('pickup')), events.filter((e) => e.startsWith('pickup')).length + ' pickups');
  check(`seed ${seed}: hits happened`, events.some((e) => e.startsWith('hit:')));
  check(`seed ${seed}: laps counted for all`, race.karts.every((k) => k.lap >= LAPS));
}

// Drift + boost unit checks
{
  const race = new Race(3);
  const rand = makeRandom(3);
  const p = race.player;
  race.state = 'racing';
  // hold throttle for 3 seconds
  for (let i = 0; i < 180; i++) race.step({ throttle: 1, steer: 0, drift: false, fire: false }, rand);
  check('player accelerates', p.speed > 250, `speed=${p.speed.toFixed(0)}`);
  // drift with steer for 1.2s → mini-turbo charged
  const chargeBefore = p.driftCharge;
  for (let i = 0; i < 72; i++) race.step({ throttle: 1, steer: 1, drift: true, fire: false }, rand);
  check('drift charges mini-turbo', p.driftCharge >= 0.9 || p.boostTime > 0, `charge=${p.driftCharge.toFixed(2)} boost=${p.boostTime.toFixed(2)}`);
  check('drift keeps speed above half', p.speed > 120, `speed=${p.speed.toFixed(0)}`);
}

// Item effect checks
{
  const race = new Race(4);
  race.state = 'racing';
  const p = race.player;
  p.item = 'boost';
  const { useItem } = await import('../game/src/items.js');
  useItem(p, race);
  check('boost item gives boostTime', p.boostTime > 0, p.boostTime.toFixed(2));
  p.item = 'shield';
  useItem(p, race);
  check('shield sets shieldTime', p.shieldTime > 0);
  p.item = 'rocket';
  useItem(p, race);
  check('rocket spawns projectile', race.rockets.length === 1);
  p.item = 'oil';
  useItem(p, race);
  check('oil spawns slick', race.oils.length === 1);
}

console.log(failures === 0 ? 'ALL PASS' : failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
