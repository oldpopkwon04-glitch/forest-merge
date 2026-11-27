// Matter.js는 이 파일에서만 다룬다. 전역 Matter (vendor/matter.min.js)
import { radiusOf } from './animals.js';
import { collide } from './rules.js';

export const BOX = { w: 360, h: 640, lineY: 150, dropY: 72, wall: 80 };
const STEP = 1000 / 60;

export function createWorld() {
  const { Engine, Bodies, Composite, Events } = Matter;
  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 });
  engine.gravity.y = 1.1;
  const { w, h, wall } = BOX;
  const opts = { isStatic: true, friction: 0.4, restitution: 0.1, label: 'wall' };
  Composite.add(engine.world, [
    Bodies.rectangle(w / 2, h + wall / 2, w + wall * 2, wall, opts), // 바닥
    Bodies.rectangle(-wall / 2, h / 2 - h, wall, h * 3, opts), // 왼벽 (위로 높게 — 흔들어도 안 빠짐)
    Bodies.rectangle(w + wall / 2, h / 2 - h, wall, h * 3, opts), // 오른벽
  ]);

  const world = { engine, time: 0, acc: 0, nextId: 1, queue: [], handlers: [] };

  Events.on(engine, 'collisionStart', (ev) => {
    for (const pair of ev.pairs) {
      const a = pair.bodyA;
      const b = pair.bodyB;
      if (a.isStatic || b.isStatic) continue;
      if (a.plugin.removing || b.plugin.removing) continue;
      const outcome = collide(a.plugin.piece, b.plugin.piece);
      if (outcome.type === 'none') continue;
      a.plugin.removing = true; // 한 몸체는 한 스텝에 한 번만 쓰인다
      b.plugin.removing = true;
      world.queue.push({ outcome, a, b });
    }
  });
  return world;
}

export function bodies(world) {
  return Matter.Composite.allBodies(world.engine.world).filter((b) => !b.isStatic);
}

export function spawn(world, piece, x, y, { vx = 0, vy = 0 } = {}) {
  const r = radiusOf(piece);
  const body = Matter.Bodies.circle(x, y, r, {
    restitution: 0.15,
    friction: 0.3,
    frictionStatic: 0.5,
    frictionAir: 0.012,
    density: 0.0012,
  });
  body.plugin = { piece, bornAt: world.time, id: world.nextId++, r };
  if (vx || vy) Matter.Body.setVelocity(body, { x: vx, y: vy });
  Matter.Composite.add(world.engine.world, body);
  return body;
}

function remove(world, body) {
  Matter.Composite.remove(world.engine.world, body);
}

export function onOutcome(world, handler) {
  world.handlers.push(handler);
}

function applyQueue(world) {
  const q = world.queue;
  world.queue = [];
  for (const { outcome, a, b } of q) {
    const x = (a.position.x + b.position.x) / 2;
    const y = (a.position.y + b.position.y) / 2;
    const info = { outcome, x, y, created: null, time: world.time, from: [a.plugin.piece, b.plugin.piece] };
    if (outcome.type === 'merge') {
      remove(world, a); remove(world, b);
      const vy = Math.min(a.velocity.y, b.velocity.y, 0);
      info.created = spawn(world, { kind: 'animal', tier: outcome.tier }, x, y, { vy });
    } else if (outcome.type === 'tigerClear') {
      remove(world, a); remove(world, b);
    } else if (outcome.type === 'owlUpgrade') {
      const animal = a.plugin.piece.kind === 'animal' ? a : b;
      const ax = animal.position.x;
      const ay = animal.position.y;
      remove(world, a); remove(world, b);
      info.x = ax; info.y = ay;
      info.created = spawn(world, { kind: 'animal', tier: outcome.tier }, ax, ay);
    } else if (outcome.type === 'shrink') {
      const animal = a.plugin.piece.kind === 'animal' ? a : b;
      const ax = animal.position.x;
      const ay = animal.position.y;
      remove(world, a); remove(world, b);
      info.x = ax; info.y = ay;
      if (outcome.tier !== null) info.created = spawn(world, { kind: 'animal', tier: outcome.tier }, ax, ay);
    }
    for (const h of world.handlers) h(info);
  }
}

// 고정 스텝으로 진행. 반환: 실제로 진행한 월드 시간(ms)
export function stepWorld(world, dtMs) {
  world.acc = Math.min(world.acc + dtMs, STEP * 5);
  let n = 0;
  while (world.acc >= STEP) {
    Matter.Engine.update(world.engine, STEP);
    world.time += STEP;
    world.acc -= STEP;
    applyQueue(world);
    n++;
  }
  return n * STEP;
}

// 떨어진 지 1초 넘은 동물 중 윗변이 경계선 위에 있는 게 있나
export function settledAbove(world, lineY = BOX.lineY) {
  if (world.time < (world.shakeUntil || 0)) return false; // 흔든 직후엔 튀어오른 걸 넘친 걸로 안 셈
  return bodies(world).some((b) => world.time - b.plugin.bornAt > 1000 && b.position.y - b.plugin.r < lineY && Math.abs(b.velocity.y) < 3);
}

export const SHAKE_GRACE_MS = 1400;

export function shake(world, rng = Math.random) {
  world.shakeUntil = world.time + SHAKE_GRACE_MS;
  for (const b of bodies(world)) {
    Matter.Body.setVelocity(b, { x: b.velocity.x + (rng() - 0.5) * 7, y: b.velocity.y - 5 - rng() * 4 });
    Matter.Body.setAngularVelocity(b, (rng() - 0.5) * 0.3);
  }
}

// 상자 밖으로 새어 나간 몸체를 안으로 되돌림 (안전장치)
export function keepInside(world) {
  for (const b of bodies(world)) {
    const r = b.plugin.r;
    if (b.position.x < r - 6 || b.position.x > BOX.w - r + 6 || b.position.y > BOX.h - r + 6) {
      Matter.Body.setPosition(b, {
        x: Math.min(BOX.w - r, Math.max(r, b.position.x)),
        y: Math.min(BOX.h - r, b.position.y),
      });
    }
  }
}
