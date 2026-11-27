import { cleanNickname, rivalryMessage } from '../leaderboard.js';

const MEDALS = ['🥇', '🥈', '🥉'];

// ctx: { lb, getSave, setSave, onBack, onPlay }
export function showBoard(root, ctx, { period = 'today' } = {}) {
  root.innerHTML = `
    <div class="board">
      <h2>🏆 순위표</h2>
      <div class="tabs">
        <button class="tab" data-p="today">오늘의 순위</button>
        <button class="tab" data-p="all">명예의 전당</button>
      </div>
      <p class="board-sub"></p>
      <ol class="board-list"><li class="muted">불러오는 중…</li></ol>
      <div class="board-me"></div>
      <div class="actions">
        <button class="btn btn-primary btn-big b-play">🔁 다시 하기</button>
        <button class="btn b-back">← 돌아가기</button>
      </div>
    </div>`;
  const $ = (s) => root.querySelector(s);
  root.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('on', t.dataset.p === period);
    t.addEventListener('click', () => showBoard(root, ctx, { period: t.dataset.p }));
  });
  $('.board-sub').textContent = period === 'today' ? '매일 자정(한국 시간)에 초기화돼요' : '역대 최고 기록';
  $('.b-back').addEventListener('click', ctx.onBack);
  $('.b-play').addEventListener('click', ctx.onPlay);

  const me = ctx.getSave().nickname;
  ctx.lb.top({ period }).then((rows) => {
    const list = $('.board-list');
    list.innerHTML = '';
    if (rows.length === 0) {
      const li = document.createElement('li');
      li.className = 'muted';
      li.textContent = '아직 아무도 없어요. 첫 1등을 노려봐! 👑';
      list.append(li);
    }
    rows.forEach((r, i) => {
      const li = document.createElement('li');
      if (r.nickname === me) li.classList.add('me');
      const rank = document.createElement('span');
      rank.className = 'rank';
      rank.textContent = MEDALS[i] || `${i + 1}`;
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = r.nickname;
      const tool = document.createElement('span');
      tool.className = 'tool';
      tool.textContent = r.top_animal ? `최고: ${r.top_animal}` : '';
      const score = document.createElement('span');
      score.className = 'pts';
      score.textContent = `${r.score}점`;
      li.append(rank, name, tool, score);
      list.append(li);
    });
  }).catch(() => {
    $('.board-list').innerHTML = '<li class="muted">순위표 연결 실패 😢 (게임은 그대로 할 수 있어요)</li>';
  });
}

// 결과 화면 안에 들어가는 "순위 등록" 블록. 닉네임이 있으면 자동 등록.
// ctx: { lb, getSave, setSave, onBoard }
export function mountSubmit(div, ctx, { score, top_animal }) {
  const box = document.createElement('div');
  box.className = 'submit-box';
  div.append(box);

  const status = (text, cls = '') => {
    box.innerHTML = '';
    const p = document.createElement('div');
    p.className = `submit-status ${cls}`;
    p.textContent = text;
    box.append(p);
    return p;
  };

  async function submitAs(nickname) {
    status('📡 순위 등록 중…');
    try {
      const before = await ctx.lb.top({ period: 'today', limit: 1000 });
      const prevIdx = before.findIndex((r) => r.nickname === nickname);
      const prevBest = prevIdx >= 0 ? before[prevIdx].score : -1;
      await ctx.lb.submit({ nickname, score, top_animal });
      const after = await ctx.lb.top({ period: 'today', limit: 1000 });
      const newIdx = after.findIndex((r) => r.nickname === nickname);
      const myBest = Math.max(prevBest, score);
      box.innerHTML = '';
      const line1 = document.createElement('div');
      line1.className = 'submit-status good';
      if (score > prevBest && prevIdx >= 0 && newIdx < prevIdx) line1.textContent = `오늘 ${prevIdx + 1}위 → ${newIdx + 1}위 ⬆`;
      else if (score > prevBest) line1.textContent = `오늘 ${newIdx + 1}위 등극!`;
      else line1.textContent = `오늘 최고 ${prevBest}점 (${newIdx + 1}위) — 이번 판은 기록 경신 실패`;
      const line2 = document.createElement('div');
      line2.className = 'submit-rival';
      line2.textContent = rivalryMessage(myBest, after, nickname);
      const view = document.createElement('button');
      view.className = 'btn';
      view.textContent = '🏆 순위표 보기';
      view.addEventListener('click', ctx.onBoard);
      box.append(line1, line2, view);
    } catch {
      status('순위표 연결 실패 😢', 'bad');
    }
  }

  function askNickname() {
    box.innerHTML = '';
    const label = document.createElement('div');
    label.className = 'submit-status';
    label.textContent = '🏆 순위표에 올릴 닉네임 (최대 12자)';
    const input = document.createElement('input');
    input.className = 'nick-input';
    input.maxLength = 12;
    input.placeholder = '예: 다람쥐대장';
    const btn = document.createElement('button');
    btn.className = 'btn btn-primary';
    btn.textContent = '등록';
    const go = () => {
      const nick = cleanNickname(input.value);
      if (!nick) { label.textContent = '1~12자로 입력해줘!'; return; }
      ctx.setSave({ ...ctx.getSave(), nickname: nick });
      submitAs(nick);
    };
    btn.addEventListener('click', go);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    box.append(label, input, btn);
  }

  const nick = ctx.getSave().nickname;
  if (nick) submitAs(nick);
  else askNickname();
}
