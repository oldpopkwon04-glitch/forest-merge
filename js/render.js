import { LADDER, radiusOf } from './animals.js';
import { BOX } from './physics.js';

const TAU = Math.PI * 2;

// 오래된 iOS(15 이하) 등 roundRect가 없는 브라우저용 — 없으면 그냥 사각형
export function ensureRoundRect(proto) {
  if (proto && typeof proto.roundRect !== 'function') {
    proto.roundRect = function roundRect(x, y, w, h) { this.rect(x, y, w, h); };
  }
}
if (typeof CanvasRenderingContext2D !== 'undefined') ensureRoundRect(CanvasRenderingContext2D.prototype);
const INK = '#2a1d16';

function circle(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}
function ellipse(ctx, x, y, rx, ry, fill, rot = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rot, 0, TAU);
  ctx.fillStyle = fill;
  ctx.fill();
}
function tri(ctx, x1, y1, x2, y2, x3, y3, fill) {
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

// ── 얼굴 ──
function face(ctx, r, mood, { eye = INK, mouth = INK, blush = true, eyeY = -0.05, spread = 0.32 } = {}) {
  const ex = r * spread;
  const ey = r * eyeY;
  const es = Math.max(1.6, r * 0.11);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = eye;
  ctx.lineWidth = Math.max(1.4, r * 0.07);
  if (mood === 'happy') {
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * ex, ey + es * 0.4, es, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
  } else if (mood === 'squished') {
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * ex - s * es, ey - es);
      ctx.lineTo(s * ex + s * es * 0.6, ey);
      ctx.lineTo(s * ex - s * es, ey + es);
      ctx.stroke();
    }
  } else if (mood === 'falling') {
    for (const s of [-1, 1]) { circle(ctx, s * ex, ey, es * 1.5, '#fff'); circle(ctx, s * ex, ey, es * 0.8, eye === '#fff' ? INK : eye); }
  } else {
    for (const s of [-1, 1]) { circle(ctx, s * ex, ey, es, eye); circle(ctx, s * ex + es * 0.35, ey - es * 0.35, es * 0.35, eye === '#fff' ? INK : '#fff'); }
  }
  if (blush) for (const s of [-1, 1]) ellipse(ctx, s * r * 0.52, r * 0.2, r * 0.14, r * 0.08, 'rgba(255,120,140,.45)');
  const my = r * 0.3;
  ctx.strokeStyle = mouth;
  ctx.lineWidth = Math.max(1.2, r * 0.06);
  if (mood === 'happy') {
    ctx.beginPath(); ctx.arc(0, my - r * 0.06, r * 0.16, 0.1, Math.PI - 0.1); ctx.closePath();
    ctx.fillStyle = '#7a2b2b'; ctx.fill();
  } else if (mood === 'squished') {
    ctx.beginPath();
    ctx.moveTo(-r * 0.16, my);
    for (let i = 1; i <= 4; i++) ctx.lineTo(-r * 0.16 + i * r * 0.08, my + (i % 2 ? -r * 0.05 : r * 0.02));
    ctx.stroke();
  } else if (mood === 'falling') {
    ellipse(ctx, 0, my, r * 0.07, r * 0.09, mouth);
  } else {
    ctx.beginPath();
    ctx.arc(-r * 0.07, my - r * 0.03, r * 0.07, 0.2, Math.PI - 0.2);
    ctx.arc(r * 0.07, my - r * 0.03, r * 0.07, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }
}

