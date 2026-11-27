import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kstMidnightIso, cleanNickname, dedupeBest, rivalryMessage, rankOf, createLeaderboard } from '../js/leaderboard.js';

test('kstMidnightIso', () => {
  assert.equal(kstMidnightIso(new Date('2026-11-27T16:30:00Z')), '2026-11-27T15:00:00.000Z');
  assert.equal(kstMidnightIso(new Date('2026-11-27T14:59:00Z')), '2026-11-26T15:00:00.000Z');
});

test('cleanNickname', () => {
  assert.equal(cleanNickname('  솔  '), '솔');
  assert.equal(cleanNickname('   '), null);
  assert.equal(cleanNickname('a'.repeat(13)), null);
  assert.equal(cleanNickname('a'.repeat(12)), 'a'.repeat(12));
  assert.equal(cleanNickname('🌳🌳'), '🌳🌳');
  assert.equal(cleanNickname('<script>'), '<script>');
  assert.equal(cleanNickname(null), null);
});

test('dedupeBest keeps each nickname best, sorted desc', () => {
  const rows = [
    { nickname: '민', score: 50, tool: null },
    { nickname: '준', score: 80, tool: null },
    { nickname: '민', score: 120, tool: '⌚' },
  ];
  assert.deepEqual(dedupeBest(rows), [
    { nickname: '민', score: 120, tool: '⌚' },
    { nickname: '준', score: 80, tool: null },
  ]);
});

test('rivalryMessage', () => {
  const rows = [{ nickname: '민', score: 102 }, { nickname: '준', score: 80 }];
  assert.equal(rivalryMessage(90, rows), '민님까지 12점!');
  assert.equal(rivalryMessage(200, rows), '오늘의 1등! 👑');
  assert.equal(rivalryMessage(102, rows, '민'), '오늘의 1등! 👑');
});

test('rankOf is 1-based position among deduped rows', () => {
  const rows = [{ nickname: '민', score: 102 }, { nickname: '준', score: 80 }];
  assert.equal(rankOf(90, rows), 2);
  assert.equal(rankOf(500, rows), 1);
  assert.equal(rankOf(10, rows), 3);
});

function fakeFetch(response = [], ok = true) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url, init });
    return { ok, status: ok ? 200 : 500, json: async () => response };
  };
  fn.calls = calls;
  return fn;
}

test('top(today) filters by KST midnight and sends key headers', async () => {
  const f = fakeFetch([{ nickname: 'a', score: 1, top_animal: null }]);
  const lb = createLeaderboard({ url: 'https://x.supabase.co', anonKey: 'k', fetchFn: f });
  const rows = await lb.top({ period: 'today', now: new Date('2026-11-27T16:30:00Z') });
  assert.equal(rows.length, 1);
  assert.ok(f.calls[0].url.includes('/rest/v1/forest_scores?'));
  assert.ok(f.calls[0].url.includes('select=nickname,score,top_animal'));
  assert.ok(f.calls[0].url.includes('created_at=gte.2026-11-27T15:00:00.000Z'));
  assert.equal(f.calls[0].init.headers.apikey, 'k');
  assert.equal(f.calls[0].init.headers.Authorization, 'Bearer k');
});

test('top(all) has no date filter', async () => {
  const f = fakeFetch([]);
  const lb = createLeaderboard({ url: 'https://x.supabase.co', anonKey: 'k', fetchFn: f });
  await lb.top({ period: 'all' });
  assert.ok(!f.calls[0].url.includes('created_at'));
});

test('failures throw', async () => {
  const lb = createLeaderboard({ url: 'https://x.supabase.co', anonKey: 'k', fetchFn: fakeFetch([], false) });
  await assert.rejects(lb.top({ period: 'all' }));
  await assert.rejects(lb.submit({ nickname: 'a', score: 1, top_animal: null }));
});

test('submit posts JSON', async () => {
  const f = fakeFetch([]);
  const lb = createLeaderboard({ url: 'https://x.supabase.co', anonKey: 'k', fetchFn: f });
  await lb.submit({ nickname: '솔', score: 12, top_animal: '여우' });
  assert.equal(f.calls[0].init.method, 'POST');
  assert.ok(f.calls[0].url.endsWith('/rest/v1/forest_scores'));
  assert.deepEqual(JSON.parse(f.calls[0].init.body), { nickname: '솔', score: 12, top_animal: '여우' });
});

test('missing config makes a disabled leaderboard', async () => {
  const lb = createLeaderboard({ url: '', anonKey: '' });
  assert.equal(lb.enabled, false);
  await assert.rejects(lb.top({ period: 'all' }));
});
