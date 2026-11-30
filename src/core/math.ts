import type { Axis, Mat3, SliceRotation, TileKey, Vec3 } from './types';

export const IDENTITY_MAT3: Mat3 = [
  1, 0, 0,
  0, 1, 0,
  0, 0, 1,
];

export const ALL_NORMALS: readonly Vec3[] = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 1, z: 0 },
  { x: 0, y: -1, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
];

export function cleanZero(n: number): number {
  return n === 0 ? 0 : n;
}

export function vec3(x: number, y: number, z: number): Vec3 {
  return {
    x: cleanZero(x),
    y: cleanZero(y),
    z: cleanZero(z),
  };
}

export function vecEq(a: Vec3, b: Vec3): boolean {
  return a.x === b.x && a.y === b.y && a.z === b.z;
}

export function addVec3(a: Vec3, b: Vec3): Vec3 {
  return vec3(a.x + b.x, a.y + b.y, a.z + b.z);
}

export function negVec3(v: Vec3): Vec3 {
  return vec3(-v.x, -v.y, -v.z);
}

export function dotVec3(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function crossVec3(a: Vec3, b: Vec3): Vec3 {
  return vec3(
    a.y * b.z - a.z * b.y,
    a.z * b.x - a.x * b.z,
    a.x * b.y - a.y * b.x
  );
}

export function maxAbsVec3(v: Vec3): number {
  return Math.max(Math.abs(v.x), Math.abs(v.y), Math.abs(v.z));
}

export function manhattanVec3(a: Vec3, b: Vec3): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.z - b.z);
}

export function getCoord(v: Vec3, axis: Axis): number {
  return v[axis];
}

export function tileKey(pos: Vec3, normal: Vec3): TileKey {
  return `${cleanZero(pos.x)},${cleanZero(pos.y)},${cleanZero(pos.z)}|${cleanZero(normal.x)},${cleanZero(normal.y)},${cleanZero(normal.z)}`;
}

export function cubieIdFromPos(pos: Vec3): string {
  return `${cleanZero(pos.x)},${cleanZero(pos.y)},${cleanZero(pos.z)}`;
}

export function isNormalVec(v: Vec3): boolean {
  return ALL_NORMALS.some((n) => vecEq(n, v));
}

export function isValidSurfaceTile(pos: Vec3, normal: Vec3, cubeSize: number): boolean {
  if (!isNormalVec(normal)) return false;
  if (
    !Number.isInteger(pos.x) ||
    !Number.isInteger(pos.y) ||
    !Number.isInteger(pos.z) ||
    pos.x < 0 ||
    pos.x >= cubeSize ||
    pos.y < 0 ||
    pos.y >= cubeSize ||
    pos.z < 0 ||
    pos.z >= cubeSize
  ) {
    return false;
  }
  const axis: Axis = normal.x !== 0 ? 'x' : normal.y !== 0 ? 'y' : 'z';
  const expected = normal[axis] > 0 ? cubeSize - 1 : 0;
  return pos[axis] === expected;
}

export function isCenteredSurfaceTile(pos: Vec3, normal: Vec3): boolean {
  if (!isNormalVec(normal)) return false;
  return maxAbsVec3(pos) <= 1 && dotVec3(pos, normal) === 1;
}

export function fromCenteredPos(pos: Vec3, cubeSize = 3): Vec3 {
  const offset = (cubeSize - 1) / 2;
  return vec3(pos.x + offset, pos.y + offset, pos.z + offset);
}

export function fromCenteredLayer(layer: number, cubeSize = 3): number {
  return layer + (cubeSize - 1) / 2;
}

export function fromCentered(
  pos: Vec3,
  layer: number,
  cubeSize = 3
): { pos: Vec3; layer: number } {
  return {
    pos: fromCenteredPos(pos, cubeSize),
    layer: fromCenteredLayer(layer, cubeSize),
  };
}

/**
 * Exact 90° integer rotation around axis using right-hand rule:
 * angle = turns * +90°.
 * When cubeSize is provided, rotates grid position around (cubeSize - 1) / 2 without floats.
 * When cubeSize is omitted, rotates free vector/centered coordinate around origin.
 */
export function rotateVec3(v: Vec3, rot: SliceRotation, cubeSize?: number): Vec3 {
  const { axis, turns } = rot;
  if (cubeSize === undefined) {
    if (axis === 'x') {
      return turns === 1 ? vec3(v.x, -v.z, v.y) : vec3(v.x, v.z, -v.y);
    }
    if (axis === 'y') {
      return turns === 1 ? vec3(v.z, v.y, -v.x) : vec3(-v.z, v.y, v.x);
    }
    return turns === 1 ? vec3(-v.y, v.x, v.z) : vec3(v.y, -v.x, v.z);
  }

  const m = cubeSize - 1;
  if (axis === 'x') {
    return turns === 1 ? vec3(v.x, m - v.z, v.y) : vec3(v.x, v.z, m - v.y);
  }
  if (axis === 'y') {
    return turns === 1 ? vec3(v.z, v.y, m - v.x) : vec3(m - v.z, v.y, v.x);
  }
  return turns === 1 ? vec3(m - v.y, v.x, v.z) : vec3(v.y, m - v.x, v.z);
}

export function rotationMat3(rot: SliceRotation): Mat3 {
  const e1 = rotateVec3(vec3(1, 0, 0), rot);
  const e2 = rotateVec3(vec3(0, 1, 0), rot);
  const e3 = rotateVec3(vec3(0, 0, 1), rot);
  return [
    e1.x, e2.x, e3.x,
    e1.y, e2.y, e3.y,
    e1.z, e2.z, e3.z,
  ];
}

