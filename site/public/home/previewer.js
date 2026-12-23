// The model previewer at the top of the page.
// To add a model: put the .glb in /models, a line in MODELS, its two pictures in /renders, and a button in the page.
import { calm } from './calm.js';

const CC = ['CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'], STANDARD = ['Sketchfab license', 'https://sketchfab.com/licenses'];
// lean: how the sword is tilted at the start.
const MODELS = {
  emerald: { lean: '157deg 0deg 0deg', name: 'Stylized Emerald Sword', by: 'Agustín Hönnun', page: 'https://sketchfab.com/3d-models/stylized-emerald-sword-c6915bc3d1d84b2fbd17d1ea1706df73', licence: STANDARD, verts: '27,166', triangles: '43,598' },
  crystal: { lean: '0deg 68deg 90deg', name: 'Shattered Crystal Sword', by: 'Julien Schoots', page: 'https://sketchfab.com/3d-models/shattered-crystal-sword-24dd0362309142729ad5e8d222724b20', licence: CC, verts: '3,243', triangles: '2,219' },
  sword: { lean: '112deg 0deg 0deg', name: 'Longsword', by: 'coin911', page: 'https://sketchfab.com/3d-models/sword-d6944e586ade41b9b75c8ca03d1e1400', licence: CC, verts: '49,883', triangles: '122,008' },
  utrm: { lean: '17deg 0deg 0deg', name: 'UTRM 3.0 Sword', by: 'Elite Big Speakerman', page: 'https://sketchfab.com/3d-models/utrm-30-sword-c5e916012bac41feac8330dade4b02e2', licence: CC, verts: '4,253', triangles: '3,968' },
};
const VIEWER = 'https://cdnjs.cloudflare.com/ajax/libs/model-viewer/4.1.0/model-viewer.min.js';
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'specularMap', 'specularColorMap', 'specularIntensityMap', 'alphaMap', 'lightMap'];
const RAD = Math.PI / 180, clamp = (value, low, high) => Math.max(low, Math.min(high, value));

