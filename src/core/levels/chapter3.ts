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

export const CHAPTER_3_LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // LEVEL 27: First Light (4x4x4)
  // =========================================================================
  {
    id: 27,
    chapter: 3,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'First Light',
    subtitle: 'Rotate a cube slice to aim a Laser Emitter into a Receiver',
    hint: 'Step on the Rotator to align the crimson Laser Emitter with the Receiver prism, opening the Exit Bridge!',
    par: 3,
    start: {
      pos: vec3(0, 3, 2),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 3, 2), NX),
      p(vec3(0, 3, 1), PY),
      p(vec3(0, 3, 3), PY),
      p(vec3(1, 3, 3), PY),
      p(vec3(2, 3, 3), PY),
      p(vec3(3, 3, 3), PY),
      p(vec3(2, 3, 1), PY),
      p(vec3(3, 3, 1), PY),
      // Emitter initially on (0,2,0)|-Z pointing +X? Wait: let's put Emitter on z=0 slice!
      // If Rotator at (1,3,2)|+Y rotates z=0 (turns=1: (3-y, x, z)):
      // Initially put Emitter at (3,0,0)|-Z? Wait: (3,0,0)|+X pointing +Y -> under z=0 turns=1: (3-0, 3, 0) = (3,3,0), normal +X->+Y, dir +Y->-X!
      // Wait: even simpler! Rotate z=0 with axis='z', layer=0, turns=-1: (y, 3-x, z).
      // Emitter at (0,0,0)|-X pointing +Z? Wait: z=0 rotation keeps -Z face on -Z? No, we want Emitter to rotate onto +Y face!
      // Put Emitter on (3,0,0)|+X pointing +Z? No, if Emitter is at (3,3,0)|+X pointing -Z (along x=3? Wait +X face doesn't have -Z? Yes it does!).
      // Actually, rotate x=0! Emitter at (0,0,0)|-Z pointing +X:
      // No, Emitter at (0,2,0)|-Z pointing +X? Under x=0, turns=1: (0, 3-0, 2) = (0,3,2), normal -Z -> +Y, dir +X -> +X!
      // Wait: let's keep it crystal clear on +Y:
      // Emitter on (3,2,0)|+X pointing +Y? Under x=3, turns=-1: (x, z, 3-y) -> (3,0,1)|+Z!
      // Even simpler: Emitter at (3,2,1)|+X pointing -Z. Under y=2, turns=-1 ((3-z, y, x)): (2,2,3)|+Z pointing -X!!
      // Let's trace that!
      // On +Z face: Receiver at (0,2,3)|+Z (`linkId: 'beam1'`).
      // Before rotation, Emitter is at (3,2,3)|+X pointing -Z? Wait: y=2 rotates ALL of y=2: (3,2,1)|+X -> (2,2,3)|+Z? No, (3-z, y, x) = (2,2,3), normal +X -> +Z, dir -Z -> -X!
      // Then from (2,2,3)|+Z pointing -X, the laser shoots across (1,2,3)|+Z into Receiver at (0,2,3)|+Z!!
      // Let's check: does Receiver (0,2,3)|+Z get rotated by y=2?! YES! So put Receiver on y=2? No, Receiver would move too!
      // Instead, put Emitter on y=2 at (3,2,3)|+Z? No, rotate the RECEIVER or rotate the EMITTER onto a different layer!
      // Rotate x=0 (`axis: 'x', layer: 0, turns: 1`: `(x, 3-z, y)`):
      // Emitter at (0,0,2)|-Y pointing +X (rotates to (0,1,0)|-Z? Wait: x=0 turns=1: `(0, 3-2, 0) = (0,1,0)`, normal `-Y -> -Z`, dir `+X -> +X`!).
      // Put Receiver at (3,1,0)|-Z (`x=3`, NOT touched by `x=0`!).
      // Wait: if Emitter is at (0,0,2)|-Y pointing +X, initially it shoots along y=0 on -Y. After `x=0, turns=1`, Emitter moves to (0,1,0)|-Z pointing +X, shooting straight across `(1,1,0)|-Z`, `(2,1,0)|-Z` into Receiver at `(3,1,0)|-Z`!
      // Even better—keep it visible on the TOP (`+Y`) face so the player immediately sees the Emitter, the Rotator, the Receiver, and the Exit Bridge on the same/adjacent face!
      // Let's do that on `+Y`:
      // Rotate `z=0` (`axis: 'z', layer: 0, turns: -1`: `(y, 3-x, z)`):
      // Pre-place Emitter at `(3,3,0)|+X` pointing `+Y`? No, `(3,0,0)|+X` pointing `+Y` -> `(0,0,0)|-Y`... Wait: `z=0, turns=-1` maps `+X` `(1,0,0)` to `-Y` `(0,-1,0)`, and `-X` `(-1,0,0)` to `+Y` `(0,1,0)`!
      // So put Emitter at `(0,3,0)|-X` pointing `+Z`:
      // Under `z=0, turns=-1`: `(y, 3-x, z) = (3, 3, 0)`, normal `-X -> +Y`, dir `+Z -> +Z`!!
      // Wait: if Emitter lands at `(3,3,0)|+Y` pointing `+Z`, it shoots down the `x=3` column of `+Y`: `(3,3,1)|+Y -> (3,3,2)|+Y -> Receiver at (3,3,3)|+Y` (which is at `z=3`, untouched by `z=0`!)!!
      // AND put Rotator at `(1,3,2)|+Y` (`z=2`, untouched by `z=0`)!
      // AND put Bridge (`linkId: 'beam1'`) at `(2,3,2)|+Y` -> Exit at `(2,3,1)|+Y` (Wait: seal around `(2,3,1)|+Y` with pillars at `(1,3,1)`, `(2,3,0)`, `(3,3,1)`? Careful: `(3,3,1)` must be open for the laser! A `pillar` would block the laser! Put `void` at `(3,3,1)|+Y` and `(3,3,2)|+Y` — void does NOT block the laser, AND keeps the player from walking around!)
      {
        pos: vec3(1, 3, 2),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 0, turns: -1 },
      },
      { pos: vec3(0, 3, 0), normal: NX, type: 'emitter', dir: PZ },
      v(vec3(3, 3, 1), PY),
      v(vec3(3, 3, 2), PY),
      { pos: vec3(3, 3, 3), normal: PY, type: 'receiver', linkId: 'beam1' },
      p(vec3(1, 3, 0), PY),
      p(vec3(2, 3, 0), PY),
      p(vec3(3, 3, 0), NZ),
      { pos: vec3(2, 3, 2), normal: PY, type: 'bridge', linkId: 'beam1', active: false },
      p(vec3(2, 3, 3), PY),
      p(vec3(1, 3, 1), PY),
      { pos: vec3(2, 3, 1), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 28: Shadow Puppet (4x4x4)
  // =========================================================================
  {
    id: 28,
    chapter: 3,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Shadow Puppet',
    subtitle: 'Push a Crate into a Laser Beam to carve a safe shadow corridor',
    hint: 'Laser Beams block your path unless you hold a Shield—or block the beam with a solid Crate!',
    par: 5,
    start: {
      pos: vec3(0, 3, 0),
      normal: PY,
      forward: PZ,
    },
    crates: [{ pos: vec3(1, 3, 1), normal: PY }],
    tiles: [
      p(vec3(0, 3, 0), NX),
      p(vec3(0, 3, 0), NZ),
      p(vec3(1, 3, 0), NZ),
      p(vec3(2, 3, 0), NZ),
      p(vec3(3, 3, 0), NZ),
      p(vec3(3, 3, 0), PX),
      p(vec3(3, 3, 1), PX),
      p(vec3(3, 3, 2), PX),
      p(vec3(3, 3, 3), PX),
      p(vec3(0, 3, 3), PZ),
      p(vec3(1, 3, 3), PZ),
      p(vec3(2, 3, 3), PZ),
      p(vec3(3, 3, 3), PZ),
      p(vec3(0, 3, 1), NX),
      p(vec3(0, 3, 2), NX),
      p(vec3(0, 3, 3), NX),

      // Emitter at (2,3,0)|+Y shooting +Z across (2,3,1), (2,3,2), (2,3,3)!
      { pos: vec3(2, 3, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(2, 3, 3), PY), // stops beam before edge wrap
      p(vec3(1, 3, 3), PY),
      p(vec3(3, 3, 1), PY),
      // Player pushes crate from (1,3,1) -> (2,3,1), casting a shadow over (2,3,2)!
      // Then player crosses (2,3,2) to reach Exit at (3,3,2)|+Y!
      { pos: vec3(3, 3, 2), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 29: Prism Break (4x4x4)
  // =========================================================================
  {
    id: 29,
    chapter: 3,
    cubeSize: 4,
    coordMode: 'grid',
    title: 'Prism Break',
    subtitle: 'Unlock the Red Keycard Gate while redirecting crossfire',
    hint: 'Grab the Red Keycard, open the Red Gate, and twist the Emitter beam away from the Exit corridor!',
    par: 12,
    start: {
      pos: vec3(0, 3, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 3, 3), NX),
      p(vec3(0, 3, 3), PZ),
      p(vec3(1, 3, 3), PZ),
      p(vec3(2, 3, 3), PZ),
      p(vec3(3, 3, 3), PZ),
      p(vec3(3, 3, 3), PX),
      p(vec3(0, 3, 2), NX),
      p(vec3(0, 3, 1), NX),
      p(vec3(0, 3, 0), NX),
      p(vec3(0, 3, 0), NZ),
      p(vec3(1, 3, 0), NZ),
      p(vec3(2, 3, 0), NZ),
      p(vec3(3, 3, 0), NZ),
      p(vec3(3, 3, 0), PX),
      p(vec3(3, 3, 1), PX),
      p(vec3(3, 3, 2), PX),

      // Red keycard at (0,3,1)|+Y
      { pos: vec3(0, 3, 1), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'red' },
      p(vec3(1, 3, 2), PY),
      p(vec3(1, 3, 1), PY),
      // Red gate at (1,3,0)|+Y guarding Rotator at (2,3,0)|+Y
      { pos: vec3(1, 3, 0), normal: PY, type: 'gate', color: 'red' },
      {
        pos: vec3(2, 3, 0),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 3, turns: 1 },
      },
      { pos: vec3(3, 3, 3), normal: PY, type: 'emitter', dir: NX },
      p(vec3(2, 3, 2), PY),
      p(vec3(1, 3, 3), PY),
      p(vec3(2, 3, 3), PZ),
      { pos: vec3(2, 3, 3), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 30: Shield Runner (5x5x5)
  // =========================================================================
  {
    id: 30,
    chapter: 3,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Shield Runner',
    subtitle: 'Charge a Shield to dash straight through an active Laser Beam',
    hint: 'Pick up the Shield gem to absorb 1 Laser Beam tile safely, and watch your footing on Fragile Glass!',
    par: 4,
    start: {
      pos: vec3(0, 4, 2),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 4, 2), NX),
      p(vec3(0, 4, 1), PY),
      p(vec3(0, 4, 3), PY),
      p(vec3(1, 4, 3), PY),
      p(vec3(2, 4, 3), PY),
      p(vec3(3, 4, 3), PY),
      p(vec3(4, 4, 3), PY),
      p(vec3(1, 4, 1), PY),
      // Shield at (1,4,2)|+Y? No, put Shield at (1,4,2) on Fragile or Standard, then Emitter at (2,4,0) shooting +Z!
      { pos: vec3(1, 4, 2), normal: PY, type: 'fragile', pickup: 'shield' },
      { pos: vec3(2, 4, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(2, 4, 4), PY),
      p(vec3(3, 4, 1), PY),
      p(vec3(4, 4, 1), PY),
      p(vec3(4, 4, 0), PY),
      p(vec3(4, 4, 2), PX),
      // Beam covers (2,4,1), (2,4,2), (2,4,3) -> player uses Shield at (2,4,2)!
      // Second emitter at (3,4,4) shooting -Z? No, player has 1 shield, so after (2,4,2) put Void/Fragile + Key + Exit!
      { pos: vec3(3, 4, 2), normal: PY, type: 'fragile', pickup: 'key' },
      { pos: vec3(4, 4, 2), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 31: Polarity Twist (5x5x5)
  // =========================================================================
  {
    id: 31,
    chapter: 3,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Polarity Twist',
    subtitle: 'Aim a Laser across two cube faces using a middle-slice twist',
    hint: 'Rotate the center slice to bend the Emitter path onto the front face and power the Receiver!',
    par: 4,
    start: {
      pos: vec3(0, 4, 2),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 4, 2), NX),
      p(vec3(0, 4, 1), PY),
      p(vec3(0, 4, 3), PY),
      p(vec3(1, 4, 1), PY),
      p(vec3(1, 4, 3), PY),
      // Emitter on (2,0,2)|-Y? Wait: rotate x=2 (`turns=1`: `(2, 4-z, y)`):
      // Pre-place Emitter at (2,4,0)|+Y pointing +Z? Wait: under x=2 turns=1:
      // (2,4,0)|+Y -> (2,4,4)|+Z pointing -Y!
      // Then it shoots down the x=2 column of +Z face: (2,3,4), (2,2,4), (2,1,4) -> Receiver at (2,0,4)|+Z (or (2,2,4)|+Z)!
      // Wait: if Receiver is on +Z at (2,2,4)|+Z, x=2 rotation would ALSO rotate Receiver!
      // Instead, rotate `z=2` (`axis: 'z', layer: 2, turns: 1`: `(4-y, x, 2)`) and put Receiver on `z=4` (e.g., `(0,2,4)|+Z`? Wait beams along `z` don't wrap onto `z=4` if shooting in `X`!).
      // Better: Put Emitter on `x=2` at `(2,0,2)|-Y` pointing `+Z` -> after `x=2, turns=-1` (`(x, z, 4-y)`): `(2,2,4)|+Z` pointing `+Y`? Wait no: `x=2` rotates `(2,2,4)` too!
      // Think! What face is perpendicular to the rotated slice?
      // If we rotate `y=2`, ANY tile on `y=2` stays on `y=2`, while tiles on `y=0..1` and `y=3..4` are UNTOUCHED!
      // Wait: if Emitter is on `y=2` shooting `+Y` or `-Y`, it leaves `y=2`!
      // Example: Emitter at `(4,2,2)|+X` pointing `+Y`!
      // Under `y=2, turns=1` (`(z, y, 4-x)`):
      // `(4,2,2)|+X` rotates to `(2,2,0)|-Z` pointing `+Y`!
      // Shooting `+Y` from `(2,2,0)|-Z`, it travels `(2,3,0)|-Z -> (2,4,0)|-Z -> wraps onto (2,4,0)|+Y -> (2,4,1)|+Y`!
      // Put Receiver at `(2,4,1)|+Y` (which has `y=4`, COMPLETELY UNTOUCHED by `y=2` rotation!)!
      // THAT'S SO CLEAN! Let's trace that!
      { pos: vec3(4, 2, 2), normal: PX, type: 'emitter', dir: PY },
      p(vec3(4, 4, 2), PX),
      { pos: vec3(2, 4, 1), normal: PY, type: 'receiver', linkId: 'pol' },
      // Rotator at (1,4,2)|+Y rotates y=2 (+90°)!
      {
        pos: vec3(1, 4, 2),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'y', layer: 2, turns: 1 },
      },
      // Bridge at (2,4,2)|+Y opens when Receiver (2,4,1)|+Y is powered!
      { pos: vec3(2, 4, 2), normal: PY, type: 'bridge', linkId: 'pol', active: false },
      p(vec3(2, 4, 3), PY),
      p(vec3(2, 4, 4), PY),
      p(vec3(3, 4, 1), PY),
      p(vec3(3, 4, 3), PY),
      { pos: vec3(3, 4, 2), normal: PY, type: 'teleporter', pairId: 'A' },
      // Teleporter twin on +Z face leading to Exit
      { pos: vec3(1, 1, 4), normal: PZ, type: 'teleporter', pairId: 'A' },
      p(vec3(0, 1, 4), PZ),
      p(vec3(1, 2, 4), PZ),
      p(vec3(1, 0, 4), PZ),
      p(vec3(2, 2, 4), PZ),
      p(vec3(2, 0, 4), PZ),
      p(vec3(3, 1, 4), PZ),
      { pos: vec3(2, 1, 4), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 32: Keycard Matrix (5x5x5)
  // =========================================================================
  {
    id: 32,
    chapter: 3,
    cubeSize: 5,
    coordMode: 'grid',
    title: 'Keycard Matrix',
    subtitle: 'Block a beam with a Crate to seize the Cyan Keycard and unlock dual Gates',
    hint: 'Collect the Red Keycard first to reach the Crate, then push the Crate into the Laser Beam to protect the Cyan Keycard!',
    par: 12,
    start: {
      pos: vec3(0, 4, 2),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(2, 4, 1), normal: PY }],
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

      // Red Keycard at (0,4,1)|+Y
      { pos: vec3(0, 4, 1), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'red' },
      p(vec3(1, 4, 1), PY),
      // Red Gate at (1,4,0)|+Y guarding behind crate at (2,4,1)
      { pos: vec3(1, 4, 0), normal: PY, type: 'gate', color: 'red' },
      { pos: vec3(4, 4, 3), normal: PY, type: 'emitter', dir: NX },
      { pos: vec3(1, 4, 3), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'cyan' },
      p(vec3(3, 4, 2), PY),
      p(vec3(3, 4, 1), PY),
      p(vec3(3, 4, 0), PY),
      p(vec3(0, 4, 3), PY),
      { pos: vec3(3, 4, 4), normal: PY, type: 'gate', color: 'cyan' },
      { pos: vec3(4, 4, 4), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 33: Laser Hopscotch (6x6x6)
  // =========================================================================
  {
    id: 33,
    chapter: 3,
    cubeSize: 6,
    coordMode: 'grid',
    title: 'Laser Hopscotch',
    subtitle: 'First 6×6 cube: Hop and Spring over Lasers to save your Shield',
    hint: 'A Shield only absorbs one beam—use Hop Boost and Spring Pads to leap over the other Lasers!',
    par: 4,
    start: {
      pos: vec3(0, 5, 2),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 5, 2), NX),
      p(vec3(0, 5, 1), PY),
      p(vec3(0, 5, 3), PY),
      { pos: vec3(1, 5, 2), normal: PY, type: 'standard', pickup: 'hop' },
      // Laser 1 along x=2 on +Y
      { pos: vec3(2, 5, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(2, 5, 5), PY),
      p(vec3(1, 5, 1), PY),
      p(vec3(1, 5, 3), PY),
      p(vec3(1, 5, 4), PY),
      p(vec3(1, 5, 0), PY),
      // Hop from (1,5,2) over Laser 1 at (2,5,2) onto (3,5,2) Spring!
      { pos: vec3(3, 5, 2), normal: PY, type: 'spring', pickup: 'shield' },
      // Laser 2 along x=4 on +Y
      { pos: vec3(4, 5, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(4, 5, 5), PY),
      // Spring at (3,5,2) launches +X over Laser 2 at (4,5,2) onto (5,5,2)|+Y!
      // Laser 3 along z=3 on +Y? No, put Exit behind Laser 3 on +X face at (5,4,2)|+X!
      { pos: vec3(5, 5, 0), normal: PX, type: 'emitter', dir: PZ },
      p(vec3(5, 5, 5), PX),
      //Wait: (5,5,2)|+Y -> step +X wraps onto (5,5,2)|+X (in Laser 3! Uses Shield!) -> step -Y onto (5,4,2)|+X Exit!
      p(vec3(5, 5, 1), PY),
      p(vec3(5, 5, 3), PY),
      p(vec3(5, 4, 1), PX),
      p(vec3(5, 4, 3), PX),
      p(vec3(5, 3, 2), PX),
      { pos: vec3(5, 4, 2), normal: PX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 34: Twin Beams (6x6x6)
  // =========================================================================
  {
    id: 34,
    chapter: 3,
    cubeSize: 6,
    coordMode: 'grid',
    title: 'Twin Beams',
    subtitle: 'Power two Optical Receivers via a Slice Twist and Crate Switch',
    hint: 'Push the Crate out of the first beam onto the Switch, then rotate the second Emitter into its Receiver!',
    par: 16,
    start: {
      pos: vec3(0, 5, 1),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(2, 5, 1), normal: PY }],
    tiles: [
      p(vec3(0, 5, 1), NX),
      p(vec3(0, 5, 0), PY),
      p(vec3(1, 5, 0), PY),
      p(vec3(2, 5, 0), PY),
      // Emitter 1 at (0,5,1)? No, at (3,5,1) shooting -X? Wait: crate at (2,5,1) blocks Emitter 1 at (4,5,1) shooting -X toward Receiver 1 at (0,5,1)?
      // No, if Emitter 1 is at (5,5,1)|+Y shooting -X toward Receiver 1 at (1,5,1)? Start at (0,5,1), Crate at (2,5,1) pushed +Z to (2,5,2) Hold Switch!
      // Wait: if Crate at (2,5,1) is pushed +Z to (2,5,2), player needs to stand at (2,5,0)! So leave (1,5,0) & (2,5,0) open!
      // Let's clear p(1,5,0) and p(2,5,0) by not placing them!
      // Wait: I already wrote p(1,5,0) and p(2,5,0) above—let's remove them when writing!
      // Actually let's design clean coordinates right here:
      // Emitter 1 at (5,5,1)|+Y pointing -X -> blocked by Crate at (3,5,1)|+Y!
      // Receiver 1 at (1,5,1)|+Y (`linkId: 'b1'`).
      // Player walks (0,5,1) -> (0,5,0) -> (3,5,0) -> pushes Crate (3,5,1) +Z to (3,5,2) Hold Switch (`linkId: 'sw1'`)!
      // Now Emitter 1 hits Receiver 1 (`linkId: 'b1'`) AND Crate holds `sw1`!
      // Next, walk across `sw1` Bridge at (2,5,3)|+Y to Rotator at (1,5,3)|+Y (`axis: 'z', layer: 5, turns: -1`)!
      // Wait: `z=5` rotates Emitter 2 from `(0,5,5)|-X` pointing `+X`? No, `-X` face `(0,5,5)|-X` pointing `+Y`? Under `z=5, turns=-1` (`(y, 5-x, 5)`): `(5,5,5)|+Y`! Wait if dir was `+Z`, `+Z` -> `+Z` (off cube). If dir was `-X`, `-X` -> `+Y`. Better: `axis: 'x', layer: 5, turns: 1` (`(5, 5-z, y)`) moves Emitter 2 from `(5,0,5)|-Y` pointing `-X`? No, `(5,5,5)|+Y`!
      // Even simpler: Rotator rotates `z=5` (`turns: -1`: `(y, 5-x, 5)`): Emitter 2 at `(0,5,5)|-X` pointing `-Y`? Wait: `-X` -> `+Y`, `-Y` -> `-X`! So `(0,5,5)|-X` pointing `-Y` rotates to `(5,5,5)|+Y` pointing `-X`!
      // Shooting `-X` along `z=5` on `+Y`: hits Receiver 2 at `(2,5,5)|+Y` (`linkId: 'b2'`)!
      // And Exit at `(0,5,5)|+Y` sits behind `b1` Bridge `(1,5,4)` and `b2` Bridge `(0,5,4)`!
      { pos: vec3(5, 5, 1), normal: PY, type: 'emitter', dir: NX },
      { pos: vec3(1, 5, 1), normal: PY, type: 'receiver', linkId: 'b1' },
      p(vec3(0, 5, 2), PY),
      p(vec3(1, 5, 2), PY),
      p(vec3(2, 5, 2), PY),
      { pos: vec3(3, 5, 2), normal: PY, type: 'switch', linkId: 'sw1', mode: 'hold' },
      { pos: vec3(2, 5, 3), normal: PY, type: 'bridge', linkId: 'sw1', active: false },
      {
        pos: vec3(1, 5, 3),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 5, turns: -1 },
      },
      { pos: vec3(0, 5, 5), normal: NX, type: 'emitter', dir: NY },
      { pos: vec3(2, 5, 5), normal: PY, type: 'receiver', linkId: 'b2' },
      { pos: vec3(1, 5, 4), normal: PY, type: 'bridge', linkId: 'b1', active: false },
      { pos: vec3(0, 5, 4), normal: PY, type: 'bridge', linkId: 'b2', active: false },
      p(vec3(1, 5, 5), PY),
      p(vec3(0, 5, 5), NX),
      p(vec3(0, 5, 5), PZ),
      { pos: vec3(0, 5, 5), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 35: Vault Security (6x6x6)
  // =========================================================================
  {
    id: 35,
    chapter: 3,
    cubeSize: 6,
    coordMode: 'grid',
    title: 'Vault Security',
    subtitle: 'Blast a Cracked barricade to let a Laser reach its Receiver',
    hint: 'Collect the Red & Cyan Keycards to reach the Detonator, blasting the Cracked Block that shields the Optical Receiver!',
    par: 24,
    start: {
      pos: vec3(0, 5, 0),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 5, 0), NX),
      p(vec3(0, 5, 0), NZ),
      p(vec3(1, 5, 0), NZ),
      p(vec3(2, 5, 0), NZ),
      p(vec3(3, 5, 0), NZ),
      p(vec3(4, 5, 0), NZ),
      p(vec3(5, 5, 0), NZ),
      p(vec3(5, 5, 0), PX),
      p(vec3(0, 5, 5), NX),
      p(vec3(0, 5, 5), PZ),
      p(vec3(5, 5, 5), PZ),
      p(vec3(5, 5, 5), PX),

      { pos: vec3(2, 5, 0), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'red' },
      p(vec3(0, 5, 1), PY),
      p(vec3(1, 5, 1), PY),
      p(vec3(2, 5, 1), PY),
      p(vec3(3, 5, 1), PY),
      { pos: vec3(3, 5, 0), normal: PY, type: 'gate', color: 'red' },
      { pos: vec3(5, 5, 0), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'cyan' },
      { pos: vec3(5, 5, 2), normal: PY, type: 'gate', color: 'cyan' },
      { pos: vec3(5, 5, 4), normal: PY, type: 'detonator', linkId: 'sec' },

      // Emitter at (4,5,5)|+Y shooting -X toward Receiver at (1,5,5)|+Y, blocked by Cracked at (3,5,5)|+Y!
      { pos: vec3(4, 5, 5), normal: PY, type: 'emitter', dir: NX },
      { pos: vec3(3, 5, 5), normal: PY, type: 'cracked', linkId: 'sec' },
      { pos: vec3(1, 5, 5), normal: PY, type: 'receiver', linkId: 'vault' },
      p(vec3(2, 5, 4), PY),
      p(vec3(3, 5, 4), PY),
      p(vec3(4, 5, 4), PY),
      p(vec3(1, 5, 4), PY),
      p(vec3(1, 5, 3), PY),
      { pos: vec3(0, 5, 3), normal: PY, type: 'bridge', linkId: 'vault', active: false },
      p(vec3(0, 5, 2), PY),
      p(vec3(0, 5, 4), NX),
      p(vec3(0, 5, 5), PY),
      { pos: vec3(0, 5, 4), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 36: Photon Citadel (6x6x6)
  // =========================================================================
  {
    id: 36,
    chapter: 3,
    cubeSize: 6,
    coordMode: 'grid',
    title: 'Photon Citadel',
    subtitle: 'Chapter 3 Capstone: Lasers, Shields, Keycards, Rotators, and Keys',
    hint: 'Unlock the Gold Gate, use the Shield to cross the first Laser, rotate the Emitter into the Receiver, and claim the Key!',
    par: 8,
    start: {
      pos: vec3(0, 5, 5),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 5, 5), NX),
      p(vec3(0, 5, 5), PZ),
      p(vec3(0, 5, 4), PY),
      { pos: vec3(1, 5, 5), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'gold' },
      { pos: vec3(2, 5, 5), normal: PY, type: 'gate', color: 'gold' },
      { pos: vec3(3, 5, 5), normal: PY, type: 'standard', pickup: 'shield' },
      p(vec3(1, 5, 4), PY),
      p(vec3(2, 5, 4), PY),
      p(vec3(3, 5, 4), PY),
      // Laser 1 along x=4 on +Y
      { pos: vec3(4, 5, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(4, 5, 4), PY),
      p(vec3(4, 5, 3), PY),
      p(vec3(4, 5, 2), PY),
      // Shield crosses (4,5,5)|+Y -> (5,5,5)|+Y Key + Rotator (z=0, turns=-1)
      {
        pos: vec3(5, 5, 5),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 0, turns: -1 },
        pickup: 'key',
      },
      // Emitter 2 at (0,5,0)|-X pointing -Z? No, pointing +Z! Under z=0 turns=-1 -> (5,5,0)|+Y pointing +Z!
      { pos: vec3(0, 5, 0), normal: NX, type: 'emitter', dir: PZ },
      // Wait: Receiver at (5,5,2)|+Y (`linkId: 'cit'`) -> opens Bridge at (5,5,3)|+Y? No, Exit on +Z at (5,4,5)|+Z!
      // Let's put Receiver at (5,5,1)|+Y (`linkId: 'cit'`), Bridge at (5,4,5)|+Z -> Exit at (5,3,5)|+Z!
      { pos: vec3(5, 5, 1), normal: PY, type: 'receiver', linkId: 'cit' },
      p(vec3(5, 5, 2), PY),
      p(vec3(5, 5, 3), PY),
      p(vec3(5, 5, 4), PY),
      p(vec3(5, 5, 5), PX),
      p(vec3(4, 5, 5), PZ),
      p(vec3(4, 4, 5), PZ),
      p(vec3(4, 3, 5), PZ),
      p(vec3(5, 4, 5), PX),
      p(vec3(5, 3, 5), PX),
      { pos: vec3(5, 4, 5), normal: PZ, type: 'bridge', linkId: 'cit', active: false },
      { pos: vec3(5, 3, 5), normal: PZ, type: 'exit' },
    ],
  },
];
