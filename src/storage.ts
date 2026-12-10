import { FlameId, FlameOption } from './types';

export const STORAGE_KEY = 'fogline_save_v1';

export const FLAME_OPTIONS: readonly FlameOption[] = [
  {
    id: 'amber',
    name: 'Amber Gold',
    unlockHeight: 0,
    outer: '#ff8a2b',
    mid: '#ffd166',
    core: '#fff8db',
    glow: 'rgba(255, 190, 85, 0.45)',
  },
  {
    id: 'mint',
    name: 'Verdant Mint',
    unlockHeight: 30,
    outer: '#22c58b',
    mid: '#7ff5c2',
    core: '#ecfff7',
    glow: 'rgba(72, 232, 168, 0.45)',
  },
  {
    id: 'azure',
    name: 'Azure Spark',
    unlockHeight: 70,
    outer: '#2b8cff',
    mid: '#7fd2ff',
    core: '#eefaff',
    glow: 'rgba(92, 190, 255, 0.48)',
  },
  {
    id: 'violet',
    name: 'Violet Star',
    unlockHeight: 120,
    outer: '#9b4dff',
    mid: '#e09bff',
    core: '#fdf2ff',
    glow: 'rgba(186, 118, 255, 0.48)',
  },
  {
    id: 'prismatic',
    name: 'Starlight Crown',
    unlockHeight: 200,
    outer: '#ff70c8',
    mid: '#fff099',
    core: '#ffffff',
    glow: 'rgba(255, 226, 165, 0.55)',
  },
];

export interface SaveData {
  bestHeightM: number;
  bestScore: number;
  bestSummitTimeSec: number | null;
  flameId: FlameId;
  muted: boolean;
  musicVolume: number;
  sfxVolume: number;
}

export const DEFAULT_SAVE: SaveData = {
  bestHeightM: 0,
  bestScore: 0,
  bestSummitTimeSec: null,
  flameId: 'amber',
  muted: false,
  musicVolume: 0.55,
  sfxVolume: 0.75,
};

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function getFlameOption(id: FlameId): FlameOption {
  return FLAME_OPTIONS.find((f) => f.id === id) ?? FLAME_OPTIONS[0];
}

export function isFlameUnlocked(id: FlameId, bestHeightM: number): boolean {
  const opt = getFlameOption(id);
  return bestHeightM >= opt.unlockHeight;
}

/**
 * Score formula per DESIGN.md Section 4:
 * Score = height (m) x 10 + embers (where each ember awards +10 score).
 */
export function computeScore(heightM: number, embersScore: number): number {
  const h = Number.isFinite(heightM) ? Math.max(0, Math.floor(heightM)) : 0;
  const e = Number.isFinite(embersScore) ? Math.max(0, Math.floor(embersScore)) : 0;
  return h * 10 + e;
}

function clamp01(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return Math.max(0, Math.min(1, v));
}

function nonNegNum(v: unknown, fallback: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) return fallback;
  return v;
}

function validFlameId(v: unknown, bestHeightM: number): FlameId {
  if (typeof v !== 'string') return 'amber';
  const match = FLAME_OPTIONS.find((f) => f.id === v);
  if (!match) return 'amber';
  return bestHeightM >= match.unlockHeight ? match.id : 'amber';
}

export function loadSave(storage?: StorageLike): SaveData {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return { ...DEFAULT_SAVE };

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_SAVE };
    }
    const obj = parsed as Record<string, unknown>;
    const bestHeightM = nonNegNum(obj.bestHeightM, 0);
    const bestScore = nonNegNum(obj.bestScore, 0);
    const rawSummit = obj.bestSummitTimeSec;
    const bestSummitTimeSec =
      typeof rawSummit === 'number' && Number.isFinite(rawSummit) && rawSummit > 0
        ? rawSummit
        : null;

    return {
      bestHeightM,
      bestScore,
      bestSummitTimeSec,
      flameId: validFlameId(obj.flameId, bestHeightM),
      muted: typeof obj.muted === 'boolean' ? obj.muted : DEFAULT_SAVE.muted,
      musicVolume: clamp01(obj.musicVolume, DEFAULT_SAVE.musicVolume),
      sfxVolume: clamp01(obj.sfxVolume, DEFAULT_SAVE.sfxVolume),
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function writeSave(data: SaveData, storage?: StorageLike): boolean {
  const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
