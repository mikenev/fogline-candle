import { describe, expect, it } from 'vitest';
import { ALL_CHUNKS, CHUNKS_BY_BAND } from '../src/chunks';
import { MAX_REACH_DX, MAX_REACH_DY, SUMMIT_HEIGHT } from '../src/constants';
import { wrappedDistX } from '../src/physics';
import { TowerGenerator } from '../src/tower';

describe('M2: Hand-authored chunks & 1,000-seed reachability', () => {
  it('contains 48 hand-authored chunks (12 per band)', () => {
    expect(ALL_CHUNKS.length).toBe(48);
    expect(CHUNKS_BY_BAND[1].length).toBe(12);
    expect(CHUNKS_BY_BAND[2].length).toBe(12);
    expect(CHUNKS_BY_BAND[3].length).toBe(12);
    expect(CHUNKS_BY_BAND[4].length).toBe(12);
  });

  it('every next platform is reachable (<= 1.9 m up, <= 3.5 m horizontal with wrap) across 1,000 seeds', () => {
    for (let s = 0; s < 1000; s++) {
      const seed = `SEED_${s.toString(36).toUpperCase()}`;
      const tower = new TowerGenerator(seed, 'endless');
      tower.generateUpTo(210);

      const plats = tower.platforms;
      expect(plats.length).toBeGreaterThan(80);
      expect(plats[0].y).toBe(0);

      for (let i = 1; i < plats.length; i++) {
        const prev = plats[i - 1];
        const curr = plats[i];
        const dy = curr.y - prev.y;
        const dx = prev.isGround ? 0 : wrappedDistX(prev.baseX, curr.baseX);

        expect(dy, `seed ${seed} plat ${i} dy=${dy}`).toBeGreaterThan(0);
        expect(dy, `seed ${seed} plat ${i} dy=${dy}`).toBeLessThanOrEqual(MAX_REACH_DY + 1e-6);
        expect(dx, `seed ${seed} plat ${i} dx=${dx}`).toBeLessThanOrEqual(MAX_REACH_DX + 1e-6);
        expect(curr.width).toBeGreaterThanOrEqual(2.0);
        expect(curr.width).toBeLessThanOrEqual(4.0);
      }
    }
  });

  it('summit mode generates a reachable path terminating cleanly at 200 m across 100 seeds', () => {
    for (let s = 0; s < 100; s++) {
      const tower = new TowerGenerator(`SUMMIT_${s}`, 'summit');
      tower.generateUpTo(220);
      const plats = tower.platforms;
      const top = plats[plats.length - 1];
      expect(top.isSummit).toBe(true);
      expect(top.y).toBe(SUMMIT_HEIGHT);

      for (let i = 1; i < plats.length; i++) {
        const prev = plats[i - 1];
        const curr = plats[i];
        const dy = curr.y - prev.y;
        const dx = prev.isGround ? 0 : wrappedDistX(prev.baseX, curr.baseX);
        expect(dy).toBeGreaterThan(0);
        expect(dy).toBeLessThanOrEqual(MAX_REACH_DY + 1e-6);
        expect(dx).toBeLessThanOrEqual(MAX_REACH_DX + 1e-6);
      }
    }
  });

  it('seeded generation is deterministic for identical seeds', () => {
    const a = new TowerGenerator('ALPHA42', 'endless');
    a.generateUpTo(150);
    const b = new TowerGenerator('ALPHA42', 'endless');
    b.generateUpTo(150);
    expect(a.platforms.map((p) => [p.type, p.x, p.y, p.width])).toEqual(
      b.platforms.map((p) => [p.type, p.x, p.y, p.width])
    );
  });
});