export function createPreviewer(root) {
  const find = name => root.querySelector(`[data-${name}]`), stage = root.querySelector('.viewport'), viewer = root.querySelector('model-viewer'), poster = root.querySelector('.pv-poster');
  const note = find('note'), bar = find('bar'), knife = find('split'), picks = [...root.querySelectorAll('[data-model]')], modes = [...root.querySelectorAll('[data-mode]')], full = find('full');
  let current = 'emerald', ready = false, touched = false, visible = true;
  const say = text => { if (note.textContent !== text) note.textContent = text; };
  const probe = document.createElement('canvas').getContext('webgl2'), flat = !probe; probe?.getExtension('WEBGL_lose_context')?.loseContext();
  // The viewer keeps its scene behind a symbol. Without it only the finished look is offered.
  const inside = () => viewer[Object.getOwnPropertySymbols(viewer).find(symbol => symbol.description === 'scene')];
  // On a narrow screen it steps back a little, so the tip stays in the picture. The stills are taken from the same spot.
  const distance = () => stage.clientWidth / stage.clientHeight < 1.04 ? 110 : 96, orbit = () => `18deg 76deg ${distance()}%`;

  // It looks a little below the middle, so the handle stays clear of the buttons when it comes past.
  const aim = () => { const { x, y, z } = viewer.getBoundingBoxCenter(), size = viewer.getDimensions(); return `${x}m ${y - Math.max(size.x, size.y, size.z) * 0.05}m ${z}m`; };

  // --- choosing a model ---
  const failed = {}, file = name => `/models/${name}.glb${failed[name] ? '?again=' + failed[name] : ''}`, stills = []; let lost = false, dead = false;
  function pick(name) {
    const model = MODELS[name]; if (name === current && ready) return reset();
    current = name; ready = false; touched = false; right.length = 0; root.classList.toggle('broken', dead); if (!flat && !dead) say('Loading');
    poster.src = `/renders/start-${name}.webp`; poster.alt = model.name;
    find('name').textContent = model.name; find('verts').textContent = model.verts; find('triangles').textContent = model.triangles;
    const by = find('by'), licence = find('licence'); by.textContent = model.by; by.href = model.page; [licence.textContent, licence.href] = model.licence;
    for (const button of picks) button.setAttribute('aria-pressed', String(button.dataset.model === name));
    // The old sword stays until the new picture is there, so it never jumps back to its start.
    poster.decode().catch(() => {}).then(() => {
      if (current !== name) return; root.classList.remove('ready', 'moved');
      viewer.setAttribute('orientation', model.lean); viewer.setAttribute('camera-target', 'auto auto auto'); viewer.setAttribute('camera-orbit', orbit()); viewer.setAttribute('src', file(name));
    });
  }
  function reset() { touched = square = turned = false; angle = speed = 0; viewer.resetTurntableRotation(0); root.classList.remove('moved'); viewer.setAttribute('camera-target', aim()); viewer.setAttribute('field-of-view', 'auto'); viewer.setAttribute('camera-orbit', orbit()); wake(); }
  viewer.addEventListener('focusin', () => root.classList.toggle('keys', Boolean(viewer.shadowRoot?.activeElement?.matches(':focus-visible')))); viewer.addEventListener('focusout', () => root.classList.remove('keys'));
  const took = () => { touched = true; root.classList.add('moved'); };

  viewer.addEventListener('progress', event => { const share = event.detail.totalProgress; bar.style.transform = `scaleX(${share})`; bar.style.opacity = share < 1 ? 1 : 0; });
  viewer.addEventListener('load', async event => {
    const name = current; if (event.detail.url !== file(name)) return; // an older choice that came late
    left.length = 0; prepare(); if (at < 1) show(); else warm(); angle = speed = 0; square = turned = false; viewer.resetTurntableRotation(0); viewer.setAttribute('camera-target', aim()); viewer.setAttribute('camera-orbit', orbit()); viewer.jumpCameraToGoal(); await viewer.updateComplete; viewer.jumpCameraToGoal();
    await new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); setTimeout(done, 400); });
    if (name !== current) return; ready = true; if (lost) return;
    root.classList.add('ready', 'started'); say('Drag to turn it'); overlay(); wake();
    if (!stills.length) for (const other of Object.keys(MODELS)) { const still = new Image(); still.src = `/renders/start-${other}.webp`; stills.push(still); }
  });
  viewer.addEventListener('error', event => {
    if (event.detail?.type === 'webglcontextlost') { lost = true; root.classList.remove('ready'); say('Loading'); return; }
    failed[current] = (failed[current] || 0) + 1; root.classList.add('broken'); say('This one did not load. Press it again.'); bar.style.opacity = 0;
  });

  // --- finished look on the left of the line, clay or mesh on the right ---
  const line = { value: 2 }, left = [], right = []; let Lit = null, mode = 'final', at = 1, goal = 1;
  function slice(material, side) { // leaves out everything on the other side of the line
    material.onBeforeCompile = shader => {
      shader.uniforms.uLine = line; shader.uniforms.uSide = { value: side };
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec4 vLine;\nvoid main() {').replace('#include <project_vertex>', '#include <project_vertex>\n\tvLine = gl_Position;');
      shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform float uLine;\nuniform float uSide;\nvarying vec4 vLine;\nvoid main() {\n\tif ((vLine.x / vLine.w - uLine) * uSide > 0.0) discard;');
    };
    material.needsUpdate = true; return material;
  }
  function prepare() {
    const scene = inside(); if (!scene?.traverse) return;
    scene.traverse(part => { if (part.isMesh && part.material && part.material.type !== 'ShadowMaterial' && part.geometry?.attributes?.position && !part.userData.copy) left.push(part); });
    for (const part of left) { slice(part.material, 1); if (part.material.isMeshStandardMaterial) Lit ||= part.material.constructor; }
  }
  function bare(from, grey) {
    const copy = Lit ? new Lit() : from.clone(); for (const map of MAPS) if (map in copy) copy[map] = null;
    copy.vertexColors = false; copy.side = from.side; copy.color.setScalar(grey); copy.emissive?.setScalar(0); copy.transparent = false; copy.opacity = 1; if ('roughness' in copy) { copy.roughness = 0.7; copy.metalness = 0; } return copy;
  }
  function build() { // the clay and mesh copies, made the first time somebody asks for them
    if (right.length) return; const triangles = left.reduce((sum, part) => sum + (part.geometry.index?.count || 0) / 3, 0), thin = Math.min(1, (4000 / triangles) ** 0.45); // the denser the mesh, the fainter its lines
    for (const part of left) {
      if (part.material.transparent) continue; // see-through sparkles have no shape to show
      const twin = material => { const copy = part.clone(false); copy.material = slice(material, -1); copy.userData = { copy: true }; copy.raycast = () => {}; return copy; };
      const dark = bare(part.material, 0.012), wire = bare(part.material, Lit ? 0 : 0.75); Object.assign(dark, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }); if ('roughness' in dark) dark.roughness = 1;
      Object.assign(wire, { wireframe: true, transparent: thin < 1, opacity: thin, depthWrite: false }); wire.emissive?.setScalar(1); if ('emissiveIntensity' in wire) wire.emissiveIntensity = 0.7;
      right.push({ part, clay: [twin(bare(part.material, 0.17))], mesh: [twin(dark), twin(wire)] });
    }
  }
  /** Makes the clay and mesh copies while the still picture covers the viewer, so the first press answers at once. */
  function warm() { build(); for (const { part, clay, mesh } of right) part.parent.add(...clay, ...mesh); inside()?.queueRender?.(); setTimeout(() => { if (at >= 1) show(); }, 100); }
  function show() {
    if (mode !== 'final' && left.length) build();
    for (const { part, clay, mesh } of right) for (const [name, copies] of [['clay', clay], ['mesh', mesh]]) for (const copy of copies) { if (at < 1 && (mode === name || (mode === 'final' && last === name))) { if (!copy.parent) part.parent.add(copy); } else if (copy.parent) copy.removeFromParent(); }
    line.value = at >= 1 ? 2 : at <= 0 ? -2 : at * 2 - 1; knife.style.left = `${at * 100}%`; root.classList.toggle('split', at < 1); knife.setAttribute('aria-valuenow', Math.round(at * 100)); inside()?.queueRender?.();
  }
  let last = 'mesh';
  const glide = to => { goal = at = to; show(); };
  function choose(name) { took(); wake(); if (mode !== 'final') last = mode; const from = mode; mode = name; for (const other of modes) other.setAttribute('aria-pressed', String(other.dataset.mode === name)); if (name === 'final') glide(1); else if (from === 'final' || at > 0.9) glide(0.5); else show(); }
  for (const button of modes) button.addEventListener('click', () => choose(button.dataset.mode));
  for (const button of picks) button.addEventListener('click', () => pick(button.dataset.model));
  const drag = event => { const box = stage.getBoundingClientRect(); goal = at = clamp((event.clientX - box.left) / box.width, 0, 1); if (at === 1) at = goal = 0.999; show(); };
  knife.addEventListener('pointerdown', event => { event.preventDefault(); event.stopPropagation(); knife.setPointerCapture(event.pointerId); knife.classList.add('held'); });
  knife.addEventListener('pointermove', event => { if (knife.hasPointerCapture(event.pointerId)) drag(event); });
  knife.addEventListener('lostpointercapture', () => { knife.classList.remove('held'); if (at > 0.95) choose('final'); });
  knife.addEventListener('keydown', event => { const step = { ArrowLeft: -0.05, ArrowRight: 0.05, Home: -1, End: 1 }[event.key]; if (!step) return; event.preventDefault(); const to = clamp(goal + step, 0, 1); if (to >= 1) choose('final'); else glide(to); });

  // --- the floor and the compass, drawn from where the camera is ---
  const floor = root.querySelector('.pv-floor'), ink = floor.getContext('2d'), axes = [...root.querySelectorAll('[data-axis]')], spokes = [...root.querySelectorAll('[data-spoke]')], AXES = { x: [1, 0, 0], y: [0, 0, -1], z: [0, 1, 0] };
  let W = 1, H = 1;
  function overlay() {
    if (!root.classList.contains('started')) return; const { theta, phi, radius } = viewer.getCameraOrbit(), st = Math.sin(theta), ct = Math.cos(theta), sp = Math.sin(phi), cp = Math.cos(phi);
    const toward = [sp * st, cp, sp * ct], across = [ct, 0, -st], up = [-cp * st, sp, -cp * ct], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    // Blender's compass: X red, Y green, Z blue and up. The far ones go behind the near ones.
    for (const node of axes) { const [name, sign] = node.dataset.axis, axis = AXES[name].map(v => v * (sign === '-' ? -1 : 1)); node.depth = dot(axis, toward); node.setAttribute('transform', `translate(${(40 + dot(axis, across) * 26).toFixed(1)} ${(40 - dot(axis, up) * 26).toFixed(1)})`); node.style.opacity = 0.62 + 0.38 * (node.depth + 1) / 2; }
    for (const node of spokes) { const axis = AXES[node.dataset.spoke]; node.depth = dot(axis, toward) / 2; node.setAttribute('x2', (40 + dot(axis, across) * 26).toFixed(1)); node.setAttribute('y2', (40 - dot(axis, up) * 26).toFixed(1)); }
    const order = [...axes, ...spokes].sort((a, b) => a.depth - b.depth), box = axes[0].parentNode; if (order.some((node, i) => box.children[i] !== node)) box.append(...order);
    if (ready) grid(toward, across, up, radius);
  }
  function grid(toward, across, up, radius) {
    const size = viewer.getDimensions(), middle = viewer.getBoundingBoxCenter(), target = viewer.getCameraTarget(), lens = H / 2 / Math.tan((inside()?.camera?.fov || viewer.getFieldOfView()) * RAD / 2);
    const long = Math.max(size.x, size.y, size.z), raw = long / 6, power = 10 ** Math.floor(Math.log10(raw)), cell = [1, 2, 5, 10].map(n => n * power).find(n => n >= raw), reach = long * 1.75, count = Math.floor(reach / cell), y = middle.y - size.y / 2 - target.y, ox = middle.x - target.x, oz = middle.z - target.z;
    ink.clearRect(0, 0, W, H); const shades = Array.from({ length: 9 }, () => new Path2D()), main = { x: Array.from({ length: 9 }, () => new Path2D()), z: Array.from({ length: 9 }, () => new Path2D()) };
    const put = (x, z) => { const px = x, py = y, pz = z, deep = radius - (px * toward[0] + py * toward[1] + pz * toward[2]); return deep < radius * 0.12 ? null : [W / 2 + (px * across[0] + pz * across[2]) / deep * lens, H / 2 - (px * up[0] + py * up[1] + pz * up[2]) / deep * lens]; };
    for (let i = -count; i <= count; i++) for (const way of ['x', 'z']) {
      let before = null; for (let k = 0; k <= 28; k++) {
        const along = -reach + 2 * reach * k / 28, side = i * cell, point = way === 'x' ? put(ox + along, oz + side) : put(ox + side, oz + along), far = Math.hypot(along - reach / 28, side) / reach;
        if (before && point && far < 1) { const path = (i ? shades : main[way])[Math.min(8, Math.floor((1 - far) * 9))]; path.moveTo(...before); path.lineTo(...point); } before = point;
      }
    }
    ink.lineWidth = Math.max(1, W / stage.clientWidth); for (let i = 0; i < 9; i++) { const fade = ((i + 0.5) / 9) ** 1.4; ink.strokeStyle = `rgba(255,255,255,${(fade * 0.2).toFixed(3)})`; ink.stroke(shades[i]); ink.strokeStyle = `rgba(255,70,92,${(fade * 0.6).toFixed(3)})`; ink.stroke(main.x[i]); ink.strokeStyle = `rgba(128,205,40,${(fade * 0.5).toFixed(3)})`; ink.stroke(main.z[i]); }
  }
  for (const node of axes) node.addEventListener('click', () => {
    const [name, sign] = node.dataset.axis, [around, height] = { 'x+': [90, 90], 'x-': [-90, 90], 'y+': [180, 90], 'y-': [0, 90], 'z+': [0, 0], 'z-': [0, 180] }[name + sign], now = viewer.getCameraOrbit().theta / RAD, near = around + 360 * Math.round((now - around) / 360);
    took(); square = true; wake(); viewer.setAttribute('camera-orbit', `${name === 'z' ? 360 * Math.round(now / 360) : near}deg ${height}deg ${distance()}%`);
  });
  viewer.addEventListener('camera-change', overlay);
  new ResizeObserver(() => { const sharp = Math.min(2, devicePixelRatio || 1); W = floor.width = Math.round(stage.clientWidth * sharp); H = floor.height = Math.round(stage.clientHeight * sharp); overlay(); if (ready && !touched) viewer.setAttribute('camera-orbit', orbit()); }).observe(stage);

  // --- turning, zooming and full screen ---
  // The wheel scrolls the page until you have taken hold of the model.
  if (!matchMedia('(pointer: coarse)').matches) { viewer.setAttribute('disable-zoom', ''); viewer.addEventListener('pointerdown', () => { viewer.disableZoom = false; if (ready) say('Scroll to zoom, double-click to reset'); }); stage.addEventListener('pointerleave', () => { viewer.disableZoom = true; if (ready) say('Drag to turn it'); }); }
  viewer.addEventListener('pointerdown', took); viewer.addEventListener('keydown', took); viewer.addEventListener('dblclick', reset);
  if (document.fullscreenEnabled) { full.hidden = false; full.addEventListener('click', () => { if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen().catch(() => {}); }); document.addEventListener('fullscreenchange', () => full.setAttribute('aria-label', document.fullscreenElement ? 'Leave full screen' : 'Full screen')); }

  // --- the turntable ---
  // A model turns once around to show all its sides, then it stands still and waits for you. Taking hold of it stops it at once.
  const PACE = 32 * RAD, ROUND = 2 * Math.PI; let turning = 0, then = 0, angle = 0, speed = 0, square = false, turned = false;
  function turn(now) {
    turning = 0; if (!moving()) { speed = 0; return; } const dt = Math.min(0.05, (now - then) / 1000); then = now;
    if (square) { const rest = ROUND * Math.round(angle / ROUND) - angle; angle += rest * (1 - Math.exp(-dt * 9)); if (Math.abs(rest) < 0.001) { angle = 0; square = false; } speed = 0; }
    else {
      const left = ROUND - angle; speed += ((touched ? 0 : Math.min(PACE, left * 1.5)) - speed) * (1 - Math.exp(-dt * (touched ? 12 : 4))); if (touched && speed < 0.004) speed = 0; angle += speed * dt;
      if (left < 0.004) { angle = speed = 0; turned = true; }
    }
    viewer.resetTurntableRotation(angle); turning = requestAnimationFrame(turn);
  }
  const moving = () => visible && ready && !document.hidden && (square || (!calm.matches && !turned && (!touched || speed > 0)));
  function wake() { if (!turning && moving()) { then = performance.now(); turning = requestAnimationFrame(turn); } }
  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }).observe(stage); document.addEventListener('visibilitychange', wake);
  if (flat) { root.classList.add('flat'); say('This browser has no 3D, so these are pictures'); return; }
  import(VIEWER).then(() => viewer.shadowRoot.addEventListener('webglcontextrestored', () => { lost = false; if (ready) { root.classList.add('ready'); say('Drag to turn it'); wake(); } }, true), () => { dead = true; root.classList.add('broken'); say('The 3D viewer could not load. Reload the page to try again.'); });
}
