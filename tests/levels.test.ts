import { describe, expect, it } from 'vitest';
import {
  ALL_NORMALS,
  LEVELS,
  canonicalStateHash,
  createGameState,
  decodeLevelInput,
  dotVec3,
  encodeLevelShareCode,
  fromCentered,
  generateAllSurfaceCoords,
  generateCubiePositions,
  getTangentDirs,
  isValidSurfaceTile,
  replaySolution,
  rotateVec3,
  solveLevelAStar,
  solveLevelBFS,
  stepOneTile,
  stepPlayer,
  tileKey,
  validateLevelDefinition,
  vec3,
  vecEq,
} from '../src/core';
import type { Axis, Layer, LevelDefinition, SliceRotation, Turns } from '../src/core';

describe('Core 3D Cube Math Invariants', () => {
  it('generates exactly 26 cubies and 54 valid surface tiles (legacy centered 3x3)', () => {
    const cubies = generateCubiePositions();
    expect(cubies).toHaveLength(26);
    for (const c of cubies) {
      expect(c.x === 0 && c.y === 0 && c.z === 0).toBe(false);
    }

    const surfaces = generateAllSurfaceCoords();
    expect(surfaces).toHaveLength(54);
    const keys = new Set(surfaces.map((s) => tileKey(s.pos, s.normal)));
    expect(keys.size).toBe(54);
    for (const s of surfaces) {
      expect(dotVec3(s.pos, s.normal)).toBe(1);
    }
  });

  it('generates exact outer-shell cubies and 6*N^2 surface tiles for N = 2, 3, 4, 5, 8, 10', () => {
    const sizes = [2, 3, 4, 5, 8, 10];
    for (const n of sizes) {
      const cubies = generateCubiePositions(n);
      const expectedCubies = n ** 3 - Math.max(0, n - 2) ** 3;
      expect(cubies).toHaveLength(expectedCubies);

      const surfaces = generateAllSurfaceCoords(n);
      expect(surfaces).toHaveLength(6 * n * n);
      const keys = new Set(surfaces.map((s) => tileKey(s.pos, s.normal)));
      expect(keys.size).toBe(6 * n * n);
      for (const s of surfaces) {
        expect(isValidSurfaceTile(s.pos, s.normal, n)).toBe(true);
      }
    }
  });

  it('90-degree slice rotations satisfy R^4 = I and R(+1) * R(-1) = I for N = 2..10', () => {
    const axes: Axis[] = ['x', 'y', 'z'];
    for (const n of [2, 3, 4, 5, 8, 10]) {
      const surfaces = generateAllSurfaceCoords(n);
      for (const axis of axes) {
        const rotCW: SliceRotation = { axis, layer: n - 1, turns: 1 };
        const rotCCW: SliceRotation = { axis, layer: n - 1, turns: -1 };
        for (const { pos, normal } of surfaces) {
          let p = pos;
          let norm = normal;

          expect(vecEq(rotateVec3(rotateVec3(p, rotCW, n), rotCCW, n), p)).toBe(true);
          expect(vecEq(rotateVec3(rotateVec3(norm, rotCW), rotCCW), norm)).toBe(true);

          for (let i = 0; i < 4; i++) {
            p = rotateVec3(p, rotCW, n);
            norm = rotateVec3(norm, rotCW);
            expect(isValidSurfaceTile(p, norm, n)).toBe(true);
          }
          expect(vecEq(p, pos)).toBe(true);
          expect(vecEq(norm, normal)).toBe(true);
        }
      }
    }
  });

  it('walking straight 4*N tiles around any great circle returns to start for N = 2, 3, 4, 5, 8, 10', () => {
    for (const n of [2, 3, 4, 5, 8, 10]) {
      for (const normal of ALL_NORMALS) {
        for (const dir of getTangentDirs(normal)) {
          const axis: Axis = normal.x !== 0 ? 'x' : normal.y !== 0 ? 'y' : 'z';
          const fixedCoord = normal[axis] > 0 ? n - 1 : 0;
          const startPos = vec3(
            axis === 'x' ? fixedCoord : 0,
            axis === 'y' ? fixedCoord : 0,
            axis === 'z' ? fixedCoord : 0
          );
          let pos = startPos;
          let norm = normal;
          let fwd = dir;

          for (let step = 0; step < 4 * n; step++) {
            const res = stepOneTile(pos, norm, fwd, n);
            pos = res.pos;
            norm = res.normal;
            fwd = res.forward;
            expect(isValidSurfaceTile(pos, norm, n)).toBe(true);
            expect(dotVec3(fwd, norm)).toBe(0);
          }

          expect(vecEq(pos, startPos)).toBe(true);
          expect(vecEq(norm, normal)).toBe(true);
          expect(vecEq(fwd, dir)).toBe(true);
        }
      }
    }
  });

  it('fromCentered adapter maps v1.0 {-1,0,1} coordinates deterministically to {0,1,2}', () => {
    const mapped = fromCentered(vec3(-1, 1, 0), -1, 3);
    expect(vecEq(mapped.pos, vec3(0, 2, 1))).toBe(true);
    expect(mapped.layer).toBe(0);
  });

  it('slice rotation moves cubies, surface tiles, tile directions, and riding player together', () => {
    const level: LevelDefinition = {
      id: 99,
      cubeSize: 3,
      coordMode: 'grid',
      title: 'Rotation Test',
      subtitle: '',
      hint: '',
      par: 1,
      start: { pos: vec3(1, 2, 1), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      tiles: [
        {
          pos: vec3(2, 2, 1),
          normal: vec3(0, 1, 0),
          type: 'rotator',
          rotation: { axis: 'x', layer: 2 as Layer, turns: 1 as Turns },
        },
        {
          pos: vec3(2, 2, 2),
          normal: vec3(0, 1, 0),
          type: 'oneWay',
          dir: vec3(0, 0, 1),
        },
      ],
    };

    const state = createGameState(level);
    const res = stepPlayer(state, vec3(1, 0, 0));
    expect(res.moved).toBe(true);

    // Player was on x=2 layer, so player rode along with x=2 rotation (+90° around X: (x, 2-z, y))
    expect(vecEq(res.state.player.pos, vec3(2, 1, 2))).toBe(true);
    expect(vecEq(res.state.player.normal, vec3(0, 0, 1))).toBe(true);

    // The oneWay tile on (2,2,2)|+Y rotated to (2,0,2)|+Z with dir (0, -1, 0)
    const rotatedTile = res.state.tiles.get(tileKey(vec3(2, 0, 2), vec3(0, 0, 1)));
    expect(rotatedTile?.type).toBe('oneWay');
    expect(vecEq(rotatedTile!.dir!, vec3(0, -1, 0))).toBe(true);
  });

  it('enforces fragile shatter, hop-over-edge, key-locked exit, detonator, and state immutability', () => {
    const level: LevelDefinition = {
      id: 100,
      cubeSize: 3,
      coordMode: 'grid',
      title: 'Mechanics Test',
      subtitle: '',
      hint: '',
      par: 4,
      start: { pos: vec3(0, 2, 1), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      tiles: [
        { pos: vec3(1, 2, 1), normal: vec3(0, 1, 0), type: 'fragile', pickup: 'hop' },
        { pos: vec3(2, 2, 1), normal: vec3(0, 1, 0), type: 'pillar' },
        { pos: vec3(2, 2, 1), normal: vec3(1, 0, 0), type: 'detonator', linkId: 'c1', pickup: 'key' },
        { pos: vec3(2, 1, 1), normal: vec3(1, 0, 0), type: 'cracked', linkId: 'c1' },
        { pos: vec3(2, 0, 1), normal: vec3(1, 0, 0), type: 'exit' },
      ],
    };

    const s0 = createGameState(level);
    const r1 = stepPlayer(s0, vec3(1, 0, 0));
    expect(r1.moved).toBe(true);
    expect(r1.state.player.hopCharges).toBe(1);
    expect(s0.moves).toBe(0);
    expect(s0.player.hopCharges).toBe(0);

    const r2 = stepPlayer(r1.state, vec3(1, 0, 0), true);
    expect(r2.moved).toBe(true);
    expect(vecEq(r2.state.player.pos, vec3(2, 2, 1))).toBe(true);
    expect(vecEq(r2.state.player.normal, vec3(1, 0, 0))).toBe(true);
    expect(r2.state.player.hopCharges).toBe(0);
    expect(r2.state.player.keysCollected).toBe(1);
    expect(r2.state.tiles.get(tileKey(vec3(1, 2, 1), vec3(0, 1, 0)))?.type).toBe('void');
    expect(r2.state.tiles.get(tileKey(vec3(2, 1, 1), vec3(1, 0, 0)))?.type).toBe('standard');

    const r3 = stepPlayer(r2.state, vec3(0, -1, 0));
    expect(r3.moved).toBe(true);
    const r4 = stepPlayer(r3.state, vec3(0, -1, 0));
    expect(r4.moved).toBe(true);
    expect(r4.state.won).toBe(true);
  });
});

describe('v2.0 Mechanics Tests', () => {
  it('ice slides across edges with cycle detection and counts as 1 move', () => {
    const level: LevelDefinition = {
      id: 201,
      cubeSize: 3,
      coordMode: 'grid',
      title: 'Ice Loop',
      subtitle: '',
      hint: '',
      par: 1,
      start: { pos: vec3(0, 2, 1), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      tiles: [
        { pos: vec3(1, 2, 1), normal: vec3(0, 1, 0), type: 'ice' },
        { pos: vec3(2, 2, 1), normal: vec3(0, 1, 0), type: 'ice' },
        { pos: vec3(2, 2, 1), normal: vec3(1, 0, 0), type: 'ice' },
        { pos: vec3(2, 1, 1), normal: vec3(1, 0, 0), type: 'ice' },
        { pos: vec3(2, 0, 1), normal: vec3(1, 0, 0), type: 'pillar' },
      ],
    };
    const s0 = createGameState(level);
    const r1 = stepPlayer(s0, vec3(1, 0, 0));
    expect(r1.moved).toBe(true);
    expect(r1.state.moves).toBe(1);
    expect(vecEq(r1.state.player.pos, vec3(2, 1, 1))).toBe(true);
    expect(vecEq(r1.state.player.normal, vec3(1, 0, 0))).toBe(true);
  });

  it('reinforced glass degrades to fragile then shatters to void', () => {
    const level: LevelDefinition = {
      id: 202,
      cubeSize: 3,
      coordMode: 'grid',
      title: 'Reinforced',
      subtitle: '',
      hint: '',
      par: 2,
      start: { pos: vec3(0, 2, 1), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      tiles: [
        { pos: vec3(1, 2, 1), normal: vec3(0, 1, 0), type: 'reinforced' },
      ],
    };
    const s0 = createGameState(level);
    const r1 = stepPlayer(s0, vec3(1, 0, 0));
    const r2 = stepPlayer(r1.state, vec3(1, 0, 0));
    expect(r2.state.tiles.get(tileKey(vec3(1, 2, 1), vec3(0, 1, 0)))?.type).toBe('fragile');
    const r3 = stepPlayer(r2.state, vec3(-1, 0, 0));
    const r4 = stepPlayer(r3.state, vec3(-1, 0, 0));
    expect(r4.state.tiles.get(tileKey(vec3(1, 2, 1), vec3(0, 1, 0)))?.type).toBe('void');
  });

  it('crates push over edges, fill void pits, hold switches, and block lasers', () => {
    const level: LevelDefinition = {
      id: 203,
      cubeSize: 4,
      coordMode: 'grid',
      title: 'Crate Mechanics',
      subtitle: '',
      hint: '',
      par: 5,
      start: { pos: vec3(0, 3, 1), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      crates: [
        { pos: vec3(1, 3, 1), normal: vec3(0, 1, 0) },
        { pos: vec3(1, 3, 2), normal: vec3(0, 1, 0) },
      ],
      tiles: [
        { pos: vec3(2, 3, 1), normal: vec3(0, 1, 0), type: 'switch', linkId: 's1', mode: 'hold' },
        { pos: vec3(3, 3, 1), normal: vec3(0, 1, 0), type: 'bridge', linkId: 's1', active: false },
        { pos: vec3(2, 3, 2), normal: vec3(0, 1, 0), type: 'void' },
        { pos: vec3(2, 3, 0), normal: vec3(0, 1, 0), type: 'emitter', dir: vec3(0, 0, 1) },
        { pos: vec3(2, 3, 3), normal: vec3(0, 1, 0), type: 'receiver', linkId: 'r1' },
      ],
    };
    const s0 = createGameState(level);
    // Beam hits receiver r1 initially
    expect(s0.poweredLinks.has('r1')).toBe(true);
    // Push crate 0 onto switch s1 (also blocks beam!)
    const r1 = stepPlayer(s0, vec3(1, 0, 0));
    expect(r1.moved).toBe(true);
    expect(r1.state.heldLinks.has('s1')).toBe(true);
    expect(r1.state.poweredLinks.has('r1')).toBe(false);
    expect(canonicalStateHash(r1.state)).not.toBe(canonicalStateHash(s0));

    // Step down to (1,3,2) -> wait crate 1 is at (1,3,2), pushing +Z pushes crate 1 onto (1,3,3); instead step left then down to (0,3,2) and push +X into void at (2,3,2)!
    const r2 = stepPlayer(r1.state, vec3(-1, 0, 0));
    const r3 = stepPlayer(r2.state, vec3(0, 0, 1));
    const r4 = stepPlayer(r3.state, vec3(1, 0, 0));
    expect(r4.moved).toBe(true);
    expect(r4.state.crates).toHaveLength(1);
    expect(r4.state.tiles.get(tileKey(vec3(2, 3, 2), vec3(0, 1, 0)))?.type).toBe('standard');
  });

  it('shield absorbs laser beam and keycard unlocks matching gate', () => {
    const level: LevelDefinition = {
      id: 204,
      cubeSize: 4,
      coordMode: 'grid',
      title: 'Shield & Keycard',
      subtitle: '',
      hint: '',
      par: 4,
      start: { pos: vec3(0, 3, 1), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      tiles: [
        { pos: vec3(1, 3, 1), normal: vec3(0, 1, 0), type: 'standard', pickup: 'shield' },
        { pos: vec3(2, 3, 0), normal: vec3(0, 1, 0), type: 'emitter', dir: vec3(0, 0, 1) },
        { pos: vec3(2, 3, 1), normal: vec3(0, 1, 0), type: 'standard', pickup: 'keycard', pickupColor: 'cyan' },
        { pos: vec3(3, 3, 1), normal: vec3(0, 1, 0), type: 'gate', color: 'cyan' },
        { pos: vec3(3, 3, 2), normal: vec3(0, 1, 0), type: 'exit' },
      ],
    };
    const s0 = createGameState(level);
    const r1 = stepPlayer(s0, vec3(1, 0, 0));
    expect(r1.state.player.shieldCharges).toBe(1);
    const r2 = stepPlayer(r1.state, vec3(1, 0, 0));
    expect(r2.moved).toBe(true);
    expect(r2.state.player.shieldCharges).toBe(0);
    expect(r2.state.player.keycards).toEqual(['cyan']);
    const r3 = stepPlayer(r2.state, vec3(1, 0, 0));
    expect(r3.moved).toBe(true);
    const r4 = stepPlayer(r3.state, vec3(0, 0, 1));
    expect(r4.state.won).toBe(true);
  });
});

describe('Editor Serialization & Validation', () => {
  it('validates missing exit and unpaired teleporters', () => {
    const bad: LevelDefinition = {
      id: 999,
      cubeSize: 4,
      coordMode: 'grid',
      title: 'Bad',
      subtitle: '',
      hint: '',
      par: 5,
      start: { pos: vec3(0, 3, 0), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
      tiles: [{ pos: vec3(1, 3, 0), normal: vec3(0, 1, 0), type: 'teleporter', pairId: 'A' }],
    };
    const res = validateLevelDefinition(bad);
    expect(res.valid).toBe(false);
    expect(res.issues.length).toBeGreaterThanOrEqual(2);
  });

  it('round-trips level definitions via cubed2 share codes', () => {
    const sample = LEVELS[12]!;
    const code = encodeLevelShareCode(sample);
    expect(code.startsWith('cubed2:')).toBe(true);
    const decoded = decodeLevelInput(code);
    expect(decoded.title).toBe(sample.title);
    expect(decoded.cubeSize).toBe(sample.cubeSize);
    expect(decoded.par).toBe(sample.par);
    const solved = solveLevelBFS(decoded, { maxStates: 5000 });
    expect(solved.solvable).toBe(true);
  });
});

describe('All 56 Campaign Levels — Solvability & Par Verification', () => {
  it('contains 56 unique levels numbered 1..56', () => {
    expect(LEVELS).toHaveLength(56);
    expect(LEVELS.map((l) => l.id)).toEqual(Array.from({ length: 56 }, (_, i) => i + 1));
  });

  for (const level of LEVELS) {
    const size = level.cubeSize ?? 3;
    it(`Level ${level.id} ("${level.title}", ${size}x${size}) is valid and solvable in par ${level.par}`, () => {
      const validation = validateLevelDefinition(level);
      expect(validation.valid).toBe(true);

      const bfsLimit = size <= 6 ? 40_000 : 12_000;
      const bfs = solveLevelBFS(level, { maxStates: bfsLimit, maxMs: 5000 });
      if (bfs.solvable) {
        if (bfs.minMoves !== level.par) {
          console.log(`Level ${level.id} ("${level.title}") shortest BFS = ${bfs.minMoves}, par = ${level.par}`);
        }
        expect(bfs.minMoves).toBe(level.par);
      } else {
        const astar = solveLevelAStar(level, { maxStates: 60_000, maxMs: 5000, heuristicWeight: 1.5 });
        if (!astar.solvable) {
          console.log(`Level ${level.id} ("${level.title}") NOT SOLVED! explored=${astar.statesExplored}`);
        }
        expect(astar.solvable).toBe(true);
        const replay = replaySolution(level, astar.path);
        expect(replay.won).toBe(true);
        if (astar.minMoves !== level.par) {
          console.log(`Level ${level.id} ("${level.title}") A* = ${astar.minMoves}, par = ${level.par}`);
        }
        expect(astar.minMoves).toBe(level.par);
      }
    });
  }
});

