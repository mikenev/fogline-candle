import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  PLATFORM_THICKNESS,
  PX_PER_METER,
  WORLD_WIDTH,
} from './constants';
import { FogState } from './fog';
import { lerpWrapX } from './physics';
import { DEFAULT_SAVE, getFlameOption } from './storage';
import {
  BandId,
  FlameOption,
  FloatingText,
  Particle,
  Pickup,
  Platform,
  WickState,
} from './types';

export interface RenderContextData {
  wick: WickState;
  platforms: Platform[];
  pickups: Pickup[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  fog: FogState;
  cameraY: number;
  prevCameraY: number;
  time: number;
  heightM: number;
  band: BandId;
  flame: FlameOption;
  summitBellRing: number;
}

export function worldToScreenY(worldY: number, camY: number): number {
  return LOGICAL_HEIGHT - (worldY - camY) * PX_PER_METER;
}

export function renderFrame(
  ctx: CanvasRenderingContext2D,
  data: RenderContextData,
  alpha: number
): void {
  const camY = data.prevCameraY + (data.cameraY - data.prevCameraY) * alpha;
  const fogY = data.fog.prevY + (data.fog.y - data.fog.prevY) * alpha;

  // Sky background (M3 Garden base; M4 expands to all 4 smooth band themes)
  const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  grad.addColorStop(0, '#182f30');
  grad.addColorStop(0.55, '#335d53');
  grad.addColorStop(1, '#6f9c7a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Parallax distant arches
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
    if (sy < -60 || sy > LOGICAL_HEIGHT + 60) continue;

    drawWrapped(px, p.width, (drawX) => {
      drawStonePlatform(
        ctx,
        drawX * PX_PER_METER,
        sy,
        p.width * PX_PER_METER,
        PLATFORM_THICKNESS * PX_PER_METER
      );
    });
  }

  // Pickups (Lanterns & Embers)
  for (const pk of data.pickups) {
    if (pk.collected) continue;
    const sy = worldToScreenY(pk.y, camY) + Math.sin(data.time * 3.4 + pk.bobPhase) * 4;
    if (sy < -40 || sy > LOGICAL_HEIGHT + 40) continue;
    drawWrapped(pk.x, 1.0, (drawX) => {
      if (pk.type === 'lantern') {
        drawLantern(ctx, drawX * PX_PER_METER, sy, data.time + pk.bobPhase);
      } else {
        drawEmber(ctx, drawX * PX_PER_METER, sy, data.time + pk.bobPhase);
      }
    });
  }

  // Particles
  for (const pt of data.particles) {
    const sy = worldToScreenY(pt.y, camY);
    const ratio = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = ratio;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x * PX_PER_METER, sy, pt.size * (0.4 + 0.6 * ratio), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Wick
  const wx = lerpWrapX(data.wick.prevX, data.wick.x, alpha);
  const wy = data.wick.prevY + (data.wick.y - data.wick.prevY) * alpha;
  const wsy = worldToScreenY(wy, camY);
  const flame = data.flame ?? getFlameOption(DEFAULT_SAVE.flameId);

  drawWrapped(wx, 1.2, (drawX) => {
    drawWick(ctx, drawX * PX_PER_METER, wsy, data.wick, data.time, flame);
  });

  // Floating popups
  for (const ft of data.floatingTexts) {
    const sy = worldToScreenY(ft.y, camY);
    const ratio = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(12, 16, 26, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, ft.x * PX_PER_METER, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x * PX_PER_METER, sy);
    ctx.restore();
  }

  // 3-layer parallax rising fog
  drawFogLayer(ctx, fogY, camY, data.time, data.fog.nearIntensity);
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

export function drawLantern(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 1 + Math.sin(t * 5) * 0.08;

  // Warm radiant halo
  const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 26 * pulse);
  halo.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
  halo.addColorStop(0.55, 'rgba(255, 165, 65, 0.25)');
  halo.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Top handle ring
  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -12, 3.5, Math.PI, 0);
  ctx.stroke();

  // Brass cap & base
  ctx.fillStyle = '#6f4b2a';
  ctx.beginPath();
  ctx.roundRect(-7, -10, 14, 3.5, 2);
  ctx.roundRect(-7, 7, 14, 3.5, 2);
  ctx.fill();

  // Glass lantern chamber
  const glass = ctx.createRadialGradient(0, -1, 1, 0, 0, 9);
  glass.addColorStop(0, '#fffce3');
  glass.addColorStop(0.55, '#ffd46b');
  glass.addColorStop(1, '#e88b2e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.roundRect(-6.5, -7, 13, 14.5, 3);
  ctx.fill();

  // Cage ribs
  ctx.strokeStyle = '#6f4b2a';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2.5, -7);
  ctx.lineTo(-2.5, 7);
  ctx.moveTo(2.5, -7);
  ctx.lineTo(2.5, 7);
  ctx.stroke();

  ctx.restore();
}

export function drawEmber(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  t: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  const pulse = 1 + Math.sin(t * 7) * 0.12;

  const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, 12 * pulse);
  halo.addColorStop(0, 'rgba(255, 200, 100, 0.65)');
  halo.addColorStop(1, 'rgba(255, 120, 40, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 12 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Diamond ember spark
  ctx.fillStyle = '#ff9838';
  ctx.beginPath();
  ctx.moveTo(0, -7 * pulse);
  ctx.lineTo(5 * pulse, 0);
  ctx.lineTo(0, 7 * pulse);
  ctx.lineTo(-5 * pulse, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.moveTo(0, -3.5 * pulse);
  ctx.lineTo(2.5 * pulse, 0);
  ctx.lineTo(0, 3.5 * pulse);
  ctx.lineTo(-2.5 * pulse, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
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

  ctx.fillStyle = '#f5e4c3';
  ctx.beginPath();
  ctx.roundRect(x + 2, topY + 1, w - 4, 3.5, 2);
  ctx.fill();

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

export function drawFogLayer(
  ctx: CanvasRenderingContext2D,
  fogY: number,
  camY: number,
  time: number,
  nearIntensity: number
): void {
  const fogScreenY = worldToScreenY(fogY, camY);

  if (fogScreenY < LOGICAL_HEIGHT + 40) {
    const layers = [
      { offsetY: -10, amp: 8, freq: 0.021, speed: 0.7, color: 'rgba(122, 118, 150, 0.48)' },
      { offsetY: -2, amp: 6, freq: 0.031, speed: -1.1, color: 'rgba(154, 150, 182, 0.72)' },
      { offsetY: 7, amp: 5, freq: 0.043, speed: 1.5, color: 'rgba(186, 182, 210, 0.92)' },
    ];

    for (const layer of layers) {
      const topY = fogScreenY + layer.offsetY;
      ctx.save();
      const grad = ctx.createLinearGradient(0, topY - 14, 0, Math.max(LOGICAL_HEIGHT + 10, topY + 110));
      grad.addColorStop(0, layer.color);
      grad.addColorStop(0.45, 'rgba(130, 126, 158, 0.95)');
      grad.addColorStop(1, 'rgba(78, 76, 106, 0.99)');
      ctx.fillStyle = grad;

      ctx.beginPath();
      ctx.moveTo(0, LOGICAL_HEIGHT + 20);
      for (let sx = 0; sx <= LOGICAL_WIDTH; sx += 12) {
        const wave =
          Math.sin(sx * layer.freq + time * layer.speed) * layer.amp +
          Math.cos(sx * layer.freq * 1.7 - time * layer.speed * 0.6) * (layer.amp * 0.45);
        ctx.lineTo(sx, topY + wave);
      }
      ctx.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT + 20);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(235, 232, 250, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let sx = 0; sx <= LOGICAL_WIDTH; sx += 12) {
      const wave = Math.sin(sx * 0.031 - time * 1.1) * 5;
      if (sx === 0) ctx.moveTo(sx, fogScreenY + wave);
      else ctx.lineTo(sx, fogScreenY + wave);
    }
    ctx.stroke();
    ctx.restore();
  }

  if (nearIntensity > 0.01) {
    ctx.save();
    const tint = ctx.createRadialGradient(
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.45,
      80,
      LOGICAL_WIDTH * 0.5,
      LOGICAL_HEIGHT * 0.5,
      400
    );
    tint.addColorStop(0, `rgba(142, 138, 174, ${nearIntensity * 0.1})`);
    tint.addColorStop(1, `rgba(116, 112, 150, ${nearIntensity * 0.48})`);
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    ctx.restore();
  }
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

  const stride = wick.anim === 'run' ? Math.sin(wick.animTime * 16) * 3.5 : 0;
  ctx.fillStyle = '#5c4b42';
  ctx.beginPath();
  ctx.ellipse(-4.5 + stride * 0.5, -2.5, 3.2, 2.3, 0, 0, Math.PI * 2);
  ctx.ellipse(4.5 - stride * 0.5, -2.5, 3.2, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrad = ctx.createRadialGradient(-3, -15, 2, 0, -12, 13);
  bodyGrad.addColorStop(0, '#fffdf5');
  bodyGrad.addColorStop(0.65, '#f2e4c9');
  bodyGrad.addColorStop(1, '#cfb896');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(-9.5, -22, 19, 19, 8);
  ctx.fill();

  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.ellipse(0, -21, 8.5, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  const eyeOffset = wick.facing * 2.5;
  ctx.fillStyle = '#2b2421';
  if (!wick.alive) {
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
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-3.5 + eyeOffset, -13.6, 0.65, 0, Math.PI * 2);
    ctx.arc(3.0 + eyeOffset, -13.6, 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = '#332924';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(0, -25.5);
  ctx.stroke();

  if (wick.alive) {
    const boost = 1 + wick.lanternGlow * 0.45;
    const flick = Math.sin(time * 22) * 1.1 + Math.cos(time * 37) * 0.6;
    const tilt = -wick.vx * 0.55;
    const flameH = (12.5 + flick * 0.8) * boost;
    const flameW = (6.2 + flick * 0.25) * boost;

    const glowR = (20 + wick.lanternGlow * 14) * boost;
    const glowGrad = ctx.createRadialGradient(tilt * 0.3, -29, 2, tilt * 0.3, -29, glowR);
    glowGrad.addColorStop(0, flame.glow);
    glowGrad.addColorStop(1, 'rgba(255, 190, 85, 0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(tilt * 0.3, -29, glowR, 0, Math.PI * 2);
    ctx.fill();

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

    ctx.fillStyle = flame.mid;
    ctx.beginPath();
    ctx.moveTo(0, -24.2);
    ctx.quadraticCurveTo(flameW * 0.65, -27, tilt * 0.7, -24.2 - flameH * 0.72);
    ctx.quadraticCurveTo(-flameW * 0.65, -27, 0, -24.2);
    ctx.fill();

    ctx.fillStyle = flame.core;
    ctx.beginPath();
    ctx.ellipse(tilt * 0.2, -26.5, flameW * 0.28, flameH * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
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