// ── 동물별 그림 ──
const DRAW = {
  ladybug(ctx, r, mood, c) {
    circle(ctx, 0, 0, r, c);
    ctx.beginPath(); ctx.arc(0, 0, r, Math.PI * 1.15, Math.PI * 1.85); ctx.closePath(); ctx.fillStyle = INK; ctx.fill();
    for (const [dx, dy] of [[-0.5, 0.45], [0.5, 0.45], [0, 0.7]]) circle(ctx, dx * r, dy * r, r * 0.13, INK);
    face(ctx, r, mood, { blush: false, eyeY: -0.1, spread: 0.36 });
  },
  squirrel(ctx, r, mood, c) {
    for (const s of [-1, 1]) { tri(ctx, s * r * 0.75, -r * 0.45, s * r * 0.3, -r * 0.85, s * r * 0.65, -r * 1.15, c); }
    circle(ctx, 0, 0, r, c);
    ellipse(ctx, 0, r * 0.35, r * 0.6, r * 0.5, '#f3d9b5');
    face(ctx, r, mood);
    circle(ctx, 0, r * 0.15, r * 0.07, INK);
  },
  rabbit(ctx, r, mood, c) {
    for (const s of [-1, 1]) {
      ellipse(ctx, s * r * 0.38, -r * 1.05, r * 0.24, r * 0.62, c, s * 0.12);
      ellipse(ctx, s * r * 0.38, -r * 1.0, r * 0.12, r * 0.45, '#f7b6c2', s * 0.12);
    }
    circle(ctx, 0, 0, r, c);
    face(ctx, r, mood);
    tri(ctx, -r * 0.07, r * 0.12, r * 0.07, r * 0.12, 0, r * 0.2, '#f08aa0');
  },
  hedgehog(ctx, r, mood, c) {
    for (let i = 0; i < 11; i++) {
      const a = Math.PI * (1.0 + i * 0.1);
      const x1 = Math.cos(a - 0.12) * r * 0.9, y1 = Math.sin(a - 0.12) * r * 0.9;
      const x2 = Math.cos(a + 0.12) * r * 0.9, y2 = Math.sin(a + 0.12) * r * 0.9;
      tri(ctx, x1, y1, x2, y2, Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, '#5a4030');
    }
    circle(ctx, 0, 0, r, c);
    ellipse(ctx, 0, r * 0.18, r * 0.78, r * 0.62, '#f0d7b8');
    face(ctx, r, mood);
    circle(ctx, 0, r * 0.14, r * 0.08, INK);
  },
  raccoon(ctx, r, mood, c) {
    for (const s of [-1, 1]) { circle(ctx, s * r * 0.62, -r * 0.72, r * 0.3, c); circle(ctx, s * r * 0.62, -r * 0.72, r * 0.16, '#4a4038'); }
    circle(ctx, 0, 0, r, c);
    ellipse(ctx, 0, -r * 0.05, r * 0.72, r * 0.24, '#3b322b');
    ellipse(ctx, 0, r * 0.32, r * 0.42, r * 0.3, '#f4efe8');
    face(ctx, r, mood, { eye: '#fff', blush: false });
    circle(ctx, 0, r * 0.18, r * 0.08, INK);
  },
  fox(ctx, r, mood, c) {
    for (const s of [-1, 1]) {
      tri(ctx, s * r * 0.85, -r * 0.35, s * r * 0.2, -r * 0.8, s * r * 0.75, -r * 1.3, c);
      tri(ctx, s * r * 0.72, -r * 0.95, s * r * 0.55, -r * 1.05, s * r * 0.75, -r * 1.3, INK);
    }
    circle(ctx, 0, 0, r, c);
    for (const s of [-1, 1]) ellipse(ctx, s * r * 0.42, r * 0.38, r * 0.45, r * 0.4, '#fff7ee');
    face(ctx, r, mood);
    circle(ctx, 0, r * 0.18, r * 0.08, INK);
  },
  waterdeer(ctx, r, mood, c) {
    for (const s of [-1, 1]) ellipse(ctx, s * r * 0.9, -r * 0.45, r * 0.32, r * 0.18, c, s * -0.5);
    circle(ctx, 0, 0, r, c);
    ellipse(ctx, 0, r * 0.35, r * 0.4, r * 0.3, '#f1e2c8');
    face(ctx, r, mood);
    circle(ctx, 0, r * 0.2, r * 0.08, INK);
    // 고라니 송곳니
    for (const s of [-1, 1]) tri(ctx, s * r * 0.2, r * 0.36, s * r * 0.11, r * 0.36, s * r * 0.17, r * 0.56, '#fff');
  },
  boar(ctx, r, mood, c) {
    for (const s of [-1, 1]) tri(ctx, s * r * 0.75, -r * 0.5, s * r * 0.35, -r * 0.85, s * r * 0.85, -r * 1.0, c);
    circle(ctx, 0, 0, r, c);
    for (let i = -2; i <= 2; i++) tri(ctx, i * r * 0.12 - r * 0.05, -r * 0.92, i * r * 0.12 + r * 0.05, -r * 0.92, i * r * 0.12, -r * 1.12, '#4a342a');
    face(ctx, r, mood, { eye: '#fff', blush: false, eyeY: -0.2 });
    ellipse(ctx, 0, r * 0.3, r * 0.34, r * 0.24, '#c99080');
    for (const s of [-1, 1]) ellipse(ctx, s * r * 0.11, r * 0.3, r * 0.05, r * 0.08, '#6e3d33');
    ctx.strokeStyle = '#fffbe9'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s * r * 0.32, r * 0.38); ctx.quadraticCurveTo(s * r * 0.5, r * 0.3, s * r * 0.45, r * 0.12); ctx.stroke(); }
  },
  bear(ctx, r, mood, c) {
    for (const s of [-1, 1]) { circle(ctx, s * r * 0.68, -r * 0.68, r * 0.28, c); circle(ctx, s * r * 0.68, -r * 0.68, r * 0.14, '#5a4a40'); }
    circle(ctx, 0, 0, r, c);
    // 반달 무늬
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, r * 0.62);
    ctx.quadraticCurveTo(0, r * 1.02, r * 0.62, r * 0.62);
    ctx.quadraticCurveTo(0, r * 0.82, -r * 0.62, r * 0.62);
    ctx.fillStyle = '#fbfbf5'; ctx.fill();
    ellipse(ctx, 0, r * 0.22, r * 0.34, r * 0.25, '#c8a582');
    face(ctx, r, mood, { eye: '#fff', blush: false, eyeY: -0.15 });
    ellipse(ctx, 0, r * 0.12, r * 0.1, r * 0.07, INK);
  },
  tiger(ctx, r, mood, c) {
    for (const s of [-1, 1]) { circle(ctx, s * r * 0.66, -r * 0.7, r * 0.26, c); circle(ctx, s * r * 0.66, -r * 0.7, r * 0.13, '#fff'); }
    circle(ctx, 0, 0, r, c);
    ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.07;
    for (const dy of [-0.72, -0.6, -0.48]) { ctx.beginPath(); ctx.moveTo(-r * 0.18, dy * r); ctx.lineTo(r * 0.18, dy * r); ctx.stroke(); } // 王
    ctx.beginPath(); ctx.moveTo(0, -r * 0.74); ctx.lineTo(0, -r * 0.46); ctx.stroke();
    for (const s of [-1, 1]) for (const dy of [-0.1, 0.15]) { ctx.beginPath(); ctx.moveTo(s * r * 0.98, dy * r); ctx.lineTo(s * r * 0.7, dy * r + r * 0.06); ctx.stroke(); }
    for (const s of [-1, 1]) ellipse(ctx, s * r * 0.24, r * 0.36, r * 0.3, r * 0.24, '#fff');
    face(ctx, r, mood);
    tri(ctx, -r * 0.09, r * 0.17, r * 0.09, r * 0.17, 0, r * 0.27, '#f08aa0');
  },
};

