import { vec3 } from '../math';
import type { LevelDefinition, TileSpec, Vec3 } from '../types';

const PX = vec3(1, 0, 0);
const NX = vec3(-1, 0, 0);
const PY = vec3(0, 1, 0);
const NY = vec3(0, -1, 0);
const PZ = vec3(0, 0, 1);
const NZ = vec3(0, 0, -1);

function pillar(pos: Vec3, normal: Vec3): TileSpec {
  return { pos, normal, type: 'pillar' };
}

function ringZ0Pillars(excludeKeys: string[] = []): TileSpec[] {
  const candidates: Array<{ pos: Vec3; normal: Vec3 }> = [
    { pos: vec3(-1, 1, 0), normal: PY },
    { pos: vec3(0, 1, 0), normal: PY },
    { pos: vec3(1, 1, 0), normal: PY },
    { pos: vec3(1, 1, 0), normal: PX },
    { pos: vec3(1, 0, 0), normal: PX },
    { pos: vec3(1, -1, 0), normal: PX },
    { pos: vec3(1, -1, 0), normal: NY },
    { pos: vec3(0, -1, 0), normal: NY },
    { pos: vec3(-1, -1, 0), normal: NY },
    { pos: vec3(-1, -1, 0), normal: NX },
    { pos: vec3(-1, 0, 0), normal: NX },
    { pos: vec3(-1, 1, 0), normal: NX },
  ];
  return candidates
    .filter(
      (c) =>
        !excludeKeys.includes(
          `${c.pos.x},${c.pos.y},${c.pos.z}|${c.normal.x},${c.normal.y},${c.normal.z}`
        )
    )
    .map((c) => pillar(c.pos, c.normal));
}

