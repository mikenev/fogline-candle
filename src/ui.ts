import { BAND_NAMES } from './constants';
import { FLAME_OPTIONS, isFlameUnlocked, SaveData } from './storage';
import { BandId, FlameId, GameMode, RunResult, SceneType } from './types';

export interface UiHandlers {
  onStartRun: (mode: GameMode, keepSeed?: boolean) => void;
  onRetryNewSeed: () => void;
  onRetrySameSeed: () => void;
  onResume: () => void;
  onPauseClick: () => void;
  onGoTitle: () => void;
  onToggleMute: () => void;
  onMusicVolumeChange: (v: number) => void;
  onSfxVolumeChange: (v: number) => void;
  onSelectFlame: (id: FlameId) => void;
  onSelectMode: (mode: GameMode) => void;
  onTouchDirections: (left: boolean, right: boolean) => void;
  onTouchJump: (held: boolean) => void;
  getShareUrl: () => string;
}

export interface UiViewState {
  scene: SceneType;
  mode: GameMode;
  recordMode: boolean;
  touchVisible: boolean;
  heightM: number;
  score: number;
  embers: number;
  emberCount: number;
  band: BandId;
  seed: string;
  elapsedSec: number;
  result: RunResult;
  isNewBestHeight: boolean;
  isNewBestScore: boolean;
  newlyUnlockedFlames: string[];
  save: SaveData;
}