function drawOwl(ctx, r, mood) {
  for (const s of [-1, 1]) tri(ctx, s * r * 0.75, -r * 0.55, s * r * 0.35, -r * 0.85, s * r * 0.85, -r * 1.15, '#7a5634');
  circle(ctx, 0, 0, r, '#9b7047');
  ellipse(ctx, 0, r * 0.4, r * 0.55, r * 0.5, '#e6cfa6');
  for (const s of [-1, 1]) {
    circle(ctx, s * r * 0.36, -r * 0.1, r * 0.33, '#ffd34d');
    circle(ctx, s * r * 0.36, -r * 0.1, r * (mood === 'falling' ? 0.2 : 0.15), INK);
    circle(ctx, s * r * 0.31, -r * 0.16, r * 0.06, '#fff');
  }
  tri(ctx, -r * 0.1, r * 0.12, r * 0.1, r * 0.12, 0, r * 0.32, '#f29a2e');
}

function drawMushroom(ctx, r, mood) {
  ctx.beginPath();
  ctx.roundRect(-r * 0.45, -r * 0.1, r * 0.9, r * 1.05, r * 0.3);
  ctx.fillStyle = '#f6ecd6'; ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 1.0, r * 0.85, 0, Math.PI, TAU); ctx.closePath();
  ctx.fillStyle = '#d7263d'; ctx.fill();
  for (const [dx, dy, s] of [[-0.5, -0.35, 0.15], [0.15, -0.6, 0.12], [0.55, -0.25, 0.13], [-0.1, -0.25, 0.09]]) circle(ctx, dx * r, dy * r, s * r, '#fff');
  ctx.save(); ctx.translate(0, r * 0.32); face(ctx, r * 0.55, mood === 'idle' ? 'squished' : mood, { blush: false }); ctx.restore();
}

export function drawPiece(ctx, piece, x, y, r, angle = 0, mood = 'idle', t = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (mood === 'squished') ctx.scale(1.08, 0.9);
  if (piece.kind === 'animal' && piece.tier === 9) {
    ctx.shadowColor = 'rgba(255,200,60,.9)';
    ctx.shadowBlur = 18 + Math.sin(t / 200) * 6;
  }
  if (piece.kind === 'owl') drawOwl(ctx, r, mood);
  else if (piece.kind === 'mushroom') drawMushroom(ctx, r, mood);
  else {
    const a = LADDER[piece.tier];
    DRAW[a.id](ctx, r, mood, a.color);
  }
  ctx.restore();
}

