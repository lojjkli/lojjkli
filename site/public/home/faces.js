// lojjkli's face the way it is on his profile: a big one, and a crowd of small ones in the dark.
// They stand still like in the picture. The big one looks at you, small ones make way, and a press turns one round.
import { calm } from './calm.js';

const SVG = 'http://www.w3.org/2000/svg', make = (name, attributes) => { const node = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); return node; };
// Measured from his picture. The face is 410 wide and 129 high, and turns around its middle.
const EYES = [[-205, -64.5], [138, -64.5]], EYE = [67, 62], MOUTH = [-145, 2.5, 281, 62];
const CROWD = [ // across and down (parts of the space), width in parts, tilt, shade
  [0.13, 0.13, 0.092, 6, '#cdcdcd'], [0.385, 0.215, 0.112, 7, '#fdfdfd'], [0.62, 0.1, 0.108, -1, '#f3f3f3'], [0.86, 0.075, 0.1, -8, '#eaeaea'], [0.885, 0.31, 0.106, 10, '#b5312a'],
  [0.085, 0.4, 0.086, -12, '#dedede'], [0.17, 0.79, 0.104, 9, '#f6f6f6'], [0.5, 0.905, 0.094, -6, '#d6d6d6'], [0.83, 0.8, 0.116, 14, '#fbfbfb'], [0.95, 0.575, 0.078, -5, '#c6c6c6'],
];

export function createFaces(svg) {
  const face = shade => { const group = make('g', { fill: shade }), eyes = make('g', {}); for (const [x, y] of EYES) eyes.append(make('rect', { x, y, width: EYE[0], height: EYE[1] })); group.append(eyes, make('rect', { x: MOUTH[0], y: MOUTH[1], width: MOUTH[2], height: MOUTH[3] })); return { group, eyes }; };
  const list = CROWD.map(([x, y, width, tilt, shade]) => ({ ...face(shade), home: [x, y], width, tilt, dx: 0, dy: 0, vx: 0, vy: 0, turn: 0, goal: 0, spin: 0, blink: 0 }));
  const big = { ...face('#fff'), home: [0.5, 0.545], width: 0.5, tilt: 0, big: true, dx: 0, dy: 0, vx: 0, vy: 0, turn: 0, goal: 0, spin: 0, blinkAt: 2, blink: 0, look: [0, 0] };
  list.push(big); svg.replaceChildren(...list.map(item => item.group));
  let W = 1, H = 1, pointer = null, clock = 0, last = 0, visible = false, frameId = 0;
  function measure() { const box = svg.getBoundingClientRect(); if (!box.width) return; W = box.width; H = box.height; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); draw(0); }

  function draw(dt) {
    clock += dt; const still = calm.matches ? 0 : 1, wide = Math.min(W, H * 1.35);
    for (const item of list) {
      const size = item.width * wide / 410; let x = item.home[0] * W, y = item.home[1] * H, angle = item.tilt;
      if (item.big) {
        const to = pointer ? [Math.max(-1, Math.min(1, (pointer[0] - x) / 320)), Math.max(-1, Math.min(1, (pointer[1] - y) / 260))] : [0, 0]; for (const i of [0, 1]) item.look[i] += (to[i] - item.look[i]) * Math.min(1, dt * 6); x += item.look[0] * 16; y += item.look[1] * 12; angle += item.look[0] * 3;
      }
      // small ones slide out of the pointer's way and back
      if (pointer && !item.big) { const ax = x + item.dx - pointer[0], ay = y + item.dy - pointer[1], far = Math.hypot(ax, ay) || 1, push = Math.max(0, 1 - far / 95); item.vx += ax / far * push * 10000 * dt; item.vy += ay / far * push * 10000 * dt; item.spin += (ax > 0 ? 1 : -1) * push * 420 * dt; }
      item.vx += (-item.dx * 70 - item.vx * 13) * dt; item.vy += (-item.dy * 70 - item.vy * 13) * dt; item.dx += item.vx * dt; item.dy += item.vy * dt;
      if (!item.big) { // but never out of the picture
        const edge = size * 205 + 5, left = Math.max(edge, Math.min(W - edge, x + item.dx)), top = Math.max(edge, Math.min(H - edge, y + item.dy));
        if (left !== x + item.dx) { item.dx = left - x; item.vx = 0; } if (top !== y + item.dy) { item.dy = top - y; item.vy = 0; }
      }
      item.spin += ((item.goal - item.turn) * 110 - item.spin * 21) * dt; item.turn += item.spin * dt;
      if (item.big && clock > item.blinkAt && still) { item.blink = 1; item.blinkAt = clock + (Math.random() < 0.25 ? 0.3 : 1.8 + Math.random() * 5); } item.blink = Math.max(0, item.blink - dt * 7.4);
      const shut = 1 - Math.sin(Math.min(1, item.blink) * Math.PI) * 0.92, middle = EYES[0][1] + EYE[1] / 2;
      item.group.setAttribute('transform', `translate(${(x + item.dx).toFixed(2)} ${(y + item.dy).toFixed(2)}) rotate(${(angle + item.turn).toFixed(2)}) scale(${size.toFixed(4)})`);
      item.eyes.setAttribute('transform', item.big ? `translate(${(item.look[0] * 9).toFixed(1)} ${(middle + item.look[1] * 5).toFixed(1)}) scale(1 ${shut.toFixed(3)}) translate(0 ${-middle})` : `translate(0 ${middle}) scale(1 ${shut.toFixed(3)}) translate(0 ${-middle})`);
      item.at = [x + item.dx, y + item.dy, size * 205];
    }
  }
  const place = event => { const box = svg.getBoundingClientRect(); return [event.clientX - box.left, event.clientY - box.top]; };
  addEventListener('pointermove', event => { if (visible && event.pointerType !== 'touch') pointer = place(event); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { pointer = null; });
  // Press one and it turns once around.
  svg.addEventListener('click', event => { const p = place(event), hit = list.map(item => [Math.min(Math.hypot(item.at[0] - p[0], item.at[1] - p[1]), item.big ? 1e4 : Math.hypot(item.home[0] * W - p[0], item.home[1] * H - p[1])) - item.at[2], item]).sort((a, b) => a[0] - b[0])[0]; if (hit[0] > 26 || calm.matches) return; const item = hit[1]; item.goal += p[0] < item.at[0] ? 360 : -360; item.vy = Math.max(item.vy - (item.big ? 580 : 820), item.big ? -750 : -1070); item.blink = 1; });

  function frame(now) { frameId = 0; if (!visible || document.hidden) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; draw(dt); if (!calm.matches) frameId = requestAnimationFrame(frame); }
  const wake = () => { if (!frameId && visible && !document.hidden) { last = performance.now(); frameId = requestAnimationFrame(frame); } };
  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }, { rootMargin: '60px' }).observe(svg);
  document.addEventListener('visibilitychange', wake); new ResizeObserver(measure).observe(svg); measure();
}