export function formatTime(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const whole = Math.floor(rem);
  const tenths = Math.floor((rem - whole) * 10);
  return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${tenths}`;
}

export class UiManager {
  private root: HTMLElement;
  private handlers: UiHandlers;

  private hudBar!: HTMLElement;
  private hudHeightEl!: HTMLElement;
  private hudBandEl!: HTMLElement;
  private hudTimerEl!: HTMLElement;
  private hudScoreEl!: HTMLElement;
  private hudEmberEl!: HTMLElement;
  private muteBtn!: HTMLButtonElement;
  private pauseBtn!: HTMLButtonElement;

  private bannerEl!: HTMLElement;
  private bannerTitleEl!: HTMLElement;
  private bannerSubEl!: HTMLElement;
  private bannerTimeout: number | null = null;

  private overlayHost!: HTMLElement;
  private touchHost!: HTMLElement;
  private touchLeftBtn!: HTMLButtonElement;
  private touchRightBtn!: HTMLButtonElement;
  private touchJumpBtn!: HTMLButtonElement;

  private lastRenderedModalKey = '';

  constructor(root: HTMLElement, handlers: UiHandlers) {
    this.root = root;
    this.handlers = handlers;
    this.buildShell();
  }

  private buildShell(): void {
    this.root.innerHTML = '';

    // Top HUD
    this.hudBar = document.createElement('div');
    this.hudBar.className = 'hud-bar hidden';
    this.hudBar.innerHTML = `
      <div class="hud-pill">
        <span class="hud-height" data-hud-height>0 m</span>
        <span class="hud-sub" data-hud-band>Garden</span>
      </div>
      <div class="hud-timer hidden" data-hud-timer>00:00.0</div>
      <div class="hud-right">
        <div class="hud-pill hud-score-pill">
          <span class="hud-height" data-hud-score>0</span>
          <span class="hud-sub" data-hud-embers>0 embers</span>
        </div>
        <button type="button" class="icon-btn" data-btn-mute title="Mute (M)" aria-label="Toggle Mute">♪</button>
        <button type="button" class="icon-btn" data-btn-pause title="Pause (Esc/P)" aria-label="Pause">❚❚</button>
      </div>
    `;
    this.root.appendChild(this.hudBar);

    this.hudHeightEl = this.hudBar.querySelector('[data-hud-height]')!;
    this.hudBandEl = this.hudBar.querySelector('[data-hud-band]')!;
    this.hudTimerEl = this.hudBar.querySelector('[data-hud-timer]')!;
    this.hudScoreEl = this.hudBar.querySelector('[data-hud-score]')!;
    this.hudEmberEl = this.hudBar.querySelector('[data-hud-embers]')!;
    this.muteBtn = this.hudBar.querySelector('[data-btn-mute]')!;
    this.pauseBtn = this.hudBar.querySelector('[data-btn-pause]')!;

    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onToggleMute();
    });
    this.pauseBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.handlers.onPauseClick();
    });

    // Milestone banner
    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'milestone-banner';
    this.bannerEl.innerHTML = `
      <div class="milestone-title" data-b-title></div>
      <div class="milestone-sub" data-b-sub></div>
    `;
    this.root.appendChild(this.bannerEl);
    this.bannerTitleEl = this.bannerEl.querySelector('[data-b-title]')!;
    this.bannerSubEl = this.bannerEl.querySelector('[data-b-sub]')!;

    // Touch controls host (hidden until touch event, and hidden in ?record=1)
    this.touchHost = document.createElement('div');
    this.touchHost.className = 'touch-controls hidden';
    this.touchHost.innerHTML = `
      <div class="touch-pad-left" data-touch-pad>
        <button type="button" class="touch-btn" data-touch-left aria-label="Move Left">◀</button>
        <button type="button" class="touch-btn" data-touch-right aria-label="Move Right">▶</button>
      </div>
      <button type="button" class="touch-btn touch-btn-jump" data-touch-jump aria-label="Jump">JUMP</button>
    `;
    this.root.appendChild(this.touchHost);

    this.touchLeftBtn = this.touchHost.querySelector('[data-touch-left]')!;
    this.touchRightBtn = this.touchHost.querySelector('[data-touch-right]')!;
    this.touchJumpBtn = this.touchHost.querySelector('[data-touch-jump]')!;
    this.bindTouchControls();

    // Overlay modal host
    this.overlayHost = document.createElement('div');
    this.root.appendChild(this.overlayHost);
  }

  private bindTouchControls(): void {
    const pad = this.touchHost.querySelector('[data-touch-pad]') as HTMLElement;
    const activeLeftPointers = new Set<number>();
    const activeRightPointers = new Set<number>();
    const activeJumpPointers = new Set<number>();

    const syncMove = (): void => {
      const left = activeLeftPointers.size > 0;
      const right = activeRightPointers.size > 0;
      this.touchLeftBtn.classList.toggle('active', left);
      this.touchRightBtn.classList.toggle('active', right);
      this.handlers.onTouchDirections(left, right);
    };

    const syncJump = (): void => {
      const held = activeJumpPointers.size > 0;
      this.touchJumpBtn.classList.toggle('active', held);
      this.handlers.onTouchJump(held);
    };

    const classifyPadPoint = (clientX: number): 'left' | 'right' => {
      const leftRect = this.touchLeftBtn.getBoundingClientRect();
      const rightRect = this.touchRightBtn.getBoundingClientRect();
      const midX = (leftRect.right + rightRect.left) * 0.5;
      return clientX <= midX ? 'left' : 'right';
    };

    // Multi-touch via Touch Events (reliable for simultaneous thumb move + jump)
    const updatePadFromTouches = (e: TouchEvent): void => {
      e.preventDefault();
      activeLeftPointers.clear();
      activeRightPointers.clear();
      const padRect = pad.getBoundingClientRect();
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (
          t.clientX >= padRect.left - 24 &&
          t.clientX <= padRect.right + 24 &&
          t.clientY >= padRect.top - 24 &&
          t.clientY <= padRect.bottom + 24
        ) {
          if (classifyPadPoint(t.clientX) === 'left') activeLeftPointers.add(t.identifier);
          else activeRightPointers.add(t.identifier);
        }
      }
      syncMove();
    };

    pad.addEventListener('touchstart', updatePadFromTouches, { passive: false });
    pad.addEventListener('touchmove', updatePadFromTouches, { passive: false });
    pad.addEventListener('touchend', updatePadFromTouches, { passive: false });
    pad.addEventListener('touchcancel', updatePadFromTouches, { passive: false });

    const updateJumpFromTouches = (e: TouchEvent): void => {
      e.preventDefault();
      activeJumpPointers.clear();
      const rect = this.touchJumpBtn.getBoundingClientRect();
      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        if (
          t.clientX >= rect.left - 24 &&
          t.clientX <= rect.right + 24 &&
          t.clientY >= rect.top - 24 &&
          t.clientY <= rect.bottom + 24
        ) {
          activeJumpPointers.add(t.identifier);
        }
      }
      syncJump();
    };

    this.touchJumpBtn.addEventListener('touchstart', updateJumpFromTouches, { passive: false });
    this.touchJumpBtn.addEventListener('touchmove', updateJumpFromTouches, { passive: false });
    this.touchJumpBtn.addEventListener('touchend', updateJumpFromTouches, { passive: false });
    this.touchJumpBtn.addEventListener('touchcancel', updateJumpFromTouches, { passive: false });

    // Pointer Events fallback for touch-emulated pointer devices
    this.touchLeftBtn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      activeLeftPointers.add(e.pointerId);
      syncMove();
    });
    this.touchRightBtn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      activeRightPointers.add(e.pointerId);
      syncMove();
    });
    this.touchJumpBtn.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch') return;
      e.preventDefault();
      activeJumpPointers.add(e.pointerId);
      syncJump();
    });

    const releasePointer = (e: PointerEvent): void => {
      if (e.pointerType === 'touch') return;
      let changedMove = false;
      if (activeLeftPointers.delete(e.pointerId)) changedMove = true;
      if (activeRightPointers.delete(e.pointerId)) changedMove = true;
      if (changedMove) syncMove();
      if (activeJumpPointers.delete(e.pointerId)) syncJump();
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
  }

  public showMilestone(title: string, sub: string): void {
    this.bannerTitleEl.textContent = title;
    this.bannerSubEl.textContent = sub;
    this.bannerEl.classList.add('show');
    if (this.bannerTimeout !== null) {
      window.clearTimeout(this.bannerTimeout);
    }
    this.bannerTimeout = window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
    }, 2800);
  }

  public update(state: UiViewState): void {
    const showHud = state.scene === 'playing' || state.scene === 'paused';
    this.hudBar.classList.toggle('hidden', !showHud);

    if (showHud) {
      this.hudHeightEl.textContent =
        state.mode === 'summit'
          ? `${Math.floor(state.heightM)} / 200 m`
          : `${Math.floor(state.heightM)} m`;
      this.hudBandEl.textContent = BAND_NAMES[state.band];
      this.hudScoreEl.textContent = `${state.score}`;
      this.hudEmberEl.textContent = `${state.emberCount} ember${state.emberCount === 1 ? '' : 's'}`;
      this.muteBtn.textContent = state.save.muted ? '✕' : '♪';

      const showTimer = state.recordMode || state.mode === 'summit';
      this.hudTimerEl.classList.toggle('hidden', !showTimer);
      if (showTimer) {
        this.hudTimerEl.textContent = formatTime(state.elapsedSec);
      }
    }

    const showTouch = state.scene === 'playing' && state.touchVisible && !state.recordMode;
    this.touchHost.classList.toggle('hidden', !showTouch);

    // Only rebuild modal DOM when modal-relevant state changes
    const modalKey =
      state.scene === 'playing'
        ? 'playing'
        : JSON.stringify({
            scene: state.scene,
            mode: state.mode,
            seed: state.seed,
            result: state.result,
            flame: state.save.flameId,
            muted: state.save.muted,
            bestH: Math.floor(state.save.bestHeightM),
            bestS: state.save.bestScore,
            h: Math.floor(state.heightM),
            s: state.score,
          });

    if (modalKey !== this.lastRenderedModalKey) {
      this.lastRenderedModalKey = modalKey;
      this.renderModal(state);
    }
  }

  private buildFlamePickerHtml(save: SaveData): string {
    const swatches = FLAME_OPTIONS.map((f) => {
      const unlocked = isFlameUnlocked(f.id, save.bestHeightM);
      const selected = save.flameId === f.id;
      const bg =
        f.id === 'prismatic'
          ? 'linear-gradient(135deg, #ff70c8, #ffe57a, #6be5ff)'
          : `radial-gradient(circle at 50% 60%, ${f.core}, ${f.mid} 55%, ${f.outer})`;
      return `
        <button
          type="button"
          class="flame-swatch ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}"
          data-flame="${f.id}"
          ${unlocked ? '' : 'disabled'}
          title="${unlocked ? f.name : `Reach ${f.unlockHeight} m to unlock ${f.name}`}"
        >
          <span class="flame-dot" style="background:${bg}"></span>
          <span>${unlocked ? (selected ? 'ON' : f.unlockHeight + 'm') : f.unlockHeight + 'm'}</span>
        </button>
      `;
    }).join('');
    return `
      <div class="flame-section">
        <div class="flame-heading">Wick Flame</div>
        <div class="flame-swatches">${swatches}</div>
      </div>
    `;
  }

  private bindFlameButtons(container: HTMLElement): void {
    container.querySelectorAll<HTMLButtonElement>('[data-flame]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.flame as FlameId;
        this.handlers.onSelectFlame(id);
      });
    });
  }

  private bindCopyLinkButton(container: HTMLElement): void {
    const copyBtn = container.querySelector<HTMLButtonElement>('[data-copy-seed]');
    if (!copyBtn) return;
    copyBtn.addEventListener('click', async () => {
      const url = this.handlers.getShareUrl();
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(url);
        } else {
          const inp = document.createElement('input');
          inp.value = url;
          document.body.appendChild(inp);
          inp.select();
          document.execCommand('copy');
          document.body.removeChild(inp);
        }
        copyBtn.textContent = 'Copied!';
      } catch {
        copyBtn.textContent = 'Link Ready';
      }
      window.setTimeout(() => {
        if (copyBtn.isConnected) copyBtn.textContent = 'Copy Link';
      }, 1600);
    });
  }

  private renderModal(state: UiViewState): void {
    this.overlayHost.innerHTML = '';

    if (state.scene === 'playing') return;

    if (state.scene === 'title') {
      const backdrop = document.createElement('div');
      backdrop.className = 'overlay-backdrop title-bg';
      backdrop.innerHTML = `
        <div class="card">
          <h1 class="title-logo"><span class="title-logo-main">FOGLINE</span><span class="title-logo-sub">CANDLE</span></h1>
          <p class="title-tagline">Climb the crumbling tower before the rising fog snuffs Wick's flame. Grab lanterns to push the fog back.</p>
          <div class="mode-toggle">
            <button type="button" class="mode-btn ${state.mode === 'endless' ? 'active' : ''}" data-mode="endless">Endless</button>
            <button type="button" class="mode-btn ${state.mode === 'summit' ? 'active' : ''}" data-mode="summit">Summit (200m)</button>
          </div>
          ${
            state.save.bestHeightM > 0
              ? `<div class="stats-grid">
                   <div class="stat-box"><span class="stat-label">Best Height</span><span class="stat-value">${Math.floor(state.save.bestHeightM)} m</span></div>
                   <div class="stat-box"><span class="stat-label">Best Score</span><span class="stat-value">${state.save.bestScore}</span></div>
                 </div>`
              : ''
          }
          ${this.buildFlamePickerHtml(state.save)}
          <button type="button" class="btn-primary" data-action-play>Climb Tower</button>
          <div class="hint-text">Move: A/D or ←/→ · Jump: Space/W/↑ or Click · Pause: Esc/P · Mute: M</div>
        </div>
      `;
      this.overlayHost.appendChild(backdrop);

      backdrop.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.handlers.onSelectMode(btn.dataset.mode as GameMode);
        });
      });
      backdrop.querySelector('[data-action-play]')?.addEventListener('click', () => {
        this.handlers.onStartRun(state.mode, true);
      });
      this.bindFlameButtons(backdrop);
      return;
    }

    if (state.scene === 'paused') {
      const backdrop = document.createElement('div');
      backdrop.className = 'overlay-backdrop';
      backdrop.innerHTML = `
        <div class="card">
          <h2 class="card-title">Paused</h2>
          <button type="button" class="btn-primary" data-action-resume>Resume</button>
          <div class="slider-row">
            <span>Music</span>
            <input type="range" min="0" max="100" value="${Math.round(state.save.musicVolume * 100)}" data-vol-music />
          </div>
          <div class="slider-row">
            <span>SFX</span>
            <input type="range" min="0" max="100" value="${Math.round(state.save.sfxVolume * 100)}" data-vol-sfx />
          </div>
          <div class="seed-row">
            <span>Seed <span class="seed-code">${state.seed}</span></span>
            <button type="button" class="copy-link-btn" data-copy-seed>Copy Link</button>
          </div>
          <div class="btn-row">
            <button type="button" class="btn-secondary" data-action-mute>${state.save.muted ? 'Unmute (M)' : 'Mute (M)'}</button>
            <button type="button" class="btn-secondary" data-action-restart>Restart</button>
            <button type="button" class="btn-secondary" data-action-title>Title</button>
          </div>
        </div>
      `;
      this.overlayHost.appendChild(backdrop);

      backdrop.querySelector('[data-action-resume]')?.addEventListener('click', () => {
        this.handlers.onResume();
      });
      backdrop.querySelector('[data-action-mute]')?.addEventListener('click', () => {
        this.handlers.onToggleMute();
      });
      backdrop.querySelector('[data-action-restart]')?.addEventListener('click', () => {
        this.handlers.onRetryNewSeed();
      });
      backdrop.querySelector('[data-action-title]')?.addEventListener('click', () => {
        this.handlers.onGoTitle();
      });
      backdrop.querySelector<HTMLInputElement>('[data-vol-music]')?.addEventListener('input', (e) => {
        this.handlers.onMusicVolumeChange(Number((e.target as HTMLInputElement).value) / 100);
      });
      backdrop.querySelector<HTMLInputElement>('[data-vol-sfx]')?.addEventListener('input', (e) => {
        this.handlers.onSfxVolumeChange(Number((e.target as HTMLInputElement).value) / 100);
      });
      this.bindCopyLinkButton(backdrop);
      return;
    }

    if (state.scene === 'results') {
      const isWin = state.result === 'summit';
      const backdrop = document.createElement('div');
      backdrop.className = 'overlay-backdrop';
      backdrop.innerHTML = `
        <div class="card">
          <h2 class="card-title ${isWin ? 'win' : ''}">${isWin ? 'You rang the bell!' : 'Swallowed by the Fog'}</h2>
          ${
            isWin
              ? `<div class="hint-text" style="color:#ffe49c;font-size:0.95em;font-weight:700;">Summit Time: ${formatTime(state.elapsedSec)}${
                  state.save.bestSummitTimeSec !== null
                    ? ` · Best: ${formatTime(state.save.bestSummitTimeSec)}`
                    : ''
                }</div>`
              : ''
          }
          <div class="stats-grid">
            <div class="stat-box">
              <span class="stat-label">Height</span>
              <span class="stat-value">${Math.floor(state.heightM)} m${state.isNewBestHeight ? '<span class="badge-new">NEW</span>' : ''}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Embers</span>
              <span class="stat-value">${state.emberCount} (+${state.embers})</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Score</span>
              <span class="stat-value">${state.score}${state.isNewBestScore ? '<span class="badge-new">BEST</span>' : ''}</span>
            </div>
            <div class="stat-box">
              <span class="stat-label">Best</span>
              <span class="stat-value">${Math.floor(state.save.bestHeightM)} m / ${state.save.bestScore}</span>
            </div>
          </div>
          ${
            state.newlyUnlockedFlames.length > 0
              ? `<div class="hint-text" style="color:#9bf5c4;font-weight:700;">Unlocked Flame: ${state.newlyUnlockedFlames.join(', ')}!</div>`
              : ''
          }
          <div class="seed-row">
            <span>Seed <span class="seed-code">${state.seed}</span></span>
            <button type="button" class="copy-link-btn" data-copy-seed>Copy Link</button>
          </div>
          ${this.buildFlamePickerHtml(state.save)}
          <button type="button" class="btn-primary" data-action-retry>Retry (New Seed)</button>
          <div class="btn-row">
            <button type="button" class="btn-secondary" data-action-same>Same Seed</button>
            <button type="button" class="btn-secondary" data-action-title>Title</button>
          </div>
        </div>
      `;
      this.overlayHost.appendChild(backdrop);

      backdrop.querySelector('[data-action-retry]')?.addEventListener('click', () => {
        this.handlers.onRetryNewSeed();
      });
      backdrop.querySelector('[data-action-same]')?.addEventListener('click', () => {
        this.handlers.onRetrySameSeed();
      });
      backdrop.querySelector('[data-action-title]')?.addEventListener('click', () => {
        this.handlers.onGoTitle();
      });
      this.bindFlameButtons(backdrop);
      this.bindCopyLinkButton(backdrop);
    }
  }
}
