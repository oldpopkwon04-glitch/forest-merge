import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSave, saveSave, DEFAULT_SAVE } from '../js/storage.js';

function memStorage(init = {}) {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } };
}

test('default save shape', () => {
  assert.deepEqual({ ...DEFAULT_SAVE }, { nickname: null, best: 0, discovered: [], muted: false, gamesPlayed: 0 });
});

test('broken JSON gives defaults', () => {
  assert.deepEqual(loadSave(memStorage({ 'forest.save': '{깨짐' })), { ...DEFAULT_SAVE, discovered: [] });
});

test('round trip keeps discovered list', () => {
  const st = memStorage();
  const s = { ...DEFAULT_SAVE, nickname: '솔', best: 999, discovered: ['ladybug', 'fox'], gamesPlayed: 3 };
  saveSave(s, st);
  assert.deepEqual(loadSave(st), s);
});
