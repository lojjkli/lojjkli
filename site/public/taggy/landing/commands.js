// The command list: pick a kind, or search all of them. Try runs one in the chat further up.
import { COMMANDS } from './data.js';

const EXAMPLES = {
  commands: '.commands ticket', userinfo: '.userinfo @nova', avatar: '.avatar @mia', poll: '.poll Movie night? | Friday | Saturday', warn: '.warn @nova posting scams', warnings: '.warnings @nova', delwarn: '.delwarn 1', timeout: '.timeout @nova 5m', untimeout: '.untimeout @nova', kick: '.kick @nova', ban: '.ban @nova scams', unban: '.unban @nova', cases: '.cases @nova', case: '.case 1', warnlimit: '.warnlimit 3 1h', clear: '.clear 3', slowmode: '.slowmode 10s', remind: '.remind 10s drink water', afk: '.afk getting food', suggest: '.suggest add a music channel', suggestion: '.suggestion approve 1 good idea',
};
const el = (tag, className, ...children) => { const node = document.createElement(tag); if (className) node.className = className; node.append(...children.filter(child => child != null)); return node; };

export function createCommands({ canTry }) {
  const get = id => document.getElementById(id), search = get('all-search'), list = get('all-list'), empty = get('all-empty'), count = get('all-count');
  const names = ['Everything', ...new Set(COMMANDS.map(item => item.group))]; let picked = 'Moderation';
  const buttons = new Map(names.map(name => {
    const button = el('button', '', name, el('span', '')); button.type = 'button';
    button.addEventListener('click', () => { picked = name; search.value = ''; again(); }); get('all-groups').append(button); return [name, button];
  }));
  const rows = new Map(COMMANDS.map(item => {
    const who = item.who.replace(/^Members(; (fishing|dish washing) must be enabled)?$/, '').replace(/,? or command owner/, ''), row = el('li', '', el('code', '', item.usage), el('p', '', item.text.replaceAll('TAGGY', 'Taggy').replace(/\.?$/, '.')), who ? el('small', '', who.replaceAll('TAGGY', 'Taggy')) : null);
    if (canTry(item.name)) { const button = el('button', '', 'Try'); button.type = 'button'; button.dataset.try = EXAMPLES[item.name] || item.usage.split(' ')[0]; button.setAttribute('aria-label', `Try ${item.usage[0]}${item.name} in the chat`); row.append(button); }
    return [item, row];
  }));
  function draw() {
    const words = search.value.toLowerCase().split(/\s+/).filter(Boolean), hit = item => words.every(word => [item.usage, item.text, item.group].some(value => value.toLowerCase().includes(word)));
    const found = COMMANDS.filter(hit), shown = words.length ? found : found.filter(item => picked === 'Everything' || item.group === picked);
    for (const [name, button] of buttons) { const n = found.filter(item => name === 'Everything' || item.group === name).length; button.lastChild.textContent = n; button.disabled = !n; button.setAttribute('aria-pressed', String(!words.length && name === picked)); }
    list.replaceChildren(...shown.map(item => rows.get(item))); empty.hidden = shown.length > 0; list.hidden = !shown.length;
    count.textContent = words.length ? `${shown.length} command${shown.length === 1 ? '' : 's'} found` : picked;
  }
  /** A new list starts where you are looking, not somewhere above the screen. */
  function again() { draw(); const { top } = count.getBoundingClientRect(); if (top < 92) scrollBy({ top: top - 92, behavior: 'instant' }); }
  search.addEventListener('input', again); draw();
}
