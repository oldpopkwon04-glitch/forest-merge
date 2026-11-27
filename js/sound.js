// 외부 파일 없이 Web Audio로 짧은 효과음을 합성한다.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, start, dur, { type = 'square', vol = 0.12, slide = 0 } = {}) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime + start;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

const SOUNDS = {
  tick: () => tone(880, 0, 0.05, { vol: 0.05 }),
  combo: () => { tone(660, 0, 0.08); tone(990, 0.07, 0.1); },
  nearMiss: () => { tone(500, 0, 0.1, { type: 'triangle' }); tone(750, 0.08, 0.1, { type: 'triangle' }); tone(1200, 0.16, 0.25, { type: 'triangle' }); },
  warning: () => tone(180, 0, 0.18, { type: 'sawtooth', vol: 0.08, slide: -60 }),
  caught: () => { tone(900, 0, 0.15, { type: 'sawtooth' }); tone(600, 0.15, 0.15, { type: 'sawtooth' }); tone(300, 0.3, 0.5, { type: 'sawtooth', slide: -200 }); },
  fever: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.06, 0.12)),
  event: () => { tone(440, 0, 0.1, { type: 'triangle' }); tone(880, 0.1, 0.2, { type: 'triangle' }); },
  legend: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, i * 0.09, 0.3, { type: 'triangle', vol: 0.1 })),
  end: () => { tone(784, 0, 0.12); tone(1047, 0.12, 0.3); },
};

export function play(name) {
  if (muted) return;
  try { SOUNDS[name]?.(); } catch { /* 소리는 실패해도 게임은 계속 */ }
}

export const sound = { play };
