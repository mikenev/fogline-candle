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
import { InputManager } from './input';
import { createWick, stepWickPhysics, updatePlatforms } from './physics';
import { renderM1Frame } from './renderer';
import { Platform } from './types';

function makeTestTower(): Platform[] {
  const platforms: Platform[] = [
    {
      id: 0,
      type: 'stone',
      x: WORLD_WIDTH * 0.5,
      y: 0,
      prevX: WORLD_WIDTH * 0.5,
      prevY: 0,
      width: WORLD_WIDTH,
      baseX: WORLD_WIDTH * 0.5,
      moveDir: 1,
      moveRange: 0,
      moveSpeed: 0,
      triggered: false,
      timer: 0,
      falling: false,
      vy: 0,
      gone: false,
      bounceAnim: 0,
      isGround: true,
    },
  ];
  const layout = [
    { x: 2.5, y: 1.4, w: 3.2 },
    { x: 6.0, y: 2.8, w: 3.0 },
    { x: 9.2, y: 4.2, w: 3.0 },
    { x: 1.0, y: 5.6, w: 3.0 },
    { x: 4.2, y: 7.0, w: 2.8 },
    { x: 7.5, y: 8.5, w: 2.8 },
    { x: 10.2, y: 10.0, w: 2.8 },
  ];
  layout.forEach((p, idx) => {
    platforms.push({
      id: idx + 1,
      type: 'stone',
      x: p.x,
      y: p.y,
      prevX: p.x,
      prevY: p.y,
      width: p.w,
      baseX: p.x,
      moveDir: 1,
      moveRange: 0,
      moveSpeed: 0,
      triggered: false,
      timer: 0,
      falling: false,
      vy: 0,
      gone: false,
      bounceAnim: 0,
    });
  });
  return platforms;
}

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

let wick = createWick(WORLD_WIDTH * 0.5, 0);
let platforms = makeTestTower();
let cameraY = INITIAL_CAMERA_Y;
let prevCameraY = INITIAL_CAMERA_Y;
let heightM = 0;
let simTime = 0;
let paused = false;

const input = new InputManager(canvas, {
  onFirstUserGesture: () => {},
  onPauseToggle: () => {
    paused = !paused;
  },
  onMuteToggle: () => {},
  onRetryAction: () => {},
  onTouchDetected: () => {},
  canMouseJump: () => !paused,
});

window.addEventListener('blur', () => {
  paused = true;
});

let accumulator = 0;
let lastTime = performance.now();

function frame(now: number): void {
  const dt = Math.min(MAX_FRAME_DT, (now - lastTime) / 1000);
  lastTime = now;

  if (!paused) {
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      prevCameraY = cameraY;
      simTime += FIXED_DT;
      const inp = input.sample();
      updatePlatforms(platforms, FIXED_DT);
      stepWickPhysics(wick, inp, platforms, FIXED_DT);
      heightM = Math.max(heightM, wick.y);
      const targetCamY = wick.y - WORLD_HEIGHT * CAMERA_PLAYER_RATIO;
      if (targetCamY > cameraY) {
        cameraY = targetCamY;
      }
      accumulator -= FIXED_DT;
    }
  }

  const alpha = paused ? 1 : accumulator / FIXED_DT;
  renderM1Frame(
    ctx,
    { wick, platforms, cameraY, prevCameraY, time: simTime, heightM },
    alpha
  );

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
