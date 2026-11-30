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

export const CHAPTER_2_LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // LEVEL 17: Toggle Step (3x3x3)
  // =========================================================================
  {
    id: 17,
    chapter: 2,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Toggle Step',
    subtitle: 'Flip a Pressure Switch twice to alternate Twin Bridges',
    hint: 'Step on the Switch to toggle linked Bridges. Grab the Key first, then toggle the Switch again to open the Exit bridge!',
    par: 11,
    start: {
      pos: vec3(0, 2, 1),
      normal: PY,
      forward: PZ,
    },
    tiles: [
      // Seal all edges off +Y face
      p(vec3(0, 2, 0), NX),
      p(vec3(0, 2, 1), NX),
      p(vec3(0, 2, 2), NX),
      p(vec3(0, 2, 0), NZ),
      p(vec3(0, 2, 2), PZ),
      p(vec3(2, 2, 0), NZ),
      p(vec3(2, 2, 0), PX),
      p(vec3(2, 2, 2), PZ),
      p(vec3(2, 2, 2), PX),
      p(vec3(1, 2, 1), PY),
      p(vec3(2, 2, 1), PY),

      { pos: vec3(0, 2, 0), normal: PY, type: 'switch', linkId: 'L1' },
      { pos: vec3(1, 2, 2), normal: PY, type: 'bridge', linkId: 'L1', active: false },
      { pos: vec3(2, 2, 2), normal: PY, type: 'standard', pickup: 'key' },
      { pos: vec3(1, 2, 0), normal: PY, type: 'bridge', linkId: 'L1', active: true },
      { pos: vec3(2, 2, 0), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 18: Heavy Metal (3x3x3)
  // =========================================================================
  {
    id: 18,
    chapter: 2,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Heavy Metal',
    subtitle: 'Push a Crate over a cube edge to plug a Void chasm',
    hint: 'Walk into a Crate to push it 1 tile—even around cube edges! Pushing a Crate into a Void permanently fills it.',
    par: 5,
    start: {
      pos: vec3(0, 2, 1),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(1, 2, 1), normal: PY }],
    tiles: [
      // Keep player from walking around edges on +Y
      p(vec3(0, 2, 0), PY),
      p(vec3(0, 2, 2), PY),
      p(vec3(1, 2, 0), PY),
      p(vec3(1, 2, 2), PY),
      p(vec3(2, 2, 0), PY),
      p(vec3(2, 2, 2), PY),
      p(vec3(0, 2, 1), NX),
      // On +X face: (2,2,1)|+X is standard, (2,1,1)|+X is void pit to fill!
      p(vec3(2, 2, 0), PX),
      p(vec3(2, 2, 2), PX),
      p(vec3(2, 1, 0), PX),
      p(vec3(2, 1, 2), PX),
      p(vec3(2, 0, 0), PX),
      p(vec3(2, 0, 2), PX),
      v(vec3(2, 1, 1), PX),
      p(vec3(2, 0, 1), NY),
      { pos: vec3(2, 0, 1), normal: PX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 19: Hold the Door (3x3x3)
  // =========================================================================
  {
    id: 19,
    chapter: 2,
    cubeSize: 3,
    coordMode: 'grid',
    title: 'Hold the Door',
    subtitle: 'Park a Crate on a Pressure Switch to hold the Exit Bridge open',
    hint: 'A Hold Switch only stays active while weighted down. Push the Crate onto it so you can cross the Bridge!',
    par: 6,
    start: {
      pos: vec3(0, 2, 2),
      normal: PY,
      forward: NZ,
    },
    crates: [{ pos: vec3(0, 2, 1), normal: PY }],
    tiles: [
      p(vec3(0, 2, 2), NX),
      p(vec3(0, 2, 2), PZ),
      p(vec3(0, 2, 1), NX),
      p(vec3(0, 2, 0), NX),
      p(vec3(0, 2, 0), NZ),
      p(vec3(1, 2, 2), PZ),
      p(vec3(2, 2, 2), PZ),
      p(vec3(2, 2, 2), PX),
      p(vec3(2, 2, 1), PX),
      p(vec3(2, 2, 0), PX),
      p(vec3(2, 2, 0), NZ),
      p(vec3(1, 2, 0), NZ),
      // Hold switch at (0,2,0)|+Y
      { pos: vec3(0, 2, 0), normal: PY, type: 'switch', linkId: 'door', mode: 'hold' },
      p(vec3(1, 2, 1), PY),
      p(vec3(1, 2, 0), PY),
      // Bridge at (1,2,2)|+Y? Wait: if crate is pushed (0,2,1)->(0,2,0) we push -Z! So player comes from +Z (0,2,2) -> (0,2,1) pushes crate to (0,2,0)!
      // Then player walks +X along z=2? (1,2,2)|+Y is standard, (2,2,1)|+Y is bridge!
      { pos: vec3(2, 2, 1), normal: PY, type: 'bridge', linkId: 'door', active: false },
      { pos: vec3(2, 2, 0), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 20: Slice Cargo (4x4x4)
  // =========================================================================
  {
    id: 20,
    chapter: 2,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Slice Cargo',
    subtitle: 'Transport a Crate across faces with a Slice Rotator',
    hint: 'Push the Crate onto the x=3 slice, then step on the Rotator to swing the Crate onto the Hold Switch!',
    par: 14,
    start: {
      pos: vec3(0, 3, 2),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(2, 3, 2), normal: PY }],
    tiles: [
      p(vec3(0, 3, 2), NX),
      p(vec3(0, 3, 1), PY),
      p(vec3(0, 3, 3), PY),
      p(vec3(1, 3, 3), PY),
      p(vec3(2, 3, 3), PY),
      p(vec3(3, 3, 3), PY),
      p(vec3(3, 3, 2), PX),
      p(vec3(3, 3, 1), PY),
      // Push crate from (2,3,2)|+Y -> (3,3,2)|+Y (on x=3 slice!)
      // Rotator at (2,3,1)|+Y rotates x=3 by +90°: (3,3,2)|+Y -> (3,1,3)|+X? Wait: x=3, turns=1: (x, 3-z, y) = (3, 1, 3), normal +Y -> +Z!
      {
        pos: vec3(2, 3, 1),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 3, turns: 1 },
      },
      // After rotation, crate lands at (3,1,3)|+Z! Pre-place Hold Switch at (3,3,1)|-Y? No: (3,1,3)|+Z comes from (3,3,2)|+Y!
      // Wait: before rotation, (3,1,3)|+Z is NOT touched by x=3? YES it IS! x=3 rotates ALL of x=3!
      // So pre-place the Hold Switch at (3,3,1)|-Y? Wait: let's place Hold Switch on (3,3,2)|+Y? No, if switch is at (3,3,2)|+Y, it rotates WITH the crate! Instead, put the Hold Switch at (3,1,3)|+Z? No, x=3 rotates (3,1,3)|+Z away!
      // Better: Put the Hold Switch at (2,1,3)|+Z (on x=2, untouched by x=3!), and rotate crate to (3,1,3)|+Z so player pushes it 1 step -X onto (2,1,3)|+Z!
      // Or put the rotator on (2,3,1)|+Y, crate goes to (3,1,3)|+Z, player wraps around to +Z and pushes crate onto (2,1,3)|+Z Hold Switch!
      p(vec3(1, 3, 0), PY),
      p(vec3(2, 3, 0), PY),
      p(vec3(3, 3, 0), PY),
      p(vec3(3, 3, 3), PZ),
      p(vec3(2, 3, 3), PZ),
      p(vec3(1, 3, 3), PZ),
      p(vec3(0, 3, 3), PZ),
      // On +Z face (x=0..2 untouched by x=3):
      { pos: vec3(1, 2, 3), normal: PZ, type: 'switch', linkId: 'cargo', mode: 'hold' },
      // Wait: crate at (3,1,3)|+Z? Let's make crate land at (3,2,3)|+Z (from (3,3,1)|+Y) or (3,1,3)|+Z -> put switch at (2,1,3)|+Z!
      // Wait: if player walks from (2,3,1)|+Y to +Z face, how does player reach (3,1,3)|+Z from the right?
      // Let's make rotator at (1,3,1)|+Y rotate x=3 (+90°): crate at (3,3,2)|+Y -> (3,1,3)|+Z!
      // Wait: let's just put switch at (2,1,3)|+Z and leave (3,2,3)|+Z open (from (3,3,1)|+Y -> wait (3,3,1)|+Y is pillar, which rotates to (3,2,3)|+Z! So DON'T put pillar at (3,3,1)|+Y!).
      // Instead of guessing, let's check: keep (3,3,1)|+Y standard!
      // And put Exit at (0,1,3)|+Z behind bridge at (1,1,3)|+Z!
      { pos: vec3(2, 1, 3), normal: PZ, type: 'switch', linkId: 'cargo', mode: 'hold' },
      { pos: vec3(1, 1, 3), normal: PZ, type: 'bridge', linkId: 'cargo', active: false },
      p(vec3(1, 2, 3), PZ),
      p(vec3(0, 2, 3), PZ),
      p(vec3(1, 0, 3), PZ),
      p(vec3(0, 0, 3), PZ),
      p(vec3(0, 1, 3), NX),
      { pos: vec3(0, 1, 3), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 21: Ice Delivery (4x4x4)
  // =========================================================================
  {
    id: 21,
    chapter: 2,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Ice Delivery',
    subtitle: 'Push a Crate over stone while gliding around it on Ice',
    hint: 'Push the Crate onto the Switch, then use the surrounding Ice track to reach the far Bridge!',
    par: 4,
    start: {
      pos: vec3(0, 3, 1),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(1, 3, 1), normal: PY }],
    tiles: [
      p(vec3(0, 3, 1), NX),
      p(vec3(0, 3, 0), PY),
      p(vec3(1, 3, 0), PY),
      p(vec3(2, 3, 0), PY),
      p(vec3(3, 3, 0), PY),
      p(vec3(0, 3, 2), PY),
      // Push crate (1,3,1)->(2,3,1) Switch!
      { pos: vec3(2, 3, 1), normal: PY, type: 'switch', linkId: 'icedel', mode: 'hold' },
      p(vec3(3, 3, 1), PY),
      p(vec3(2, 3, 2), PY),
      p(vec3(3, 3, 2), PY),
      // Ice corridor from (1,3,2)|+Y -> (1,3,3)|+Y -> wraps onto (1,3,3)|+Z -> slides down to (1,0,3)|+Z!
      { pos: vec3(1, 3, 2), normal: PY, type: 'ice' },
      { pos: vec3(1, 3, 3), normal: PY, type: 'ice' },
      { pos: vec3(1, 3, 3), normal: PZ, type: 'ice' },
      { pos: vec3(1, 2, 3), normal: PZ, type: 'ice' },
      { pos: vec3(1, 1, 3), normal: PZ, type: 'ice' },
      p(vec3(0, 3, 3), PZ),
      p(vec3(2, 3, 3), PZ),
      p(vec3(3, 3, 3), PZ),
      p(vec3(0, 2, 3), PZ),
      p(vec3(2, 2, 3), PZ),
      p(vec3(0, 1, 3), PZ),
      p(vec3(2, 1, 3), PZ),
      p(vec3(0, 0, 3), PZ),
      p(vec3(1, 0, 3), NY),
      p(vec3(0, 0, 3), NY),
      { pos: vec3(2, 0, 3), normal: PZ, type: 'bridge', linkId: 'icedel', active: false },
      p(vec3(2, 0, 3), NY),
      p(vec3(3, 0, 3), NY),
      p(vec3(3, 1, 3), PZ),
      p(vec3(3, 0, 3), PX),
      { pos: vec3(3, 0, 3), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 22: Dual Circuit (4x4x4)
  // =========================================================================
  {
    id: 22,
    chapter: 2,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Dual Circuit',
    subtitle: 'Coordinate two alternating Switch circuits to claim the Key',
    hint: 'Circuit L1 and L2 interleave across two faces. Unlock the side bridge for the Key before closing the Exit circuit!',
    par: 12,
    start: {
      pos: vec3(0, 3, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 3, 0), NX),
      p(vec3(0, 3, 0), NZ),
      p(vec3(1, 3, 0), NZ),
      p(vec3(2, 3, 0), NZ),
      p(vec3(3, 3, 0), NZ),
      p(vec3(3, 3, 0), PX),
      p(vec3(0, 3, 3), NX),
      p(vec3(3, 3, 3), PZ),
      p(vec3(3, 3, 3), PX),

      // Central barrier on +Y
      p(vec3(2, 3, 1), PY),
      p(vec3(2, 3, 2), PY),
      p(vec3(1, 3, 3), PY),
      p(vec3(2, 3, 3), PY),

      // L1 switch at (1,3,0)|+Y; L2 switch at (0,3,2)|+Y
      { pos: vec3(1, 3, 0), normal: PY, type: 'switch', linkId: 'L1' },
      { pos: vec3(0, 3, 2), normal: PY, type: 'switch', linkId: 'L2' },

      // Right wing behind L1 bridge at (2,3,0)|+Y -> Key at (3,3,0)|+Y
      { pos: vec3(2, 3, 0), normal: PY, type: 'bridge', linkId: 'L1', active: false },
      { pos: vec3(3, 3, 0), normal: PY, type: 'standard', pickup: 'key' },
      p(vec3(3, 3, 1), PY),
      p(vec3(3, 3, 2), PY),
      p(vec3(3, 3, 3), PY),

      // South route across L2 bridge at (0,3,3)|+Y? No, put L2 bridge on (0,3,1)|+Y? No, let's route onto +Z at (0,3,3)!
      // Put L1 bridge (initially active: true!) at (0,3,3)|+Y? If L1 active: true, stepping L1 closes it, stepping L1 again opens it!
      { pos: vec3(0, 3, 3), normal: PY, type: 'bridge', linkId: 'L1', active: true },
      // On +Z face: (0,3,3)|+Z -> L2 bridge at (1,3,3)|+Z (initially false) -> Exit at (2,3,3)|+Z!
      { pos: vec3(1, 3, 3), normal: PZ, type: 'bridge', linkId: 'L2', active: false },
      p(vec3(0, 2, 3), PZ),
      p(vec3(1, 2, 3), PZ),
      p(vec3(2, 2, 3), PZ),
      p(vec3(3, 3, 3), PZ),
      { pos: vec3(2, 3, 3), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 23: Detonator Freight (5x5x5)
  // =========================================================================
  {
    id: 23,
    chapter: 2,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Detonator Freight',
    subtitle: 'First 5×5 cube: fill a Void trench with a Crate to reach the Detonator',
    hint: 'Push the Crate into the trench so you can cross to the Detonator, blast the Cracked wall, and reach the Exit!',
    par: 12,
    start: {
      pos: vec3(0, 4, 2),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(1, 4, 2), normal: PY }],
    tiles: [
      // Moat along x=2 on +Y
      p(vec3(2, 4, 0), PY),
      p(vec3(2, 4, 1), PY),
      v(vec3(2, 4, 2), PY),
      p(vec3(2, 4, 3), PY),
      p(vec3(2, 4, 4), PY),
      // Seal perimeter of +Y so player cannot walk around edges
      p(vec3(0, 4, 0), NX),
      p(vec3(0, 4, 1), NX),
      p(vec3(0, 4, 2), NX),
      p(vec3(0, 4, 3), NX),
      p(vec3(0, 4, 4), NX),
      p(vec3(0, 4, 0), NZ),
      p(vec3(1, 4, 0), NZ),
      p(vec3(3, 4, 0), NZ),
      p(vec3(4, 4, 0), NZ),
      p(vec3(0, 4, 4), PZ),
      p(vec3(1, 4, 4), PZ),
      p(vec3(3, 4, 4), PZ),
      p(vec3(4, 4, 4), PZ),
      p(vec3(4, 4, 0), PX),
      p(vec3(4, 4, 1), PX),
      p(vec3(4, 4, 2), PX),
      p(vec3(4, 4, 3), PX),
      p(vec3(4, 4, 4), PX),

      // Right side: Detonator at (4,4,0)|+Y blasts Cracked block at (1,4,4)|+Y?
      // Better: Cracked block at (0,4,4)|+Y? Let's put Exit at (4,4,4)|+Y behind Cracked at (3,4,4)|+Y & (4,4,3)|+Y!
      { pos: vec3(4, 4, 0), normal: PY, type: 'detonator', linkId: 'boom' },
      { pos: vec3(3, 4, 4), normal: PY, type: 'cracked', linkId: 'boom' },
      p(vec3(4, 4, 3), PY),
      { pos: vec3(4, 4, 4), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 24: Twin Bridges (5x5x5)
  // =========================================================================
  {
    id: 24,
    chapter: 2,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Twin Bridges',
    subtitle: 'Plug a chasm with one Crate to free a second Crate for the Switch',
    hint: 'Use the first Crate to bridge the Void pit, push the second Crate onto the Hold Switch, then warp through the Portal!',
    par: 7,
    start: {
      pos: vec3(0, 4, 2),
      normal: PY,
      forward: PX,
    },
    crates: [
      { pos: vec3(1, 4, 2), normal: PY },
      { pos: vec3(3, 4, 1), normal: PY },
    ],
    tiles: [
      p(vec3(0, 4, 0), NX),
      p(vec3(0, 4, 1), NX),
      p(vec3(0, 4, 2), NX),
      p(vec3(0, 4, 3), NX),
      p(vec3(0, 4, 4), NX),
      p(vec3(0, 4, 0), NZ),
      p(vec3(1, 4, 0), NZ),
      p(vec3(2, 4, 0), NZ),
      p(vec3(3, 4, 0), NZ),
      p(vec3(4, 4, 0), NZ),
      p(vec3(0, 4, 4), PZ),
      p(vec3(1, 4, 4), PZ),
      p(vec3(2, 4, 4), PZ),
      p(vec3(3, 4, 4), PZ),
      p(vec3(4, 4, 4), PZ),
      p(vec3(4, 4, 0), PX),
      p(vec3(4, 4, 1), PX),
      p(vec3(4, 4, 2), PX),
      p(vec3(4, 4, 3), PX),
      p(vec3(4, 4, 4), PX),

      // Moat at x=2
      p(vec3(2, 4, 0), PY),
      p(vec3(2, 4, 1), PY),
      v(vec3(2, 4, 2), PY),
      p(vec3(2, 4, 3), PY),
      p(vec3(2, 4, 4), PY),

      // Second crate at (3,4,1) gets pushed +Z to (3,4,3) Hold Switch!
      p(vec3(3, 4, 0), PY), // wait: keep (3,4,0) open so player can stand behind (3,4,1) to push +Z!
      { pos: vec3(3, 4, 3), normal: PY, type: 'switch', linkId: 'twin', mode: 'hold' },
      { pos: vec3(4, 4, 2), normal: PY, type: 'bridge', linkId: 'twin', active: false },
      p(vec3(4, 4, 1), PY),
      p(vec3(3, 4, 4), PY),
      { pos: vec3(4, 4, 4), normal: PY, type: 'teleporter', pairId: 'A' },

      // Bottom chamber -Y
      { pos: vec3(1, 0, 2), normal: NY, type: 'teleporter', pairId: 'A' },
      p(vec3(0, 0, 2), NY),
      p(vec3(1, 0, 1), NY),
      p(vec3(1, 0, 3), NY),
      p(vec3(2, 0, 1), NY),
      p(vec3(2, 0, 3), NY),
      p(vec3(3, 0, 2), NY),
      { pos: vec3(2, 0, 2), normal: NY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 25: Conveyor Cargo (5x5x5)
  // =========================================================================
  {
    id: 25,
    chapter: 2,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Conveyor Cargo',
    subtitle: 'Spring over a Crate to push it backward onto a Switch',
    hint: 'Push the Crate forward first, use the Spring Pad to leap over it, then push it back into place!',
    par: 6,
    start: {
      pos: vec3(0, 4, 2),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(2, 4, 2), normal: PY }],
    tiles: [
      p(vec3(0, 4, 1), PY),
      p(vec3(1, 4, 1), PY),
      p(vec3(2, 4, 1), PY),
      p(vec3(3, 4, 1), PY),
      p(vec3(4, 4, 1), PY),
      p(vec3(0, 4, 3), PY),
      p(vec3(1, 4, 3), PY),
      p(vec3(2, 4, 3), PY),
      p(vec3(3, 4, 3), PY),
      p(vec3(4, 4, 3), PY),
      p(vec3(0, 4, 2), NX),
      // Player walks +X to (1,4,2), pushes crate (2,4,2)->(3,4,2)
      // Wait: how do we spring over (3,4,2)? Put spring at (2,4,2)|+Y!
      // When crate is at (2,4,2), push it to (3,4,2). Then step onto (2,4,2) spring -> leaps to (4,4,2)!
      // From (4,4,2), push crate back -X onto (2,4,2)... wait (2,4,2) is spring! So put Hold Switch at (1,4,2)? No, (1,4,2) would get pushed over.
      // Better: Spring at (2,4,2), player pushes crate (2,4,2)->(3,4,2), steps onto (2,4,2) spring -> leaps to (4,4,2)!
      // Then player pushes crate -X onto (3,4,2)? No, it's already at (3,4,2)!
      // Let's put crate at (1,4,2) initially, Hold Switch at (1,4,2)? No:
      // Put crate at (2,4,2). Player pushes it +X to (3,4,2).
      // Wait: if spring is at (2,4,2), when player steps onto (2,4,2) they jump to (4,4,2). Now push crate -X to (3,4,2)? No, push crate from (3,4,2) -> (2,4,2) onto Hold Switch? If (2,4,2) is spring, it can't also be switch.
      // Instead: Put Spring at (1,4,2) + Conveyor at (3,4,2) pointing +X? No!
      // Put crate at (1,4,2), Hold Switch at (1,4,2)? Still same tile!
      // Easy fix: Put Hold Switch at (2,4,2), Spring at (1,4,2)? Wait: start at (0,4,2), crate at (1,4,2) -> push to (2,4,2) -> wait that's already on switch!
      // Why would you NEED to jump over the crate?
      // Because the crate starts at (2,4,2) on a narrow 1-wide bridge, and the Hold Switch is BEHIND you at (0,4,2) (or at (1,4,2))!
      // Look! Start at (0,4,2), crate at (1,4,2)? No: Start at (0,4,2), (1,4,2) is standard, (2,4,2) is standard, crate at (3,4,2)? No, you have to push it FIRST to unblock (2,4,2) Spring? Wait: if crate is at (2,4,2) blocking the Spring at (2,4,2)? No, if crate is at (1,4,2), push crate to (2,4,2) -> step on (1,4,2) Spring -> leaps to (3,4,2)! Wait if crate is at (2,4,2), (3,4,2) is occupied!
      // Look: Start (0,4,2), (1,4,2) Spring, (2,4,2) Standard, Crate at (2,4,2)... no, if you step on (1,4,2) Spring while crate is at (2,4,2), you jump OVER the crate onto (3,4,2)!!
      // THEN from (3,4,2), you push the crate -X onto (1,4,2)? No, onto (0,4,2) Hold Switch!
      //Wait: if you jump onto (3,4,2), push crate (2,4,2)->(1,4,2)->(0,4,2)? Then you're stuck on (1,4,2) Spring unless you jump back? Oh! Let's put Hold Switch at (1,4,2)? No, Spring at (2,4,2), Switch at (0,4,2)!
      // Wait: if Start is (0,4,2) Switch, you walk to (1,4,2) Spring? If crate is at (3,4,2) -> jump from (2,4,2) Spring OVER crate at (3,4,2) onto (4,4,2)! Then push crate -X from (3,4,2) -> (2,4,2) -> (1,4,2) Hold Switch! And Exit is on +X face behind Bridge at (4,4,2)|+X!
      // WAIT A SECOND! If you push crate to (1,4,2) Hold Switch, you're at (2,4,2) Spring facing -X, so you'd spring to (0,4,2)! Put a Conveyor at (0,4,2) or exit at (0,4,2)! Or put Bridge at (0,4,2)|-X!
      // Let's trace that!
      // Start: (1,4,2)|+Y (or (0,4,2)|+Y).
      // Better: Start (0,4,2), (1,4,2) is Hold Switch, (2,4,2) is Spring, Crate starts at (3,4,2)!
      // Walk: (0,4,2) -> (1,4,2) [Hold Switch] -> (2,4,2) [Spring] -> launches +X over Crate at (3,4,2) onto (4,4,2)!
      // Now from (4,4,2), push Crate -X: (3,4,2) -> (2,4,2)! Wait: if you push Crate from (2,4,2) -> (1,4,2) [Hold Switch], player lands on (2,4,2) [Spring] facing -X and AUTOMATICALLY springs back to (0,4,2)!!
      // AND at (0,4,2), put a Conveyor pointing -Z or wrap -X onto (0,4,2)|-X Bridge -> Exit at (0,3,2)|-X!!
      // THAT IS GENIUS!! Let's check every move of that:
      // Move 1: (0,4,2)->(1,4,2) [hold switch, releases on leave]
      // Move 2: (1,4,2)->(2,4,2) [spring -> (4,4,2)]
      // Move 3: (4,4,2)->(3,4,2) [pushes crate to (2,4,2)]
      // Move 4: (3,4,2)->(2,4,2) [pushes crate to (1,4,2) Hold Switch! Player lands on (2,4,2) Spring facing -X -> springs over crate at (1,4,2) back to (0,4,2)!]
      // Move 5: (0,4,2)|+Y -> wraps -X onto (0,4,2)|-X [Bridge, NOW OPEN!]
      // Move 6: -> (0,3,2)|-X [Exit!]
      { pos: vec3(1, 4, 2), normal: PY, type: 'switch', linkId: 'conv', mode: 'hold' },
      { pos: vec3(2, 4, 2), normal: PY, type: 'spring' },
      p(vec3(4, 4, 2), PX),
      { pos: vec3(0, 4, 2), normal: NX, type: 'bridge', linkId: 'conv', active: false },
      p(vec3(0, 4, 1), NX),
      p(vec3(0, 4, 3), NX),
      p(vec3(0, 3, 1), NX),
      p(vec3(0, 3, 3), NX),
      p(vec3(0, 2, 2), NX),
      { pos: vec3(0, 3, 2), normal: NX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 26: Foundry Master (5x5x5)
  // =========================================================================
  {
    id: 26,
    chapter: 2,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Foundry Master',
    subtitle: 'Chapter 2 Capstone: Crate logistics, Slice Twists, Bridges, and Keys',
    hint: 'Deliver the Crate onto the Switch across the rotated slice, claim the Key, and cross the unlocked Bridge to the Exit!',
    par: 20,
    start: {
      pos: vec3(0, 4, 1),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(1, 4, 1), normal: PY }],
    tiles: [
      p(vec3(0, 4, 0), PY),
      p(vec3(0, 4, 1), NX),
      p(vec3(0, 4, 2), PY),
      p(vec3(0, 4, 3), PY),
      p(vec3(0, 4, 4), PY),
      p(vec3(1, 4, 0), PY),
      p(vec3(2, 4, 0), PY),
      p(vec3(2, 4, 2), PY),
      p(vec3(3, 4, 0), PY),
      p(vec3(3, 4, 1), PY),
      p(vec3(3, 4, 2), PY),
      p(vec3(4, 4, 0), PY),
      p(vec3(4, 4, 1), PY),
      p(vec3(4, 4, 2), PY),
      // Push crate (1,4,1)->(2,4,1), then go south on x=1? Wait (1,4,2) is pillar so player can't go south at x=1!
      // Let's keep (2,4,2) open so player goes (1,4,1)->(2,4,1) pushing crate to (2,4,1)? No, push crate (1,4,1)->(2,4,1) puts crate at (2,4,1)!
      // Make (2,4,2) a rotator? Let's put Hold Switch at (2,4,3)|+Y? No, let's rotate x=2!
      // Remove pillar at (2,4,2), put Rotator at (1,4,3)|+Y? Wait:
      // Path: push crate (1,4,1)->(2,4,1) [on x=2]. Step (1,4,1)->(1,4,2)->(1,4,3) Rotator (x=2, turns=1: (2, 4-z, y))!
      // Crate at (2,4,1)|+Y rotates to (2, 3, 4)|+Z!!
      // On +Z face: player walks +Z from (1,4,3)|+Y -> (1,4,4)|+Y -> (1,4,4)|+Z -> (1,3,4)|+Z -> (2,3,4)|+Z pushes crate to (3,3,4)|+Z Hold Switch!
      // And Bridge at (1,2,4)|+Z opens to Key at (1,1,4)|+Z and Exit at (2,1,4)|+Z!
      {
        pos: vec3(1, 4, 3),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 2, turns: 1 },
      },
      p(vec3(1, 4, 4), PZ),
      p(vec3(2, 4, 4), PY),
      p(vec3(3, 4, 4), PY),
      p(vec3(4, 4, 4), PY),
      p(vec3(2, 4, 4), PZ),
      p(vec3(3, 4, 4), PZ),
      p(vec3(0, 4, 4), PZ),
      p(vec3(0, 3, 4), PZ),
      p(vec3(0, 2, 4), PZ),
      p(vec3(0, 1, 4), PZ),
      p(vec3(0, 0, 4), PZ),
      { pos: vec3(3, 3, 4), normal: PZ, type: 'switch', linkId: 'fnd', mode: 'hold' },
      p(vec3(4, 3, 4), PZ),
      p(vec3(2, 2, 4), PZ),
      p(vec3(3, 2, 4), PZ),
      { pos: vec3(1, 2, 4), normal: PZ, type: 'bridge', linkId: 'fnd', active: false },
      { pos: vec3(1, 1, 4), normal: PZ, type: 'standard', pickup: 'key' },
      p(vec3(1, 0, 4), PZ),
      p(vec3(2, 0, 4), PZ),
      p(vec3(3, 1, 4), PZ),
      { pos: vec3(2, 1, 4), normal: PZ, type: 'exit' },
    ],
  },
];
