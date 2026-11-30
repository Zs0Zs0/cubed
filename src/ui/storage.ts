import type { LevelDefinition } from '../core';

export interface LevelProgress {
  bestMoves: number;
  stars: 1 | 2 | 3;
}

export type ProgressMap = Record<number, LevelProgress>;
export type CustomProgressMap = Record<string, LevelProgress>;

export interface CustomLevelEntry {
  id: string;
  updatedAt: number;
  level: LevelDefinition;
}

const STORAGE_KEY = 'cubed_progress_v1';
const CUSTOM_LEVELS_KEY = 'cubed_custom_levels_v1';
const CUSTOM_PROGRESS_KEY = 'cubed_custom_progress_v1';

export function computeStars(moves: number, par: number): 1 | 2 | 3 {
  if (moves <= par) return 3;
  if (moves <= par + 2) return 2;
  return 1;
}

export function loadProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as ProgressMap;
  } catch {
    return {};
  }
}

export function saveLevelCompletion(levelId: number, moves: number, par: number): ProgressMap {
  const progress = loadProgress();
  const stars = computeStars(moves, par);
  const existing = progress[levelId];
  const updated: LevelProgress = {
    bestMoves: existing ? Math.min(existing.bestMoves, moves) : moves,
    stars: existing ? (Math.max(existing.stars, stars) as 1 | 2 | 3) : stars,
  };
  progress[levelId] = updated;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
  return progress;
}

export function loadCustomLevels(): CustomLevelEntry[] {
  try {
    const raw = localStorage.getItem(CUSTOM_LEVELS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed as CustomLevelEntry[];
  } catch {
    return [];
  }
}

export function saveCustomLevel(entry: CustomLevelEntry): CustomLevelEntry[] {
  const list = loadCustomLevels();
  const idx = list.findIndex((e) => e.id === entry.id);
  if (idx >= 0) {
    list[idx] = entry;
  } else {
    list.unshift(entry);
  }
  try {
    localStorage.setItem(CUSTOM_LEVELS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
  return list;
}

export function deleteCustomLevel(id: string): CustomLevelEntry[] {
  const list = loadCustomLevels().filter((e) => e.id !== id);
  try {
    localStorage.setItem(CUSTOM_LEVELS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
  return list;
}

export function loadCustomProgress(): CustomProgressMap {
  try {
    const raw = localStorage.getItem(CUSTOM_PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null) return {};
    return parsed as CustomProgressMap;
  } catch {
    return {};
  }
}

export function saveCustomCompletion(customId: string, moves: number, par: number): CustomProgressMap {
  const progress = loadCustomProgress();
  const stars = computeStars(moves, par);
  const existing = progress[customId];
  const updated: LevelProgress = {
    bestMoves: existing ? Math.min(existing.bestMoves, moves) : moves,
    stars: existing ? (Math.max(existing.stars, stars) as 1 | 2 | 3) : stars,
  };
  progress[customId] = updated;
  try {
    localStorage.setItem(CUSTOM_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
  return progress;
}

