import { describe, expect, it } from 'vitest';
import { FIXED_DT, WORLD_WIDTH } from '../src/constants';
import { createWick, stepWickPhysics, wrappedDistX, wrapX } from '../src/physics';
import { InputState, Platform } from '../src/types';

function makeGround(y = 0, width = WORLD_WIDTH, x = WORLD_WIDTH * 0.5): Platform {
  return {
    id: 0,
    type: 'stone',
    x,
    y,
    prevX: x,
    prevY: y,
    width,
    baseX: x,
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
  };
}

const idleInput = (): InputState => ({
  left: false,
  right: false,
  jumpHeld: false,
  jumpPressed: false,
  jumpReleased: false,
});

describe('M1: Wick physics & movement', () => {
  it('full hold jump reaches ~2.0 m', () => {
    const wick = createWick(5.0, 0);
    const platforms = [makeGround()];
    let maxY = 0;

    for (let f = 0; f < 60; f++) {
      const inp: InputState = {
        left: false,
        right: false,
        jumpHeld: true,
        jumpPressed: f === 0,
        jumpReleased: false,
      };
      stepWickPhysics(wick, inp, platforms, FIXED_DT);
      maxY = Math.max(maxY, wick.y);
    }

    expect(maxY).toBeGreaterThan(1.9);
    expect(maxY).toBeLessThan(2.15);
  });

  it('short tap jump cuts velocity by 50% and reaches ~1.0 m', () => {
    const wick = createWick(5.0, 0);
    const platforms = [makeGround()];
    let maxY = 0;

    // Hold jump for 4 frames (~67 ms), then release
    for (let f = 0; f < 60; f++) {
      const inp: InputState = {
        left: false,
        right: false,
        jumpHeld: f < 4,
        jumpPressed: f === 0,
        jumpReleased: f === 4,
      };
      stepWickPhysics(wick, inp, platforms, FIXED_DT);
      maxY = Math.max(maxY, wick.y);
    }

    expect(maxY).toBeGreaterThan(0.8);
    expect(maxY).toBeLessThan(1.25);
  });

  it('coyote time allows jumping within 100 ms after walking off edge', () => {
    const wick = createWick(2.0, 5.0);
    wick.standingPlatformId = 1;
    const plat: Platform = { ...makeGround(5.0, 2.0, 2.0), id: 1 };

    // Walk off to the right until offGround
    for (let f = 0; f < 30 && wick.onGround; f++) {
      stepWickPhysics(
        wick,
        { left: false, right: true, jumpHeld: false, jumpPressed: false, jumpReleased: false },
        [plat],
        FIXED_DT
      );
    }
    expect(wick.onGround).toBe(false);

    // Wait 3 frames (50 ms < 100 ms coyote), then jump
    for (let f = 0; f < 3; f++) {
      stepWickPhysics(wick, idleInput(), [plat], FIXED_DT);
    }
    const ev = stepWickPhysics(
      wick,
      { left: false, right: false, jumpHeld: true, jumpPressed: true, jumpReleased: false },
      [plat],
      FIXED_DT
    );
    expect(ev.jumped).toBe(true);
    expect(wick.vy).toBeGreaterThan(9);
  });

  it('jump buffer triggers jump upon landing within 120 ms', () => {
    const wick = createWick(5.0, 0.5);
    wick.onGround = false;
    wick.coyoteTimer = 0;
    wick.vy = -8.0;
    const platforms = [makeGround(0)];

    // Press jump in midair (~60 ms before landing)
    let jumpedOnLand = false;
    for (let f = 0; f < 10; f++) {
      const ev = stepWickPhysics(
        wick,
        {
          left: false,
          right: false,
          jumpHeld: true,
          jumpPressed: f === 0,
          jumpReleased: false,
        },
        platforms,
        FIXED_DT
      );
      if (ev.jumped) jumpedOnLand = true;
    }
    expect(jumpedOnLand).toBe(true);
  });

  it('wraps horizontally in both directions seamlessly', () => {
    const wick = createWick(0.1, 0);
    const platforms = [makeGround()];
    // Move left past 0
    for (let f = 0; f < 15; f++) {
      stepWickPhysics(
        wick,
        { left: true, right: false, jumpHeld: false, jumpPressed: false, jumpReleased: false },
        platforms,
        FIXED_DT
      );
    }
    expect(wick.x).toBeGreaterThan(WORLD_WIDTH * 0.5);

    // Move right past WORLD_WIDTH
    const wick2 = createWick(WORLD_WIDTH - 0.1, 0);
    for (let f = 0; f < 15; f++) {
      stepWickPhysics(
        wick2,
        { left: false, right: true, jumpHeld: false, jumpPressed: false, jumpReleased: false },
        platforms,
        FIXED_DT
      );
    }
    expect(wick2.x).toBeLessThan(WORLD_WIDTH * 0.5);

    expect(wrappedDistX(0.2, WORLD_WIDTH - 0.2)).toBeCloseTo(0.4, 5);
    expect(wrapX(-0.5)).toBeCloseTo(WORLD_WIDTH - 0.5, 5);
  });
});
