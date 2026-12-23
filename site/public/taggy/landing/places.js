// Paints the 18 places Taggy can fish, one pixel at a time. The colours and shapes follow
// the little maps in the game: blocky shores, a crescent moon, pines, the volcano.

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const scatter = (x, y) => (BAYER[(y & 3) << 2 | x & 3] + 0.5) / 16;
export const dither = () => 0.5;
export const pack = (r, g, b) => (0xff000000 | b << 16 | g << 8 | r) >>> 0;
export const colour = value => { const n = parseInt(value.slice(1), 16); return pack(n >> 16, n >> 8 & 255, n & 255); };
export function mix(a, b, t) {
  const part = shift => { const from = a >>> shift & 255; return from + ((b >>> shift & 255) - from) * t | 0; };
  return pack(part(0), part(8), part(16));
}
export function dice(seed) {
  return () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export class Picture {
  constructor(w, h) { this.w = w; this.h = h; this.data = new Uint32Array(w * h); }
  dot(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.data[y * this.w + x] = c; }
  tint(x, y, c, t) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) { const i = y * this.w + x; this.data[i] = mix(this.data[i], c, t); } }
  box(x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c); }
  disc(cx, cy, r, c, keep) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6 && (!keep || keep(x, y))) this.dot(cx + x, cy + y, typeof c === 'function' ? c(x, y) : c); }
}

