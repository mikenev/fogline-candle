export type SceneType = 'title' | 'playing' | 'paused' | 'results';
export type GameMode = 'endless' | 'summit';
export type RunResult = null | 'fog' | 'summit';
export type BandId = 1 | 2 | 3 | 4;

export type PlatformType = 'stone' | 'crumble' | 'mover' | 'bouncer' | 'cloud';
export type PickupType = 'lantern' | 'ember';
export type WickAnim = 'idle' | 'run' | 'jump' | 'fall' | 'land' | 'death';

export type FlameId = 'amber' | 'mint' | 'azure' | 'violet' | 'prismatic';

export interface FlameOption {
  id: FlameId;
  name: string;
  unlockHeight: number;
  outer: string;
  mid: string;
  core: string;
  glow: string;
}

export interface WickState {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  standingPlatformId: number | null;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpCutApplied: boolean;
  bounced: boolean;
  anim: WickAnim;
  animTime: number;
  landSquash: number;
  lanternGlow: number;
  alive: boolean;
  deathTimer: number;
}

export interface Platform {
  id: number;
  type: PlatformType;
  x: number; // center x in [0, WORLD_WIDTH)
  y: number; // top surface y in meters
  prevX: number;
  prevY: number;
  width: number; // 2..4 m
  baseX: number;
  moveDir: 1 | -1;
  moveRange: number;
  moveSpeed: number;
  // Crumble / Cloud state
  triggered: boolean;
  timer: number;
  falling: boolean;
  vy: number;
  gone: boolean;
  // Bouncer animation
  bounceAnim: number;
  // Summit platform marker
  isGround?: boolean;
  isSummit?: boolean;
}

export interface Pickup {
  id: number;
  type: PickupType;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpHeld: boolean;
  jumpPressed: boolean;
  jumpReleased: boolean;
}
