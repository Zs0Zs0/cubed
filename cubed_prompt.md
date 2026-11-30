Build a playable, polished 3D puzzle game demo called **"CUBED"** in this workspace.
Target a complete, verified demo playable in the browser with mobile-friendly touch controls and desktop keyboard/mouse support, structured so it can be wrapped directly with Capacitor (iOS/Android) and Tauri (Windows).

## 1. Tech Stack & Architecture
- **Stack:** TypeScript, Vite, Three.js, Vitest (for logic & level solvability verification). No heavy external 3D models or audio assets—use crisp procedural Three.js meshes, lighting, materials, and optional Web Audio API synth SFX.
- **Strict Separation of Concerns:**
  - `src/core/`: Pure, framework-agnostic, deterministic game state, 3D integer cube math, turn/action resolution, Undo stack, and level definitions. Zero Three.js or DOM imports.
  - `src/render/`: Three.js scene, animated cubie/slice rotations, character mesh & hop/slide/teleport/explosion animations, camera orbit + smooth follow, raycasted tile click/tap picking.
  - `src/ui/`: Minimal, responsive HUD overlay (Level selector, Move counter & Par, Active Buff indicator, Undo, Restart, Sound toggle, Controls hint, Win modal).
  - `src/audio/`: Lightweight Web Audio API sound synthesizer (step, rotate, teleport, explosion, pickup, win) with mute toggle.

## 2. Core 3D Cube Math (Keep It Bug-Free)
Do NOT hardcode a 6-face 2D adjacency table—it breaks when slices rotate. Use exact integer 3D vector math:
- A 3×3×3 cube consists of **26 cubies** at integer coordinates `(x, y, z) ∈ {-1, 0, 1}³ \ {(0,0,0)}`.
- A **Surface Tile** is uniquely identified by `(cubiePos: Vec3, normal: Vec3)` where `normal` is one of the 6 unit cardinal vectors (`±X, ±Y, ±Z`) pointing outward from the cube (`dot(cubiePos, normal) === 1`).
- **Tile Orientation:** Tiles with directional properties (e.g., One-Way arrows, local rotation hints) also store a unit tangent vector `dir: Vec3` orthogonal to `normal`, so when a slice rotates 90°, `cubiePos`, `normal`, and `dir` all rotate together cleanly via exact 90° integer rotation matrices.
- **Movement & Edge Wrapping:**
  - Moving in a unit tangent direction `stepDir` from `(pos, normal)`:
    - Candidate on same face: `nextPos = pos + stepDir`, `nextNormal = normal`.
    - If `maxAbs(nextPos) <= 1`, the player stays on the same face (`(nextPos, normal)`).
    - If `nextPos` steps off the face (`dot(nextPos, stepDir) === 2`), the player wraps smoothly 90° around the cube edge onto the adjacent face:
      - `wrappedPos = pos` (same corner/edge cubie!)
      - `wrappedNormal = stepDir`
      - Player's forward orientation rotates accordingly (`newForward = -normal`).
- **Slice Rotation:**
  - A rotation is defined by `{ axis: 'x'|'y'|'z', layer: -1|0|1, turns: 1|-1 }` (90° CW/CCW).
  - Every cubie (and any tile data + player if standing on that slice) with `cubiePos[axis] === layer` rotates around `axis` by `turns * 90°`.

## 3. Game Design & Tile Mechanics
The player controls a glowing Cube-Bot / Explorer Orb trying to reach the **Exit Portal** on each level.

Implement this tight, fun, combinatorial set of tiles & buffs:
1. **Standard Tile:** Walkable surface.
2. **Solid Pillar (Blockage):** Impassable obstacle.
3. **Cracked Block (Destructible Blockage):** Impassable until destroyed by a Bomb/Detonator.
4. **One-Way / Arrow Tile (Movement Constraint):** Player can only step onto/off or move along its `dir` arrow (visualize with a glowing chevron).
5. **Fragile Glass Tile (Movement Constraint):** Walkable once; shatters into an impassable **Void/Pit** as soon as the player leaves it.
6. **Slice Rotator Pad (Cube-State Action):** Color/axis-coded tile (e.g., rotates a specific `axis + layer` 90° CW or CCW when stepped on). If the player is on the rotating slice, they ride along with it!
7. **Teleporter Pair (Position Action):** Color-matched portals (`A ↔ B`). Stepping on one instantly warps the player to its twin (unless the destination is blocked).
8. **Detonator / Bomb Pickup (or Detonate Tile):** Picks up a Bomb charge or triggers an immediate explosion on a linked/adjacent **Cracked Block**, destroying it with a particle burst.
9. **Buffs:**
   - **Hop Boost (1-use buff):** Lets the player leap over 1 adjacent blockage or pit (landing 2 tiles away, wrapping edges if needed) instead of moving 1 tile.
   - **Key (Objective buff):** Unlocks the **Exit Portal** when all Keys on the level are collected (early levels have 0 keys).

