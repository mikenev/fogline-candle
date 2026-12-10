import { InputState } from './types';

export interface InputCallbacks {
  onFirstUserGesture: () => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onRetryAction: () => void;
  onTouchDetected: () => void;
  canMouseJump: () => boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private mouseJumpHeld = false;
  private touchLeft = false;
  private touchRight = false;
  private touchJump = false;

  private prevJumpHeld = false;
  private queuedJumpPress = false;
  private queuedJumpRelease = false;
  private gestureFired = false;

  private callbacks: InputCallbacks;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, callbacks: InputCallbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  private fireGesture(): void {
    if (!this.gestureFired) {
      this.gestureFired = true;
    }
    this.callbacks.onFirstUserGesture();
  }

  private isJumpCode(code: string): boolean {
    return code === 'Space' || code === 'KeyW' || code === 'ArrowUp';
  }

  private bindEvents(): void {
    window.addEventListener('keydown', (e) => {
      this.fireGesture();

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.repeat) return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        this.callbacks.onPauseToggle();
        return;
      }
      if (e.code === 'KeyM') {
        this.callbacks.onMuteToggle();
        return;
      }
      if (e.code === 'Enter' || e.code === 'Space') {
        this.callbacks.onRetryAction();
      }

      const wasHeld = this.isJumpHeldNow();
      this.keys.add(e.code);
      if (this.isJumpCode(e.code) && !wasHeld) {
        this.queuedJumpPress = true;
      }
    });

    window.addEventListener('keyup', (e) => {
      const wasHeld = this.isJumpHeldNow();
      this.keys.delete(e.code);
      if (this.isJumpCode(e.code) && wasHeld && !this.isJumpHeldNow()) {
        this.queuedJumpRelease = true;
      }
    });

    window.addEventListener('blur', () => {
      this.clearHeld();
    });

    // Mouse left-click jump on canvas
    this.canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.fireGesture();
      if (!this.callbacks.canMouseJump()) return;
      const wasHeld = this.isJumpHeldNow();
      this.mouseJumpHeld = true;
      if (!wasHeld) {
        this.queuedJumpPress = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button !== 0) return;
      if (!this.mouseJumpHeld) return;
      const wasHeld = this.isJumpHeldNow();
      this.mouseJumpHeld = false;
      if (wasHeld && !this.isJumpHeldNow()) {
        this.queuedJumpRelease = true;
      }
    });

    // Detect touch globally
    window.addEventListener(
      'touchstart',
      () => {
        this.fireGesture();
        this.callbacks.onTouchDetected();
      },
      { passive: true }
    );
  }

  public setTouchDirections(left: boolean, right: boolean): void {
    this.touchLeft = left;
    this.touchRight = right;
  }

  public setTouchJump(held: boolean): void {
    const wasHeld = this.isJumpHeldNow();
    this.touchJump = held;
    const nowHeld = this.isJumpHeldNow();
    if (!wasHeld && nowHeld) {
      this.queuedJumpPress = true;
    } else if (wasHeld && !nowHeld) {
      this.queuedJumpRelease = true;
    }
  }

  public clearHeld(): void {
    this.keys.clear();
    this.mouseJumpHeld = false;
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJump = false;
    this.prevJumpHeld = false;
    this.queuedJumpPress = false;
    this.queuedJumpRelease = false;
  }

  private isJumpHeldNow(): boolean {
    return (
      this.keys.has('Space') ||
      this.keys.has('KeyW') ||
      this.keys.has('ArrowUp') ||
      this.mouseJumpHeld ||
      this.touchJump
    );
  }

  public sample(): InputState {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchLeft;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchRight;
    const jumpHeld = this.isJumpHeldNow();

    const jumpPressed = this.queuedJumpPress || (jumpHeld && !this.prevJumpHeld);
    const jumpReleased = this.queuedJumpRelease || (!jumpHeld && this.prevJumpHeld);

    this.prevJumpHeld = jumpHeld;
    this.queuedJumpPress = false;
    this.queuedJumpRelease = false;

    return {
      left,
      right,
      jumpHeld,
      jumpPressed,
      jumpReleased,
    };
  }
}
