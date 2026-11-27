import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LADDER, SPAWN_MAX_TIER, nextPiece } from '../js/animals.js';
import {
  collide, mergePoints, createChain, chainHit, createOverflow, overflowStep, discover, TIGER_BONUS,
} from '../js/rules.js';
import { seq } from './helpers.js';

const A = (tier) => ({ kind: 'animal', tier });
const OWL = { kind: 'owl' };
const SHROOM = { kind: 'mushroom' };

test('ladder has 10 animals in order, growing', () => {
  assert.deepEqual(LADDER.map((a) => a.id),
    ['ladybug', 'squirrel', 'rabbit', 'hedgehog', 'raccoon', 'fox', 'waterdeer', 'boar', 'bear', 'tiger']);
  for (let i = 1; i < LADDER.length; i++) {
    assert.ok(LADDER[i].radius > LADDER[i - 1].radius, `radius ${i}`);
    assert.ok(LADDER[i].points > LADDER[i - 1].points, `points ${i}`);
  }
  assert.equal(SPAWN_MAX_TIER, 4);
});

test('nextPiece spawns small animals, specials only later', () => {
  assert.deepEqual(nextPiece(() => 0, 0), A(0));
  assert.equal(nextPiece(() => 0.99, 0).tier, 4);
  assert.equal(nextPiece(() => 0, 3).kind, 'animal');
  assert.deepEqual(nextPiece(() => 0, 20), OWL);
  assert.deepEqual(nextPiece(seq(0.5, 0.01), 20), SHROOM);
});

test('collide outcomes', () => {
  assert.deepEqual(collide(A(2), A(2)), { type: 'merge', tier: 3 });
  assert.deepEqual(collide(A(2), A(3)), { type: 'none' });
  assert.deepEqual(collide(A(9), A(9)), { type: 'tigerClear' });
  assert.deepEqual(collide(OWL, A(4)), { type: 'owlUpgrade', tier: 5 });
  assert.deepEqual(collide(A(4), OWL), { type: 'owlUpgrade', tier: 5 });
  assert.deepEqual(collide(OWL, A(9)), { type: 'tigerClear' });
  assert.deepEqual(collide(SHROOM, A(0)), { type: 'shrink', tier: null });
  assert.deepEqual(collide(A(5), SHROOM), { type: 'shrink', tier: 4 });
  assert.deepEqual(collide(OWL, SHROOM), { type: 'none' });
  assert.deepEqual(collide(OWL, OWL), { type: 'none' });
  assert.deepEqual(collide(SHROOM, SHROOM), { type: 'none' });
});

test('points', () => {
  assert.equal(mergePoints(0, 1), 10);
  assert.equal(mergePoints(9, 3), 1650);
  assert.equal(TIGER_BONUS, 1000);
});

test('chain counts merges within 700ms', () => {
  let c = createChain();
  let r = chainHit(c, 0); assert.equal(r.mult, 1); c = r.chain;
  r = chainHit(c, 500); assert.equal(r.mult, 2); c = r.chain;
  r = chainHit(c, 1100); assert.equal(r.mult, 3); c = r.chain;
  r = chainHit(c, 2000); assert.equal(r.mult, 1);
});

test('overflow needs 2s above the line', () => {
  let s = createOverflow();
  let r = overflowStep(s, 1500, true);
  assert.equal(r.over, false); assert.equal(r.danger, true);
  r = overflowStep(r.state, 600, true);
  assert.equal(r.over, true);
  r = overflowStep(createOverflow(), 1500, true);
  r = overflowStep(r.state, 16, false);
  assert.equal(r.state.aboveMs, 0); assert.equal(r.danger, false);
});

test('discover', () => {
  let r = discover([], 3);
  assert.equal(r.isNew, true);
  assert.deepEqual(r.discovered, ['hedgehog']);
  r = discover(r.discovered, 3);
  assert.equal(r.isNew, false);
});
