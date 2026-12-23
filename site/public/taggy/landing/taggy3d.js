// Taggy in 3D. His proportions and resting angle were measured from his profile picture,
// so standing still he looks exactly like it. No libraries: it is all boxes.

const HEAD = { size: [1.19, 1, 0.954] };
const REST_YAW = -0.358, CAMERA_PITCH = 0.3314, CAMERA_DISTANCE = 13.257, CAMERA_FOCAL = 32.348;
export const SEAT = -1.325;

const VERTEX = `#version 300 es
in vec3 p; in vec3 n;
uniform mat4 view, model; uniform vec3 size;
out vec3 world, local, normal, localNormal;
void main(){ local = p * size; world = (model * vec4(local, 1.)).xyz; normal = mat3(model) * n; localNormal = n; gl_Position = view * vec4(world, 1.); }`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 world, local, normal, localNormal;
uniform vec3 size, albedo; uniform float kind, pixels, glow, look;
uniform mat4 inverseOf[8]; uniform vec3 sizeOf[8]; uniform int count, self;
uniform vec4 face[4]; uniform vec3 faceColor;
out vec4 color;
const vec3 KEY = normalize(vec3(-.44, .84, .32)), RIM = normalize(vec3(.86, .05, .30));
float boxDistance(vec3 q, vec3 b){ q = abs(q) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float distanceAt(vec3 w){ float d = 1e3; for(int i = 0; i < count; i++) d = min(d, boxDistance((inverseOf[i] * vec4(w, 1.)).xyz, sizeOf[i])); return d; }
float occlusion(vec3 w, vec3 n){ float o = 0., s = 1.; for(int i = 1; i <= 5; i++){ float h = .055 * float(i * i) / 2.2 + .02; o += (h - min(distanceAt(w + n * h), h)) * s; s *= .62; } return clamp(1. - 2.1 * o, 0., 1.); }
float shade(vec3 w, vec3 d, int skip){
  float lit = 1.;
  for(int i = 0; i < count; i++){
    if(i == skip) continue;
    vec3 o = (inverseOf[i] * vec4(w, 1.)).xyz, r = mat3(inverseOf[i]) * d, m = 1. / (r + vec3(1e-5)), k = abs(m) * sizeOf[i], a = -m * o - k, b = -m * o + k;
    float near = max(max(a.x, a.y), a.z), far = min(min(b.x, b.y), b.z), through = min(far, 9.) - max(near, 0.);
    if(far > 0.) lit *= 1. - smoothstep(0., .16 + .3 * max(near, 0.), through);
  }
  return lit;
}
float inside(vec2 q, vec4 r){ vec2 d = abs(q - r.xy) - r.zw; vec2 w = max(fwidth(q), vec2(1e-5)); vec2 c = clamp(.5 - d / w, 0., 1.); return c.x * c.y; }
vec3 encode(vec3 c){ c = clamp(c, 0., 1.); return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
  vec3 n = normalize(normal);
  if(kind > 1.5){ // the card he sits on only shows his shadow
    float s = 0., a = occlusion(world, n);
    for(int i = -3; i <= 3; i++) s += shade(world + n * .01, normalize(vec3(-.3 + float(i) * .085, .62 + float(i * i) * .012, .72)), -1) / 7.;
    float fade = smoothstep(1.5, .4, length((world.xy - vec2(0., ${SEAT.toFixed(3)})) * vec2(1., .8)));
    color = vec4(0., 0., 0., (1. - mix(1., s, .52) * mix(1., a, .6)) * fade); return;
  }
  float smile = 0.;
  if(kind < .5 && localNormal.z > .5 && glow > 0.) for(int i = 0; i < 4; i++) smile = max(smile, inside(local.xy, face[i]) * step(.0001, face[i].z * face[i].w));
  if(look > 1.5){ // only his mesh: two triangles a side
    vec3 k = local / size; vec2 q = abs(localNormal.x) > .5 ? k.yz : abs(localNormal.y) > .5 ? k.xz : k.xy, w = fwidth(q) * 1.3;
    vec2 rim = smoothstep(1. - w * 1.5, 1. - w * .5, abs(q)); float across = 1. - smoothstep(.5, 1.5, abs(q.x - q.y) / fwidth(q.x - q.y));
    color = vec4(vec3(mix(mix(.055, .3, smile), .88, max(max(rim.x, rim.y), across))), 1.); return;
  }
  // soften the edges the way light catches a bevel
  vec3 e = size - abs(local), side = sign(local); float edge = 0.; vec3 bent = localNormal;
  if(pixels < .5) for(int i = 0; i < 3; i++) if(abs(localNormal[i]) < .5){ float t = 1. - smoothstep(0., .035, e[i]); vec3 m = vec3(0.); m[i] = side[i]; bent += m * t * .9; edge = max(edge, t); }
  mat3 back = mat3(inverseOf[max(self, 0)]);
  vec3 nb = self >= 0 ? normalize(bent * back) : n;
  float ao = occlusion(world, n), lit = shade(world + n * .012, KEY, self);
  float key = max(dot(nb, KEY), 0.) * mix(1., lit, .86);
  vec3 light = vec3(.17, .165, .185) * mix(.35, 1., ao) + vec3(.96, .93, .98) * key * mix(.7, 1., ao);
  light += vec3(1., .16, .92) * .085 * max(dot(nb, RIM), 0.) * ao;
  vec3 c = (look > .5 ? vec3(.34) : albedo) * light;
  vec3 view = normalize(vec3(0., ${Math.sin(CAMERA_PITCH).toFixed(4)}, ${Math.cos(CAMERA_PITCH).toFixed(4)}));
  float shine = pow(max(dot(nb, normalize(KEY + view)), 0.), 38.);
  c += vec3(.62, .36, 1.) * shine * (kind > .5 ? .5 : .16) * lit * (1. - pixels);
  if(kind < .5 && localNormal.z > .5 && glow > 0.){
    if(look > .5) c *= 1. - .72 * smile; // in clay his smile is carved in
    else {
      float halo = 0.; for(int i = 0; i < 4; i++) halo += exp(-length(max(abs(local.xy - face[i].xy) - face[i].zw, 0.)) * 15.) * step(.0001, face[i].z * face[i].w);
      c += albedo * halo * .16 * (1. - pixels);
      c = mix(c, faceColor, pixels > .5 ? step(.32, smile) : smile);
    }
  }
  c = encode(c); if(pixels > .5) c = floor(c * 13. + .5) / 13.;
  color = vec4(c, 1.);
}`;

const linear = hex => [16, 8, 0].map(shift => { const v = (hex >> shift & 255) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const PURPLE = linear(0x7c33c5), BLACK = linear(0x140a22), WOOD = linear(0xc98a4b), DARK = linear(0x3a2350);

// --- a little matrix maths: column-major, rigid transforms only ---
const identity = () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
function times(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
const move = (x, y, z) => { const m = identity(); m[12] = x; m[13] = y; m[14] = z; return m; };
const turnX = a => { const m = identity(), c = Math.cos(a), s = Math.sin(a); m[5] = c; m[6] = s; m[9] = -s; m[10] = c; return m; };
const turnY = a => { const m = identity(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[2] = -s; m[8] = s; m[10] = c; return m; };
const turnZ = a => { const m = identity(), c = Math.cos(a), s = Math.sin(a); m[0] = c; m[1] = s; m[4] = -s; m[5] = c; return m; };
const chain = (...list) => list.reduce(times);
function invert(m) {
  const o = identity();
  for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) o[c * 4 + r] = m[r * 4 + c];
  for (let r = 0; r < 3; r++) o[12 + r] = -(o[r] * m[12] + o[4 + r] * m[13] + o[8 + r] * m[14]);
  return o;
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = t => t * t * (3 - 2 * t);
const bump = t => Math.sin(clamp(t, 0, 1) * Math.PI);
const back = t => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };

class Spring {
  constructor(value = 0, stiffness = 120, damping = 15) { Object.assign(this, { value, target: value, speed: 0, stiffness, damping }); }
  step(dt) { this.speed += ((this.target - this.value) * this.stiffness - this.speed * this.damping) * dt; this.value += this.speed * dt; return this.value; }
}

/** What each reaction does while it runs: t goes from 0 to 1, p is the pose being built. His face is never part of it: he always has his own smile. */
const REACTIONS = {
  nod: [0.62, (t, p) => { p.headPitch += Math.sin(t * Math.PI * 4) * 0.13 * (1 - t); }],
  no: [0.8, (t, p) => { p.headYaw += Math.sin(t * Math.PI * 5) * 0.32 * (1 - t); }],
  think: [1.5, (t, p) => { const k = bump(t) ** 0.4; p.headRoll += 0.16 * k; p.headPitch -= 0.14 * k; }],
  // He crouches, leaves fast, is slow only at the very top, and gives when he lands.
  hop: [0.72, (t, p) => { const up = clamp((t - 0.16) / 0.66, 0, 1), air = 4 * up * (1 - up); p.lift += air * 0.62; p.arms += air * 1.7; p.legs += air * 0.5; p.squash -= bump(t / 0.2) * 0.16 + bump((t - 0.82) / 0.18) * 0.16; }],
  spin: [1.05, (t, p) => { p.lift += bump(t) * 0.5; p.headYaw += ease(t) * Math.PI * 2; p.arms += bump(t) * 1.1; }],
  cheer: [1.9, (t, p) => { const k = Math.min(1, t * 7) * Math.min(1, (1 - t) * 6); p.arms += 2.45 * k + Math.sin(t * 34) * 0.13 * k; const up = (t * 6) % 1; p.lift += 4 * up * (1 - up) * 0.28 * k; p.headPitch -= 0.13 * k; }],
  wave: [2, (t, p) => { const k = Math.min(1, t * 6) * Math.min(1, (1 - t) * 6); p.armRight += 2.5 * k; p.waveRight += Math.sin(t * Math.PI * 9) * 0.34 * k; p.headRoll -= 0.09 * k; }],
  scrub: [1.05, (t, p) => { const k = bump(t) ** 0.35; p.armLeft += 0.5 * k; p.armRight += 0.5 * k; p.reach += 1.15 * k; p.swing += Math.sin(t * Math.PI * 8) * 0.26 * k; p.headPitch += 0.13 * k; }],
  shades: [3.4, (t, p) => { p.shades = t < 0.12 ? ease(t / 0.12) : t > 0.93 ? 1 - ease((t - 0.93) / 0.07) : 1; p.headPitch += t > 0.12 && t < 0.2 ? 0.07 * bump((t - 0.12) / 0.08) : 0; p.armsBack += 0.25 * Math.min(1, t * 9) * Math.min(1, (1 - t) * 12); }],
  start: [0.95, (t, p) => { const k = Math.min(1, t * 14) * Math.min(1, (1 - t) * 5); p.arms += 1.35 * k; p.lift += bump(Math.min(1, t * 2.6)) * 0.2; }],
  dizzy: [2.6, (t, p) => { const k = Math.min(1, t * 8) * Math.min(1, (1 - t) * 4); p.headRoll += Math.sin(t * 21) * 0.2 * k; p.headPitch += Math.cos(t * 21) * 0.13 * k; p.blink = Math.max(p.blink, 0.72 * k); }],
  sulk: [4.2, (t, p) => { const k = t < 0.12 ? ease(t / 0.12) : t > 0.88 ? 1 - ease((t - 0.88) / 0.12) : 1; p.yaw += Math.PI * 0.98 * k; p.still = k; if (t > 0.5 && t < 0.72) p.headYaw -= 1.05 * bump((t - 0.5) / 0.22); }],
  cast: [1.1, (t, p) => { p.rod = Math.max(p.rod, Math.min(1, t * 8)); const wind = t < 0.4 ? ease(t / 0.4) : 1 - back(Math.min(1, (t - 0.4) / 0.35)); p.rodAngle -= wind * 1.35; p.armRight += 0.15 + wind * 0.9; }],
};

export function createTaggy(canvas, { pixel = false, onFrame } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: !pixel, premultipliedAlpha: true, powerPreference: 'low-power' });
  if (!gl) return null;
  const compile = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  let program, at, buffer, lost = false;
  function build() {
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program); if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    at = new Proxy({}, { get: (all, name) => name in all ? all[name] : all[name] = gl.getUniformLocation(program, name) });
    const cube = [];
    for (const axis of [0, 1, 2]) for (const s of [-1, 1]) for (const [u, v] of s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] : [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) {
      const p = [0, 0, 0], n = [0, 0, 0]; p[axis] = s; n[axis] = s; p[(axis + 1) % 3] = u; p[(axis + 2) % 3] = v; cube.push(...p, ...n);
    }
    buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(cube), gl.STATIC_DRAW);
    for (const [name, offset] of [['p', 0], ['n', 12]]) { const i = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, offset); }
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }
  try { build(); } catch (error) { console.error('[taggy3d]', error); return null; }
  canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; build(); });

  const taggy = {
    canvas, pixel, wall: false, sitting: true, asleep: false, holdingRod: false, still: false, held: 0,
    skin: 0, // 1 is bare clay, 2 is only his mesh
    yaw: REST_YAW, pitch: CAMERA_PITCH, centre: [0, -0.42], units: 3.4,
    rodTip: null, headAt: [0, 0], onLand: null,
  };
  const spring = { headYaw: new Spring(0, 90, 14), headPitch: new Spring(0, 90, 14), headRoll: new Spring(0, 70, 11), lift: new Spring(0, 150, 13), squash: new Spring(1, 260, 15), yaw: new Spring(0, 70, 13), lean: new Spring(0, 60, 9), sleep: new Spring(0, 30, 10), rod: new Spring(0, 160, 20) };
  let running = [], clock = 0, blinkAt = 1.6, blink = 0, glanceAt = 2, fall = null, seed = 1;
  const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  seed = 1 + Math.floor(Math.random() * 1e6);

  /** Point his head at something: both values go from -1 to 1. He never turns so far that his face is gone. */
  taggy.look = (x, y) => { spring.headYaw.target = clamp(x, -0.4, 1) * 0.72; spring.headPitch.target = clamp(y, -1, 0.55) * 0.42; glanceAt = clock + 2.6; };
  taggy.react = name => { if (!REACTIONS[name]) return; running = running.filter(item => item.name !== name); running.push({ name, at: clock }); if (name === 'hop') spring.squash.speed -= 2.2; };
  taggy.busy = () => running.length > 0;
  /** Something is going on, so every frame counts. */
  taggy.moving = () => running.length > 0 || Boolean(fall || taggy.held);
  taggy.reset = () => { running = []; };
  /** Falls in from above and lands on whatever he is sitting on. */
  taggy.drop = (height = 2.6) => { fall = { y: height, speed: 0 }; running = []; };
  taggy.project = (x, y, z) => {
    const c = Math.cos(taggy.pitch), s = Math.sin(taggy.pitch), Y = c * y - s * z, Z = s * y + c * z, k = CAMERA_FOCAL / CAMERA_DISTANCE * CAMERA_DISTANCE / (CAMERA_DISTANCE - Z) / (CAMERA_FOCAL / CAMERA_DISTANCE);
    return [x * k, Y * k];
  };

  function pose(dt) {
    clock += dt;
    const p = { headYaw: 0, headPitch: 0, headRoll: 0, lift: 0, squash: 0, yaw: 0, arms: 0, armLeft: 0, armRight: 0, armsBack: 0, waveRight: 0, reach: 0, swing: 0, legs: 0, blink: 0, shades: 0, rod: taggy.holdingRod ? 1 : 0, rodAngle: 0, still: 0 };
    running = running.filter(item => { const [length, act] = REACTIONS[item.name], t = (clock - item.at) / length; if (t >= 1) return false; act(Math.max(0, t), p); return true; });
    const calm = taggy.still ? 0 : 1;
    if (calm && clock > glanceAt && !taggy.asleep) { spring.headYaw.target = (random() - 0.5) * 0.7; spring.headPitch.target = (random() - 0.45) * 0.22; glanceAt = clock + 1.6 + random() * 3; }
    if (clock > blinkAt) { blink = 1; blinkAt = clock + (random() < 0.2 ? 0.28 : 2.2 + random() * 3.6); }
    blink = Math.max(0, blink - dt * 6.5);
    p.blink = Math.max(p.blink, bump(Math.min(1, blink * 1.15)) * calm);
    spring.sleep.target = taggy.asleep ? 1 : 0; const sleep = spring.sleep.step(dt);
    p.blink = Math.max(p.blink, sleep * 0.86);
    spring.rod.target = p.rod;
    if (fall) {
      fall.speed -= 26 * dt; fall.y += fall.speed * dt;
      p.arms += 2.1 * clamp(fall.y * 1.2, 0, 1);
      if (fall.y <= 0) { spring.squash.speed = Math.max(-7.5, fall.speed * 0.72); fall = null; taggy.onLand?.(); }
    }
    if (taggy.held) { p.lift += taggy.held; p.arms += 2.1; p.legs -= 0.35; }
    p.lift += fall ? fall.y : 0;
    // Without animations he is always already where he is going.
    if (taggy.still) for (const part of Object.values(spring)) { part.value = part.target; part.speed = 0; }
    const breath = Math.sin(clock * 1.9) * calm;
    return { ...p, breath, sleep, headYaw: spring.headYaw.step(dt) * (1 - p.still) * (1 - sleep) + p.headYaw, headPitch: spring.headPitch.step(dt) * (1 - p.still) + p.headPitch + sleep * (0.3 + 0.035 * Math.sin(clock * 1.5)), headRoll: spring.headRoll.step(dt) + p.headRoll + 0.022 * Math.sin(clock * 0.9) * calm + sleep * 0.1,
      squash: clamp(spring.squash.step(dt), 0.62, 1.3) + p.squash + breath * 0.008, rod: spring.rod.step(dt) };
  }

  function parts(p) {
    const s = p.squash, w = 1 / Math.sqrt(s), up = y => SEAT + (y - SEAT) * s, list = [];
    const root = chain(move(0, p.lift, 0), turnY(taggy.yaw + p.yaw));
    const add = (m, size, options) => list.push({ m, size: size.map(v => v / 2), albedo: PURPLE, kind: 0, solid: true, ...options });
    // legs first: they hang over an edge when he sits, and point forwards on the ground
    const dangle = taggy.sitting ? 0.62 : 0, kick = taggy.still ? 0 : taggy.sitting ? 0.2 : 0;
    for (const side of [-1, 1]) {
      const swing = dangle * (1 - p.legs * 1.4) + kick * Math.sin(clock * 2.3 + (side > 0 ? Math.PI * 0.82 : 0)) * (1 - p.sleep * 0.8);
      add(chain(root, move(side * 0.3 * w, up(-1.165), 0.183), turnX(swing), move(0, 0, 0.2125)), [0.3 * w, 0.32 * s, 0.425]);
    }
    add(chain(root, move(0, up(-0.91), 0.03)), [0.64 * w, 0.83 * s, 0.5 * w]);
    const hands = [];
    for (const side of [-1, 1]) {
      const raise = p.arms + (side < 0 ? p.armLeft : p.armRight + p.rod * 0.45), lean = 0.4 + raise + (side > 0 ? p.waveRight : 0) + (taggy.still ? 0 : 0.03 * Math.sin(clock * 1.9 + 0.6));
      const forward = -0.12 - p.reach + p.armsBack + (side > 0 ? p.swing : -p.swing) - (side > 0 ? p.rod * 0.75 * (1 - Math.min(1, p.arms)) : 0);
      const out = clamp(raise, 0, 1.6) * 0.09; // raised arms swing clear of his big head
      const m = chain(root, move(side * (0.45 + out) * w, up(-0.6), 0.02), turnX(forward), turnZ(side * Math.min(lean, 2.3)), move(0, -0.27, 0));
      add(m, [0.235, 0.62, 0.235]); hands.push(m);
    }
    const head = chain(root, move(0, up(-0.5) + 0.012 * p.breath, 0), turnY(p.headYaw), turnX(p.headPitch), turnZ(p.headRoll), move(0, 0.5 * s, 0));
    const [hw, hh, hd] = [HEAD.size[0] * w, HEAD.size[1] * s, HEAD.size[2] * w];
    add(head, [hw, hh, hd], { face: true });
    if (p.shades > 0.001) {
      const y = -0.105 * hh + (1 - p.shades) * 1.5, z = hd / 2 + 0.035, dark = { albedo: BLACK, kind: 1, solid: false };
      add(chain(head, move(0, y + 0.075, z)), [hw + 0.085, 0.06, 0.06], dark);
      for (const side of [-1, 1]) {
        add(chain(head, move(side * 0.245 * w, y, z)), [0.35 * w, 0.16, 0.06], dark);
        add(chain(head, move(side * 0.245 * w, y - 0.1, z)), [0.23 * w, 0.055, 0.06], dark);
        add(chain(head, move(side * (hw / 2 + 0.02), y + 0.06, z - 0.33)), [0.045, 0.06, 0.66], dark);
      }
    }
    let tip = null;
    if (p.rod > 0.02) {
      const hand = chain(hands[1], move(0, -0.27, 0)), length = 1.75 * p.rod;
      const grip = chain(move(hand[12], hand[13], hand[14]), turnZ(-0.86 - p.rodAngle), turnX(0.3));
      add(chain(grip, move(0, 0.1, 0)), [0.075, 0.42, 0.075], { albedo: DARK, solid: false });
      add(chain(grip, move(0, 0.3 + length / 2, 0)), [0.045, length, 0.045], { albedo: WOOD, solid: false });
      const end = chain(grip, move(0, 0.3 + length, 0)); tip = [end[12], end[13], end[14]];
    }
    return { list, head, tip, size: [hw, hh] };
  }

  const viewMatrix = aspect => {
    const f = 2 / taggy.units, near = 4, far = 24, D = CAMERA_DISTANCE;
    // Matches the profile picture: the same distance and lens, framed on taggy.centre.
    const scale = f * D, persp = new Float32Array([scale / aspect, 0, 0, 0, 0, scale, 0, 0, 0, 0, -(far + near) / (far - near), -1, 0, 0, -2 * far * near / (far - near), 0]);
    const shift = identity(); shift[12] = -taggy.centre[0] * f / aspect; shift[13] = -taggy.centre[1] * f;
    return chain(shift, persp, move(0, 0, -D), turnX(taggy.pitch));
  };

  taggy.render = (dt = 0) => {
    if (lost) return;
    let p, rest = Math.min(dt, 0.4); do { p = pose(Math.min(rest, 0.05)); rest -= 0.05; } while (rest > 0.0001);
    const { list, head, tip, size } = parts(p);
    const width = canvas.width, height = canvas.height;
    gl.viewport(0, 0, width, height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix4fv(at.view, false, viewMatrix(width / height));
    const solid = list.filter(item => item.solid);
    gl.uniform1i(at.count, solid.length);
    gl.uniformMatrix4fv(at['inverseOf[0]'], false, Float32Array.from(solid.flatMap(item => [...invert(item.m)])));
    gl.uniform3fv(at['sizeOf[0]'], solid.flatMap(item => item.size));
    gl.uniform1f(at.pixels, pixel ? 1 : 0); gl.uniform1f(at.look, taggy.skin);
    // The smile, in the same places as the picture. It never changes: only his lids come down, onto the corners of the smile.
    // Under his sunglasses the eyes are left out, or their corners would stick out below.
    const [hw, hh] = size, open = p.shades > 0.97 ? 0 : 0.0755 * hh * (1 - p.blink * 0.88);
    const eye = side => [side * 0.275 * hw, -0.2155 * hh + open, 0.06 * hw, open], mouth = [0, -0.2905 * hh, 0.216 * hw, 0.0705 * hh];
    gl.uniform4fv(at['face[0]'], [...eye(-1), ...eye(1), ...mouth, 0, 0, 0, 0]);
    gl.uniform3f(at.faceColor, 1, 1, 1);
    const draw = (m, half, item) => {
      gl.uniformMatrix4fv(at.model, false, m); gl.uniform3fv(at.size, half); gl.uniform3fv(at.albedo, item.albedo || BLACK);
      gl.uniform1f(at.kind, item.kind); gl.uniform1f(at.glow, item.face ? 1 : 0); gl.uniform1i(at.self, solid.indexOf(item)); gl.drawArrays(gl.TRIANGLES, 0, 36);
    };
    if (taggy.wall && !pixel) { gl.depthMask(false); draw(chain(move(0, SEAT - 1.2, 0.17), identity()), [2.4, 1.2, 0.0001], { kind: 2 }); gl.depthMask(true); }
    for (const item of list) draw(item.m, item.size, item);
    const toCanvas = (x, y, z) => { const [u, v] = taggy.project(x, y, z), f = 2 / taggy.units; return [(u * f / (width / height) - taggy.centre[0] * f / (width / height) + 1) / 2, (1 - (v * f - taggy.centre[1] * f)) / 2]; };
    taggy.headAt = toCanvas(head[12], head[13], head[14]);
    taggy.rodTip = tip && toCanvas(...tip);
    onFrame?.(taggy, p);
  };
  taggy.resize = (ratio = Math.min(2, devicePixelRatio || 1)) => {
    const w = Math.max(1, Math.round(canvas.clientWidth * ratio)), h = Math.max(1, Math.round(canvas.clientHeight * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  };
  return taggy;
}
