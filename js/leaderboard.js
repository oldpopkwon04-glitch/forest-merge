const KST_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

// 그날 한국 시간 00:00을 UTC ISO 문자열로
export function kstMidnightIso(now) {
  const kst = now.getTime() + KST_OFFSET_MS;
  const midnightKst = Math.floor(kst / DAY_MS) * DAY_MS;
  return new Date(midnightKst - KST_OFFSET_MS).toISOString();
}

export function cleanNickname(raw) {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  const len = [...s].length;
  return len >= 1 && len <= 12 ? s : null;
}

export function dedupeBest(rows) {
  const best = new Map();
  for (const r of rows) {
    const cur = best.get(r.nickname);
    if (!cur || r.score > cur.score) best.set(r.nickname, r);
  }
  return [...best.values()].sort((a, b) => b.score - a.score);
}

export function rankOf(score, rows) {
  return rows.filter((r) => r.score > score).length + 1;
}

export function rivalryMessage(myScore, rows, myNickname = null) {
  const above = rows.filter((r) => r.score > myScore && r.nickname !== myNickname);
  if (above.length === 0) return '오늘의 1등! 👑';
  const target = above[above.length - 1];
  return `${target.nickname}님까지 ${target.score - myScore}점!`;
}

export function createLeaderboard({ url, anonKey, table = 'forest_scores', fetchFn = globalThis.fetch?.bind(globalThis) }) {
  const enabled = Boolean(url && anonKey && fetchFn);
  const headers = { apikey: anonKey, Authorization: `Bearer ${anonKey}` };
  const base = `${url}/rest/v1/${table}`;

  async function top({ period, limit = 10, now = new Date() }) {
    if (!enabled) throw new Error('leaderboard disabled');
    let q = `${base}?select=nickname,score,top_animal&order=score.desc&limit=1000`;
    if (period === 'today') q += `&created_at=gte.${kstMidnightIso(now)}`;
    const res = await fetchFn(q, { headers });
    if (!res.ok) throw new Error(`leaderboard ${res.status}`);
    return dedupeBest(await res.json()).slice(0, limit);
  }

  async function submit({ nickname, score, top_animal }) {
    if (!enabled) throw new Error('leaderboard disabled');
    const res = await fetchFn(base, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ nickname, score, top_animal }),
    });
    if (!res.ok) throw new Error(`leaderboard ${res.status}`);
  }

  return { enabled, top, submit };
}
