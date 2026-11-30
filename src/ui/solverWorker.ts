import { solveLevelAStar, solveLevelBFS } from '../core';
import type { LevelDefinition, SolveResult } from '../core';

self.onmessage = (e: MessageEvent<{ level: LevelDefinition; maxStates?: number; maxMs?: number }>) => {
  const { level, maxStates = 30_000, maxMs = 4000 } = e.data;
  const size = level.cubeSize ?? 3;
  let result: SolveResult;
  if (size <= 5) {
    result = solveLevelBFS(level, { maxStates, maxMs });
    if (!result.solvable && result.timedOut) {
      result = solveLevelAStar(level, { maxStates: maxStates * 2, maxMs });
    }
  } else {
    result = solveLevelAStar(level, { maxStates: maxStates * 2, maxMs, heuristicWeight: 1.5 });
  }
  self.postMessage(result);
};
