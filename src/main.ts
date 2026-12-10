import './style.css';
import {
  CAMERA_PLAYER_RATIO,
  FIXED_DT,
  INITIAL_CAMERA_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_FRAME_DT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import { createFog, stepFog } from './fog';
import { InputManager } from './input';
import { createWick, stepWickPhysics, updatePlatforms } from './physics';
import { renderM1Frame } from './renderer';
import { generateRandomSeed } from './rng';
import { TowerGenerator } from './tower';
import { SceneType } from './types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

function setupCanvasDpr(): void {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(LOGICAL_WIDTH * dpr);
  canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
setupCanvasDpr();
window.addEventListener('resize', setupCanvasDpr);

const urlParams = new URLSearchParams(window.location.search);
let currentSeed = urlParams.get('seed')?.trim() || generateRandomSeed();
let scene: SceneType = 'playing';

let tower = new TowerGenerator(currentSeed, 'endless');
let wick = createWick(WORLD_WIDTH * 0.5, 0);
let fog = createFog();
let cameraY = INITIAL_CAMERA_Y;
let prevCameraY = INITIAL_CAMERA_Y;
let heightM = 0;
let simTime = 0;

function startRun(newSeed: string): void {
  currentSeed = newSeed;
  tower = new TowerGenerator(currentSeed, 'endless');
  wick = createWick(WORLD_WIDTH * 0.5, 0);
  fog = createFog();
  cameraY = INITIAL_CAMERA_Y;
  prevCameraY = INITIAL_CAMERA_Y;
  heightM = 0;
  simTime = 0;
  scene = 'playing';
}

const input = new InputManager(canvas, {
  onFirstUserGesture: () => {},
  onPauseToggle: () => {
    if (scene === 'playing') scene = 'paused';
    else if (scene === 'paused') scene = 'playing';
  },
  onMuteToggle: () => {},
  onRetryAction: () => {
    if (scene === 'results') {
      startRun(generateRandomSeed());
    }
  },
  onTouchDetected: () => {},
  canMouseJump: () => scene === 'playing',
});

window.addEventListener('blur', () => {
  if (scene === 'playing') scene = 'paused';
});

let accumulator = 0;
let lastTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(MAX_FRAME_DT, (now - lastTime) / 1000);
  lastTime = now;

  if (scene === 'playing') {
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      prevCameraY = cameraY;
      simTime += FIXED_DT;
      const inp = input.sample();
      updatePlatforms(tower.platforms, FIXED_DT);
      stepWickPhysics(wick, inp, tower.platforms, FIXED_DT);

      if (wick.alive) {
        heightM = Math.max(heightM, wick.y);
        const targetCamY = wick.y - WORLD_HEIGHT * CAMERA_PLAYER_RATIO;
        if (targetCamY > cameraY) {
          cameraY = targetCamY;
        }
        tower.generateUpTo(cameraY + WORLD_HEIGHT + 24);
        stepFog(fog, simTime, wick.y, FIXED_DT);
        tower.pruneBelow(Math.min(cameraY, fog.y) - 6);

        if (wick.y <= fog.y) {
          wick.alive = false;
          wick.deathTimer = 0;
        }
      } else if (wick.deathTimer >= 0.65) {
        scene = 'results';
      }

      accumulator -= FIXED_DT;
    }
  }

  const alpha = scene === 'playing' ? accumulator / FIXED_DT : 1;
  renderM1Frame(
    ctx,
    {
      wick,
      platforms: tower.platforms,
      fog,
      cameraY,
      prevCameraY,
      time: simTime,
      heightM,
      seed: currentSeed,
    },
    alpha
  );

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
