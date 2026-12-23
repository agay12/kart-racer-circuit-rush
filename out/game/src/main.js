// Game boot and main loop: menu → countdown → racing → results, fixed-step
// simulation with requestAnimationFrame rendering, and screenshot hooks.
// `?shot=start|play|end&seed=N` fast-forwards a deterministic demo race to a
// staged moment so screenshots are real renders of the game's own code.
import { STEP, LAPS, FONT } from './config.js';
import { Race } from './race.js';
import { Input } from './input.js';
import { Renderer, formatTime } from './render.js';
import { makeRandom } from './random.js';
import { initAudio, engine, sfx, setMuted, isMuted } from './audio.js';

const params = new URLSearchParams(location.search);
const shotMode = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input();
const rand = makeRandom(seed);

let race = new Race(seed);
race.state = 'menu';
let toast = null, toastUntil = 0;
let lastBeep = null;
let frameAcc = 0;
let lastT = performance.now();

function showToast(text, secs = 2) {
  toast = text;
  toastUntil = performance.now() + secs * 1000;
}

function newRace() {
  race = new Race(seed);
  lastBeep = null;
  showToast('Circuit Rush — 3 laps, win the Rush!', 2.5);
}

function wireRaceEvents(r) {
  const base = {
    onLap: (kart) => {
      if (kart.isPlayer) { sfx.lap(); showToast(kart.lap >= LAPS ? 'Final lap!' : 'Lap ' + (kart.lap + 1) + ' of ' + LAPS); }
    },
    onFinish: (kart) => {
      if (kart.isPlayer) { sfx.finish(); showToast('Finished ' + ordinal(kart.place) + '!', 4); }
    },
    onBoost: (kart, src) => { if (kart.isPlayer) sfx.boost(); },
    onPickup: (kart, item) => { if (kart.isPlayer) sfx.pickup(); },
    onHit: (kart, cause) => { if (kart.isPlayer) sfx.hit(); },
    onShieldBlock: (kart) => { if (kart.isPlayer) sfx.pickup(); },
  };
  Object.assign(r, base);
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

wireRaceEvents(race);

function frame(now) {
  const dt = Math.min((now - lastT) / 1000, 0.1);
  lastT = now;
  frameAcc += dt;
  while (frameAcc >= STEP) {
    stepGame(STEP);
    frameAcc -= STEP;
  }
  renderer.draw(race, { toast, toastUntil });
  input.endFrame();
  requestAnimationFrame(frame);
}

function stepGame(dt) {
  const control = input.control();
  if (race.state === 'menu') {
    if (input.tapped('Enter') || input.tapped('Space')) { startRace(); }
    return;
  }
  if (race.state === 'countdown') {
    const n = Math.ceil(race.countdown);
    if (n !== lastBeep) { lastBeep = n; if (n >= 1) sfx.beep(n); }
    race.step({ throttle: 0, steer: 0, drift: false, fire: false }, rand, dt);
    return;
  }
  if (race.state === 'finished') {
    if (input.tapped('Enter')) newRace();
    return;
  }
  if (control.fire && race.player.item) { /* useItem happens inside step */ }
  race.step(control, rand, dt);
  engine(Math.min(Math.abs(race.player.speed) / 340, 1), race.player.drifting);
}

function startRace() {
  newRace();
  initAudio();
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') setMuted(!isMuted());
  if (e.code === 'Enter') { /* handled in stepGame */ }
});

function resize() { renderer.resize(); }
window.addEventListener('resize', resize);
resize();

// Screenshot mode: deterministic staged states rendered without human play.
if (shotMode) {
  setupShot(shotMode);
} else {
  showToast('Circuit Rush — press ENTER to race', 5);
  requestAnimationFrame(frame);
}

function setupShot(kind) {
  if (kind === 'start') {
    // The starting grid: countdown, karts lined up behind the checkered line.
    race.state = 'countdown';
    race.countdown = 3.0;
    requestAnimationFrame(frame);
  } else if (kind === 'play') {
    // Mid-race action: AI autopilot for ~40 seconds of race time.
    race.state = 'menu';
    newRace();
    wireRaceEvents(race);
    race.simulate(Math.floor(40 / STEP), rand);
    race.state = 'racing';
    race.player.item = 'rocket'; // show the held-item HUD in the action shot
    showToast('Lap 2 of 3 — hold SHIFT to drift, SPACE to fire!', 6);
    requestAnimationFrame(frame);
  } else if (kind === 'end') {
    // The finish: run a full race to its result screen.
    race.state = 'menu';
    newRace();
    wireRaceEvents(race);
    // autopilot until everyone finishes (bounded)
    for (let i = 0; i < 60 * 400 && race.karts.some((k) => !k.finished); i++) race.step(null, rand);
    race.state = 'finished';
    requestAnimationFrame(frame);
  }
}
