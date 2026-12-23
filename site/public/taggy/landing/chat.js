// A pretend Discord server where visitors can try Taggy. The people are scripted.
// Taggy's replies are copied from the bot's code, word for word.
import { COMMANDS, HELP, WASHERS, DISHES, KITCHENS, FISH, SPOTS, RODS, RARITIES } from './data.js';
import { pickFish, weigh, levelForXp, below, sprite } from './odds.js';
import { calm } from './stage.js';

const SERVER = 'Cozy Server', ART = '/taggy/assets/';
const MINUTE = 60e3, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
const PEOPLE = {
  you: { face: 'pfp/panda.webp', role: 'owner', xp: 1137, id: '418230517', roles: ['Owner'], made: 1500 },
  mia: { face: 'pfp/bunny.webp', role: 'staff', xp: 2684, id: '530917264', roles: ['Moderator', 'Member'], made: 1210 },
  theo: { face: 'pfp/frog.webp', xp: 1490, id: '671204938', roles: ['Member'], made: 880 },
  juni: { face: 'pfp/duck.webp', xp: 905, id: '702658113', roles: ['Member'], made: 640 },
  nova: { face: 'pfp/raccoon.webp', xp: 61, id: '998120447', roles: ['Member'], made: 3 },
  taggy: { name: 'Taggy', face: 'taggy-avatar.svg', role: 'bot', app: true },
};
const nameOf = id => PEOPLE[id]?.name || id;
const CHANNELS = {
  general: 'Talk about anything', games: 'Fish and wash dishes here', suggestions: 'Ideas to vote on', 'mod-log': 'What staff have done',
};
const CASES = { warn: ['Warning', '#fee75c'], timeout: ['Timeout', '#f26522'], untimeout: ['Timeout removed', '#57f287'], kick: ['Kick', '#ed4245'], ban: ['Ban', '#ed4245'], unban: ['Unban', '#57f287'] };
const TRIES = ['.warn @nova posting scams', '.timeout @nova 5m', '.kick @nova', '.poll Movie night? | Friday | Saturday', '.remind 10s drink water', '/fish', '/wash', '.rank', '.suggest add a music channel', '.afk getting food', '.help'];
const SCAMS = ['free skins!! click here fast', 'u won a gift card!! claim now', 'who wants free coins, dm me quick'];
const DEMO = new Set(['help', 'commands', 'dashboard', 'ping', 'serverinfo', 'userinfo', 'avatar', 'poll', 'warn', 'warnings', 'delwarn', 'timeout', 'untimeout', 'kick', 'ban', 'unban', 'cases', 'case', 'warnlimit', 'clear', 'slowmode', 'health', 'rank', 'leaderboard', 'remind', 'reminders', 'afk', 'suggest', 'suggestion', 'fish', 'bucket', 'wash', 'washmenu']);
export const canTry = name => DEMO.has(name);

const ALIASES = { mute: 'timeout', unmute: 'untimeout', purge: 'clear', modlogs: 'cases', level: 'rank', top: 'leaderboard', si: 'serverinfo', ui: 'userinfo', av: 'avatar' };
const EMOJI = '🎣';
const GUIDE = `**Cast → Catch → Sell → Upgrade**\n\n\`/fish\` · Cast a line and press Reel in\n\`/bucket\` · Your fish and their values\n\`/fishsell\` · Trade catches for coins\n\`/fishshop\` · Better rods and glow bait\n\`/fishdaily\` · Coins, XP and a daily streak\n\`/fishquest\` · Daily goals and achievements\n\`/fishjournal\` · Your collection of 35 species\n\`/fishmenu\` · All your buttons in one message\n\`/fishupgrades\` · Improve your reel, tackle and charm\n\`/fishsettings\` · Choose one message or separate posts\n\`/fishworlds\` · Explore six worlds\n\`/fishmaps\` · Maps and travel\n\`/fishlocations\` · Unlock new water as you level up\n\`/fishstats\` · Your angler card\n\`/fishleaderboard\` · Compete with other anglers\n\nStart at the Moonlit dock. Level 4 opens Glow reef. Level 10 opens Midnight trench.\n**Klitter Black Fish** is the rarest: **1 in 10,000** with every rod and in every location.`;
const wait = ms => new Promise(done => setTimeout(done, ms));
const el = (tag, className, ...children) => { const node = document.createElement(tag); if (className) node.className = className; node.append(...children.filter(child => child != null)); return node; };
export const dots = () => el('span', 'dots', el('i'), el('i'), el('i'));
/** A pressed button shows three dots until the bot has answered, like in Discord. */
export async function answer(button, reply) {
  if ((button.closest('.m-row') || button).querySelector('.dots')) return;
  if (!calm.matches) { const busy = dots(); button.append(busy); await wait(320); busy.remove(); }
  reply();
}
const comma = n => n.toLocaleString('en-US');
const stepXp = level => 5 * level * level + 50 * level + 100;
function progress(xp) { let level = 0; while (xp >= stepXp(level)) xp -= stepXp(level++); return { level, xp, needed: stepXp(level) }; }
function parseDuration(value) {
  const found = /^(\d{1,6})(s|m|h|d|w)$/i.exec(String(value || '')); if (!found) return null;
  return Number(found[1]) * { s: 1e3, m: MINUTE, h: HOUR, d: DAY, w: 7 * DAY }[found[2].toLowerCase()] || null;
}
function formatDuration(ms) {
  const parts = [];
  for (const [name, size] of [['day', DAY], ['hour', HOUR], ['minute', MINUTE], ['second', 1e3]]) { const n = Math.floor(ms / size); if (n) { parts.push(`${n} ${name}${n === 1 ? '' : 's'}`); ms -= n * size; } }
  return parts.slice(0, 2).join(' ') || '0 seconds';
}
function relative(at) {
  const gap = at - Date.now(), size = Math.abs(gap);
  const [n, unit] = size < MINUTE ? [Math.round(size / 1e3), 'second'] : size < HOUR ? [Math.round(size / MINUTE), 'minute'] : size < DAY ? [Math.round(size / HOUR), 'hour'] : size < 60 * DAY ? [Math.round(size / DAY), 'day'] : size < 700 * DAY ? [Math.round(size / DAY / 30), 'month'] : [Math.round(size / DAY / 365), 'year'];
  const text = `${n} ${unit}${n === 1 ? '' : 's'}`;
  return gap > 0 ? `in ${text}` : `${text} ago`;
}
const longDate = at => new Intl.DateTimeFormat('en-US', { dateStyle: 'long' }).format(at);
const clock = (at = Date.now()) => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' }).format(at);
const face = id => { const image = new Image(192, 192); image.src = ART + PEOPLE[id].face; image.alt = ''; return el('span', 'dc-face', image); };

