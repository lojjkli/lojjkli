// The ZValues window, working: press an item to move it to the other side of the trade.

const ITEMS = [["Traveler's Gun", 6200, 7, 0], ['Chroma Treat', 1500, 7, 0], ['Celestial', 5400, 6, 1], ['Seer', 2625, 6, 1]].map(([name, value, demand, side]) => ({ name, value, demand, side }));
const number = n => Math.round(n).toLocaleString('en-US');

export function createTrade(root) {
  const sides = [...root.querySelectorAll('.zv-side')].map(side => ({ slots: side.querySelector('.zv-slots'), value: side.querySelector('[data-value]'), demand: side.querySelector('[data-demand]') }));
  const verdict = root.querySelector('[data-verdict]'), detail = root.querySelector('[data-detail]'), chips = root.querySelectorAll('[data-chip]');
  for (const item of ITEMS) {
    const button = document.createElement('button'), name = document.createElement('span'), value = document.createElement('span');
    button.type = 'button'; button.className = 'zv-slot'; name.className = 'zv-iname'; name.textContent = item.name; value.className = 'zv-ival'; value.textContent = number(item.value); button.append(name, value); item.node = button;
    button.addEventListener('click', () => move(item));
  }
  function move(item) {
    const from = item.side, left = ITEMS.filter(other => other.side === from);
    if (left.length === 1) { detail.textContent = 'Both sides need at least one item.'; item.node.classList.remove('stuck'); void item.node.offsetWidth; item.node.classList.add('stuck'); return; }
    item.side = 1 - from; ITEMS.push(...ITEMS.splice(ITEMS.indexOf(item), 1)); draw(); item.node.focus({ preventScroll: true });
    item.node.classList.add('came'); setTimeout(() => item.node.classList.remove('came'), 450); // so you see where it went
  }
  function draw() {
    const totals = sides.map((side, i) => {
      const mine = ITEMS.filter(item => item.side === i), total = mine.reduce((sum, item) => sum + item.value, 0), empty = Array.from({ length: Math.max(0, 3 - mine.length) }, () => { const slot = document.createElement('div'); slot.className = 'zv-slot zv-slot-empty'; slot.textContent = '+ add item'; return slot; });
      for (const item of mine) item.node.setAttribute('aria-label', `${item.name}, ${number(item.value)}. Move it to ${i ? 'your' : 'their'} side`);
      side.slots.replaceChildren(...mine.map(item => item.node), ...empty); side.demand.textContent = `${Math.round(mine.reduce((sum, item) => sum + item.demand, 0) / mine.length)}/10`; side.value.textContent = number(total); return total;
    });
    const share = (totals[1] - totals[0]) / totals[0] * 100, state = Math.abs(share) < 1 ? 'tie' : share > 0 ? 'win' : 'lose', size = Number(Math.abs(share).toFixed(Math.abs(share) >= 100 ? 0 : 1));
    root.dataset.state = state; verdict.textContent = state === 'tie' ? 'This trade is even' : `You are ${state === 'win' ? 'winning' : 'losing'} by ${size}%`; detail.textContent = `You give ${number(totals[0])} and get ${number(totals[1])}`;
    for (const chip of chips) chip.classList.toggle('on', chip.dataset.chip === state);
  }
  draw();

  // The same summary the app copies, ready to paste into Discord.
  const copy = root.querySelector('.zv-copy'), label = copy.lastChild, icon = copy.querySelector('path, polyline').parentNode, before = icon.innerHTML; let back = 0;
  copy.addEventListener('click', async () => {
    const [give, get] = [0, 1].map(side => ITEMS.filter(item => item.side === side)), sum = items => items.reduce((all, item) => all + item.value, 0), share = (sum(get) - sum(give)) / sum(give) * 100;
    const list = (title, items) => `${title} (${number(sum(items))}):\n${items.map(item => ` - ${item.name} (${number(item.value)})`).join('\n')}\n`;
    try { await navigator.clipboard.writeText(`${list('I GIVE', give)}\n${list('I GET', get)}\n${Math.abs(share) < 1 ? 'Even trade' : `I ${share > 0 ? 'win' : 'lose'} by ${Math.abs(share).toFixed(1)}%`}`); } catch { detail.textContent = 'Your browser did not allow copying.'; return; }
    label.textContent = 'Copied'; icon.innerHTML = '<polyline points="5 12 10 17 19 7" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
    clearTimeout(back); back = setTimeout(() => { label.textContent = 'Copy'; icon.innerHTML = before; }, 1400);
  });
  let kept = 0; const history = root.querySelector('[data-history]');
  root.querySelector('.zv-accept').addEventListener('click', () => { kept++; history.textContent = `History ${kept}`; detail.textContent = `Saved to your trade history. ${kept === 1 ? 'That was the first one.' : `That makes ${kept}.`}`; });
}
