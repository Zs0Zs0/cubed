# CUBED — Developer's Guide

This guide documents the architecture, mathematical invariants, conventions, and extension workflows for **CUBED v2.0**.

---

## 1. Tech Stack & Commands

- **Language:** TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`, `noUnusedLocals: true`)
- **Bundler / Dev Server:** Vite (`base: './'`, outputs static `dist/` ready for Capacitor & Tauri)
- **3D Engine:** Three.js (`three` + `RoundedBoxGeometry`)
- **Tests:** Vitest (`vitest run`)
- **Audio:** Native Web Audio API (`AudioContext`, zero external assets)

### Essential Commands
```bash
npm install          # Install dependencies
npm run dev          # Start Vite dev server (default port 5173)
npm test             # Run Vitest unit & level solvability suite (npx vitest run)
npm run test:watch   # Watch mode for TDD
npm run build        # Typecheck (tsc --noEmit) + production bundle (vite build -> dist/)
npm run preview      # Preview production dist/ locally (port 4173)
```

### Cross-Platform Wrapping (Capacitor & Tauri)
Because `vite.config.ts` sets `base: './'` and `outDir: 'dist'`, the production build is purely static:
- **iOS / Android (Capacitor):** Point `webDir` in `capacitor.config.ts` to `dist`, run `npm run build && npx cap sync`.
- **Windows / macOS / Linux (Tauri):** Point `frontendDist` in `tauri.conf.json` to `../dist`, run `npm run build && npx tauri build`.

---

## 2. Repository Structure & Separation of Concerns

```text
/home/zsozso/cubed
├── cubed_prompt.md           # Original v1.0 specification prompt
├── cubed_upgrade_prompt.md   # v2.0 upgrade specification prompt
├── docs/
│   ├── DESIGN_DOC.md         # v2.0 technical & 50-level campaign design
│   ├── USER_GUIDE.md         # Player & Cube Editor manual
│   └── DEVELOPER_GUIDE.md    # This file
├── index.html                # App shell (#canvas-container + #hud-root)
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── main.ts               # App composition root (state, undo stack, keyboard, wiring)
│   ├── styles.css            # Responsive glassmorphic HUD styles + safe-area insets
│   ├── audio/
│   │   └── synth.ts          # SoundSynth: procedural Web Audio SFX + mute state
│   ├── core/                 # PURE LOGIC — ZERO Three.js or DOM imports allowed!
│   │   ├── index.ts          # Public barrel export
│   │   ├── types.ts          # Vec3, Mat3, TileType, GameState, GameEvent, LevelDefinition
│   │   ├── math.ts           # Integer [0, N-1] grid math, edge wrapping, 90° Mat3 rotations
│   │   ├── engine.ts         # createGameState, getValidMoves, stepPlayer, canonicalStateHash
│   │   ├── solver.ts         # validateLevelDefinition, solveLevelBFS, solveLevelAStar, replaySolution
│   │   ├── codec.ts          # normalizeLevelForExport, encodeLevelShareCode, decodeLevelInput
│   │   ├── levels.ts         # Re-exports LEVELS & CHAPTERS from levels/
│   │   └── levels/           # Modular campaign chapters (chapter0.ts .. chapter5.ts)
│   ├── render/
│   │   └── CubeRenderer.ts   # Three.js scene, 2x2-10x10 cubies, crates/lasers, tweens, editor picking
│   └── ui/
│       ├── HudController.ts  # DOM HUD, chapter-tabbed level modal, custom tab, win modal
│       ├── EditorController.ts # Integrated 3D Cube Editor, validation, Test Play & share modal
│       ├── solverWorker.ts   # Web Worker running BFS/A* solver for editor verification
│       └── storage.ts        # localStorage campaign/custom progress & custom level library
└── tests/
    └── levels.test.ts        # N=2..10 math invariants, v2.0 mechanics, codec & 56-level proofs
