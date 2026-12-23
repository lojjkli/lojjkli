// The 3D Taggy who sits on things. There is one of him, and he drops onto whichever
// perch is on screen: his profile card, the chat, the raid panel and the last call.
import { createTaggy, SEAT } from './taggy3d.js';

export const calm = matchMedia('(prefers-reduced-motion: reduce)');
export const signedIn = () => document.body.classList.contains('signed-in');

const POKES = [['wave', 'hi im taggy'], ['hop', 'that tickles'], ['spin', 'again!'], ['cheer', 'wheee'], ['start', 'im just a bebe'], ['no', 'ok thats enough'], ['sulk', '']];
const HELLOS = { hero: 'poke me', chat: 'say something', raid: 'let them try', cta: 'take me home', made: 'im a model too' };

export function createStage() {
  const perches = [...document.querySelectorAll('.lp-perch')];
  const silent = { react() {}, say() {}, look() {}, perch: '' };
  const canvas = document.createElement('canvas'), dock = perches.find(perch => perch.dataset.perch === 'cta');
  // On the last dock he has a shadow, and the water below shows him: the higher he is, the deeper his reflection.
  const shade = document.createElement('i'), water = document.createElement('i'); shade.className = 'lp-shade'; water.className = 'lp-water';
  let depth = 0;
  function mirror(lift, turned) {
    water.classList.toggle('back', Math.cos(turned) < 0);
    if (!lift && !depth) return;
    const pixel = parseFloat(getComputedStyle(water).width) / 60, next = Math.round(lift * canvas.clientHeight / taggy.units / pixel); if (next === depth) return;
    depth = next; water.style.transform = next ? `translateY(${next * pixel}px)` : ''; water.style.opacity = next > 34 ? 0 : 1;
  }
  const taggy = perches.length ? createTaggy(canvas, { onFrame: (_, pose) => { if (current === dock) mirror(pose.lift, taggy.yaw + pose.yaw + pose.headYaw); } }) : null;
  if (!taggy) {
    // No 3D on this device. Then a picture of him sits in each of his places.
    dock?.append(shade, water);
    for (const perch of perches) perch.append(Object.assign(new Image(432, 526), { src: '/taggy/assets/taggy-sits.webp', alt: '', className: 'lp-taggy here' }));
    return silent;
  }

  const holder = document.createElement('div'); holder.className = 'lp-taggy';
  const button = document.createElement('button'); button.type = 'button'; button.setAttribute('aria-label', 'Poke Taggy');
  const bubble = document.createElement('div'); bubble.className = 'bubble gone'; bubble.setAttribute('role', 'status');
  canvas.setAttribute('aria-hidden', 'true');
  holder.append(canvas, button, bubble);
  Object.assign(taggy, { units: 4.4, centre: [0, 0.12] });
  // How far up the canvas the edge he sits on is.
  const seat = ((taggy.project(0, SEAT, 0.17)[1] - taggy.centre[1]) * 2 / taggy.units + 1) / 2;

  let current = null, onScreen = false, frameId = 0, last = 0, poked = 0, bubbleTimer = 0, slow = 0, quality = Math.min(2, devicePixelRatio || 1);
  const greeted = new Set();
  const awake = () => current && onScreen && !document.hidden && !signedIn();

  function frame(now) {
    frameId = 0;
    if (!awake()) return;
    const gap = now - last;
    // While he only sits there, a fast screen gets every second or third picture of him. That saves battery and nobody sees it.
    if (gap < 10 && !taggy.moving()) return wake();
    last = now;
    // Drop the resolution once if this device cannot keep up.
    if (gap < 200 && quality > 1) { slow = slow * 0.95 + (gap > 27 ? 0.05 : 0); if (slow > 0.6) { quality = 1; slow = 0; taggy.resize(quality); } }
    taggy.render(Math.min(gap / 1000, 0.05));
    if (!calm.matches || taggy.busy()) wake();
  }
  function wake() { if (!frameId && awake()) frameId = requestAnimationFrame(frame); }
  function settle() { taggy.still = calm.matches; taggy.resize(quality); taggy.render(0); wake(); }

  function say(text, time = 2600) {
    clearTimeout(bubbleTimer);
    if (text) {
      bubble.style.marginBottom = ''; const box = holder.getBoundingClientRect(), low = bubble.getBoundingClientRect().bottom;
      if (low < 20 || low > innerHeight) text = ''; // he only talks while you can see his face
      else {
        bubble.textContent = text;
        // It opens to his right, or to his left when the screen ends there. Under the menu bar it moves down a little.
        const right = box.left + box.width * 0.69 + bubble.offsetWidth, top = low - bubble.offsetHeight;
        holder.classList.toggle('flip', right > document.documentElement.clientWidth - 8);
        if (top < 80) bubble.style.marginBottom = (top - 80) + 'px';
      }
    }
    bubble.classList.toggle('gone', !text);
    if (text && time) bubbleTimer = setTimeout(() => bubble.classList.add('gone'), time);
    return !!text;
  }
  function react(name, text) {
    if (!calm.matches) { taggy.look(0.36, 0); taggy.react(name); } // what he does, he does facing you
    if (text !== undefined) say(text);
    wake();
  }
  /** Turns his head to a point on the screen. */
  function look(x, y) {
    if (!awake() || taggy.busy()) return;
    const box = canvas.getBoundingClientRect();
    taggy.look((x - box.left - taggy.headAt[0] * box.width) / (innerWidth * 0.42) + 0.36, (y - box.top - taggy.headAt[1] * box.height) / (innerHeight * 0.55));
  }
  addEventListener('pointermove', event => { if (event.pointerType !== 'touch') look(event.clientX, event.clientY); }, { passive: true });
  addEventListener('pointerdown', event => { if (event.pointerType === 'touch') look(event.clientX, event.clientY); }, { passive: true });

  // Pick him up with the mouse, and he drops when you let go.
  let grab = 0, carried = false;
  button.addEventListener('pointerdown', event => { carried = false; if (event.pointerType === 'mouse' && !event.button && !calm.matches && !taggy.busy()) grab = event.clientY; });
  addEventListener('pointermove', event => {
    if (!grab) return;
    const up = (grab - event.clientY) / canvas.clientHeight * taggy.units;
    if (!carried && up < 0.12) return;
    if (!carried) { carried = true; button.style.cursor = 'grabbing'; say(''); }
    taggy.held = Math.min(Math.max(up, 0.01), 0.5); wake();
  }, { passive: true });
  function letGo() { grab = 0; if (!taggy.held) return; const height = taggy.held; taggy.held = 0; button.style.cursor = ''; taggy.drop(height); wake(); }
  for (const name of ['pointerup', 'pointercancel', 'blur']) addEventListener(name, letGo);

  // Or just poke him. Too often in a row makes him dizzy.
  let quick = 0, lastPoke = 0, dizzyTill = 0;
  button.addEventListener('click', event => {
    if (carried && event.detail || event.timeStamp < dizzyTill) return; // a key press has no detail
    quick = event.timeStamp - lastPoke < 450 ? quick + 1 : 0; lastPoke = event.timeStamp;
    if (quick > 3 && !calm.matches) { quick = 0; dizzyTill = event.timeStamp + 2600; return react('dizzy', 'too fast'); }
    const [move, text] = POKES[poked++ % POKES.length]; react(move, text);
  });

  // Left alone for a while he falls asleep, and he starts when you come back.
  let idle = 0;
  function stir() {
    clearTimeout(idle);
    if (taggy.asleep) { taggy.asleep = false; react('start', 'im awake'); }
    idle = setTimeout(() => { if (awake() && !calm.matches && !taggy.busy()) { taggy.asleep = true; say(''); } }, 40e3);
  }
  for (const name of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(name, stir, { passive: true });
  stir();

  function sit(perch) {
    if (perch === current) return;
    current = perch; stage.perch = perch.dataset.perch;
    holder.classList.remove('here'); say('');
    if (perch === dock) perch.append(shade, water); else { shade.remove(); water.remove(); }
    perch.append(holder);
    holder.style.bottom = `calc(var(--h, 560px) * ${-seat})`;
    taggy.wall = stage.perch !== 'cta'; taggy.asleep = false;
    taggy.reset(); taggy.resize(quality);
    if (!calm.matches) taggy.drop(3.3);
    taggy.render(0);
    requestAnimationFrame(() => holder.classList.add('here'));
    last = performance.now(); wake();
  }
  taggy.onLand = () => {
    // What he lands on answers like the thing it is: a dock goes down by one of its own pixels, with everything on it,
    // the chat window gives a little, and the rock at the raid does not move.
    const seatOf = current.parentElement, docks = { hero: null, cta: '::before' };
    if (seatOf.animate && !calm.matches) {
      if (stage.perch in docks) seatOf.animate([{ transform: 'translateY(3px)', easing: 'step-end' }, { transform: 'none' }], { duration: 170, pseudoElement: docks[stage.perch] });
      else if (stage.perch === 'chat') seatOf.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(2px)' }, { transform: 'translateY(0)' }], { duration: 300, easing: 'ease-out' });
    }
    const here = stage.perch; if (greeted.has(here)) return;
    setTimeout(() => { if (stage.perch === here && onScreen && !taggy.busy() && say(HELLOS[here], 5200)) greeted.add(here); }, 700);
  };

  /** He stays put while his seat is in view, then moves to the next one that is. */
  function choose() {
    if (signedIn()) return;
    const inView = perches.filter(perch => { const { top } = perch.getBoundingClientRect(); return top > 90 && top < innerHeight * (current ? 0.94 : 1.35); });
    if (inView.length && !inView.includes(current)) sit(inView[0]);
  }
  let queued = false;
  const later = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; choose(); }); } };
  addEventListener('scroll', later, { passive: true });
  addEventListener('resize', () => { later(); if (current) settle(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
  new MutationObserver(later).observe(document.body, { attributes: true, attributeFilter: ['class'] }); // logged out: he is back
  calm.addEventListener('change', settle);
  new IntersectionObserver(entries => { onScreen = entries.at(-1).isIntersecting; last = performance.now(); wake(); }).observe(holder);
  canvas.addEventListener('webglcontextrestored', () => wake());

  const stage = { react, say, perch: '', wear(skin) { taggy.skin = skin; wake(); }, look(node) { const box = node.getBoundingClientRect(); look(box.left + box.width / 2, box.top + box.height / 2); } };
  choose();
  if (calm.matches) say(HELLOS.hero, 0);
  return stage;
}
