// The same sums the bot does in fishing.js: which fish bites, how heavy it is, and your level.
import { FISH, WORLDS, SPOTS, RODS } from './data.js';

const TICKETS = 10000, KLITTER = FISH.at(-1);
export const below = n => Math.floor(Math.random() * n);

/** Every fish with its share of the water at one spot. The Klitter always keeps one ticket out of 10,000. */
export function shares(spot = SPOTS[0], rod = RODS[0]) {
  const world = WORLDS.find(item => item.id === spot.world);
  const pool = FISH.slice(0, -1).map(fish => {
    const rare = !['Common', 'Uncommon'].includes(fish.rarity);
    return { fish, weight: fish.weight * (world.specialties.includes(fish.id) ? 1.8 : 1) * (spot.boosts[fish.rarity] || 1) * (rare ? 1 + rod.luck : 1) };
  });
  const total = pool.reduce((sum, item) => sum + item.weight, 0);
  return [...pool.map(item => ({ fish: item.fish, share: item.weight / total * (TICKETS - 1) / TICKETS })), { fish: KLITTER, share: 1 / TICKETS }];
}
export function pickFish(spot, rod) {
  const ticket = below(TICKETS);
  if (ticket === TICKETS - 1) return KLITTER;
  let left = ticket / (TICKETS - 1);
  const pool = shares(spot, rod).slice(0, -1), sum = pool.reduce((n, item) => n + item.share, 0);
  for (const item of pool) { left -= item.share / sum; if (left < 0) return item.fish; }
  return pool.at(-1).fish;
}
export const weigh = (fish, spot = SPOTS[0], rod = RODS[0]) => Math.round((fish.size[0] + below(fish.size[1] - fish.size[0])) / 100 * rod.size * spot.size * 100) / 100;
export const xpForLevel = level => level <= 1 ? 0 : Math.floor(80 * (level - 1) ** 1.55);
export const levelForXp = xp => { let level = 1; while (level < 100 && xp >= xpForLevel(level + 1)) level++; return level; };
export const oneIn = share => { const n = 1 / share; return n < 10 ? Math.round(n * 10) / 10 : Math.round(n).toLocaleString('en-US'); };
export const sprite = fish => `/taggy/assets/fish/${fish.id}.png`;
