Upgrade the existing **"CUBED"** 3D puzzle game (`src/core/`, `src/render/`, `src/ui/`, `src/audio/`, `tests/`) from v1.0 (6 levels on a fixed 3×3×3 cube) to **CUBED v2.0**.
Preserve strict separation of concerns (`src/core/` must remain 100% pure TypeScript with zero Three.js or DOM imports), keep browser/mobile/Capacitor/Tauri compatibility intact, and maintain full backward compatibility with the existing 6 levels and existing unit tests.

---

## 1. Configurable Cube Size ($N \times N \times N$, $2 \le N \le 10$)
Generalize the core math, engine, renderer, and level schema from a fixed $3 \times 3 \times 3$ cube to any integer cube size `cubeSize: N` where `2 <= N <= 10` (defaulting to `3` when omitted).

### 1.1 Exact Integer Grid Math (Bug-Free for Both Even and Odd $N$)
Do **NOT** use floating-point half-integer coordinates for even $N$ (such as `2×2`, `4×4`, ..., `10×10`). Instead, use **non-negative integer grid coordinates** `(x, y, z) ∈ {0, 1, ..., N - 1}³`:
- **Outer Shell Only:** A cubie belongs to the outer shell iff at least one coordinate equals `0` or `N - 1`. This generates `N³ - max(0, N - 2)³` cubies (`8` for 2×2, `26` for 3×3, `488` for 10×10), avoiding interior cubie bloat at 10×10.
- **Surface Tile Validity:** `(pos, normal)` is valid iff `0 <= pos.{x,y,z} < N` and along the active `normal` axis `a`, `pos[a] === (normal[a] > 0 ? N - 1 : 0)`. Total surface tiles = `6 * N²` (`24` at 2×2, `54` at 3×3, `600` at 10×10).
- **Edge-Wrapping Movement (`stepOneTile`):**
  - `nextPos = addVec3(pos, stepDir)`.
  - If all coordinates of `nextPos` lie in `[0, N - 1]`, stay on the same face: `(nextPos, normal, stepDir, wrapped: false)`.
  - Otherwise, wrap 90° around the cube edge onto the adjacent face: `(pos, stepDir, negVec3(normal), wrapped: true)`.
- **90° Integer Slice Rotation (`rotateVec3(v, rot, cubeSize)`):**
  - `layer` is an integer in `0 .. N - 1`.
  - Pure integer rotation around the cube center `(N - 1) / 2` without floats:
    - `axis = 'x'`: `turns = 1` → `(x, N - 1 - z, y)`; `turns = -1` → `(x, z, N - 1 - y)`
    - `axis = 'y'`: `turns = 1` → `(z, y, N - 1 - x)`; `turns = -1` → `(N - 1 - z, y, x)`
    - `axis = 'z'`: `turns = 1` → `(N - 1 - y, x, z)`; `turns = -1` → `(y, N - 1 - x, z)`
- **Backward Compatibility for Levels 1–6:**
  - Support a `coordMode?: 'centered' | 'grid'` (or migrate Levels 1–6 cleanly via a `fromCentered(pos, layer)` adapter) so existing v1.0 coordinates `{-1, 0, 1}` convert deterministically to `{0, 1, 2}` for `cubeSize = 3`.

### 1.2 Renderer & Camera Scaling for $N \in [2, 10]$
- Position cubie `(x, y, z)` in world space at `(coord - (N - 1) / 2) * CUBIE_PITCH`.
- Scale the inner mechanical core sphere/box radius proportionally to `N` (`coreRadius ≈ 0.42 * N * CUBIE_PITCH`).
- Scale camera default distance, min zoom, and max zoom dynamically with `N` (e.g., `defaultDist = 2.1 * N + 1.2`, `minDist = 1.4 * N + 0.8`, `maxDist = 3.2 * N + 4.0`) and extend fog/far clip plane (`far = 200`) so a 10×10×10 cube frames comfortably and cleanly.
- Use instanced or shared geometries/materials for cubies and base tile plates so rendering a 10×10×10 cube (488 cubies, 600 tiles) maintains smooth 60 FPS on desktop and mobile.

---

## 2. New Game Elements & Combinatorial Mechanics
Extend `TileType`, `PickupType`, `GameState`, and `GameEvent` in `src/core/` with these cohesive, deterministic mechanics—all rotating cleanly with slices and wrapping cleanly across cube edges:

1. **Ice / Slide Tile (`ice`):**
   - Stepping onto an `ice` tile slides the player automatically along `forward` across consecutive `ice` tiles (wrapping around edges via `stepOneTile`) until landing on a non-ice tile (which triggers its effect) or stopping on the last `ice` tile before an obstacle/void/opposite `oneWay`.
   - Include cycle detection within a single slide (halt cleanly if `(pos, normal, forward)` repeats). Entire slide counts as **1 move**.
