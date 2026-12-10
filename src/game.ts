import { getBandForHeight } from './chunks';
import {
  BAND_NAMES,
  CAMERA_PLAYER_RATIO,
  EMBER_SCORE,
  FIXED_DT,
  INITIAL_CAMERA_Y,
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  MAX_FRAME_DT,
  MILESTONES,
  SUMMIT_HEIGHT,
  WICK_HEIGHT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import { applyLanternToFog, createFog, FogState, stepFog } from './fog';
import { InputManager } from './input';
import { createWick, stepWickPhysics, updatePlatforms, wrappedDistX, wrapX } from './physics';
import { FoglineQaHook, installQaHookIfEnabled } from './qa';
import { renderFrame } from './renderer';
import { generateRandomSeed } from './rng';
import {
  computeScore,
  FLAME_OPTIONS,
  getFlameOption,
  isFlameUnlocked,
  loadSave,
  SaveData,
  writeSave,
} from './storage';
import { TowerGenerator } from './tower';
import {
  BandId,
  FlameId,
  FloatingText,
  GameMode,
  Particle,
  PickupType,
  RunResult,
  SceneType,
  WickState,
} from './types';
import { UiManager } from './ui';

export interface AudioBridge {
  unlock(): void;
  setSettings(muted: boolean, musicVol: number, sfxVol: number): void;
  setPaused(paused: boolean): void;
  setGameActive(active: boolean): void;
  updateDynamic(heightM: number, fogNearIntensity: number): void;
  playJump(): void;
  playLand(): void;
  playCrumble(): void;
  playBounce(): void;
  playLantern(): void;
  playEmber(combo: number): void;
  playSnuff(): void;
  playMilestone(): void;
}

const NOOP_AUDIO: AudioBridge = {
  unlock() {},
  setSettings() {},
  setPaused() {},
  setGameActive() {},
  updateDynamic() {},
  playJump() {},
  playLand() {},
  playCrumble() {},
  playBounce() {},
  playLantern() {},
  playEmber() {},
  playSnuff() {},
  playMilestone() {},
};

export class FoglineGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private ui: UiManager;
  private input: InputManager;
  private audio: AudioBridge;

  private save: SaveData;
  private scene: SceneType = 'title';
  private mode: GameMode = 'endless';
  private recordMode = false;
  private touchDetected = false;

  private seed: string;
  private tower!: TowerGenerator;
  private wick!: WickState;
  private fog!: FogState;
  private cameraY = INITIAL_CAMERA_Y;
  private prevCameraY = INITIAL_CAMERA_Y;

  private heightM = 0;
  private embers = 0;
  private emberCount = 0;
  private emberCombo = 0;
  private emberComboTimer = 0;
  private elapsedSec = 0;
  private visualTime = 0;
  private result: RunResult = null;
  private isNewBestHeight = false;
  private isNewBestScore = false;
  private newlyUnlockedFlames: string[] = [];
  private reachedMilestones = new Set<number>();
  private summitBellRing = 0;

  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private nextCustomPickupId = 900000;

  // QA helpers
  private godModeEnabled = false;
  private timeScale = 1;

  private accumulator = 0;
  private lastFrameTime = 0;

  constructor(canvas: HTMLCanvasElement, uiRoot: HTMLElement, audio: AudioBridge = NOOP_AUDIO) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.audio = audio;
    this.save = loadSave();
    this.audio.setSettings(this.save.muted, this.save.musicVolume, this.save.sfxVolume);

    const params = new URLSearchParams(window.location.search);
    const urlSeed = params.get('seed')?.trim();
    this.seed = urlSeed || generateRandomSeed();
    if (params.get('mode') === 'summit') {
      this.mode = 'summit';
    }
    this.recordMode = params.get('record') === '1';

    this.setupCanvasDpr();
    window.addEventListener('resize', () => this.setupCanvasDpr());

    this.input = new InputManager(this.canvas, {
      onFirstUserGesture: () => {
        this.audio.unlock();
      },
      onPauseToggle: () => this.togglePause(),
      onMuteToggle: () => this.toggleMute(),
      onRetryAction: () => {
        if (this.scene === 'title') {
          this.startRun(this.mode, this.seed);
        } else if (this.scene === 'results') {
          this.startRun(this.mode, generateRandomSeed());
        }
      },
      onTouchDetected: () => {
        if (!this.touchDetected) {
          this.touchDetected = true;
          this.syncUi();
        }
      },
      canMouseJump: () => this.scene === 'playing',
    });

    this.ui = new UiManager(uiRoot, {
      onStartRun: (mode, keepSeed) => {
        this.audio.unlock();
        this.startRun(mode, keepSeed ? this.seed : generateRandomSeed());
      },
      onRetryNewSeed: () => {
        this.audio.unlock();
        this.startRun(this.mode, generateRandomSeed());
      },
      onRetrySameSeed: () => {
        this.audio.unlock();
        this.startRun(this.mode, this.seed);
      },
      onResume: () => {
        if (this.scene === 'paused') {
          this.scene = 'playing';
          this.audio.setPaused(false);
          this.syncUi();
        }
      },
      onPauseClick: () => this.togglePause(),
      onGoTitle: () => {
        this.scene = 'title';
        this.audio.setGameActive(false);
        this.audio.setPaused(false);
        this.resetWorld(this.seed);
        this.syncUi();
      },
      onToggleMute: () => this.toggleMute(),
      onMusicVolumeChange: (v) => {
        this.save.musicVolume = Math.max(0, Math.min(1, v));
        writeSave(this.save);
        this.audio.setSettings(this.save.muted, this.save.musicVolume, this.save.sfxVolume);
      },
      onSfxVolumeChange: (v) => {
        this.save.sfxVolume = Math.max(0, Math.min(1, v));
        writeSave(this.save);
        this.audio.setSettings(this.save.muted, this.save.musicVolume, this.save.sfxVolume);
      },
      onSelectFlame: (id) => this.selectFlame(id),
      onSelectMode: (mode) => {
        this.mode = mode;
        this.resetWorld(this.seed);
        this.syncUi();
      },
      onTouchDirections: (left, right) => {
        this.audio.unlock();
        this.input.setTouchDirections(left, right);
      },
      onTouchJump: (held) => {
        this.audio.unlock();
        this.input.setTouchJump(held);
      },
      getShareUrl: () => this.buildShareUrl(),
    });

    // Auto-pause on tab blur / hidden
    window.addEventListener('blur', () => this.pauseIfPlaying());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pauseIfPlaying();
    });

    this.resetWorld(this.seed);
    this.installQa();
    this.syncUi();
  }

  private setupCanvasDpr(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(LOGICAL_WIDTH * dpr);
    this.canvas.height = Math.round(LOGICAL_HEIGHT * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  private resetWorld(seed: string): void {
    this.seed = seed;
    this.tower = new TowerGenerator(seed, this.mode);
    this.wick = createWick(WORLD_WIDTH * 0.5, 0);
    this.wick.standingPlatformId = 0;
    this.fog = createFog();
    this.cameraY = INITIAL_CAMERA_Y;
    this.prevCameraY = INITIAL_CAMERA_Y;
    this.heightM = 0;
    this.embers = 0;
    this.emberCount = 0;
    this.emberCombo = 0;
    this.emberComboTimer = 0;
    this.elapsedSec = 0;
    this.result = null;
    this.isNewBestHeight = false;
    this.isNewBestScore = false;
    this.newlyUnlockedFlames = [];
    this.reachedMilestones.clear();
    this.summitBellRing = 0;
    this.particles = [];
    this.floatingTexts = [];
    this.input.clearHeld();
  }

  public startRun(mode: GameMode, seed: string): void {
    this.mode = mode;
    this.resetWorld(seed);
    this.scene = 'playing';
    this.audio.setGameActive(true);
    this.audio.setPaused(false);
    this.syncUi();
  }

  private pauseIfPlaying(): void {
    if (this.scene === 'playing') {
      this.scene = 'paused';
      this.input.clearHeld();
      this.audio.setPaused(true);
      this.syncUi();
    }
  }

  private togglePause(): void {
    if (this.scene === 'playing') {
      this.pauseIfPlaying();
    } else if (this.scene === 'paused') {
      this.scene = 'playing';
      this.audio.setPaused(false);
      this.syncUi();
    }
  }

  private toggleMute(): void {
    this.save.muted = !this.save.muted;
    writeSave(this.save);
    this.audio.setSettings(this.save.muted, this.save.musicVolume, this.save.sfxVolume);
    this.syncUi();
  }

  private selectFlame(id: FlameId): void {
    if (!isFlameUnlocked(id, this.save.bestHeightM)) return;
    this.save.flameId = id;
    writeSave(this.save);
    this.syncUi();
  }

  private buildShareUrl(): string {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('seed', this.seed);
    if (this.mode === 'summit') {
      url.searchParams.set('mode', 'summit');
    }
    return url.toString();
  }

  private getCurrentScore(): number {
    return computeScore(this.heightM, this.embers);
  }

  private getCurrentBand(): BandId {
    return getBandForHeight(this.heightM);
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed = 3.2): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = speed * (0.45 + Math.random() * 0.75);
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd + 1.0,
        life: 0.45 + Math.random() * 0.25,
        maxLife: 0.7,
        size: 2.5 + Math.random() * 2.5,
        color,
        gravity: 9.0,
      });
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  private triggerLanternEffect(x: number, y: number): void {
    applyLanternToFog(this.fog);
    this.wick.lanternGlow = 1.0;
    this.audio.playLantern();
    this.spawnBurst(x, y, '#ffd872', 16, 4.2);
    this.spawnFloatingText(x, y + 0.5, '-5m FOG!', '#ffe48a');
  }

  private finalizeRun(result: 'fog' | 'summit'): void {
    if (this.scene === 'results') return;
    this.result = result;
    this.scene = 'results';
    this.audio.setGameActive(false);

    const prevBestH = this.save.bestHeightM;
    const prevBestS = this.save.bestScore;
    const finalScore = this.getCurrentScore();
    const finalHeight = Math.floor(this.heightM);

    this.isNewBestHeight = finalHeight > Math.floor(prevBestH);
    this.isNewBestScore = finalScore > prevBestS;

    if (finalHeight > prevBestH) {
      this.save.bestHeightM = finalHeight;
    }
    if (finalScore > prevBestS) {
      this.save.bestScore = finalScore;
    }
    if (result === 'summit') {
      if (
        this.save.bestSummitTimeSec === null ||
        this.elapsedSec < this.save.bestSummitTimeSec
      ) {
        this.save.bestSummitTimeSec = Number(this.elapsedSec.toFixed(2));
      }
    }

    // Track newly unlocked flames
    this.newlyUnlockedFlames = FLAME_OPTIONS.filter(
      (f) => f.unlockHeight > 0 && prevBestH < f.unlockHeight && this.save.bestHeightM >= f.unlockHeight
    ).map((f) => f.name);

    writeSave(this.save);
    this.syncUi();
  }

  private checkMilestones(): void {
    for (const m of MILESTONES) {
      if (this.heightM >= m && !this.reachedMilestones.has(m)) {
        this.reachedMilestones.add(m);
        if (m === SUMMIT_HEIGHT && this.mode === 'summit') {
          continue; // Handled by summit bell win
        }
        const bandAfter = getBandForHeight(m);
        const flameUnlock = FLAME_OPTIONS.find((f) => f.unlockHeight === m);
        const isFirstUnlock = flameUnlock && this.save.bestHeightM < m;
        const title = m === 200 ? '200 m — Sky Crown!' : `${m} m — ${BAND_NAMES[bandAfter]}`;
        const sub = isFirstUnlock
          ? `New Flame Unlocked: ${flameUnlock.name}!`
          : m === 70
            ? 'Storm winds rising!'
            : m === 120
              ? 'Above the clouds!'
              : 'Keep climbing!';
        this.ui.showMilestone(title, sub);
        this.audio.playMilestone();
      }
    }
  }

  private stepFixed(dt: number): void {
    this.prevCameraY = this.cameraY;
    this.visualTime += dt;

    if (this.summitBellRing > 0) {
      this.summitBellRing = Math.max(0, this.summitBellRing - dt);
    }

    if (this.scene !== 'playing') return;

    this.elapsedSec += dt;
    if (this.emberComboTimer > 0) {
      this.emberComboTimer = Math.max(0, this.emberComboTimer - dt);
      if (this.emberComboTimer === 0) this.emberCombo = 0;
    }

    const inp = this.input.sample();
    updatePlatforms(this.tower.platforms, dt);
    const ev = stepWickPhysics(this.wick, inp, this.tower.platforms, dt);

    if (ev.jumped) {
      this.audio.playJump();
      this.spawnBurst(this.wick.x, this.wick.y, '#f5e6cc', 5, 1.8);
    }
    if (ev.bounced) {
      this.audio.playBounce();
      this.spawnBurst(this.wick.x, this.wick.y, '#9af57a', 10, 3.6);
    } else if (ev.landed) {
      this.audio.playLand();
      if (ev.crumbled) {
        this.audio.playCrumble();
        this.spawnBurst(this.wick.x, this.wick.y, '#d6a972', 8, 2.2);
      }
    }

    // Update particles & floating text
    for (const pt of this.particles) {
      pt.life -= dt;
      pt.vy -= pt.gravity * dt;
      pt.x = wrapX(pt.x + pt.vx * dt);
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    for (const ft of this.floatingTexts) {
      ft.life -= dt;
      ft.y += 1.3 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((f) => f.life > 0);

    if (!this.wick.alive) {
      if (this.wick.deathTimer >= 0.65) {
        this.finalizeRun('fog');
      }
      return;
    }

    // Height & camera (upward only)
    this.heightM = Math.max(this.heightM, this.wick.y);
    const targetCamY = this.wick.y - WORLD_HEIGHT * CAMERA_PLAYER_RATIO;
    if (targetCamY > this.cameraY) {
      this.cameraY = targetCamY;
    }

    this.tower.generateUpTo(this.cameraY + WORLD_HEIGHT + 28);

    // Pickups collection & lantern proximity glow
    const wickCenterY = this.wick.y + WICK_HEIGHT * 0.5;
    for (const pk of this.tower.pickups) {
      if (pk.collected) continue;
      const dx = wrappedDistX(this.wick.x, pk.x);
      const dy = Math.abs(wickCenterY - pk.y);
      const dist = Math.hypot(dx, dy);

      if (pk.type === 'lantern' && dist < 4.0) {
        this.wick.lanternGlow = Math.max(this.wick.lanternGlow, 0.55 * (1 - dist / 4.0));
      }

      const pickupRadius = pk.type === 'lantern' ? 0.92 : 0.78;
      if (dist <= pickupRadius) {
        pk.collected = true;
        if (pk.type === 'lantern') {
          this.triggerLanternEffect(pk.x, pk.y);
        } else {
          this.emberCount += 1;
          this.embers += EMBER_SCORE;
          this.emberCombo = Math.min(8, this.emberCombo + 1);
          this.emberComboTimer = 1.6;
          this.audio.playEmber(this.emberCombo);
          this.spawnBurst(pk.x, pk.y, '#ffb347', 8, 2.8);
          this.spawnFloatingText(pk.x, pk.y + 0.35, `+${EMBER_SCORE}`, '#ffd782');
        }
      }
    }

    // Summit win check (200 m Bell)
    if (this.mode === 'summit' && this.wick.y >= SUMMIT_HEIGHT - 0.05) {
      this.heightM = Math.max(this.heightM, SUMMIT_HEIGHT);
      this.summitBellRing = 1.0;
      this.audio.playMilestone();
      this.spawnBurst(this.wick.x, this.wick.y + 1.0, '#ffe484', 24, 5.2);
      this.finalizeRun('summit');
      return;
    }

    this.checkMilestones();

    // Fog step & death check
    stepFog(this.fog, this.elapsedSec, this.wick.y, dt);
    this.audio.updateDynamic(this.heightM, this.fog.nearIntensity);

    if (!this.godModeEnabled && this.wick.y <= this.fog.y) {
      this.wick.alive = false;
      this.wick.deathTimer = 0;
      this.audio.playSnuff();
      this.spawnBurst(this.wick.x, this.wick.y + 0.6, '#d8d6e8', 14, 2.6);
    }

    // Memory hygiene: free platforms & pickups well below fog & camera
    this.tower.pruneBelow(Math.min(this.cameraY, this.fog.y) - 6.0);
  }

  private syncUi(): void {
    this.ui.update({
      scene: this.scene,
      mode: this.mode,
      recordMode: this.recordMode,
      touchVisible: this.touchDetected,
      heightM: this.heightM,
      score: this.getCurrentScore(),
      embers: this.embers,
      emberCount: this.emberCount,
      band: this.getCurrentBand(),
      seed: this.seed,
      elapsedSec: this.elapsedSec,
      result: this.result,
      isNewBestHeight: this.isNewBestHeight,
      isNewBestScore: this.isNewBestScore,
      newlyUnlockedFlames: this.newlyUnlockedFlames,
      save: this.save,
    });
  }

  private installQa(): void {
    const hook: FoglineQaHook = {
      getState: () => ({
        scene: this.scene,
        seed: this.seed,
        heightM: Number(this.heightM.toFixed(3)),
        bestHeightM: Math.floor(this.save.bestHeightM),
        score: this.getCurrentScore(),
        embers: this.embers,
        emberCount: this.emberCount,
        fogHeightM: Number(this.fog.y.toFixed(3)),
        fogSpeed: Number(this.fog.speed.toFixed(3)),
        band: this.getCurrentBand(),
        paused: this.scene === 'paused',
        result: this.result,
        mode: this.mode,
        elapsedSec: Number(this.elapsedSec.toFixed(3)),
        wick: {
          x: Number(this.wick.x.toFixed(3)),
          y: Number(this.wick.y.toFixed(3)),
          vy: Number(this.wick.vy.toFixed(3)),
          onGround: this.wick.onGround,
        },
      }),
      setHeight: (m: number) => {
        const target = Math.max(0, m);
        this.tower.generateUpTo(target + 35);
        // Find closest platform at/near target height so Wick lands safely
        let bestPlat = this.tower.platforms[0];
        let bestDiff = Infinity;
        for (const p of this.tower.platforms) {
          if (p.gone || p.falling) continue;
          const diff = Math.abs(p.y - target);
          if (diff < bestDiff) {
            bestDiff = diff;
            bestPlat = p;
          }
        }
        const placeX = bestPlat ? bestPlat.x : WORLD_WIDTH * 0.5;
        const placeY = bestPlat ? bestPlat.y : target;
        this.wick.x = placeX;
        this.wick.prevX = placeX;
        this.wick.y = placeY;
        this.wick.prevY = placeY;
        this.wick.vx = 0;
        this.wick.vy = 0;
        this.wick.onGround = !!bestPlat;
        this.wick.standingPlatformId = bestPlat ? bestPlat.id : null;
        this.heightM = Math.max(this.heightM, placeY);
        const cam = Math.max(INITIAL_CAMERA_Y, placeY - WORLD_HEIGHT * CAMERA_PLAYER_RATIO);
        this.cameraY = cam;
        this.prevCameraY = cam;
        if (this.fog.y >= placeY - 4) {
          this.fog.y = Math.max(-4, placeY - 6);
          this.fog.prevY = this.fog.y;
        }
        this.syncUi();
      },
      setFogGap: (m: number) => {
        this.fog.y = this.wick.y - m;
        this.fog.prevY = this.fog.y;
        this.fog.pauseTimer = 0;
      },
      addLanternEffect: () => {
        this.triggerLanternEffect(this.wick.x, this.wick.y + 1.0);
      },
      spawnPickup: (type: PickupType) => {
        this.tower.pickups.push({
          id: this.nextCustomPickupId++,
          type,
          x: this.wick.x,
          y: this.wick.y + 1.65,
          collected: false,
          bobPhase: 0,
        });
      },
      godMode: (enabled: boolean) => {
        this.godModeEnabled = !!enabled;
      },
      setTimeScale: (n: number) => {
        this.timeScale = Number.isFinite(n) ? Math.max(0, Math.min(10, n)) : 1;
      },
      endRun: () => {
        this.wick.alive = false;
        this.finalizeRun('fog');
      },
      setSeed: (seed: string) => {
        this.startRun(this.mode, String(seed || generateRandomSeed()));
      },
    };
    installQaHookIfEnabled(hook);
  }

  public start(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number): void => {
      const rawDt = Math.min(MAX_FRAME_DT, Math.max(0, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;

      if (this.scene === 'playing') {
        this.accumulator += rawDt * this.timeScale;
        let safety = 0;
        while (this.accumulator >= FIXED_DT && safety < 24) {
          this.stepFixed(FIXED_DT);
          this.accumulator -= FIXED_DT;
          safety++;
        }
        if (safety >= 24) this.accumulator = 0;
        this.syncUi();
      } else {
        this.visualTime += rawDt;
      }

      const alpha = this.scene === 'playing' ? this.accumulator / FIXED_DT : 1;
      renderFrame(
        this.ctx,
        {
          wick: this.wick,
          platforms: this.tower.platforms,
          pickups: this.tower.pickups,
          particles: this.particles,
          floatingTexts: this.floatingTexts,
          fog: this.fog,
          cameraY: this.cameraY,
          prevCameraY: this.prevCameraY,
          time: this.visualTime,
          heightM: this.heightM,
          band: this.getCurrentBand(),
          flame: getFlameOption(this.save.flameId),
          summitBellRing: this.summitBellRing,
        },
        alpha
      );

      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}