function sky(p, stops) {
  const ramp = stops.map(colour), n = ramp.length - 1;
  for (let y = 0; y < p.h; y++) {
    const at = (y / (p.h - 1)) ** 1.12 * n, band = Math.min(n - 1, Math.floor(at)), f = Math.min(1, Math.max(0, (at - band - 0.5) * 1.7 + 0.5));
    for (let x = 0; x < p.w; x++) p.data[y * p.w + x] = ramp[band + (f > dither(x, y) ? 1 : 0)];
  }
}
/** A far away ridge right across the lake. */
function ridge(p, low, high, fill, seed, block = 5) {
  const roll = dice(seed), c = colour(fill), a = roll() * 9, b = roll() * 9;
  for (let x = 0; x < p.w; x++) {
    const at = Math.floor(x / block) * block, rise = low + (high - low) * (0.5 + 0.32 * Math.sin(at * 0.021 + a) + 0.18 * Math.sin(at * 0.063 + b));
    for (let y = 0; y < rise; y++) p.dot(x, p.h - 1 - y, c);
  }
}
/** One bank. It steps down towards the middle in blocks and has a lit edge, like the maps in the game. */
function shore(p, side, reach, height, [body, edge, dark], seed) {
  const roll = dice(seed), tops = [], c = [body, edge, dark].map(colour); let top = height;
  while (tops.length < reach) {
    for (let run = 5 + roll() * reach * 0.17 | 0; run-- && tops.length < reach;) tops.push(top);
    top = Math.max(4, top - (2 + roll() * height * 0.27 | 0)); if (roll() < 0.16) top += 6;
  }
  (p.land ||= []).push(side < 0 ? [0, reach] : [p.w - reach, p.w]);
  tops.forEach((t, i) => {
    const x = side < 0 ? i : p.w - 1 - i, next = tops[i + 1] ?? 0;
    for (let y = 0; y < t; y++) {
      const from = t - y, py = p.h - 1 - y;
      p.dot(x, py, from <= 2 || y >= next && t > next ? c[1] : dither(x, py) < from / height * 0.9 - 0.12 ? c[2] : c[0]);
    }
    if (i % 5 === 2 && roll() < 0.5) p.dot(x, p.h - t + 4 + roll() * 8, c[1]);
  });
  /** Where the ground is, some way in from the edge of the picture. */
  return at => { const i = Math.min(tops.length - 1, Math.max(0, Math.round(at))); return [side < 0 ? i : p.w - 1 - i, p.h - tops[i]]; };
}
function pine(p, [x, base], size, fill, lit, snow) {
  const c = colour(fill), l = colour(lit), s = snow && colour(snow); p.box(x, base - 3, 1, 3, c);
  for (let i = 0; i < size; i++) {
    const half = Math.floor((i % 5) * 0.55 + i / size * size * 0.2), y = base - 3 - size + i;
    for (let k = -half; k <= half; k++) p.dot(x + k, y, s && i % 5 < 2 ? s : k > half - 1 - half * 0.3 && half ? l : c);
  }
}
function tree(p, [x, base], r, fill, lit, trunk) {
  p.box(x, base - r, 2, r, colour(trunk)); const f = colour(fill), l = colour(lit);
  p.disc(x, base - r - r * 0.7, r, (dx, dy) => dx + dy < -r * 0.45 || (dx + dy < 0 && dither(x + dx, base + dy) < 0.4) ? l : f);
}
function cabin(p, [x, base], wall, roof, light, snow) {
  p.box(x - 9, base - 9, 18, 9, colour(wall)); for (let i = 0; i < 7; i++) p.box(x - 11 + i, base - 10 - i, 22 - i * 2, 1, colour(i > 4 && snow ? snow : roof));
  p.box(x + 5, base - 17, 3, 5, colour(roof)); p.box(x - 6, base - 6, 4, 4, colour(light)); p.box(x + 2, base - 7, 4, 7, colour(light)); p.box(x + 4, base - 7, 1, 7, colour(wall));
}
function stars(p, count, seed, tones, floor = 0.8) {
  const roll = dice(seed), c = tones.map(colour), list = [];
  for (let i = 0; i < count; i++) { const x = roll() * p.w | 0, y = roll() ** 1.3 * p.h * floor | 0, tone = c[roll() * c.length | 0]; if (roll() < 0.3) list.push({ x, y, c: tone, big: roll() < 0.35, phase: roll() * 7, pace: 0.8 + roll() * 1.8 }); else p.tint(x, y, tone, 0.35 + roll() * 0.4); }
  return list;
}
function crescent(p, x, y, r, fill) { p.disc(x, y, r, colour(fill), (dx, dy) => (dx - r * 0.55) ** 2 + (dy + r * 0.25) ** 2 > (r * 0.92) ** 2); }
function sun(p, x, y, r, fills) { const c = fills.map(colour); p.disc(x, y, r, (dx, dy) => { const at = (dy + r) / (2 * r) * (c.length - 1), n = Math.min(c.length - 2, Math.floor(at)); return c[n + (at - n > dither(x + dx, y + dy) ? 1 : 0)]; }); }
/** An island hanging in the air. */
function isle(p, x, y, w, [top, edge, rock, dark], seed, fall) {
  const roll = dice(seed), c = [top, edge, rock, dark].map(colour); let half = w / 2, row = 0;
  p.box(x - half, y, w, 2, c[1]); p.box(x - half + 1, y + 2, w - 2, 2, c[0]);
  for (row = 4; half > 1; row++) { half -= roll() * 1.7 * (24 / w + 0.35); for (let k = -half; k <= half; k++) p.dot(x + k, y + row, dither(x + k, y + row) < (k + half) / (2 * half) * 0.9 ? c[3] : c[2]); }
  if (fall) for (let j = 2; y + j < p.h; j++) for (let k = 0; k < 3; k++) if (dither(k + x, j) > j / (p.h - y) * 0.9) p.tint(x + w / 2 - 5 + k, y + j, colour(fall), k === 1 ? 0.8 : 0.5);
  return [x, y];
}
function volcano(p, x, w, h, [body, edge, lava, hot]) {
  (p.land ||= []).push([x - w / 2, x + w / 2]);
  const c = [body, edge, lava, hot].map(colour), base = p.h - 1;
  for (let y = 0; y < h; y++) { const half = 6 + (w / 2 - 6) * (1 - (Math.floor(y / 3) * 3) / h) ** 1.35; for (let k = -half; k <= half; k++) p.dot(x + k, base - y, k > half - 2 ? c[1] : dither(x + k, base - y) < (k + half) / (2 * half) * 0.45 ? c[1] : c[0]); }
  p.box(x - 5, base - h, 11, 2, c[2]);
  for (const [from, drift] of [[-2, -0.55], [2, 0.42], [4, 0.95]]) { let at = x + from; for (let y = 0; y < h * (from === 4 ? 0.55 : 1); y++) { at += Math.sin(y * 0.45 + from) * 0.5 + drift * 0.6; p.box(at, base - h + y, 2, 1, c[2]); if (y % 3) p.tint(at + 2, base - h + y, c[3], 0.8); } }
}
function icicles(p, count, long, tones, seed) {
  const roll = dice(seed), c = tones.map(colour);
  for (let i = 0; i < count; i++) { const x = roll() * p.w | 0, length = 8 + roll() ** 2 * long, half = 2 + roll() * 5; for (let y = 0; y < length; y++) { const w = half * (1 - y / length); for (let k = -w; k <= w; k++) p.dot(x + k, y, k < -w * 0.2 ? c[0] : k > w * 0.5 ? c[2] : c[1]); } }
}
function cloud(p, x, y, w, tones, seed) {
  const roll = dice(seed), c = tones.map(colour);
  for (let i = 0; i < w; i += 4) { const r = 2 + Math.sin(i / w * Math.PI) * (w * 0.13) * (0.6 + roll() * 0.6); for (let k = 0; k < 5; k++) for (let j = -r; j < 2; j++) p.dot(x + i + k, y + j, j < -r + 2 ? c[0] : dither(x + i + k, y + j) < (j + r) / r * 0.6 ? c[2] : c[1]); }
}
function coral(p, x, base, size, fill, tip, seed) {
  const roll = dice(seed), c = colour(fill), t = colour(tip);
  const grow = (gx, gy, left, lean) => { for (let i = 0; i < left; i++) { p.box(gx, gy, left > 7 ? 2 : 1, 1, i > left - 3 ? t : c); gy--; if (roll() < 0.35) gx += lean; if (i === left >> 1 && left > 5) { grow(gx, gy, left * 0.62 | 0, -lean || 1); } } };
  for (let i = 0; i < 4; i++) grow(x + (i - 1.5) * size * 0.4 | 0, base, size * (0.6 + roll() * 0.6) | 0, i < 2 ? -1 : 1);
}

