import { LADDER, TOP_TIER } from './animals.js';

export const TIGER_BONUS = 1000;
const NONE = { type: 'none' };

// 두 조각이 닿았을 때 일어날 일
export function collide(a, b) {
  if (a.kind === 'animal' && b.kind === 'animal') {
    if (a.tier !== b.tier) return NONE;
    return a.tier === TOP_TIER ? { type: 'tigerClear' } : { type: 'merge', tier: a.tier + 1 };
  }
  const owl = a.kind === 'owl' ? b : b.kind === 'owl' ? a : null;
  if (owl && owl.kind === 'animal') {
    return owl.tier === TOP_TIER ? { type: 'tigerClear' } : { type: 'owlUpgrade', tier: owl.tier + 1 };
  }
  const shroomOther = a.kind === 'mushroom' ? b : b.kind === 'mushroom' ? a : null;
  if (shroomOther && shroomOther.kind === 'animal') {
    return { type: 'shrink', tier: shroomOther.tier === 0 ? null : shroomOther.tier - 1 };
  }
  return NONE;
}

export function mergePoints(tier, chain) {
  return LADDER[tier].points * 10 * chain;
}

export function createChain() {
  return { count: 0, lastAt: -Infinity };
}

export function chainHit(chain, nowMs, windowMs = 700) {
  const count = nowMs - chain.lastAt <= windowMs ? chain.count + 1 : 1;
  return { chain: { count, lastAt: nowMs }, mult: count };
}

export function createOverflow() {
  return { aboveMs: 0 };
}

export function overflowStep(state, dtMs, anySettledAbove, limitMs = 2000) {
  const aboveMs = anySettledAbove ? state.aboveMs + dtMs : 0;
  return { state: { aboveMs }, over: aboveMs >= limitMs, danger: aboveMs > 0 };
}

export function discover(discovered, tier) {
  const id = LADDER[tier].id;
  if (discovered.includes(id)) return { discovered, isNew: false };
  return { discovered: [...discovered, id], isNew: true };
}
