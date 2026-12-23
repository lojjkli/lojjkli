// Starts the moving parts of the main page.
import { calm } from './calm.js';
import { createPreviewer } from './previewer.js';
import { createFaces } from './faces.js';
import { createTrade } from './zvalues.js';
import { createScope } from './scope.js';

const $ = id => document.getElementById(id);
createPreviewer($('previewer'));
createFaces($('faces'));
createTrade($('trade'));
createScope($('scope'));

// Taggy fishing in his card. Building his lake takes a moment, so that waits until the page stands still.
const canvas = $('home-pond'), card = canvas.parentElement; let near = false, later = 0;
const soon = () => { clearTimeout(later); if (near) later = setTimeout(fish, 200); };
const watch = new IntersectionObserver(entries => { near = entries.at(-1).isIntersecting; soon(); }, { rootMargin: '300px' });
watch.observe(card); addEventListener('scroll', soon, { passive: true });

// He also shows what the words under "Modeling" mean: bare clay, nothing but his triangles, or painted.
const LOOKS = { clay: [1, 'no paint yet'], mesh: [2, 'im 72 triangles'], paint: [0, 'fresh paint'] }, words = [...document.querySelectorAll('[data-look]')], list = words[0].parentElement;
new IntersectionObserver(async (entries, seen) => {
  if (!entries.at(-1).isIntersecting) return; seen.disconnect();
  const { createStage } = await import('/taggy/landing/stage.js'), stage = createStage(); if (!stage.wear) return; // no 3D here
  const show = name => { const [skin, text] = LOOKS[name] || [0, '']; stage.wear(skin); stage.say(text); };
  for (const word of words) {
    const button = document.createElement('button'); button.type = 'button'; button.textContent = word.textContent; word.replaceChildren(button);
    for (const kind of ['pointerenter', 'focus', 'click']) button.addEventListener(kind, () => show(word.dataset.look));
  }
  list.addEventListener('pointerleave', event => { if (event.pointerType !== 'touch') show(); });
  list.addEventListener('focusout', event => { if (!list.contains(event.relatedTarget)) show(); });
}, { rootMargin: '400px' }).observe($('skills'));

async function fish() {
  watch.disconnect(); removeEventListener('scroll', soon);
  const [{ createPond }, { SPOTS, RARITIES }, { pickFish }] = await Promise.all([import('/taggy/landing/pond.js'), import('/taggy/landing/data.js'), import('/taggy/landing/odds.js')]);
  const places = ['dock', 'cloudsea', 'volcano', 'lake', 'mirrorlake'].map(id => SPOTS.find(spot => spot.id === id)), order = Object.keys(RARITIES), wait = time => new Promise(done => setTimeout(done, time));
  let bite, pull = null, dozing = false, nap = 0;
  const pond = createPond(canvas, { onBite() { pond.asleep = false; bite?.(); } }); pond.go(places[0]); card.classList.add('live');

  // He is fishing by himself, but the moment you are there it is your fish: he waits for your click before he pulls.
  card.addEventListener('click', event => { const box = canvas.getBoundingClientRect(), at = [event.clientX - box.left, event.clientY - box.top]; if (pull) pull(); else if (!pond.poke(at)) pond.recast(at); });
  // Go for his button and he hops. Leave him alone and he nods off over his rod until something bites or you are back.
  const button = document.querySelector('.btn.taggy'); for (const kind of ['pointerenter', 'focus']) button.addEventListener(kind, () => { if (!calm.matches && !pond.biting) pond.react('hop'); });
  function stir() { clearTimeout(nap); if (dozing) { dozing = pond.asleep = false; if (!pond.biting) pond.react('start'); } nap = setTimeout(() => { dozing = pond.asleep = true; }, 20e3); }
  for (const name of ['pointermove', 'pointerdown', 'keydown', 'scroll']) addEventListener(name, stir, { passive: true }); stir();

  // Two catches, then on to the next place. The lake itself stops while it is off screen.
  for (let catches = 0; !calm.matches; catches++) {
    const place = places[(catches >> 1) % places.length]; if (catches && catches % 2 === 0) { pond.go(place); await wait(1300); }
    const next = pickFish(place); await new Promise(done => { bite = done; pond.cast(next, order.indexOf(next.rarity), RARITIES[next.rarity]); pond.asleep = dozing; });
    await Promise.race([wait(card.matches(':hover') ? 6000 : 900), new Promise(done => { pull = done; })]); pull = null; await pond.reel(); await wait(4600);
  }
}