const MOON = { shore: ['#2c5145', '#7d9c74', '#1f3f3a'], sky: ['#070a1c', '#0b1230', '#132047', '#1f2f62', '#33427a', '#57568f', '#84699d'], water: '#14223f', deep: '#080c1e', shine: '#f3dfc4', glint: '#6fa3b6', wood: ['#7a5a56', '#9a7568', '#4a3440', '#2c1f30'] };
const FROST = { shore: ['#7f9fb8', '#e4f5f1', '#5b7f9f'], sky: ['#081631', '#0f2a52', '#1a4675', '#336a97', '#6199b6', '#a5cfd6', '#d9efea'], water: '#1f4775', deep: '#0a1d3b', shine: '#f2ffff', glint: '#9ed4e2', wood: ['#8b8497', '#b9b3bf', '#575470', '#33344f'], bits: 'snow' };
const EMBER = { shore: ['#4b333a', '#a8644a', '#33222b'], sky: ['#130811', '#260e1b', '#451522', '#732427', '#a83c2a', '#dc6d36', '#f7ac58'], water: '#4a2030', deep: '#180a14', shine: '#ffd08a', glint: '#ff9447', wood: ['#7b5142', '#a87453', '#4a2f30', '#2a1a22'], bits: 'embers' };
const SKY = { shore: ['#75855f', '#dcdda9', '#56694f'], sky: ['#182457', '#2a4384', '#4972b1', '#7aa5cf', '#a9c9d8', '#d6dccb', '#f3e2b6'], water: '#3a5b95', deep: '#17244f', shine: '#fff3cf', glint: '#c6ecec', wood: ['#94795f', '#c0a27c', '#5f4d4c', '#3a3140'], isle: ['#7f9166', '#dfe0ab', '#a79a80', '#6f6a72'], cloud: ['#ffffff', '#dfe9ec', '#b3c8d8'] };
const VOID = { shore: ['#393356', '#8a7db3', '#272344'], sky: ['#020208', '#06050f', '#0c0a1d', '#15112f', '#201944', '#2f2459', '#44306f'], water: '#100f28', deep: '#04040c', shine: '#c9b8ff', glint: '#8579c4', wood: ['#5d5278', '#857aa5', '#383052', '#201a34'] };
const GLITCH = { shore: ['#3c6a69', '#94cab8', '#274a55'], sky: ['#0d0619', '#1a0c30', '#2c144c', '#452066', '#63307f', '#874795', '#b166ac'], water: '#2c1a4c', deep: '#0f0720', shine: '#ffc0f4', glint: '#d483e0', wood: ['#8b5d8c', '#c48abb', '#523660', '#2d1d3d'], bits: 'blocks' };

