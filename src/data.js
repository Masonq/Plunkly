// ---------- Суд Анубиса: content ----------
// Internal symbol ids kept stable: axe = Хопеш, spark = Солнце Ра, shield = Анх, moon = Око Гора
export const SYMBOLS = ['axe', 'spark', 'shield', 'moon'];
export const FACES = ['axe', 'spark', 'axe', 'spark', 'shield', 'moon'];

export const CARDS = {
  slash:   { kind: 'strike', req: { axe: 2 }, dmg: 6 },
  whirl:   { kind: 'strike', req: { axe: 3 }, dmg: 15 },
  storm:   { kind: 'strike', req: { spark: 3 }, dmg: 18 },
  ward:    { kind: 'trick',  req: { shield: 2 }, block: 7 },
  cut:     { kind: 'trick',  req: { axe: 1, moon: 1 }, nextStrike: 5 },
  bind:    { kind: 'trick',  req: { moon: 2 }, weaken: 5 },
  perun:   { kind: 'strike', req: { spark: 4 }, dmg: 34, reward: true },
  bleed:   { kind: 'strike', req: { axe: 2, moon: 1 }, dmg: 9, heal: 4, reward: true },
  glow:    { kind: 'strike', req: { spark: 2 }, dmg: 8, pierce: true, reward: true },
  garlic:  { kind: 'strike', req: { spark: 1, shield: 1 }, dmg: 5, block: 4, reward: true },
  wall:    { kind: 'trick',  req: { shield: 3 }, block: 16, reward: true },
  eclipse: { kind: 'trick',  req: { moon: 3 }, weaken: 12, reward: true },
};
// per-level bonus (levels 1..3, ★); applied (lvl-1) times
export const CARD_UP = {
  slash: { dmg: 3 }, whirl: { dmg: 5 }, storm: { dmg: 6 }, ward: { block: 4 }, cut: { nextStrike: 3 }, bind: { weaken: 3 },
  perun: { dmg: 8 }, bleed: { dmg: 3, heal: 2 }, glow: { dmg: 3 }, garlic: { dmg: 2, block: 2 }, wall: { block: 5 }, eclipse: { weaken: 4 },
};
export const CARD_MAX_LV = 3;
export const EVENTS = ['forge', 'oasis', 'treasury', 'shrine'];
export const START_DECK = ['slash', 'whirl', 'storm', 'ward', 'cut', 'bind'];
export const MAX_CARDS = 9;

export const RELICS = {
  horseshoe: { rolls: 1 },
  candle:    { threads: 2 },
  tooth:     { strikeBonus: 2 },
  towel:     { maxHp: 12 },
  amulet:    { startBlock: 3 },
  salt:      { enemyHpPct: 10 },
  scarab:    { millStart: 3 },
  canopic:   { afterHeal: 5 },
  gold:      { firstStrike: 6 },
  lotus:     { poisonImmune: 1 },
  sistrum:   { firstRoll: 1 },
  udjat:     { zagadGuard: 2 },
};

export const ENEMIES = [
  { id: 'mummy', hp: 48, art: 'mummy', moves: [
    [{ t: 'atk', v: 7 }],
    [{ t: 'atk', v: 4, n: 2 }],
    [{ t: 'buff', v: 2 }, { t: 'atk', v: 4 }],
  ] },
  { id: 'sobek', hp: 64, art: 'sobek', moves: [
    [{ t: 'atk', v: 7 }, { t: 'heal', v: 7 }],
    [{ t: 'atk', v: 11 }],
    [{ t: 'shield', v: 10 }, { t: 'atk', v: 5 }],
  ] },
  { id: 'apep', hp: 80, art: 'apep', moves: [
    [{ t: 'curse' }, { t: 'atk', v: 6 }],
    [{ t: 'atk', v: 13 }],
    [{ t: 'heal', v: 10 }, { t: 'shield', v: 8 }],
    [{ t: 'atk', v: 5, n: 2 }],
  ] },
  { id: 'anubis', hp: 110, art: 'anubis', boss: true, moves: [
    [{ t: 'atk', v: 4, n: 3 }],
    [{ t: 'atk', v: 15 }],
    [{ t: 'shield', v: 14 }, { t: 'atk', v: 6 }],
    [{ t: 'buff', v: 2 }, { t: 'atk', v: 9 }],
    [{ t: 'atk', v: 20 }],
  ] },
  // ---- Act II: the dark Duat ----
  { id: 'serket', hp: 96, art: 'serket', act: 2, moves: [
    [{ t: 'poison', v: 3 }, { t: 'atk', v: 6 }],
    [{ t: 'atk', v: 13 }],
    [{ t: 'shield', v: 12 }, { t: 'poison', v: 2 }],
    [{ t: 'atk', v: 6, n: 2 }],
  ] },
  { id: 'sphinx', hp: 112, art: 'sphinx', act: 2, moves: [
    [{ t: 'seal' }, { t: 'atk', v: 9 }],
    [{ t: 'atk', v: 15 }],
    [{ t: 'seal' }, { t: 'shield', v: 14 }],
    [{ t: 'buff', v: 2 }, { t: 'atk', v: 10 }],
  ] },
  { id: 'ammit', hp: 128, art: 'ammit', act: 2, moves: [
    [{ t: 'devour' }, { t: 'atk', v: 10 }],
    [{ t: 'atk', v: 7, n: 2 }],
    [{ t: 'devour' }, { t: 'heal', v: 10 }],
    [{ t: 'atk', v: 19 }],
  ] },
  { id: 'set', hp: 162, art: 'set', act: 2, boss: true, moves: [
    [{ t: 'atk', v: 6, n: 2 }],
    [{ t: 'seal' }, { t: 'atk', v: 12 }],
    [{ t: 'shield', v: 16 }, { t: 'atk', v: 8 }],
    [{ t: 'atk', v: 20 }],
  ], phase2: { at: 0.5, str: 3, moves: [
    [{ t: 'atk', v: 7, n: 3 }],
    [{ t: 'poison', v: 4 }, { t: 'atk', v: 12 }],
    [{ t: 'devour' }, { t: 'atk', v: 15 }],
    [{ t: 'buff', v: 2 }, { t: 'atk', v: 13 }],
  ] } },
];
export const GATES = ENEMIES.length;

