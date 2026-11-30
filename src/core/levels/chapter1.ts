import { vec3 } from '../math';
import type { LevelDefinition, TileSpec, Vec3 } from '../types';

const PX = vec3(1, 0, 0);
const NX = vec3(-1, 0, 0);
const PY = vec3(0, 1, 0);
const NY = vec3(0, -1, 0);
const PZ = vec3(0, 0, 1);
const NZ = vec3(0, 0, -1);

function p(pos: Vec3, normal: Vec3): TileSpec {
  return { pos, normal, type: 'pillar' };
}

function v(pos: Vec3, normal: Vec3): TileSpec {
  return { pos, normal, type: 'void' };
}

export const CHAPTER_1_LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // LEVEL 7: Pocket Cube (2x2x2)
  // =========================================================================
  {
    id: 7,
    chapter: 1,
    cubeSize: 2,
    coordMode: 'grid',
    title: 'Pocket Cube',
    subtitle: 'Master a compact 2×2×2 double-twist puzzle',
    hint: 'On a 2×2×2 cube, every slice twist reshapes half the world. Ride the first Rotator, grab the Key, then twist again!',
    par: 5,
    start: {
      pos: vec3(0, 1, 1),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 1, 0), PY),
      p(vec3(0, 1, 1), PZ),
      p(vec3(0, 1, 1), NX),
      {
        pos: vec3(1, 1, 1),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 1, turns: 1 },
      },
      p(vec3(1, 1, 0), PY),
      p(vec3(1, 1, 1), PZ),
      {
        pos: vec3(0, 0, 1),
        normal: PZ,
        type: 'rotator',
        rotation: { axis: 'y', layer: 0, turns: 1 },
        pickup: 'key',
      },
      p(vec3(0, 0, 1), NY),
      p(vec3(1, 0, 0), NY),
      p(vec3(1, 0, 1), PX),
      p(vec3(1, 0, 0), PX),
      { pos: vec3(0, 1, 0), normal: NZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 8: Frostbite Edge (3x3x3)
  // =========================================================================
  {
    id: 8,
    chapter: 1,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Frostbite Edge',
    subtitle: 'Ride frictionless Ice around the cube edge in a single glide',
    hint: 'Stepping onto Ice slides you straight forward—even over cube edges—until you hit dry ground or a bumper!',
    par: 2,
    start: {
      pos: vec3(0, 2, 2),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 2, 1), PY),
      p(vec3(0, 2, 2), NX),
      p(vec3(0, 2, 2), PZ),
      { pos: vec3(1, 2, 2), normal: PY, type: 'ice' },
      { pos: vec3(2, 2, 2), normal: PY, type: 'ice' },
      { pos: vec3(2, 2, 2), normal: PX, type: 'ice' },
      { pos: vec3(2, 1, 2), normal: PX, type: 'ice' },
      p(vec3(2, 0, 2), PX),
      p(vec3(2, 1, 1), PX),
      { pos: vec3(2, 1, 2), normal: PZ, type: 'ice' },
      { pos: vec3(1, 1, 2), normal: PZ, type: 'ice' },
      { pos: vec3(0, 1, 2), normal: PZ, type: 'exit' },
      p(vec3(1, 2, 2), PZ),
      p(vec3(2, 2, 2), PZ),
      p(vec3(1, 0, 2), PZ),
      p(vec3(0, 0, 2), PZ),
      p(vec3(0, 1, 2), NX),
    ],
  },

  // =========================================================================
  // LEVEL 9: Slipstream (3x3x3)
  // =========================================================================
  {
    id: 9,
    chapter: 1,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Slipstream',
    subtitle: 'Bank off Pillars and One-Way gates across an icy face',
    hint: 'Use Pillars as bumpers to stop your slide, then redirect around the corner!',
    par: 4,
    start: {
      pos: vec3(0, 2, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 2, 0), NX),
      p(vec3(0, 2, 0), NZ),
      p(vec3(0, 2, 1), PY),
      { pos: vec3(1, 2, 0), normal: PY, type: 'ice' },
      { pos: vec3(2, 2, 0), normal: PY, type: 'ice' },
      p(vec3(2, 2, 0), PX),
      p(vec3(2, 2, 0), NZ),
      { pos: vec3(2, 2, 1), normal: PY, type: 'ice' },
      { pos: vec3(2, 2, 2), normal: PY, type: 'ice' },
      p(vec3(2, 2, 2), PZ),
      p(vec3(2, 2, 2), PX),
      { pos: vec3(1, 2, 2), normal: PY, type: 'ice' },
      { pos: vec3(0, 2, 2), normal: PY, type: 'ice' },
      { pos: vec3(0, 2, 2), normal: NX, type: 'ice' },
      { pos: vec3(0, 1, 2), normal: NX, type: 'oneWay', dir: NY },
      p(vec3(0, 2, 1), NX),
      p(vec3(0, 1, 1), NX),
      p(vec3(0, 0, 1), NX),
      p(vec3(0, 0, 2), PZ),
      p(vec3(0, 0, 2), NY),
      { pos: vec3(0, 0, 2), normal: NX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 10: Assembly Line (3x3x3)
  // =========================================================================
  {
    id: 10,
    chapter: 1,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Assembly Line',
    subtitle: 'Twist a cube slice to connect two Conveyor Belts',
    hint: 'Conveyor Belts push you automatically—and their direction rotates with the slice!',
    par: 5,
    start: {
      pos: vec3(0, 2, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 2, 1), PY),
      p(vec3(1, 2, 1), PY),
      p(vec3(2, 2, 1), PY),
      p(vec3(2, 1, 1), PX),
      p(vec3(2, 0, 1), PX),
      p(vec3(1, 0, 1), NY),
      p(vec3(0, 0, 1), NY),
      p(vec3(0, 1, 1), NX),
      p(vec3(0, 2, 1), NX),
      p(vec3(2, 2, 1), PX),
      p(vec3(2, 0, 1), NY),
      p(vec3(0, 0, 1), NX),
      v(vec3(0, 2, 2), PY),
      v(vec3(2, 2, 2), PY),
      {
        pos: vec3(1, 2, 0),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 2, turns: 1 },
      },
      { pos: vec3(2, 1, 0), normal: NZ, type: 'conveyor', dir: PY },
      { pos: vec3(2, 2, 2), normal: PZ, type: 'conveyor', dir: NX },
      p(vec3(1, 2, 2), PY),
      { pos: vec3(1, 2, 2), normal: PZ, type: 'exit' },
      p(vec3(1, 1, 2), PZ),
      p(vec3(0, 2, 2), PZ),
      p(vec3(2, 1, 2), PZ),
    ],
  },

  // =========================================================================
  // LEVEL 11: Twice Shy (3x3x3)
  // =========================================================================
  {
    id: 11,
    chapter: 1,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Twice Shy',
    subtitle: 'Cross Reinforced Glass to seize the Key, then return before it shatters',
    hint: 'Reinforced Glass survives two crossings: first it cracks into Fragile Glass, then shatters to Void!',
    par: 6,
    start: {
      pos: vec3(0, 2, 1),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(1, 2, 0), PY),
      v(vec3(1, 2, 2), PY),
      p(vec3(0, 2, 0), PY),
      p(vec3(0, 2, 2), PY),
      { pos: vec3(1, 2, 1), normal: PY, type: 'reinforced' },
      p(vec3(2, 2, 0), PY),
      p(vec3(2, 2, 2), PY),
      p(vec3(2, 2, 1), PX),
      { pos: vec3(2, 2, 1), normal: PY, type: 'standard', pickup: 'key' },
      p(vec3(0, 2, 0), NX),
      p(vec3(0, 2, 2), NX),
      p(vec3(0, 1, 0), NX),
      p(vec3(0, 1, 2), NX),
      { pos: vec3(0, 1, 1), normal: NX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 12: Leapfrog (3x3x3)
  // =========================================================================
  {
    id: 12,
    chapter: 1,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Leapfrog',
    subtitle: 'Chain Spring Pads across corner Void chasms',
    hint: 'Spring Pads automatically launch you 2 tiles forward—even around cube corners!',
    par: 4,
    start: {
      pos: vec3(0, 2, 2),
      normal: PY,
      forward: PX,
    },
    tiles: [
      v(vec3(1, 2, 2), PY),
      p(vec3(0, 2, 1), PY),
      p(vec3(0, 2, 2), PZ),
      p(vec3(0, 2, 2), NX),
      { pos: vec3(1, 2, 2), normal: PY, type: 'spring' },
      v(vec3(2, 2, 2), PY),
      p(vec3(2, 2, 1), PX),
      p(vec3(2, 2, 2), PZ),
      { pos: vec3(2, 1, 2), normal: PX, type: 'spring' },
      v(vec3(2, 0, 2), PX),
      p(vec3(2, 1, 1), PX),
      p(vec3(2, 0, 1), NY),
      p(vec3(2, 0, 2), PZ),
      p(vec3(1, 0, 1), NY),
      p(vec3(1, 0, 2), PZ),
      { pos: vec3(0, 0, 2), normal: NY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 13: Clockwork Glacier (4x4x4)
  // =========================================================================
  {
    id: 13,
    chapter: 1,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Clockwork Glacier',
    subtitle: 'First 4×4 cube: ride a Conveyor onto an Ice sheet into a Rotator',
    hint: 'Even-sized cubes have no center tile. Ride the Conveyor onto the Ice lane to trigger the slice Rotator!',
    par: 9,
    start: {
      pos: vec3(0, 3, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 3, 2), PY),
      p(vec3(0, 3, 3), NX),
      p(vec3(0, 3, 3), PZ),
      { pos: vec3(1, 3, 3), normal: PY, type: 'conveyor', dir: NZ },
      p(vec3(2, 3, 3), PY),
      { pos: vec3(1, 3, 2), normal: PY, type: 'ice' },
      { pos: vec3(1, 3, 1), normal: PY, type: 'ice' },
      {
        pos: vec3(1, 3, 0),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 1, turns: 1 },
      },
      p(vec3(2, 3, 2), PY),
      p(vec3(2, 3, 1), PY),
      p(vec3(2, 3, 0), PY),
      p(vec3(0, 3, 1), PY),
      p(vec3(0, 3, 0), PY),
      p(vec3(0, 3, 3), PZ),
      p(vec3(2, 3, 3), PZ),
      { pos: vec3(1, 2, 3), normal: PZ, type: 'spring' },
      v(vec3(1, 1, 3), PZ),
      p(vec3(0, 2, 3), PZ),
      p(vec3(2, 2, 3), PZ),
      p(vec3(0, 0, 3), PZ),
      p(vec3(2, 0, 3), PZ),
      p(vec3(1, 0, 3), NY),
      { pos: vec3(1, 0, 3), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 14: Shatter & Spring (4x4x4)
  // =========================================================================
  {
    id: 14,
    chapter: 1,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Shatter & Spring',
    subtitle: 'Pair Hop Boost and Spring Pads across Reinforced bridges',
    hint: 'Grab the Hop Boost, cross the Reinforced Glass, grab the Key, then Spring and Hop across the twin Void moats!',
    par: 8,
    start: {
      pos: vec3(0, 3, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      { pos: vec3(1, 3, 0), normal: PY, type: 'standard', pickup: 'hop' },
      p(vec3(0, 3, 1), PY),
      p(vec3(1, 3, 1), PY),
      p(vec3(0, 3, 0), NX),
      p(vec3(0, 3, 0), NZ),
      p(vec3(1, 3, 0), NZ),
      v(vec3(2, 3, 0), PY),
      v(vec3(2, 3, 1), PY),
      v(vec3(2, 3, 2), PY),
      v(vec3(2, 3, 3), PY),
      p(vec3(3, 3, 0), PX),
      p(vec3(3, 3, 0), NZ),
      { pos: vec3(3, 3, 1), normal: PY, type: 'reinforced', pickup: 'key' },
      p(vec3(3, 3, 1), PX),
      { pos: vec3(3, 3, 2), normal: PY, type: 'spring' },
      v(vec3(3, 3, 3), PY),
      p(vec3(3, 3, 2), PX),
      p(vec3(3, 3, 3), PX),
      p(vec3(2, 3, 3), PZ),
      p(vec3(3, 2, 3), PX),
      { pos: vec3(3, 1, 3), normal: PZ, type: 'spring' },
      v(vec3(3, 0, 3), PZ),
      p(vec3(2, 1, 3), PZ),
      p(vec3(2, 2, 3), PZ),
      p(vec3(3, 0, 2), NY),
      p(vec3(3, 0, 3), PZ),
      p(vec3(2, 0, 2), NY),
      p(vec3(2, 0, 3), PZ),
      { pos: vec3(1, 0, 3), normal: NY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 15: Polar Express (4x4x4)
  // =========================================================================
  {
    id: 15,
    chapter: 1,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Polar Express',
    subtitle: 'Glide through an Ice tunnel into a Polar Teleporter',
    hint: 'Pick up the Key on the Ice curve, warp from the North Pole to the South Pole, and slide to the Exit!',
    par: 4,
    start: {
      pos: vec3(0, 3, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 3, 3), NX),
      p(vec3(0, 3, 3), PZ),
      p(vec3(0, 3, 2), PY),
      { pos: vec3(1, 3, 3), normal: PY, type: 'ice' },
      { pos: vec3(2, 3, 3), normal: PY, type: 'ice', pickup: 'key' },
      { pos: vec3(3, 3, 3), normal: PY, type: 'ice' },
      p(vec3(3, 3, 3), PX),
      p(vec3(3, 3, 3), PZ),
      { pos: vec3(3, 3, 2), normal: PY, type: 'ice' },
      { pos: vec3(3, 3, 1), normal: PY, type: 'ice' },
      p(vec3(3, 3, 0), NZ),
      p(vec3(3, 3, 0), PX),
      p(vec3(2, 3, 1), PY),
      p(vec3(2, 3, 2), PY),
      p(vec3(1, 3, 2), PY),
      p(vec3(1, 3, 1), PY),
      p(vec3(1, 3, 0), PY),
      p(vec3(2, 3, 0), NZ),
      { pos: vec3(2, 3, 0), normal: PY, type: 'teleporter', pairId: 'A' },
      { pos: vec3(1, 0, 0), normal: NY, type: 'teleporter', pairId: 'A' },
      p(vec3(0, 0, 0), NY),
      p(vec3(1, 0, 0), NZ),
      p(vec3(2, 0, 0), NY),
      { pos: vec3(1, 0, 1), normal: NY, type: 'ice' },
      { pos: vec3(1, 0, 2), normal: NY, type: 'ice' },
      p(vec3(0, 0, 3), NY),
      p(vec3(2, 0, 3), NY),
      p(vec3(1, 0, 3), PZ),
      { pos: vec3(1, 0, 3), normal: NY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 16: Gearhead Finale (4x4x4)
  // =========================================================================
  {
    id: 16,
    chapter: 1,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Gearhead Finale',
    subtitle: 'Combine Ice, Conveyors, Reinforced Glass, Springs, and Slice Twists',
    hint: 'Use the Conveyor and Reinforced bridge to reach the Rotator, claim the Key, and ride the Spring Express to the Exit!',
    par: 4,
    start: {
      pos: vec3(0, 3, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 3, 0), NX),
      p(vec3(0, 3, 0), NZ),
      p(vec3(0, 3, 1), PY),
      { pos: vec3(1, 3, 0), normal: PY, type: 'conveyor', dir: PX },
      { pos: vec3(2, 3, 0), normal: PY, type: 'reinforced', pickup: 'key' },
      p(vec3(1, 3, 1), PY),
      p(vec3(2, 3, 1), PY),
      p(vec3(2, 3, 0), NZ),
      {
        pos: vec3(3, 3, 0),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 3, turns: -1 },
      },
      p(vec3(3, 0, 0), NY),
      p(vec3(3, 0, 0), PX),
      { pos: vec3(2, 0, 0), normal: NZ, type: 'ice' },
      { pos: vec3(1, 0, 0), normal: NZ, type: 'ice' },
      { pos: vec3(0, 0, 0), normal: NZ, type: 'ice' },
      p(vec3(2, 1, 0), NZ),
      p(vec3(1, 1, 0), NZ),
      p(vec3(0, 1, 0), NZ),
      p(vec3(2, 0, 0), NY),
      p(vec3(1, 0, 0), NY),
      p(vec3(0, 0, 0), NY),
      p(vec3(0, 0, 0), NX),
      { pos: vec3(0, 0, 0), normal: NX, type: 'spring' },
      v(vec3(0, 0, 1), NX),
      p(vec3(0, 1, 0), NX),
      p(vec3(0, 1, 1), NX),
      p(vec3(0, 1, 2), NX),
      p(vec3(0, 0, 2), NY),
      { pos: vec3(0, 0, 3), normal: NX, type: 'exit' },
    ],
  },
];