2. **Conveyor Belt (`conveyor`, requires `dir`):**
   - Upon landing, automatically pushes the player 1 tile along `dir` (if enterable; wraps edges; chains if landing on another `conveyor` with loop protection). Rotates `dir` with slice rotations.
3. **Reinforced Glass (`reinforced`):**
   - Walkable twice: leaving a `reinforced` tile degrades it to `fragile` (`uses: 1`); leaving `fragile` shatters it to `void`.
4. **Spring Pad (`spring`):**
   - Upon landing, automatically launches the player 2 tiles forward along their entry `forward` vector (leaping over 1 intermediate tile/obstacle/void and wrapping edges, identical to a free Hop) if the landing tile is enterable.
5. **Pressure Switch (`switch`, `linkId`) & Toggle Bridge (`bridge`, `linkId`, `active?: boolean`):**
   - Stepping onto a `switch` (or pushing a `crate` onto it) toggles/sets all `bridge` tiles sharing `linkId` between solid walkable (`active: true`) and retracted void (`active: false`).
   - Retracted bridges behave like `void` (impassable, can be hopped/sprung over).
6. **Pushable Crate (`crate` entity on `(pos, normal)`):**
   - Tracked in `GameState.crates` (rotates with slices via `rotateVec3`).
   - Moving into a tile occupied by a `crate` pushes the crate 1 tile in `stepDir` (wrapping edges!) if the crate's destination is walkable and crate-free; the player takes the crate's former tile.
   - If pushed onto `void` or a retracted `bridge`, the crate fills the pit and turns that tile into a permanent `standard` tile (consuming the crate).
   - A crate resting on a `switch` holds that `switch` active; pushing it off releases it.
7. **Laser Emitter (`emitter`, `dir`) & Laser Receiver (`receiver`, `linkId`):**
   - After every move/rotation/crate push, recompute laser beams deterministically: each `emitter` casts along its `dir` across its face (and optionally wraps edges up to `4 * N` steps, stopping at `pillar`, `cracked`, `crate`, or another `emitter`).
   - Any tile traversed by an active beam is energized: impassable to the player **unless** the player holds a **Shield** charge (which is consumed upon entering/passing through an active beam).
   - If a beam strikes a `receiver`, its linked `linkId` bridges/gates stay open/powered; rotating a slice or pushing a crate into/out of the beam dynamically toggles the receiver!
8. **Color-Coded Keycard (`keycard` pickup, `color: 'red' | 'cyan' | 'gold'`) & Lock Gate (`gate`, `color`):**
   - Impassable barrier until the player collects the matching `keycard` color, letting multi-wing puzzles on 4×4–10×10 cubes have distinct progression gates without altering the Exit `key` count.
9. **Shield Pickup (`shield`):**
   - 1-use charge allowing the player to cross 1 energized laser beam tile safely.

### Deterministic Turn Resolution Order
Document and enforce exact order in `stepPlayer`:
1. Attempt move / crate push (`move` or `pushCrate` event).
2. Leave-tile effect (`reinforced → fragile`, `fragile → void`, crate leaves `switch`).
3. Pickup collection (`key`, `hop`, `shield`, `keycard`).
4. Landing-tile & chain effects (`detonator`, `switch`, `teleporter`, `rotator`, `conveyor`, `ice`, `spring` — with loop guard max chain depth).
5. Recompute `laser` beams & `receiver` states.
6. Check `win` condition (`exit` tile + `keysCollected >= totalKeys`).

---

## 3. 50 Additional Campaign Levels (Levels 7–56)
Keep existing Levels 1–6 intact as **Chapter 0: Awakening (3×3)**, and add **50 new handcrafted, verified levels (IDs 7–56)** organized into **5 chapters of 10 levels each**, scaling cube sizes thoughtfully from 2×2/3×3 up to 10×10:
- **Chapter 1 (Levels 7–16) — "Glacier & Gear" (Sizes 3×3–4×4):** Introduces `ice`, `conveyor`, `reinforced` glass, and `spring` pads alongside existing elements.
- **Chapter 2 (Levels 17–26) — "Switches & Crates" (Sizes 3×3–5×5):** Introduces `switch`, `bridge`, and `crate` Sokoban-on-a-cube mechanics (edge-pushing, pit-filling, switch-holding).
- **Chapter 3 (Levels 27–36) — "Photon Cube" (Sizes 4×4–6×6):** Introduces `emitter`, `receiver`, `shield`, and `gate`/`keycard` with slice-rotated beam redirection.
- **Chapter 4 (Levels 37–46) — "Titan Vaults" (Sizes 6×6–8×8):** Multi-face, multi-key combinatorial puzzles uniting rotations, portals, crates, and lasers.
- **Chapter 5 (Levels 47–56) — "Omega Deca" (Sizes 8×8–10×10):** Grand master puzzles culminating in **Level 56 ("The 10×10 Nexus", 10×10×10)** using the full mechanic suite.

