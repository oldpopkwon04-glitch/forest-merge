import { LADDER, TOP_TIER } from '../animals.js';
import { pieceCanvas } from './art.js';

export function showDex(root, { save, onBack }) {
  const found = new Set(save.discovered);
  // 떨어뜨리는 작은 동물(0단계)은 처음부터 아는 친구로 취급
  found.add(LADDER[0].id);
  root.innerHTML = `
    <div class="dex">
      <h2>📖 숲 동물 도감</h2>
      <div class="dex-count">${LADDER.filter((a) => found.has(a.id)).length} / ${LADDER.length}</div>
      <div class="dex-grid"></div>
      <div class="actions" style="margin-top:16px"><button class="btn btn-primary d-back">← 돌아가기</button></div>
    </div>`;
  const grid = root.querySelector('.dex-grid');
  for (const a of LADDER) {
    const known = found.has(a.id);
    const card = document.createElement('div');
    card.className = `dex-card${known ? '' : ' locked'}${a.tier === TOP_TIER ? ' legend' : ''}`;
    card.append(pieceCanvas({ kind: 'animal', tier: a.tier }, 84, known ? 'happy' : 'idle'));
    const tier = document.createElement('div');
    tier.className = 'tier';
    tier.textContent = `${a.tier + 1}단계`;
    const name = document.createElement('div');
    name.className = 'name';
    name.textContent = known ? a.name : '???';
    card.append(tier, name);
    grid.append(card);
  }
  root.querySelector('.d-back').addEventListener('click', onBack);
}