/** Discord's formatting, as far as Taggy uses it. Everything becomes text nodes, never HTML. */
const TOKENS = /```(\w*)\n?([\s\S]*?)```|\*\*([\s\S]+?)\*\*|`([^`]+)`|<@(\w+)>|<#([\w-]+)>|<t:(\d+):(\w)>|<a?:\w+:\d+>|(https?:\/\/[^\s)]+)/g;
function rich(text, actions) {
  const out = []; let from = 0;
  for (const m of String(text).matchAll(TOKENS)) {
    if (m.index > from) out.push(text.slice(from, m.index));
    from = m.index + m[0].length;
    if (m[2] !== undefined) { const pre = el('pre'); for (const part of m[2].split(/(\[[^\]\n]+\])/)) pre.append(/^\[/.test(part) && m[1] === 'ini' ? el('i', '', part) : part); out.push(pre); }
    else if (m[3] !== undefined) out.push(el('b', '', ...rich(m[3], actions)));
    else if (m[4] !== undefined) out.push(el('code', '', m[4]));
    else if (m[5] !== undefined) out.push(el('span', 'at', '@' + nameOf(m[5])));
    else if (m[6] !== undefined) out.push(el('span', 'at', '#' + m[6]));
    else if (m[7] !== undefined) { const at = Number(m[7]), node = el('span', 'when', m[8] === 'R' ? relative(at) : longDate(at)); if (m[8] === 'R') node.dataset.at = at; out.push(node); }
    else if (m[9] !== undefined) { const link = el('a', '', m[9]); link.href = m[9].startsWith('https://lojjkli.site') ? m[9].replace('https://lojjkli.site', '').split('?')[0] : '#try'; out.push(link); }
    else out.push(EMOJI);
  }
  if (from < text.length) out.push(text.slice(from));
  return out;
}
const when = (at, style = 'R') => `<t:${Math.round(at)}:${style}>`;

export function createChat({ root, tries, stage }) {
  // The server has a small past, so .warnings, .case 1 and .suggestion approve 1 have something to show.
  const channels = {}, cases = [{ id: 1, type: 'warn', user: 'nova', reason: 'posting fake gift cards', by: 'mia', at: Date.now() - DAY }], reminders = [], ideas = [], banned = new Map(), bucket = {};
  let current = 'general', nextCase = 2, nextReminder = 1, warnLimit = null, afk = null, slow = 0, lastXp = 0, lastIdea = 0, started = false, scams = 0, visible = false;
  let fishing = { xp: 0, coins: 0, best: 0, catches: 0 }, line = null, washing = { coins: 0, xp: 0, combo: 0, job: null };

  // --- the window ---
  const side = el('div', 'tc-channels'), tabs = el('div', 'tc-tabs'), people = el('div', 'tc-people'), logs = el('div', 'tc-logs'), typing = el('p', 'tc-typing');
  const headName = el('span', ''), headTopic = el('p', '');
  const input = el('input', 'tc-input'); Object.assign(input, { type: 'text', autocomplete: 'off', spellcheck: false, maxLength: 300, enterKeyHint: 'send' });
  input.setAttribute('role', 'combobox'); input.setAttribute('aria-expanded', 'false'); input.setAttribute('aria-controls', 'tc-menu'); input.setAttribute('aria-autocomplete', 'list'); input.setAttribute('aria-label', 'Message this channel');
  const sendButton = el('button', 'tc-send'); sendButton.type = 'submit'; sendButton.setAttribute('aria-label', 'Send');
  sendButton.innerHTML = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M3 4.5 21 12 3 19.5l2.5-7.5zM5.5 12H13" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const menu = el('ul', 'tc-menu'); menu.id = 'tc-menu'; menu.setAttribute('role', 'listbox'); menu.hidden = true;
  const form = el('form', 'tc-form', input, sendButton, menu);
  typing.setAttribute('aria-hidden', 'true');
  for (const name of Object.keys(CHANNELS)) {
    const log = el('div', 'tc-log'); log.setAttribute('role', 'log'); log.setAttribute('aria-label', '#' + name); log.tabIndex = 0; log.hidden = name !== current;
    log.append(el('div', 'dc-start', el('b', '', `Welcome to #${name}!`), el('p', '', `This is the start of the #${name} channel.`)));
    const buttons = [side, tabs].map(where => { const button = el('button', '', where === tabs ? '# ' + name : name); button.type = 'button'; button.addEventListener('click', () => open(name)); where.append(button); return button; });
    channels[name] = { log, buttons, unread: 0, last: null, messages: [] }; logs.append(log);
  }
  const me = el('div', 'tc-me', face('you'), el('div', '', el('b', '', 'you'), el('span', '', 'Server owner')));
  root.replaceChildren(
    el('div', 'tc-side', el('div', 'tc-server', SERVER), side, me),
    el('div', 'tc-main', tabs, el('div', 'tc-head', el('span', 'dc-hash', '#'), headName, headTopic), logs, typing, form), people);

  function drawPeople() {
    const groups = [['Owner', ['you']], ['Staff', ['mia']], ['Members', ['theo', 'juni', 'nova'].filter(id => !PEOPLE[id].left)], ['Bots', ['taggy']]];
    people.replaceChildren(...groups.flatMap(([title, ids]) => [el('h4', '', `${title}, ${ids.length}`), ...ids.map(id => {
      const button = el('button', isMuted(id) ? 'muted-now' : '', el('span', 'tc-dot' + (id === 'taggy' ? ' dnd' : ''), face(id)), el('span', PEOPLE[id].role || '', nameOf(id)), PEOPLE[id].app ? el('small', '', 'APP') : null);
      button.type = 'button'; button.dataset.person = id; button.title = isMuted(id) ? `${nameOf(id)} is timed out` : `Mention ${nameOf(id)}`;
      button.addEventListener('click', () => { input.value = (input.value.trimEnd() + ' @' + nameOf(id) + ' ').trimStart(); input.focus(); });
      return button;
    })]));
  }
  const isMuted = id => PEOPLE[id].until > Date.now();
  function drawChannels() {
    for (const [name, channel] of Object.entries(channels)) for (const button of channel.buttons) {
      button.setAttribute('aria-current', String(name === current)); button.classList.toggle('new', channel.unread > 0);
      button.querySelector('.badge')?.remove(); if (channel.unread) button.append(el('span', 'badge', String(channel.unread)));
    }
    headName.textContent = current; headTopic.textContent = slow && current === 'general' ? `Slow mode is on, one message every ${formatDuration(slow)}` : CHANNELS[current];
    input.placeholder = `Message #${current}`;
  }
  function open(name) {
    current = name; channels[name].unread = 0;
    for (const [id, channel] of Object.entries(channels)) channel.log.hidden = id !== name;
    typing.replaceChildren(); drawChannels(); bottom(channels[name].log);
  }
  const bottom = log => { log.scrollTop = log.scrollHeight; };

  // --- messages ---
  /** Adds a message. `body` is text, or { content, embeds, rows, poll, reactions }. */
  function post(where, who, body, { reply, used, by = 'you', only = false, ping = false } = {}) {
    const channel = channels[where], person = PEOPLE[who], data = typeof body === 'string' ? { content: body } : body;
    const nearEnd = channel.log.scrollHeight - channel.log.scrollTop - channel.log.clientHeight < 160;
    const same = !reply && !used && channel.last?.who === who && !channel.last.ended && Date.now() - channel.last.at < 5 * MINUTE;
    const text = el('div', 'm-text'), node = el('div', 'm' + (same ? ' same' : '') + (ping || !person.app && String(data.content).includes('<@you>') ? ' ping' : ''));
    if (reply || used) { const from = used ? by : reply.who; node.append(el('div', 'm-reply', face(from), el('b', PEOPLE[from].role || '', nameOf(from)), el('span', '', used ? 'used ' + used : reply.text))); }
    node.append(same ? el('span') : face(who), text);
    const name = same ? null : el('div', 'm-name ' + (person.role || ''), nameOf(who), person.app ? el('small', '', 'APP') : null, el('time', '', clock()));
    const message = { who, where, node, at: Date.now(), text: String(data.content || 'Click to see attachment').replace(/<@(\w+)>/g, (all, id) => '@' + nameOf(id)), ended: false,
      set(next) {
        const parts = [name];
        if (next.content) parts.push(...rich(next.content));
        for (const item of next.embeds || []) parts.push(embed(item));
        if (next.poll) parts.push(poll(next.poll));
        if (next.reactions) parts.push(reactions(next.reactions));
        if (next.rows?.length) parts.push(el('div', 'm-row', ...next.rows.map(spec => { const button = el('button', spec.primary ? 'blurple' : '', spec.label); button.type = 'button'; button.disabled = Boolean(spec.off); if (spec.hint) button.setAttribute('aria-label', spec.hint); if (spec.go) button.addEventListener('click', () => answer(button, () => spec.go(message))); return button; })));
        if (only) parts.push(el('p', 'm-only', 'Only you can see this'));
        const keep = text.contains(document.activeElement) ? [...text.querySelectorAll('button')].indexOf(document.activeElement) : -1;
        const end = channel.log.scrollHeight - channel.log.scrollTop - channel.log.clientHeight < 40;
        text.replaceChildren(...parts.filter(Boolean));
        if (end) bottom(channel.log);
        if (keep >= 0) (text.querySelectorAll('button')[keep] || text.querySelector('button:not(:disabled)'))?.focus({ preventScroll: true });
      },
      remove() { node.remove(); channel.messages = channel.messages.filter(item => item !== message); if (channel.last === message) channel.last.ended = true; } };
    message.set(data);
    channel.log.append(node); channel.last = message; channel.messages.push(message);
    while (channel.messages.length > 90) channel.messages.shift().node.remove();
    if (where !== current) { channel.unread++; drawChannels(); }
    else if (who === 'you' || nearEnd) { if (who === 'taggy' && node.offsetHeight > channel.log.clientHeight) channel.log.scrollTop = node.offsetTop - channel.log.offsetTop - 14; else bottom(channel.log); }
    return message;
  }
  function system(where, person, text) { const channel = channels[where]; channel.log.append(el('div', 'm-join', el('span', '', ...rich(text)))); channel.last = null; if (where === current) bottom(channel.log); }
  /** A line from the page itself, for things this pretend server cannot do. */
  function note(text) { const channel = channels[current]; channel.log.append(el('p', 'm-note', ...rich(text))); channel.last = null; bottom(channel.log); }

  function embed({ title, text, color = '#a329c8', fields = [], image, pixel, foot, wide }) {
    const node = el('div', 'm-embed' + (wide ? ' wide' : '')); node.style.setProperty('--c', color);
    if (title) node.append(el('h5', '', title));
    if (text) node.append(...rich(text));
    if (fields.length) node.append(el('dl', 'fields', ...fields.map(([name, value, inline]) => el('div', inline ? 'in' : '', el('dt', '', ...rich(name)), el('dd', '', ...rich(value))))));
    if (image) { const picture = pixel ? new Image(128, 128) : new Image(192, 192); picture.className = 'big' + (pixel ? ' px' : ''); picture.alt = ''; picture.src = image; node.append(picture); }
    if (foot) node.append(el('p', 'foot', foot));
    return node;
  }
  function reactions(list) {
    return el('div', 'm-react', ...list.map(item => {
      const count = el('span', '', String(item.n)), button = el('button', '', item.emoji, count); button.type = 'button';
      button.setAttribute('aria-pressed', 'false'); button.setAttribute('aria-label', `React with ${item.emoji}`);
      item.add = by => { item.n += by; count.textContent = item.n; };
      button.addEventListener('click', () => { const on = button.getAttribute('aria-pressed') !== 'true'; button.setAttribute('aria-pressed', String(on)); item.add(on ? 1 : -1); });
      return button;
    }));
  }
  function poll({ question, answers }) {
    const votes = answers.map(() => 0); let mine = -1;
    const buttons = answers.map((answer, index) => {
      const share = el('span', '', ''), button = el('button', '', el('span', '', answer), share); button.type = 'button'; button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => { if (mine >= 0) votes[mine]--; mine = mine === index ? -1 : index; if (mine >= 0) votes[mine]++; draw(); });
      return button;
    });
    const total = el('p', '', '0 votes, 24h left');
    function draw() {
      const all = votes.reduce((a, b) => a + b, 0); total.textContent = `${all} vote${all === 1 ? '' : 's'}, 24h left`;
      // Discord only shows the result once you have voted.
      buttons.forEach((button, index) => { const share = mine >= 0 ? votes[index] / all : 0; button.style.setProperty('--share', share); button.lastChild.textContent = mine >= 0 ? `${Math.round(share * 100)}%` : ''; button.setAttribute('aria-pressed', String(mine === index)); });
    }
    here().filter(id => id !== 'you').forEach((id, index) => setTimeout(() => { votes[below(answers.length)]++; draw(); }, 1200 + index * 900 + below(700)));
    const help = el('p', '', 'Select one answer'); const box = el('div', 'm-poll', el('h5', '', question), help, ...buttons, total); total.style.margin = '10px 0 0';
    return box;
  }

  // --- people ---
  const here = () => ['you', 'mia', 'theo', 'juni', 'nova'].filter(id => !PEOPLE[id].left && !isMuted(id));
  /** Someone in the server types for a moment, then says something. */
  async function says(who, text, delay = 900, where = 'general') {
    await wait(delay);
    if (PEOPLE[who].left || isMuted(who)) return;
    if (where === current) typing.replaceChildren(dots(), el('b', '', nameOf(who)), ' is typing…');
    await wait(500 + Math.min(1300, text.length * 32)); typing.replaceChildren();
    if (PEOPLE[who].left || isMuted(who)) return;
    return post(where, who, text);
  }
  /** nova does not learn. A new scam every so often until someone deals with it. */
  function pester() { setTimeout(() => { if (visible && !PEOPLE.nova.left && !isMuted('nova') && scams < SCAMS.length && !document.hidden) post('general', 'nova', SCAMS[scams++]); if (scams < SCAMS.length) pester(); }, 24e3 + below(16e3)); }

  // --- Taggy ---
  const respond = (message, body) => post(message.where, 'taggy', body, { reply: message });
  const who = value => { const id = String(value || '').match(/^<@(\w+)>$/)?.[1]; return id && PEOPLE[id] ? id : null; };
  const active = id => cases.filter(item => item.type === 'warn' && item.user === id && !item.removed).length;
  const clean = value => value.replace(/\s+/g, ' ').trim();
  function caseEmbed(item) {
    const [label, color] = CASES[item.type];
    return { title: `${label} · Case #${item.id}`, color, fields: [['Member', `<@${item.user}>\n${item.user}`, true], ['Moderator', item.by ? `<@${item.by}>` : 'TAGGY', true], ...(item.length ? [['Length', formatDuration(item.length), true]] : []), ['Reason', item.reason], ...(item.removed ? [['Removed', `By <@you> ${when(item.removed)}`]] : [])] };
  }
  function addCase(type, user, reason, extra = {}) {
    const item = { id: nextCase++, type, user, reason, by: 'you', at: Date.now(), ...extra };
    cases.push(item); setTimeout(() => post('mod-log', 'taggy', { embeds: [caseEmbed(item)] }), 350); return item;
  }
  /** Why the visitor may not act on this person, or ''. */
  const blocked = id => id === 'you' ? 'You cannot do that to yourself.' : id === 'taggy' ? 'I cannot do that to myself.' : '';
  function mute(id, ms) { PEOPLE[id].until = Date.now() + ms; drawPeople(); if (ms < 2 ** 31) setTimeout(drawPeople, ms + 200); }
  function leave(id) { PEOPLE[id].left = true; drawPeople(); }

  const commands = {
    help: message => { stage.react('nod'); respond(message, { embeds: [{ title: 'Taggy - Command Dashboard', color: '#2b2d31', wide: true, text: '**Complete command reference** • Your role: `Owner`', fields: HELP.map(group => [group.name, '```ini\n' + group.commands.map(([name, text]) => `[${group.prefix}${name}] ${text}`).join('\n') + '```']), foot: 'Requested by you • Taggy 2.0' }] }); },
    commands: (message, args) => {
      const needle = args.join(' ').trim().toLowerCase(), found = needle ? COMMANDS.filter(item => [item.name, item.usage, item.text, item.group].some(value => value.toLowerCase().includes(needle))) : COMMANDS, shown = found.slice(0, 12);
      stage.react('think');
      respond(message, { content: 'https://lojjkli.site/taggy/', embeds: [{ title: 'Find a command', color: '#be8bff', text: shown.map(item => `**${item.usage}**\n${item.text}`).join('\n\n') || 'No commands matched. Try a name like fish, ticket or roles.', foot: found.length > 12 ? `Showing 12 of ${found.length}. Use .commands followed by a search.` : 'Use .commands followed by a name or topic.' }] });
    },
    dashboard: message => { stage.react('nod'); respond(message, 'https://lojjkli.site/taggy/?server=8210446'); },
    ping: message => { stage.react('hop'); respond(message, { embeds: [{ title: 'Network Status', color: '#5865f2', text: `\`\`\`yml\nWebSocket Latency: ${38 + below(26)}ms\nBot Response Time: ${74 + below(80)}ms\`\`\``, foot: 'Status: Operational' }] }); },
    serverinfo: message => { stage.react('nod'); respond(message, { embeds: [{ title: `ℹ️ Server Information - ${SERVER}`, color: '#2b2d31', text: '**Server Statistics Dashboard**', fields: [['Owner', '<@you>', true], ['Server ID', '`8210446`', true], ['Created', when(Date.now() - 402 * DAY, 'D'), true], ['Member Count', `\`${Object.values(PEOPLE).filter(person => !person.left).length}\` members`, true], ['Channels', `\`${Object.keys(CHANNELS).length}\` channels`, true], ['Boost Level', 'Tier `0` • `0` boosts', true]], foot: 'Requested by you' }] }); },
    userinfo: (message, args) => { const id = who(args[0]) || 'you', person = PEOPLE[id]; stage.react('think'); respond(message, { embeds: [{ title: 'ℹ️ User Profile', color: '#5865f2', text: `**${nameOf(id)}**`, fields: [['User ID', `\`${person.id || '153492792'}\``], ['Account Created', `${when(Date.now() - (person.made || 300) * DAY, 'D')}\n${when(Date.now() - (person.made || 300) * DAY)}`, true], ['Joined Server', `${when(Date.now() - Math.min(person.made || 300, 390) * DAY, 'D')}\n${when(Date.now() - Math.min(person.made || 300, 390) * DAY)}`, true], ['Roles', (person.roles || []).map(role => `@${role}`).join(' ') || '`None`']], foot: 'Requested by you' }] }); },
    avatar: (message, args) => { const id = who(args[0]) || 'you'; stage.react('nod'); respond(message, { embeds: [{ title: 'Avatar', color: '#5865f2', text: `**${nameOf(id)}**`, image: ART + PEOPLE[id].face, foot: 'Requested by you' }] }); },
    poll: (message, args) => {
      const parts = args.join(' ').split('|').map(part => clean(part)), question = parts.shift();
      if (parts.length < 2 || parts.length > 10) return respond(message, 'Choose 2 to 10 answers and 1 to 768 hours');
      if (!question) return respond(message, 'Check poll question');
      if (parts.some(part => !part || part.length > 55)) return respond(message, 'Check poll answer');
      if (new Set(parts.map(part => part.toLowerCase())).size !== parts.length) return respond(message, 'Use different poll answers');
      stage.react('cheer'); post(message.where, 'taggy', { poll: { question, answers: parts } }); setTimeout(() => respond(message, 'Poll posted: https://discord.com/channels/8210446/112/9034'), 420);
    },
    warn: (message, args) => {
      const id = who(args[0]), reason = clean(args.slice(1).join(' '));
      if (!id || !reason) return respond(message, 'Usage: `.warn @member reason`');
      if (PEOPLE[id].left) return respond(message, 'That member is not in this server.');
      if (id === 'taggy') { stage.react('no'); return respond(message, 'Bots cannot be warned.'); }
      if (blocked(id)) { stage.react('no'); return respond(message, blocked(id)); }
      const item = addCase('warn', id, reason), total = active(id); let extra = '';
      if (warnLimit && total >= warnLimit.count) { mute(id, warnLimit.ms); addCase('timeout', id, `Reached ${total} active warnings`, { by: null, length: warnLimit.ms }); extra = `\nThat reached the warning limit, so they are timed out for ${formatDuration(warnLimit.ms)}.`; }
      stage.react('shades'); respond(message, `Warned **${nameOf(id)}** · case #${item.id}. They have ${total} active warning${total === 1 ? '' : 's'}.${extra}`);
      if (id === 'nova' && !extra) void says('nova', cases.some(entry => entry !== item && entry.type === 'warn' && entry.by === 'you' && entry.user === id) ? 'it was a joke' : 'ok ok relax');
      else if (id !== 'nova') void says(id, 'what did i do');
    },
    timeout: (message, args) => {
      const id = who(args[0]), ms = parseDuration(args[1]), reason = clean(args.slice(2).join(' ')) || 'No reason provided';
      if (!id || !ms) return respond(message, 'Usage: `.timeout @member 30m reason`. Use s, m, h, d or w.');
      if (ms > 28 * DAY) return respond(message, 'Discord allows timeouts of up to 28 days.');
      if (PEOPLE[id].left) return respond(message, 'That member is not in this server.');
      if (blocked(id)) { stage.react('no'); return respond(message, blocked(id)); }
      mute(id, ms); const item = addCase('timeout', id, reason, { length: ms }); stage.react('shades');
      respond(message, `Timed out **${nameOf(id)}** for ${formatDuration(ms)} · case #${item.id}.`);
      if (id === 'nova') void says('juni', 'peace at last');
    },
    untimeout: (message, args) => {
      const id = who(args[0]);
      if (!id) return respond(message, 'Usage: `.untimeout @member`');
      if (PEOPLE[id].left) return respond(message, 'That member is not in this server.');
      if (!isMuted(id)) return respond(message, 'That member is not timed out.');
      PEOPLE[id].until = 0; drawPeople(); const item = addCase('untimeout', id, clean(args.slice(1).join(' ')) || 'No reason provided'); stage.react('nod');
      respond(message, `Removed the timeout from **${nameOf(id)}** · case #${item.id}.`); void says(id, id === 'nova' ? 'did you miss me' : 'thanks');
    },
    kick: (message, args) => remove(message, args, 'kick'),
    ban: (message, args) => remove(message, args, 'ban'),
    unban: (message, args) => {
      const id = who(args[0]) || Object.keys(PEOPLE).find(key => PEOPLE[key].id === args[0]);
      if (!id) return respond(message, 'Usage: `.unban user ID reason`');
      if (!banned.has(id)) return respond(message, 'That person is not banned.');
      banned.delete(id); const item = addCase('unban', id, clean(args.slice(1).join(' ')) || 'No reason provided'); stage.react('nod');
      respond(message, `Unbanned **${nameOf(id)}** · case #${item.id}.`); comeBack(id);
    },
    warnings: (message, args) => history(message, args, true),
    cases: (message, args) => history(message, args, false),
    case: (message, args) => { const item = cases.find(entry => entry.id === Number(String(args[0]).replace('#', ''))); stage.react('think'); respond(message, item ? { embeds: [caseEmbed(item)] } : 'Usage: `.case number`. I could not find that case.'); },
    delwarn: (message, args) => {
      const item = cases.find(entry => entry.id === Number(String(args[0]).replace('#', '')) && entry.type === 'warn');
      if (!item) return respond(message, 'Usage: `.delwarn case number`. I could not find that warning.');
      if (item.removed) return respond(message, 'That warning was already removed.');
      item.removed = Date.now(); stage.react('nod'); respond(message, `Removed warning #${item.id} from <@${item.user}>.`);
    },
    warnlimit: (message, args) => {
      if (!args.length) return respond(message, warnLimit ? `Members are timed out for ${formatDuration(warnLimit.ms)} at ${warnLimit.count} active warnings. Turn it off with \`.warnlimit off\`.` : 'There is no warning limit. Set one with `.warnlimit 3 1h`.');
      if (args[0].toLowerCase() === 'off') { warnLimit = null; return respond(message, 'Warning limit turned off.'); }
      const count = Number(args[0]), ms = parseDuration(args[1]);
      if (!Number.isInteger(count) || count < 2 || count > 20 || !ms || ms > 28 * DAY) return respond(message, 'Usage: `.warnlimit 3 1h` (2 to 20 warnings, up to 28 days) or `.warnlimit off`');
      warnLimit = { count, ms }; stage.react('nod'); respond(message, `Members will be timed out for ${formatDuration(ms)} at ${count} active warnings.`);
    },
    clear: (message, args) => {
      const amount = Number(args[0]), id = args[1] ? who(args[1]) : null;
      if (!Number.isInteger(amount) || amount < 1 || amount > 100 || (args[1] && !id)) return respond(message, 'Usage: `.clear 1-100` or `.clear 20 @member`');
      const list = channels[message.where].messages.filter(item => item !== message && (!id || item.who === id)).slice(-amount);
      for (const item of [...list, message]) item.remove(); stage.react('scrub');
      const notice = post(message.where, 'taggy', `Deleted ${list.length} message${list.length === 1 ? '' : 's'}${id ? ` from <@${id}>` : ''}.`); setTimeout(() => notice.remove(), 6000);
    },
    slowmode: (message, args) => {
      const off = ['off', '0', '0s'].includes(String(args[0]).toLowerCase()), ms = off ? 0 : parseDuration(args[0]);
      if (ms === null || ms > 6 * HOUR) return respond(message, 'Usage: `.slowmode 10s` (up to 6h) or `.slowmode off`');
      slow = ms; drawChannels(); stage.react('nod'); respond(message, off ? 'Slow mode is off.' : `Slow mode is on: one message every ${formatDuration(ms)}.`);
    },
    health: message => { stage.react('nod'); respond(message, { embeds: [{ title: 'Taggy health', color: '#57f287', fields: [['Verification', '✅ Working'], ['Permissions', '✅ Everything I need'], ['Moderation log', '✅ <#mod-log>'], ['Last member check', `${when(Date.now() - 2 * MINUTE)}, took 0.4s`, true], ['Connection', `${38 + below(20)} ms · up since ${when(Date.now() - 3 * DAY)}`, true]] }] }); },
    rank: (message, args) => {
      const id = who(args[0]) || 'you', list = ranking(), place = list.indexOf(id); if (place < 0) return respond(message, 'They have no XP yet.');
      const now = progress(PEOPLE[id].xp), filled = Math.round(now.xp / now.needed * 14); stage.react('cheer');
      respond(message, { embeds: [{ title: `Level ${now.level}`, color: '#be8bff', text: `<@${id}> · rank **#${place + 1}** of ${list.length}\n\n\`${'█'.repeat(filled)}${'░'.repeat(14 - filled)}\`\n${comma(now.xp)} / ${comma(now.needed)} XP to level ${now.level + 1}`, foot: `${comma(PEOPLE[id].xp)} XP in total` }] });
    },
    leaderboard: message => { stage.react('cheer'); respond(message, { embeds: [{ title: `${SERVER} leaderboard`, color: '#be8bff', text: ranking().map((id, index) => `${['🥇', '🥈', '🥉'][index] || `**${index + 1}.**`} <@${id}> · level ${progress(PEOPLE[id].xp).level} · ${comma(PEOPLE[id].xp)} XP`).join('\n'), foot: 'Page 1 of 1' }] }); },
    remind: (message, args) => {
      if (String(args[0]).toLowerCase() === 'cancel') { const index = reminders.findIndex(item => item.id === Number(args[1])); if (index < 0) return respond(message, 'Usage: `.remind cancel number`. See yours with `.reminders`.'); clearTimeout(reminders[index].timer); reminders.splice(index, 1); return respond(message, 'Reminder cancelled.'); }
      const ms = parseDuration(args[0]), text = args.slice(1).join(' ').trim();
      if (!ms || !text) return respond(message, 'Usage: `.remind 2h take the pizza out`. Use s, m, h, d or w.');
      if (ms > 366 * DAY) return respond(message, 'Reminders can be up to a year away.');
      const item = { id: nextReminder++, at: Date.now() + ms, text }; reminders.push(item); stage.react('nod');
      if (ms < 2 ** 31) item.timer = setTimeout(() => { reminders.splice(reminders.indexOf(item), 1); post(message.where, 'taggy', `<@you> reminder: ${text}`, { ping: true }); stage.react('wave', 'reminder!'); }, ms);
      respond(message, `I’ll remind you ${when(item.at)}. (#${item.id})`);
    },
    reminders: message => { stage.react('think'); respond(message, reminders.map(item => `**#${item.id}** ${when(item.at)} · ${item.text.slice(0, 100)}`).join('\n') || 'You have no reminders. Set one with `.remind 2h your text`.'); },
    afk: (message, args) => { afk = { at: Date.now(), reason: args.join(' ').trim().slice(0, 200) }; stage.react('wave'); respond(message, 'You’re marked as AFK. I’ll clear it when you next chat here.'); void says('theo', '<@you> you there?', 2200, message.where).then(asked => { if (asked && afk) setTimeout(() => { if (!afk) return; respond(asked, `<@you> is AFK (${when(afk.at)})${afk.reason ? ': ' + afk.reason : ''}`); stage.react('no'); }, 350); }); },
    suggest: (message, args) => {
      const text = args.join(' ').trim();
      if (text.length < 5 || text.length > 1500) return respond(message, 'Usage: `.suggest your idea` (5 to 1500 characters)');
      if (Date.now() - lastIdea < MINUTE) return respond(message, 'Give it a minute before your next suggestion.');
      lastIdea = Date.now(); const item = { id: ideas.length + 1, by: 'you', text, status: 'open', votes: [{ emoji: '👍', n: 1 }, { emoji: '👎', n: 1 }] }; ideas.push(item);
      item.post = post('suggestions', 'taggy', { embeds: [ideaEmbed(item)], reactions: item.votes }); stage.react('cheer');
      respond(message, `Thanks! Your suggestion is #${item.id} in <#suggestions>.`);
      ['mia', 'theo', 'juni'].forEach((id, index) => setTimeout(() => { if (!PEOPLE[id].left) item.votes[below(5) ? 0 : 1].add(1); }, 1500 + index * 1300));
    },
    suggestion: (message, args) => {
      const action = { approve: ['Approved', '#57f287'], deny: ['Not planned', '#ed4245'], done: ['Done', '#be8bff'] }[String(args[0]).toLowerCase()], item = ideas.find(entry => entry.id === Number(String(args[1]).replace('#', '')));
      if (!action || !item) return respond(message, 'Usage: `.suggestion approve 12 optional note`. You can use approve, deny or done.');
      item.status = action; item.note = args.slice(2).join(' ').trim(); item.post.set({ embeds: [ideaEmbed(item)], reactions: item.votes }); stage.react('nod');
      respond(message, `Suggestion #${item.id}: ${action[0]}.`);
    },
  };
  const ideaEmbed = item => ({ title: `Suggestion #${item.id}${item.status !== 'open' ? ' · ' + item.status[0] : ''}`, color: item.status !== 'open' ? item.status[1] : '#5865f2', text: item.text, fields: [['From', `<@${item.by}>`, true], ...(item.note ? [['Staff note', item.note]] : [])] });
  const ranking = () => ['you', 'mia', 'theo', 'juni', 'nova'].sort((a, b) => PEOPLE[b].xp - PEOPLE[a].xp);
  function remove(message, args, type) {
    const id = who(args[0]), reason = clean(args.slice(1).join(' ')) || 'No reason provided';
    if (!id) return respond(message, `Usage: \`.${type} @member reason\`${type === 'ban' ? '. An ID works for people who already left.' : ''}`);
    if (PEOPLE[id].left && type === 'kick') return respond(message, 'That member is not in this server.');
    if (blocked(id)) { stage.react('no'); return respond(message, blocked(id)); }
    if (type === 'ban') banned.set(id, true);
    const gone = PEOPLE[id].left; if (!gone) leave(id); const item = addCase(type, id, reason); stage.react('shades');
    respond(message, `${type === 'ban' ? 'Banned' : 'Kicked'} **${nameOf(id)}** · case #${item.id}.`);
    if (gone) return;
    if (id === 'nova') { void says('mia', 'thank you'); if (type === 'kick') setTimeout(() => { if (!banned.has('nova')) { comeBack('nova'); } }, 45e3); }
    else { void says(id === 'mia' ? 'theo' : 'mia', `why ${nameOf(id)} though`); setTimeout(() => { if (!banned.has(id)) comeBack(id); }, 14e3); }
  }
  function comeBack(id) { setTimeout(() => { if (!PEOPLE[id].left || banned.has(id)) return; PEOPLE[id].left = false; PEOPLE[id].until = 0; drawPeople(); system('general', id, `**${nameOf(id)}** just showed up!`); void says(id, id === 'nova' ? 'new skins!! first 10 only' : 'im back'); }, 2600); }
  function history(message, args, warningsOnly) {
    const id = who(args[0]); if (!id) return respond(message, `Usage: \`.${warningsOnly ? 'warnings' : 'cases'} @member\``);
    const all = cases.filter(item => item.user === id && (!warningsOnly || item.type === 'warn' && !item.removed)); stage.react('think');
    if (!all.length) return respond(message, warningsOnly ? 'No warnings on record.' : 'No cases on record.');
    respond(message, { embeds: [{ title: warningsOnly ? 'Warnings' : 'Moderation history', color: '#be8bff', text: `<@${id}>\n\n` + all.slice(-10).reverse().map(item => `**#${item.id}** ${CASES[item.type][0]}${item.removed ? ' (removed)' : ''} · ${when(item.at)} · ${item.by ? `<@${item.by}>` : 'TAGGY'}\n${item.reason.slice(0, 150)}`).join('\n\n'), foot: `${all.length} total · ${active(id)} active warning${active(id) === 1 ? '' : 's'} (last 30 days)` }] });
  }

  // --- the two games ---
  const spot = SPOTS[0], rod = RODS[0], WASH = [['Rinse', '🚿'], ['Scrub', '🧽'], ['Dry', '✨']];
  const fishRow = () => [{ label: '<', off: true, hint: 'Previous menu' }, { label: 'Cast', primary: true, go: message => castInto(message) }, { label: 'Bucket', go: message => message.set(bucketMenu()) }, { label: 'Shop', go: () => note(`The shop is only in Discord. It has ${RODS.length} rods, up to the ${RODS.at(-1).name}.`) }, { label: '>', off: true, hint: 'Next menu' }];
  const PREV = { label: '<', off: true, hint: 'Previous menu' }, NEXT = { label: '>', off: true, hint: 'Next menu' }, reelButton = () => ({ label: `${EMOJI} Reel in`, primary: true, go: message => reel(message) });
  const castBody = () => ({ embeds: [{ title: `${spot.emoji} ${spot.name}`, text: `**Your line is out**\n${spot.description}\n\n${EMOJI} **Something is tugging!**\nPress **Reel in** within 60 seconds.\n\n**Level ${levelForXp(fishing.xp)}** · ${EMOJI} ${rod.name}\n🪙 ${comma(fishing.coins)} coins`, foot: 'TAGGY · Menu · 1/4' }], rows: [PREV, reelButton(), { label: 'Bucket', go: message => message.set(bucketMenu()) }, { label: 'Shop', go: () => note(`The shop is only in Discord. It has ${RODS.length} rods, up to the ${RODS.at(-1).name}.`) }, NEXT] });
  function castInto(message) { line = Date.now(); message.set(castBody()); stage.react('hop'); }
  function reel(message) {
    const expired = !line || Date.now() - line > MINUTE; line = null;
    if (expired) { post(message.where, 'taggy', 'This cast has expired or was already reeled in. Cast again with /fish.', { only: true }); return; }
    const fish = pickFish(spot, rod), weight = weigh(fish, spot, rod), before = levelForXp(fishing.xp), first = !fishing.catches, best = weight > fishing.best;
    bucket[fish.id] = (bucket[fish.id] || 0) + 1; fishing.catches++; fishing.best = Math.max(fishing.best, weight); fishing.xp += fish.xp + (first ? 20 : 0); if (first) fishing.coins += 75;
    document.dispatchEvent(new CustomEvent('taggy:catch', { detail: { id: fish.id, weight } }));
    const after = levelForXp(fishing.xp), lines = [`${fish.emoji} **${fish.rarity}** · **${weight.toFixed(2)} kg**`, fish.id === 'klitter' ? 'The water goes still. You found the Klitter Black Fish. 🖤' : `${spot.name} brings another catch to your bucket.`, '', `**+${fish.xp} catch XP** · ${comma(fish.value)} coins at the fish market`];
    if (best) lines.push('⚖️ **New personal best!**');
    if (after > before) lines.push(`⬆️ **Level ${after}!**${before < 4 && after >= 4 ? ' Glow reef unlocked.' : ''}`);
    if (first) lines.push('', '🏆 **First splash** · +75 coins · +20 XP');
    lines.push('', 'Use the buttons below for your next cast.');
    message.set({ embeds: [{ title: fish.name, color: RARITIES[fish.rarity], text: lines.join('\n'), image: sprite(fish), pixel: true, foot: 'TAGGY · Menu · 1/4' }], rows: fishRow() });
    const rare = !['Common', 'Uncommon'].includes(fish.rarity); stage.react(rare ? 'cheer' : 'nod', rare ? fish.name.toLowerCase() + '!' : undefined);
    if (rare) void says(below(2) ? 'theo' : 'juni', 'no way', 700, message.where);
    if (message.where === current) bottom(channels[current].log);
  }
  function bucketMenu() {
    const owned = FISH.filter(fish => bucket[fish.id]), total = owned.reduce((n, fish) => n + bucket[fish.id], 0), worth = owned.filter(fish => fish.id !== 'klitter').reduce((n, fish) => n + fish.value * bucket[fish.id], 0);
    return { embeds: [{ title: '🪣 Your bucket', text: owned.slice(0, 6).map(fish => `${fish.emoji} **${fish.name}** × ${bucket[fish.id]} · ${comma(fish.value)} coins each`).join('\n') || 'Your bucket is ready for its first catch.\nUse `/fish` to cast a line.', fields: [['At the fish market', `${total} fish · ${comma(worth)} coins from \`/fishsell\`\n${comma(fishing.coins)} coins in your wallet`]], foot: 'TAGGY · Bucket · 1/1' }], rows: [PREV, line ? reelButton() : { label: 'Sell bucket', primary: true, go: () => note('Selling is only in Discord. Use `/fishsell` there.') }, { label: 'Cast', off: Boolean(line), go: message => castInto(message) }, { label: 'Menu', go: message => message.set(line ? castBody() : { embeds: [{ title: '🎣 Go fishing', text: `${spot.emoji} **${spot.name}**\n${spot.description}\n\n**Level ${levelForXp(fishing.xp)}** · ${EMOJI} ${rod.name}\n🪙 ${comma(fishing.coins)} coins`, foot: 'TAGGY · Menu · 1/4' }], rows: fishRow() }) }, NEXT] };
  }
  const washer = WASHERS[0], kitchen = KITCHENS[0], washLevel = () => 1 + Math.floor(Math.sqrt(washing.xp / 60));
  function pickDish() {
    if (!below(10000)) return DISHES.at(-1);
    const pool = DISHES.filter(dish => dish.weight); let roll = below(pool.reduce((n, dish) => n + dish.weight, 0));
    return pool.find(dish => (roll -= dish.weight) < 0) || pool[0];
  }
  function washBody(notice = '') {
    const job = washing.job, header = notice ? notice + '\n\n' : '';
    if (!job) return { embeds: [{ title: '🫧 At the sink', color: '#a575ec', text: `${header}🪙 **${comma(washing.coins)} washing coins**\n${washer.emoji} **${washer.name}** · ${washer.capacity} dish${washer.capacity === 1 ? '' : 'es'} per stack\n${kitchen.emoji} ${kitchen.name} · Level ${washLevel()}\n\nGrab a stack, rinse, scrub and dry. Earn coins for every clean dish.`, foot: 'TAGGY · Dish washing · 1/4' }], rows: [{ label: '<', off: true, hint: 'Previous page' }, { label: 'Wash dishes', primary: true, go: message => { startWash(); message.set(washBody()); } }, { label: 'Washers', go: () => note(`The washer shop is only in Discord. It has ${WASHERS.length} washers, up to the ${WASHERS.at(-1).name}.`) }, { label: 'Upgrades', go: () => note('Upgrades are only in Discord. Use `/washupgrades` there.') }, { label: '>', off: true, hint: 'Next page' }] };
    const [name, emoji] = WASH[Math.floor(job.done / 6)];
    return { embeds: [{ title: `${job.dish.emoji} ${job.dish.name}`, color: '#a575ec', text: `${header}**${job.count} ${job.count === 1 ? 'dish' : 'dishes'} · ${job.dish.rarity}**\n\n${emoji} **Next: ${name}**\n${'▰'.repeat(job.done)}${'▱'.repeat(18 - job.done)}\n${Math.round(job.done / 18 * 100)}% clean\n\n${washer.emoji} ${washer.name} · ${washer.power} cleaning power\n${job.mistakes ? 'Take your time. Your stack is safe.' : 'Keep the right order for a spotless bonus.'}`, foot: 'TAGGY · At the sink · 1/1' }], rows: [{ label: '<', off: true, hint: 'Previous page' }, ...WASH.map(([step, icon], index) => ({ label: `${icon} ${step}`, primary: index === 0, go: message => scrub(message, index) })), { label: '>', off: true, hint: 'Next page' }] };
  }
  function startWash() { if (!washing.job) washing.job = { dish: pickDish(), count: washer.capacity, done: 0, mistakes: 0 }; stage.react('scrub'); }
  function scrub(message, step) {
    const job = washing.job; if (!job) return message.set(washBody('Your last stack is already clean. Start another when you are ready.'));
    const expected = Math.floor(job.done / 6);
    if (step !== expected) { job.mistakes++; washing.combo = 0; stage.react('no'); return message.set(washBody(`Try ${WASH[expected][0].toLowerCase()} next.`)); }
    job.done = Math.min((expected + 1) * 6, job.done + washer.power);
    if (job.done < 18) { if (job.done % 3 === 0) stage.react('scrub'); return message.set(washBody()); }
    const spotless = !job.mistakes; washing.combo = spotless ? washing.combo + 1 : 0;
    const coins = Math.round(job.dish.value * job.count * (spotless ? 1.15 : 1) * (washing.combo >= 3 ? 1.2 : 1)), xp = Math.round((12 + (job.dish.rarity === 'Common' ? 0 : 8)) * job.count);
    washing.coins += coins; washing.xp += xp; washing.job = null; stage.react('cheer', 'squeaky clean');
    message.set(washBody(`${job.dish.emoji} **${job.count} ${job.dish.name} cleaned!**\n+${comma(coins)} coins · +${xp} XP${spotless ? ' · Spotless bonus!' : ''}${washing.combo >= 3 ? `\n🔥 ${washing.combo} spotless stacks. 20% streak bonus!` : ''}`));
  }
  const slash = {
    fish: where => { if (line && Date.now() - line < MINUTE) return post(where, 'taggy', 'Your line is already out. Press Reel in on your cast.', { used: '/fish', only: true }); line = Date.now(); stage.react('hop'); post(where, 'taggy', castBody(), { used: '/fish' }); },
    bucket: where => { stage.react('nod'); post(where, 'taggy', bucketMenu(), { used: '/bucket' }); },
    wash: where => { startWash(); post(where, 'taggy', washBody(), { used: '/wash' }); },
    washmenu: where => { stage.react('nod'); const job = washing.job; washing.job = null; const body = washBody(); washing.job = job; post(where, 'taggy', body, { used: '/washmenu' }); },
  };

  // --- what you type ---
  function chatter(message, text) {
    if (afk) { const away = Date.now() - afk.at; afk = null; setTimeout(() => respond(message, `Welcome back! You were away for ${formatDuration(away)}.`), 320); stage.react('wave'); }
    if (Date.now() - lastXp > MINUTE) {
      lastXp = Date.now(); const before = progress(PEOPLE.you.xp).level; PEOPLE.you.xp += 15 + below(11); const after = progress(PEOPLE.you.xp).level;
      if (after > before) setTimeout(() => { post(message.where, 'taggy', `<@you> reached **level ${after}**!`, { ping: true }); stage.react('cheer', 'level ' + after + '!'); }, 600);
    }
    const said = text.toLowerCase();
    if (/<@taggy>|taggy|good bot/.test(said)) return void stage.react('wave', /love|good|best/.test(said) ? 'hehe' : 'hi');
    const asked = ['mia', 'theo', 'juni', 'nova'].find(id => said.includes(`<@${id}>`));
    if (asked) return void says(asked, asked === 'nova' ? 'want free skins?' : ['yeah?', 'one sec', 'im here'][below(3)], 1000, message.where);
    if (/^(hi|hey|hello|yo|sup)\b/.test(said)) return void says('theo', 'heyy', 900, message.where);
    if (message.where === 'general' && !below(2)) void says(['mia', 'theo', 'juni'][below(3)], ['real', 'same', 'haha ok'][below(3)], 1300);
  }
  function send(raw) {
    const typed = raw.trim(); if (!typed) return;
    begin(); const where = current;
    if (typed.startsWith('/')) {
      const name = typed.slice(1).split(/\s+/)[0].toLowerCase();
      if (Object.hasOwn(slash, name)) return void setTimeout(() => slash[name](where), 260);
      return missing('/', name);
    }
    const text = typed.replace(/@(\w+)/g, (all, name) => { const id = Object.keys(PEOPLE).find(key => key === name.toLowerCase()); return id ? `<@${id}>` : all; });
    const message = post(where, 'you', text); message.text = typed;
    if (!typed.startsWith('.') || typed.startsWith('..')) return chatter(message, text);
    const args = text.slice(1).trim().split(/ +/), word = args.shift().toLowerCase(), name = Object.hasOwn(ALIASES, word) ? ALIASES[word] : word;
    if (!Object.hasOwn(commands, name)) return missing('.', name);
    setTimeout(() => commands[name](message, args.filter(Boolean)), 260 + below(160));
  }
  function missing(prefix, name) {
    const known = name === 'setlog' && prefix === '.' ? { text: 'Sends the moderation log to the channel you run it in' } : COMMANDS.find(item => item.name === name && item.usage.startsWith(prefix)) || HELP.flatMap(group => group.commands.map(([id, text]) => ({ name: id, text, prefix: group.prefix }))).find(item => item.name === name && item.prefix === prefix);
    stage.react(known ? 'think' : 'no');
    setTimeout(() => note(known ? `\`${prefix}${name}\` needs a real server. On yours: ${known.text.replace(/\.?$/, '.')}` : `Taggy doesn’t know \`${prefix}${name.slice(0, 30)}\`, so he says nothing. Type a dot or a slash to see what he does know.`), 380);
  }

  // --- suggestions while typing ---
  let options = [], chosen = 0;
  const CHOICES = [...COMMANDS.filter(item => DEMO.has(item.name)).map(item => ({ fill: item.usage[0] + item.name, usage: item.usage.split(' or ')[0], text: item.text }))];
  function suggest() {
    const value = input.value, person = /(?:^|\s)@(\w*)$/.exec(value);
    options = person ? ['mia', 'theo', 'juni', 'nova', 'taggy'].filter(id => !PEOPLE[id].left && id.startsWith(person[1].toLowerCase())).map(id => ({ usage: '@' + nameOf(id), text: PEOPLE[id].roles?.[0] || 'App', fill: value.slice(0, value.length - person[1].length) + nameOf(id) + ' ' }))
      : /^[./]\w*$/.test(value) ? CHOICES.filter(item => item.fill.startsWith(value.toLowerCase())).slice(0, 40).map(item => ({ ...item, fill: item.usage.includes(' ') ? item.fill + ' ' : item.fill })) : [];
    chosen = 0; menu.hidden = !options.length; input.setAttribute('aria-expanded', String(!menu.hidden));
    menu.replaceChildren(...options.map((item, index) => { const row = el('li', '', el('b', '', item.usage), el('span', '', item.text)); row.id = 'tc-option-' + index; row.setAttribute('role', 'option'); row.addEventListener('pointerdown', event => { event.preventDefault(); take(index); }); return row; }));
    mark();
  }
  function shut() { menu.hidden = true; options = []; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); }
  function mark() { [...menu.children].forEach((row, index) => { row.setAttribute('aria-selected', String(index === chosen)); if (index === chosen) row.scrollIntoView({ block: 'nearest' }); }); if (options.length) input.setAttribute('aria-activedescendant', 'tc-option-' + chosen); else input.removeAttribute('aria-activedescendant'); }
  function take(index) { input.value = options[index].fill; suggest(); if (!input.value.endsWith(' ')) shut(); input.focus(); }
  input.addEventListener('input', () => { suggest(); stage.look(input); });
  input.addEventListener('blur', shut);
  input.addEventListener('keydown', event => {
    if (!options.length) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); chosen = (chosen + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length; mark(); }
    else if (event.key === 'Escape') shut();
    else if (event.key === 'Tab' && !event.shiftKey || event.key === 'Enter' && options[chosen].fill !== input.value) { event.preventDefault(); take(chosen); }
  });
  form.addEventListener('submit', event => { event.preventDefault(); const value = input.value; input.value = ''; shut(); send(value); });

  // --- things to try ---
  let busy = false, next = '';
  /** Types a command into the box like a person would, then sends it. */
  async function run(text) {
    if (busy) { next = text; return; }
    busy = true; const name = text.slice(1).split(' ')[0];
    if (name !== 'unban' && PEOPLE.nova.left && text.includes('@nova')) { banned.delete('nova'); PEOPLE.nova.left = false; PEOPLE.nova.until = 0; drawPeople(); system('general', 'nova', '**nova** just slid into the server.'); }
    const where = name === 'fish' || name === 'wash' ? 'games' : 'general'; if (current !== where) open(where);
    menu.hidden = true; stage.look(input);
    for (let i = 1; i <= text.length; i += text.length > 24 ? 2 : 1) { input.value = text.slice(0, i); await wait(18); }
    input.value = text; await wait(170); input.value = ''; send(text); busy = false;
    if (next) { const more = next; next = ''; void run(more); }
  }
  tries.replaceChildren(...TRIES.map(text => { const button = el('button', '', text); button.type = 'button'; button.addEventListener('click', () => { button.classList.add('used'); void run(text); }); return button; }));

  // --- the story so far ---
  function begin() { if (started) return; started = true; pester(); }
  post('general', 'theo', 'is game night still on friday?');
  post('general', 'mia', 'yep, 8pm. bring snacks');
  post('general', 'nova', 'free nitro for everyone, click my link!!');
  post('general', 'juni', 'nova stop');
  post('general', 'nova', 'last chance guys');
  post('games', 'taggy', { embeds: [{ title: '🎣 A little fishing, a lot to find', text: GUIDE, foot: 'TAGGY · Fishing' }] }, { used: '/fishing', by: 'theo' });
  post('mod-log', 'taggy', { embeds: [{ title: 'Log Channel Set', color: '#57f287', text: 'Moderation logs will be sent to <#mod-log>.\n\nRun `.setlog` again in another channel any time to move it, or `.setlog off` to disable.' }] }, { reply: post('mod-log', 'you', '.setlog') });
  const idea = { id: 1, by: 'juni', text: 'a channel for pet pictures', status: 'open', votes: [{ emoji: '👍', n: 4 }, { emoji: '👎', n: 2 }] }; ideas.push(idea); idea.post = post('suggestions', 'taggy', { embeds: [ideaEmbed(idea)], reactions: idea.votes });
  for (const channel of Object.values(channels)) channel.unread = 0;
  drawPeople(); drawChannels(); requestAnimationFrame(() => bottom(channels.general.log));
  new IntersectionObserver(entries => { visible = entries.at(-1).isIntersecting; if (visible) begin(); }, { threshold: 0.35 }).observe(root);
  setInterval(() => { if (visible && !document.hidden) for (const node of root.querySelectorAll('.when[data-at]')) { const text = relative(Number(node.dataset.at)); if (node.textContent !== text) node.textContent = text; } }, 1000);
  return { run, canTry };
}
