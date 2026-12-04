// Game content: symbols, cards, relics, enemies.
export const SYMBOLS = ['axe', 'spark', 'shield', 'moon'];
// Faces of every die, in BoxGeometry group order (+x,-x,+y,-y,+z,-z)
export const FACES = ['axe', 'spark', 'axe', 'spark', 'shield', 'moon'];

// kind: strike (deals damage) | trick (utility)
export const CARDS = {
  slash:   { kind: 'strike', req: { axe: 2 }, dmg: 6 },
  whirl:   { kind: 'strike', req: { axe: 3 }, dmg: 15 },
  storm:   { kind: 'strike', req: { spark: 3 }, dmg: 18 },
  ward:    { kind: 'trick',  req: { shield: 2 }, block: 7 },
  cut:     { kind: 'trick',  req: { axe: 1, moon: 1 }, nextStrike: 5 },
  bind:    { kind: 'trick',  req: { moon: 2 }, weaken: 5 },
  // reward pool
  perun:   { kind: 'strike', req: { spark: 4 }, dmg: 34, reward: true },
  bleed:   { kind: 'strike', req: { axe: 2, moon: 1 }, dmg: 9, heal: 4, reward: true },
  glow:    { kind: 'strike', req: { spark: 2 }, dmg: 8, pierce: true, reward: true },
  garlic:  { kind: 'strike', req: { spark: 1, shield: 1 }, dmg: 5, block: 4, reward: true },
  wall:    { kind: 'trick',  req: { shield: 3 }, block: 16, reward: true },
  eclipse: { kind: 'trick',  req: { moon: 3 }, weaken: 12, reward: true },
};
export const START_DECK = ['slash', 'whirl', 'storm', 'ward', 'cut', 'bind'];
export const MAX_CARDS = 9;

export const RELICS = {
  horseshoe: { rolls: 1 },
  candle:    { threads: 2 },
  tooth:     { strikeBonus: 2 },
  towel:     { maxHp: 12 },
  amulet:    { startBlock: 3 },
  salt:      { enemyHpPct: 10 },
};

// Intent: { t: 'atk', v, n } | { t: 'buff', v } | { t: 'shield', v } | { t:'heal', v } | { t:'curse' }
// Each move is an array of intents performed in order.
export const ENEMIES = [
  { id: 'karak', hp: 48, art: 'karak', focus: '60% 30%', mobileFocus: '62% 30%', snow: true,
    moves: [
      [{ t: 'atk', v: 7 }],
      [{ t: 'atk', v: 4, n: 2 }],
      [{ t: 'buff', v: 2 }, { t: 'atk', v: 4 }],
    ] },
  { id: 'vampir', hp: 64, art: 'vampir', focus: '38% 30%', mobileFocus: '40% 30%', snow: true,
    moves: [
      [{ t: 'atk', v: 7 }, { t: 'heal', v: 7 }],
      [{ t: 'atk', v: 11 }],
      [{ t: 'shield', v: 10 }, { t: 'atk', v: 5 }],
    ] },
  { id: 'roga', hp: 80, art: 'roga', focus: '58% 30%', mobileFocus: '60% 28%', snow: false,
    moves: [
      [{ t: 'curse' }, { t: 'atk', v: 6 }],
      [{ t: 'atk', v: 13 }],
      [{ t: 'heal', v: 10 }, { t: 'shield', v: 8 }],
      [{ t: 'atk', v: 5, n: 2 }],
    ] },
  { id: 'ala', hp: 110, art: 'ala', focus: '50% 25%', mobileFocus: '52% 22%', snow: true, boss: true,
    moves: [
      [{ t: 'atk', v: 4, n: 3 }],
      [{ t: 'atk', v: 15 }],
      [{ t: 'shield', v: 14 }, { t: 'atk', v: 6 }],
      [{ t: 'buff', v: 2 }, { t: 'atk', v: 9 }],
      [{ t: 'atk', v: 20 }],
    ] },
];

export const PLAYER_HP = 42;
export const BASE_ROLLS = 3;
export const BASE_THREADS = 3;
export const BASE_DICE = 5;
export const MILL_MAX = 8;
export const MILL_DMG = 12;
export const AFTER_FIGHT_HEAL = 8;
export const ZAGAD_MISS_PENALTY = 4;