### Level Validation & Par Verification
- Organize levels cleanly (e.g., `src/core/levels/chapter0.ts` … `chapter5.ts` re-exported from `src/core/levels.ts`).
- Every single level `1..56` MUST pass an automated solvability test in `tests/levels.test.ts` (using BFS for small/medium state spaces and A* / heuristic-guided shortest-path or verified solution-replay + optimality bounds for 7×7–10×10 levels) confirming `solvable === true` and verifying `par`!

---

## 4. Easy-to-Use 3D Cube Editor (Map Editor)
Add an integrated **Cube Editor** accessible from the main HUD (`✎ Editor` button) so players can design, test, validate, save, and share custom levels of any size (`2×2` to `10×10`).

### 4.1 Editor UX & Workflow
- **Palette & Inspector Dock:**
  - Compact, non-intrusive bottom/side tool palette (works on desktop & mobile):
    - **Cube Size Selector (`2×2` to `10×10`)** with confirmation if resizing clears/crops tiles.
    - **Start Marker tool** (click any tile to place Player Start; click again or use rotate button to cycle `forward` direction).
    - **Tile Brush Palette:** Standard (Erase), Exit, Pillar, Cracked, Fragile, Reinforced, One-Way, Ice, Conveyor, Spring, Rotator, Teleporter, Detonator, Switch, Bridge, Emitter, Receiver, Gate, plus **Modifiers/Entities** (Key, Hop, Shield, Keycard, Crate).
    - **Contextual Property Chip:** When placing directional/linked elements, automatically show simple controls:
      - `oneWay` / `conveyor` / `emitter`: 4-way "Rotate Direction" button (or click placed tile to rotate 90°!).
      - `rotator`: Auto-highlights the slice ring in 3D + toggles Axis (`X/Y/Z`), Layer (`0..N-1` — defaults to the clicked tile's slice!), and Turn (`CW / CCW`).
      - `teleporter`: Color-coded Pair ID pills (`A`, `B`, `C`, `D`) with count badge (`1/2`, `2/2`).
      - `detonator`/`cracked`, `switch`/`bridge`, `receiver`/`bridge`: Auto-suggested Link ID chips (`L1`, `L2`, `L3`, `L4`) with visual 3D highlight links when hovered/selected!
      - `gate`/`keycard`: Color pills (`Red`, `Cyan`, `Gold`).
- **3D Raycast Painting:**
  - Left-click / tap any cube face tile to paint the selected tool (drag-paint option for `standard`/`pillar`/`ice`/`void` walls!).
  - Right-click (or Erase tool) resets a tile to `standard`.
  - Orbit camera works identically to play mode (drag background or two-finger/right-drag).
  - Editor Undo / Redo stack for map edits.
- **Live Validation, Solvability Check & Test-Play:**
  - Live checklist badge: Start placed? ≥1 Exit placed? Teleporters paired? All `oneWay`/`rotator` valid?
  - **"Verify Solvable & Auto-Par" button:** Runs a bounded BFS/A* solver (in a Web Worker or time-sliced async task so UI stays responsive) and displays `Solvable in X moves!` (auto-filling `Par`) or `Unsolvable / Search limit reached`.
  - **"Test Play" toggle:** Seamlessly switches into full playable mode on the draft level with Undo/Restart, then returns straight back to editing without losing draft state.
- **Custom Level Library & Sharing:**
  - Save/Edit/Duplicate/Delete custom levels in `localStorage` (`cubed_custom_levels_v1`), playable directly from a **"Custom Levels"** tab in the Level Selector (with star/best-move tracking).
  - **Import / Export:** Copy/Paste compact JSON or Base64/URL-safe share code (and load via `?level=<encoded>` query param!).

---

## 5. Verification Plan
1. Run `npx vitest run` — all math invariants (for $N = 2, 3, 4, 5, 8, 10$), new mechanic unit tests, editor serialization/validation tests, and all **56 campaign levels** pass 100%.
2. Run `npm run build` (`tsc --noEmit && vite build`) — zero TypeScript or bundle errors.
3. Run browser verification (`vite preview` + Playwright/integrated browser): verify existing Levels 1–6, new Chapters 1–5 (including a 10×10 level), new mechanics (ice, crate, switch/bridge, laser), and full Cube Editor flow (create 4×4 map → paint tiles → test-play → verify solvability → save & reload).