export function mulMat3(a: Mat3, b: Mat3): Mat3 {
  return [
    cleanZero(a[0] * b[0] + a[1] * b[3] + a[2] * b[6]),
    cleanZero(a[0] * b[1] + a[1] * b[4] + a[2] * b[7]),
    cleanZero(a[0] * b[2] + a[1] * b[5] + a[2] * b[8]),

    cleanZero(a[3] * b[0] + a[4] * b[3] + a[5] * b[6]),
    cleanZero(a[3] * b[1] + a[4] * b[4] + a[5] * b[7]),
    cleanZero(a[3] * b[2] + a[4] * b[5] + a[5] * b[8]),

    cleanZero(a[6] * b[0] + a[7] * b[3] + a[8] * b[6]),
    cleanZero(a[6] * b[1] + a[7] * b[4] + a[8] * b[7]),
    cleanZero(a[6] * b[2] + a[7] * b[5] + a[8] * b[8]),
  ];
}

export function getTangentDirs(normal: Vec3): readonly Vec3[] {
  return ALL_NORMALS.filter((n) => dotVec3(n, normal) === 0);
}

export function generateCubiePositions(cubeSize?: number): Vec3[] {
  const list: Vec3[] = [];
  if (cubeSize === undefined) {
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          if (x === 0 && y === 0 && z === 0) continue;
          list.push(vec3(x, y, z));
        }
      }
    }
    return list;
  }

  const max = cubeSize - 1;
  for (let x = 0; x < cubeSize; x++) {
    for (let y = 0; y < cubeSize; y++) {
      for (let z = 0; z < cubeSize; z++) {
        if (
          x === 0 ||
          x === max ||
          y === 0 ||
          y === max ||
          z === 0 ||
          z === max
        ) {
          list.push(vec3(x, y, z));
        }
      }
    }
  }
  return list;
}

export function generateAllSurfaceCoords(cubeSize?: number): Array<{ pos: Vec3; normal: Vec3 }> {
  const coords: Array<{ pos: Vec3; normal: Vec3 }> = [];
  const cubies = generateCubiePositions(cubeSize);
  if (cubeSize === undefined) {
    for (const pos of cubies) {
      for (const normal of ALL_NORMALS) {
        if (dotVec3(pos, normal) === 1) {
          coords.push({ pos, normal });
        }
      }
    }
    return coords;
  }

  for (const pos of cubies) {
    for (const normal of ALL_NORMALS) {
      if (isValidSurfaceTile(pos, normal, cubeSize)) {
        coords.push({ pos, normal });
      }
    }
  }
  return coords;
}

export interface StepOnceResult {
  readonly pos: Vec3;
  readonly normal: Vec3;
  readonly forward: Vec3;
  readonly wrapped: boolean;
}

/**
 * Steps 1 tile from (pos, normal) along unit tangent vector stepDir.
 * Wraps smoothly 90 degrees onto the adjacent face when stepping off an edge.
 * When cubeSize is omitted, operates on legacy centered 3x3 coordinates {-1, 0, 1}.
 */
export function stepOneTile(
  pos: Vec3,
  normal: Vec3,
  stepDir: Vec3,
  cubeSize?: number
): StepOnceResult {
  if (dotVec3(stepDir, normal) !== 0 || Math.abs(stepDir.x) + Math.abs(stepDir.y) + Math.abs(stepDir.z) !== 1) {
    throw new Error(`Invalid stepDir=${JSON.stringify(stepDir)} for normal=${JSON.stringify(normal)}`);
  }

  if (cubeSize === undefined) {
    if (dotVec3(pos, normal) !== 1) {
      throw new Error(`Invalid surface tile: pos=${JSON.stringify(pos)} normal=${JSON.stringify(normal)}`);
    }
    const nextPos = addVec3(pos, stepDir);
    if (maxAbsVec3(nextPos) <= 1) {
      return {
        pos: nextPos,
        normal,
        forward: stepDir,
        wrapped: false,
      };
    }
    return {
      pos,
      normal: stepDir,
      forward: negVec3(normal),
      wrapped: true,
    };
  }

  if (!isValidSurfaceTile(pos, normal, cubeSize)) {
    throw new Error(
      `Invalid surface tile for N=${cubeSize}: pos=${JSON.stringify(pos)} normal=${JSON.stringify(normal)}`
    );
  }

  const nextPos = addVec3(pos, stepDir);
  if (
    nextPos.x >= 0 &&
    nextPos.x < cubeSize &&
    nextPos.y >= 0 &&
    nextPos.y < cubeSize &&
    nextPos.z >= 0 &&
    nextPos.z < cubeSize
  ) {
    return {
      pos: nextPos,
      normal,
      forward: stepDir,
      wrapped: false,
    };
  }

  return {
    pos,
    normal: stepDir,
    forward: negVec3(normal),
    wrapped: true,
  };
}

/**
 * Approximate shortest surface distance between two tiles on an N×N×N cube.
 * Used as an admissible/fast heuristic for A* solving on large cubes.
 */
export function cubeSurfaceDistance(aPos: Vec3, aNormal: Vec3, bPos: Vec3, bNormal: Vec3): number {
  const manhattan = manhattanVec3(aPos, bPos);
  if (vecEq(aNormal, bNormal)) {
    return manhattan;
  }
  if (dotVec3(aNormal, bNormal) === -1) {
    return manhattan + 2;
  }
  return manhattan + 1;
}

