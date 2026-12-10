export const LOGICAL_WIDTH = 360;
export const LOGICAL_HEIGHT = 640;
export const PX_PER_METER = 32;

export const WORLD_WIDTH = LOGICAL_WIDTH / PX_PER_METER; // 11.25 m
export const WORLD_HEIGHT = LOGICAL_HEIGHT / PX_PER_METER; // 20.0 m

export const FIXED_DT = 1 / 60;
export const MAX_FRAME_DT = 0.1;

// Player (Wick) physics - DESIGN.md Section 4
export const WICK_WIDTH = 0.6; // m
export const WICK_HEIGHT = 0.9; // m
export const RUN_SPEED = 5.0; // m/s
export const GROUND_ACCEL = 40.0; // m/s^2
export const AIR_CONTROL = 0.7; // 70% of ground
export const AIR_ACCEL = GROUND_ACCEL * AIR_CONTROL; // 28.0 m/s^2
export const JUMP_VELOCITY = 11.0; // m/s (peak ~2.017 m)
export const GRAVITY_RISE = 30.0; // m/s^2
export const GRAVITY_FALL = 45.0; // m/s^2
export const MAX_FALL_SPEED = 18.0; // m/s
export const COYOTE_TIME = 0.1; // 100 ms
export const JUMP_BUFFER_TIME = 0.12; // 120 ms
export const VARIABLE_JUMP_CUT = 0.5; // cut upward velocity by 50%

// Camera
export const CAMERA_PLAYER_RATIO = 0.4; // player kept at 40% from bottom (8.0 m)
export const INITIAL_CAMERA_Y = -5.0; // spawn at y=0 sits 5m above bottom, fog at -4m visible

// Fog - DESIGN.md Section 4
export const FOG_START_Y = -4.0; // 4 m below spawn
export const FOG_FLOOR_Y = -4.0; // spawn level - 4 m
export const FOG_BASE_SPEED = 0.6; // m/s
export const FOG_RAMP_PER_10S = 0.05; // +0.05 m/s every 10 s
export const FOG_MAX_SPEED = 2.0; // m/s cap
export const FOG_CATCHUP_GAP = 12.0; // m below player
export const FOG_CATCHUP_MULT = 3.0; // 3x speed when gap > 12 m
export const FOG_NEAR_WARN_GAP = 3.0; // screen tints & audio muffles within 3 m

// Platforms - DESIGN.md Section 4
export const PLATFORM_THICKNESS = 0.42; // m visual thickness
export const CRUMBLE_DURATION = 0.6; // s after landing
export const MOVER_SPEED = 2.0; // m/s
export const MOVER_RANGE = 3.0; // m total travel (±1.5 m from base)
export const BOUNCER_VELOCITY = 17.0; // m/s (~4.82 m apex)
export const CLOUD_DURATION = 1.5; // s after standing

// Pickups - DESIGN.md Section 4
export const LANTERN_PUSH_M = 5.0; // m
export const LANTERN_PAUSE_S = 0.5; // s
export const EMBER_SCORE = 10; // +10 score per ember

// Height bands & Summit
export const BAND_THRESHOLDS = [0, 30, 70, 120] as const;
export const MILESTONES = [30, 70, 120, 200] as const;
export const SUMMIT_HEIGHT = 200;

export const BAND_NAMES: Record<1 | 2 | 3 | 4, string> = {
  1: 'Garden',
  2: 'Belfry',
  3: 'Stormdeck',
  4: 'Starspire',
};

// Reachability constraints
export const MAX_REACH_DY = 1.9; // m
export const MAX_REACH_DX = 3.5; // m (with wrap)
