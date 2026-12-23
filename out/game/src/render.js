// Canvas renderer: camera-follow view of track and karts, plus the HUD
// (lap counter, place, held item, drift charge, minimap, countdown, standings).
import { FIELD, PALETTE, KART, LAPS, ROSTER, FONT } from './config.js';
import { ROAD_HALF_WIDTH, SHORTCUT_HALF_WIDTH } from './track.js';

const ITEM_GLYPH = { boost: '»', rocket: '↑', oil: 'ø', shield: 'o' };
const ITEM_NAME = { boost: 'Turbo', rocket: 'Rocket', oil: 'Oil Slick', shield: 'Shield' };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = 0; this.camY = 0;
    this.zoom = 1;
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.canvas.clientWidth * dpr);
    this.canvas.height = Math.round(this.canvas.clientHeight * dpr);
    this.dpr = dpr;
    this.scale = Math.min(this.canvas.width / FIELD.width, this.canvas.height / FIELD.height);
  }

  draw(race, uiState) {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, W, H);
    if (race.state === 'menu') return;

    const player = race.player;
    // camera: centre on the player, look ahead a little
    const zoom = this.scale * 0.72;
    this.camX = player.x; this.camY = player.y;
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.camX, -this.camY);

    this.drawTrack(ctx, race);
    this.drawItemBoxes(ctx, race);
    this.drawOils(ctx, race);
    this.drawKarts(ctx, race);
    this.drawRockets(ctx, race);
    ctx.restore();

    this.drawHUD(ctx, race, uiState);
    if (race.state === 'finished') this.drawResults(ctx, race);
    if (race.state === 'menu') this.drawTitle(ctx);
  }

  drawTrack(ctx, race) {
    const track = race.track;
    // grass checker patches for texture
    ctx.fillStyle = PALETTE.grass2;
    for (let gx = 0; gx < 9; gx++) for (let gy = 0; gy < 7; gy++) {
      if ((gx + gy) % 2 === 0) ctx.fillRect(gx * 420, gy * 420, 210, 210);
    }

    // shortcut (dirt path) under the road
    ctx.strokeStyle = '#6e5637';
    ctx.lineWidth = SHORTCUT_HALF_WIDTH * 2;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath();
    track.shortcut.forEach((s, i) => i === 0 ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]));
    ctx.stroke();
    ctx.strokeStyle = '#7d6440';
    ctx.lineWidth = SHORTCUT_HALF_WIDTH * 1.5;
    ctx.setLineDash([26, 34]);
    ctx.stroke();
    ctx.setLineDash([]);

    // road shadow then asphalt
    ctx.strokeStyle = '#262b36';
    ctx.lineWidth = ROAD_HALF_WIDTH * 2 + 12;
    ctx.beginPath();
    track.samples.forEach((s, i) => i === 0 ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]));
    ctx.stroke();
    ctx.strokeStyle = PALETTE.road;
    ctx.lineWidth = ROAD_HALF_WIDTH * 2;
    ctx.stroke();
    // centre dashes
    ctx.strokeStyle = PALETTE.roadAlt;
    ctx.lineWidth = 5;
    ctx.setLineDash([24, 30]);
    ctx.stroke();
    ctx.setLineDash([]);

    // kerbs: alternating dashes just inside each edge
    for (const side of [1, -1]) {
      ctx.strokeStyle = PALETTE.kerbRed;
      ctx.lineWidth = 9;
      ctx.setLineDash([16, 22]);
      for (const pass of [0, 1]) {
        if (pass === 1) { ctx.strokeStyle = PALETTE.kerbWhite; ctx.setLineDash([16, 22]); ctx.lineDashOffset = 19; }
        ctx.beginPath();
        for (let i = 0; i < track.samples.length - 1; i++) {
          const s = track.samples[i];
          const x = s[0] + s.nx * side * (ROAD_HALF_WIDTH - 6);
          const y = s[1] + s.ny * side * (ROAD_HALF_WIDTH - 6);
          i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.lineDashOffset = 0;
      }
      ctx.setLineDash([]);
    }

    // start/finish line: checkered band across the road
    const s = track.samples[track.startIndex];
    ctx.save();
    ctx.translate(s[0], s[1]);
    ctx.rotate(Math.atan2(s.ty, s.tx));
    const sq = 11;
    for (let r = 0; r < 2; r++) for (let c = -8; c < 8; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? PALETTE.startLine : '#22262f';
      ctx.fillRect(r * sq, c * sq, sq, sq);
    }
    ctx.restore();
  }

  drawItemBoxes(ctx, race) {
    for (const b of race.itemBoxes) {
      if (!b.active) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(performance.now() / 700);
      ctx.fillStyle = '#2c3550';
      ctx.fillRect(-14, -14, 28, 28);
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 3;
      ctx.strokeRect(-14, -14, 28, 28);
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 18px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, 1);
      ctx.restore();
    }
  }

  drawOils(ctx, race) {
    for (const o of race.oils) {
      ctx.fillStyle = '#15161c';
      ctx.beginPath();
      ctx.ellipse(o.x, o.y, 22, 16, o.life * 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b2e3d';
      ctx.beginPath();
      ctx.ellipse(o.x - 4, o.y - 3, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawKarts(ctx, race) {
    for (const k of race.karts) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.heading);
      ctx.scale(1.5, 1.5);
      // shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(-14, -11, 30, 24);
      // wheels
      ctx.fillStyle = '#191b22';
      ctx.fillRect(-13, -14, 9, 6);
      ctx.fillRect(-13, 8, 9, 6);
      ctx.fillRect(6, -14, 9, 6);
      ctx.fillRect(6, 8, 9, 6);
      // body
      ctx.fillStyle = k.accent;
      ctx.fillRect(-14, -10, 28, 20);
      ctx.fillStyle = k.color;
      ctx.fillRect(-9, -8, 20, 16);
      // driver helmet
      ctx.fillStyle = '#e8e4d8';
      ctx.beginPath();
      ctx.arc(2, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      // drift sparks / boost flame
      if (k.boostTime > 0) {
        ctx.fillStyle = PALETTE.boost;
        const f = 10 + Math.random() * 12;
        ctx.beginPath();
        ctx.moveTo(-14, -6); ctx.lineTo(-14 - f, 0); ctx.lineTo(-14, 6);
        ctx.fill();
      } else if (k.drifting) {
        ctx.fillStyle = '#cfd6e4';
        ctx.beginPath(); ctx.arc(-16, 14, 3 + Math.random() * 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(-16, -14, 3 + Math.random() * 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      if (k.shieldTime > 0) {
        ctx.strokeStyle = 'rgba(120,200,255,0.8)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(k.x, k.y, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      // name tag above AI karts
      if (!k.isPlayer) {
        ctx.fillStyle = 'rgba(238,241,245,0.85)';
        ctx.font = '11px ' + FONT;
        ctx.textAlign = 'center';
        ctx.fillText(k.name, k.x, k.y - 24);
      }
    }
  }

  drawRockets(ctx, race) {
    for (const r of race.rockets) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.heading);
      ctx.fillStyle = '#e5534b';
      ctx.fillRect(-10, -5, 20, 10);
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.moveTo(10, -5); ctx.lineTo(18, 0); ctx.lineTo(10, 5);
      ctx.fill();
      ctx.restore();
    }
  }

  drawHUD(ctx, race, uiState) {
    const W = this.canvas.width, H = this.canvas.height;
    const pad = 18 * this.dpr / 1;
    const px = (v) => v * this.scale; // logical px → canvas px
    const player = race.player;

    // top-left: lap + place panel
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, pad, pad, px(300), px(86), 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold ' + px(30) + 'px ' + FONT;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText('LAP ' + Math.min(player.lap + 1, LAPS) + '/' + LAPS, pad + px(18), pad + px(30));
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold ' + px(34) + 'px ' + FONT;
    ctx.fillText(ordinal(player.place), pad + px(170), pad + px(30));
    ctx.fillStyle = PALETTE.muted;
    ctx.font = px(20) + 'px ' + FONT;
    ctx.fillText(formatTime(race.time), pad + px(18), pad + px(62));

    // top-right: standings
    const standings = [...race.karts].sort((a, b) => a.place - b.place).slice(0, 6);
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, W - pad - px(190), pad, px(190), px(34) + px(26) * standings.length, 10);
    ctx.fill();
    standings.forEach((k, i) => {
      const y = pad + px(30) + px(26) * i;
      ctx.fillStyle = k.place === player.place ? PALETTE.text : PALETTE.muted;
      ctx.font = (k.isPlayer ? 'bold ' : '') + px(19) + 'px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(i + 1 + '. ' + k.name, W - pad - px(175), y);
      ctx.fillStyle = k.color;
      ctx.fillRect(W - pad - px(24), y - px(8), px(10), px(14));
    });

    // bottom-left: held item
    if (player.item) {
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, pad, H - pad - px(74), px(74), px(74), 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold ' + px(40) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(ITEM_GLYPH[player.item], pad + px(37), H - pad - px(37));
      ctx.fillStyle = PALETTE.text;
      ctx.font = px(15) + 'px ' + FONT;
      ctx.fillText(ITEM_NAME[player.item], pad + px(37), H - pad + px(22), px(120));
    }

    // bottom-centre: drift charge bar
    if (player.drifting) {
      const frac = Math.min(player.driftCharge / KART.driftChargeTime, 1);
      const bw = px(220), bx = W / 2 - bw / 2, by = H - pad - px(24);
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, bx, by, bw, px(16), 8);
      ctx.fill();
      ctx.fillStyle = frac >= 1 ? PALETTE.boost : '#6fb3e0';
      roundRect(ctx, bx + px(3), by + px(3), (bw - px(6)) * frac, px(10), 5);
      ctx.fill();
    }

    // bottom-right: minimap
    const track = race.track;
    const mw = px(180), mh = px(120);
    const mx = W - pad - mw, my = H - pad - mh;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, mx - px(10), my - px(10), mw + px(20), mh + px(20), 10);
    ctx.fill();
    const sw = (track.maxX - track.minX), sh = (track.maxY - track.minY);
    const s = Math.min(mw / sw, mh / sh);
    const tx = (x) => mx + (x - track.minX) * s, ty = (y) => my + (y - track.minY) * s;
    ctx.strokeStyle = PALETTE.road;
    ctx.lineWidth = 6;
    ctx.beginPath();
    track.samples.forEach((p, i) => i === 0 ? ctx.moveTo(tx(p[0]), ty(p[1])) : ctx.lineTo(tx(p[0]), ty(p[1])));
    ctx.stroke();
    ctx.strokeStyle = '#6e5637';
    ctx.lineWidth = 4;
    ctx.beginPath();
    track.shortcut.forEach((p, i) => i === 0 ? ctx.moveTo(tx(p[0]), ty(p[1])) : ctx.lineTo(tx(p[0]), ty(p[1])));
    ctx.stroke();
    for (const k of race.karts) {
      ctx.fillStyle = k.color;
      ctx.beginPath();
      ctx.arc(tx(k.x), ty(k.y), k.isPlayer ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // countdown lights
    if (race.state === 'countdown') {
      const n = Math.ceil(race.countdown);
      const cy = H * 0.5 - px(150);
      ctx.fillStyle = PALETTE.panel;
      roundRect(ctx, W / 2 - px(90), cy - px(70), px(180), px(140), 14);
      ctx.fill();
      ctx.fillStyle = n <= 1 ? '#5fd08a' : '#e5534b';
      ctx.font = 'bold ' + px(64) + 'px ' + FONT;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(Math.max(n, 1)), W / 2, cy - px(16));
      ctx.fillStyle = PALETTE.muted;
      ctx.font = px(20) + 'px ' + FONT;
      ctx.fillText('ARROWS / WASD drive · SHIFT drift · SPACE item', W / 2, cy + px(44));
    }

    // event toast (last race message)
    if (uiState.toast && uiState.toastUntil > performance.now()) {
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold ' + px(26) + 'px ' + FONT;
      ctx.textAlign = 'center';
      ctx.fillText(uiState.toast, W / 2, H - pad - px(56));
    }
  }

  drawResults(ctx, race) {
    const W = this.canvas.width, H = this.canvas.height;
    ctx.fillStyle = 'rgba(8,10,16,0.75)';
    ctx.fillRect(0, 0, W, H);
    const px = (v) => v * this.scale;
    const order = [...race.karts].sort((a, b) => a.place - b.place);
    ctx.textAlign = 'center';
    const won = race.player.place === 1;
    ctx.fillStyle = won ? PALETTE.gold : PALETTE.text;
    ctx.font = 'bold ' + px(52) + 'px ' + FONT;
    ctx.fillText(won ? 'You win the Circuit Rush!' : 'Race over — ' + ordinal(race.player.place) + ' place', W / 2, H / 2 - px(150));
    order.forEach((k, i) => {
      const y = H / 2 - px(70) + px(42) * i;
      ctx.fillStyle = k.isPlayer ? PALETTE.gold : PALETTE.text;
      ctx.font = (k.isPlayer ? 'bold ' : '') + px(26) + 'px ' + FONT;
      ctx.textAlign = 'left';
      ctx.fillText(i + 1 + '.  ' + k.name + '   ' + formatTime(k.finished ? k.finishTime : race.time), W / 2 - px(190), y);
      ctx.fillStyle = k.color;
      ctx.fillRect(W / 2 + px(210), y - px(11), px(16), px(22));
    });
    ctx.fillStyle = PALETTE.muted;
    ctx.font = px(22) + 'px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('Press ENTER to race again', W / 2, H / 2 + px(210));
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ordinal(n) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function formatTime(t) {
  const m = Math.floor(t / 60), s = Math.floor(t % 60), cs = Math.floor((t * 100) % 100);
  return m + ':' + String(s).padStart(2, '0') + '.' + String(cs).padStart(2, '0');
}
