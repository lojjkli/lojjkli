// The lake: Taggy on his dock, the water, his line and whatever is on the end of it.
// It is drawn at a third of the screen's size and scaled up, so every pixel stays square.
import { createTaggy, SEAT } from './taggy3d.js';
import { paintPlace, Picture, mix, dither, scatter, dice, coral, colour } from './places.js';
import { calm, signedIn } from './stage.js';
import { sprite } from './odds.js';

const PAD = 10, HIM = { w: 136, h: 104, unit: 26, centre: [0.82, -0.12] };
const LAMPS = { moonwater: '#ffd98a', frostlands: '#ffd98a', emberlands: '#ffb45a', skyisles: '#ffe9a8', deepvoid: '#c79bff', glitchlands: '#8dffe4' };
const css = (c, a = 1) => `rgba(${c & 255},${c >>> 8 & 255},${c >>> 16 & 255},${a})`;
const ease = t => 1 - (1 - t) ** 3, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const surface = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/** For a device without 3D: a picture of him, taken from the same view. He holds his rod and that is all he does. */
function picture(him) {
  const art = new Image(), puppet = { project: () => [0, -1.282], rodTip: null, headAt: [0.343, 0.47], render() {}, react() {}, look() {} };
  art.onload = () => { him.getContext('2d')?.drawImage(art, 0, 0); puppet.rodTip = [0.823, 0.395]; }; art.src = '/taggy/assets/taggy-fishes.png';
  return puppet;
}

