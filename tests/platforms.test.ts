import { describe, expect, it } from 'vitest';
import { getBandForHeight } from '../src/chunks';
import { FIXED_DT, MOVER_RANGE, MOVER_SPEED } from '../src/constants';
import { createWick, stepWickPhysics, updatePlatforms } from '../src/physics';
import { InputState, Platform } from '../src/types';

function makePlat(type: Platform['type'], x = 5.0, y = 2.0, width = 3.0): Platform {
  return {
    id: 1,
    type,
    x,
    y,
    prevX: x,
    prevY: y,
    width,
    baseX: x,
    moveDir: 1,
    moveRange: type === 'mover' ? MOVER_RANGE : 0,
    moveSpeed: type === 'mover' ? MOVER_SPEED : 0,
    triggered: false,
    timer: 0,
    falling: false,
    vy: 0,
    gone: false,
    bounceAnim: 0,
  };
}

const idle: InputState = {
  left: false,
  right: false,
  jumpHeld: false,
  jumpPressed: false,
  jumpReleased: false,
};

describe('M4: All 5 platform behaviors & band transitions', () => {
  it('crumble platform shakes on landing and falls after 0.6 s', () => {
    const crumble = makePlat('crumble', 5.0, 2.0);
    const wick = createWick(5.0, 2.4);
    wick.onGround = false;
    wick.vy = -5.0;

    // Land on crumble
    for (let f = 0; f < 10; f++) {
      updatePlatforms([crumble], FIXED_DT);
      stepWickPhysics(wick, idle, [crumble], FIXED_DT);
    }
    expect(crumble.triggered).toBe(true);
    expect(crumble.falling).toBe(false);

    // Step 0.6 s (36 frames)
    for (let f = 0; f < 36; f++) {
      updatePlatforms([crumble], FIXED_DT);
      stepWickPhysics(wick, idle, [crumble], FIXED_DT);
    }
    expect(crumble.falling).toBe(true);
    expect(crumble.y).toBeLessThan(2.0);
  });

  it('mover slides horizontally at 2 m/s over a 3 m range and carries Wick', () => {
    const mover = makePlat('mover', 5.0, 2.0);
    const wick = createWick(5.0, 2.0);
    wick.onGround = true;
    wick.standingPlatformId = mover.id;

    let minX = mover.x;
    let maxX = mover.x;

    // Run for 3 seconds (one full 3m back-and-forth cycle = 6m travel at 2 m/s)
    for (let f = 0; f < 180; f++) {
      updatePlatforms([mover], FIXED_DT);
      stepWickPhysics(wick, idle, [mover], FIXED_DT);
      minX = Math.min(minX, mover.x);
      maxX = Math.max(maxX, mover.x);
    }

    expect(maxX - minX).toBeCloseTo(3.0, 1);
    expect(Math.abs(wick.x - mover.x)).toBeLessThan(0.05);
  });

  it('bouncer auto-launches Wick to ~4.8 m above platform', () => {
    const bouncer = makePlat('bouncer', 5.0, 2.0);
    const wick = createWick(5.0, 2.5);
    wick.onGround = false;
    wick.vy = -6.0;

    let maxY = 2.0;
    let bounced = false;
    for (let f = 0; f < 90; f++) {
      updatePlatforms([bouncer], FIXED_DT);
      const ev = stepWickPhysics(wick, idle, [bouncer], FIXED_DT);
      if (ev.bounced) bounced = true;
      maxY = Math.max(maxY, wick.y);
    }

    expect(bounced).toBe(true);
    expect(maxY - 2.0).toBeGreaterThan(4.6);
    expect(maxY - 2.0).toBeLessThan(5.05);
  });

  it('cloud platform vanishes 1.5 s after standing on it', () => {
    const cloud = makePlat('cloud', 5.0, 2.0);
    const wick = createWick(5.0, 2.3);
    wick.onGround = false;
    wick.vy = -5.0;

    // Land
    for (let f = 0; f < 8; f++) {
      updatePlatforms([cloud], FIXED_DT);
      stepWickPhysics(wick, idle, [cloud], FIXED_DT);
    }
    expect(cloud.triggered).toBe(true);
    expect(cloud.gone).toBe(false);

    // 1.2 s -> still present
    for (let f = 0; f < 72; f++) {
      updatePlatforms([cloud], FIXED_DT);
      stepWickPhysics(wick, idle, [cloud], FIXED_DT);
    }
    expect(cloud.gone).toBe(false);

    // +0.35 s -> vanished
    for (let f = 0; f < 22; f++) {
      updatePlatforms([cloud], FIXED_DT);
      stepWickPhysics(wick, idle, [cloud], FIXED_DT);
    }
    expect(cloud.gone).toBe(true);
  });

  it('switches height bands at 30 / 70 / 120 m', () => {
    expect(getBandForHeight(0)).toBe(1);
    expect(getBandForHeight(29.9)).toBe(1);
    expect(getBandForHeight(30)).toBe(2);
    expect(getBandForHeight(69.9)).toBe(2);
    expect(getBandForHeight(70)).toBe(3);
    expect(getBandForHeight(119.9)).toBe(3);
    expect(getBandForHeight(120)).toBe(4);
    expect(getBandForHeight(200)).toBe(4);
  });
});
