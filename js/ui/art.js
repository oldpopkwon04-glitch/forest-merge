import { drawPiece } from '../render.js';
import { radiusOf } from '../animals.js';

// 동물 하나를 작은 캔버스로 (결과·도감·인트로용). 귀가 원 밖으로 나오니 여백을 둔다.
export function pieceCanvas(piece, cssSize, mood = 'idle') {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement('canvas');
  c.width = cssSize * dpr;
  c.height = cssSize * dpr;
  c.style.width = `${cssSize}px`;
  c.style.height = `${cssSize}px`;
  const ctx = c.getContext('2d');
  const r = radiusOf(piece);
  const k = (cssSize * 0.34) / r;
  ctx.setTransform(dpr * k, 0, 0, dpr * k, (cssSize / 2) * dpr, (cssSize * 0.56) * dpr);
  drawPiece(ctx, piece, 0, 0, r, 0, mood);
  return c;
}
