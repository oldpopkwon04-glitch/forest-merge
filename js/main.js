import { LADDER } from './animals.js';
import { loadSave, saveSave } from './storage.js';
import { setMuted } from './sound.js';
import { SUPABASE } from './supabase-config.js';
import { createLeaderboard } from './leaderboard.js';
import { startGame } from './ui/game.js';
import { showResult } from './ui/result.js';
import { showDex } from './ui/dex.js';
import { showBoard, mountSubmit } from './ui/board.js';
import { drawPiece } from './render.js';
import { radiusOf } from './animals.js';

const lb = createLeaderboard(SUPABASE);
const screens = {};
document.querySelectorAll('.screen').forEach((s) => { screens[s.id.replace('screen-', '')] = s; });

function show(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('active', key === name);
  screens[name].scrollTop = 0;
}

let save = loadSave();
const getSave = () => save;
const setSave = (s) => { save = s; saveSave(s); };
let current = null;
let back = 'intro';

function play() {
  current?.stop();
  show('game');
  current = startGame(screens.game, {
    save,
    onEnd: (result) => {
      current = null;
      const isRecord = result.score > save.best;
      setSave({ ...save, best: Math.max(save.best, result.score), discovered: result.discovered, gamesPlayed: save.gamesPlayed + 1 });
      openResult(result, isRecord);
    },
  });
  window.__game = current; // 디버그용
}

function openResult(result, isRecord) {
  show('result');
  back = 'result';
  showResult(screens.result, result, {
    isRecord,
    boardEnabled: lb.enabled,
    onRetry: play,
    onDex: openDex,
    onBoard: openBoard,
    slot: (div) => {
      if (lb.enabled && result.score > 0) {
        const top = result.topTier >= 0 ? LADDER[result.topTier].name : null;
        mountSubmit(div, { lb, getSave, setSave, onBoard: openBoard }, { score: result.score, top_animal: top });
      }
    },
  });
}

function openDex() {
  const from = back;
  show('dex');
  showDex(screens.dex, { save, onBack: () => show(from) });
}

function openBoard() {
  const from = back;
  show('board');
  showBoard(screens.board, { lb, getSave, setSave, onBack: () => show(from), onPlay: play });
}

// ── 인트로 그림 ──
function introArt() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const art = document.getElementById('intro-art');
  art.width = 220 * dpr; art.height = 120 * dpr;
  const a = art.getContext('2d');
  a.setTransform(dpr, 0, 0, dpr, 0, 0);
  const pile = [[5, 110, 72, 'happy'], [2, 50, 92, 'squished'], [8, 160, 60, 'idle'], [1, 82, 40, 'falling']];
  for (const [tier, x, y, mood] of pile) {
    const r = radiusOf({ kind: 'animal', tier }) * (tier === 8 ? 0.62 : 0.85);
    drawPiece(a, { kind: 'animal', tier }, x, y, r, 0, mood);
  }
  const lad = document.getElementById('intro-ladder');
  const w = lad.clientWidth || 340;
  lad.width = w * dpr; lad.height = 44 * dpr;
  const l = lad.getContext('2d');
  l.setTransform(dpr, 0, 0, dpr, 0, 0);
  const step = w / LADDER.length;
  LADDER.forEach((an, i) => {
    const r = Math.min(step * 0.36, 7 + i * 1.3);
    drawPiece(l, { kind: 'animal', tier: i }, step * (i + 0.5), 26, r, 0, i === LADDER.length - 1 ? 'happy' : 'idle');
  });
}

document.getElementById('btn-start').addEventListener('click', play);
document.getElementById('btn-intro-dex').addEventListener('click', () => { back = 'intro'; openDex(); });
const introBoard = document.getElementById('btn-intro-board');
introBoard.hidden = !lb.enabled;
introBoard.addEventListener('click', () => { back = 'intro'; openBoard(); });

const muteBtn = document.getElementById('btn-mute');
const syncMute = () => { setMuted(save.muted); muteBtn.textContent = save.muted ? '🔇' : '🔊'; };
muteBtn.addEventListener('click', () => { setSave({ ...save, muted: !save.muted }); syncMute(); });
syncMute();

show('intro');
introArt();
