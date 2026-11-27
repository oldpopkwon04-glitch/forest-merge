// 진화 사다리 (사용자 확정). radius는 상자 폭 360 기준 논리 단위.
export const LADDER = [
  { tier: 0, id: 'ladybug', name: '무당벌레', radius: 15, color: '#e5383b', points: 1 },
  { tier: 1, id: 'squirrel', name: '다람쥐', radius: 20, color: '#c8814a', points: 3 },
  { tier: 2, id: 'rabbit', name: '토끼', radius: 26, color: '#f3ede4', points: 6 },
  { tier: 3, id: 'hedgehog', name: '고슴도치', radius: 32, color: '#8b6b4e', points: 10 },
  { tier: 4, id: 'raccoon', name: '너구리', radius: 39, color: '#9a8f84', points: 15 },
  { tier: 5, id: 'fox', name: '여우', radius: 46, color: '#ee8a3c', points: 21 },
  { tier: 6, id: 'waterdeer', name: '고라니', radius: 54, color: '#c9a06b', points: 28 },
  { tier: 7, id: 'boar', name: '멧돼지', radius: 63, color: '#6e5040', points: 36 },
  { tier: 8, id: 'bear', name: '반달가슴곰', radius: 73, color: '#2b2522', points: 45 },
  { tier: 9, id: 'tiger', name: '백두산 호랑이', radius: 86, color: '#f2a03d', points: 55 },
];

export const TOP_TIER = LADDER.length - 1;
export const SPAWN_MAX_TIER = 4;
const SPECIAL_AFTER_DROPS = 8;
const OWL_CHANCE = 0.04;
const MUSHROOM_CHANCE = 0.04;

export function nextPiece(rng, dropCount) {
  if (dropCount >= SPECIAL_AFTER_DROPS) {
    if (rng() < OWL_CHANCE) return { kind: 'owl' };
    if (rng() < MUSHROOM_CHANCE) return { kind: 'mushroom' };
  }
  return { kind: 'animal', tier: Math.min(SPAWN_MAX_TIER, Math.floor(rng() * (SPAWN_MAX_TIER + 1))) };
}

// 부엉이·버섯 크기 (다람쥐 크기)
export const SPECIAL_RADIUS = LADDER[1].radius;

export function radiusOf(piece) {
  return piece.kind === 'animal' ? LADDER[piece.tier].radius : SPECIAL_RADIUS;
}
