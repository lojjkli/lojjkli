// The playable fishing section: pick a place, cast, reel in, fill the journal.
import { FISH, WORLDS, SPOTS, RODS, RARITIES, WASHERS } from './data.js';
import { shares, pickFish, weigh, oneIn, sprite } from './odds.js';
import { createPond } from './pond.js';
import { calm } from './stage.js';

const RANKS = Object.keys(RARITIES), comma = n => n.toLocaleString('en-US');
const el = (tag, className, ...children) => { const node = document.createElement(tag); if (className) node.className = className; node.append(...children.filter(child => child != null)); return node; };
const kilos = n => `${n < 10 ? n.toFixed(2) : comma(Math.round(n * 10) / 10)} kg`;

export function createFishing() {
  const get = id => document.getElementById(id), canvas = get('pond-canvas'), castButton = get('pond-cast'), many = get('pond-many'), card = get('pond-catch'), info = get('pond-info');
  const journal = new Map(FISH.map(fish => [fish.id, { count: 0, best: 0 }])), rod = RODS[0];
  let spot = SPOTS[0], casts = 0, fish = null, waiting = false, chosen = null, turn = 0;
  const said = el('p', 'sr-only'), off = on => castButton.setAttribute('aria-disabled', String(on)); said.setAttribute('role', 'status'); castButton.after(said);
  const pond = createPond(canvas, { onBite() { off(false); castButton.textContent = 'Reel in'; castButton.classList.add('bite'); said.textContent = 'Something is biting. Reel in.'; } });

  // --- places ---
  const worlds = WORLDS.map(world => { const button = el('button', '', world.name); button.type = 'button'; button.addEventListener('click', () => travel(SPOTS.filter(item => item.world === world.id).sort((a, b) => a.level - b.level)[0])); get('pond-worlds').append(button); return [world, button]; });
  const name = el('b'), about = el('span'), arrow = (label, by) => { const button = el('button'); button.type = 'button'; button.setAttribute('aria-label', label); button.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${by < 0 ? 'M14.5 5l-7 7 7 7' : 'M9.5 5l7 7-7 7'}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`; button.addEventListener('click', () => { const list = SPOTS.filter(item => item.world === spot.world).sort((a, b) => a.level - b.level); travel(list[(list.indexOf(spot) + by + list.length) % list.length]); }); return button; };
  const words = el('div', '', name, about); words.setAttribute('aria-live', 'polite');
  get('pond-spot').append(arrow('Previous spot in this world', -1), words, arrow('Next spot in this world', 1));
  function travel(next) {
    if (waiting) casts--; // the line that is still out doesn't count
    turn++; spot = next; fish = null; waiting = false; name.textContent = spot.name; about.textContent = `${spot.description} ${spot.level > 1 ? `Opens at level ${spot.level}.` : ''}`.trim();
    for (const [world, button] of worlds) button.setAttribute('aria-pressed', String(world.id === spot.world));
    card.replaceChildren(); ready('Cast'); pond.go(spot); if (chosen) describe(chosen);
  }

  // --- the journal ---
  const cells = new Map(FISH.map(item => {
    const picture = new Image(256, 256); picture.loading = 'lazy'; picture.src = sprite(item); picture.alt = '';
    const button = el('button', '', picture); button.type = 'button'; button.style.setProperty('--c', RARITIES[item.rarity]); button.setAttribute('aria-label', `${item.name}, not caught yet`);
    button.addEventListener('click', () => describe(item)); get('pond-grid').append(button); return [item.id, button];
  }));
  function describe(item) {
    chosen = item; for (const [id, button] of cells) button.classList.toggle('on', id === item.id);
    const share = shares(spot, rod).find(entry => entry.fish === item).share, mine = journal.get(item.id), rarity = el('b', '', item.rarity); rarity.style.color = RARITIES[item.rarity];
    info.replaceChildren(el('b', '', item.name), ', ', rarity, `. 1 in ${oneIn(share)} casts at ${spot.name}. `, mine.count ? `You caught ${comma(mine.count)}, the biggest was ${kilos(mine.best)}.` : `Sells for ${comma(item.value)} coins.`);
  }
  function add(item, weight, quiet) {
    const entry = journal.get(item.id), first = !entry.count; entry.count++; entry.best = Math.max(entry.best, weight); if (quiet) return first;
    show(item, first); tally(); return first;
  }
  function show(item, first) {
    const entry = journal.get(item.id), button = cells.get(item.id); button.classList.add('found'); button.setAttribute('aria-label', `${item.name}, caught ${comma(entry.count)}`);
    if (first && !calm.matches) { button.classList.remove('new'); void button.offsetWidth; button.classList.add('new'); }
    let badge = button.querySelector('.n'); if (!badge) button.append(badge = el('span', 'n')); badge.textContent = entry.count > 999 ? `${Math.floor(entry.count / 100) / 10}k` : entry.count > 1 ? entry.count : '';
  }
  function tally() { const found = [...journal.values()].filter(entry => entry.count).length; chosen = null; for (const button of cells.values()) button.classList.remove('on'); info.textContent = `${found} of ${FISH.length} found in ${comma(casts)} cast${casts === 1 ? '' : 's'}. ${journal.get('klitter').count ? 'You have the Klitter.' : 'Still no Klitter Black Fish.'}`; }

  // --- casting ---
  function ready(label) { off(false); said.textContent = ''; castButton.classList.remove('bite'); castButton.textContent = label; }
  function cast(at) {
    if (waiting || pond.busy) return; waiting = true; card.replaceChildren(); casts++;
    fish = pickFish(spot, rod); off(true); castButton.textContent = 'Waiting…'; pond.cast(fish, RANKS.indexOf(fish.rarity), RARITIES[fish.rarity], at);
  }
  async function reel() {
    const mine = turn, item = fish; if (!item) return; off(true); castButton.classList.remove('bite'); castButton.textContent = 'Reeling…'; await pond.reel(); if (mine !== turn) return;
    const weight = weigh(item, spot, rod), share = shares(spot, rod).find(entry => entry.fish === item).share, first = add(item, weight), rarity = el('b', '', item.rarity); rarity.style.color = RARITIES[item.rarity];
    const box = el('div', 'm-embed', el('h5', '', item.name), el('p', '', rarity, `, ${kilos(weight)}`), el('p', '', `1 in ${oneIn(share)} casts here`), el('p', '', item.id === 'klitter' ? 'The water goes still. You found the Klitter Black Fish. 🖤' : `${comma(item.value)} coins, ${item.xp} XP`), first ? el('p', 'foot', 'New in your journal') : null);
    box.style.setProperty('--c', RARITIES[item.rarity]); card.replaceChildren(box); fish = null; waiting = false; ready('Cast again');
  }
  const press = at => { if (fish && castButton.getAttribute('aria-disabled') !== 'true') void reel(); else if (!fish) cast(at); else if (at) pond.recast(at); };
  castButton.addEventListener('click', () => press());
  canvas.addEventListener('click', event => { const box = canvas.getBoundingClientRect(), at = [event.clientX - box.left, event.clientY - box.top]; if (!pond.poke(at)) press(at); });

  many.addEventListener('click', () => {
    if (waiting) { turn++; fish = null; waiting = false; casts--; pond.stop(); }
    const got = new Map(); let best = null; casts += 100;
    for (let i = 0; i < 100; i++) { const item = pickFish(spot, rod), weight = weigh(item, spot, rod), first = add(item, weight, true); got.set(item, { n: (got.get(item)?.n || 0) + 1, first: first || got.get(item)?.first }); if (!best || RANKS.indexOf(item.rarity) > RANKS.indexOf(best.item.rarity) || item === best.item && weight > best.weight) best = { item, weight }; }
    let delay = 0; for (const item of FISH) if (got.has(item)) { const { first } = got.get(item); if (first && !calm.matches) setTimeout(() => show(item, true), delay += 45); else show(item, false); } tally(); pond.fill(9); pond.react(RANKS.indexOf(best.item.rarity) > 3 ? 'cheer' : 'hop');
    const rows = RANKS.map(rarity => [rarity, [...got].filter(([item]) => item.rarity === rarity).reduce((sum, [, entry]) => sum + entry.n, 0)]).filter(([, n]) => n), picture = new Image(96, 96); picture.src = sprite(best.item); picture.alt = '';
    const box = el('div', 'm-embed tally', el('h5', '', '100 casts later'), el('dl', '', ...rows.map(([rarity, n]) => { const label = el('dt', '', rarity); label.style.color = RARITIES[rarity]; return el('div', '', label, el('dd', '', String(n))); })), el('div', 'best', picture, el('p', '', 'Best of the lot', el('b', '', best.item.name), kilos(best.weight))));
    box.style.setProperty('--c', RARITIES[best.item.rarity]); card.replaceChildren(box); ready('Cast');
  });

  // A fish caught in the chat counts too.
  document.addEventListener('taggy:catch', event => { const item = FISH.find(entry => entry.id === event.detail.id); casts++; add(item, event.detail.weight); });
  get('wash-row').append(...WASHERS.map(washer => { const picture = new Image(128, 128); picture.loading = 'lazy'; picture.src = `/taggy/assets/washing/${washer.id}.png`; picture.alt = ''; picture.title = washer.name; return picture; }));
  travel(spot);
}