export function createPond(canvas, { onBite }) {
  const ctx = canvas.getContext('2d'), him = surface(HIM.w, HIM.h), taggy = createTaggy(him, { pixel: true }) || picture(him);
  const pose = surface(HIM.w, HIM.h), ink = pose.getContext('2d'), back = surface(1, 1), wash = back.getContext('2d');
  let W = 0, H = 0, scale = 3, horizon = 0, end = 0, deck = 0, spot = null, place, mirror, image, pixels, old = null, dissolve = 1;
  let glints = [], bits = [], shadows = [], dock, lamp, seat = [0, 0], tip = [0, 0], caught = 0;
  let state = 'idle', since = 0, clock = 0, line = null, drops = [], rings = [], held = null, visible = false, frameId = 0, last = 0, bucketHop = 0, finish = null, waited = 0, first = true, pokes = 0;
  Object.assign(taggy, { sitting: true, holdingRod: true, yaw: 0.52, rest: 0, units: HIM.h / HIM.unit, centre: HIM.centre });

  // --- fish pictures: they are drawn on a 32 x 32 grid, so that is the size used here ---
  const sprites = new Map();
  /** The outline of a fish, filled with one colour. */
  function shape(art, fill) { const c = surface(32, 32), x = c.getContext('2d'); x.drawImage(art, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = fill; x.fillRect(0, 0, 32, 32); return c; }
  function fishArt(id) {
    if (!sprites.has(id)) {
      const art = { real: surface(32, 32), dark: null, ready: false }, picture = new Image(); sprites.set(id, art);
      picture.onload = () => { const c = art.real.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(picture, 0, 0, 32, 32); art.dark = shape(art.real, '#04030c'); art.ready = true; if (calm.matches) draw(0); };
      picture.src = sprite({ id });
    }
    return sprites.get(id);
  }

  // --- things that only change with the place or the size ---
  /** Where the line goes in, unless you choose the spot yourself. */
  const hook = () => [Math.round(W * (W < 260 ? 0.74 : 0.565)), Math.round(horizon + (H - horizon) * (W < 260 ? 0.42 : 0.47))];
  function measure() {
    const box = canvas.parentElement.getBoundingClientRect(); if (!box.width) return;
    const step = box.width < 700 ? 2 : box.width > 2100 ? 4 : 3, w = Math.ceil(box.width / step), h = Math.ceil(box.height / step); if (w === W && h === H) return;
    scale = step; W = w; H = h;
    canvas.width = back.width = W; canvas.height = back.height = H; canvas.style.width = W * scale + 'px'; canvas.style.height = H * scale + 'px'; old = null; dissolve = 1;
    horizon = Math.round(H * 0.47); deck = Math.round(H * (W < 260 ? 0.6 : 0.665));
    const wrap = Math.min(1176, box.width * 0.9); end = Math.round(((box.width - wrap) / 2 + wrap * (W < 260 ? 0.44 : 0.36)) / scale);
    if (spot) build(); if (line) { [line.x, line.y] = hook(); line.from = null; } draw(0);
  }
  function build() {
    place = paintPlace(spot.id, W, horizon); const roll = dice(W + spot.id.length * 7), deep = H - horizon, wide = W + PAD * 2, water = new Picture(wide, deep);
    for (let r = 0; r < deep; r++) {
      const from = Math.max(0, horizon - 1 - Math.floor(r * 0.94)) * W, depth = Math.floor(r / deep * 6) / 6, base = mix(place.water, place.deep, depth ** 0.9);
      for (let x = 0; x < wide; x++) water.data[r * wide + x] = mix(place.picture.data[from + clamp(x - PAD, 0, W - 1)], base, clamp(0.56 + 0.32 * depth ** 0.75, 0, 1));
    }
    // Where land stands in the water: one dark row, and broken light under it.
    for (const [a, b] of place.picture.land || []) for (let x = Math.max(0, Math.round(a)); x < Math.min(W, b); x++) { water.data[PAD + x] = mix(place.deep, place.water, 0.2); if ((x * 7 + (x >> 3) * 5) % 13 < 9) water.data[wide + PAD + x] = mix(place.water, place.glint, 0.42); }
    for (const [i, [fill, glow]] of (place.extras.corals || []).entries()) for (let n = 0; n < Math.ceil(W / 150); n++) coral(water, W * (0.36 + 0.6 * ((i * 0.27 + n * 0.41) % 1)) | 0, deep * (0.36 + ((i * 3 + n * 5) % 4) * 0.13) | 0, 9 + i * 2 + n * 3, fill, glow, i * 9 + n);
    mirror = water; image = new ImageData(W, H); pixels = new Uint32Array(image.data.buffer);
    const [lx] = place.light;
    glints = Array.from({ length: Math.round(W * 0.42) }, (_, i) => { const near = i % 5 < 2, r = 1 + roll() ** 1.6 * (deep - 3) | 0; return { r, x: near ? lx + (roll() + roll() - 1) * (7 + r * 0.34) : roll() * W, w: 2 + (r / 15 | 0) + (roll() * 4 | 0), phase: roll() * 7, pace: 0.7 + roll() * 1.7, near }; });
    bits = Array.from({ length: place.bits ? Math.round(W / (place.bits === 'rain' ? 3.4 : place.bits === 'snow' ? 5.5 : 11)) : 0 }, () => ({ x: roll() * W, y: roll() * H, z: 0.35 + roll() * 0.65, phase: roll() * 7 }));
    shadows = [0, 1, 2].map(i => ({ id: ['perch', 'carp', 'minnow'][i], x: roll() * W, r: deep * (0.24 + 0.2 * i), way: i % 2 ? -1 : 1, pace: 5 + roll() * 6 }));
    buildDock();
  }
  function buildDock() {
    const [base, light, dark, black] = place.wood, roll = dice(4), width = end + 3, top = 40, p = new Picture(width, H - deck + top), y0 = top;
    for (let x = 0; x < end; x++) {
      const plank = Math.floor((end - 1 - x) / 9), gap = (end - 1 - x) % 9 === 8, tone = [0, 0.35, 0.12, 0.5][plank % 4];
      const lit = Math.abs(plank - 8) < 2 ? 0.42 : 0, warm = colour(LAMPS[spot.world]);
      for (let y = -5; y < 0; y++) p.dot(x, y0 + y, gap ? mix(dark, warm, lit * 0.4) : mix(y === -5 ? mix(base, dark, 0.5) : mix(base, light, y === -1 ? 0.9 : tone), warm, lit));
      for (let y = 0; y < 5; y++) p.dot(x, y0 + y, gap ? black : y === 4 ? black : mix(dark, base, y === 0 ? 0.55 : 0.12 + tone * 0.2));
      for (let y = 5; y < 13; y++) if (dither(x, y) > (y - 5) / 8) p.dot(x, y0 + y, mix(black, place.deep, 0.5));
    }
    for (let i = 0, x = end - 8; x > -6; i++, x -= 45) {
      const cap = -11; for (let y = cap; y < 23; y++) for (let k = 0; k < 5; k++) { if (y > -1 && y < 5) continue; const c = y === cap ? light : k === 0 ? light : k > 2 ? dark : base; p.dot(x + k, y0 + y, y > 4 ? mix(c, black, 0.35) : c); }
    }
    const pole = end - 86, glow = colour(LAMPS[spot.world]);
    p.box(pole, y0 - 38, 2, 33, dark); p.box(pole, y0 - 38, 1, 33, base); p.box(pole, y0 - 38, 9, 1, base); p.box(pole + 7, y0 - 37, 1, 2, dark); p.box(pole + 5, y0 - 35, 5, 1, black); p.box(pole + 5, y0 - 34, 5, 5, glow); p.box(pole + 7, y0 - 34, 1, 5, mix(glow, 0xffffffff, 0.75)); p.box(pole + 5, y0 - 29, 5, 1, black);
    dock = toCanvas(p); dock.top = top; lamp = { x: pole + 7, y: deck - 32, c: glow };
    // Taggy sits on the front edge of the last planks.
    const f = 2 / taggy.units, a = HIM.w / HIM.h, v = taggy.project(0, SEAT, 0.17)[1]; seat = [Math.round(end - 25 - (1 - HIM.centre[0] * f / a) / 2 * HIM.w), Math.round(deck - (1 - (v - HIM.centre[1]) * f) / 2 * HIM.h)];
  }
  function toCanvas(p) { const c = surface(p.w, p.h); c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(p.data.buffer), p.w, p.h), 0, 0); return c; }

  // --- every frame ---
  const put = (x, y, c, a) => { x |= 0; y |= 0; if (x >= 0 && x < W && y >= 0 && y < H) { const i = y * W + x; pixels[i] = a === undefined ? c : mix(pixels[i], c, a); } };
  function paintBack(t) {
    const { extras } = place, step = t, deep = H - horizon, wide = W + PAD * 2, lively = extras.still ? 0.4 : 1;
    pixels.set(place.picture.data);
    for (const star of extras.twinkle || []) { const on = Math.sin(t * star.pace + star.phase); if (on > -0.2) { put(star.x, star.y, star.c, 0.5 + on * 0.5); if (star.big && on > 0.6) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(star.x + dx, star.y + dy, star.c, 0.4); } }
    if (extras.aurora) aurora(step, extras.aurora.map(colour), extras.sky);
    if (extras.smoke) smoke(t, extras.smoke);
    if (extras.storm) storm(t);
    if (extras.meteors) { const n = Math.floor(t / 3.7), at = (t / 3.7 - n) * 3.7, roll = dice(n), mx = roll() * W, my = roll() * horizon * 0.4; if (at < 0.6) for (let k = 0; k < 15; k++) put(mx + at * 150 - k * 2, my + at * 58 - k * 0.78, 0xffffffff, (1 - k / 15) * (1 - at / 0.6)); }
    for (let r = 0; r < deep; r++) {
      const fat = 1 + (r / 34 | 0), row = Math.floor(r / fat) * fat, reach = (0.7 + r * 0.036) * lively, off = Math.round(Math.sin(row * 0.66 - step * 2.3) * reach * 0.55 + Math.sin(row * 0.21 + step * 1.25) * reach * 0.75), from = r * wide + PAD + off;
      pixels.set(mirror.data.subarray(from, from + W), (horizon + r) * W);
    }
    for (const g of glints) { const on = Math.sin(t * g.pace + g.phase); if (on > (g.near ? 0 : 0.42)) for (let k = 0; k < g.w; k++) put(g.x + k + Math.sin(t * 0.7 + g.phase) * 2, horizon + g.r, g.near ? place.shine : place.glint, g.near ? 0.72 : 0.5); }
    if (extras.mist) { const c = colour(extras.mist); for (let r = -3; r < 24; r++) for (let x = 0; x < W; x++) if (Math.sin(x * 0.045 + step * 0.4 + r * 0.6) + Math.sin(x * 0.017 - step * 0.25 + r * 0.3) - Math.abs(r - 8) * 0.075 > 0.25 + dither(x, r + 4) * 0.8) put(x, horizon + r, c, 0.55); }
    if (extras.rocks) for (const [at, r, w] of [[0.47, 6, 26], [0.74, 14, 34], [0.61, 32, 20], [0.88, 44, 40]]) { const [body, lit] = extras.rocks.map(colour); for (let y = 0; y < w * 0.28; y++) { const half = w / 2 * Math.sqrt(y / (w * 0.28)); for (let k = -half; k < half; k++) put(at * W + k, horizon + r - w * 0.28 + y, k > half - 2 || y < 1 ? lit : body); } for (let k = -w / 2; k < w / 2; k++) if (Math.sin(k + step * 5) > -0.3) put(at * W + k, horizon + r, place.shine, 0.85); }
    if (extras.floes) for (const [i, [at, r, w]] of [[0.52, 7, 22], [0.71, 15, 32], [0.93, 26, 40], [0.45, 27, 18]].entries()) { const c = colour(extras.floes), y = horizon + r + Math.round(Math.sin(step * 1.1 + i * 2) * 0.7), x = Math.round(at * W + Math.sin(t * 0.13 + i) * 4); for (let k = 0; k < w; k++) { put(x + k, y, c); if (k > 1 && k < w - 3) put(x + k, y - 1, c); put(x + k, y + 1, mix(c, place.water, 0.45)); if (dither(k, r) < 0.5) put(x + k, y + 2, place.deep, 0.35); } }
    if (extras.crystals) for (let i = 0; i < 26; i++) { const roll = dice(i * 77), x = roll() * W, y = roll() * horizon, on = Math.sin(t * (1 + roll()) + i * 2); if (on > 0.55 && (x < W * 0.26 || x > W * 0.76)) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, colour(extras.crystals[dx || dy ? 0 : 1]), 0.85); }
    if (extras.jellies) for (let i = 0; i < 6; i++) { const x = W * (0.4 + 0.56 * ((i * 0.37) % 1)) + Math.sin(t * 0.3 + i) * 6, r = 18 + ((i * 29 + t * 3.2) % (H - horizon - 30)), y = H - r * 0.92, c = colour(extras.jellies), a = 0.35 + 0.3 * Math.sin(t * 1.7 + i); for (let k = -3; k <= 3; k++) { put(x + k, y, c, a); if (Math.abs(k) < 3) put(x + k, y - 1, c, a); if (Math.abs(k) < 2) put(x + k, y - 2, c, a); if (k % 2) for (let j = 1; j < 6; j++) put(x + k + Math.round(Math.sin(t * 2 + j * 0.8 + i) * 0.8), y + j, c, a * (1 - j / 7)); } }
    if (extras.flies) { const c = colour(extras.flies); for (let i = 0; i < 14; i++) { const x = (i % 2 ? 0.06 + i * 0.016 : 0.74 + i * 0.018) * W + Math.sin(t * 0.5 + i * 1.7) * 13, y = horizon - 4 - (i * 5 % 27) + Math.sin(t * 0.8 + i * 2.3) * 6; if (Math.sin(t * 1.3 + i * 1.9) > 0) { put(x, y, c); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, c, 0.3); } } }
    paintBits(t);
    if (spot.world === 'glitchlands' && !calm.matches) { const n = Math.floor(t / 2.6), at = t - n * 2.6; if (at < 0.2) { const roll = dice(n * 5 + Math.floor(at * 12)); for (let i = 0; i < 4; i++) { const y = roll() * H | 0, h = 2 + roll() * 7 | 0, shift = (roll() - 0.5) * 22 | 0; for (let j = y; j < Math.min(H, y + h); j++) { const row = pixels.slice(j * W, j * W + W); for (let x = 0; x < W; x++) pixels[j * W + x] = row[clamp(x + shift, 0, W - 1)]; } } } }
    if (dissolve < 1 && old) for (let i = 0; i < pixels.length; i++) if (scatter(i % W >> 1, (i / W | 0) >> 1) > dissolve) pixels[i] = old[i];
    wash.putImageData(image, 0, 0);
  }
  function aurora(t, [low, high], sky) {
    for (let x = 0; x < W; x++) { const u = x >> 1, y0 = horizon * 0.42 + Math.sin(u * 0.045 + t * 0.32) * 9 + Math.sin(u * 0.11 - t * 0.5) * 4, tall = 25 + Math.sin(u * 0.08 + t * 0.6) * 9 + Math.sin(u * 0.63) * 5; const open = Math.min(1, (Math.sin(u * 0.05 + t * 0.4) + 0.85) * 1.3); for (let k = 0; k < tall * 0.8 * open; k++) if (sky[(y0 - k | 0) * W + x]) put(x, y0 - k, k < tall * 0.32 ? low : high, k < tall * 0.32 ? 0.46 : 0.26); }
  }
  function smoke(t, [at, tall]) { for (let i = 0; i < 9; i++) { const age = (t * 0.075 + i / 9) % 1, x = at * W + age * 34 + Math.sin(i * 2.4 + t * 0.3) * 4, y = horizon - tall - age * (horizon - tall) * 1.15, r = 3 + age * 13; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx * dx + dy * dy < r * r && y + dy < horizon && dither(x + dx, y + dy) < (1 - age) * 0.6) put(x + dx, y + dy, age < 0.2 ? 0xff3a5ab0 : 0xff241a3a, 0.6); } }
  function storm(t) {
    if (calm.matches) return; const n = Math.floor(t / 6.5), at = t - n * 6.5 - 1.2; if (at < 0 || at > 0.42) return;
    const roll = dice(n * 13); let x = W * (0.42 + roll() * 0.4); if (at < 0.3) for (let y = 14; y < horizon - 2; y++) { x += Math.round((roll() - 0.5) * 5); put(x, y, 0xffffffff, 1 - at * 2); put(x + 1, y, 0xffffe6c4, 0.7 - at); }
    const lift = 0.16 * (1 - at / 0.42); for (let i = 0; i < W * horizon; i++) pixels[i] = mix(pixels[i], 0xffffeedd, lift);
  }
  function paintBits(t) {
    for (const b of bits) {
      if (place.bits === 'snow' || place.bits === 'dust') { const slow = place.bits === 'dust', y = (b.y + t * (slow ? -4 : 17) * b.z + H * 9) % H, x = (b.x + Math.sin(t * 0.7 + b.phase) * 7 + t * (slow ? 1 : -5) * b.z + W * 9) % W; put(x, y, 0xffffffff, 0.35 + b.z * 0.5); if (b.z > 0.85 && !slow) { put(x + 1, y, 0xffffffff, 0.6); put(x, y + 1, 0xffffffff, 0.6); } }
      else if (place.bits === 'embers') { const life = (t * 0.1 * b.z + b.phase) % 1, x = (b.x + life * 30 + Math.sin(t * 1.4 + b.phase * 3) * 6) % W, y = H * 0.9 - life * H * 0.95; if (Math.sin(t * 5 + b.phase * 9) > -0.6) put(x, y, life < 0.5 ? 0xff6ac8ff : 0xff3a7aff, 1 - life * 0.7); }
      else if (place.bits !== 'rain') { const n = Math.floor(t * 1.3 + b.phase), roll = dice(n * 31 + b.phase * 1000 | 0); if (roll() < 0.4) { const s = 2 + (roll() * 2 | 0) * 2, x = (b.x >> 1) * 2, y = (b.y * 0.42 >> 1) * 2 + Math.floor(t * b.z) % 2 * 2, c = roll() < 0.5 ? 0xffbcd08f : 0xffe07fd6; for (let j = 0; j < s; j++) for (let k = 0; k < s * 2; k++) put(x + k, y + j, c, 0.6); } }
    }
  }

  function rain() { for (const b of bits) { const y = (b.y + clock * 230 * b.z) % H, x = (b.x - clock * 46 * b.z + W * 60) % W; ctx.fillStyle = `rgba(221,238,255,${0.16 + b.z * 0.16})`; ctx.fillRect(x | 0, y | 0, 1, 3); ctx.fillRect((x | 0) - 1, (y | 0) + 3, 1, 3); } }
  const dot = (x, y, w, h, fill) => { ctx.fillStyle = fill; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  function ring(r) { const age = (clock - r.at) / r.life; if (age < 0 || age >= 1) return; const radius = r.from + age * r.reach; ctx.fillStyle = css(place.shine, (1 - age) * 0.8); for (let a = 0; a < 6.28; a += 1.6 / Math.max(3, radius)) if (Math.sin(a * 3 + r.at) > -0.75) ctx.fillRect(Math.round(r.x + Math.cos(a) * radius), Math.round(r.y + Math.sin(a) * radius * 0.3), 2, 1); }
  function splash(x, y, count, power) { rings.push({ x, y, at: clock, from: 2, reach: 9 + power * 10, life: 0.9 }, { x, y, at: clock + 0.16, from: 1, reach: 6 + power * 8, life: 0.9 }); for (let i = 0; i < count; i++) drops.push({ x, y: y - 1, vx: (Math.random() - 0.5) * 46 * power, vy: -(26 + Math.random() * 62) * power, floor: y }); }
  function rope(from, to, sag) { ctx.fillStyle = 'rgba(255,255,255,.72)'; const n = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1])); for (let i = 0; i <= n; i++) { const t = i / n; ctx.fillRect(Math.round(from[0] + (to[0] - from[0]) * t), Math.round(from[1] + (to[1] - from[1]) * t + Math.sin(t * Math.PI) * sag), 1, 1); } }
  function bobber(x, y) { x = Math.round(x); y = Math.round(y); dot(x - 1, y - 3, 3, 3, '#ff4fc0'); dot(x - 1, y - 3, 1, 1, '#ffc2ec'); dot(x - 1, y, 3, 2, '#ffffff'); dot(x, y - 5, 1, 2, '#2b1736'); }
  function fishAt(art, x, y, { flip = false, alpha = 1, size = 32 } = {}) { ctx.save(); ctx.globalAlpha = alpha; ctx.imageSmoothingEnabled = false; ctx.translate(Math.round(x), Math.round(y)); if (flip) ctx.scale(-1, 1); ctx.drawImage(art, -size / 2, -size / 2, size, size); ctx.restore(); }

  function draw(dt) {
    if (!spot || !W) return;
    clock += dt; waited += dt; if (dissolve < 1) dissolve = Math.min(1, dissolve + dt * 1.9);
    // The painting and his pose change on the beat. Between two beats only what flies moves on.
    if (!dt || waited > BEAT - 0.004) {
      paintBack(clock);
      taggy.still = calm.matches; taggy.render(Math.min(waited, 0.4)); ink.clearRect(0, 0, HIM.w, HIM.h); ink.drawImage(him, 0, 0); if (taggy.rodTip) tip = [seat[0] + taggy.rodTip[0] * HIM.w, seat[1] + taggy.rodTip[1] * HIM.h];
      waited = waited > BEAT * 2 ? 0 : Math.max(0, waited - BEAT);
    }
    if (!taggy.rodTip) tip = [end + 24, deck - 52];
    ctx.drawImage(back, 0, 0); if (place.bits === 'rain') rain();
    advance();
    for (const s of shadows) { s.x += s.way * s.pace * dt; if (s.x > W + 30) s.x = -30; if (s.x < -30) s.x = W + 30; const art = fishArt(s.id); if (art.ready) fishAt(art.dark, s.x, horizon + s.r + Math.sin(clock * 0.8 + s.r) * 2, { flip: s.way < 0, alpha: 0.26, size: 24 }); }
    if (line?.shadow && ['wait', 'bite'].includes(state)) { const art = fishArt(line.fish.id), near = state === 'bite' ? 1 : ease(clamp((clock - since) / line.delay, 0, 1)), way = line.shadow; if (art.ready) fishAt(art.dark, line.x - way * (14 + (1 - near) * 110), line.y + 12 + (1 - near) * 16 + Math.sin(clock * 3) * (state === 'bite' ? 2 : 1), { flip: way < 0, alpha: 0.24 + near * 0.3 }); }
    rings = rings.filter(r => clock - r.at < r.life); rings.forEach(ring);
    for (let x = end - 6, i = 0; x > 0; x -= 45, i++) for (let k = -4; k < 6; k++) if (Math.sin(clock * 2 + k + i) > -0.1) dot(x + k, deck + 21 + (k & 1), 1, 1, css(place.shine, 0.45));
    if (place.extras.twin) { ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 0.9; const x = Math.round(W * 0.83), y = horizon + 9; dot(x + 4, y, 40, 3, css(place.wood[0])); dot(x + 4, y + 3, 40, 1, css(place.wood[3])); for (const k of [8, 24, 40]) dot(x + k, y + 3, 2, 8, css(place.wood[2])); ctx.translate(x + 14, y); ctx.scale(-1, 1); ctx.drawImage(pose, Math.round((seat[0] - end + 25) * 0.4), Math.round((seat[1] - deck) * 0.4), HIM.w * 0.4 | 0, HIM.h * 0.4 | 0); ctx.restore(); }
    for (let x = end - 8, i = 0; x > -6; x -= 45, i++) for (const [dy, dx, w] of [[3, 0, 5], [5, -1, 6], [8, 1, 5], [11, -1, 5], [15, 1, 4], [20, 0, 3]]) dot(x + dx + Math.round(Math.sin(clock * 1.1 + dy + i) * 0.9), deck + 21 + dy, w, 1, css(mix(place.wood[2], place.deep, 0.35), 0.95 - dy / 40));
    ctx.drawImage(dock, 0, deck - dock.top);
    for (const [dy, dx, w] of [[15, -4, 9], [19, 0, 6], [23, -3, 7], [28, 1, 5], [34, -2, 4]]) dot(lamp.x + dx + Math.round(Math.sin(clock * 1.1 + dy) * 1.2), deck + dy, w, 1, css(lamp.c, 0.85 - dy / 60));
    bucket();
    ctx.drawImage(pose, seat[0], seat[1]);
    tackle();
    drops = drops.filter(d => { d.vy += 190 * dt; d.x += d.vx * dt; d.y += d.vy * dt; dot(d.x, d.y, 1, d.vy < -30 ? 2 : 1, css(place.shine, 0.95)); return d.y < d.floor; });
  }
  function bucket() {
    const x = end - 68, y = deck - 13 - Math.round(Math.sin(clamp((clock - bucketHop) / 0.3, 0, 1) * Math.PI) * 3), [body, lit, dark] = ['#8a83a6', '#cfc9e4', '#565072'];
    if (caught) { dot(x + 3, y - 3, 2, 3, '#7fd0ff'); dot(x + 2, y - 4, 1, 2, '#7fd0ff'); dot(x + 5, y - 4, 1, 2, '#7fd0ff'); if (caught > 4) { dot(x + 7, y - 2, 2, 2, '#ffb35c'); dot(x + 9, y - 3, 1, 1, '#ffb35c'); } }
    dot(x, y, 12, 2, lit); dot(x + 1, y + 2, 10, 5, body); dot(x + 2, y + 7, 8, 3, body); dot(x + 1, y + 2, 2, 5, lit); dot(x + 9, y + 2, 2, 5, dark); dot(x + 8, y + 7, 2, 3, dark); dot(x + 2, y + 9, 8, 1, dark);
  }

  // --- casting and catching ---
  const become = next => { state = next; since = clock; };
  function advance() {
    const age = clock - since;
    if (state === 'swing' && age > 0.4) become('fly');
    else if (state === 'fly' && age > 0.6) { splash(line.x, line.y, 6, 0.6); become('wait'); }
    else if (state === 'wait' && age > line.delay) { splash(line.x, line.y, 5, 0.5); become('bite'); taggy.react('start'); onBite(); }
    else if (state === 'pull' && age > 0.34) { splash(line.x, line.y, 20, 1.15); become('leap'); taggy.react(line.rank > 2 ? 'cheer' : 'hop'); }
    else if (state === 'leap' && age > 0.62) { held = line; become('hold'); finish?.(); finish = null; }
    else if (state === 'hold' && age > (line.rank > 2 ? 3.4 : 2.3)) become('drop');
    else if (state === 'drop' && age > 0.55) { landed(); }
  }
  function landed() { if (!line) return; caught++; bucketHop = clock; held = null; line = null; become('idle'); }
  function tackle() {
    const age = clock - since;
    if (state === 'idle' || state === 'swing') { const sway = Math.sin(clock * 1.7) * 2; rope(tip, [tip[0] + sway, tip[1] + 17], 0); bobber(tip[0] + sway, tip[1] + 20); return; }
    if (state === 'fly') { const from = line.from ||= [...tip], t = clamp(age / 0.6, 0, 1), x = from[0] + (line.x - from[0]) * t, y = from[1] + (line.y - from[1]) * t - Math.sin(t * Math.PI) * 30; rope(tip, [x, y - 4], 3); bobber(x, y); return; }
    const art = fishArt(line.fish.id).real;
    if (state === 'wait') { const y = line.y + Math.round(Math.sin(clock * 2.2)); rope(tip, [line.x, y - 4], 9); bobber(line.x, y); }
    else if (state === 'bite') { const y = line.y + 2 + Math.floor(clock * 5) % 2; if (clock - (line.rippled || 0) > 0.8) { line.rippled = clock; rings.push({ x: line.x, y: line.y, at: clock, from: 1, reach: 11, life: 0.8 }); } rope(tip, [line.x, y - 4], 1); bobber(line.x, y); const up = age < 0.36 ? Math.round(Math.sin(age / 0.36 * Math.PI) * 5) : 0; dot(line.x - 2, line.y - 27 - up, 5, 11, '#1b0a2a'); dot(line.x - 2, line.y - 14 - up, 5, 5, '#1b0a2a'); dot(line.x - 1, line.y - 26 - up, 3, 9, '#ffe14d'); dot(line.x - 1, line.y - 13 - up, 3, 3, '#ffe14d'); }
    else if (state === 'pull') { rope(tip, [line.x, line.y - 1], -2); bobber(line.x, line.y + 3); }
    else if (state === 'leap') { const t = ease(clamp(age / 0.62, 0, 1)), x = line.x + (tip[0] - line.x) * t, y = line.y + 8 + (tip[1] + 22 - line.y) * t; rope(tip, [x, y - 12], 0); fishAt(art, x, y + Math.round(Math.sin(age * 40))); if (Math.random() < 0.6) drops.push({ x: x + (Math.random() - 0.5) * 20, y: y + 10, vx: 0, vy: 10, floor: line.y }); }
    else if (state === 'hold') { const x = line.at = tip[0] + Math.round(Math.sin(clock * 2.6) * 3 * Math.max(0.35, 1 - age)), y = line.up = tip[1] + 30; shine(art, x, y); rope(tip, [x, y - 12], 0); fishAt(art, x, y); }
    else if (state === 'drop') { const t = clamp(age / 0.55, 0, 1), to = [end - 62, deck - 14]; fishAt(art, line.at + (to[0] - line.at) * t, line.up + (to[1] - line.up) * t - Math.sin(t * Math.PI) * 44, { size: t < 0.6 ? 32 : 16, flip: true }); }
  }
  /** What he pulled out has a rim in the colour of its rarity. From rare on it shines too: short rays, taking turns. */
  function shine(art, x, y) {
    const tone = css(line.tone); line.rim ||= shape(art, tone); for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) fishAt(line.rim, x + dx, y + dy);
    if (line.rank > 1) for (let i = 0; i < 8; i++) if (i !== 6) { const a = i * Math.PI / 4, step = i % 2 ? 0.75 : 1, long = (i + Math.floor(clock * 3)) % 2 * 2; for (let d = 22; d < 23 + line.rank + long; d++) dot(x + Math.cos(a) * d * step, y + Math.sin(a) * d * step, 1, 1, tone); }
    for (let i = 0; i < 3 + line.rank * 2; i++) { const a = i * 2.4, d = 19 + (i * 7 % 13), on = Math.sin(clock * 4 + i * 1.9); if (on > 0.2) { const px = Math.round(x + Math.cos(a) * d), py = Math.round(y + Math.sin(a) * d); dot(px, py, 1, 1, '#ffffff'); if (on > 0.7) { dot(px - 1, py, 3, 1, 'rgba(255,255,255,.7)'); dot(px, py - 1, 1, 3, 'rgba(255,255,255,.7)'); } } }
  }

  // Pixel art moves in steps, so the picture changes twelve times a second. Only while something flies is every frame drawn.
  const BEAT = 1 / 12, flying = () => drops.length > 0 || place?.bits === 'rain' || !['idle', 'wait', 'bite', 'hold'].includes(state);
  function frame(now) {
    frameId = 0; if (!awake()) return; const gap = (now - last) / 1000;
    if (flying() || gap > BEAT * 2) { last = now; draw(Math.min(0.4, gap)); }
    else if (gap > BEAT - 0.004) { last += BEAT * 1000; draw(BEAT); }
    wake();
  }
  const awake = () => visible && !document.hidden && !signedIn() && !calm.matches;
  function wake() { if (!frameId && awake()) frameId = requestAnimationFrame(frame); }

  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; last = performance.now(); if (calm.matches) draw(0); wake(); }, { rootMargin: '60px' }).observe(canvas);
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  new ResizeObserver(measure).observe(canvas.parentElement);
  calm.addEventListener('change', () => { draw(0); wake(); });
  // While nothing is on the hook he looks at your pointer, as far as he can without losing his face.
  addEventListener('pointermove', event => {
    if (!awake() || event.pointerType === 'touch' || !['idle', 'wait'].includes(state)) return;
    const box = canvas.getBoundingClientRect(), x = (event.clientX - box.left) / scale - seat[0] - taggy.headAt[0] * HIM.w, y = (event.clientY - box.top) / scale - seat[1] - taggy.headAt[1] * HIM.h;
    taggy.look(Math.min(0.35, x * scale / (innerWidth * 0.42) - 0.6), y * scale / (innerHeight * 0.55));
  }, { passive: true });

  return {
    /** Travel somewhere else. The picture dissolves into the new one. */
    go(next) { old = pixels ? pixels.slice() : null; spot = next; line = null; held = null; become('idle'); if (!W) measure(); else { build(); dissolve = calm.matches || !old ? 1 : 0; draw(0); } wake(); },
    /** Throw the line in. The fish is already decided, so its shadow can swim up to the hook. */
    cast(fish, rank, tone, at) {
      if (line) landed();
      const [x, y] = at ? [clamp(at[0] / scale, end + 26, W - 14), clamp(at[1] / scale, horizon + 18, H * 0.86)] : hook();
      line = { fish, rank, tone: colour(tone), x: Math.round(x), y: Math.round(y), delay: first ? 0.8 : 1.5 + Math.random() * 1.7, shadow: Math.random() < 0.5 ? -1 : 1 }; fishArt(fish.id); first = false;
      if (calm.matches) { become('bite'); draw(0); onBite(); return; }
      taggy.react('cast'); become('swing'); wake();
    },
    /** A click on the water while he waits: he pulls the line in and throws it there. */
    recast(at) {
      if (state !== 'wait') return;
      splash(line.x, line.y, 6, 0.6); line.x = Math.round(clamp(at[0] / scale, end + 26, W - 14)); line.y = Math.round(clamp(at[1] / scale, horizon + 18, H * 0.86));
      line.from = null; taggy.react('cast'); become('swing');
    },
    /** A click on Taggy himself. Says whether it hit him. */
    poke(at) {
      const x = at[0] / scale - seat[0], y = at[1] / scale;
      if (calm.matches || x < HIM.w * 0.12 || x > HIM.w * 0.48 || y < seat[1] || y > deck + 10) return false;
      taggy.react(['hop', 'cheer', 'no', 'start'][pokes++ % 4]); return true;
    },
    /** Resolves when the fish is out of the water. */
    reel() { if (state !== 'bite') return Promise.resolve(); if (calm.matches) { become('hold'); draw(0); return Promise.resolve(); } become('pull'); return new Promise(done => { finish = done; setTimeout(() => { if (finish === done) { finish = null; done(); } }, 2500); }); },
    /** Take the line out again without a catch. */
    stop() { line = null; held = null; become('idle'); if (calm.matches) draw(0); },
    fill(count) { caught = count; if (calm.matches) draw(0); },
    react(name) { taggy.react(name); },
    set asleep(value) { taggy.asleep = value; },
    get biting() { return state === 'bite'; },
    get busy() { return !['idle', 'hold', 'drop'].includes(state); },
  };
}
