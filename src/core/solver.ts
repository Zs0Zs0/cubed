import { canonicalStateHash, createGameState, getValidMoves, stepPlayer } from './engine';
import { cubeSurfaceDistance, dotVec3, isValidSurfaceTile, tileKey } from './math';
import {
  MAX_CUBE_SIZE,
  MIN_CUBE_SIZE,
  type GameState,
  type LevelDefinition,
  type Vec3,
} from './types';

export interface SolverMove {
  readonly stepDir: Vec3;
  readonly useHop: boolean;
}

export interface SolveResult {
  readonly solvable: boolean;
  readonly minMoves: number;
  readonly statesExplored: number;
  readonly timedOut: boolean;
  readonly path: readonly SolverMove[];
}

export interface LevelValidationIssue {
  readonly severity: 'error' | 'warning';
  readonly message: string;
}

export interface LevelValidationResult {
  readonly valid: boolean;
  readonly issues: readonly LevelValidationIssue[];
}

export function validateLevelDefinition(level: LevelDefinition): LevelValidationResult {
  const issues: LevelValidationIssue[] = [];
  const cubeSize = level.cubeSize ?? 3;

  if (!Number.isInteger(cubeSize) || cubeSize < MIN_CUBE_SIZE || cubeSize > MAX_CUBE_SIZE) {
    issues.push({
      severity: 'error',
      message: `Cube size must be between ${MIN_CUBE_SIZE} and ${MAX_CUBE_SIZE}.`,
    });
    return { valid: false, issues };
  }

  try {
    const state = createGameState(level);

    let exitCount = 0;
    const teleporterCounts = new Map<string, number>();
    const bridgeLinks = new Set<string>();
    const switchOrReceiverLinks = new Set<string>();
    const crackedLinks = new Set<string>();
    const detonatorLinks = new Set<string>();

    for (const tile of state.tiles.values()) {
      if (tile.type === 'exit') exitCount++;
      if (tile.type === 'teleporter' && tile.pairId) {
        teleporterCounts.set(tile.pairId, (teleporterCounts.get(tile.pairId) ?? 0) + 1);
      }
      if (tile.type === 'bridge' && tile.linkId) bridgeLinks.add(tile.linkId);
      if ((tile.type === 'switch' || tile.type === 'receiver') && tile.linkId) {
        switchOrReceiverLinks.add(tile.linkId);
      }
      if (tile.type === 'cracked' && tile.linkId) crackedLinks.add(tile.linkId);
      if (tile.type === 'detonator' && tile.linkId) detonatorLinks.add(tile.linkId);
    }

    if (exitCount === 0) {
      issues.push({ severity: 'error', message: 'Place at least one Exit Portal.' });
    }

    const startTile = state.tiles.get(tileKey(state.player.pos, state.player.normal));
    if (
      !startTile ||
      startTile.type === 'pillar' ||
      startTile.type === 'cracked' ||
      startTile.type === 'void' ||
      startTile.type === 'emitter'
    ) {
      issues.push({ severity: 'error', message: 'Start tile cannot sit on an obstacle or void.' });
    }

    for (const [pairId, count] of teleporterCounts.entries()) {
      if (count !== 2) {
        issues.push({
          severity: 'error',
          message: `Teleporter pair "${pairId}" needs 2 portals (currently ${count}).`,
        });
      }
    }

    for (const linkId of bridgeLinks) {
      if (!switchOrReceiverLinks.has(linkId)) {
        issues.push({
          severity: 'warning',
          message: `Bridge link "${linkId}" has no Switch or Laser Receiver.`,
        });
      }
    }
    for (const linkId of crackedLinks) {
      if (!detonatorLinks.has(linkId)) {
        issues.push({
          severity: 'warning',
          message: `Cracked link "${linkId}" has no linked Detonator.`,
        });
      }
    }

    if (!isValidSurfaceTile(state.player.pos, state.player.normal, cubeSize)) {
      issues.push({ severity: 'error', message: 'Start position is invalid.' });
    }
    if (dotVec3(state.player.forward, state.player.normal) !== 0) {
      issues.push({ severity: 'error', message: 'Start forward direction is invalid.' });
    }
  } catch (err) {
    issues.push({
      severity: 'error',
      message: err instanceof Error ? err.message : 'Invalid level structure.',
    });
  }

  return {
    valid: !issues.some((i) => i.severity === 'error'),
    issues,
  };
}

