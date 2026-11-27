const KEY = 'forest.save';

export const DEFAULT_SAVE = Object.freeze({
  nickname: null,
  best: 0,
  discovered: [],
  muted: false,
  gamesPlayed: 0,
});

const fresh = () => ({ ...DEFAULT_SAVE, discovered: [] });

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return fresh();
    const data = JSON.parse(raw);
    return { ...fresh(), ...data, discovered: Array.isArray(data.discovered) ? [...data.discovered] : [] };
  } catch {
    return fresh();
  }
}

export function saveSave(save, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(save));
  } catch {
    // 저장 불가(시크릿 모드 등) — 무시
  }
}
