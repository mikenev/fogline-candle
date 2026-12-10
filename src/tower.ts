import { BAND_GAP_RANGES, CHUNKS_BY_BAND, getBandForHeight } from './chunks';
import { MOVER_RANGE, MOVER_SPEED, SUMMIT_HEIGHT, WORLD_WIDTH } from './constants';
import { wrapX } from './physics';
import { SeededRng } from './rng';
import { GameMode, Pickup, Platform } from './types';

export class TowerGenerator {
  private rng: SeededRng;
  private nextPlatformId = 1;
  private nextPickupId = 1;
  private lastX = WORLD_WIDTH * 0.5;
  private lastY = 0;
  private lastChunkId = '';
  private nextLanternY = 12;
  private mode: GameMode;
  private summitSpawned = false;

  public platforms: Platform[] = [];
  public pickups: Pickup[] = [];

  constructor(seed: string, mode: GameMode = 'endless') {
    this.rng = new SeededRng(seed);
    this.mode = mode;

    // Ground platform spans full width at y = 0
    this.platforms.push({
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
    });

    this.nextLanternY = this.rng.range(10, 15);
    this.generateUpTo(32);
  }

  public getHighestY(): number {
    return this.lastY;
  }

  public generateUpTo(targetY: number): void {
    while (this.lastY < targetY) {
      if (this.mode === 'summit' && this.summitSpawned) {
        break;
      }
      this.appendNextChunk();
    }
  }

  private appendNextChunk(): void {
    const band = getBandForHeight(this.lastY);
    const pool = CHUNKS_BY_BAND[band];
    const gapRange = BAND_GAP_RANGES[band];

    // Pick a chunk from the current band, avoiding immediate repeat
    let chunk = this.rng.pick(pool);
    if (chunk.id === this.lastChunkId && pool.length > 1) {
      const idx = pool.indexOf(chunk);
      chunk = pool[(idx + 1 + Math.floor(this.rng.next() * (pool.length - 1))) % pool.length];
    }
    this.lastChunkId = chunk.id;

    const flip = this.rng.next() < 0.5 ? 1 : -1;
    const seamDy = Number(this.rng.range(gapRange.min, gapRange.max).toFixed(3));
    const seamSign = this.rng.next() < 0.5 ? 1 : -1;
    const seamDx = seamSign * Number(this.rng.range(1.2, 2.7).toFixed(3));

    let curX = wrapX(this.lastX + seamDx);
    let curY = Number((this.lastY + seamDy).toFixed(3));

    const chunkPlatforms: Platform[] = [];

    for (let i = 0; i < chunk.steps.length; i++) {
      const step = chunk.steps[i];
      if (i > 0) {
        curX = wrapX(curX + step.dx * flip);
        curY = Number((curY + step.dy).toFixed(3));
      }

      // In Summit mode, stop and place the Summit Bell platform cleanly at 200 m
      if (this.mode === 'summit' && curY >= SUMMIT_HEIGHT - 0.15) {
        const finalY = SUMMIT_HEIGHT;
        const gapToSummit = finalY - this.lastY;
        if (gapToSummit > 1.85) {
          // Insert a stepping stone halfway up
          const midY = Number((this.lastY + gapToSummit * 0.5).toFixed(3));
          const midX = wrapX(this.lastX + 1.8 * flip);
          this.platforms.push(this.makePlatform('stone', midX, midY, 3.0, 1));
          this.lastX = midX;
          this.lastY = midY;
        }
        const summitX = wrapX(this.lastX + 1.6 * flip);
        const summitPlat = this.makePlatform('stone', summitX, SUMMIT_HEIGHT, 5.4, 1);
        summitPlat.isSummit = true;
        this.platforms.push(summitPlat);
        this.lastX = summitX;
        this.lastY = SUMMIT_HEIGHT;
        this.summitSpawned = true;
        return;
      }

      const dir: 1 | -1 = ((step.moveDir ?? 1) * flip) as 1 | -1;
      const plat = this.makePlatform(step.type, curX, curY, step.width, dir);
      this.platforms.push(plat);
      chunkPlatforms.push(plat);
      this.lastX = curX;
      this.lastY = curY;
    }

    // Spawn chunk embers (3-6 per chunk)
    for (const emb of chunk.embers) {
      const host = chunkPlatforms[emb.stepIndex];
      if (!host) continue;
      this.pickups.push({
        id: this.nextPickupId++,
        type: 'ember',
        x: wrapX(host.x + emb.ox * flip),
        y: Number((host.y + emb.oy).toFixed(3)),
        collected: false,
        bobPhase: this.rng.range(0, Math.PI * 2),
      });
    }

    // Spawn lantern (~1 per 15 m)
    const lanternHost = chunkPlatforms[chunk.lanternStepIndex] ?? chunkPlatforms[chunkPlatforms.length - 1];
    if (lanternHost && lanternHost.y >= this.nextLanternY) {
      this.pickups.push({
        id: this.nextPickupId++,
        type: 'lantern',
        x: lanternHost.x,
        y: Number((lanternHost.y + 1.05).toFixed(3)),
        collected: false,
        bobPhase: this.rng.range(0, Math.PI * 2),
      });
      this.nextLanternY = lanternHost.y + this.rng.range(13.5, 16.5);
    }
  }

  private makePlatform(
    type: Platform['type'],
    x: number,
    y: number,
    width: number,
    moveDir: 1 | -1
  ): Platform {
    const isMover = type === 'mover';
    return {
      id: this.nextPlatformId++,
      type,
      x,
      y,
      prevX: x,
      prevY: y,
      width,
      baseX: x,
      moveDir,
      moveRange: isMover ? MOVER_RANGE : 0,
      moveSpeed: isMover ? MOVER_SPEED : 0,
      triggered: false,
      timer: 0,
      falling: false,
      vy: 0,
      gone: false,
      bounceAnim: 0,
    };
  }

  /** Free platforms & pickups below the fog/camera floor so memory never grows. */
  public pruneBelow(minY: number): void {
    this.platforms = this.platforms.filter((p) => !p.gone && p.y >= minY);
    this.pickups = this.pickups.filter((pk) => !pk.collected && pk.y >= minY);
  }
}
