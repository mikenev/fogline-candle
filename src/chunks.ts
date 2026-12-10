import { BandId, PlatformType } from './types';

export interface ChunkStep {
  /** Horizontal offset from previous step (m). First step is 0 (anchored by seam). */
  dx: number;
  /** Vertical offset above previous step (m). First step is 0 (anchored by seam). */
  dy: number;
  /** Platform width (2.0..4.0 m). */
  width: number;
  type: PlatformType;
  moveDir?: 1 | -1;
}

export interface ChunkEmber {
  /** Platform index (0-based) within the chunk. */
  stepIndex: number;
  /** Horizontal offset from platform center (m). */
  ox: number;
  /** Vertical offset above platform surface (m). */
  oy: number;
}

export interface ChunkDef {
  id: string;
  band: BandId;
  steps: ChunkStep[];
  embers: ChunkEmber[];
  lanternStepIndex: number;
}

export interface BandGapRange {
  min: number;
  max: number;
}

export const BAND_GAP_RANGES: Record<BandId, BandGapRange> = {
  1: { min: 1.2, max: 1.5 },
  2: { min: 1.4, max: 1.7 },
  3: { min: 1.5, max: 1.8 },
  4: { min: 1.6, max: 1.9 },
};

export function getBandForHeight(heightM: number): BandId {
  if (heightM < 30) return 1;
  if (heightM < 70) return 2;
  if (heightM < 120) return 3;
  return 4;
}

