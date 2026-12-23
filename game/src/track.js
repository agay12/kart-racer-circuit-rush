// The race track: a closed loop built from a Catmull-Rom spline through control
// points, sampled into centres, tangents and normals. Also a dirt shortcut that
// cuts across the infield. Surface lookup tells grass, road or shortcut.
import { KART } from './config.js';

// Control points of the circuit, in world metres. The world is about 3600x2400.
const CONTROL = [
  [600, 300], [1500, 220], [2400, 240], [3050, 420],
  [3250, 900], [2950, 1250], [2300, 1300], [1900, 1050],
  [1500, 900], [1150, 980], [900, 1300], [500, 1400],
  [260, 1050], [280, 620],
];

// The shortcut: an open polyline from a point near sample A to one near sample B,
// cutting the infield between the back straight and the final corner.
const SHORTCUT = [
  [2350, 1280], [1900, 1420], [1300, 1440], [1000, 1230], [930, 1040],
];

export const ROAD_HALF_WIDTH = 86;
export const SHORTCUT_HALF_WIDTH = 46;
const GRID = 96;

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildLoop(points, closed, samplesPerSeg) {
  const pts = closed
    ? [...points, points[0], points[1], points[2]]
    : [points[0], ...points, points[points.length - 1], points[points.length - 1]];
  const n = points.length - (closed ? 0 : 1);
  const out = [];
  for (let i = 0; i < n; i++) {
    const p0 = pts[i], p1 = pts[i + 1], p2 = pts[i + 2], p3 = pts[i + 3];
    const steps = closed ? samplesPerSeg : Math.max(1, samplesPerSeg - 1);
    for (let s = 0; s < steps; s++) out.push(catmull(p0, p1, p2, p3, s / samplesPerSeg));
  }
  if (closed) out.push(out[0].slice());
  return out;
}

function addNormals(samples, closed) {
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i], b = samples[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    a.nx = -dy / len; a.ny = dx / len;
    a.tx = dx / len; a.ty = dy / len;
  }
  if (closed) {
    const last = samples[samples.length - 2], first = samples[0];
    const dx = first[0] - last[0], dy = first[1] - last[1];
    const len = Math.hypot(dx, dy) || 1;
    last.nx = -dy / len; last.ny = dx / len;
    last.tx = dx / len; last.ty = dy / len;
    // copy edge vectors onto the duplicated closing sample
    samples[samples.length - 1].nx = first.nx; samples[samples.length - 1].ny = first.ny;
    samples[samples.length - 1].tx = first.tx; samples[samples.length - 1].ty = first.ty;
  }
  return samples;
}

export class Track {
  constructor() {
    this.samples = addNormals(buildLoop(CONTROL, true, 14), true);
    this.n = this.samples.length - 1; // number of distinct segments
    const sc = buildLoop(SHORTCUT, false, 6);
    this.shortcut = addNormals(sc, false);
    // Total track length in metres, from segment lengths.
    this.segLen = new Array(this.n);
    this.total = 0;
    for (let i = 0; i < this.n; i++) {
      const a = this.samples[i], b = this.samples[i + 1];
      this.segLen[i] = Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.total += this.segLen[i];
    }
    // Spatial buckets for fast surface lookup.
    this.minX = Infinity; this.minY = Infinity; this.maxX = -Infinity; this.maxY = -Infinity;
    for (const p of this.samples.concat(this.shortcut)) {
      this.minX = Math.min(this.minX, p[0]); this.maxX = Math.max(this.maxX, p[0]);
      this.minY = Math.min(this.minY, p[1]); this.maxY = Math.max(this.maxY, p[1]);
    }
    this.cols = Math.ceil((this.maxX - this.minX) / GRID) + 1;
    this.rows = Math.ceil((this.maxY - this.minY) / GRID) + 1;
    this.roadBuckets = this.bucket(this.samples, ROAD_HALF_WIDTH + 20);
    this.shortBuckets = this.bucket(this.shortcut, SHORTCUT_HALF_WIDTH + 20);
    // Start line sits a few samples in; the grid starts behind it.
    this.startIndex = Math.floor(this.n * 0.97);
    this.halfIndex = Math.floor(this.n * 0.5);
    // Shortcuts entry/exit sample markers for progress penalty bookkeeping.
    this.shortEntry = [this.nearest(this.shortcut[0][0], this.shortcut[0][1]).index, null];
    this.shortExit = this.nearest(this.shortcut[this.shortcut.length - 1][0], this.shortcut[this.shortcut.length - 1][1]).index;
  }

