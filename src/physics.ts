import {
  AIR_ACCEL,
  BOUNCER_VELOCITY,
  CLOUD_DURATION,
  COYOTE_TIME,
  CRUMBLE_DURATION,
  GRAVITY_FALL,
  GRAVITY_RISE,
  GROUND_ACCEL,
  JUMP_BUFFER_TIME,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  RUN_SPEED,
  VARIABLE_JUMP_CUT,
  WICK_WIDTH,
  WORLD_WIDTH,
} from './constants';
import { InputState, Platform, WickState } from './types';

export function wrapX(x: number): number {
  let r = x % WORLD_WIDTH;
  if (r < 0) r += WORLD_WIDTH;
  return r;
}

/** Signed shortest horizontal delta from `fromX` to `toX` on a wrapped ring of width WORLD_WIDTH. */
export function wrappedDeltaX(fromX: number, toX: number): number {
  let d = wrapX(toX) - wrapX(fromX);
  if (d > WORLD_WIDTH * 0.5) d -= WORLD_WIDTH;
  if (d < -WORLD_WIDTH * 0.5) d += WORLD_WIDTH;
  return d;
}

export function wrappedDistX(ax: number, bx: number): number {
  return Math.abs(wrappedDeltaX(ax, bx));
}

export function lerpWrapX(prevX: number, currX: number, alpha: number): number {
  const delta = wrappedDeltaX(prevX, currX);
  return wrapX(prevX + delta * alpha);
}

export function createWick(x = WORLD_WIDTH * 0.5, y = 0): WickState {
  return {
    x: wrapX(x),
    y,
    prevX: wrapX(x),
    prevY: y,
    vx: 0,
    vy: 0,
    facing: 1,
    onGround: true,
    standingPlatformId: null,
    coyoteTimer: COYOTE_TIME,
    jumpBufferTimer: 0,
    jumpCutApplied: false,
    bounced: false,
    anim: 'idle',
    animTime: 0,
    landSquash: 0,
    lanternGlow: 0,
    alive: true,
    deathTimer: 0,
  };
}

export interface PhysicsEvents {
  jumped: boolean;
  landed: boolean;
  bounced: boolean;
  crumbled: boolean;
  landedPlatform: Platform | null;
}

export function updatePlatforms(platforms: Platform[], dt: number): void {
  for (const p of platforms) {
    p.prevX = p.x;
    p.prevY = p.y;
    if (p.bounceAnim > 0) {
      p.bounceAnim = Math.max(0, p.bounceAnim - dt * 4.5);
    }
    if (p.gone) continue;

    if (p.type === 'mover') {
      const halfRange = p.moveRange * 0.5;
      const offset = wrappedDeltaX(p.baseX, p.x);
      let nextOffset = offset + p.moveDir * p.moveSpeed * dt;
      if (nextOffset >= halfRange) {
        nextOffset = halfRange;
        p.moveDir = -1;
      } else if (nextOffset <= -halfRange) {
        nextOffset = -halfRange;
        p.moveDir = 1;
      }
      p.x = wrapX(p.baseX + nextOffset);
    } else if (p.type === 'crumble') {
      if (p.falling) {
        p.vy -= GRAVITY_FALL * dt;
        p.y += p.vy * dt;
        if (p.timer > 2.5) {
          p.gone = true;
        }
        p.timer += dt;
      } else if (p.triggered) {
        p.timer += dt;
        if (p.timer >= CRUMBLE_DURATION) {
          p.falling = true;
          p.vy = -1.0;
        }
      }
    } else if (p.type === 'cloud') {
      if (p.triggered) {
        p.timer += dt;
        if (p.timer >= CLOUD_DURATION) {
          p.gone = true;
        }
      }
    }
  }
}

function isHorizontallyOverlapping(wickX: number, plat: Platform): boolean {
  const halfW = plat.width * 0.5 + WICK_WIDTH * 0.5;
  return wrappedDistX(wickX, plat.x) <= halfW;
}