// -----------------------------------------------------------------------------
// BAND 1: GARDEN (0-30 m)
// Target mix: 80% stone / 10% crumble / 10% mover / 0% bouncer / 0% cloud
// Gap range: 1.2 - 1.5 m | 12 chunks x 7 steps = 84 platforms (~9.6 m per chunk)
// Counts: 68 stone (81%), 8 crumble (9.5%), 8 mover (9.5%)
// -----------------------------------------------------------------------------
const GARDEN_CHUNKS: ChunkDef[] = [
  {
    id: 'garden-01',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.6, type: 'stone' },
      { dx: 2.3, dy: 1.3, width: 3.2, type: 'stone' },
      { dx: 2.4, dy: 1.35, width: 3.0, type: 'stone' },
      { dx: -2.2, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: -2.5, dy: 1.35, width: 3.0, type: 'stone' },
      { dx: 2.1, dy: 1.4, width: 3.4, type: 'stone' },
      { dx: 2.4, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.7 },
      { stepIndex: 3, ox: -0.4, oy: 0.75 },
      { stepIndex: 5, ox: 0.4, oy: 0.7 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-02',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.4, type: 'stone' },
      { dx: -2.4, dy: 1.25, width: 3.0, type: 'stone' },
      { dx: -2.6, dy: 1.35, width: 3.0, type: 'stone' },
      { dx: -2.5, dy: 1.4, width: 2.8, type: 'crumble' },
      { dx: -2.4, dy: 1.35, width: 3.2, type: 'stone' },
      { dx: 2.2, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: 2.4, dy: 1.4, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: -0.3, oy: 0.7 },
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0.3, oy: 0.7 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-03',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.5, type: 'stone' },
      { dx: 2.6, dy: 1.35, width: 3.0, type: 'stone' },
      { dx: -2.5, dy: 1.35, width: 2.8, type: 'mover', moveDir: 1 },
      { dx: 2.3, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: 2.4, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.3, dy: 1.35, width: 3.2, type: 'stone' },
      { dx: -2.1, dy: 1.4, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.75 },
      { stepIndex: 3, ox: 0, oy: 0.75 },
      { stepIndex: 4, ox: 0.4, oy: 0.8 },
      { stepIndex: 6, ox: -0.2, oy: 0.7 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'garden-04',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.8, type: 'stone' },
      { dx: 2.8, dy: 1.3, width: 3.0, type: 'stone' },
      { dx: 2.9, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: 2.8, dy: 1.45, width: 3.0, type: 'stone' },
      { dx: 2.7, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: -2.4, dy: 1.35, width: 2.8, type: 'crumble' },
      { dx: -2.3, dy: 1.4, width: 3.4, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.7 },
      { stepIndex: 2, ox: 0, oy: 0.7 },
      { stepIndex: 3, ox: 0, oy: 0.7 },
      { stepIndex: 4, ox: 0, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'garden-05',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.4, type: 'stone' },
      { dx: -2.2, dy: 1.3, width: 3.2, type: 'stone' },
      { dx: 2.5, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.4, dy: 1.45, width: 2.8, type: 'mover', moveDir: -1 },
      { dx: 2.4, dy: 1.35, width: 3.2, type: 'stone' },
      { dx: 2.5, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.2, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 0, ox: 0.5, oy: 0.7 },
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 4, ox: 0, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-06',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.6, type: 'stone' },
      { dx: 2.0, dy: 1.25, width: 3.0, type: 'stone' },
      { dx: 2.2, dy: 1.35, width: 2.8, type: 'crumble' },
      { dx: 2.4, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: -2.6, dy: 1.45, width: 3.0, type: 'stone' },
      { dx: -2.2, dy: 1.4, width: 2.8, type: 'mover', moveDir: 1 },
      { dx: 2.1, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.7 },
      { stepIndex: 2, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: -0.3, oy: 0.75 },
      { stepIndex: 6, ox: 0.3, oy: 0.75 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'garden-07',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.4, type: 'stone' },
      { dx: -2.6, dy: 1.35, width: 3.2, type: 'stone' },
      { dx: 2.7, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: 2.7, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.7, dy: 1.45, width: 3.2, type: 'stone' },
      { dx: -2.6, dy: 1.35, width: 2.8, type: 'crumble' },
      { dx: 2.3, dy: 1.4, width: 3.4, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.7 },
      { stepIndex: 2, ox: 0.4, oy: 0.75 },
      { stepIndex: 3, ox: 0, oy: 0.75 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
      { stepIndex: 6, ox: 0, oy: 0.7 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-08',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.5, type: 'stone' },
      { dx: 2.5, dy: 1.4, width: 2.8, type: 'mover', moveDir: -1 },
      { dx: 2.3, dy: 1.35, width: 3.2, type: 'stone' },
      { dx: -2.5, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.4, dy: 1.45, width: 3.0, type: 'stone' },
      { dx: 2.5, dy: 1.4, width: 2.8, type: 'crumble' },
      { dx: 2.2, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 3, ox: -0.3, oy: 0.75 },
      { stepIndex: 4, ox: 0.3, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-09',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.6, type: 'stone' },
      { dx: -2.5, dy: 1.3, width: 3.2, type: 'stone' },
      { dx: -2.5, dy: 1.35, width: 3.0, type: 'stone' },
      { dx: 2.2, dy: 1.45, width: 2.8, type: 'mover', moveDir: 1 },
      { dx: 2.4, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: 2.4, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.3, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.75 },
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 4, ox: 0, oy: 0.75 },
      { stepIndex: 5, ox: 0.3, oy: 0.7 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-10',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.4, type: 'stone' },
      { dx: 2.4, dy: 1.35, width: 2.8, type: 'crumble' },
      { dx: 2.4, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: 2.6, dy: 1.45, width: 3.0, type: 'stone' },
      { dx: -2.3, dy: 1.4, width: 2.8, type: 'mover', moveDir: -1 },
      { dx: -2.4, dy: 1.4, width: 3.2, type: 'stone' },
      { dx: 2.5, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0.3, oy: 0.7 },
      { stepIndex: 3, ox: 0, oy: 0.75 },
      { stepIndex: 5, ox: -0.3, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'garden-11',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.5, type: 'stone' },
      { dx: -2.8, dy: 1.4, width: 3.0, type: 'stone' },
      { dx: -2.8, dy: 1.45, width: 3.0, type: 'stone' },
      { dx: -2.7, dy: 1.4, width: 2.8, type: 'crumble' },
      { dx: -2.5, dy: 1.45, width: 3.2, type: 'stone' },
      { dx: 2.3, dy: 1.4, width: 2.8, type: 'mover', moveDir: 1 },
      { dx: 2.2, dy: 1.45, width: 3.2, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.75 },
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 4, ox: 0, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'garden-12',
    band: 1,
    steps: [
      { dx: 0, dy: 0, width: 3.4, type: 'stone' },
      { dx: 2.2, dy: 1.35, width: 3.0, type: 'stone' },
      { dx: -2.4, dy: 1.4, width: 2.8, type: 'crumble' },
      { dx: 2.5, dy: 1.45, width: 3.0, type: 'stone' },
      { dx: 2.4, dy: 1.4, width: 2.8, type: 'mover', moveDir: -1 },
      { dx: -2.5, dy: 1.45, width: 3.2, type: 'stone' },
      { dx: 2.3, dy: 1.5, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.7 },
      { stepIndex: 2, ox: 0, oy: 0.8 },
      { stepIndex: 3, ox: 0, oy: 0.75 },
      { stepIndex: 5, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 5,
  },
];

// -----------------------------------------------------------------------------
// BAND 2: BELFRY (30-70 m)
// Target mix: 50% stone / 25% crumble / 15% mover / 10% bouncer / 0% cloud
// Gap range: 1.4 - 1.7 m | 12 chunks x 7 steps = 84 platforms (~10.5 m per chunk)
// Counts: 42 stone (50%), 21 crumble (25%), 13 mover (15.5%), 8 bouncer (9.5%)
// -----------------------------------------------------------------------------
const BELFRY_CHUNKS: ChunkDef[] = [
  {
    id: 'belfry-01',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.2, type: 'stone' },
      { dx: 2.5, dy: 1.45, width: 2.6, type: 'crumble' },
      { dx: 2.4, dy: 1.5, width: 2.8, type: 'stone' },
      { dx: -2.6, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: -2.4, dy: 1.5, width: 3.0, type: 'stone' },
      { dx: 2.3, dy: 1.6, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: 2.4, dy: 1.55, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 3, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: 0.3, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'belfry-02',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: -2.4, dy: 1.5, width: 2.6, type: 'bouncer' },
      { dx: 2.5, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: 2.4, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: -2.3, dy: 1.55, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.6, width: 2.6, type: 'crumble' },
      { dx: 2.4, dy: 1.55, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.4 },
      { stepIndex: 2, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'belfry-03',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.2, type: 'stone' },
      { dx: 2.6, dy: 1.5, width: 2.6, type: 'mover', moveDir: -1 },
      { dx: 2.4, dy: 1.55, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: 2.3, dy: 1.6, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: -2.4, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: -2.2, dy: 1.55, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 2,
  },
  {
    id: 'belfry-04',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: 2.7, dy: 1.45, width: 2.6, type: 'crumble' },
      { dx: 2.8, dy: 1.55, width: 2.8, type: 'stone' },
      { dx: 2.7, dy: 1.6, width: 2.5, type: 'bouncer' },
      { dx: 2.6, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: -2.4, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: -2.5, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 3, ox: 0, oy: 1.5 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'belfry-05',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: -2.5, dy: 1.5, width: 2.6, type: 'crumble' },
      { dx: 2.4, dy: 1.55, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: -2.4, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: -2.6, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: 2.5, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: 2.5, dy: 1.65, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 3, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
      { stepIndex: 5, ox: 0.3, oy: 0.75 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'belfry-06',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: 2.4, dy: 1.5, width: 2.6, type: 'bouncer' },
      { dx: -2.4, dy: 1.65, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.55, width: 2.6, type: 'mover', moveDir: -1 },
      { dx: 2.4, dy: 1.55, width: 2.8, type: 'stone' },
      { dx: 2.6, dy: 1.6, width: 2.6, type: 'crumble' },
      { dx: -2.5, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.6 },
      { stepIndex: 2, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'belfry-07',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.2, type: 'stone' },
      { dx: -2.6, dy: 1.5, width: 2.6, type: 'crumble' },
      { dx: -2.5, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: 2.5, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: 2.4, dy: 1.55, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: 2.3, dy: 1.6, width: 2.6, type: 'bouncer' },
      { dx: -2.4, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.75 },
      { stepIndex: 5, ox: 0, oy: 1.5 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'belfry-08',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: 2.5, dy: 1.5, width: 2.6, type: 'mover', moveDir: -1 },
      { dx: -2.4, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: -2.6, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: 2.5, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: 2.4, dy: 1.6, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: -2.5, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.75 },
      { stepIndex: 6, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'belfry-09',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: -2.7, dy: 1.5, width: 2.6, type: 'crumble' },
      { dx: -2.6, dy: 1.55, width: 2.8, type: 'stone' },
      { dx: 2.4, dy: 1.6, width: 2.5, type: 'bouncer' },
      { dx: 2.5, dy: 1.65, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: 2.4, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 2, ox: 0, oy: 0.75 },
      { stepIndex: 3, ox: 0, oy: 1.6 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'belfry-10',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.2, type: 'stone' },
      { dx: 2.5, dy: 1.5, width: 2.6, type: 'crumble' },
      { dx: 2.4, dy: 1.55, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: 2.5, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: -2.6, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: -2.4, dy: 1.6, width: 2.6, type: 'mover', moveDir: -1 },
      { dx: 2.4, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 3, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'belfry-11',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: -2.4, dy: 1.5, width: 2.5, type: 'bouncer' },
      { dx: -2.5, dy: 1.65, width: 2.6, type: 'crumble' },
      { dx: 2.4, dy: 1.6, width: 2.8, type: 'stone' },
      { dx: 2.5, dy: 1.55, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: -2.5, dy: 1.6, width: 2.6, type: 'crumble' },
      { dx: -2.3, dy: 1.6, width: 3.0, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.5 },
      { stepIndex: 3, ox: 0, oy: 0.75 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
      { stepIndex: 6, ox: 0, oy: 0.75 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'belfry-12',
    band: 2,
    steps: [
      { dx: 0, dy: 0, width: 3.0, type: 'stone' },
      { dx: 2.6, dy: 1.55, width: 2.6, type: 'crumble' },
      { dx: -2.4, dy: 1.55, width: 2.6, type: 'mover', moveDir: -1 },
      { dx: 2.4, dy: 1.6, width: 2.5, type: 'bouncer' },
      { dx: 2.5, dy: 1.65, width: 2.8, type: 'stone' },
      { dx: -2.4, dy: 1.6, width: 2.6, type: 'mover', moveDir: 1 },
      { dx: -2.5, dy: 1.65, width: 2.6, type: 'bouncer' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.8 },
      { stepIndex: 3, ox: 0, oy: 1.5 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
      { stepIndex: 6, ox: 0, oy: 1.4 },
    ],
    lanternStepIndex: 4,
  },
];

// -----------------------------------------------------------------------------
// BAND 3: STORMDECK (70-120 m)
// Target mix: 35% stone / 25% crumble / 20% mover / 10% bouncer / 10% cloud
// Gap range: 1.5 - 1.8 m | 12 chunks x 6 steps = 72 platforms (~10.0 m per chunk)
// Counts: 25 stone (34.7%), 18 crumble (25%), 15 mover (20.8%), 7 bouncer (9.7%), 7 cloud (9.7%)
// -----------------------------------------------------------------------------
const STORMDECK_CHUNKS: ChunkDef[] = [
  {
    id: 'stormdeck-01',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: 2.6, dy: 1.6, width: 2.4, type: 'crumble' },
      { dx: 2.5, dy: 1.65, width: 2.5, type: 'mover', moveDir: 1 },
      { dx: -2.5, dy: 1.7, width: 2.6, type: 'cloud' },
      { dx: -2.4, dy: 1.65, width: 2.4, type: 'crumble' },
      { dx: 2.5, dy: 1.7, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'stormdeck-02',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: -2.6, dy: 1.6, width: 2.4, type: 'bouncer' },
      { dx: 2.5, dy: 1.7, width: 2.6, type: 'cloud' },
      { dx: 2.4, dy: 1.65, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: -2.6, dy: 1.7, width: 2.4, type: 'crumble' },
      { dx: -2.5, dy: 1.65, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.6 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'stormdeck-03',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: 2.5, dy: 1.6, width: 2.5, type: 'mover', moveDir: 1 },
      { dx: 2.3, dy: 1.65, width: 2.4, type: 'crumble' },
      { dx: -2.6, dy: 1.7, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.65, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: 2.6, dy: 1.75, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.8 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'stormdeck-04',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: -2.8, dy: 1.65, width: 2.6, type: 'cloud' },
      { dx: -2.7, dy: 1.7, width: 2.4, type: 'crumble' },
      { dx: -2.6, dy: 1.65, width: 2.4, type: 'bouncer' },
      { dx: -2.5, dy: 1.75, width: 2.8, type: 'stone' },
      { dx: 2.5, dy: 1.7, width: 2.4, type: 'crumble' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 1.6 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'stormdeck-05',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: 2.5, dy: 1.6, width: 2.4, type: 'crumble' },
      { dx: -2.4, dy: 1.65, width: 2.5, type: 'mover', moveDir: 1 },
      { dx: 2.4, dy: 1.7, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: -2.6, dy: 1.7, width: 2.6, type: 'stone' },
      { dx: 2.5, dy: 1.75, width: 2.4, type: 'crumble' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
      { stepIndex: 0, ox: 0.4, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'stormdeck-06',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.65, width: 2.4, type: 'crumble' },
      { dx: 2.5, dy: 1.65, width: 2.4, type: 'bouncer' },
      { dx: 2.6, dy: 1.75, width: 2.6, type: 'cloud' },
      { dx: -2.5, dy: 1.7, width: 2.8, type: 'stone' },
      { dx: -2.4, dy: 1.7, width: 2.5, type: 'mover', moveDir: 1 },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 1.6 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'stormdeck-07',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: 2.7, dy: 1.65, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: 2.6, dy: 1.7, width: 2.4, type: 'crumble' },
      { dx: 2.5, dy: 1.7, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.75, width: 2.6, type: 'cloud' },
      { dx: -2.6, dy: 1.7, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.8 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 3,
  },
  {
    id: 'stormdeck-08',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.6, width: 2.4, type: 'crumble' },
      { dx: -2.4, dy: 1.65, width: 2.5, type: 'mover', moveDir: 1 },
      { dx: 2.5, dy: 1.7, width: 2.4, type: 'bouncer' },
      { dx: 2.6, dy: 1.75, width: 2.4, type: 'crumble' },
      { dx: -2.5, dy: 1.7, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 1.6 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'stormdeck-09',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: 2.5, dy: 1.65, width: 2.6, type: 'cloud' },
      { dx: -2.4, dy: 1.7, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: 2.5, dy: 1.7, width: 2.4, type: 'crumble' },
      { dx: 2.6, dy: 1.75, width: 2.8, type: 'stone' },
      { dx: -2.5, dy: 1.7, width: 2.5, type: 'mover', moveDir: 1 },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 4,
  },
  {
    id: 'stormdeck-10',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: -2.6, dy: 1.65, width: 2.4, type: 'bouncer' },
      { dx: -2.5, dy: 1.7, width: 2.4, type: 'crumble' },
      { dx: 2.4, dy: 1.7, width: 2.5, type: 'mover', moveDir: 1 },
      { dx: 2.5, dy: 1.75, width: 2.4, type: 'crumble' },
      { dx: -2.4, dy: 1.7, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.6 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'stormdeck-11',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.8, type: 'stone' },
      { dx: 2.5, dy: 1.6, width: 2.4, type: 'crumble' },
      { dx: 2.4, dy: 1.7, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: -2.5, dy: 1.7, width: 2.6, type: 'cloud' },
      { dx: 2.4, dy: 1.75, width: 2.4, type: 'bouncer' },
      { dx: -2.5, dy: 1.75, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 1.6 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'stormdeck-12',
    band: 3,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: -2.5, dy: 1.65, width: 2.5, type: 'mover', moveDir: 1 },
      { dx: -2.4, dy: 1.7, width: 2.4, type: 'crumble' },
      { dx: 2.5, dy: 1.75, width: 2.5, type: 'mover', moveDir: -1 },
      { dx: 2.4, dy: 1.75, width: 2.4, type: 'bouncer' },
      { dx: -2.5, dy: 1.75, width: 2.8, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 1.6 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
      { stepIndex: 0, ox: -0.3, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
];

// -----------------------------------------------------------------------------
// BAND 4: STARSPIRE (120 m+)
// Target mix: 25% stone / 30% crumble / 20% mover / 10% bouncer / 15% cloud
// Gap range: 1.6 - 1.9 m | 12 chunks x 6 steps = 72 platforms (~10.5 m per chunk)
// Counts: 18 stone (25%), 22 crumble (30.6%), 14 mover (19.4%), 7 bouncer (9.7%), 11 cloud (15.3%)
// -----------------------------------------------------------------------------
const STARSPIRE_CHUNKS: ChunkDef[] = [
  {
    id: 'starspire-01',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: 2.7, dy: 1.7, width: 2.2, type: 'crumble' },
      { dx: 2.6, dy: 1.75, width: 2.4, type: 'cloud' },
      { dx: -2.5, dy: 1.8, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: -2.6, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: 2.5, dy: 1.85, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'starspire-02',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.5, type: 'stone' },
      { dx: -2.6, dy: 1.7, width: 2.3, type: 'bouncer' },
      { dx: 2.7, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: 2.6, dy: 1.8, width: 2.4, type: 'cloud' },
      { dx: -2.5, dy: 1.85, width: 2.4, type: 'mover', moveDir: -1 },
      { dx: -2.6, dy: 1.8, width: 2.2, type: 'crumble' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.65 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 0,
  },
  {
    id: 'starspire-03',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: 2.6, dy: 1.7, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: -2.5, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: -2.6, dy: 1.8, width: 2.4, type: 'cloud' },
      { dx: 2.5, dy: 1.85, width: 2.2, type: 'crumble' },
      { dx: 2.6, dy: 1.8, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'starspire-04',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.5, type: 'stone' },
      { dx: -2.8, dy: 1.75, width: 2.2, type: 'crumble' },
      { dx: -2.7, dy: 1.8, width: 2.3, type: 'bouncer' },
      { dx: -2.7, dy: 1.85, width: 2.4, type: 'cloud' },
      { dx: -2.5, dy: 1.8, width: 2.4, type: 'mover', moveDir: -1 },
      { dx: 2.6, dy: 1.85, width: 2.2, type: 'crumble' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 1.65 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 0,
  },
  {
    id: 'starspire-05',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: 2.5, dy: 1.7, width: 2.4, type: 'cloud' },
      { dx: 2.5, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: -2.5, dy: 1.8, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: 2.4, dy: 1.85, width: 2.4, type: 'mover', moveDir: -1 },
      { dx: -2.6, dy: 1.85, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'starspire-06',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: -2.6, dy: 1.75, width: 2.2, type: 'crumble' },
      { dx: 2.6, dy: 1.75, width: 2.3, type: 'bouncer' },
      { dx: 2.6, dy: 1.85, width: 2.2, type: 'crumble' },
      { dx: -2.5, dy: 1.8, width: 2.4, type: 'cloud' },
      { dx: -2.5, dy: 1.85, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 1.65 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'starspire-07',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.5, type: 'stone' },
      { dx: 2.6, dy: 1.75, width: 2.2, type: 'crumble' },
      { dx: -2.5, dy: 1.8, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: 2.5, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: 2.6, dy: 1.85, width: 2.4, type: 'cloud' },
      { dx: -2.5, dy: 1.85, width: 2.4, type: 'mover', moveDir: -1 },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 0, ox: 0.3, oy: 0.8 },
    ],
    lanternStepIndex: 0,
  },
  {
    id: 'starspire-08',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: -2.7, dy: 1.75, width: 2.4, type: 'cloud' },
      { dx: -2.6, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: 2.5, dy: 1.8, width: 2.3, type: 'bouncer' },
      { dx: 2.6, dy: 1.85, width: 2.2, type: 'crumble' },
      { dx: -2.5, dy: 1.85, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 1.65 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'starspire-09',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.5, type: 'stone' },
      { dx: 2.5, dy: 1.75, width: 2.4, type: 'mover', moveDir: -1 },
      { dx: 2.5, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: -2.5, dy: 1.85, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: -2.6, dy: 1.8, width: 2.4, type: 'cloud' },
      { dx: 2.6, dy: 1.85, width: 2.2, type: 'crumble' },
    ],
    embers: [
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 0,
  },
  {
    id: 'starspire-10',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: -2.6, dy: 1.75, width: 2.3, type: 'bouncer' },
      { dx: -2.6, dy: 1.85, width: 2.2, type: 'crumble' },
      { dx: 2.5, dy: 1.8, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: 2.6, dy: 1.85, width: 2.2, type: 'crumble' },
      { dx: -2.5, dy: 1.85, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 1.65 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 0.85 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
  {
    id: 'starspire-11',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.5, type: 'stone' },
      { dx: 2.6, dy: 1.75, width: 2.4, type: 'cloud' },
      { dx: -2.6, dy: 1.8, width: 2.2, type: 'crumble' },
      { dx: 2.5, dy: 1.85, width: 2.3, type: 'bouncer' },
      { dx: -2.5, dy: 1.85, width: 2.4, type: 'mover', moveDir: -1 },
      { dx: 2.5, dy: 1.85, width: 2.2, type: 'crumble' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 3, ox: 0, oy: 1.65 },
      { stepIndex: 5, ox: 0, oy: 0.85 },
    ],
    lanternStepIndex: 0,
  },
  {
    id: 'starspire-12',
    band: 4,
    steps: [
      { dx: 0, dy: 0, width: 2.6, type: 'stone' },
      { dx: -2.5, dy: 1.75, width: 2.2, type: 'crumble' },
      { dx: 2.5, dy: 1.8, width: 2.4, type: 'cloud' },
      { dx: 2.5, dy: 1.85, width: 2.4, type: 'mover', moveDir: 1 },
      { dx: -2.5, dy: 1.85, width: 2.3, type: 'bouncer' },
      { dx: -2.6, dy: 1.85, width: 2.6, type: 'stone' },
    ],
    embers: [
      { stepIndex: 1, ox: 0, oy: 0.85 },
      { stepIndex: 2, ox: 0, oy: 0.85 },
      { stepIndex: 4, ox: 0, oy: 1.65 },
      { stepIndex: 5, ox: 0, oy: 0.8 },
    ],
    lanternStepIndex: 5,
  },
];

export const CHUNKS_BY_BAND: Record<BandId, ChunkDef[]> = {
  1: GARDEN_CHUNKS,
  2: BELFRY_CHUNKS,
  3: STORMDECK_CHUNKS,
  4: STARSPIRE_CHUNKS,
};

export const ALL_CHUNKS: ChunkDef[] = [
  ...GARDEN_CHUNKS,
  ...BELFRY_CHUNKS,
  ...STORMDECK_CHUNKS,
  ...STARSPIRE_CHUNKS,
];