export const CHAPTER_0_LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // LEVEL 1: Around the Corner
  // =========================================================================
  {
    id: 1,
    chapter: 0,
    cubeSize: 3,
    coordMode: 'centered',
    title: 'Around the Corner',
    subtitle: 'Wrap around cube edges to reach the Exit Portal',
    hint: 'Click/tap glowing tiles or use WASD / Arrow Keys. Step off an edge to wrap onto the adjacent face!',
    par: 7,
    start: {
      pos: vec3(-1, 1, 1),
      normal: PY,
      forward: NZ,
    },
    tiles: [
      pillar(vec3(0, 1, 1), PY),
      pillar(vec3(0, 1, 0), PY),
      pillar(vec3(1, 1, 1), PY),
      pillar(vec3(1, 1, 0), PY),
      pillar(vec3(1, 1, 1), PX),
      pillar(vec3(1, 0, 1), PX),
      pillar(vec3(1, 1, 0), PX),
      pillar(vec3(-1, 1, 1), NX),
      pillar(vec3(-1, 1, 0), NX),
      pillar(vec3(-1, 1, -1), NX),
      pillar(vec3(-1, 1, -1), NZ),
      pillar(vec3(0, 1, -1), NZ),
      pillar(vec3(1, 1, -1), NZ),
      { pos: vec3(1, 0, 0), normal: PX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 2: Twist of Fate
  // =========================================================================
  {
    id: 2,
    chapter: 0,
    cubeSize: 3,
    coordMode: 'centered',
    title: 'Twist of Fate',
    subtitle: 'Trigger a Slice Rotator Pad to bridge the chasm',
    hint: 'Step on the green/blue Rotator Pad to rotate the right slice 90° and open a bridge through the wall!',
    par: 5,
    start: {
      pos: vec3(-1, 1, -1),
      normal: PY,
      forward: PX,
    },
    tiles: [
      ...ringZ0Pillars(),
      {
        pos: vec3(0, 1, -1),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 1, turns: 1 },
      },
      { pos: vec3(0, 1, 1), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 3: Thin Ice & Arrows
  // =========================================================================
  {
    id: 3,
    chapter: 0,
    cubeSize: 3,
    coordMode: 'centered',
    title: 'Thin Ice & Arrows',
    subtitle: 'Follow One-Way chevrons across shattering Fragile Glass',
    hint: 'Fragile Glass shatters into a Void pit once you leave it. One-Way Arrows only allow entry & exit along their direction.',
    par: 8,
    start: {
      pos: vec3(-1, 1, 1),
      normal: PY,
      forward: PX,
    },
    tiles: [
      pillar(vec3(-1, 1, 0), PY),
      pillar(vec3(0, 1, 0), PY),
      pillar(vec3(1, 1, 0), PY),
      pillar(vec3(-1, 1, 1), NX),
      pillar(vec3(-1, 1, 1), PZ),
      pillar(vec3(0, 1, 1), PZ),

      { pos: vec3(0, 1, 1), normal: PY, type: 'fragile' },
      { pos: vec3(1, 1, 1), normal: PY, type: 'oneWay', dir: PX },
      { pos: vec3(1, 1, 1), normal: PX, type: 'fragile' },
      { pos: vec3(1, 1, 0), normal: PX, type: 'oneWay', dir: NZ },
      pillar(vec3(1, 0, 1), PX),
      pillar(vec3(1, 0, 0), PX),
      pillar(vec3(1, 0, -1), PX),
      { pos: vec3(1, 1, -1), normal: PX, type: 'fragile' },
      { pos: vec3(0, 1, -1), normal: PY, type: 'oneWay', dir: NX },
      pillar(vec3(1, 1, -1), NZ),
      { pos: vec3(-1, 1, -1), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 4: Warp & Blast
  // =========================================================================
  {
    id: 4,
    chapter: 0,
    cubeSize: 3,
    coordMode: 'centered',
    title: 'Warp & Blast',
    subtitle: 'Teleport to the Detonator and blast the Cracked Block',
    hint: 'Step into the cyan Portal to warp to its twin, hit the Detonator to shatter the Cracked Block, then warp back!',
    par: 6,
    start: {
      pos: vec3(-1, 1, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      { pos: vec3(1, 1, 0), normal: PY, type: 'exit' },
      { pos: vec3(0, 1, 0), normal: PY, type: 'cracked', linkId: 'blast1' },
      pillar(vec3(1, 1, -1), PY),
      pillar(vec3(1, 1, 1), PY),
      pillar(vec3(1, 1, 0), PX),

      { pos: vec3(-1, 1, 1), normal: PY, type: 'teleporter', pairId: 'A' },

      { pos: vec3(0, -1, 0), normal: NY, type: 'teleporter', pairId: 'A' },
      pillar(vec3(-1, -1, 0), NY),
      pillar(vec3(0, -1, 1), NY),
      pillar(vec3(0, -1, -1), NY),
      { pos: vec3(1, -1, 0), normal: NY, type: 'detonator', linkId: 'blast1' },
      pillar(vec3(1, -1, 1), NY),
      pillar(vec3(1, -1, -1), NY),
      pillar(vec3(1, -1, 0), PX),
    ],
  },

  // =========================================================================
  // LEVEL 5: Sky Hop
  // =========================================================================
  {
    id: 5,
    chapter: 0,
    cubeSize: 3,
    coordMode: 'centered',
    title: 'Sky Hop',
    subtitle: 'Collect the Hop Boost, leap the chasm for the Key, and rotate home',
    hint: 'Press Space (or tap Hop Boost) to leap 2 tiles over Void pits & Pillars. Collect the Key to unlock the Exit!',
    par: 6,
    start: {
      pos: vec3(-1, 1, 0),
      normal: PY,
      forward: PZ,
    },
    tiles: [
      { pos: vec3(-1, 1, 1), normal: PY, type: 'standard', pickup: 'hop' },

      { pos: vec3(0, 1, 1), normal: PY, type: 'void' },
      pillar(vec3(0, 1, 0), PY),
      { pos: vec3(0, 1, -1), normal: PY, type: 'void' },

      pillar(vec3(-1, 1, -1), PY),
      pillar(vec3(-1, 1, 1), PZ),
      pillar(vec3(-1, 1, 0), NX),
      pillar(vec3(-1, 1, 1), NX),

      pillar(vec3(1, 1, 0), PY),
      pillar(vec3(1, 1, 1), PX),
      pillar(vec3(1, 1, 1), PZ),
      pillar(vec3(1, 1, -1), NZ),
      pillar(vec3(1, 1, -1), PX),
      {
        pos: vec3(1, 1, 1),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 1, turns: -1 },
        pickup: 'key',
      },
      pillar(vec3(1, 0, -1), NZ),
      pillar(vec3(0, 0, -1), NZ),
      pillar(vec3(0, -1, -1), NZ),
      { pos: vec3(-1, -1, -1), normal: NZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 6: Master Cube
  // =========================================================================
  {
    id: 6,
    chapter: 0,
    cubeSize: 3,
    coordMode: 'centered',
    title: 'Master Cube',
    subtitle: 'Combine rotations, fragile paths, portals, blasts, and keys',
    hint: 'Cross the fragile bridge to twist the cube, grab the Key, warp to the Detonator, and race to the unlocked Exit!',
    par: 9,
    start: {
      pos: vec3(-1, 1, -1),
      normal: PY,
      forward: PX,
    },
    tiles: [
      ...ringZ0Pillars(),

      { pos: vec3(0, 1, -1), normal: PY, type: 'fragile' },
      {
        pos: vec3(1, 1, -1),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 1, turns: 1 },
      },

      pillar(vec3(1, 1, 1), PY),
      pillar(vec3(1, 1, 1), PX),
      pillar(vec3(1, 0, 1), PX),

      pillar(vec3(0, 1, 1), PY),
      { pos: vec3(0, 1, 1), normal: PZ, type: 'oneWay', dir: NX, pickup: 'key' },

      { pos: vec3(-1, 1, 1), normal: PZ, type: 'teleporter', pairId: 'M' },

      { pos: vec3(0, -1, -1), normal: NY, type: 'teleporter', pairId: 'M' },
      { pos: vec3(-1, -1, -1), normal: NY, type: 'fragile' },
      { pos: vec3(-1, -1, -1), normal: NZ, type: 'detonator', linkId: 'finale' },
      { pos: vec3(0, -1, -1), normal: NZ, type: 'teleporter', pairId: 'N' },

      pillar(vec3(1, -1, -1), NY),
      pillar(vec3(1, -1, -1), NZ),
      pillar(vec3(-1, -1, -1), NX),
      pillar(vec3(-1, 0, -1), NZ),
      pillar(vec3(0, 0, -1), NZ),
      pillar(vec3(-1, 0, -1), NX),

      { pos: vec3(-1, 0, 1), normal: PZ, type: 'teleporter', pairId: 'N' },
      pillar(vec3(-1, 0, 1), NX),

      { pos: vec3(0, 0, 1), normal: PZ, type: 'cracked', linkId: 'finale' },
      { pos: vec3(0, -1, 1), normal: PZ, type: 'exit' },
      pillar(vec3(-1, -1, 1), PZ),
      pillar(vec3(0, -1, 1), NY),
    ],
  },
];
