// Engagement layer: daily gifts, daily quests, achievements, soul level, dice skins.
export const DAILY_REWARDS = [10, 15, 20, 25, 30, 40, 70];
export const QUEST_POOL = [
  { id: 'wins', goal: 3, ka: 15 }, { id: 'ra', goal: 4, ka: 15 }, { id: 'zagad', goal: 3, ka: 20 },
  { id: 'big', goal: 25, ka: 20, max: true }, { id: 'flawless', goal: 1, ka: 20 }, { id: 'knot', goal: 2, ka: 15 }, { id: 'gate', goal: 5, ka: 25, max: true },
];
export const ACH = [
  { id: 'first', ka: 10 }, { id: 'anubis', ka: 40 }, { id: 'set', ka: 80 }, { id: 'circle2', ka: 40 },
  { id: 'paths', ka: 50 }, { id: 'zagad10', ka: 25 }, { id: 'hit50', ka: 30 }, { id: 'wins50', ka: 60 },
  { id: 'star3', ka: 20 }, { id: 'flawlessBoss', ka: 50 }, { id: 'ka1000', ka: 100 }, { id: 'knot10', ka: 25 },
  { id: 'hp1', ka: 30 }, { id: 'perfect', ka: 30 },
];
export const SKIN_LEVELS = { ivory: 1, gold: 3, obsidian: 6, lapis: 10 };
export const xpNeed = lv => 80 + lv * 40;
export const lvReward = lv => 15 + lv * 5;

export const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function seeded(seed) { let x = 0; for (const c of seed) x = (x * 31 + c.charCodeAt(0)) >>> 0; return () => { x = (x * 1103515245 + 12345) >>> 0; return x / 4294967296; }; }

export function ensure(M) {
  M.daily = M.daily || { last: '', day: 0 };
  M.stats = M.stats || { wins: 0, zagads: 0, knots: 0, kaAll: M.kaTotal || 0 };
  M.ach = M.ach || {};
  M.xp = M.xp || 0; M.level = M.level || 1;
  M.skin = M.skin || 'ivory';
  if (!M.quests || M.quests.date !== today()) {
    const rnd = seeded(today());
    const pool = [...QUEST_POOL].sort(() => rnd() - .5).slice(0, 3);
    M.quests = { date: today(), list: pool.map(q => ({ id: q.id, goal: q.goal, ka: q.ka, max: !!q.max, prog: 0, claimed: false })) };
  }
  return M;
}
export const dailyAvailable = M => M.daily.last !== today();
export function claimDaily(M) {
  const idx = M.daily.day % 7, ka = DAILY_REWARDS[idx];
  M.daily.day += 1; M.daily.last = today(); M.ka += ka; M.kaTotal += ka; M.stats.kaAll += ka;
  return { idx, ka };
}
// returns list of quests that just became complete
export function questEvent(M, id, amount = 1) {
  const done = [];
  for (const q of M.quests.list) {
    if (q.id !== id || q.prog >= q.goal) continue;
    q.prog = q.max ? Math.max(q.prog, amount >= q.goal ? q.goal : q.prog) : Math.min(q.goal, q.prog + amount);
    if (q.prog >= q.goal) done.push(q);
  }
  return done;
}
export const questsClaimable = M => M.quests.list.filter(q => q.prog >= q.goal && !q.claimed).length;
export function claimQuest(M, i) {
  const q = M.quests.list[i];
  if (!q || q.claimed || q.prog < q.goal) return 0;
  q.claimed = true; M.ka += q.ka; M.kaTotal += q.ka; M.stats.kaAll += q.ka;
  return q.ka;
}
export function unlockAch(M, id) {
  if (M.ach[id]) return null;
  const a = ACH.find(x => x.id === id); if (!a) return null;
  M.ach[id] = Date.now(); M.ka += a.ka; M.kaTotal += a.ka; M.stats.kaAll += a.ka;
  return a;
}
// returns array of levels gained with rewards
export function addXp(M, xp) {
  M.xp += xp; const ups = [];
  while (M.xp >= xpNeed(M.level)) { M.xp -= xpNeed(M.level); M.level++; const k = lvReward(M.level); M.ka += k; M.kaTotal += k; ups.push({ level: M.level, ka: k }); }
  return ups;
}
