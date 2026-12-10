import {
  FOG_BASE_SPEED,
  FOG_CATCHUP_GAP,
  FOG_CATCHUP_MULT,
  FOG_FLOOR_Y,
  FOG_MAX_SPEED,
  FOG_NEAR_WARN_GAP,
  FOG_RAMP_PER_10S,
  FOG_START_Y,
  LANTERN_PAUSE_S,
  LANTERN_PUSH_M,
} from './constants';

export interface FogState {
  y: number;
  prevY: number;
  speed: number;
  pauseTimer: number;
  nearIntensity: number; // 0..1 when within 3 m of Wick
}

export function createFog(): FogState {
  return {
    y: FOG_START_Y,
    prevY: FOG_START_Y,
    speed: FOG_BASE_SPEED,
    pauseTimer: 0,
    nearIntensity: 0,
  };
}

/**
 * Pure fog speed formula per DESIGN.md Section 4:
 * - Starts at 0.6 m/s
 * - +0.05 m/s every 10 s
 * - Capped at 2.0 m/s
 * - 3x catch-up if fog is > 12 m below the player
 * - 0 while lantern pause timer is active
 */
export function computeBaseFogSpeed(elapsedSec: number): number {
  const steps = Math.max(0, Math.floor(elapsedSec / 10));
  return Math.min(FOG_MAX_SPEED, Number((FOG_BASE_SPEED + steps * FOG_RAMP_PER_10S).toFixed(4)));
}

export function computeFogSpeed(
  elapsedSec: number,
  playerY: number,
  fogY: number,
  pauseTimer = 0
): number {
  if (pauseTimer > 0) return 0;
  const base = computeBaseFogSpeed(elapsedSec);
  if (playerY - fogY > FOG_CATCHUP_GAP) {
    return base * FOG_CATCHUP_MULT;
  }
  return base;
}

/** Lantern push clamp: pushes fog down 5 m, never below spawn level - 4 m (-4.0 m). */
export function clampLanternPush(fogY: number): number {
  return Math.max(FOG_FLOOR_Y, fogY - LANTERN_PUSH_M);
}

export function applyLanternToFog(fog: FogState): void {
  fog.y = clampLanternPush(fog.y);
  fog.prevY = Math.min(fog.prevY, fog.y);
  fog.pauseTimer = Math.min(1.5, fog.pauseTimer + LANTERN_PAUSE_S);
}

export function stepFog(fog: FogState, elapsedSec: number, playerY: number, dt: number): void {
  fog.prevY = fog.y;

  if (fog.pauseTimer > 0) {
    fog.pauseTimer = Math.max(0, fog.pauseTimer - dt);
    fog.speed = 0;
  } else {
    const speed = computeFogSpeed(elapsedSec, playerY, fog.y, 0);
    fog.speed = speed;
    fog.y += speed * dt;
  }

  const gap = playerY - fog.y;
  if (gap <= FOG_NEAR_WARN_GAP) {
    fog.nearIntensity = Math.max(0, Math.min(1, 1 - gap / FOG_NEAR_WARN_GAP));
  } else {
    fog.nearIntensity = 0;
  }
}