// ---------- Paths (patron gods) ----------
export const PATHS = {
  sekhmet: { rollsMod: -1, strike: 3, maxHp: 0, zagad: [1.5, 1.25], cost: 0 },
  thoth:   { rollsMod: 0, strike: 0, maxHp: 0, zagad: [2, 1.5], cost: 30 },
  osiris:  { rollsMod: 0, strike: 0, maxHp: 0, zagad: [1.5, 1.25], cost: 50 },
};
export const PATH_ORDER = ['sekhmet', 'thoth', 'osiris'];
export const SKILLS = {
  sekhmet: [
    { id: 's_blood', tier: 1 }, { id: 's_claws', tier: 1 }, { id: 's_roar', tier: 1 },
    { id: 's_madness', tier: 2 }, { id: 's_lionsun', tier: 2 }, { id: 's_onslaught', tier: 2 },
    { id: 's_eyera', tier: 3 }, { id: 's_execute', tier: 3 }, { id: 's_flame', tier: 3 },
  ],
  thoth: [
    { id: 't_papyrus', tier: 1 }, { id: 't_ink', tier: 1 }, { id: 't_ibis', tier: 1 },
    { id: 't_stars', tier: 2 }, { id: 't_book', tier: 2 }, { id: 't_scroll', tier: 2 },
    { id: 't_word', tier: 3 }, { id: 't_foresee', tier: 3 }, { id: 't_weigh', tier: 3 },
  ],
  osiris: [
    { id: 'o_bandage', tier: 1 }, { id: 'o_ankh', tier: 1 }, { id: 'o_fertile', tier: 1 },
    { id: 'o_thorns', tier: 2 }, { id: 'o_green', tier: 2 }, { id: 'o_weight', tier: 2 },
    { id: 'o_lord', tier: 3 }, { id: 'o_rebirth', tier: 3 }, { id: 'o_judge', tier: 3 },
  ],
};

// ---------- Hall of Maat ----------
export const META = [
  { id: 'm_heart',   icon: 'sk/m_heart',   costs: [15, 30, 50, 75, 100] },
  { id: 'm_feather', icon: 'sk/m_feather', costs: [20, 40, 70] },
  { id: 'm_scarab',  icon: 'scarab',       costs: [15, 30] },
  { id: 'm_dice',    icon: 'sk/m_dice',    costs: [40] },
  { id: 'm_chest',   icon: 'sk/m_chest',   costs: [45] },
  { id: 'p_thoth',   icon: 'gods/thoth',   costs: [30], unlock: 'thoth' },
  { id: 'p_osiris',  icon: 'gods/osiris',  costs: [50], unlock: 'osiris' },
  { id: 'f_axe',     icon: 'ic/whirl',     costs: [30] },
  { id: 'f_sun',     icon: 'ic/storm',     costs: [35] },
  { id: 'f_ankh',    icon: 'ic/ward',      costs: [30] },
  { id: 'f_eye',     icon: 'ic/bind',      costs: [30] },
  { id: 'x_sekhmet', icon: 'sk/s_claws',   costs: [25] },
  { id: 'x_thoth',   icon: 'sk/m_eye',     costs: [25] },
  { id: 'x_osiris',  icon: 'sk/o_ankh',    costs: [25] },
];

export const PLAYER_HP = 42;
export const BASE_ROLLS = 3;
export const BASE_THREADS = 3;
export const BASE_DICE = 5;
export const MILL_MAX = 8;
export const MILL_DMG = 12;
export const AFTER_FIGHT_HEAL = 8;
export const ZAGAD_MISS_PENALTY = 4;
// global difficulty: every gate is tougher, and later gates ramp up
export const DIFF = { hp: 1.18, atk: 1.15, ramp: 0.035 };
export const CIRCLE_SCALE = 0.25;