export function solveLevelBFS(
  level: LevelDefinition,
  options: { maxStates?: number; maxMs?: number } = {}
): SolveResult {
  const maxStates = options.maxStates ?? 80_000;
  const maxMs = options.maxMs ?? 15_000;
  const t0 = Date.now();

  const initial = createGameState(level);
  if (initial.won) {
    return { solvable: true, minMoves: 0, statesExplored: 1, timedOut: false, path: [] };
  }

  interface QueueNode {
    state: GameState;
    parent: number;
    move: SolverMove | null;
  }

  const visited = new Set<string>();
  visited.add(canonicalStateHash(initial));
  const queue: QueueNode[] = [{ state: initial, parent: -1, move: null }];
  let head = 0;

  while (head < queue.length && visited.size < maxStates) {
    if ((head & 255) === 0 && Date.now() - t0 > maxMs) {
      return {
        solvable: false,
        minMoves: -1,
        statesExplored: visited.size,
        timedOut: true,
        path: [],
      };
    }

    const nodeIdx = head++;
    const { state } = queue[nodeIdx]!;
    const moveOptions = getValidMoves(state);

    for (const opt of moveOptions) {
      const res = stepPlayer(state, opt.stepDir, opt.useHop);
      if (!res.moved) continue;

      const move: SolverMove = { stepDir: opt.stepDir, useHop: opt.useHop };
      if (res.state.won) {
        const path: SolverMove[] = [move];
        let cur = nodeIdx;
        while (cur >= 0) {
          const n = queue[cur]!;
          if (n.move) path.push(n.move);
          cur = n.parent;
        }
        path.reverse();
        return {
          solvable: true,
          minMoves: res.state.moves,
          statesExplored: visited.size,
          timedOut: false,
          path,
        };
      }

      const hash = canonicalStateHash(res.state);
      if (!visited.has(hash)) {
        visited.add(hash);
        queue.push({ state: res.state, parent: nodeIdx, move });
      }
    }
  }

  return {
    solvable: false,
    minMoves: -1,
    statesExplored: visited.size,
    timedOut: visited.size >= maxStates,
    path: [],
  };
}

function estimateHeuristic(state: GameState): number {
  const { player, tiles, totalKeys } = state;
  const exits: Array<{ pos: Vec3; normal: Vec3 }> = [];
  const keys: Array<{ pos: Vec3; normal: Vec3 }> = [];

  for (const t of tiles.values()) {
    if (t.type === 'exit') exits.push({ pos: t.pos, normal: t.normal });
    if (t.pickup === 'key') keys.push({ pos: t.pos, normal: t.normal });
  }

  if (exits.length === 0) return 0;

  let minExitDist = Infinity;
  for (const e of exits) {
    const d = cubeSurfaceDistance(player.pos, player.normal, e.pos, e.normal);
    if (d < minExitDist) minExitDist = d;
  }

  if (player.keysCollected >= totalKeys || keys.length === 0) {
    return minExitDist;
  }

  let minKeyDist = Infinity;
  for (const k of keys) {
    const d = cubeSurfaceDistance(player.pos, player.normal, k.pos, k.normal);
    if (d < minKeyDist) minKeyDist = d;
  }

  return minKeyDist + Math.max(1, keys.length - 1);
}

