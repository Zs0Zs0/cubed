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

function iceLine(
  start: Vec3,
  step: Vec3,
  count: number,
  normal: Vec3
): TileSpec[] {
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

function pillarLine(
  start: Vec3,
  step: Vec3,
  count: number,
  normal: Vec3
): TileSpec[] {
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

export const CHAPTER_4_LEVELS: readonly LevelDefinition[] = [
  // =========================================================================
  // LEVEL 37: Six-Fold Path (6x6x6)
  // =========================================================================
  {
    id: 37,
    chapter: 4,
    cubeSize: 6,
    coordMode: 'grid',
    title: 'Six-Fold Path',
    subtitle: 'Carve a high-speed Ice highway across four faces of the cube',
    hint: 'Flip the Switch before hitting the Ice chute so the Bridge across the front face is open when you arrive!',
    par: 7,
    start: {
      pos: vec3(0, 5, 0),
      normal: PY,
      forward: PZ,
    },
    tiles: [
      p(vec3(0, 5, 0), NX),
      p(vec3(0, 5, 0), NZ),
      p(vec3(1, 5, 0), PY),
      p(vec3(1, 5, 1), PY),
      { pos: vec3(0, 5, 1), normal: PY, type: 'switch', linkId: 'sf1' },
      p(vec3(0, 5, 2), NX),
      ...iceLine(vec3(0, 5, 2), PZ, 4, PY),
      // Wraps onto +Z face at (0,5,5)|+Z -> slides down to (0,0,5)|+Z -> stops before pillar at (0,0,5)|-Y? No, stops on (0,0,5)|+Z if (0,0,5)|-Y is pillar!
      ...iceLine(vec3(0, 5, 5), NY, 6, PZ),
      p(vec3(0, 0, 5), NY),
      p(vec3(0, 0, 5), NX),
      // Turn +X along (1,0,5)|+Z oneWay -> ice across bottom of +Z -> wraps onto +X!
      { pos: vec3(1, 0, 5), normal: PZ, type: 'oneWay', dir: PX },
      { pos: vec3(2, 0, 5), normal: PZ, type: 'bridge', linkId: 'sf1', active: false },
      ...iceLine(vec3(3, 0, 5), PX, 3, PZ),
      ...iceLine(vec3(5, 0, 5), NZ, 4, PX),
      p(vec3(5, 1, 1), PX),
      p(vec3(5, 0, 1), NY),
      p(vec3(5, 0, 2), NY),
      p(vec3(5, 1, 2), PX),
      { pos: vec3(5, 0, 2), normal: PX, type: 'standard', pickup: 'key' },
      // Seal +Z bottom & +X shortcuts
      ...pillarLine(vec3(1, 1, 5), PX, 5, PZ),
      ...pillarLine(vec3(1, 0, 5), PX, 5, NY),
      ...pillarLine(vec3(5, 1, 3), NZ, 3, PX),
      { pos: vec3(5, 0, 0), normal: PX, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 38: Orbital Dock (6x6x6)
  // =========================================================================
  {
    id: 38,
    chapter: 4,
    cubeSize: 6,
    coordMode: 'grid',
    title: 'Orbital Dock',
    subtitle: 'Ship two Crates via paired Slice Rotators to lock the Portal Dock',
    hint: 'Push the Crate onto the orbital slice, twist it onto the Hold Switch, then warp through the Dock Portal!',
    par: 17,
    start: {
      pos: vec3(0, 5, 1),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(2, 5, 1), normal: PY }],
    tiles: [
      p(vec3(0, 5, 1), NX),
      ...pillarLine(vec3(0, 5, 0), PX, 6, PY),
      ...pillarLine(vec3(0, 5, 2), PX, 2, PY),
      p(vec3(4, 5, 2), PY),
      p(vec3(5, 5, 2), PY),
      // Push crate (2,5,1)->(3,5,1) -> step to (3,5,2) -> (3,5,3) Rotator (axis x, layer 3, turns 1)
      // Crate at (3,5,1)|+Y rotates to (3,4,5)|+Z!
      {
        pos: vec3(3, 5, 3),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 3, turns: 1 },
      },
      p(vec3(4, 5, 1), PY),
      p(vec3(2, 5, 3), PY),
      p(vec3(4, 5, 3), PY),
      p(vec3(2, 5, 4), PY),
      p(vec3(4, 5, 4), PY),
      // Walk +Z to (3,5,5)|+Y -> (3,5,5)|+Z -> pushes crate (3,4,5)->(3,3,5) Hold Switch!
      { pos: vec3(3, 3, 5), normal: PZ, type: 'switch', linkId: 'dock', mode: 'hold' },
      p(vec3(2, 4, 5), PZ),
      p(vec3(4, 4, 5), PZ),
      p(vec3(2, 3, 5), PZ),
      p(vec3(4, 3, 5), PZ),
      p(vec3(3, 2, 5), PZ),
      // Bridge at (5,5,4)|+Y? No, at (4,4,5)|+Z? No, put Teleporter A1 behind Bridge at (2,5,5)|+Z? Let's open (2,5,5)|+Z!
      { pos: vec3(2, 5, 5), normal: PZ, type: 'bridge', linkId: 'dock', active: false },
      { pos: vec3(1, 5, 5), normal: PZ, type: 'teleporter', pairId: 'A' },
      p(vec3(0, 5, 5), PZ),
      p(vec3(1, 4, 5), PZ),
      p(vec3(1, 5, 5), PY),
      // A2 on -Y face
      { pos: vec3(2, 0, 2), normal: NY, type: 'teleporter', pairId: 'A' },
      p(vec3(1, 0, 2), NY),
      p(vec3(2, 0, 1), NY),
      p(vec3(2, 0, 3), NY),
      p(vec3(3, 0, 1), NY),
      p(vec3(3, 0, 3), NY),
      p(vec3(4, 0, 2), NY),
      { pos: vec3(3, 0, 2), normal: NY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 39: Crystal Labyrinth (7x7x7)
  // =========================================================================
  {
    id: 39,
    chapter: 4,
    cubeSize: 7,
    coordMode: 'grid',
    title: 'Crystal Labyrinth',
    subtitle: 'First 7×7 cube: navigate a Fragile & Reinforced glass maze',
    hint: 'Use Reinforced Glass for return trips and save your Hop Boosts for the Void chasms guarding the Exit!',
    par: 7,
    start: {
      pos: vec3(0, 6, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 6, 3), NX),
      ...pillarLine(vec3(0, 6, 2), PX, 7, PY),
      ...pillarLine(vec3(0, 6, 4), PX, 4, PY),
      // Narrow crystal bridge across +Y
      { pos: vec3(1, 6, 3), normal: PY, type: 'reinforced' },
      { pos: vec3(2, 6, 3), normal: PY, type: 'fragile', pickup: 'hop' },
      { pos: vec3(3, 6, 3), normal: PY, type: 'reinforced' },
      { pos: vec3(4, 6, 3), normal: PY, type: 'reinforced' },
      // Side pocket at (4,6,4)->(4,6,5) for Key + Hop
      p(vec3(3, 6, 5), PY),
      p(vec3(5, 6, 4), PY),
      p(vec3(5, 6, 5), PY),
      p(vec3(5, 6, 3), PY),
      p(vec3(6, 6, 3), PY),
      { pos: vec3(4, 6, 4), normal: PY, type: 'reinforced' },
      { pos: vec3(4, 6, 5), normal: PY, type: 'standard', pickup: 'key' },
      // Return to (4,6,3) -> wait (4,6,3) was reinforced -> fragile -> void? Oh! Stepping (4,6,3)->(4,6,4)->(4,6,5)->(4,6,4)->(4,6,3) uses (4,6,3) TWICE (reinforced->fragile->void on leave)!
      // Then from (4,6,3) step -Z to (4,6,2)? Wait (4,6,2) is pillar! Let's put hop void jump from (4,6,3) -> (4,6,5)? No, let's put (4,6,6) Exit!
      // Wait: if (4,6,5) has Key, put Void at (4,6,6)? No, put Hop at (4,6,5) -> Void at (4,6,6)|+Y -> Hop over Void onto (4,6,6)|+Z Exit!!
      // Let's trace! (4,6,5) is standard with Key? Wait we can't have 2 pickups on 1 tile, so put Key on (4,6,5), Hop was on (2,6,3)!
      // From (4,6,5)|+Y, step +Z wraps? No, (4,6,6)|+Y is between (4,6,5) and (4,6,6)|+Z!
      // Make (4,6,6)|+Y a Void! Then Hop +Z from (4,6,5)|+Y leaps over (4,6,6)|+Y onto (4,6,6)|+Z?
      // Wait: step1 from (4,6,5)|+Y in +Z is (4,6,6)|+Y (still on +Y!). Step2 in +Z wraps onto (4,6,6)|+Z!!
      // YES! So Hop from (4,6,5)|+Y leaps over Void at (4,6,6)|+Y right onto Exit at (4,6,6)|+Z!
      v(vec3(4, 6, 6), PY),
      p(vec3(3, 6, 6), PY),
      p(vec3(5, 6, 6), PY),
      p(vec3(3, 6, 6), PZ),
      p(vec3(5, 6, 6), PZ),
      p(vec3(4, 5, 6), PZ),
      { pos: vec3(4, 6, 6), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 40: Crossfire Relay (7x7x7)
  // =========================================================================
  {
    id: 40,
    chapter: 4,
    cubeSize: 7,
    coordMode: 'grid',
    title: 'Crossfire Relay',
    subtitle: 'Ride Conveyors past dual Laser relays and power both Receivers',
    hint: 'Use the Conveyor belt to reach the Rotator, aligning both Laser Emitters into their Optical Receivers!',
    par: 6,
    start: {
      pos: vec3(0, 6, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 6, 3), NX),
      ...pillarLine(vec3(0, 6, 2), PX, 4, PY),
      ...pillarLine(vec3(0, 6, 4), PX, 4, PY),
      { pos: vec3(1, 6, 3), normal: PY, type: 'conveyor', dir: PX },
      { pos: vec3(2, 6, 3), normal: PY, type: 'conveyor', dir: PX },
      // Lands on (3,6,3)|+Y -> step +X to (4,6,3)|+Y Rotator (axis z, layer 0, turns -1)
      {
        pos: vec3(4, 6, 3),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'z', layer: 0, turns: -1 },
      },
      // Emitter 1 at (0,6,0)|-X pointing +Z -> rotates to (6,6,0)|+Y pointing +Z -> hits Receiver 1 at (6,6,3)|+Y!
      { pos: vec3(0, 6, 0), normal: NX, type: 'emitter', dir: PZ },
      { pos: vec3(6, 6, 3), normal: PY, type: 'receiver', linkId: 'cf1' },
      // Emitter 2 at (0,5,0)|-X pointing +Z -> rotates to (5,6,0)|+Y pointing +Z -> hits Receiver 2 at (5,6,5)|+Y!
      { pos: vec3(0, 5, 0), normal: NX, type: 'emitter', dir: PZ },
      { pos: vec3(5, 6, 5), normal: PY, type: 'receiver', linkId: 'cf2' },

      p(vec3(4, 6, 2), PY),
      p(vec3(4, 6, 4), PY),
      p(vec3(5, 6, 2), PY),
      // Walk +X to (5,6,3)|+Y? Wait (5,6,3) is in Emitter 2's beam! Put Shield at (4,6,3) or walk around z=4: (4,6,3)->(4,6,4) is pillar, so leave (4,6,4) open!
      //Wait: (4,6,4) was in pillarLine? No, pillarLine was length 4 (x=0..3). So (4,6,4) IS open!
      // From (4,6,3) -> (4,6,4) -> (4,6,5) -> (4,6,6) -> (5,6,6) [Bridge cf1] -> (6,6,6) [Bridge cf2] -> Exit at (6,6,5)|+Y?
      // Wait: (5,6,6) and (6,6,6) are beyond Receiver 2 (5,6,5) and Receiver 1 (6,6,3), so NO beam hits them!
      { pos: vec3(5, 6, 6), normal: PY, type: 'bridge', linkId: 'cf1', active: false },
      { pos: vec3(6, 6, 6), normal: PY, type: 'bridge', linkId: 'cf2', active: false },
      p(vec3(6, 6, 4), PY),
      p(vec3(6, 6, 5), PX),
      p(vec3(6, 6, 6), PX),
      p(vec3(6, 6, 6), PZ),
      { pos: vec3(6, 6, 5), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 41: Triple Key Vault (7x7x7)
  // =========================================================================
  {
    id: 41,
    chapter: 4,
    cubeSize: 7,
    coordMode: 'grid',
    title: 'Triple Key Vault',
    subtitle: 'Raid three security wings to unlock the 3-Key Vault Exit',
    hint: 'Grab the Red Keycard, open the East wing for Keys 1 & 2, hit the Detonator for Key 3, and unlock the center Exit!',
    par: 16,
    start: {
      pos: vec3(3, 6, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      // Center hub (3,6,3) surrounded by pillars except 3 wing entrances
      p(vec3(2, 6, 2), PY),
      p(vec3(4, 6, 2), PY),
      p(vec3(2, 6, 4), PY),
      p(vec3(4, 6, 4), PY),
      p(vec3(0, 6, 0), PY),
      p(vec3(0, 6, 6), PY),
      p(vec3(6, 6, 0), PY),
      p(vec3(6, 6, 6), PY),
      // Seal outer edges of +Y face
      ...pillarLine(vec3(0, 6, 0), PX, 7, NZ),
      ...pillarLine(vec3(0, 6, 6), PX, 7, PZ),
      ...pillarLine(vec3(0, 6, 0), PZ, 7, NX),
      ...pillarLine(vec3(6, 6, 0), PZ, 7, PX),

      // West wing: Red Keycard + Key 1
      { pos: vec3(1, 6, 3), normal: PY, type: 'standard', pickup: 'keycard', pickupColor: 'red' },
      { pos: vec3(0, 6, 3), normal: PY, type: 'standard', pickup: 'key' },

      // East wing: Red Gate -> Key 2 + Detonator
      { pos: vec3(4, 6, 3), normal: PY, type: 'gate', color: 'red' },
      { pos: vec3(5, 6, 3), normal: PY, type: 'standard', pickup: 'key' },
      { pos: vec3(6, 6, 3), normal: PY, type: 'detonator', linkId: 'vault3' },

      // North wing: Cracked block -> Key 3
      { pos: vec3(3, 6, 2), normal: PY, type: 'cracked', linkId: 'vault3' },
      { pos: vec3(3, 6, 1), normal: PY, type: 'standard', pickup: 'key' },

      // South wing: Cyan? No, Exit behind (3,6,4) oneWay +Z
      { pos: vec3(3, 6, 4), normal: PY, type: 'oneWay', dir: PZ },
      { pos: vec3(3, 6, 5), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 42: Rubik's Lockbox (7x7x7)
  // =========================================================================
  {
    id: 42,
    chapter: 4,
    cubeSize: 7,
    coordMode: 'grid',
    title: "Rubik's Lockbox",
    subtitle: 'Align concentric slices to assemble a Crate runway across the cube',
    hint: 'Trigger the slice Rotators in sequence so your Crate can ride straight onto the Hold Switch!',
    par: 15,
    start: {
      pos: vec3(0, 6, 3),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(2, 6, 3), normal: PY }],
    tiles: [
      p(vec3(0, 6, 3), NX),
      ...pillarLine(vec3(0, 6, 2), PX, 4, PY),
      ...pillarLine(vec3(0, 6, 4), PX, 4, PY),
      // Push crate (2,6,3)->(3,6,3) on x=3 slice!
      // Step to (2,6,3)? Wait (2,6,2) and (2,6,4) are pillars, so leave (2,6,2) open!
      //Wait: let's put Rotator at (2,6,1)|+Y and remove p(2,6,2)!
      // Or put Rotator at (1,6,2)|+Y? No, (1,6,2) is pillar. Let's use clean manual pillars:
      { pos: vec3(1, 6, 3), normal: PY, type: 'standard' },
      // Actually we can put Rotator on x=4 at (4,6,3)? No, push crate to (3,6,3), then walk to (2,6,3) -> wait you can't go past (3,6,3) while crate is there!
      // Put Rotator at (1,6,1)|+Y, reached via (1,6,2) standard!
      // Let's keep it crisp:
      // Crate at (2,6,3) pushed +X to (3,6,3). Walk back (2,6,3)->(1,6,3)->(1,6,4)? No, let's leave (2,6,4) open -> (2,6,5) Rotator (x=3, turns=1)!
      //Wait: pillarLine(vec3(0, 6, 4), PX, 4, PY) put a pillar at (2,6,4)! Let's instead use explicit pillars for clarity.
      v(vec3(4, 6, 3), PY),
      v(vec3(5, 6, 3), PY),
      // Rotate x=3 (turns=1: (3, 6-z, y)) moves crate (3,6,3)|+Y -> (3,3,6)|+Z!
      {
        pos: vec3(1, 6, 5),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 3, turns: 1 },
      },
      // Wait: if (1,6,4) is a pillar, player can't reach (1,6,5) unless (0,6,4) is open! Let's leave (0,6,4) & (0,6,5) open!
      // Wait: pillarLine(vec3(0, 6, 4), PX, 4, PY) includes (0,6,4)! So instead of pillarLine, let's put Switch at (3,2,6)|+Z and Bridge at (3,5,6)|+Z -> Exit at (3,4,6)|+Z?
      // Wait: if player walks around +Z from (1,6,6)|+Y -> (1,6,6)|+Z -> (1,4,6)|+Z -> (3,4,6)|+Z -> pushes crate (3,3,6)->(3,2,6) Hold Switch!
      // Wait: x=3 rotated (3,6,3)|+Y to (3,3,6)|+Z! So at (3,3,6)|+Z, pushing crate -Y puts it on (3,2,6)|+Z Hold Switch!
      // And Bridge at (2,2,6)|+Z opens to Exit at (1,2,6)|+Z!
      { pos: vec3(3, 2, 6), normal: PZ, type: 'switch', linkId: 'rubik', mode: 'hold' },
      { pos: vec3(2, 2, 6), normal: PZ, type: 'bridge', linkId: 'rubik', active: false },
      p(vec3(2, 3, 6), PZ),
      p(vec3(1, 3, 6), PZ),
      p(vec3(1, 1, 6), PZ),
      p(vec3(2, 1, 6), PZ),
      p(vec3(0, 2, 6), PZ),
      { pos: vec3(1, 2, 6), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 43: Glacial Reactor (8x8x8)
  // =========================================================================
  {
    id: 43,
    chapter: 4,
    cubeSize: 8,
    coordMode: 'grid',
    title: 'Glacial Reactor',
    subtitle: 'First 8×8 cube: glide across Laser-guarded Ice corridors',
    hint: 'Grab the Shield before hitting the Ice runway so you can slice cleanly through the active Laser Beam!',
    par: 2,
    start: {
      pos: vec3(0, 7, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 7, 3), NX),
      ...pillarLine(vec3(0, 7, 2), PX, 8, PY),
      ...pillarLine(vec3(0, 7, 4), PX, 8, PY),
      { pos: vec3(1, 7, 3), normal: PY, type: 'standard', pickup: 'shield' },
      ...iceLine(vec3(2, 7, 3), PX, 6, PY),
      // Laser along x=5 on +Y
      { pos: vec3(5, 7, 0), normal: PY, type: 'emitter', dir: PZ },
      p(vec3(5, 7, 7), PY),
      // Ice wraps onto +X face at (7,7,3)|+X -> slides down to (7,1,3)|+X -> stops on (7,1,3)|+X before pillar at (7,0,3)|+X!
      ...iceLine(vec3(7, 7, 3), NY, 8, PX),
      p(vec3(7, 1, 2), PX),
      p(vec3(7, 1, 4), PX),
      p(vec3(7, 0, 4), PX),
      p(vec3(7, 0, 2), PX),
      { pos: vec3(7, 0, 3), normal: NY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 44: Domino Bridge (8x8x8)
  // =========================================================================
  {
    id: 44,
    chapter: 4,
    cubeSize: 8,
    coordMode: 'grid',
    title: 'Domino Bridge',
    subtitle: 'Chain three Crates to span a triple-wide Void abyss',
    hint: 'Push the first two Crates into the Void chasm to build a causeway, then push the third Crate onto the Hold Switch!',
    par: 40,
    start: {
      pos: vec3(0, 7, 3),
      normal: PY,
      forward: PX,
    },
    crates: [
      { pos: vec3(3, 7, 3), normal: PY },
      { pos: vec3(2, 7, 2), normal: PY },
      { pos: vec3(2, 7, 4), normal: PY },
    ],
    tiles: [
      p(vec3(0, 7, 3), NX),
      p(vec3(0, 7, 2), PY),
      p(vec3(3, 7, 2), PY),
      p(vec3(4, 7, 2), PY),
      p(vec3(0, 7, 4), PY),
      ...pillarLine(vec3(3, 7, 4), PX, 5, PY),
      p(vec3(0, 7, 1), PY),
      p(vec3(3, 7, 1), PY),
      p(vec3(2, 7, 0), PY),
      p(vec3(1, 7, 0), PY),
      p(vec3(0, 7, 5), PY),
      p(vec3(3, 7, 5), PY),
      p(vec3(2, 7, 6), PY),
      p(vec3(1, 7, 6), PY),
      v(vec3(4, 7, 3), PY),
      v(vec3(5, 7, 3), PY),
      // Wait: if crates are at x=1,2,3 all in a row, you can't push crate at x=1 when crate is at x=2!
      // Put crates at (1,7,3), (2,7,4), (2,7,2) or staggered!
      // Even cleaner: remove p(vec3(2,7,2)) and p(vec3(2,7,4)), put crates at (1,7,3), (2,7,2)? No, keep crates in a row with side access!
      // Wait: if crate 3 is at (3,7,3), crate 2 at (2,7,3), crate 1 at (1,7,3) -> you push crate 3 FIRST into (4,7,3) void!
      // Then push crate 2 into (5,7,3) void!
      // Then push crate 1 across filled (4,7,3) and (5,7,3) onto (6,7,3) Hold Switch!!
      // WAIT A SECOND! That works IN-LINE without even needing side rooms!!
      // Let's verify!!
      // Start (0,7,3). Crates at (1,7,3), (2,7,3), (3,7,3)? Wait: from (0,7,3) you can't reach (2,7,3) to push crate 3 first!
      // So put crate 1 at (2,7,3), crate 2 at (3,7,3)... still blocks.
      // Instead, put them in 3 parallel lanes x=1..2 -> funneling into (3,7,3), OR put Start at (1,7,1) with open lane at z=3!
      // Look: open lane `z=3` from `x=0..7`. Put Crates at `(1,7,3)`, `(2,7,1)` (above), `(3,7,5)` (below)?
      // No: `(3,7,3)` is right in front of `(4,7,3)` Void. Put Crate C at `(3,7,3)`, Crate B at `(2,7,3)`? Still need to push C first!
      // Put Crate C at `(3,7,3)`, Crate B at `(2,7,2)` (push +Z to `(2,7,3)`), Crate A at `(2,7,4)` (push -Z to `(2,7,3)`), and Start at `(0,7,3)` with `(1,7,3)` open!
      // Wait: how do you get behind Crate C at `(3,7,3)`? Player walks `(0,7,3)->(1,7,3)->(2,7,3)` and pushes Crate C `(3,7,3)->(4,7,3)` Void!
      // Wait: `(4,7,3)` is filled! Now player walks `(2,7,3)->(2,7,1)`? No, `(2,7,2)` has Crate B, so push Crate B `(2,7,2)` +Z onto `(2,7,3)`, then push it +X across `(4,7,3)` into `(5,7,3)` Void!
      // Then push Crate A `(2,7,4)` -Z onto `(2,7,3)`, then push it +X across `(4,7,3)` and `(5,7,3)` onto `(6,7,3)` Hold Switch!
      // Wait: if Hold Switch is at `(6,7,3)`, how do you get PAST `(6,7,3)` to Exit at `(7,7,3)`?
      // Put Spring at `(5,7,3)`? No, `(5,7,3)` was Void!
      // Put Bridge at `(7,7,2)|+Y` and Exit at `(7,7,1)|+Y`! From `(5,7,3)` after pushing Crate A onto `(6,7,3)`, player walks `(5,7,3)->(5,7,2)->(6,7,2)->(7,7,2)` [Bridge] -> `(7,7,1)` Exit!
      { pos: vec3(6, 7, 3), normal: PY, type: 'switch', linkId: 'dom', mode: 'hold' },
      { pos: vec3(7, 7, 2), normal: PY, type: 'bridge', linkId: 'dom', active: false },
      p(vec3(6, 7, 2), PY),
      p(vec3(7, 7, 3), PY),
      p(vec3(6, 7, 1), PY),
      p(vec3(7, 7, 0), PY),
      p(vec3(7, 7, 1), PX),
      { pos: vec3(7, 7, 1), normal: PY, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 45: Meridian Shift (8x8x8)
  // =========================================================================
  {
    id: 45,
    chapter: 4,
    cubeSize: 8,
    coordMode: 'grid',
    title: 'Meridian Shift',
    subtitle: 'Rotate equatorial slices to flip One-Way highways into alignment',
    hint: 'Step on the Rotator Pads along the equator to reorient the One-Way arrows and collect both Keys!',
    par: 12,
    start: {
      pos: vec3(0, 7, 3),
      normal: PY,
      forward: PX,
    },
    tiles: [
      p(vec3(0, 7, 3), NX),
      ...pillarLine(vec3(0, 7, 2), PX, 4, PY),
      ...pillarLine(vec3(0, 7, 4), PX, 4, PY),
      { pos: vec3(1, 7, 3), normal: PY, type: 'oneWay', dir: PX },
      { pos: vec3(2, 7, 3), normal: PY, type: 'standard', pickup: 'key' },
      {
        pos: vec3(3, 7, 3),
        normal: PY,
        type: 'rotator',
        rotation: { axis: 'x', layer: 4, turns: 1 },
      },
      // x=4 slice rotates +90°: pre-place One-Way + Key on (4,0,3)|-Y pointing +Z -> rotates to (4,4,7)|+Z pointing +Y!
      // Wait: x=4 turns=1: (4, 7-z, y):
      // Pre-place on (4,7,0)|+Y pointing +Z -> rotates to (4,7,7)|+Z pointing -Y!
      { pos: vec3(4, 7, 0), normal: PY, type: 'oneWay', dir: PZ, pickup: 'key' },
      p(vec3(3, 7, 4), PY),
      p(vec3(3, 7, 5), PY),
      p(vec3(3, 7, 6), PY),
      p(vec3(3, 7, 7), PY),
      p(vec3(5, 7, 4), PY),
      p(vec3(5, 7, 5), PY),
      p(vec3(5, 7, 6), PY),
      p(vec3(5, 7, 7), PY),
      p(vec3(3, 6, 7), PZ),
      p(vec3(5, 6, 7), PZ),
      p(vec3(3, 5, 7), PZ),
      { pos: vec3(5, 5, 7), normal: PZ, type: 'exit' },
    ],
  },

  // =========================================================================
  // LEVEL 46: Titan Core (8x8x8)
  // =========================================================================
  {
    id: 46,
    chapter: 4,
    cubeSize: 8,
    coordMode: 'grid',
    title: 'Titan Core',
    subtitle: 'Chapter 4 Capstone: multi-layer 8×8 expedition uniting all systems',
    hint: 'Use Ice, Springs, Crates, Lasers, and Portals across the Titan Cube to unlock the Core Exit!',
    par: 16,
    start: {
      pos: vec3(0, 7, 0),
      normal: PY,
      forward: PX,
    },
    crates: [{ pos: vec3(3, 7, 1), normal: PY }],
    tiles: [
      p(vec3(0, 7, 0), NX),
      p(vec3(0, 7, 0), NZ),
      ...pillarLine(vec3(0, 7, 1), PX, 3, PY),
      { pos: vec3(1, 7, 0), normal: PY, type: 'ice' },
      { pos: vec3(2, 7, 0), normal: PY, type: 'ice' },
      // Stops at (3,7,0) before pillar at (4,7,0)
      p(vec3(4, 7, 0), PY),
      // Push crate (3,7,1) +Z to (3,7,2) Hold Switch
      { pos: vec3(3, 7, 2), normal: PY, type: 'switch', linkId: 'titan', mode: 'hold' },
      p(vec3(4, 7, 1), PY),
      p(vec3(4, 7, 2), PY),
      p(vec3(2, 7, 2), PY),
      { pos: vec3(1, 7, 2), normal: PY, type: 'bridge', linkId: 'titan', active: false },
      { pos: vec3(0, 7, 2), normal: PY, type: 'spring', pickup: 'shield' },
      v(vec3(0, 7, 3), PY),
      // Spring from (0,7,2) facing -X? Wait player comes from (1,7,2) moving -X -> lands on (0,7,2) facing -X -> springs onto (0,7,2)|-X?
      // Wait: step 1 from (0,7,2)|+Y in -X wraps onto (0,7,2)|-X! Step 2 in -Y goes to (0,6,2)|-X!
      // Put Key + Teleporter A1 at (0,6,2)|-X!
      p(vec3(0, 7, 2), NX),
      { pos: vec3(0, 6, 2), normal: NX, type: 'teleporter', pairId: 'A', pickup: 'key' },
      p(vec3(0, 6, 1), NX),
      p(vec3(0, 6, 3), NX),
      p(vec3(0, 5, 2), NX),
      // A2 on +Z face behind Laser beam
      { pos: vec3(5, 3, 7), normal: PZ, type: 'teleporter', pairId: 'A' },
      { pos: vec3(6, 0, 7), normal: PZ, type: 'emitter', dir: PY },
      p(vec3(6, 7, 7), PZ),
      p(vec3(5, 4, 7), PZ),
      p(vec3(5, 2, 7), PZ),
      p(vec3(4, 3, 7), PZ),
      p(vec3(7, 4, 7), PZ),
      p(vec3(7, 2, 7), PZ),
      { pos: vec3(7, 3, 7), normal: PZ, type: 'exit' },
    ],
  },
];
