import {
  CLOUD_DURATION,
  CRUMBLE_DURATION,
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

interface Rgb {
  r: number;
  g: number;
  b: number;
}

interface SkyPalette {
  top: Rgb;
  mid: Rgb;
  bot: Rgb;
  silhouette: Rgb;
}

const BAND_PALETTES: Record<BandId, SkyPalette> = {
  // 1: Garden (dusk green)
  1: {
    top: { r: 22, g: 47, b: 48 },
    mid: { r: 52, g: 94, b: 82 },
    bot: { r: 114, g: 158, b: 122 },
    silhouette: { r: 18, g: 38, b: 36 },
  },
  // 2: Belfry (warm amber)
  2: {
    top: { r: 58, g: 34, b: 56 },
    mid: { r: 148, g: 76, b: 58 },
    bot: { r: 230, g: 159, b: 86 },
    silhouette: { r: 44, g: 24, b: 34 },
  },
  // 3: Stormdeck (indigo, light rain)
  3: {
    top: { r: 20, g: 26, b: 52 },
    mid: { r: 44, g: 56, b: 102 },
    bot: { r: 84, g: 102, b: 148 },
    silhouette: { r: 15, g: 20, b: 42 },
  },
  // 4: Starspire (night, stars)
  4: {
    top: { r: 8, g: 10, b: 26 },
    mid: { r: 22, g: 27, b: 62 },
    bot: { r: 46, g: 52, b: 104 },
    silhouette: { r: 11, g: 13, b: 32 },
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRgb(a: Rgb, b: Rgb, t: number): string {
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgb(${r}, ${g}, ${bl})`;
}

function getSkyBlend(camMidY: number): { a: BandId; b: BandId; t: number } {
  if (camMidY < 24) return { a: 1, b: 1, t: 0 };
  if (camMidY < 36) return { a: 1, b: 2, t: (camMidY - 24) / 12 };
  if (camMidY < 64) return { a: 2, b: 2, t: 0 };
  if (camMidY < 76) return { a: 2, b: 3, t: (camMidY - 64) / 12 };
  if (camMidY < 114) return { a: 3, b: 3, t: 0 };
  if (camMidY < 126) return { a: 3, b: 4, t: (camMidY - 114) / 12 };
  return { a: 4, b: 4, t: 0 };
}

function bandWeight(camMidY: number, band: BandId): number {
  const { a, b, t } = getSkyBlend(camMidY);
  if (a === band && b === band) return 1;
  if (a === band) return 1 - t;
  if (b === band) return t;
  return 0;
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
  const camMidY = Math.max(0, camY + 8);

  // 1. Sky + parallax band environment
  drawBandBackground(ctx, camY, camMidY, data.time);

  // 2. Mover rails behind platforms so tracks look grounded
  for (const p of data.platforms) {
    if (p.gone || p.type !== 'mover') continue;
    const py = p.prevY + (p.y - p.prevY) * alpha;
    const sy = worldToScreenY(py, camY);
    if (sy < -40 || sy > LOGICAL_HEIGHT + 40) continue;
    drawMoverRail(ctx, p.baseX, p.moveRange, sy);
  }

  // 3. Platforms (all 5 types + Summit Bell monument)
  for (const p of data.platforms) {
    if (p.gone) continue;
    const px = lerpWrapX(p.prevX, p.x, alpha);
    const py = p.prevY + (p.y - p.prevY) * alpha;
    const sy = worldToScreenY(py, camY);
    if (sy < -160 || sy > LOGICAL_HEIGHT + 80) continue;

    drawWrapped(px, p.width, (drawX) => {
      const sx = drawX * PX_PER_METER;
      const w = p.width * PX_PER_METER;
      const h = PLATFORM_THICKNESS * PX_PER_METER;

      if (p.isSummit) {
        drawSummitMonument(ctx, sx, sy, w, h, data.time, data.summitBellRing);
        return;
      }

      switch (p.type) {
        case 'stone':
          drawStonePlatform(ctx, sx, sy, w, h, data.band, !!p.isGround);
          break;
        case 'crumble':
          drawCrumblePlatform(ctx, sx, sy, w, h, p, data.time);
          break;
        case 'mover':
          drawMoverPlatform(ctx, sx, sy, w, h, p.moveDir);
          break;
        case 'bouncer':
          drawBouncerPlatform(ctx, sx, sy, w, h, p.bounceAnim);
          break;
        case 'cloud':
          drawCloudPlatform(ctx, sx, sy, w, h, p, data.time);
          break;
      }
    });
  }

  // 4. Pickups (Lanterns & Embers)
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

  // 5. Particles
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

  // 6. Wick
  const wx = lerpWrapX(data.wick.prevX, data.wick.x, alpha);
  const wy = data.wick.prevY + (data.wick.y - data.wick.prevY) * alpha;
  const wsy = worldToScreenY(wy, camY);
  const flame = data.flame ?? getFlameOption(DEFAULT_SAVE.flameId);

  drawWrapped(wx, 1.2, (drawX) => {
    drawWick(ctx, drawX * PX_PER_METER, wsy, data.wick, data.time, flame);
  });

  // 7. Stormdeck light rain foreground overlay
  const stormW = bandWeight(camMidY, 3);
  if (stormW > 0.02) {
    drawStormRain(ctx, data.time, stormW);
  }

  // 8. Floating score/effect popups
  for (const ft of data.floatingTexts) {
    const sy = worldToScreenY(ft.y, camY);
    const sx = Math.max(38, Math.min(LOGICAL_WIDTH - 38, ft.x * PX_PER_METER));
    const ratio = Math.max(0, ft.life / ft.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.font = '800 13px "Trebuchet MS", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(12, 16, 26, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, sx, sy);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, sx, sy);
    ctx.restore();
  }

  // 9. 3-layer parallax rising fog + fog-near warning tint
  drawFogLayer(ctx, fogY, camY, data.time, data.fog.nearIntensity);
}

function drawBandBackground(
  ctx: CanvasRenderingContext2D,
  camY: number,
  camMidY: number,
  time: number
): void {
  const { a, b, t } = getSkyBlend(camMidY);
  const palA = BAND_PALETTES[a];
  const palB = BAND_PALETTES[b];

  // Smooth interpolated sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, LOGICAL_HEIGHT);
  grad.addColorStop(0, lerpRgb(palA.top, palB.top, t));
  grad.addColorStop(0.55, lerpRgb(palA.mid, palB.mid, t));
  grad.addColorStop(1, lerpRgb(palA.bot, palB.bot, t));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const w1 = bandWeight(camMidY, 1);
  const w2 = bandWeight(camMidY, 2);
  const w3 = bandWeight(camMidY, 3);
  const w4 = bandWeight(camMidY, 4);

  // Starspire stars & aurora (Band 4)
  if (w4 > 0.02) {
    ctx.save();
    // Subtle aurora ribbon
    ctx.globalAlpha = w4 * 0.24;
    const aurGrad = ctx.createLinearGradient(0, 80, LOGICAL_WIDTH, 280);
    aurGrad.addColorStop(0, 'rgba(64, 212, 184, 0)');
    aurGrad.addColorStop(0.35, 'rgba(92, 226, 200, 0.7)');
    aurGrad.addColorStop(0.7, 'rgba(155, 114, 245, 0.65)');
    aurGrad.addColorStop(1, 'rgba(155, 114, 245, 0)');
    ctx.fillStyle = aurGrad;
    ctx.beginPath();
    ctx.moveTo(0, 180);
    for (let sx = 0; sx <= LOGICAL_WIDTH; sx += 24) {
      const sy = 155 + Math.sin(sx * 0.02 + time * 0.6) * 24;
      ctx.lineTo(sx, sy);
    }
    for (let sx = LOGICAL_WIDTH; sx >= 0; sx -= 24) {
      const sy = 215 + Math.cos(sx * 0.018 - time * 0.45) * 20;
      ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    ctx.fill();

    // Twinkling deterministic starfield
    for (let i = 0; i < 42; i++) {
      const sx = ((i * 89 + 17) % 344) + 8;
      const syBase = ((i * 137 + 29) % 620) + 10;
      const sy = (syBase + camY * 1.4) % LOGICAL_HEIGHT;
      const tw = 0.45 + 0.55 * Math.sin(time * (1.8 + (i % 5) * 0.4) + i * 2.1);
      ctx.globalAlpha = w4 * tw * 0.9;
      ctx.fillStyle = i % 7 === 0 ? '#ffe5a3' : i % 5 === 0 ? '#b7dcff' : '#ffffff';
      const r = i % 6 === 0 ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant observatory needle spires
    ctx.globalAlpha = w4 * 0.36;
    ctx.fillStyle = '#0c0f24';
    const spireShift = (camY * 3) % 280;
    for (let i = -1; i < 3; i++) {
      const by = LOGICAL_HEIGHT - i * 280 + spireShift;
      ctx.beginPath();
      ctx.moveTo(32, by);
      ctx.lineTo(44, by - 160);
      ctx.lineTo(56, by);
      ctx.moveTo(295, by);
      ctx.lineTo(312, by - 190);
      ctx.lineTo(329, by);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(312, by - 95, 22, Math.PI, 0);
      ctx.fill();
    }
    ctx.restore();
  }

  // Band 1: Garden arches & drifting fireflies
  if (w1 > 0.02) {
    ctx.save();
    ctx.globalAlpha = w1 * 0.3;
    ctx.fillStyle = '#122423';
    const parallax = (camY * 4) % 240;
    for (let i = -1; i < 4; i++) {
      const baseY = LOGICAL_HEIGHT - i * 240 + parallax;
      ctx.beginPath();
      ctx.rect(20, baseY - 220, 22, 220);
      ctx.rect(LOGICAL_WIDTH - 42, baseY - 220, 22, 220);
      ctx.arc(LOGICAL_WIDTH * 0.5, baseY - 120, 144, Math.PI, 0, false);
      ctx.fill();
    }

    // Soft fireflies
    for (let i = 0; i < 12; i++) {
      const fx = ((i * 73 + Math.sin(time * 0.9 + i) * 26) % LOGICAL_WIDTH + LOGICAL_WIDTH) % LOGICAL_WIDTH;
      const fy = ((i * 97 + camY * 6 + Math.cos(time * 0.7 + i) * 18) % LOGICAL_HEIGHT + LOGICAL_HEIGHT) % LOGICAL_HEIGHT;
      const glow = 0.4 + 0.6 * Math.sin(time * 2.5 + i * 1.7);
      ctx.globalAlpha = w1 * glow * 0.55;
      ctx.fillStyle = '#e7f79a';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Band 2: Belfry warm clockwork arches & bell-tower silhouettes
  if (w2 > 0.02) {
    ctx.save();
    ctx.globalAlpha = w2 * 0.3;
    ctx.fillStyle = '#311a26';
    const p2 = (camY * 4.2) % 260;
    for (let i = -1; i < 4; i++) {
      const by = LOGICAL_HEIGHT - i * 260 + p2;
      // Side buttresses
      ctx.fillRect(14, by - 250, 32, 250);
      ctx.fillRect(LOGICAL_WIDTH - 46, by - 250, 32, 250);
      // Pointed belfry arch silhouette
      ctx.beginPath();
      ctx.moveTo(46, by - 90);
      ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, by - 220, LOGICAL_WIDTH - 46, by - 90);
      ctx.lineTo(LOGICAL_WIDTH - 46, by - 130);
      ctx.quadraticCurveTo(LOGICAL_WIDTH * 0.5, by - 250, 46, by - 130);
      ctx.closePath();
      ctx.fill();
      // Distant hanging bell silhouette
      ctx.beginPath();
      ctx.arc(LOGICAL_WIDTH * 0.5, by - 145, 16, Math.PI, 0);
      ctx.lineTo(LOGICAL_WIDTH * 0.5 + 22, by - 122);
      ctx.lineTo(LOGICAL_WIDTH * 0.5 - 22, by - 122);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Band 3: Stormdeck windswept spires & distant sheet lightning shimmer
  if (w3 > 0.02) {
    ctx.save();
    const flash = Math.pow(Math.max(0, Math.sin(time * 0.65) * Math.sin(time * 2.3)), 16);
    if (flash > 0.05) {
      ctx.globalAlpha = w3 * flash * 0.16;
      ctx.fillStyle = '#d4e2ff';
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);
    }

    ctx.globalAlpha = w3 * 0.34;
    ctx.fillStyle = '#10162f';
    const p3 = (camY * 5) % 250;
    for (let i = -1; i < 4; i++) {
      const by = LOGICAL_HEIGHT - i * 250 + p3;
      ctx.beginPath();
      ctx.moveTo(0, by);
      ctx.lineTo(18, by - 210);
      ctx.lineTo(48, by - 130);
      ctx.lineTo(62, by);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(LOGICAL_WIDTH, by);
      ctx.lineTo(LOGICAL_WIDTH - 16, by - 230);
      ctx.lineTo(LOGICAL_WIDTH - 52, by - 140);
      ctx.lineTo(LOGICAL_WIDTH - 66, by);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawStormRain(ctx: CanvasRenderingContext2D, time: number, weight: number): void {
  ctx.save();
  ctx.strokeStyle = `rgba(195, 215, 255, ${0.24 * weight})`;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 34; i++) {
    const rx = ((i * 47 - time * 75) % (LOGICAL_WIDTH + 60) + (LOGICAL_WIDTH + 60)) % (LOGICAL_WIDTH + 60) - 30;
    const ry = ((i * 83 + time * 420) % (LOGICAL_HEIGHT + 40)) - 20;
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 4, ry + 15);
  }
  ctx.stroke();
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

function drawMoverRail(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  rangeM: number,
  topY: number
): void {
  const cy = topY + PLATFORM_THICKNESS * PX_PER_METER * 0.5;
  const halfPx = (rangeM * 0.5) * PX_PER_METER;
  drawWrapped(baseX, rangeM + 0.5, (drawX) => {
    const cx = drawX * PX_PER_METER;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 224, 168, 0.34)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(cx - halfPx, cy);
    ctx.lineTo(cx + halfPx, cy);
    ctx.stroke();
    ctx.setLineDash([]);

    // End caps
    ctx.fillStyle = 'rgba(255, 214, 145, 0.5)';
    ctx.beginPath();
    ctx.arc(cx - halfPx, cy, 3, 0, Math.PI * 2);
    ctx.arc(cx + halfPx, cy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

export function drawStonePlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  band: BandId,
  isGround = false
): void {
  const x = cx - w * 0.5;
  const drawH = isGround ? 36 : h;
  ctx.save();

  ctx.fillStyle = 'rgba(10, 15, 22, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x + 2, topY + 3, w, drawH, isGround ? 0 : 6);
  ctx.fill();

  const palettes: Record<BandId, [string, string, string, string]> = {
    1: ['#e4cc9f', '#bf9c6b', '#876540', '#f7e9ca'],
    2: ['#ebbd87', '#c78852', '#8a5230', '#ffe0b3'],
    3: ['#d4bfa6', '#a88c74', '#6e5749', '#efe0cc'],
    4: ['#e6d2a8', '#b89b72', '#755f4c', '#fff0cc'],
  };
  const [c0, c1, c2, hi] = palettes[band];

  const g = ctx.createLinearGradient(0, topY, 0, topY + drawH);
  g.addColorStop(0, c0);
  g.addColorStop(0.45, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, topY, w, drawH, isGround ? 0 : 5);
  ctx.fill();

  // Warm sunlit top lip
  ctx.fillStyle = hi;
  ctx.beginPath();
  ctx.roundRect(x + 2, topY + 1, w - 4, 3.5, 2);
  ctx.fill();

  // Subtle Garden moss edge on band 1 ground / stone
  if (band === 1) {
    ctx.fillStyle = 'rgba(116, 178, 102, 0.55)';
    ctx.beginPath();
    ctx.roundRect(x + 5, topY + 0.5, Math.min(22, w * 0.25), 2.5, 2);
    ctx.fill();
  }

  // Carved block seams
  ctx.strokeStyle = 'rgba(65, 42, 24, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  const seams = Math.max(1, Math.floor(w / 28));
  for (let i = 1; i < seams; i++) {
    const sx = x + (w * i) / seams;
    ctx.moveTo(sx, topY + 4);
    ctx.lineTo(sx, topY + drawH - 2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCrumblePlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  p: Platform,
  time: number
): void {
  const shakeX = p.triggered && !p.falling ? Math.sin(time * 68) * 2.8 : 0;
  const shakeY = p.triggered && !p.falling ? Math.cos(time * 54) * 1.2 : 0;
  const x = cx - w * 0.5 + shakeX;
  const y = topY + shakeY;

  ctx.save();
  if (p.falling) {
    ctx.globalAlpha = Math.max(0, 1 - (p.timer - CRUMBLE_DURATION) * 1.2);
  }

  // Cracked warm sandstone base
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, '#dfa579');
  g.addColorStop(0.55, '#b8724b');
  g.addColorStop(1, '#7a452b');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();

  // Warm rim
  ctx.fillStyle = '#f5c9a4';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 1, w - 4, 2.8, 1.5);
  ctx.fill();

  // Prominent jagged cracks
  ctx.strokeStyle = '#3b1e12';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.28, y + 1);
  ctx.lineTo(x + w * 0.34, y + h * 0.55);
  ctx.lineTo(x + w * 0.25, y + h - 1);
  ctx.moveTo(x + w * 0.68, y + 1);
  ctx.lineTo(x + w * 0.62, y + h * 0.6);
  ctx.lineTo(x + w * 0.72, y + h - 1);
  ctx.moveTo(x + w * 0.48, y + h * 0.3);
  ctx.lineTo(x + w * 0.54, y + h - 1);
  ctx.stroke();

  // Dust specks drifting below
  ctx.fillStyle = 'rgba(235, 188, 140, 0.78)';
  const dustCount = p.triggered ? 6 : 3;
  for (let i = 0; i < dustCount; i++) {
    const phase = (time * (p.triggered ? 3.2 : 1.1) + i * 0.37) % 1;
    const dx = x + w * (0.18 + ((i * 0.23) % 0.68));
    const dy = y + h + phase * (p.triggered ? 18 : 9);
    ctx.globalAlpha = (1 - phase) * 0.85;
    ctx.fillRect(dx, dy, 2.2, 2.2);
  }
  ctx.restore();
}

function drawMoverPlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  dir: 1 | -1
): void {
  const x = cx - w * 0.5;
  ctx.save();

  ctx.fillStyle = 'rgba(10, 14, 22, 0.28)';
  ctx.beginPath();
  ctx.roundRect(x + 2, topY + 3, w, h, 5);
  ctx.fill();

  // Warm timber + brass housing
  const g = ctx.createLinearGradient(0, topY, 0, topY + h);
  g.addColorStop(0, '#f2c16b');
  g.addColorStop(0.5, '#cf8e3a');
  g.addColorStop(1, '#8c551c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, topY, w, h, 5);
  ctx.fill();

  // Brass end brackets
  ctx.fillStyle = '#ffe59c';
  ctx.beginPath();
  ctx.roundRect(x + 1, topY + 1, 6, h - 2, 2);
  ctx.roundRect(x + w - 7, topY + 1, 6, h - 2, 2);
  ctx.fill();

  // Small arrow chevrons indicating slide motion
  ctx.fillStyle = '#3d2209';
  const midY = topY + h * 0.5 + 0.5;
  const drawChevron = (ax: number, sign: number): void => {
    ctx.beginPath();
    ctx.moveTo(ax + sign * 4, midY);
    ctx.lineTo(ax - sign * 2, midY - 3.2);
    ctx.lineTo(ax - sign * 2, midY + 3.2);
    ctx.closePath();
    ctx.fill();
  };
  drawChevron(cx - 7, -1);
  drawChevron(cx + 7, 1);
  // Highlight active travel direction
  ctx.fillStyle = '#fff5d1';
  drawChevron(cx + dir * 7, dir);

  ctx.restore();
}

function drawBouncerPlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  bounceAnim: number
): void {
  const x = cx - w * 0.5;
  ctx.save();

  // Base warm stone plinth
  const g = ctx.createLinearGradient(0, topY + 2, 0, topY + h);
  g.addColorStop(0, '#c7a474');
  g.addColorStop(1, '#7c5d3a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.roundRect(x, topY + 2, w, h - 1, 5);
  ctx.fill();

  // Coiled spring underneath flower pad
  const springLift = bounceAnim > 0 ? Math.sin(bounceAnim * Math.PI) * 9 : 0;
  const padY = topY - 4 - springLift;

  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 9, topY + 3);
  ctx.lineTo(cx + 9, topY - springLift * 0.25);
  ctx.lineTo(cx - 9, padY + 5);
  ctx.lineTo(cx + 9, padY + 2);
  ctx.stroke();

  // Coiled spring-flower cushion petals (warm coral-gold)
  const petalSpread = 1 + bounceAnim * 0.16;
  ctx.fillStyle = '#ff7b54';
  ctx.beginPath();
  ctx.ellipse(cx - 11 * petalSpread, padY + 1, 9, 4.5, -0.18, 0, Math.PI * 2);
  ctx.ellipse(cx + 11 * petalSpread, padY + 1, 9, 4.5, 0.18, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffbe55';
  ctx.beginPath();
  ctx.ellipse(cx, padY, 14 * petalSpread, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff5cc';
  ctx.beginPath();
  ctx.ellipse(cx, padY - 1, 7, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawCloudPlatform(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  p: Platform,
  time: number
): void {
  const fadeProgress = p.triggered ? Math.min(1, p.timer / CLOUD_DURATION) : 0;
  const alpha = p.triggered ? Math.max(0.12, 1 - fadeProgress * 0.92) : 0.86;
  const drift = p.triggered ? Math.sin(time * 26) * 1.4 * fadeProgress : Math.sin(time * 2 + cx) * 0.8;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx + drift, topY + h * 0.45);

  const halfW = w * 0.5;
  // Translucent warm-ivory puffy silhouette
  ctx.fillStyle = '#fff7e8';
  ctx.beginPath();
  ctx.ellipse(0, 0, halfW * 0.72, 9.5, 0, 0, Math.PI * 2);
  ctx.ellipse(-halfW * 0.58, 1.5, halfW * 0.38, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(halfW * 0.58, 1.5, halfW * 0.38, 7.5, 0, 0, Math.PI * 2);
  ctx.ellipse(-halfW * 0.24, -4, halfW * 0.35, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(halfW * 0.24, -3.5, halfW * 0.34, 6.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft golden underside shading
  ctx.fillStyle = 'rgba(232, 206, 178, 0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 4.5, halfW * 0.82, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Visual vanish countdown bar when standing on cloud
  if (p.triggered) {
    const rem = Math.max(0, 1 - fadeProgress);
    ctx.fillStyle = 'rgba(255, 224, 150, 0.85)';
    ctx.fillRect(-halfW * 0.5 * rem, -2, halfW * rem, 2.2);
  }

  ctx.restore();
}

function drawSummitMonument(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  w: number,
  h: number,
  time: number,
  ringIntensity: number
): void {
  const x = cx - w * 0.5;
  ctx.save();

  // Golden radiant glow behind Summit Bell
  const glowR = 78 + ringIntensity * 34;
  const glow = ctx.createRadialGradient(cx, topY - 46, 6, cx, topY - 46, glowR);
  glow.addColorStop(0, 'rgba(255, 232, 140, 0.55)');
  glow.addColorStop(0.6, 'rgba(255, 195, 92, 0.18)');
  glow.addColorStop(1, 'rgba(255, 195, 92, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, topY - 46, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Belfry arch pillars & crossbar
  ctx.fillStyle = '#d9b573';
  ctx.fillRect(cx - 46, topY - 82, 10, 84);
  ctx.fillRect(cx + 36, topY - 82, 10, 84);
  ctx.fillStyle = '#f5d996';
  ctx.beginPath();
  ctx.roundRect(cx - 56, topY - 90, 112, 12, 4);
  ctx.fill();

  // Hanging Summit Bell
  const swing =
    Math.sin(time * 2.2) * 0.06 +
    (ringIntensity > 0 ? Math.sin(time * 28) * 0.35 * ringIntensity : 0);
  ctx.save();
  ctx.translate(cx, topY - 78);
  ctx.rotate(swing);
  ctx.strokeStyle = '#755326';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, 14);
  ctx.stroke();

  const bellGrad = ctx.createLinearGradient(-18, 12, 18, 44);
  bellGrad.addColorStop(0, '#fff2b2');
  bellGrad.addColorStop(0.5, '#f2ba49');
  bellGrad.addColorStop(1, '#a86b1d');
  ctx.fillStyle = bellGrad;
  ctx.beginPath();
  ctx.moveTo(-12, 16);
  ctx.quadraticCurveTo(0, 8, 12, 16);
  ctx.lineTo(20, 42);
  ctx.quadraticCurveTo(0, 48, -20, 42);
  ctx.closePath();
  ctx.fill();

  // Bell clapper
  ctx.fillStyle = '#6e4516';
  ctx.beginPath();
  ctx.arc(0, 45, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Expanding chime rings when rung
  if (ringIntensity > 0) {
    const r = (1 - ringIntensity) * 95 + 16;
    ctx.strokeStyle = `rgba(255, 240, 165, ${ringIntensity * 0.9})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, topY - 46, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Grand golden Summit platform deck
  const deckGrad = ctx.createLinearGradient(0, topY, 0, topY + h + 6);
  deckGrad.addColorStop(0, '#fff0b8');
  deckGrad.addColorStop(0.45, '#e8b858');
  deckGrad.addColorStop(1, '#9c6821');
  ctx.fillStyle = deckGrad;
  ctx.beginPath();
  ctx.roundRect(x, topY, w, h + 6, 6);
  ctx.fill();

  ctx.fillStyle = '#fffbe0';
  ctx.font = '800 10px "Trebuchet MS", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUMMIT · 200m', cx, topY - 96);

  ctx.restore();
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

  const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 26 * pulse);
  halo.addColorStop(0, 'rgba(255, 224, 130, 0.72)');
  halo.addColorStop(0.55, 'rgba(255, 165, 65, 0.25)');
  halo.addColorStop(1, 'rgba(255, 150, 50, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#5c3c24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, -12, 3.5, Math.PI, 0);
  ctx.stroke();

  ctx.fillStyle = '#6f4b2a';
  ctx.beginPath();
  ctx.roundRect(-7, -10, 14, 3.5, 2);
  ctx.roundRect(-7, 7, 14, 3.5, 2);
  ctx.fill();

  const glass = ctx.createRadialGradient(0, -1, 1, 0, 0, 9);
  glass.addColorStop(0, '#fffce3');
  glass.addColorStop(0.55, '#ffd46b');
  glass.addColorStop(1, '#e88b2e');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.roundRect(-6.5, -7, 13, 14.5, 3);
  ctx.fill();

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