export function solveLevelAStar(
  level: LevelDefinition,
  options: { maxStates?: number; maxMs?: number; heuristicWeight?: number } = {}
): SolveResult {
  const maxStates = options.maxStates ?? 80_000;
  const maxMs = options.maxMs ?? 15_000;
  const weight = options.heuristicWeight ?? 1.5;
  const t0 = Date.now();

  const initial = createGameState(level);
  if (initial.won) {
    return { solvable: true, minMoves: 0, statesExplored: 1, timedOut: false, path: [] };
  }

  interface HeapNode {
    f: number;
    g: number;
    state: GameState;
    parent: number;
    move: SolverMove | null;
  }

  const nodes: HeapNode[] = [
    {
      f: weight * estimateHeuristic(initial),
      g: 0,
      state: initial,
      parent: -1,
      move: null,
    },
  ];
  const heap: number[] = [0];

  const pushHeap = (idx: number) => {
    heap.push(idx);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (nodes[heap[p]!]!.f <= nodes[heap[i]!]!.f) break;
      const tmp = heap[p]!;
      heap[p] = heap[i]!;
      heap[i] = tmp;
      i = p;
    }
  };

  const popHeap = (): number => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const len = heap.length;
      while (true) {
        let smallest = i;
        const l = i * 2 + 1;
        const r = i * 2 + 2;
        if (l < len && nodes[heap[l]!]!.f < nodes[heap[smallest]!]!.f) smallest = l;
        if (r < len && nodes[heap[r]!]!.f < nodes[heap[smallest]!]!.f) smallest = r;
        if (smallest === i) break;
        const tmp = heap[i]!;
        heap[i] = heap[smallest]!;
        heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  const bestG = new Map<string, number>();
  bestG.set(canonicalStateHash(initial), 0);
  let explored = 0;

  while (heap.length > 0 && bestG.size < maxStates) {
    if ((explored & 255) === 0 && Date.now() - t0 > maxMs) {
      return {
        solvable: false,
        minMoves: -1,
        statesExplored: bestG.size,
        timedOut: true,
        path: [],
      };
    }

    const nodeIdx = popHeap();
    const node = nodes[nodeIdx]!;
    explored++;

    const moveOptions = getValidMoves(node.state);
    for (const opt of moveOptions) {
      const res = stepPlayer(node.state, opt.stepDir, opt.useHop);
      if (!res.moved) continue;

      const move: SolverMove = { stepDir: opt.stepDir, useHop: opt.useHop };
      if (res.state.won) {
        const path: SolverMove[] = [move];
        let cur = nodeIdx;
        while (cur >= 0) {
          const n = nodes[cur]!;
          if (n.move) path.push(n.move);
          cur = n.parent;
        }
        path.reverse();
        return {
          solvable: true,
          minMoves: res.state.moves,
          statesExplored: bestG.size,
          timedOut: false,
          path,
        };
      }

      const hash = canonicalStateHash(res.state);
      const g = res.state.moves;
      const prevBest = bestG.get(hash);
      if (prevBest === undefined || g < prevBest) {
        bestG.set(hash, g);
        const h = estimateHeuristic(res.state);
        const newIdx = nodes.length;
        nodes.push({
          f: g + weight * h,
          g,
          state: res.state,
          parent: nodeIdx,
          move,
        });
        pushHeap(newIdx);
      }
    }
  }

  return {
    solvable: false,
    minMoves: -1,
    statesExplored: bestG.size,
    timedOut: bestG.size >= maxStates,
    path: [],
  };
}

export function replaySolution(
  level: LevelDefinition,
  path: readonly SolverMove[]
): { won: boolean; moves: number; finalState: GameState } {
  let state = createGameState(level);
  for (const m of path) {
    const res = stepPlayer(state, m.stepDir, m.useHop);
    if (!res.moved) {
      return { won: false, moves: state.moves, finalState: state };
    }
    state = res.state;
  }
  return { won: state.won, moves: state.moves, finalState: state };
}