export function stepWickPhysics(
  wick: WickState,
  input: InputState,
  platforms: Platform[],
  dt: number
): PhysicsEvents {
  const events: PhysicsEvents = {
    jumped: false,
    landed: false,
    bounced: false,
    crumbled: false,
    landedPlatform: null,
  };

  wick.prevX = wick.x;
  wick.prevY = wick.y;
  wick.animTime += dt;
  if (wick.landSquash > 0) {
    wick.landSquash = Math.max(0, wick.landSquash - dt * 5.0);
  }
  if (wick.lanternGlow > 0) {
    wick.lanternGlow = Math.max(0, wick.lanternGlow - dt * 1.4);
  }

  if (!wick.alive) {
    wick.deathTimer += dt;
    wick.anim = 'death';
    return events;
  }

  // Carry Wick along moving platform if standing on one
  if (wick.onGround && wick.standingPlatformId !== null) {
    const plat = platforms.find((p) => p.id === wick.standingPlatformId);
    if (plat && !plat.gone && !plat.falling && isHorizontallyOverlapping(wick.x, plat)) {
      const dx = wrappedDeltaX(plat.prevX, plat.x);
      wick.x = wrapX(wick.x + dx);
      wick.y = plat.y;
    } else {
      wick.onGround = false;
      wick.standingPlatformId = null;
    }
  }

  // Horizontal movement
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const targetVx = moveDir * RUN_SPEED;
  const accel = wick.onGround ? GROUND_ACCEL : AIR_ACCEL;

  if (moveDir !== 0) {
    wick.facing = moveDir > 0 ? 1 : -1;
  }

  if (wick.vx < targetVx) {
    wick.vx = Math.min(targetVx, wick.vx + accel * dt);
  } else if (wick.vx > targetVx) {
    wick.vx = Math.max(targetVx, wick.vx - accel * dt);
  }

  // Jump buffer & coyote timers
  if (input.jumpPressed) {
    wick.jumpBufferTimer = JUMP_BUFFER_TIME;
  } else if (wick.jumpBufferTimer > 0) {
    wick.jumpBufferTimer = Math.max(0, wick.jumpBufferTimer - dt);
  }

  if (wick.onGround) {
    wick.coyoteTimer = COYOTE_TIME;
  } else if (wick.coyoteTimer > 0) {
    wick.coyoteTimer = Math.max(0, wick.coyoteTimer - dt);
  }

  // Trigger jump if buffered and within coyote window
  if (wick.jumpBufferTimer > 0 && wick.coyoteTimer > 0) {
    wick.vy = JUMP_VELOCITY;
    wick.onGround = false;
    wick.standingPlatformId = null;
    wick.coyoteTimer = 0;
    wick.jumpBufferTimer = 0;
    wick.jumpCutApplied = false;
    wick.bounced = false;
    events.jumped = true;
  }

  // Variable jump height: releasing early cuts upward velocity by 50%
  if (
    !wick.onGround &&
    !wick.bounced &&
    !wick.jumpCutApplied &&
    wick.vy > 0 &&
    (input.jumpReleased || !input.jumpHeld)
  ) {
    wick.vy *= VARIABLE_JUMP_CUT;
    wick.jumpCutApplied = true;
  }

  // Integrate horizontal position with wrap
  wick.x = wrapX(wick.x + wick.vx * dt);

  // Check if walked off platform
  if (wick.onGround && wick.standingPlatformId !== null) {
    const plat = platforms.find((p) => p.id === wick.standingPlatformId);
    if (!plat || plat.gone || plat.falling || !isHorizontallyOverlapping(wick.x, plat)) {
      wick.onGround = false;
      wick.standingPlatformId = null;
    }
  }

  // Vertical integration & one-way platform landing
  if (!wick.onGround) {
    const grav = wick.vy > 0 ? GRAVITY_RISE : GRAVITY_FALL;
    const prevY = wick.y;
    wick.vy = Math.max(-MAX_FALL_SPEED, wick.vy - grav * dt);
    wick.y += wick.vy * dt;

    if (wick.vy <= 0) {
      let landedPlat: Platform | null = null;
      let highestSurface = -Infinity;

      for (const plat of platforms) {
        if (plat.gone || plat.falling) continue;
        // One-way check: player feet crossed from >= plat.y to <= plat.y
        if (prevY >= plat.y - 0.08 && wick.y <= plat.y + 0.02) {
          if (isHorizontallyOverlapping(wick.x, plat) && plat.y > highestSurface) {
            highestSurface = plat.y;
            landedPlat = plat;
          }
        }
      }

      if (landedPlat) {
        wick.y = landedPlat.y;
        events.landedPlatform = landedPlat;

        if (landedPlat.type === 'bouncer') {
          wick.vy = BOUNCER_VELOCITY;
          wick.onGround = false;
          wick.standingPlatformId = null;
          wick.coyoteTimer = 0;
          wick.jumpCutApplied = false;
          wick.bounced = true;
          wick.landSquash = 0.85;
          landedPlat.bounceAnim = 1.0;
          events.bounced = true;
        } else {
          wick.vy = 0;
          wick.onGround = true;
          wick.standingPlatformId = landedPlat.id;
          wick.coyoteTimer = COYOTE_TIME;
          wick.jumpCutApplied = false;
          wick.bounced = false;
          wick.landSquash = 1.0;
          events.landed = true;

          if (landedPlat.type === 'crumble' && !landedPlat.triggered) {
            landedPlat.triggered = true;
            landedPlat.timer = 0;
            events.crumbled = true;
          } else if (landedPlat.type === 'cloud' && !landedPlat.triggered) {
            landedPlat.triggered = true;
            landedPlat.timer = 0;
          }

          // Consume jump buffer immediately on landing if player pressed jump slightly early
          if (wick.jumpBufferTimer > 0) {
            wick.vy = JUMP_VELOCITY;
            wick.onGround = false;
            wick.standingPlatformId = null;
            wick.coyoteTimer = 0;
            wick.jumpBufferTimer = 0;
            wick.jumpCutApplied = false;
            wick.bounced = false;
            events.jumped = true;
          }
        }
      }
    }
  }

  // Update animation state
  if (!wick.onGround) {
    wick.anim = wick.vy > 0 ? 'jump' : 'fall';
  } else if (wick.landSquash > 0.45) {
    wick.anim = 'land';
  } else if (Math.abs(wick.vx) > 0.35) {
    wick.anim = 'run';
  } else {
    wick.anim = 'idle';
  }

  return events;
}
