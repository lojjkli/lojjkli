// Starts everything on the public Taggy page. The dashboard has its own script.
import { createStage } from './stage.js';
import { createChat } from './chat.js';
import { createScenes, createRaid } from './scenes.js';
import { createFishing } from './fishing.js';
import { createCommands } from './commands.js';

const $ = id => document.getElementById(id);
const stage = createStage();
const chat = createChat({ root: $('taggy-chat'), tries: $('taggy-tries'), stage });
createScenes();
createRaid(stage);
createFishing();
createCommands(chat);

// Buttons elsewhere on the page can run a command in the chat.
document.addEventListener('click', event => {
  const button = event.target.closest('[data-try]');
  if (!button) return;
  $('taggy-chat').parentElement.scrollIntoView({ block: 'start' }); void chat.run(button.dataset.try); if (!event.detail) $('taggy-chat').querySelector('.tc-log:not([hidden])').focus({ preventScroll: true });
});

// On a phone the links of the bar are a list. Opened with the keyboard, it starts at the first link.
const head = document.querySelector('header'), menu = $('page-menu'), list = $('page-links');
function unfold(open) { head.classList.toggle('open', open); menu.setAttribute('aria-expanded', String(open)); }
menu.addEventListener('click', event => { const open = !head.classList.contains('open'); unfold(open); if (open && !event.detail) list.querySelector('a').focus(); });
document.addEventListener('click', event => { if (list.contains(event.target) || !head.contains(event.target)) unfold(false); });
addEventListener('keydown', event => { if (event.key === 'Escape' && head.classList.contains('open')) { unfold(false); menu.focus(); } });
matchMedia('(min-width:821px)').addEventListener('change', () => unfold(false));

// Right at the top the bar is see-through, so Taggy can jump up behind the links.
const atTop = () => head.classList.toggle('top', scrollY < 8);
addEventListener('scroll', atTop, { passive: true }); atTop();

// The night only moves while you can see it.
const sight = new IntersectionObserver(entries => { for (const { target, isIntersecting } of entries) target.classList.toggle('live', isIntersecting); });
for (const scene of document.querySelectorAll('.lp-night, .lp-cta-card')) sight.observe(scene);

// Mark the part of the page you are in.
const links = new Map([...document.querySelectorAll('.lp-nav a')].map(link => [document.querySelector(link.hash), link]));
const middle = new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    const link = links.get(target); link.classList.toggle('here', isIntersecting);
    if (isIntersecting) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current');
  }
}, { rootMargin: '-46% 0px -52% 0px' });
for (const section of links.keys()) middle.observe(section);