  bucket(samples, pad) {
    const buckets = new Map();
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      const c0 = Math.floor((p[0] - pad - this.minX) / GRID), c1 = Math.floor((p[0] + pad - this.minX) / GRID);
      const r0 = Math.floor((p[1] - pad - this.minY) / GRID), r1 = Math.floor((p[1] + pad - this.minY) / GRID);
      for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) {
        const k = c + ',' + r;
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(i);
      }
    }
    return buckets;
  }

  candidates(buckets, x, y) {
    const k = Math.floor((x - this.minX) / GRID) + ',' + Math.floor((y - this.minY) / GRID);
    return buckets.get(k) ?? null;
  }

  /** Nearest road sample to (x,y): { index, dist, side } — side is +1 left, -1 right of centre. */
  nearest(x, y) {
    const idx = this.candidates(this.roadBuckets, x, y);
    let best = -1, bestD = Infinity;
    if (idx) for (const i of idx) {
      const s = this.samples[i];
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best < 0) { // fallback: coarse scan every 8th sample
      for (let i = 0; i < this.n; i += 8) {
        const s = this.samples[i];
        const d = Math.hypot(s[0] - x, s[1] - y);
        if (d < bestD) { bestD = d; best = i; }
      }
    }
    const s = this.samples[best];
    const side = (x - s[0]) * s.nx + (y - s[1]) * s.ny;
    return { index: best, dist: bestD, side, sample: s };
  }

  /** Surface at a point: 'road', 'shortcut', 'grass'. */
  surfaceAt(x, y) {
    const idx = this.candidates(this.roadBuckets, x, y);
    if (idx) for (const i of idx) {
      const s = this.samples[i];
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d <= ROAD_HALF_WIDTH) return 'road';
    }
    const sidx = this.candidates(this.shortBuckets, x, y);
    if (sidx) for (const i of sidx) {
      const s = this.shortcut[i];
      const d = Math.hypot(s[0] - x, s[1] - y);
      if (d <= SHORTCUT_HALF_WIDTH) return 'shortcut';
    }
    return 'grass';
  }

  /** World position and heading at a track progress index, offset sideways. */
  poseAt(index, lateral) {
    const s = this.samples[index];
    return {
      x: s[0] + s.nx * lateral,
      y: s[1] + s.ny * lateral,
      heading: Math.atan2(s.ty, s.tx),
    };
  }

  /** Grid of start poses for KART_COUNT karts, staggered two-wide behind the line. */
  startGrid(count) {
    const poses = [];
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / 2);
      const col = i % 2 === 0 ? -1 : 1;
      const index = (this.startIndex - row * 7 + this.n) % this.n;
      poses.push({ ...this.poseAt(index, col * 34), index });
    }
    return poses;
  }

  /** Continuous progress in metres: lap * total + distance along lap, from kart sample index. */
  progressOf(kart) {
    let d = 0;
    for (let i = 0; i < kart.sampleIndex; i++) d += this.segLen[i];
    // fraction into current segment
    const s = this.samples[kart.sampleIndex], t = this.samples[kart.sampleIndex + 1] ?? s;
    const proj = ((kart.x - s[0]) * s.tx + (kart.y - s[1]) * s.ty);
    return kart.lap * this.total + Math.min(Math.max(d + proj, 0), this.total);
  }
}

/** Slowdown factors per surface, applied to a kart's target speed. */
export function surfaceSpeedFactor(surface) {
  if (surface === 'road') return 1;
  if (surface === 'shortcut') return 0.72;
  return KART.grassMaxSpeed / KART.maxSpeed;
}
