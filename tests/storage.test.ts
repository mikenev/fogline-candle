import { describe, expect, it } from 'vitest';
import {
  computeScore,
  DEFAULT_SAVE,
  loadSave,
  STORAGE_KEY,
  StorageLike,
  writeSave,
} from '../src/storage';

function makeMemoryStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
  };
}

describe('M3: Score formula & resilient localStorage persistence', () => {
  it('computes score = height x 10 + embers', () => {
    expect(computeScore(0, 0)).toBe(0);
    expect(computeScore(12.9, 30)).toBe(150);
    expect(computeScore(120, 180)).toBe(1380);
    expect(computeScore(-5, -10)).toBe(0);
  });

  it('reads and writes valid save data cleanly', () => {
    const store = makeMemoryStorage();
    const ok = writeSave(
      {
        bestHeightM: 84,
        bestScore: 1020,
        bestSummitTimeSec: null,
        flameId: 'azure',
        muted: true,
        musicVolume: 0.3,
        sfxVolume: 0.9,
      },
      store
    );
    expect(ok).toBe(true);
    const loaded = loadSave(store);
    expect(loaded.bestHeightM).toBe(84);
    expect(loaded.bestScore).toBe(1020);
    expect(loaded.flameId).toBe('azure');
    expect(loaded.muted).toBe(true);
    expect(loaded.musicVolume).toBeCloseTo(0.3, 5);
    expect(loaded.sfxVolume).toBeCloseTo(0.9, 5);
  });

  it('handles missing, corrupt, and malformed localStorage data without crashing', () => {
    // Missing
    expect(loadSave(makeMemoryStorage())).toEqual(DEFAULT_SAVE);

    // Invalid JSON
    expect(loadSave(makeMemoryStorage({ [STORAGE_KEY]: '{broken json' }))).toEqual(DEFAULT_SAVE);

    // Wrong root type
    expect(loadSave(makeMemoryStorage({ [STORAGE_KEY]: '["not","an","object"]' }))).toEqual(
      DEFAULT_SAVE
    );

    // Corrupt field types & out-of-range values
    const sanitized = loadSave(
      makeMemoryStorage({
        [STORAGE_KEY]: JSON.stringify({
          bestHeightM: -42,
          bestScore: 'NaN',
          bestSummitTimeSec: -3,
          flameId: 'prismatic', // locked because bestHeightM sanitized to 0
          muted: 'yes',
          musicVolume: 99,
          sfxVolume: -5,
        }),
      })
    );
    expect(sanitized.bestHeightM).toBe(0);
    expect(sanitized.bestScore).toBe(0);
    expect(sanitized.bestSummitTimeSec).toBeNull();
    expect(sanitized.flameId).toBe('amber');
    expect(sanitized.muted).toBe(false);
    expect(sanitized.musicVolume).toBe(1);
    expect(sanitized.sfxVolume).toBe(0);
  });

  it('survives throwing storage implementations gracefully', () => {
    const broken: StorageLike = {
      getItem: () => {
        throw new Error('SecurityError');
      },
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(loadSave(broken)).toEqual(DEFAULT_SAVE);
    expect(writeSave(DEFAULT_SAVE, broken)).toBe(false);
  });
});
