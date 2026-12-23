// Look at the picture of The List through a sniper scope, and take the shot.
import { calm } from './calm.js';

// Where the photos on the board are, in parts of the picture's width and height. Subject 01 is crossed out already.
const BOARD = [{ id: '02', x: 0.5516, y: 0.489, w: 0.064, h: 0.154 }, { id: '03', x: 0.6375, y: 0.432, w: 0.064, h: 0.144 }, { id: '04', x: 0.7184, y: 0.5014, w: 0.063, h: 0.15 }];
const ZOOM = 2.7;

export function createScope(root) {
  const lens = root.querySelector('.sc-lens'), marks = root.querySelector('.sc-marks'), note = document.getElementById('scope-note'), picture = root.querySelector('img');
  const glass = lens.querySelector('.sc-glass'), copy = glass.querySelector('.sc-marks');
  let at = [0.5, 0.5], shown = [0.5, 0.5], kick = 0, inside = false, visible = false, frameId = 0, last = 0, clock = 0, hideTimer = 0, left = [...BOARD];
  const say = text => { note.textContent = text; };
  const spot = event => { const box = root.getBoundingClientRect(); return [Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)), Math.min(1, Math.max(0, (event.clientY - box.top) / box.height))]; };
  function show(on) { if (on === inside) return; inside = on; root.classList.toggle('aiming', on); if (on) { shown = [...at]; wake(); } }

  function frame(now) {
    frameId = 0; if (!inside || !visible) return; const dt = Math.min(0.1, (now - last) / 1000); last = now; clock += dt;
    const box = root.getBoundingClientRect(), follow = 1 - Math.exp(-dt * 16), sway = calm.matches ? 0 : 1; for (const i of [0, 1]) shown[i] += (at[i] - shown[i]) * follow; kick *= Math.exp(-dt * 7);
    const x = shown[0] * box.width + Math.sin(clock * 1.1) * 3.4 * sway, y = shown[1] * box.height + Math.sin(clock * 2.2) * 2.2 * sway - kick * 34, size = lens.offsetWidth;
    lens.style.transform = `translate(${x - size / 2}px,${y - size / 2}px)`; glass.style.width = box.width * ZOOM + 'px'; glass.style.height = box.height * ZOOM + 'px'; glass.style.transform = `translate(${size / 2 - x * ZOOM}px,${size / 2 - y * ZOOM}px)`;
    aim = [x / box.width, y / box.height]; wake();
  }
  let aim = [0.5, 0.5]; const wake = () => { if (!frameId && inside && visible) { if (!last || performance.now() - last > 200) last = performance.now(); frameId = requestAnimationFrame(frame); } };

  function shoot() {
    if (!left.length) { for (const layer of [marks, copy]) layer.querySelectorAll('.sc-hole, .sc-cross').forEach(mark => mark.remove()); left = [...BOARD]; return say('Three subjects are left on the board. Take aim and shoot.'); }
    const [x, y] = aim; for (const layer of [marks, copy]) { const hole = document.createElement('i'); hole.className = 'sc-hole'; hole.style.left = x * 100 + '%'; hole.style.top = y * 100 + '%'; layer.append(hole); while (layer.querySelectorAll('.sc-hole').length > 14) layer.querySelector('.sc-hole').remove(); }
    if (!calm.matches) kick = 1;
    const hit = left.find(photo => Math.abs(photo.x - x) < photo.w / 2 && Math.abs(photo.y - y) < photo.h / 2);
    if (!hit) { say('Missed.'); return; }
    left = left.filter(photo => photo !== hit);
    for (const layer of [marks, copy]) { const cross = document.createElement('b'); cross.className = 'sc-cross'; cross.style.left = hit.x * 100 + '%'; cross.style.top = hit.y * 100 + '%'; layer.append(cross); }
    say(left.length ? `Subject ${hit.id} is off the list. ${left.length} to go.` : 'That was the last one. The list is done.');
  }

  root.addEventListener('pointerenter', event => { if (event.pointerType === 'touch') return; at = spot(event); show(true); });
  root.addEventListener('pointermove', event => { at = spot(event); if (event.pointerType !== 'touch') show(true); });
  root.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') show(false); });
  root.addEventListener('click', event => {
    if (event.pointerType === 'touch' || matchMedia('(hover: none)').matches) {
      // A fingertip is bigger than the photos, so the scope swings onto the one that is next to it.
      at = spot(event); show(true); shown = [...at]; aim = [...at]; const off = photo => Math.hypot((photo.x - at[0]) / 0.066, (photo.y - at[1]) / 0.135), near = [...left].sort((a, b) => off(a) - off(b))[0]; if (near && off(near) < 1) at = [near.x, near.y];
      clearTimeout(hideTimer); hideTimer = setTimeout(() => show(false), 2200); setTimeout(shoot, 260); return; }
    shoot();
  });
  // The enlarged picture is drawn once, unseen, so the scope is there at once the first time you raise it.
  let warm = 0;
  new IntersectionObserver(entries => {
    visible = entries.at(-1).isIntersecting; wake(); clearTimeout(warm);
    if (visible) warm = setTimeout(() => { root.classList.add('near'); if (!inside) { inside = true; frame(performance.now()); inside = false; } }, 250);
  }).observe(root);
  glass.style.backgroundImage = `url(${picture.currentSrc || picture.src})`;
}
