// The four small Discord windows under "What he looks after", and the raid demo.
import { calm } from './stage.js';
import { dots, answer } from './chat.js';

const wait = ms => new Promise(done => setTimeout(done, ms));
const el = (tag, className, ...children) => { const node = document.createElement(tag); if (className) node.className = className; node.append(...children.filter(child => child != null)); return node; };
const picture = src => { const image = new Image(192, 192); image.src = src; image.alt = ''; return image; };
/** A message from Taggy, the way the windows in the page draw it. */
function fromTaggy(...body) {
  return el('div', 'dc-msg', el('span', 'dc-face', picture('/taggy/assets/taggy-avatar.svg')), el('div', 'dc-body', el('div', 'dc-name bot', 'Taggy', el('small', '', 'APP')), ...body));
}
function onlyYou(box, text) { box.replaceChildren(fromTaggy(el('p', '', text), el('p', 'dc-only', 'Only you can see this'))); }

export function createScenes() {
  const scene = name => document.querySelector(`[data-scene="${name}"]`);
  // The start of a channel is either fully in the window or scrolled away, never cut in half.
  for (const start of document.querySelectorAll('.lp-scenes .dc-start')) new IntersectionObserver(entries => { start.style.visibility = entries.at(-1).intersectionRatio > 0.99 ? '' : 'hidden'; }, { root: start.parentElement, threshold: [0, 0.99, 1] }).observe(start);

  // Verify: press the button and you are in.
  const door = scene('two').querySelector('.dc'), verify = door.querySelector('[data-do=verify]'), answers = door.querySelector('.dc-replies');
  verify.addEventListener('click', () => answer(verify, () => onlyYou(answers, 'You’re verified. Welcome!')));

  // Giveaway: you can enter and leave.
  const draw = scene('three').querySelector('.dc'), enter = draw.querySelector('[data-do=giveaway]'), count = draw.querySelector('[data-entries]'), said = draw.querySelector('.dc-replies');
  let entries = Number(count.textContent);
  enter.addEventListener('click', () => answer(enter, () => {
    const joined = enter.getAttribute('aria-pressed') !== 'true'; enter.setAttribute('aria-pressed', String(joined)); count.textContent = entries += joined ? 1 : -1;
    onlyYou(said, joined ? 'You’re entered! Click the button again if you want to leave.' : 'You’ve left this giveaway.');
  }));

  // Roles: press to take one, press again to drop it.
  const panel = scene('four').querySelector('.dc'), pills = panel.querySelector('[data-pills]'), note = panel.querySelector('.dc-replies');
  const COLOURS = { 'Game nights': '#57c7ff', News: '#ffb84d', Art: '#ff7ab8', Fishing: '#7ee0a1' };
  for (const button of panel.querySelectorAll('[data-do=role]')) button.addEventListener('click', () => answer(button, () => {
    const role = button.dataset.role, on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', String(on));
    if (on) { const pill = el('span', 'pill-role', role); pill.dataset.role = role; pill.style.setProperty('--c', COLOURS[role]); pills.append(pill); }
    else [...pills.children].find(pill => pill.dataset.role === role)?.remove();
    onlyYou(note, 'Your roles are updated.');
  }));
}

const PRESETS = { relaxed: { joins: 15, minutes: 5 }, standard: { joins: 8, minutes: 10 }, strict: { joins: 5, minutes: 15 } };
export function createRaid(stage) {
  const get = id => document.getElementById(id), slots = get('raid-slots'), count = get('raid-count'), go = get('raid-go'), dm = get('raid-dm'), table = get('raid-table');
  const quiet = count.textContent;
  let level = 'standard', turn = 0;
  const running = on => go.setAttribute('aria-disabled', String(on));
  const places = Array.from({ length: 40 }, () => el('li')); slots.replaceChildren(...places);
  function clear() { for (const place of places) { place.className = ''; place.replaceChildren(); } dm.classList.remove('on'); dm.querySelector('.entry p').textContent = `${PRESETS[level].joins} joins in 10s; join shield activated`; }
  function pick(next) {
    level = next; turn++; clear(); count.textContent = quiet; running(false);
    for (const cell of table.querySelectorAll('td[data-level]')) cell.classList.toggle('on', cell.dataset.level === level);
    for (const button of table.querySelectorAll('button[data-level]')) button.setAttribute('aria-pressed', String(button.dataset.level === level));
  }
  table.addEventListener('click', event => { const button = event.target.closest('button[data-level]'); if (button) { pick(button.dataset.level); stage.react('nod'); } });
  go.addEventListener('click', async () => {
    if (go.getAttribute('aria-disabled') === 'true') return;
    const mine = ++turn, { joins, minutes } = PRESETS[level], quick = calm.matches, pause = ms => quick ? null : wait(ms);
    clear(); running(true); count.textContent = 'Here they come.'; await pause(450);
    count.setAttribute('aria-live', 'off'); // a screen reader only hears how it ends
    for (let i = 0; i < places.length; i++) {
      if (mine !== turn) return;
      places[i].append(el('span', `dc-face bot-${1 + Math.floor(Math.random() * 6)}`)); stage.look(places[i]);
      if (i + 1 < joins) { count.textContent = `${i + 1} join${i ? 's' : ''} in 10 seconds`; await pause(Math.max(110, 1500 / joins)); }
      else if (i + 1 === joins) {
        // His glasses come down, and in that moment everybody is out.
        count.textContent = `${joins} joins in 10 seconds`; await pause(200); stage.react('shades', 'nope'); await pause(400); if (mine !== turn) return;
        count.textContent = `${joins} joins in 10 seconds. That’s a raid.`; for (const place of places.slice(0, joins)) place.classList.add('out');
        dm.classList.add('on'); await pause(900);
      } else { setTimeout(() => { if (mine === turn) places[i].classList.add('out'); }, quick ? 0 : 190); await pause(58); }
    }
    await pause(420); if (mine !== turn) return;
    count.setAttribute('aria-live', 'polite'); count.textContent = `All 40 are timed out for ${minutes} minutes.`; running(false);
    stage.react('nod', 'handled');
  });
}
