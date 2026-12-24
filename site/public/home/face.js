// lojjkli's face: it floats around slowly, glances to the sides and blinks.
import { calm } from './calm.js';

export function createFace(svg) {
  const face = svg.firstElementChild, eyes = face.firstElementChild, EYE_X = 502, EYE_Y = 466;
  const look = [0, 0], goal = [0, 0];
  let clock = 0, last = 0, frameId = 0, visible = false, lookIn = 2.5 + Math.random() * 4, hold = 0, blinkIn = 1.2 + Math.random() * 3, blink = 0, again = false;

  function draw(dt) {
    clock += dt;
    const x = 40 * Math.sin(0.62 * clock) + 22 * Math.sin(0.97 * clock + 1.3), y = 24 * Math.sin(0.73 * clock + 0.5) + 15 * Math.sin(1.27 * clock);
    const tilt = 3 * Math.sin(0.55 * clock) + 1.6 * Math.sin(0.91 * clock + 2);
    face.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${tilt.toFixed(2)} 500 500)`);

    if (hold > 0) { hold -= dt; if (hold <= 0) goal.fill(0); }
    else if ((lookIn -= dt) <= 0) { goal[0] = (Math.random() * 2 - 1) * 16; goal[1] = (Math.random() * 2 - 1) * 7; hold = 0.4 + Math.random() * 0.7; lookIn = 3 + Math.random() * 5; }
    for (const i of [0, 1]) look[i] += (goal[i] - look[i]) * Math.min(1, dt * 6);

    // A blink goes from 0 to 2: shut at 1, open again at 2. Now and then he blinks twice.
    if (blink) { blink += dt / 0.13; if (blink >= 2) { blink = again ? 0.001 : 0; again = false; blinkIn = 1.6 + Math.random() * 4.2; } }
    else if ((blinkIn -= dt) <= 0) { blink = 0.001; again = Math.random() < 0.25; }
    const open = 1 - 0.92 * (1 - Math.abs(1 - (blink || 2)));
    eyes.setAttribute('transform', `translate(${(look[0] + EYE_X).toFixed(1)} ${(look[1] + EYE_Y).toFixed(1)}) scale(1 ${open.toFixed(3)}) translate(${-EYE_X} ${-EYE_Y})`);
  }

  function frame(now) { frameId = 0; if (!visible || document.hidden || calm.matches) return; draw(Math.min(0.05, (now - last) / 1000)); last = now; frameId = requestAnimationFrame(frame); }
  const wake = () => { if (!frameId) { last = performance.now(); frameId = requestAnimationFrame(frame); } };
  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; wake(); }).observe(svg);
  document.addEventListener('visibilitychange', wake); calm.addEventListener('change', wake);
}
