import type { LevelDefinition } from '../types';
import { CHAPTER_0_LEVELS } from './chapter0';
import { CHAPTER_1_LEVELS } from './chapter1';
import { CHAPTER_2_LEVELS } from './chapter2';
import { CHAPTER_3_LEVELS } from './chapter3';
import { CHAPTER_4_LEVELS } from './chapter4';
import { CHAPTER_5_LEVELS } from './chapter5';

export interface ChapterMeta {
  readonly id: number;
  readonly name: string;
  readonly subtitle: string;
  readonly sizeRange: string;
}

export const CHAPTERS: readonly ChapterMeta[] = [
  { id: 0, name: 'Chapter 0: Awakening', subtitle: 'Core Mechanics', sizeRange: '3×3' },
  { id: 1, name: 'Chapter 1: Glacier & Gear', subtitle: 'Ice, Conveyors, Reinforced & Springs', sizeRange: '2×2–4×4' },
  { id: 2, name: 'Chapter 2: Switches & Crates', subtitle: 'Pressure Switches, Bridges & Crates', sizeRange: '3×3–5×5' },
  { id: 3, name: 'Chapter 3: Photon Cube', subtitle: 'Lasers, Receivers, Shields & Keycards', sizeRange: '4×4–6×6' },
  { id: 4, name: 'Chapter 4: Titan Vaults', subtitle: 'Multi-Face Combinatorial Puzzles', sizeRange: '6×6–8×8' },
  { id: 5, name: 'Chapter 5: Omega Deca', subtitle: 'Grand Master Mega-Cubes', sizeRange: '8×8–10×10' },
];

export const LEVELS: readonly LevelDefinition[] = [
  ...CHAPTER_0_LEVELS,
  ...CHAPTER_1_LEVELS,
  ...CHAPTER_2_LEVELS,
  ...CHAPTER_3_LEVELS,
  ...CHAPTER_4_LEVELS,
  ...CHAPTER_5_LEVELS,
];

export {
  CHAPTER_0_LEVELS,
  CHAPTER_1_LEVELS,
  CHAPTER_2_LEVELS,
  CHAPTER_3_LEVELS,
  CHAPTER_4_LEVELS,
  CHAPTER_5_LEVELS,
};
