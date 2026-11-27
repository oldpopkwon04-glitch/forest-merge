import { LADDER, TOP_TIER } from '../animals.js';
import { pieceCanvas } from './art.js';

// result: {score, topTier, merges, newFinds}; opts: {isRecord, onRetry, onDex, onBoard, boardEnabled, slot}
export function showResult(root, result, opts) {
  const top = result.topTier >= 0 ? LADDER[result.topTier] : null;
  const legend = result.topTier === TOP_TIER;
  root.innerHTML = `
    <div class="result ${legend ? 'legend' : ''}">
      <div>😵 숲이 넘쳤다!</div>
      <div class="big">${result.score}<small>점</small></div>
      ${opts.isRecord ? '<div class="record">🎉 최고 기록 갱신!</div>' : ''}
      <div class="top-wrap"></div>
      <div class="stats">최고 동물: <b>${top ? top.name : '없음'}</b> · 합체 ${result.merges}번</div>
      ${result.newFinds.length ? '<div>📖 새로 만난 친구</div><div class="new-finds"></div>' : ''}
      <div class="slot"></div>
      <div class="actions">
        <button class="btn btn-primary btn-big r-retry">🔁 다시 하기</button>
        <button class="btn share-btn r-share">📣 내 점수 깨봐 (공유)</button>
        <button class="btn r-board" ${opts.boardEnabled ? '' : 'hidden'}>🏆 순위표</button>
        <button class="btn r-dex">📖 도감</button>
      </div>
    </div>`;
  if (top) root.querySelector('.top-wrap').append(Object.assign(pieceCanvas({ kind: 'animal', tier: top.tier }, 120, 'happy'), { className: 'top-animal' }));
  const nf = root.querySelector('.new-finds');
  if (nf) for (const t of result.newFinds) nf.append(pieceCanvas({ kind: 'animal', tier: t }, 52, 'happy'));

  root.querySelector('.r-retry').addEventListener('click', opts.onRetry);
  root.querySelector('.r-dex').addEventListener('click', opts.onDex);
  root.querySelector('.r-board').addEventListener('click', () => opts.onBoard?.());
  root.querySelector('.r-share').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const url = location.href.split('?')[0].split('#')[0];
    const text = `🌲 숲속 동물 합치기 ${result.score}점 (최고: ${top ? top.name : '없음'}) 깨봐 👉 ${url}`;
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      btn.textContent = '✅ 복사됨! 단톡에 붙여넣기';
    } catch {
      btn.textContent = '공유 취소됨';
    }
  });
  opts.slot?.(root.querySelector('.slot'));
}
