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

function iceLine(start: Vec3, step: Vec3, count: number, normal: Vec3): TileSpec[] {
  const out: TileSpec[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      pos: vec3(start.x + step.x * i, start.y + step.y * i, start.z + step.z * i),
      normal,
      type: 'ice',
    });
  }
  return out;
}

function pillarLine(start: Vec3, step: Vec3, count: number, normal: Vec3): TileSpec[] {
  const out: TileSpec[] = [];
  for (let i = 0; i < count; i++) {
    out.push(
      p(
        vec3(start.x + step.x * i, start.y + step.y * i, start.z + step.z * i),
        normal
      )
    );
  }
  return out;
}

function conveyorLine(
  start: Vec3,
  step: Vec3,
  count: number,
  normal: Vec3,
  dir: Vec3
): TileSpec[] {
  const out: TileSpec[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      pos: vec3(start.x + step.x * i, start.y + step.y * i, start.z + step.z * i),
      normal,
      type: 'conveyor',
      dir,
    });
  }
  return out;
}

export const CHAPTER_5_LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // LEVEL 47: Octahedron (8x8x8)
  // =========================================================================
  {
    id: 47,
    chapter: 5,
    cubeSize: 8,
    coordMode: 'grid',
    title: 'Octahedron',
    subtitle: 'Symmetric corner-to-corner Portal network across an 8×8 cube',
    hint: 'Glide into Portal A to collect Key 1 & Detonator, then warp via Portal B to shatter the Exit barricade!',
    par: 5,
    start: {
      pos: vec3(0, 7, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 7, 0), NX),
      p(vec3(0, 7, 0), NZ),
      ...pillarLine(vec3(0, 7, 1), PX, 8, PY),
      ...iceLine(vec3(1, 7, 0), PX, 5, PY),
      { pos: vec3(6, 7, 0), normal: PY, type: 'teleporter', pairId: 'A', pickup: 'key' },
      p(vec3(7, 7, 0), PY),
      // A2 on -Y corner -> ice slide to Detonator + Key 2 + Portal B1
      { pos: vec3(6, 0, 7), normal: NY, type: 'teleporter', pairId: 'A' },
      ...pillarLine(vec3(0, 0, 6), PX, 8, NY),
      p(vec3(7, 0, 7), NY),
      ...iceLine(vec3(5, 0, 7), NX, 4, NY),
      { pos: vec3(1, 0, 7), normal: NY, type: 'detonator', linkId: 'oct', pickup: 'key' },
      { pos: vec3(0, 0, 7), normal: NY, type: 'teleporter', pairId: 'B' },
      p(vec3(0, 0, 7), NX),
      p(vec3(0, 0, 7), PZ),
      // B2 on +Z face behind Cracked barrier
      { pos: vec3(3, 4, 7), normal: PZ, type: 'teleporter', pairId: 'B' },
      p(vec3(2, 4, 7), PZ),
      p(vec3(4, 4, 7), PZ),
      p(vec3(3, 5, 7), PZ),
      { pos: vec3(3, 3, 7), normal: PZ, type: 'cracked', linkId: 'oct' },
      p(vec3(2, 2, 7), PZ),
      p(vec3(4, 2, 7), PZ),
      p(vec3(3, 1, 7), PZ),
      { pos: vec3(3, 2, 7), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 48: Prism Factory (9x9x9)
  // =========================================================================
  {
    id: 48,
    chapter: 5,
    cubeSize: 9,
    coordMode: 'grid',
    title: 'Prism Factory',
    subtitle: 'First 9×9 cube: use Conveyors and Crates to shutter triple Lasers',
    hint: 'Ride the Conveyor line to reach the Crate bay, push both Crates into the Laser beams, and walk through the shadows!',
    par: 11,
    start: {
      pos: vec3(0, 8, 4),
      normal: PY,
      forward: PX,
    },
    crates: [
      { pos: vec3(4, 8, 2), normal: PY },
      { pos: vec3(4, 8, 6), normal: PY },
    ],
    tiles: [
      p(vec3(0, 8, 4), NX),
      ...pillarLine(vec3(0, 8, 3), PX, 3, PY),
      ...pillarLine(vec3(0, 8, 5), PX, 3, PY),
      ...conveyorLine(vec3(1, 8, 4), PX, 3, PY, PX),
      // Dual vertical lasers along x=5 and x=7 on +Y
      { pos: vec3(5, 8, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(5, 8, 8), PY),
      { pos: vec3(7, 8, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(7, 8, 8), PY),
      // Seal walls around lanes so player must block x=5 at z=2 and x=7? Wait: push crate 1 (4,8,2)->(5,8,2) and crate 2 (4,8,6)->(5,8,6)?
      // No, if x=7 is also a laser, player needs a Shield OR push crate 2 further to (7,8,6)!
      // Put Shield at (6,8,3)|+Y!
      // Push crate 1 (4,8,2)->(5,8,2) [shadows (5,8,3) -> step through to (6,8,3) Shield!].
      // Or push crate 2 (4,8,6)->(5,8,6) and use Shield at (7,8,4)!
      // Even cleaner: Put Shield at (6,8,2) -> wait crate 1 at (5,8,2) leaves (6,8,2) safe!
      // Wait: if crate 1 is at (5,8,2), beam 1 stops at (5,8,2), so (5,8,3..7) are ALL safe!
      // Then player crosses (5,8,4), grabs Shield at (6,8,4), and steps through Laser 2 at (7,8,4) -> Exit at (8,8,4)!
      p(vec3(4, 8, 1), PY),
      p(vec3(4, 8, 7), PY),
      p(vec3(6, 8, 2), PY),
      p(vec3(6, 8, 3), PY),
      p(vec3(6, 8, 5), PY),
      p(vec3(6, 8, 6), PY),
      p(vec3(8, 8, 3), PY),
      p(vec3(8, 8, 5), PY),
      p(vec3(8, 8, 4), PX),
      { pos: vec3(6, 8, 4), normal: PY, type: 'standard', pickup: 'shield' },
      { pos: vec3(8, 8, 4), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 49: Thin Ice Empire (9x9x9)
  // =========================================================================
  {
    id: 49,
    chapter: 5,
    cubeSize: 9,
    coordMode: 'grid',
    title: 'Thin Ice Empire',
    subtitle: 'Non-backtracking Reinforced & Fragile skyway across a 9×9 expanse',
    hint: 'Use Reinforced tiles as turnarounds, launch across Void moats with Springs and Hops, and seize both Keys!',
    par: 5,
    start: {
      pos: vec3(0, 8, 4),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 8, 4), NX),
      ...pillarLine(vec3(0, 8, 3), PX, 9, PY),
      ...pillarLine(vec3(0, 8, 5), PX, 9, PY),
      { pos: vec3(1, 8, 4), normal: PY, type: 'fragile', pickup: 'hop' },
      { pos: vec3(2, 8, 4), normal: PY, type: 'spring' },
      v(vec3(3, 8, 4), PY),
      { pos: vec3(4, 8, 4), normal: PY, type: 'reinforced', pickup: 'key' },
      { pos: vec3(5, 8, 4), normal: PY, type: 'spring' },
      v(vec3(6, 8, 4), PY),
      { pos: vec3(7, 8, 4), normal: PY, type: 'fragile', pickup: 'key' },
      v(vec3(8, 8, 4), PY),
      // From (7,8,4), Hop +X over (8,8,4)|+Y Void onto (8,8,4)|+X!
      p(vec3(8, 8, 3), PX),
      p(vec3(8, 8, 5), PX),
      { pos: vec3(8, 7, 4), normal: PX, type: 'spring' },
      v(vec3(8, 6, 4), PX),
      p(vec3(8, 5, 3), PX),
      p(vec3(8, 5, 5), PX),
      p(vec3(8, 4, 4), PX),
      { pos: vec3(8, 5, 4), normal: PX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 50: Polar Resonance (9x9x9)
  // =========================================================================
  {
    id: 50,
    chapter: 5,
    cubeSize: 9,
    coordMode: 'grid',
    title: 'Polar Resonance',
    subtitle: 'Align twin Emitters on opposite poles via mid-slice rotations',
    hint: 'Step on both Rotators to swing the equatorial Emitters onto the top face and power the twin Receivers!',
    par: 7,
    start: {
      pos: vec3(0, 8, 4),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 8, 4), NX),
      ...pillarLine(vec3(0, 8, 3), PX, 4, PY),
      ...pillarLine(vec3(0, 8, 5), PX, 4, PY),
      // Rotator 1 at (2,8,4) rotates z=0 (turns=-1): Emitter 1 (0,8,0)|-X dir +Z -> (8,8,0)|+Y dir +Z -> Receiver 1 at (8,8,3)|+Y!
      {
        pos: vec3(2, 8, 4),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 0, turns: -1 },
      },
      { pos: vec3(0, 8, 0), normal: NX, type: 'emitter', dir: PZ },
      { pos: vec3(8, 8, 3), normal: PY, type: 'receiver', linkId: 'pr1' },

      // Rotator 2 at (4,8,4) rotates z=8 (turns=1: (8-y, x, 8)):
      // Emitter 2 at (8,8,8)|+X dir -Z -> (0,8,8)|+Y dir -Z -> Receiver 2 at (0,8,5)? Wait (0,8,5) is in pillarLine! Put Receiver 2 at (0,8,6)|+Y!
      // Wait: z=8 turns=1: (8-8, 8, 8) = (0,8,8), normal +X -> +Y, dir -Z -> -Z!
      {
        pos: vec3(4, 8, 4),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 8, turns: 1 },
      },
      { pos: vec3(8, 8, 8), normal: PX, type: 'emitter', dir: NZ },
      { pos: vec3(0, 8, 6), normal: PY, type: 'receiver', linkId: 'pr2' },

      { pos: vec3(5, 8, 4), normal: PY, type: 'bridge', linkId: 'pr1', active: false },
      { pos: vec3(6, 8, 4), normal: PY, type: 'bridge', linkId: 'pr2', active: false },
      p(vec3(5, 8, 3), PY),
      p(vec3(5, 8, 5), PY),
      p(vec3(6, 8, 3), PY),
      p(vec3(6, 8, 5), PY),
      p(vec3(7, 8, 3), PY),
      p(vec3(7, 8, 5), PY),
      p(vec3(8, 8, 4), PY),
      { pos: vec3(7, 8, 4), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 51: Triad Citadel (9x9x9)
  // =========================================================================
  {
    id: 51,
    chapter: 5,
    cubeSize: 9,
    coordMode: 'grid',
    title: 'Triad Citadel',
    subtitle: 'Three-stage Red, Cyan, and Gold Keycard escalation across 9×9',
    hint: 'Unlock the Red, Cyan, and Gold Gates in sequence while sweeping up all 3 Exit Keys!',
    par: 12,
    start: {
      pos: vec3(0, 8, 4),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 8, 4), NX),
      ...pillarLine(vec3(0, 8, 3), PX, 9, PY),
      ...pillarLine(vec3(0, 8, 5), PX, 9, PY),
      { pos: vec3(1, 8, 4), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'red' },
      { pos: vec3(2, 8, 4), normal: PY, type: 'gate', color: 'red' },
      { pos: vec3(3, 8, 4), normal: PY, type: 'standard', pickup: 'key' },
      { pos: vec3(4, 8, 4), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'cyan' },
      { pos: vec3(5, 8, 4), normal: PY, type: 'gate', color: 'cyan' },
      { pos: vec3(6, 8, 4), normal: PY, type: 'standard', pickup: 'key' },
      { pos: vec3(7, 8, 4), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'gold' },
      // Wrap onto +X face at (8,8,4)|+X
      p(vec3(8, 8, 3), PX),
      p(vec3(8, 8, 5), PX),
      { pos: vec3(8, 7, 4), normal: PX, type: 'gate', color: 'gold' },
      { pos: vec3(8, 6, 4), normal: PX, type: 'standard', pickup: 'key' },
      p(vec3(8, 6, 3), PX),
      p(vec3(8, 6, 5), PX),
      p(vec3(8, 4, 4), PX),
      { pos: vec3(8, 5, 4), normal: PX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 52: Mega Conveyor (10x10x10)
  // =========================================================================
  {
    id: 52,
    chapter: 5,
    cubeSize: 10,
    coordMode: 'grid',
    title: 'Mega Conveyor',
    subtitle: 'First 10×10 cube! Kinetic Conveyor, Ice, and Spring expressway across 600 tiles',
    hint: 'Step into the kinetic track and ride Conveyors, Ice slides, Springs, and a Slice Twist across the 10×10 mega-cube!',
    par: 11,
    start: {
      pos: vec3(0, 9, 4),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 9, 4), NX),
      ...pillarLine(vec3(0, 9, 3), PX, 10, PY),
      ...pillarLine(vec3(0, 9, 5), PX, 10, PY),
      ...conveyorLine(vec3(1, 9, 4), PX, 3, PY, PX),
      ...iceLine(vec3(4, 9, 4), PX, 3, PY),
      { pos: vec3(7, 9, 4), normal: PY, type: 'spring' },
      v(vec3(8, 9, 4), PY),
      // Lands on (9,9,4)|+Y -> step +X wraps onto (9,9,4)|+X
      ...iceLine(vec3(9, 9, 4), NY, 6, PX),
      p(vec3(9, 3, 4), PX),
      p(vec3(9, 4, 3), PX),
      {
        pos: vec3(9, 4, 6),
        normal: PX,
        type: 'rotator',
        rotation: { axis: 'y', layer: 4, turns: -1 },
        pickup: 'key',
      },
      // On +Z face: ice lane from (4,4,9) -> (8,4,9) Exit!
      ...pillarLine(vec3(3, 5, 9), PX, 6, PZ),
      ...pillarLine(vec3(3, 3, 9), PX, 6, PZ),
      p(vec3(2, 4, 9), PZ),
      ...iceLine(vec3(4, 4, 9), PX, 4, PZ),
      p(vec3(9, 4, 9), PZ),
      { pos: vec3(8, 4, 9), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 53: Siege of Ten (10x10x10)
  // =========================================================================
  {
    id: 53,
    chapter: 5,
    cubeSize: 10,
    coordMode: 'grid',
    title: 'Siege of Ten',
    subtitle: 'Breach outer and inner 10×10 fortresses using Crates and dual Detonators',
    hint: 'Push Crate 1 to bridge the outer moat, hit Detonator 1, push Crate 2 to the inner Switch, and blast the Citadel Exit!',
    par: 13,
    start: {
      pos: vec3(0, 9, 4),
      normal: PY,
      forward: PX,
    },
    crates: [
      { pos: vec3(2, 9, 4), normal: PY },
      { pos: vec3(5, 9, 3), normal: PY },
    ],
    tiles: [
      p(vec3(0, 9, 4), NX),
      ...pillarLine(vec3(0, 9, 2), PX, 4, PY),
      ...pillarLine(vec3(6, 9, 2), PX, 4, PY),
      p(vec3(4, 9, 1), PY),
      p(vec3(5, 9, 1), PY),
      ...pillarLine(vec3(0, 9, 6), PX, 10, PY),
      p(vec3(0, 9, 3), NX),
      p(vec3(0, 9, 5), NX),
      // Moat at x=3
      p(vec3(3, 9, 3), PY),
      v(vec3(3, 9, 4), PY),
      p(vec3(3, 9, 5), PY),
      // Detonator 1 at (4,9,5)|+Y blasts Cracked at (6,9,4)|+Y
      { pos: vec3(4, 9, 5), normal: PY, type: 'detonator', linkId: 's1' },
      { pos: vec3(6, 9, 4), normal: PY, type: 'cracked', linkId: 's1' },
      p(vec3(6, 9, 3), PY),
      // Push Crate 2 from (5,9,3) -> (5,9,4) -> (6,9,4) -> (7,9,4) Hold Switch!
      { pos: vec3(7, 9, 4), normal: PY, type: 'switch', linkId: 's2', mode: 'hold' },
      { pos: vec3(7, 9, 5), normal: PY, type: 'bridge', linkId: 's2', active: false },
      p(vec3(7, 9, 3), PY),
      { pos: vec3(8, 9, 4), normal: PY, type: 'cracked', linkId: 's3' },
      { pos: vec3(8, 9, 5), normal: PY, type: 'detonator', linkId: 's3' },
      p(vec3(8, 9, 3), PY),
      p(vec3(9, 9, 3), PY),
      p(vec3(9, 9, 5), PY),
      p(vec3(9, 9, 4), PX),
      { pos: vec3(9, 9, 4), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 54: Hypercube Matrix (10x10x10)
  // =========================================================================
  {
    id: 54,
    chapter: 5,
    cubeSize: 10,
    coordMode: 'grid',
    title: 'Hypercube Matrix',
    subtitle: 'Interlinked 6-face Portal & Laser relay matrix on a 10×10 cube',
    hint: 'Chain Portals A, B, and C across the cube faces while activating Switches and Laser Receivers!',
    par: 8,
    start: {
      pos: vec3(1, 9, 1),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 9, 1), PY),
      p(vec3(1, 9, 0), PY),
      p(vec3(1, 9, 2), PY),
      p(vec3(2, 9, 2), PY),
      p(vec3(3, 9, 0), PY),
      p(vec3(3, 9, 2), PY),
      { pos: vec3(2, 9, 1), normal: PY, type: 'switch', linkId: 'hc1' },
      { pos: vec3(3, 9, 1), normal: PY, type: 'teleporter', pairId: 'A' },

      // A2 on +X face -> Bridge hc1 -> Portal B1
      { pos: vec3(9, 7, 2), normal: PX, type: 'teleporter', pairId: 'A' },
      p(vec3(9, 8, 2), PX),
      p(vec3(9, 6, 2), PX),
      p(vec3(9, 7, 1), PX),
      { pos: vec3(9, 7, 3), normal: PX, type: 'bridge', linkId: 'hc1', active: false },
      { pos: vec3(9, 7, 4), normal: PX, type: 'teleporter', pairId: 'B' },
      p(vec3(9, 8, 4), PX),
      p(vec3(9, 6, 4), PX),
      p(vec3(9, 7, 5), PX),

      // B2 on -Z face -> Rotator aligns Laser into Receiver -> Portal C1
      { pos: vec3(5, 5, 0), normal: NZ, type: 'teleporter', pairId: 'B' },
      p(vec3(4, 5, 0), NZ),
      p(vec3(5, 6, 0), NZ),
      p(vec3(5, 4, 0), NZ),
      {
        pos: vec3(6, 5, 0),
        normal: NZ,
        type: 'rotator',
        rotation: { axis: 'x', layer: 8, turns: 1 },
      },
      // Emitter on x=8 at (8,9,2)|+Y pointing +Z -> rotates to (8,7,9)|+Z pointing -Y -> hits Receiver at (8,2,9)|+Z (`linkId: 'hc2'`)!
      { pos: vec3(8, 9, 2), normal: PY, type: 'emitter', dir: PZ },
      { pos: vec3(8, 2, 9), normal: PZ, type: 'receiver', linkId: 'hc2' },
      p(vec3(7, 5, 0), NZ),
      p(vec3(6, 6, 0), NZ),
      { pos: vec3(6, 4, 0), normal: NZ, type: 'teleporter', pairId: 'C' },

      // C2 on +Z face -> Bridge hc2 -> Exit
      { pos: vec3(4, 2, 9), normal: PZ, type: 'teleporter', pairId: 'C' },
      p(vec3(3, 2, 9), PZ),
      p(vec3(4, 3, 9), PZ),
      p(vec3(4, 1, 9), PZ),
      { pos: vec3(5, 2, 9), normal: PZ, type: 'bridge', linkId: 'hc2', active: false },
      p(vec3(6, 3, 9), PZ),
      p(vec3(6, 1, 9), PZ),
      p(vec3(7, 2, 9), PZ),
      { pos: vec3(6, 2, 9), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 55: Chronos Vault (10x10x10)
  // =========================================================================
  {
    id: 55,
    chapter: 5,
    cubeSize: 10,
    coordMode: 'grid',
    title: 'Chronos Vault',
    subtitle: 'Manage Reinforced Glass, Shields, and 3 Keys across a 10×10 vault',
    hint: 'Cross the Reinforced bridges to gather all 3 Keys and a Shield, then pierce the final Laser barrier!',
    par: 7,
    start: {
      pos: vec3(0, 9, 4),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 9, 4), NX),
      ...pillarLine(vec3(0, 9, 3), PX, 10, PY),
      ...pillarLine(vec3(0, 9, 5), PX, 10, PY),
      { pos: vec3(1, 9, 4), normal: PY, type: 'reinforced', pickup: 'key' },
      { pos: vec3(2, 9, 4), normal: PY, type: 'reinforced', pickup: 'shield' },
      { pos: vec3(3, 9, 4), normal: PY, type: 'spring' },
      v(vec3(4, 9, 4), PY),
      { pos: vec3(5, 9, 4), normal: PY, type: 'reinforced', pickup: 'key' },
      // Laser at x=6
      { pos: vec3(6, 9, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(6, 9, 9), PY),
      { pos: vec3(7, 9, 4), normal: PY, type: 'standard', pickup: 'key' },
      {
        pos: vec3(8, 9, 4),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 9, turns: 1 },
      },
      { pos: vec3(9, 4, 0), normal: NZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 56: The 10x10 Nexus (10x10x10)
  // =========================================================================
  {
    id: 56,
    chapter: 5,
    cubeSize: 10,
    coordMode: 'grid',
    title: 'The 10×10 Nexus',
    subtitle: 'Grand Finale: master all mechanics across a 10×10×10 Nexus Cube',
    hint: 'Combine Ice, Crates, Switches, Keycards, Lasers, Shields, Springs, Portals, and Slice Twists to conquer the Nexus!',
    par: 9,
    start: {
      pos: vec3(0, 9, 4),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(3, 9, 4), normal: PY }],
    tiles: [
      p(vec3(0, 9, 4), NX),
      ...pillarLine(vec3(0, 9, 3), PX, 6, PY),
      ...pillarLine(vec3(0, 9, 5), PX, 6, PY),

      // Stage 1: Ice + Crate + Hold Switch + Keycard Red
      { pos: vec3(1, 9, 4), normal: PY, type: 'ice' },
      { pos: vec3(2, 9, 4), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'red' },
      // Push Crate (3,9,4) -> (4,9,4) Hold Switch (`nx1`), opening Bridge (`nx1`) at (5,9,4)? No, Crate would block (4,9,4)!
      // Put Hold Switch at (4,9,4) and Spring at (3,9,4) so after pushing Crate (3,9,4)->(4,9,4), stepping onto (3,9,4) Spring leaps over Crate onto (5,9,4)!
      { pos: vec3(3, 9, 4), normal: PY, type: 'spring' },
      { pos: vec3(4, 9, 4), normal: PY, type: 'switch', linkId: 'nx1', mode: 'hold' },
      { pos: vec3(5, 9, 4), normal: PY, type: 'gate', color: 'red' },
      { pos: vec3(6, 9, 4), normal: PY, type: 'bridge', linkId: 'nx1', active: false, pickup: 'key' },

      // Stage 2: Rotator + Laser + Receiver + Shield
      {
        pos: vec3(7, 9, 4),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 9, turns: 1 },
        pickup: 'shield',
      },
      // Emitter at (9,9,9)|+X dir -Z -> rotates z=9 (+90°) to (0,9,9)|+Y dir -Z -> Receiver at (0,9,6)|+Y (`nx2`)!
      { pos: vec3(9, 9, 9), normal: PX, type: 'emitter', dir: NZ },
      { pos: vec3(0, 9, 6), normal: PY, type: 'receiver', linkId: 'nx2' },

      // Stage 3: Laser barrier at x=8 -> Shield crosses (8,9,4) -> Key 2 -> Portal A1
      { pos: vec3(8, 9, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(8, 9, 8), PY),
      p(vec3(8, 9, 3), PY),
      p(vec3(8, 9, 5), PY),
      { pos: vec3(9, 9, 4), normal: PY, type: 'teleporter', pairId: 'A', pickup: 'key' },
      p(vec3(9, 9, 3), PY),
      p(vec3(9, 9, 5), PY),
      p(vec3(9, 9, 4), PX),

      // Stage 4: A2 on +Z face -> Bridge nx2 -> Reinforced + Key 3 -> Exit!
      { pos: vec3(3, 3, 9), normal: PZ, type: 'teleporter', pairId: 'A' },
      p(vec3(2, 3, 9), PZ),
      p(vec3(3, 4, 9), PZ),
      p(vec3(3, 2, 9), PZ),
      { pos: vec3(4, 3, 9), normal: PZ, type: 'bridge', linkId: 'nx2', active: false },
      { pos: vec3(5, 3, 9), normal: PZ, type: 'reinforced', pickup: 'key' },
      p(vec3(5, 4, 9), PZ),
      p(vec3(5, 2, 9), PZ),
      p(vec3(6, 4, 9), PZ),
      p(vec3(6, 2, 9), PZ),
      p(vec3(7, 3, 9), PZ),
      { pos: vec3(6, 3, 9), normal: PZ, type: 'exit' },
    ],
  },
];
