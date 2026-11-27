import { BOX, createWorld, spawn, onOutcome, stepWorld, settledAbove, shake, keepInside, bodies } from '../physics.js';
import { drawScene, drawPiece } from '../render.js';
import { LADDER, TOP_TIER, nextPiece, radiusOf } from '../animals.js';
import { mergePoints, createChain, chainHit, createOverflow, overflowStep, discover, TIGER_BONUS } from '../rules.js';
import { play as sfx } from '../sound.js';

const OUCH = ['아야!', '숨 막혀…', '무거워!', '살려줘~', '으악!', '비켜!!'];
const YAY = ['끼얏호!', '진화다!', '와아~', '짜잔!'];
const DROP_COOLDOWN_MS = 500;
const SHAKES = 3;

export function startGame(root, { save, onEnd, rng = Math.random }) {
  root.innerHTML = `
    <div class="hud">
      <div class="hud-box"><small>점수</small><b class="score">0</b></div>
      <div class="hud-box"><small>최고</small><b class="best"></b></div>
      <div class="hud-box hud-next"><small>다음</small><canvas class="next"></canvas></div>
    </div>
    <div class="field-wrap"><canvas class="field"></canvas><div class="banner"></div></div>
    <div class="bottom">
      <button class="btn shake-btn" type="button">🌳 숲 흔들기 <b class="shake-left">${SHAKES}</b></button>
    </div>`;
  const $ = (s) => root.querySelector(s);
  const el = {
    score: $('.score'), best: $('.best'), next: $('.next'), field: $('.field'), wrap: $('.field-wrap'),
    banner: $('.banner'), shakeBtn: $('.shake-btn'), shakeLeft: $('.shake-left'),
  };
  el.best.textContent = save.best;
  const ctx = el.field.getContext('2d');
  const nctx = el.next.getContext('2d');

  const world = createWorld();
  let current = nextPiece(rng, 0);
  let next = nextPiece(rng, 1);
  let dropCount = 0;
  let aimX = BOX.w / 2;
  let readyAt = 0;
  let score = 0;
  let chain = createChain();
  let overflow = createOverflow();
  let danger = false;
  let topTier = -1;
  let merges = 0;
  let discovered = [...save.discovered];
  const newFinds = [];
  const effects = [];
  const bubbles = new Map(); // id → {text, until}
  const bubbleCooldown = new Map();
  const happyUntil = new Map();
  let shakeLeft = SHAKES;
  let shakeT = 0;
  let paused = false;
  let over = false;
  let raf = 0;
  let last = performance.now();
  let scale = 1;
  const keys = { left: false, right: false };

  // ── 크기 ──
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = el.wrap.clientWidth;
    const h = el.wrap.clientHeight;
    scale = Math.min(w / BOX.w, h / BOX.h);
    el.field.style.width = `${BOX.w * scale}px`;
    el.field.style.height = `${BOX.h * scale}px`;
    el.field.width = Math.round(BOX.w * scale * dpr);
    el.field.height = Math.round(BOX.h * scale * dpr);
    ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
    el.next.width = 56 * dpr; el.next.height = 56 * dpr;
    el.next.style.width = '56px'; el.next.style.height = '56px';
    nctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawNext();
  }
  function drawNext() {
    nctx.clearRect(0, 0, 56, 56);
    const r = radiusOf(next);
    const k = Math.min(1, 20 / r);
    nctx.save(); nctx.translate(28, 30); nctx.scale(k, k);
    drawPiece(nctx, next, 0, 0, r);
    nctx.restore();
  }

  // ── 효과 ──
  function float(text, x, y, color = '#fff', size = 20, life = 900) {
    effects.push({ text, x, y, color, size, life, age: 0 });
  }
  function banner(text, cls = '') {
    el.banner.className = 'banner';
    void el.banner.offsetWidth;
    el.banner.textContent = text;
    el.banner.classList.add('show');
    if (cls) el.banner.classList.add(cls);
  }
  function say(id, text, ms = 1100) {
    bubbles.set(id, { text, until: world.time + ms });
  }

  // ── 합체 결과 ──
  onOutcome(world, (info) => {
    const { outcome } = info;
    if (outcome.type === 'merge' || outcome.type === 'owlUpgrade') {
      const r = chainHit(chain, world.time);
      chain = r.chain;
      const pts = mergePoints(outcome.tier, r.mult);
      score += pts;
      merges++;
      topTier = Math.max(topTier, outcome.tier);
      float(`+${pts}`, info.x, info.y, r.mult >= 2 ? '#ffd24a' : '#fff', 18 + Math.min(14, r.mult * 3));
      if (info.created) {
        happyUntil.set(info.created.plugin.id, world.time + 700);
        if (rng() < 0.45) say(info.created.plugin.id, YAY[Math.floor(rng() * YAY.length)], 800);
      }
      const d = discover(discovered, outcome.tier);
      if (d.isNew) {
        discovered = d.discovered;
        newFinds.push(outcome.tier);
        float(`NEW! ${LADDER[outcome.tier].name}`, info.x, info.y - 28, '#7dffb0', 16, 1400);
      }
      if (outcome.type === 'owlUpgrade') { banner('🦉 부엉이 마법! 한 단계 진화!', 'good'); sfx('nearMiss'); }
      else sfx(r.mult >= 3 ? 'fever' : 'combo');
      if (r.mult >= 2) banner(`연쇄 x${r.mult}!!`, r.mult >= 4 ? 'mega' : 'good');
      if (outcome.tier === TOP_TIER) {
        banner('🐯 백두산 호랑이 등장!!', 'mega');
        sfx('legend');
        root.classList.add('gold');
        setTimeout(() => root.classList.remove('gold'), 1500);
      }
    } else if (outcome.type === 'tigerClear') {
      score += TIGER_BONUS;
      float(`+${TIGER_BONUS}`, info.x, info.y, '#ffd24a', 30, 1500);
      banner(`🌲 숲이 평화로워졌다! +${TIGER_BONUS}`, 'mega');
      sfx('legend');
    } else if (outcome.type === 'shrink') {
      float('🍄 작아졌다!', info.x, info.y, '#ff9aa8', 16, 1100);
      if (info.created) say(info.created.plugin.id, '으앙 쪼그라들었어', 1200);
      sfx('warning');
    }
  });

  // ── 조작 ──
  function clampAim(x) {
    const r = radiusOf(current);
    return Math.min(BOX.w - 10 - r, Math.max(10 + r, x));
  }
  function toLogicalX(clientX) {
    const rect = el.field.getBoundingClientRect();
    return (clientX - rect.left) / scale;
  }
  function drop() {
    if (over || paused || world.time < readyAt) return;
    aimX = clampAim(aimX);
    spawn(world, current, aimX, BOX.dropY);
    dropCount++;
    current = next;
    next = nextPiece(rng, dropCount + 1);
    readyAt = world.time + DROP_COOLDOWN_MS;
    aimX = clampAim(aimX);
    drawNext();
    sfx('tick');
  }
  let aiming = false;
  el.field.addEventListener('pointerdown', (e) => { e.preventDefault(); aiming = true; aimX = clampAim(toLogicalX(e.clientX)); });
  el.field.addEventListener('pointermove', (e) => { if (aiming || e.pointerType === 'mouse') aimX = clampAim(toLogicalX(e.clientX)); });
  el.field.addEventListener('pointerup', (e) => { if (aiming) { aimX = clampAim(toLogicalX(e.clientX)); drop(); } aiming = false; });
  el.field.addEventListener('pointercancel', () => { aiming = false; });
  el.field.addEventListener('contextmenu', (e) => e.preventDefault());

  function doShake() {
    if (over || paused || shakeLeft <= 0) return;
    shakeLeft--;
    el.shakeLeft.textContent = shakeLeft;
    el.shakeBtn.disabled = shakeLeft <= 0;
    shake(world, rng);
    shakeT = 1;
    navigator.vibrate?.(120);
    sfx('event');
    for (const b of bodies(world)) if (rng() < 0.25) say(b.plugin.id, '으아아', 700);
  }
  el.shakeBtn.addEventListener('click', doShake);

  const onKeyDown = (e) => {
    if (e.code === 'ArrowLeft') keys.left = true;
    else if (e.code === 'ArrowRight') keys.right = true;
    else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) drop(); }
    else if (e.code === 'KeyS' && !e.repeat) doShake();
  };
  const onKeyUp = (e) => {
    if (e.code === 'ArrowLeft') keys.left = false;
    if (e.code === 'ArrowRight') keys.right = false;
  };
  const onVis = () => {
    paused = document.hidden;
    last = performance.now();
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVis);

  // ── 표정 ──
  function computeMoods(all) {
    const moods = new Map();
    for (const b of all) {
      const id = b.plugin.id;
      if ((happyUntil.get(id) || 0) > world.time) moods.set(id, 'happy');
      else if (b.speed > 4 && world.time - b.plugin.bornAt < 1500) moods.set(id, 'falling');
    }
    for (const p of world.engine.pairs.list) {
      if (!p.isActive) continue;
      const A = p.bodyA; const B = p.bodyB;
      if (A.isStatic || B.isStatic) continue;
      const [up, low] = A.position.y < B.position.y ? [A, B] : [B, A];
      if (up.plugin.r > low.plugin.r * 1.05 && up.position.y < low.position.y - low.plugin.r * 0.2) {
        const id = low.plugin.id;
        if (moods.get(id) !== 'happy') moods.set(id, 'squished');
      }
    }
    for (const [id, m] of moods) {
      if (m !== 'squished') continue;
      const cd = bubbleCooldown.get(id) || 0;
      if (world.time > cd && rng() < 0.015) {
        say(id, OUCH[Math.floor(rng() * OUCH.length)]);
        bubbleCooldown.set(id, world.time + 3000);
      }
    }
    return moods;
  }

  // ── 루프 ──
  function frame(now) {
    if (over) return;
    const dt = Math.max(0, Math.min(100, now - last));
    last = now;
    if (!paused) {
      if (keys.left) aimX = clampAim(aimX - 0.35 * dt);
      if (keys.right) aimX = clampAim(aimX + 0.35 * dt);
      const worldDt = stepWorld(world, dt);
      keepInside(world);
      const o = overflowStep(overflow, worldDt, settledAbove(world));
      overflow = o.state;
      danger = o.danger;
      shakeT = Math.max(0, shakeT - dt / 500);
      for (const e of effects) e.age += dt;
      for (let i = effects.length - 1; i >= 0; i--) if (effects[i].age >= effects[i].life) effects.splice(i, 1);
      for (const [id, b] of bubbles) if (b.until < world.time) bubbles.delete(id);
      el.score.textContent = score;
      if (o.over) return end();
    }
    const all = bodies(world);
    const bubbleText = new Map([...bubbles].map(([id, b]) => [id, b.text]));
    drawScene(ctx, {
      bodies: all, moods: computeMoods(all), bubbles: bubbleText, aimX, current, ready: world.time >= readyAt,
      danger, time: world.time, effects, shakeT,
    });
    raf = requestAnimationFrame(frame);
  }

  function cleanup() {
    cancelAnimationFrame(raf);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('resize', resize);
    document.removeEventListener('visibilitychange', onVis);
  }

  function end() {
    over = true;
    cleanup();
    sfx('caught');
    navigator.vibrate?.(250);
    banner('😵 숲이 넘쳤다!', 'bad');
    setTimeout(() => onEnd({ score, topTier, merges, discovered, newFinds }), 1300);
  }

  resize();
  raf = requestAnimationFrame(frame);
  return {
    stop: () => { over = true; cleanup(); },
    // 테스트/디버그용
    debug: { world, spawn: (piece, x, y) => spawn(world, piece, x, y), get score() { return score; }, drop, setAim: (x) => { aimX = clampAim(x); } },
  };
}
