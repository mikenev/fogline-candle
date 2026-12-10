import { BandId, GameMode, PickupType, RunResult, SceneType } from './types';

export interface FoglineQaState {
  scene: SceneType;
  seed: string;
  heightM: number;
  bestHeightM: number;
  score: number;
  embers: number;
  emberCount: number;
  fogHeightM: number;
  fogSpeed: number;
  band: BandId;
  paused: boolean;
  result: RunResult;
  mode: GameMode;
  elapsedSec: number;
  wick: {
    x: number;
    y: number;
    vy: number;
    onGround: boolean;
  };
}

export interface FoglineQaHook {
  getState(): FoglineQaState;
  setHeight(m: number): void;
  setFogGap(m: number): void;
  addLanternEffect(): void;
  spawnPickup(type: PickupType): void;
  godMode(enabled: boolean): void;
  setTimeScale(n: number): void;
  endRun(): void;
  setSeed(seed: string): void;
}

declare global {
  interface Window {
    __fogline?: FoglineQaHook;
  }
}

export function installQaHookIfEnabled(hook: FoglineQaHook): boolean {
  const params = new URLSearchParams(window.location.search);
  if (!params.has('qa')) {
    return false;
  }
  window.__fogline = hook;
  return true;
}