## 4. Controls & Cross-Platform UX (iOS / Android / Windows)
Support BOTH input schemes seamlessly:
- **Touch / Mouse (Mobile & Desktop):**
  - Highlight valid adjacent reachable tiles around the player with subtle pulsing outlines. Tap/click any highlighted tile to move there (if Hop Boost is active, also highlight valid jump targets).
  - Drag anywhere on background/cube to smoothly orbit the camera around the cube; pinch or scroll wheel to zoom slightly.
- **Keyboard (Windows/Desktop):**
  - `WASD` / `Arrow Keys` move relative to the current camera view projected onto the player's current face tangent plane (so "Up" always moves toward the top of the screen!).
  - `Space` toggles Hop Boost (when holding a charge).
  - `Z` = Undo last move, `R` = Restart level.

## 5. Level Design & Automated Solvability Verification
Create **6 handcrafted levels** with a clear learning curve, stored as declarative data in `src/core/levels.ts`:
1. **Level 1 — "Around the Corner":** Teaches 3D edge-wrapping movement and reaching the Exit Portal.
2. **Level 2 — "Twist of Fate":** Introduces a **Slice Rotator Pad** to align a disconnected bridge to the Exit.
3. **Level 3 — "Thin Ice & Arrows":** Combines **One-Way Arrows** and **Fragile Glass** tiles.
4. **Level 4 — "Warp & Blast":** Introduces **Teleporters** and a **Bomb/Detonator** to shatter a **Cracked Block**.
5. **Level 5 — "Sky Hop":** Introduces the **Hop Boost** buff + **Key** collection + a slice rotation puzzle.
6. **Level 6 — "Master Cube":** Finale combining slice rotations, teleporter, cracked block, fragile tiles, and key.

**Critical Requirement:** Write a Vitest unit test (`tests/levels.test.ts`) containing a BFS solver over the exact `src/core` state machine that:
1. Verifies cube rotation & edge-wrapping invariants.
2. Runs BFS on every single level (`1..6`) to **prove each level is solvable** and verify its `par` move count matches the shortest (or intended) solution!

## 6. Visual Polish & "Game Feel"
- Dark sleek backdrop with subtle starfield/grid gradient, soft directional + rim lighting, beveled cubies with dark core gaps (classic Rubik's silhouette), and distinct readable colors/icons for every tile type.
- Smooth tweened animations (queued/locked during the ~200ms–350ms move/rotation tween so inputs don't corrupt state):
  - Character arc-step & edge-wrap rotation
  - 90° slice rotation animation of the actual 9 cubies
  - Teleport shrink/expand flash
  - Cracked block shatter particle burst
- Persistent progress (`localStorage`) tracking completed levels and best moves/stars.

## 7. Execution Plan & Verification
Work cleanly in phases:
1. **Scaffold:** Initialize Vite + TypeScript + Three.js + Vitest (`package.json`, `tsconfig.json`, `index.html`, `vite.config.ts`). Keep config ready for static build (`dist/`) so Capacitor/Tauri can wrap it later.
2. **Core Engine + Tests:** Implement `src/core/` (math, types, reducer/engine, undo, levels) and `tests/` (unit tests + BFS solvability proof for all 6 levels). Run `npx vitest run` until 100% green.
3. **3D Renderer & Audio:** Implement `src/render/` and `src/audio/` with smooth animations, tile visuals, raycasted tap-to-move, camera-relative WASD, and orbit camera.
4. **HUD & Polish:** Implement `src/ui/` (level select, move/par HUD, Undo/Restart, mobile-friendly touch buttons, win modal, progress saving).
5. **Final Verification:**
   - Run `npx vitest run` and `npm run build` (must succeed with zero TypeScript or bundle errors).
   - Start the dev/preview server and test in a headless/automated browser (or inspect console/DOM) to confirm zero runtime errors, canvas renders, level 1 loads, and moves/undo/restart work.
   - Provide brief instructions at the end for running locally and wrapping for iOS/Android (Capacitor) and Windows (Tauri).