// ── 장면 ──
let bgCache = null;
function background(ctx) {
  if (bgCache) { ctx.drawImage(bgCache, 0, 0, BOX.w, BOX.h); return; }
  const off = document.createElement('canvas');
  off.width = BOX.w * 2; off.height = BOX.h * 2;
  const c = off.getContext('2d');
  c.scale(2, 2);
  const g = c.createLinearGradient(0, 0, 0, BOX.h);
  g.addColorStop(0, '#bfe6d0'); g.addColorStop(0.45, '#e9f4dc'); g.addColorStop(1, '#d8c39a');
  c.fillStyle = g; c.fillRect(0, 0, BOX.w, BOX.h);
  // 나무 실루엣
  c.fillStyle = 'rgba(46,110,72,.25)';
  for (let i = 0; i < 9; i++) {
    const x = 10 + i * 42;
    const h = 90 + ((i * 37) % 60);
    c.beginPath(); c.moveTo(x - 26, 220); c.lineTo(x, 220 - h); c.lineTo(x + 26, 220); c.fill();
  }
  c.fillStyle = 'rgba(46,110,72,.15)';
  c.fillRect(0, 210, BOX.w, 30);
  bgCache = off;
  ctx.drawImage(off, 0, 0, BOX.w, BOX.h);
}

function logs(ctx) {
  ctx.fillStyle = '#8a5a34';
  ctx.strokeStyle = '#5e3a1f';
  ctx.lineWidth = 2;
  for (const x of [0, BOX.w - 10]) {
    ctx.beginPath(); ctx.roundRect(x, BOX.lineY - 20, 10, BOX.h - BOX.lineY + 20, 5); ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.roundRect(0, BOX.h - 10, BOX.w, 12, 5); ctx.fill(); ctx.stroke();
  // 나이테
  for (const x of [5, BOX.w - 5]) { ctx.beginPath(); ctx.arc(x, BOX.lineY - 20, 5, 0, TAU); ctx.fillStyle = '#d9a86c'; ctx.fill(); ctx.stroke(); }
}

function bubble(ctx, text, x, y) {
  ctx.font = '700 13px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  const w = ctx.measureText(text).width + 14;
  const bx = Math.min(BOX.w - w - 4, Math.max(4, x - w / 2));
  const by = y - 30;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.roundRect(bx, by, w, 22, 10); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x - 4, by + 22); ctx.lineTo(x, by + 29); ctx.lineTo(x + 4, by + 22); ctx.fill();
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx + w / 2, by + 11.5);
}

// s: { bodies, moods: Map, bubbles: Map(id→text), aimX, current, ready, danger, time, effects: [], shakeT }
export function drawScene(ctx, s) {
  ctx.save();
  if (s.shakeT > 0) ctx.translate(Math.sin(s.time / 25) * 6 * s.shakeT, Math.cos(s.time / 31) * 3 * s.shakeT);
  background(ctx);

  // 경계선
  ctx.save();
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = 3;
  const blink = s.danger && Math.floor(s.time / 180) % 2 === 0;
  ctx.strokeStyle = s.danger ? (blink ? '#ff2d2d' : 'rgba(255,45,45,.4)') : 'rgba(120,80,40,.45)';
  ctx.beginPath(); ctx.moveTo(10, BOX.lineY); ctx.lineTo(BOX.w - 10, BOX.lineY); ctx.stroke();
  ctx.restore();

  // 조준선 + 들고 있는 조각
  if (s.current) {
    const r = radiusOf(s.current);
    ctx.save();
    ctx.setLineDash([3, 8]);
    ctx.strokeStyle = 'rgba(60,40,20,.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.aimX, BOX.dropY + r); ctx.lineTo(s.aimX, BOX.h - 10); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = s.ready ? 1 : 0.35;
    drawPiece(ctx, s.current, s.aimX, BOX.dropY, r, 0, 'idle', s.time);
    ctx.globalAlpha = 1;
  }

  for (const b of s.bodies) {
    drawPiece(ctx, b.plugin.piece, b.position.x, b.position.y, b.plugin.r, b.angle, s.moods.get(b.plugin.id) || 'idle', s.time);
  }
  logs(ctx);
  for (const b of s.bodies) {
    const text = s.bubbles.get(b.plugin.id);
    if (text) bubble(ctx, text, b.position.x, b.position.y - b.plugin.r);
  }

  // 떠오르는 글자
  for (const e of s.effects) {
    const k = e.age / e.life;
    ctx.globalAlpha = Math.max(0, 1 - k);
    ctx.font = `900 ${e.size}px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(40,25,10,.75)';
    ctx.strokeText(e.text, e.x, e.y - k * 40);
    ctx.fillStyle = e.color;
    ctx.fillText(e.text, e.x, e.y - k * 40);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
