import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// vendor 파일은 UMD 스크립트 — 패키지가 ESM이라 require 대신 CommonJS 흉내로 실행
const mod = { exports: {} };
new Function('module', 'exports', readFileSync(new URL('../vendor/matter.min.js', import.meta.url), 'utf8'))(mod, mod.exports);
globalThis.Matter = mod.exports;
const { createWorld, spawn, stepWorld, settledAbove, shake, BOX } = await import('../js/physics.js');
const { ensureRoundRect } = await import('../js/render.js');

test('stepWorld reports elapsed world time, capped per frame', () => {
  const w = createWorld();
  assert.equal(Math.round(stepWorld(w, 51)), 50); // 16.67ms × 3
  // 느린 폰: 한 프레임 100ms가 와도 물리는 5스텝(≈83ms)만 진행 — 반환값도 그만큼
  assert.ok(stepWorld(w, 100) < 90);
});

test('shake does not count as overflow for a moment', () => {
  const w = createWorld();
  const b = spawn(w, { kind: 'animal', tier: 3 }, 180, BOX.lineY - 50);
  b.plugin.bornAt = -5000; // 오래된 동물
  w.engine.gravity.y = 0; // 경계선 위에 머물러 있다고 가정 (중력 끔)
  assert.equal(settledAbove(w), true);
  shake(w, () => 0.5);
  Matter.Body.setVelocity(b, { x: 0, y: 0 }); // 튀어오른 꼭대기에서 잠깐 멈춘 순간
  assert.equal(settledAbove(w), false);
  for (let i = 0; i < 90; i++) stepWorld(w, 1000 / 60); // 1.5초
  assert.equal(settledAbove(w), true);
});

test('roundRect fallback is installed when missing', () => {
  const proto = { rect(x, y, w, h) { this.calls = [x, y, w, h]; } };
  ensureRoundRect(proto);
  assert.equal(typeof proto.roundRect, 'function');
  proto.roundRect(1, 2, 3, 4, 5);
  assert.deepEqual(proto.calls, [1, 2, 3, 4]);
  const native = { roundRect() { return 'native'; } };
  ensureRoundRect(native);
  assert.equal(native.roundRect(), 'native');
});
