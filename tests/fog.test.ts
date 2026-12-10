import { describe, expect, it } from 'vitest';
import { FOG_FLOOR_Y, FOG_START_Y } from '../src/constants';
import {
  applyLanternToFog,
  clampLanternPush,
  computeBaseFogSpeed,
  computeFogSpeed,
  createFog,
  stepFog,
} from '../src/fog';

describe('M2/M3: Fog speed formula & lantern push clamp', () => {
  it('starts 4 m below spawn', () => {
    const fog = createFog();
    expect(fog.y).toBe(FOG_START_Y);
    expect(fog.y).toBe(-4.0);
  });

  it('ramps from 0.6 m/s by +0.05 m/s per 10 s and caps at 2.0 m/s', () => {
    expect(computeBaseFogSpeed(0)).toBeCloseTo(0.6, 5);
    expect(computeBaseFogSpeed(9.9)).toBeCloseTo(0.6, 5);
    expect(computeBaseFogSpeed(10)).toBeCloseTo(0.65, 5);
    expect(computeBaseFogSpeed(20)).toBeCloseTo(0.7, 5);
    expect(computeBaseFogSpeed(100)).toBeCloseTo(1.1, 5);
    expect(computeBaseFogSpeed(280)).toBeCloseTo(2.0, 5);
    expect(computeBaseFogSpeed(600)).toBeCloseTo(2.0, 5);
  });

  it('applies 3x catch-up when fog is more than 12 m below the player', () => {
    // Exactly 12 m below -> normal speed
    expect(computeFogSpeed(0, 12, 0)).toBeCloseTo(0.6, 5);
    // Beyond 12 m below -> 3x speed
    expect(computeFogSpeed(0, 12.1, 0)).toBeCloseTo(1.8, 5);
    // At cap (2.0 m/s) -> 6.0 m/s catch-up
    expect(computeFogSpeed(300, 30, 10)).toBeCloseTo(6.0, 5);
  });

  it('lantern push drops fog by 5 m, never below spawn - 4 m (-4.0 m), and pauses 0.5 s', () => {
    expect(clampLanternPush(10)).toBeCloseTo(5.0, 5);
    expect(clampLanternPush(2)).toBeCloseTo(-3.0, 5);
    expect(clampLanternPush(0)).toBeCloseTo(FOG_FLOOR_Y, 5);
    expect(clampLanternPush(-3.5)).toBeCloseTo(FOG_FLOOR_Y, 5);
    expect(clampLanternPush(-4.0)).toBeCloseTo(FOG_FLOOR_Y, 5);

    const fog = createFog();
    fog.y = 12;
    applyLanternToFog(fog);
    expect(fog.y).toBeCloseTo(7.0, 5);
    expect(fog.pauseTimer).toBeCloseTo(0.5, 5);

    // While paused, fog does not rise
    stepFog(fog, 20, 14, 0.25);
    expect(fog.y).toBeCloseTo(7.0, 5);
    expect(fog.speed).toBe(0);
  });
});
