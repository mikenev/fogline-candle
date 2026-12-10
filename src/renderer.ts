import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PLATFORM_THICKNESS,
  PX_PER_METER,
  WORLD_WIDTH,
} from './constants';
import { lerpWrapX } from './physics';
import { FlameOption, Platform, WickState } from './types';

export const DEFAULT_FLAME: FlameOption = {
  id: 'amber',
  name: 'Amber Gold',
  unlockHeight: 0,
  outer: '#ff8a2b',
  mid: '#ffd166',
  core: '#fff8db',
  glow: 'rgba(255, 190, 85, 0.45)',
};

export interface RenderContextData {
  wick: WickState;
  platforms: Platform[];
  cameraY: number;
  prevCameraY: number;
  time: number;
  heightM: number;
  flame?: FlameOption;
}

export function worldToScreenY(worldY: number, camY: number): number {
  return LOGICAL_HEIGHT - (worldY - camY) * PX_PER_METER;
}

export function renderM1Frame(
  ctx: CanvasRenderingContext2D,
  data: RenderContextData,
  alpha: number
): void {
  const camY = data.prevCameraY + (data.cameraY - data.prevCameraY) * alpha;

  // Dusk green Garden sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  grad.addColorStop(0, '#182f30');
  grad.addColorStop(0.55, '#335d53');
  grad.addColorStop(1, '#6f9c7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Subtle parallax distant arches
  ctx.save();
  ctx.fillStyle = 'rgba(18, 36, 35, 0.28)';
  const parallax = (camY * 4) % 240;
  for (let i = -1; i < 4; i++) {
    const baseY = LOGICAL_HEIGHT - i * 240 + parallax;
    ctx.beginPath();
    ctx.rect(24, baseY - 220, 22, 220);
    ctx.rect(LOGICAL_WIDTH - 46, baseY - 220, 22, 220);
    ctx.arc(LOGICAL_WIDTH * 0.5, baseY - 120, 140, Math.PI, 0, false);
    ctx.fill();
  }
  ctx.restore();

  // Platforms
  for (const p of data.platforms) {
    if (p.gone) continue;
    const px = lerpWrapX(p.prevX, p.x, alpha);
    const py = p.prevY + (p.y - p.prevY) * alpha;
    const sy = worldToScreenY(py, camY);
    if (sy < -40 || sy > LOGICAL_HEIGHT + 60) continue;

    drawWrapped(px, p.width, (drawX) => {
      drawStonePlatform(ctx, drawX * PX_PER_METER, sy, p.width * PX_PER_METER, PLATFORM_THICKNESS * PX_PER_METER);
    });
  }

  // Wick
  const wx = lerpWrapX(data.wick.prevX, data.wick.x, alpha);
  const wy = data.wick.prevY + (data.wick.y - data.wick.prevY) * alpha;
  const wsy = worldToScreenY(wy, camY);
  const flame = data.flame ?? DEFAULT_FLAME;

  drawWrapped(wx, 1.2, (drawX) => {
    drawWick(ctx, drawX * PX_PER_METER, wsy, data.wick, data.time, flame);
  });

  // Minimal M1 HUD
  ctx.save();
  ctx.fillStyle = 'rgba(12, 18, 26, 0.45)';
  ctx.beginPath();
  ctx.roundRect(12, 12, 92, 30, 10);
  ctx.fill();
  ctx.fillStyle = '#fff5df';
  ctx.font = '700 15px "Trebuchet MS", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${Math.floor(data.heightM)} m`, 24, 28);
  ctx.restore();
}

export function drawWrapped(x: number, width: number, drawFn: (drawX: number) => void): void {
  drawFn(x);
  if (x - width * 0.6 < 0) {
    drawFn(x + WORLD_WIDTH);
  }
  if (x + width * 0.6 > WORLD_WIDTH) {
    drawFn(x - WORLD_WIDTH);
  }
}

export function drawStonePlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number
): void {
  const x = cx - w * 0.5;
  ctx.save();
  ctx.fillStyle = 'rgba(10, 15, 22, 0.25)';
  ctx.beginPath();
  ctx.roundRect(x + 2, topY + 3, w, h, 6);
  ctx.fill();

  const g = ctx.createLinearGradient(0, topY, 0, topY + h);
  g.addColorStop(0, '#e0c69b');
  g.addColorStop(0.45, '#be9b6b');
  g.addColorStop(1, '#8c6943');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, topY, w, h, 5);
  ctx.fill();

  // Warm sunlit top highlight
  ctx.fillStyle = '#f5e4c3';
  ctx.beginPath();
  ctx.roundRect(x + 2, topY + 1, w - 4, 3.5, 2);
  ctx.fill();

  // Subtle carved block lines
  ctx.strokeStyle = 'rgba(72, 48, 28, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const seams = Math.max(1, Math.floor(w / 28));
  for (let i = 1; i < seams; i++) {
    const sx = x + (w * i) / seams;
    ctx.moveTo(sx, topY + 4);
    ctx.lineTo(sx, topY + h - 2);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawWick(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetY: number,
  wick: WickState,
  time: number,
  flame: FlameOption
): void {
  ctx.save();
  ctx.translate(cx, feetY);

  // Squash & stretch
  let scaleX = 1;
  let scaleY = 1;
  if (wick.anim === 'jump') {
    scaleX = 0.88;
    scaleY = 1.14;
  } else if (wick.anim === 'fall') {
    scaleX = 0.94;
    scaleY = 1.07;
  } else if (wick.landSquash > 0) {
    scaleX = 1 + wick.landSquash * 0.2;
    scaleY = 1 - wick.landSquash * 0.18;
  } else if (wick.anim === 'run') {
    const bob = Math.sin(wick.animTime * 16);
    scaleY = 1 + bob * 0.04;
    scaleX = 1 - bob * 0.03;
  } else if (wick.anim === 'idle') {
    const breathe = Math.sin(time * 3.5);
    scaleY = 1 + breathe * 0.025;
  }

  ctx.scale(scaleX, scaleY);

  // Feet (little stubs that alternate when running)
  const stride = wick.anim === 'run' ? Math.sin(wick.animTime * 16) * 3.5 : 0;
  ctx.fillStyle = '#5c4b42';
  ctx.beginPath();
  ctx.ellipse(-4.5 + stride * 0.5, -2.5, 3.2, 2.3, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5 - stride * 0.5, -2.5, 3.2, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  // Round warm wax body
  const bodyGrad = ctx.createRadialGradient(-3, -15, 2, 0, -12, 13);
  bodyGrad.addColorStop(0, '#fffdf5');
  bodyGrad.addColorStop(0.65, '#f2e4c9');
  bodyGrad.addColorStop(1, '#cfb896');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-9.5, -22, 19, 19, 8);
  ctx.fill();

  // Subtle wax drip rim
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.ellipse(0, -21, 8.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes
  const eyeOffset = wick.facing * 2.5;
  ctx.fillStyle = '#2b2421';
  if (!wick.alive) {
    // X eyes when snuffed
    ctx.strokeStyle = '#2b2421';
    ctx.lineWidth = 1.6;
    for (const ex of [-3 + eyeOffset, 3.5 + eyeOffset]) {
      ctx.beginPath();
      ctx.moveTo(ex - 1.8, -14.5);
      ctx.lineTo(ex + 1.8, -11);
      ctx.moveTo(ex + 1.8, -14.5);
      ctx.lineTo(ex - 1.8, -11);
      ctx.stroke();
    }
  } else {
    ctx.beginPath();
    ctx.arc(-3 + eyeOffset, -13, 1.8, 0, Math.PI * 2);
    ctx.arc(3.5 + eyeOffset, -13, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Little eye shine
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.5 + eyeOffset, -13.6, 0.65, 0, Math.PI * 2);
    ctx.arc(3.0 + eyeOffset, -13.6, 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wick string
  ctx.strokeStyle = '#332924';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, -25.5);
  ctx.stroke();

  if (wick.alive) {
    // Candle flame head (flickers brighter near lantern)
    const boost = 1 + wick.lanternGlow * 0.45;
    const flick = Math.sin(time * 22) * 1.1 + Math.cos(time * 37) * 0.6;
    const tilt = -wick.vx * 0.55;
    const flameH = (12.5 + flick * 0.8) * boost;
    const flameW = (6.2 + flick * 0.25) * boost;

    // Halo glow
    const glowR = (20 + wick.lanternGlow * 14) * boost;
    const glowGrad = ctx.createRadialGradient(tilt * 0.3, -29, 2, tilt * 0.3, -29, glowR);
    glowGrad.addColorStop(0, flame.glow);
    glowGrad.addColorStop(1, 'rgba(255, 190, 85, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(tilt * 0.3, -29, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Outer flame teardrop
    const outerColor =
      flame.id === 'prismatic'
        ? `hsl(${(time * 120) % 360}, 95%, 65%)`
        : flame.outer;
    ctx.fillStyle = outerColor;
    ctx.beginPath();
    ctx.moveTo(0, -23.5);
    ctx.quadraticCurveTo(flameW, -27, tilt, -23.5 - flameH);
    ctx.quadraticCurveTo(-flameW, -27, 0, -23.5);
    ctx.fill();

    // Mid flame
    ctx.fillStyle = flame.mid;
    ctx.beginPath();
    ctx.moveTo(0, -24.2);
    ctx.quadraticCurveTo(flameW * 0.65, -27, tilt * 0.7, -24.2 - flameH * 0.72);
    ctx.quadraticCurveTo(-flameW * 0.65, -27, 0, -24.2);
    ctx.fill();

    // Bright core
    ctx.fillStyle = flame.core;
    ctx.beginPath();
    ctx.ellipse(tilt * 0.2, -26.5, flameW * 0.28, flameH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Snuffed smoke curl
    const t = Math.min(1, wick.deathTimer * 1.4);
    ctx.strokeStyle = `rgba(210, 215, 228, ${Math.max(0, 0.85 - t * 0.7)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.bezierCurveTo(
      -5 - t * 6,
      -32 - t * 8,
      6 + t * 5,
      -38 - t * 14,
      -2,
      -44 - t * 18
    );
    ctx.stroke();
  }

  ctx.restore();
}