const STARLIGHT = ['#ffffff', '#cfd8ff', '#ffe9c9'];
/** What makes each place its own. `p` is everything above the water, `w` is its width and `u` a size that suits it. */
const PLACES = {
  dock: { ...MOON, light: [0.63, 0.3], paint(p, w, u) {
    const twinkle = stars(p, w / 5, 3, STARLIGHT); crescent(p, w * 0.63, p.h * 0.3, 9, '#f6e4c8'); ridge(p, 9, 24, '#2c3a6b', 11); ridge(p, 3, 15, '#22335a', 29);
    const left = shore(p, -1, u * 0.86, 50, MOON.shore, 5), right = shore(p, 1, u * 0.8, 45, MOON.shore, 8);
    for (const [at, r] of [[8, 9], [24, 7], [42, 6]]) tree(p, left(at), r, '#274b40', '#5f8a68', '#4a3440');
    cabin(p, right(18), '#5b4048', '#8b5a55', '#ffc56b'); tree(p, right(44), 7, '#274b40', '#5f8a68', '#4a3440'); tree(p, right(3), 8, '#274b40', '#5f8a68', '#4a3440'); return { twinkle, flies: '#ffd978' };
  } },
  reef: { ...MOON, water: '#123a52', light: [0.7, 0.26], paint(p, w, u) {
    const twinkle = stars(p, w / 6, 7, STARLIGHT); crescent(p, w * 0.7, p.h * 0.26, 8, '#f6e4c8'); ridge(p, 6, 19, '#25406b', 17); ridge(p, 2, 10, '#1d3558', 5);
    const left = shore(p, -1, u * 0.7, 36, MOON.shore, 21), right = shore(p, 1, u * 0.5, 30, MOON.shore, 33); tree(p, left(10), 8, '#274b40', '#5f8a68', '#4a3440'); tree(p, left(30), 6, '#274b40', '#5f8a68', '#4a3440'); tree(p, right(12), 7, '#274b40', '#5f8a68', '#4a3440'); return { twinkle, corals: [['#ff6fb0', '#ffc2dd'], ['#35c8c0', '#a8fff0'], ['#9a6bff', '#dcc8ff'], ['#ff9a5a', '#ffe0b0']] };
  } },
  trench: { ...MOON, sky: ['#04061a', '#070c26', '#0c1638', '#13214c', '#1d2e60', '#2f3f74', '#4b5186'], water: '#0b1633', deep: '#02030c', light: [0.62, 0.32], paint(p, w, u) {
    const twinkle = stars(p, w / 3.4, 13, STARLIGHT); sun(p, w * 0.62, p.h * 0.32, 8, ['#fff5df', '#f0dcc4', '#cbbfc6']); p.disc(w * 0.62 + 3, p.h * 0.32 - 2, 2, colour('#d9c8c0')); p.disc(w * 0.62 - 3, p.h * 0.32 + 3, 1, colour('#c6b8ba'));
    ridge(p, 12, 30, '#17244e', 41); shore(p, -1, u * 0.95, 72, ['#25433f', '#64836a', '#182f33'], 3); shore(p, 1, u * 0.9, 80, ['#25433f', '#64836a', '#182f33'], 14); return { twinkle, jellies: '#7df0ff' };
  } },
  lake: { ...FROST, light: [0.5, 0.2], paint(p, w, u) {
    const twinkle = stars(p, w / 7, 19, ['#ffffff', '#d5f5ff'], 0.5); ridge(p, 22, 58, '#4f83a6', 9, 4); ridge(p, 8, 30, '#3a6b92', 23, 4);
    const left = shore(p, -1, u * 0.84, 44, FROST.shore, 12), right = shore(p, 1, u * 0.86, 48, FROST.shore, 26);
    for (const [at, size] of [[7, 27], [21, 22], [36, 18], [50, 13]]) pine(p, left(at), size, '#34607a', '#5c8ca0', '#eefaf7'); for (const [at, size] of [[5, 24], [42, 20], [55, 14]]) pine(p, right(at), size, '#34607a', '#5c8ca0', '#eefaf7'); cabin(p, right(24), '#6a5566', '#8a6a70', '#ffcf80', '#f2ffff'); return { twinkle, aurora: ['#6ff0c0', '#63c8ff'], floes: '#d9eff2' };
  } },
  icecave: { ...FROST, sky: ['#071631', '#0b2347', '#123a66', '#1f5a88', '#3a83a9', '#77b7cb', '#c9edf0'], water: '#164a78', light: [0.56, 0.62], bits: 'dust', paint(p, w, u) {
    ridge(p, 5, 18, '#4f8fb0', 31, 4); shore(p, -1, u, 84, ['#2c5f8a', '#8cc8da', '#1c4570'], 6); shore(p, 1, u * 0.96, 78, ['#2c5f8a', '#8cc8da', '#1c4570'], 17); icicles(p, w / 9, 46, ['#9ddcea', '#4b8db4', '#28608e'], 4); icicles(p, w / 14, 26, ['#e6ffff', '#8ccbdd', '#4b8db4'], 15); return { floes: '#bfe6ee', crystals: ['#7fe9ff', '#e4ffff'] };
  } },
  glacierpass: { ...FROST, light: [0.52, 0.2], paint(p, w, u) {
    const c = ['#e9f7f5', '#a9cbd8', '#6f9dbb'].map(colour), x = w * 0.52, h = 74; (p.land ||= []).push([x - 85, x + 85]); for (let y = 0; y < h; y++) { const half = y * 1.15 + Math.sin(y * 0.8) * 2; for (let k = -half; k <= half; k++) p.dot(x + k, p.h - h + y, y < 26 + Math.sin(k * 0.7) * 6 ? (k < half * 0.15 ? c[0] : c[1]) : dither(x + k, y) < (k + half) / (2 * half) ? c[2] : c[1]); }
    ridge(p, 6, 20, '#4f83a6', 13, 4); const left = shore(p, -1, u * 0.95, 92, ['#8db4c9', '#f1ffff', '#6590b0'], 18), right = shore(p, 1, u * 0.9, 88, ['#8db4c9', '#f1ffff', '#6590b0'], 9); pine(p, left(44), 17, '#34607a', '#5c8ca0', '#eefaf7'); pine(p, right(40), 19, '#34607a', '#5c8ca0', '#eefaf7'); return { floes: '#e9fbfb' };
  } },
  volcano: { ...EMBER, light: [0.66, 0.5], paint(p, w, u) { ridge(p, 8, 24, '#5a262b', 7); volcano(p, w * 0.66 | 0, u * 1.25, 66, ['#33202a', '#5c3536', '#ff8a35', '#ffb04d']); shore(p, -1, u * 0.8, 42, EMBER.shore, 16); shore(p, 1, u * 0.62, 34, EMBER.shore, 2); return { smoke: [0.66, 66] }; } },
  lavastream: { ...EMBER, water: '#7a2a1e', deep: '#2a0b10', glint: '#ffc04a', shine: '#ffe58a', light: [0.6, 0.6], paint(p, w, u) {
    ridge(p, 14, 40, '#4a1d26', 27, 4); volcano(p, w * 0.6 | 0, u * 0.7, 38, ['#2f1c26', '#573034', '#ff8a35', '#ffb04d']); shore(p, -1, u * 0.7, 54, ['#2c1d26', '#e0713a', '#1c1119'], 24); shore(p, 1, u * 0.95, 62, ['#2c1d26', '#e0713a', '#1c1119'], 11); return { rocks: ['#24161f', '#5e3330'], smoke: [0.6, 38] };
  } },
  cindercoast: { ...EMBER, sky: ['#1b0a1c', '#3a1229', '#6b1f33', '#a5383a', '#dd6640', '#f79a4e', '#ffd077'], water: '#8a3a35', light: [0.6, 0.86], paint(p, w, u) { sun(p, w * 0.6, p.h - 9, 27, ['#fff1b8', '#ffd977', '#ffac55', '#f97b4e']); ridge(p, 2, 12, '#7c2c34', 3); shore(p, -1, u * 0.72, 38, EMBER.shore, 31); shore(p, 1, u * 0.6, 50, EMBER.shore, 19); return {}; } },
  cloudsea: { ...SKY, light: [0.56, 0.3], paint(p, w, u) {
    cloud(p, w * 0.1, p.h * 0.36, 60, SKY.cloud, 3); cloud(p, w * 0.78, p.h * 0.24, 74, SKY.cloud, 9); ridge(p, 3, 12, '#8fb4cc', 6); tree(p, isle(p, w * 0.585, p.h * 0.4, 48, SKY.isle, 4, '#ffffff'), 7, '#6f8a5a', '#a9bd7c', '#5f4d4c'); tree(p, isle(p, w * 0.76, p.h * 0.36, 30, SKY.isle, 12), 5, '#6f8a5a', '#a9bd7c', '#5f4d4c'); isle(p, w * 0.86, p.h * 0.5, 40, SKY.isle, 21, '#ffffff');
    const left = shore(p, -1, u * 0.8, 40, SKY.shore, 10); shore(p, 1, u * 0.5, 26, SKY.shore, 28); tree(p, left(12), 8, '#6f8a5a', '#a9bd7c', '#5f4d4c'); tree(p, left(33), 6, '#6f8a5a', '#a9bd7c', '#5f4d4c'); return { mist: '#eef6f6' };
  } },
  stormpeak: { ...SKY, shore: ['#4c5a5e', '#9fb0a4', '#364549'], sky: ['#0c1124', '#151d3a', '#212d52', '#33436b', '#4c5f84', '#6e829c', '#98a8b0'], water: '#28385f', deep: '#0b1226', shine: '#ffffff', glint: '#9fc3d4', light: [0.6, 0.3], bits: 'rain', paint(p, w, u) {
    const c = ['#5a6a78', '#3b4960', '#2b374c'].map(colour), x = w * 0.6, h = 76; (p.land ||= []).push([x - 46, x + 46]); for (let y = 0; y < h; y++) { const half = 2 + (Math.floor(y / 4) * 4) * 0.62; for (let k = -half; k <= half; k++) p.dot(x + k, p.h - h + y, k < -half + 2 ? c[0] : dither(x + k, y) < (k + half) / (2 * half) ? c[2] : c[1]); }
    for (let i = 0; i < w / 46; i++) cloud(p, i * 46 - 14, 15 + (i * 37 % 13), 66, ['#6f7f94', '#46546f', '#2f3b56'], i + 2); shore(p, -1, u * 0.84, 48, ['#4c5a5e', '#9fb0a4', '#364549'], 15); shore(p, 1, u * 0.6, 40, ['#4c5a5e', '#9fb0a4', '#364549'], 7); return { storm: true };
  } },
  sunpond: { ...SKY, sky: ['#34315f', '#6a4a7c', '#a76a86', '#dd957f', '#f6bf7f', '#fddc98', '#fff0c4'], shore: ['#8b8a55', '#f7e8a6', '#6a6d49'], water: '#c98a5c', deep: '#5e3a4c', shine: '#fff8d6', glint: '#fff0b0', light: [0.55, 0.42], paint(p, w, u) {
    sun(p, w * 0.55, p.h * 0.42, 17, ['#fffbe6', '#fff1b4', '#ffdf86']); cloud(p, w * 0.14, p.h * 0.5, 70, ['#fff6de', '#f8d3b0', '#d99a93'], 5); cloud(p, w * 0.72, p.h * 0.34, 82, ['#fff6de', '#f8d3b0', '#d99a93'], 8); isle(p, w * 0.8, p.h * 0.6, 34, ['#9a9a5c', '#fbeeb0', '#b98c6c', '#86606a'], 6); const left = shore(p, -1, u * 0.78, 34, ['#8b8a55', '#f7e8a6', '#6a6d49'], 22); shore(p, 1, u * 0.6, 28, ['#8b8a55', '#f7e8a6', '#6a6d49'], 13); tree(p, left(14), 8, '#8f8f4e', '#d9cf7c', '#6b4a4c'); return { flies: '#fffbe0' };
  } },
  voidgate: { ...VOID, light: [0.6, 0.42], paint(p, w, u) {
    const twinkle = stars(p, w / 2.6, 23, ['#ffffff', '#c9b8ff', '#9fd0ff']), x = w * 0.6 | 0, y = p.h * 0.42 | 0, ring = ['#ffffff', '#e7b6ff', '#a45cf0', '#5a2fae'].map(colour);
    for (let dy = -34; dy <= 34; dy++) for (let dx = -52; dx <= 52; dx++) { const d = Math.hypot(dx, dy), disk = Math.hypot(dx / 2.1, dy * 2.6); if (d < 18) p.dot(x + dx, y + dy, 0xff000000); else if (d < 25) p.dot(x + dx, y + dy, ring[Math.min(3, (d - 18) / 7 * 3.4 + dither(dx, dy) * 0.9 | 0)]); if (disk > 14 && disk < 24 && (dy > 0 || d > 25)) p.dot(x + dx, y + dy, ring[Math.min(3, (disk - 14) / 10 * 3.2 + dither(dx, dy) * 0.9 | 0)]); }
    ridge(p, 2, 11, '#1d1838', 5); shore(p, -1, u * 0.8, 46, VOID.shore, 4); shore(p, 1, u * 0.55, 34, VOID.shore, 20); return { twinkle };
  } },
  blackreef: { ...VOID, light: [0.72, 0.24], paint(p, w, u) { const twinkle = stars(p, w / 3.4, 5, ['#ffffff', '#c9b8ff', '#9fd0ff']); ridge(p, 5, 18, '#181431', 33); shore(p, -1, u * 0.75, 40, VOID.shore, 9); shore(p, 1, u * 0.7, 52, VOID.shore, 30); return { twinkle, corals: [['#5b3fd0', '#b79bff'], ['#2f6fd8', '#8fe0ff'], ['#a03fc8', '#ff9bf0'], ['#3a3380', '#8d86ff']] }; } },
  starwell: { ...VOID, sky: ['#03030b', '#070616', '#0e0b28', '#19123f', '#2a1c5b', '#432a78', '#66418f'], light: [0.58, 0.3], paint(p, w, u) {
    const roll = dice(40), tones = ['#5b3aa8', '#a45cd8', '#f0b0ff', '#8fc6ff'].map(colour); for (let i = 0; i < w * 14; i++) { const at = roll(), spread = (roll() + roll() + roll() - 1.5) * 30 * (0.5 + Math.sin(at * 3.1)), x = at * w, y = p.h * 0.72 - at * p.h * 0.62 + spread; if (dither(x, y) < 0.62) p.tint(x, y, tones[Math.min(3, Math.max(0, 2 - Math.abs(spread) / 7 + roll() * 1.5 | 0))], 0.34); }
    const twinkle = stars(p, w / 1.6, 31, ['#ffffff', '#ffe9c9', '#c9b8ff', '#9fd0ff']); ridge(p, 2, 9, '#241a4a', 14); shore(p, -1, u * 0.66, 30, VOID.shore, 12); shore(p, 1, u * 0.5, 22, VOID.shore, 25); return { twinkle, meteors: true };
  } },
  mirrorlake: { ...GLITCH, light: [0.61, 0.3], paint(p, w, u) { const twinkle = stars(p, w / 6, 9, ['#ffffff', '#ffc0f4', '#a8ffe8']); sun(p, w * 0.61, p.h * 0.32, 11, ['#ffe0ff', '#ff9be8', '#b45cf0']); ridge(p, 6, 20, '#4a2570', 8); shore(p, -1, u * 0.82, 44, GLITCH.shore, 5); shore(p, 1, u * 0.82, 44, GLITCH.shore, 5); return { twinkle, twin: true, still: true }; } },
  rift: { ...GLITCH, light: [0.62, 0.45], paint(p, w, u) {
    const twinkle = stars(p, w / 7, 15, ['#ffffff', '#ffc0f4']), roll = dice(8), c = ['#ffffff', '#ff7ae8', '#7affe6', '#8a4cff', '#1a0730'].map(colour), x = w * 0.62;
    for (let i = 0; i < 250; i++) { const y = roll() * p.h * 0.92, open = Math.sin(y / p.h * Math.PI) * 17, off = (roll() + roll() - 1) * open * 1.7, size = 2 + (roll() * 3 | 0) * 2, near = Math.abs(off) / (open + 1); p.box(Math.round((x + off) / 2) * 2, Math.round(y / 2) * 2, size, size, c[near < 0.45 ? 4 : near < 0.8 ? 3 : near < 1.15 ? 1 + (roll() * 2 | 0) : 0]); }
    ridge(p, 4, 14, '#4a2570', 18); shore(p, -1, u * 0.8, 46, GLITCH.shore, 27); shore(p, 1, u * 0.62, 38, GLITCH.shore, 6); return { twinkle };
  } },
  endwater: { ...GLITCH, sky: ['#07030f', '#110822', '#210f3b', '#391a57', '#5a2b76', '#8a4798', '#d47fc0'], light: [0.6, 0.94], paint(p, w) { const twinkle = stars(p, w / 3, 27, ['#ffffff', '#ffc0f4', '#a8ffe8']); sun(p, w * 0.6, p.h - 1, 15, ['#fffbff', '#ffd9f6', '#ff9be8']); return { twinkle, still: true }; } },
};

/** Paints everything above the water at one spot and says what should move there. */
export function paintPlace(id, width, height) {
  const place = PLACES[id], picture = new Picture(width, height); sky(picture, place.sky);
  const bare = picture.data.slice(), extras = place.paint(picture, width, Math.min(130, width * 0.3)) || {}, open = i => picture.data[i] === bare[i];
  // Stars and northern lights stay behind whatever stands in front of the sky.
  extras.twinkle = extras.twinkle?.filter(star => open(star.y * width + star.x)); if (extras.aurora) extras.sky = Uint8Array.from(bare, (_, i) => open(i));
  return { picture, extras, light: [place.light[0] * width, place.light[1] * height], bits: place.bits, wood: place.wood.map(colour), ...Object.fromEntries(['water', 'deep', 'shine', 'glint'].map(name => [name, colour(place[name])])) };
}
export { coral };