```

### Golden Rule: Keep `src/core/` Pure
Never import `three`, `window`, `document`, or `localStorage` inside `src/core/`.
- Unit tests and solvers execute `src/core/` directly in Node/Vitest at thousands of states per millisecond.
- Any state-machine bug is reproducible deterministically without WebGL.

---

## 3. Core 3D Cube Math Deep Dive

### 3.1 Generalized Coordinate System ($N \times N \times N$, $2 \le N \le 10$)
In [src/core/math.ts](/home/zsozso/cubed/src/core/math.ts):
- **Non-negative integer grid coordinates:** `(x, y, z) ∈ {0, 1, ..., N - 1}³` for both even and odd `N` (avoiding floating-point half-integer coordinates).
- **Outer Shell Cubies:** `(x === 0 || x === N-1 || y === 0 || y === N-1 || z === 0 || z === N-1)`, generating `N³ - max(0, N - 2)³` cubies (`8` at `2×2`, `26` at `3×3`, `488` at `10×10`).
- **Surface Tiles (`6 * N²`):** Uniquely keyed by `tileKey(pos, normal)` (`"x,y,z|nx,ny,nz"`) where `isValidSurfaceTile(pos, normal, N)` holds.
- **Edge Wrapping ([stepOneTile](/home/zsozso/cubed/src/core/math.ts)):**
  - Same face if `0 <= next.{x,y,z} < N`: `(pos + stepDir, normal, stepDir)`.
  - Edge wrap otherwise: `(pos, stepDir, -normal)`.
- **90° Right-Hand Rotations ([rotateVec3](/home/zsozso/cubed/src/core/math.ts)):**
  Matches Three.js `rotateOnWorldAxis(axisVec, turns * Math.PI / 2)` exactly. Position rotation uses `M = N - 1` (`rotateVec3(pos, rot, N)`), while free direction vectors (`normal`, `dir`, `forward`) rotate around the origin (`rotateVec3(dir, rot)`).
- **Backward Compatibility:** Legacy `centered` `{-1, 0, 1}` 3×3 levels (`coordMode: 'centered'`) are automatically shifted via `fromCenteredPos` / `fromCenteredLayer` in `createGameState`. When `cubeSize` is omitted in direct math helper calls, legacy centered behavior is preserved.
- **World-Space Mapping ([CubeRenderer.ts](/home/zsozso/cubed/src/render/CubeRenderer.ts)):**
  `cubieWorldPos` maps grid `pos` to `(coord - (N - 1) / 2) * CUBIE_PITCH`, while `worldToLocalVec3(v, cubie.mat)` keeps attached tiles locked to rotating cubies.

---

## 4. State Machine & Turn Resolution (`src/core/engine.ts`)

`GameState` is **completely immutable**. Every move in [stepPlayer](/home/zsozso/cubed/src/core/engine.ts:189) returns a fresh `{ state, moved, events }` object:
- **Undo:** [CubedApp](/home/zsozso/cubed/src/main.ts:12) simply pushes `prevState` onto `undoStack` before calling `stepPlayer`, and pops on Undo (`Z`).
- **Animation Decoupling:** `stepPlayer` computes the entire logical transition immediately and emits ordered `GameEvent[]` (`move`, `shatterFragile`, `pickup`, `detonate`, `teleport`, `sliceRotate`, `win`). `CubeRenderer.playTransition(prevState, nextState, events, onAllComplete)` plays the visual animations sequentially, then calls `syncState(nextState, false)` to snap all meshes to exact mathematical parity.
- **Clean Zero (`cleanZero`):** JavaScript distinguishes `-0` from `0` in `JSON.stringify` or string templates if not careful; always construct vectors with `vec3(x, y, z)` which normalizes `-0 → 0`.

---

## 5. How to Add a New Tile Type or Pickup

Follow this 6-step checklist whenever adding a new mechanic:

1. **Types ([src/core/types.ts](/home/zsozso/cubed/src/core/types.ts)):**
   - Add the new literal to `TileType` (or `PickupType`) and any required optional fields to `TileState` and `TileSpec` (e.g., `color`, `active`).
   - Add corresponding `GameEvent` variants if the renderer needs to animate/sound them.
2. **Validation & Walkability ([src/core/engine.ts](/home/zsozso/cubed/src/core/engine.ts)):**
   - Validate required fields in `createGameState(level)` (throw descriptive errors on invalid level specs).
   - Update `isTileWalkable` / `canEnterTile` / `getValidMoves` if the tile restricts movement.
   - Implement leave/landing logic inside `stepPlayer` and include any mutable tile properties in `canonicalStateHash(state)` so the BFS/A* solver never conflates distinct states!
3. **3D Visuals ([src/render/CubeRenderer.ts](/home/zsozso/cubed/src/render/CubeRenderer.ts)):**
   - Add mesh & emissive color styling in `buildTileVisual`.
   - Handle any new `GameEvent` inside `playTransition` (particles, tweens, sound trigger).
4. **Audio ([src/audio/synth.ts](/home/zsozso/cubed/src/audio/synth.ts)):**
   - Add a lightweight Web Audio oscillator/noise cue on `SoundSynth`.
5. **Editor Support ([src/ui/EditorController.ts](/home/zsozso/cubed/src/ui/EditorController.ts)):**
   - Register the tool in `TILE_BRUSHES` / `OVERLAY_BRUSHES`, contextual property bar (if it needs `dir`, `linkId`, `pairId`, `mode`, or `color`), and `handleTileClick`.
6. **Tests ([tests/levels.test.ts](/home/zsozso/cubed/tests/levels.test.ts)):**
   - Add a focused unit test exercising the mechanic, its slice-rotation behavior, and state immutability.

---

## 6. Authoring Levels & Automated Solvability Verification

### 6.1 Declarative Level Format
Levels omit `'standard'` tiles—`createGameState` initializes all `6 * N²` surface coordinates as `'standard'`, then overlays `level.tiles`.

Key tips when designing puzzles:
- **Block unintended shortcuts:** On a 3D cube, players can wrap around *any* edge! Test with the BFS solver early—it immediately catches unintended 2-move shortcuts over the back face.
- **Keep `rotator` targets clear:** Remember that rotating `axis: 'x', layer: 1` rotates **all** tiles with `pos.x === 1` (across 4 faces: `+Y, +Z, -Y, -Z`), not just one face. Put stationary Exit/Portal anchors on non-rotating layers when you want fixed landmarks.
- **Coordinate System Reminder:** In `src/core/math.ts`, `+Y` is top, `+Z` is front, `+X` is right.

### 6.2 Running & Scaling the Solver
- In [tests/levels.test.ts](/home/zsozso/cubed/tests/levels.test.ts), `solveLevelBFS` and `solveLevelAStar` (from [src/core/solver.ts](/home/zsozso/cubed/src/core/solver.ts)) verify all 56 levels using `canonicalStateHash`, asserting `solvable === true` and `minMoves === level.par`.
- If a level's shortest path differs from `par`, the test logs the computed move count so you can inspect unintended shortcuts or update `par`.
- For large cubes ($N \ge 7$), [solverWorker.ts](/home/zsozso/cubed/src/ui/solverWorker.ts) runs `solveLevelAStar` inside a Web Worker with a `maxStates` / `maxMs` cap so the browser UI remains at 60 FPS.

---

## 7. Debugging & Troubleshooting Tips

- **Visual tile doesn't match logical tile after a slice rotation:**
  Verify `rotationMat3` and `worldToLocalVec3` use matching right-hand rule conventions, and check that `syncState` runs at the end of `playTransition` after detaching `cubieGroups` from the temporary `pivot` back to `cubeRoot`.
- **Keyboard direction feels inverted on a face:**
  Check `getCameraRelativeStepDir` in `CubeRenderer.ts`—it projects `camera`'s screen `up`/`right` vectors onto the player's current `normal` tangent plane.
- **TypeScript strict checks fail on array indexing:**
  `tsconfig.json` enables `noUncheckedIndexedAccess: true`; handle potential `undefined` or use explicit bounds checks.
