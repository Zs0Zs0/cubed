# CUBED v2.0 — Technical & Game Design Document

**Status:** Implemented (v2.0)  
**Baseline:** CUBED v1.0 (6 levels, fixed 3×3×3 cube, 10 tile types, 2 pickups)  
**Current:** CUBED v2.0 (56 total levels across 6 chapters, configurable 2×2×2 – 10×10×10 cubes, 19 tile types, 4 pickups, pushable crates, integrated 3D Cube Editor)

---

## 1. Executive Summary & Scope

CUBED v1.0 established a clean, deterministic 3D cube-surface puzzle engine with strict separation of concerns:
- `src/core/` — Pure integer 3D vector/matrix math, immutable `GameState`, `stepPlayer` reducer, BFS/A* `solver`, `codec`, and modular `levels/chapter0..5` data.
- `src/render/` — Three.js scene, shared-material/geometry 2×2–10×10 cubie/tile rendering, slice/crate/ice tweening, camera-relative movement, and raycast picking.
- `src/ui/` — Glassmorphic HUD, chapter-tabbed level selector, win modal, Web Worker solver wrapper, `EditorController`, and `localStorage` persistence.
- `src/audio/` — Zero-asset Web Audio API synthesizer.

CUBED v2.0 expands the game along four pillars without compromising architectural purity or cross-platform (Web / Capacitor / Tauri) readiness:
1. **Configurable Cube Size ($N \times N \times N$, $2 \le N \le 10$):** Generalizing all math, rendering, camera framing, and level schemas to arbitrary cube dimensions up to $10 \times 10 \times 10$.
2. **Expanded Game Elements:** Adding 8+ combinatorial mechanics (Ice, Conveyors, Reinforced Glass, Spring Pads, Switches & Toggle Bridges, Pushable Crates, Laser Emitters & Receivers, Color Keycards & Gates, and Shields).
3. **50 Additional Campaign Levels (Levels 7–56):** Structured as 5 progressive chapters of 10 levels each, verified by automated solvers.
4. **3D Cube Editor:** An accessible, mobile-and-desktop-friendly map editor with contextual wiring, live validation, async solvability verification, instant Test-Play, and shareable JSON/URL export.

---

## 2. Configurable Cube Size ($2 \times 2$ to $10 \times 10$): Feasibility & Architecture

### 2.1 Does $10 \times 10$ Make Sense?
**Yes—with four deliberate engineering guardrails.**

| Cube Size ($N$) | Total Grid Cells ($N^3$) | Outer Shell Cubies ($N^3 - (N-2)^3$) | Surface Tiles ($6N^2$) | Gameplay Role |
|---:|---:|---:|---:|---|
| **2×2×2** | 8 | 8 | 24 | Bite-sized logic teasers, fast slice-twist puzzles |
| **3×3×3** | 27 | 26 | 54 | Classic Rubik's feel (v1.0 baseline) |
| **4×4×4** | 64 | 56 | 96 | Even-grid asymmetry, room for crates & lasers |
| **5×5×5** | 125 | 98 | 150 | Sweet spot for mid-campaign multi-element puzzles |
| **6×6×6** | 216 | 152 | 216 | Multi-wing keycard & laser puzzles |
| **8×8×8** | 512 | 296 | 384 | Large-scale architectural routing |
| **10×10×10** | 1,000 | **488** | **600** | Grand finale & sandbox mega-cubes |

Why guardrails are required at $N = 10$:
1. **Even-$N$ Coordinates:** v1.0 uses `{-1, 0, 1}`, which assumes an odd cube centered at `(0,0,0)`. Even sizes ($2, 4, 6, 8, 10$) have no center cubie; half-integers (`±0.5, ±1.5`) invite rounding bugs in `tileKey` and `vecEq`. **Solution:** Migrate internal coordinates to `[0, N - 1]` integers.
2. **Draw Call & Geometry Budget:** 488 cubies × 600 tiles with individual `Mesh` objects and materials would create ~1,000+ draw calls if not shared/instanced. **Solution:** Outer-shell-only cubie generation + shared geometries/materials (or `InstancedMesh` for standard plates and cubie bodies).
3. **Camera Framing & Picking:** A 10×10×10 cube spans ~10.6 world units across (vs ~3.18 for 3×3×3). **Solution:** Dynamic camera distance, zoom clamps, core radius, and fog/clipping scaled by `N`.
4. **BFS State-Space Explosion:** On a $10 \times 10$ cube (600 tiles) with rotators and crates, blind BFS can exceed 50,000 states on unconstrained maps. **Solution:** Use A* / Manhattan-on-cube heuristic + canonical hashing for solver verification, and run editor solvability checks in a Web Worker with a configurable node/time budget.

### 2.2 Generalized Integer Grid Math (`[0, N - 1]`)
Every position `pos` is an integer vector with `0 <= x, y, z < N`.

- **Outer Shell Predicate:**
  $$\text{isShell}(x, y, z) \iff x \in \{0, N-1\} \lor y \in \{0, N-1\} \lor z \in \{0, N-1\}$$
- **Surface Tile Predicate:**
  For normal $\vec{n} \in \{\pm\hat{x}, \pm\hat{y}, \pm\hat{z}\}$ with active axis $a$:
  $$\text{isValidTile}(\vec{p}, \vec{n}) \iff \forall i \in \{x,y,z\},\; 0 \le p_i < N \;\land\; p_a = \begin{cases} N - 1 & \text{if } n_a = +1 \\ 0 & \text{if } n_a = -1 \end{cases}$$
- **Edge Wrapping (`stepOneTile(pos, normal, stepDir, cubeSize)`):**
  1. Compute `next = pos + stepDir`.
  2. If `0 <= next.x < N && 0 <= next.y < N && 0 <= next.z < N`:
     return `{ pos: next, normal, forward: stepDir, wrapped: false }`.
  3. Otherwise, the player stepped over a cube edge:
     return `{ pos, normal: stepDir, forward: -normal, wrapped: true }`.
- **90° Slice Rotation (`rotateVec3(v, rot, cubeSize)`):**
  With `M = cubeSize - 1` and `layer ∈ [0, M]`:
  - `rot.axis === 'x'`: `turns === 1 ? (v.x, M - v.z, v.y) : (v.x, v.z, M - v.y)`
  - `rot.axis === 'y'`: `turns === 1 ? (v.z, v.y, M - v.x) : (M - v.z, v.y, v.x)`
  - `rot.axis === 'z'`: `turns === 1 ? (M - v.y, v.x, v.z) : (v.y, M - v.x, v.z)`
  - Note: Direction/normal vectors (`normal`, `dir`, `forward`) are free vectors, so they still rotate around the origin via v1.0's `rotateVec3(dir, rot)` without the `M - coord` offset!
- **World-Space Mapping (Renderer Only):**
  $$\text{worldCenter}(x, y, z) = \left(x - \frac{N - 1}{2},\; y - \frac{N - 1}{2},\; z - \frac{N - 1}{2}\right) \times \text{CUBIE\_PITCH}$$

### 2.3 Backward Compatibility with v1.0 Levels (1–6)
`LevelDefinition` gains optional `cubeSize?: number` (defaults to `3`) and `coordMode?: 'centered' | 'grid'` (defaults to `'grid'` for new levels, `'centered'` for v1.0 levels 1–6). When `coordMode === 'centered'`, `createGameState` shifts `pos` by `+(N - 1) / 2` and `rotation.layer` by `+(N - 1) / 2`, guaranteeing zero regressions on Levels 1–6.

---

## 3. New Game Elements Specification

### 3.1 Element Matrix

| Element | `type` / Field | Visual Identity | Core Rule | Slice Rotation Behavior |
|---|---|---|---|---|
| **Ice Tile** | `type: 'ice'` | Glossy frost-blue plate with specular streaks | Slides player along `forward` across consecutive `ice` tiles (wrapping edges) until landing on a non-ice tile or stopping before an obstacle/void. | Moves with cubie normally |
| **Conveyor Belt** | `type: 'conveyor'`, `dir` | Animated dual-chevron amber/steel track | On landing, pushes player 1 tile in `dir` (if enterable); chains across conveyors. | `pos`, `normal`, and `dir` all rotate 90° |
| **Reinforced Glass** | `type: 'reinforced'` | Double-layered teal crystal frame | Walkable twice: leaving turns it into `fragile`; leaving `fragile` turns it into `void`. | Moves with cubie normally |
| **Spring Pad** | `type: 'spring'` | Coiled violet-magenta launch ring | On landing, automatically leaps player 2 tiles along entry `forward` (wrapping edges, jumping 1 tile/void/pillar) if target is enterable. | Moves with cubie normally |
| **Pressure Switch** | `type: 'switch'`, `linkId` | Glowing teal/lime recessed pedal | Stepping on it (or resting a `crate` on it) toggles/activates `bridge` tiles with matching `linkId`. | Moves with cubie; remains linked by `linkId` |
| **Toggle Bridge** | `type: 'bridge'`, `linkId`, `active?` | Retractable holographic lattice (`active: true` solid / `false` wireframe void) | Walkable only when `active === true`; behaves like `void` when `false`. | Moves with cubie; state persists across rotation |
| **Pushable Crate** | `GameState.crates[]` | Metallic cube with glowing corner brackets | Pushed 1 tile in `stepDir` (wraps edges!) onto walkable, crate-free tiles. Fills `void`/retracted `bridge` → `standard`. Holds `switch`. Blocks `emitter` beam. | Rides slice rotation with its cubie (`rotateVec3`) |
| **Laser Emitter** | `type: 'emitter'`, `dir` | Turret block emitting a crimson energy beam | Impassable. Casts beam along `dir` across the face (or edge-wrapping up to `4*N`), stopped by `pillar`, `cracked`, `crate`, `emitter`. | `pos`, `normal`, and `dir` rotate 90°, redirecting the beam! |
| **Laser Receiver** | `type: 'receiver'`, `linkId` | Optical prism dome | Walkable. When hit by an active laser beam, powers all `bridge` tiles matching `linkId` open. | Moves with cubie into/out of beams |
| **Color Gate** | `type: 'gate'`, `color` | Vertical energy bars (`red` / `cyan` / `gold`) | Impassable until player collects matching `keycard` pickup (`red` / `cyan` / `gold`). | Moves with cubie |
| **Keycard Pickup** | `pickup: 'keycard'`, `color` | Floating colored access card | Unlocks all `gate` tiles of that `color`. | Moves with cubie |
| **Shield Pickup** | `pickup: 'shield'` | Floating cyan-white hex-dome | Grants 1 Shield charge, allowing entry through 1 energized Laser Beam tile without blocking. | Moves with cubie |

### 3.2 Deterministic Turn Resolution Pipeline
Every call to `stepPlayer(state, stepDir, useHop)` executes atomically and returns a new immutable `GameState` (preserving full Undo support):
1. **Validate Move / Crate Push:**
   - Standard 1-tile step or 2-tile Hop (if `useHop` and `hopCharges > 0`).
   - If target tile has a `crate` (and not hopping over it), compute `crateNext = stepOneTile(crate.pos, crate.normal, chosen.targetForward)`. Crate move is valid iff `crateNext` has no other crate and destination tile is either walkable (`standard`, `switch`, `fragile`, `reinforced`, `ice`, `conveyor`, `rotator`, `teleporter`, `detonator`) or `void`/inactive `bridge` (which it fills!).
   - Active laser beam tiles block player entry unless `player.shieldCharges > 0` (which consumes 1 shield upon entering).
2. **Apply Leave-Tile Effects:**
   - `reinforced` → `fragile`
   - `fragile` → `void`
   - If a crate leaves a `switch`, recalculate `switch`/`bridge` state.
3. **Apply Pickups:** `key`, `hop`, `shield`, `keycard`.
4. **Apply Landing Effects (with cycle guard `MAX_CHAIN = 4 * cubeSize`):**
   - `detonator` → shatters linked `cracked` blocks, becomes `standard`.
   - `switch` → toggles linked `bridge` tiles.
   - `teleporter` → warps to twin (if walkable & crate-free).
   - `rotator` → rotates slice `axis/layer/turns` (cubies, tiles, player, crates).
   - `conveyor` → steps 1 tile along `dir` (if enterable).
   - `ice` → slides along `forward` across consecutive `ice` tiles.
   - `spring` → leaps 2 tiles along `forward` (if target enterable).
5. **Recompute Laser Raycasts & Receivers:**
   - Trace all `emitter` beams; update `activeBeamTiles` set and `receiver`-powered `bridge` states.
6. **Win Check:**
   - `finalTile.type === 'exit' && player.keysCollected >= state.totalKeys`.

### 3.3 Audio Cues (`SoundSynth`)
Add procedural Web Audio cues matching v1.0's style:
- `playIceSlide()` — crystalline high-pass sweep
- `playConveyor()` — mechanical rhythmic hum
- `playSpring()` — ascending pitch boing
- `playSwitch()` — crisp two-tone relay click
- `playCratePush()` — low woody/metallic thud
- `playLaserToggle()` — subtle synth zap
- `playShieldAbsorb()` — shimmering glass deflection

### 3.4 Implementation Notes (v2.0)
- All 56 campaign levels (`src/core/levels/chapter0.ts` through `chapter5.ts`) are verified solvable with exact `par` values via `solveLevelBFS` / `solveLevelAStar` in `tests/levels.test.ts`.
- Share codes use compact normalized JSON encoded with URL-safe Base64 (`cubed2:...`) in `src/core/codec.ts` and load directly via `?level=cubed2:...`.

---

## 4. 50 Additional Campaign Levels (Levels 7–56)

Existing **Levels 1–6** remain **Chapter 0: Awakening (3×3)** (`Around the Corner`, `Twist of Fate`, `Thin Ice & Arrows`, `Warp & Blast`, `Sky Hop`, `Master Cube`).

The **50 new levels** are organized into **5 chapters of 10 levels each**:

### Chapter 1: Glacier & Gear (Levels 7–16) — Sizes 2×2 to 4×4
Focus: `ice`, `conveyor`, `reinforced`, `spring`, plus early 2×2 & 4×4 spatial intuition.

| ID | Title | Size | Featured Mechanics | Target Par | Design Concept |
|---:|---|---:|---|---:|---|
| 7 | Pocket Cube | 2×2 | Wrapping, `rotator` | 5 | First 2×2 even-cube puzzle; compact double twist |
| 8 | Frostbite Edge | 3×3 | `ice` | 4 | Slide across a face and wrap an edge on pure ice |
| 9 | Slipstream | 3×3 | `ice`, `pillar`, `oneWay` | 6 | Use pillars as ice bumpers to angle toward the Exit |
| 10 | Assembly Line | 3×3 | `conveyor`, `rotator` | 6 | Rotate a slice to align two conveyor belts into a bridge |
| 11 | Twice Shy | 3×3 | `reinforced`, `fragile`, `key` | 9 | Cross reinforced glass to grab a key, then return over it |
| 12 | Leapfrog | 3×3 | `spring`, `void` | 5 | Chain two spring pads across corner voids |
| 13 | Clockwork Glacier | 4×4 | `ice`, `conveyor`, `rotator` | 8 | First 4×4 cube; conveyor feeds an ice slide into a rotator |
| 14 | Shatter & Spring | 4×4 | `reinforced`, `spring`, `hop` | 9 | Combine manual Hop and automatic Spring over dual chasms |
| 15 | Polar Express | 4×4 | `ice`, `teleporter`, `key` | 10 | Slide into a portal mid-momentum to exit on the opposite pole |
| 16 | Gearhead Finale | 4×4 | `ice`, `conveyor`, `spring`, `reinforced`, `rotator` | 12 | Chapter 1 capstone combining all kinetic tiles |

### Chapter 2: Switches & Crates (Levels 17–26) — Sizes 3×3 to 5×5
Focus: `switch`, `bridge`, and `crate` mechanics.

| ID | Title | Size | Featured Mechanics | Target Par | Design Concept |
|---:|---|---:|---|---:|---|
| 17 | Toggle Step | 3×3 | `switch`, `bridge` | 6 | Flip a bridge twice in sequence to cross two faces |
| 18 | Heavy Metal | 3×3 | `crate`, `void` | 7 | Push a crate around a corner to plug a fatal void pit |
| 19 | Hold the Door | 3×3 | `crate`, `switch`, `bridge` | 8 | Park a crate on a switch to keep the Exit bridge open |
| 20 | Slice Cargo | 4×4 | `crate`, `rotator` | 8 | Push a crate onto a slice, trigger a rotator to transport it |
| 21 | Ice Delivery | 4×4 | `crate`, `ice`, `switch` | 9 | Push a crate over standard tiles while sliding around it on ice |
| 22 | Dual Circuit | 4×4 | `switch` ×2, `bridge` ×2, `key` | 11 | Alternating L1/L2 switches create a parity puzzle |
| 23 | Detonator Freight | 5×5 | `crate`, `detonator`, `cracked` | 12 | First 5×5 cube; fill a void to reach a remote detonator |
| 24 | Twin Bridges | 5×5 | `crate` ×2, `switch`, `bridge`, `teleporter` | 13 | Use one crate to plug a pit and a second to hold a switch |
| 25 | Conveyor Cargo | 5×5 | `crate`, `conveyor`, `spring` | 12 | Spring over a crate you just pushed to push it from the far side |
| 26 | Foundry Master | 5×5 | `crate`, `switch`, `bridge`, `rotator`, `key` | 15 | Chapter 2 capstone: multi-face crate & slice logistics |

### Chapter 3: Photon Cube (Levels 27–36) — Sizes 4×4 to 6×6
Focus: `emitter`, `receiver`, `shield`, `gate`, `keycard`.

| ID | Title | Size | Featured Mechanics | Target Par | Design Concept |
|---:|---|---:|---|---:|---|
| 27 | First Light | 4×4 | `emitter`, `receiver`, `bridge` | 6 | Rotate a slice to aim an emitter beam into a receiver |
| 28 | Shadow Puppet | 4×4 | `emitter`, `crate`, `shield` | 8 | Push a crate into a laser beam to carve a safe corridor |
| 29 | Prism Break | 4×4 | `emitter`, `rotator`, `keycard`, `gate` | 9 | Unlock the red keycard gate while avoiding crossfire |
| 30 | Shield Runner | 5×5 | `emitter` ×2, `shield`, `fragile` | 9 | Grab a shield charge to dash across an unblocked beam |
| 31 | Polarity Twist | 5×5 | `emitter`, `receiver`, `rotator`, `teleporter` | 11 | Aim a beam across two faces by rotating the middle slice |
| 32 | Keycard Matrix | 5×5 | `gate` (`red`, `cyan`), `keycard`, `crate` | 13 | Multi-gate routing; crate blocks beam guarding the cyan card |
| 33 | Laser Hopscotch | 6×6 | `emitter`, `hop`, `spring`, `shield` | 12 | First 6×6 cube; hop over a beam instead of spending the shield |
| 34 | Twin Beams | 6×6 | `emitter` ×2, `receiver` ×2, `switch` | 14 | Power two receivers simultaneously using one crate and one twist |
| 35 | Vault Security | 6×6 | `gate` ×3, `emitter`, `detonator`, `cracked` | 16 | Blast the security wall to reroute a laser into the final receiver |
| 36 | Photon Citadel | 6×6 | `emitter`, `receiver`, `shield`, `gate`, `rotator`, `key` | 18 | Chapter 3 capstone: full optical-mechanical symphony |

### Chapter 4: Titan Vaults (Levels 37–46) — Sizes 6×6 to 8×8
Focus: Large multi-face puzzles blending all mechanics with clean spatial zones.

| ID | Title | Size | Featured Mechanics | Target Par | Design Concept |
|---:|---|---:|---|---:|---|
| 37 | Six-Fold Path | 6×6 | `oneWay`, `ice`, `switch`, `bridge` | 15 | Directional ice highway spanning 4 faces |
| 38 | Orbital Dock | 6×6 | `crate` ×2, `rotator` ×2, `teleporter` | 16 | Ship crates between faces using paired slice rotators |
| 39 | Crystal Labyrinth | 7×7 | `reinforced`, `fragile`, `hop` ×2 | 17 | First 7×7 cube; fragile/reinforced parity maze |
| 40 | Crossfire Relay | 7×7 | `emitter` ×2, `receiver` ×2, `conveyor` | 18 | Ride conveyors through pulsing laser-safe timing slots |
| 41 | Triple Key Vault | 7×7 | `key` ×3, `gate` ×2, `detonator` | 20 | Three distinct wings on opposite faces converging on Exit |
| 42 | Rubik's Lockbox | 7×7 | `rotator` ×3, `crate`, `switch`, `bridge` | 19 | Align three concentric slices to assemble a crate runway |
| 43 | Glacial Reactor | 8×8 | `ice`, `emitter`, `shield`, `teleporter` | 21 | First 8×8 cube; long-range ice slides between beam corridors |
| 44 | Domino Bridge | 8×8 | `crate` ×3, `void`, `spring`, `switch` | 22 | Chain 3 crates to bridge a wide abyss and lock a switch |
| 45 | Meridian Shift | 8×8 | `rotator` ×3, `oneWay`, `gate`, `key` ×2 | 24 | Equatorial slice rotations invert entire one-way highways |
| 46 | Titan Core | 8×8 | All mechanics except `keycard`×3 | 26 | Chapter 4 capstone: grand 8×8 multi-layer puzzle |

### Chapter 5: Omega Deca (Levels 47–56) — Sizes 8×8 to 10×10
Focus: Master-tier puzzles culminating in full $10 \times 10 \times 10$ architectural cubes.

| ID | Title | Size | Featured Mechanics | Target Par | Design Concept |
|---:|---|---:|---|---:|---|
| 47 | Octahedron | 8×8 | `teleporter` ×2, `ice`, `cracked`, `key` ×2 | 24 | Symmetric corner-to-corner portal network |
| 48 | Prism Factory | 9×9 | `emitter` ×3, `crate` ×2, `conveyor` | 25 | First 9×9 cube; automated conveyor-crate beam shutters |
| 49 | Thin Ice Empire | 9×9 | `reinforced`, `fragile`, `spring`, `hop` ×2 | 26 | High-precision non-backtracking tour across all 6 faces |
| 50 | Polar Resonance | 9×9 | `rotator` ×4, `receiver` ×2, `bridge` | 27 | Align north and south pole emitters via middle-layer twists |
| 51 | Triad Citadel | 9×9 | `gate` (`red`, `cyan`, `gold`), `key` ×3 | 30 | Three-stage keycard escalation across 9×9 faces |
| 52 | Mega Conveyor | 10×10 | `conveyor`, `ice`, `spring`, `rotator` | 28 | First 10×10 cube! High-speed kinetic highways across 600 tiles |
| 53 | Siege of Ten | 10×10 | `detonator` ×2, `cracked`, `crate` ×2, `void` | 30 | Breaching layered outer and inner fortresses |
| 54 | Hypercube Matrix | 10×10 | `teleporter` ×3, `switch` ×2, `emitter` ×2 | 32 | Interlinked 6-face portal & laser network |
| 55 | Chronos Vault | 10×10 | `rotator` ×4, `reinforced`, `shield`, `key` ×3 | 34 | Deep slice-state puzzle with tight glass & shield economy |
| 56 | The 10×10 Nexus | 10×10 | All mechanics combined | 38 | Grand Finale across a full 10×10×10 masterwork cube |

---

## 5. Cube Editor (Map Editor) Design

### 5.1 Goals
- **Zero Friction:** Anyone can build a playable 3×3 or 10×10 level in under 60 seconds using mouse or touch.
- **No Raw Coordinates:** Users never type `(x, y, z)` or `normal` vectors—everything is placed by clicking/tapping directly on the 3D cube!
- **Safe & Verifiable:** Built-in validation and one-click solvability check prevent broken uploads.

### 5.2 Layout & Controls
- **Mode Switch:** `✎ Editor` button in the top HUD opens Editor Mode (reusing the same Three.js `CubeRenderer` canvas).
- **Top Bar:**
  - Level Title input, Cube Size dropdown (`2×2` … `10×10`), Undo/Redo, Clear Face / Reset Cube.
  - Status pill showing live validation (`Ready` / `Missing Exit` / `Unpaired Portal A`).
  - Action buttons: **Verify Solvable**, **▶ Test Play**, **Save**, **Export / Import**.
- **Bottom / Side Tool Dock:**
  - **Primary Tools:** `Start`, `Exit`, `Standard (Erase)`, `Pillar`, `Cracked`, `Fragile`, `Reinforced`, `One-Way`, `Ice`, `Conveyor`, `Spring`, `Rotator`, `Teleporter`, `Detonator`, `Switch`, `Bridge`, `Emitter`, `Receiver`, `Gate`.
  - **Overlay / Pickup Layer:** `Key`, `Hop Boost`, `Shield`, `Red Card`, `Cyan Card`, `Gold Card`, `Crate` (clicking a walkable tile attaches/toggles the overlay without overwriting the underlying tile!).
- **Contextual Tool Bar (appears only when relevant tool is active):**
  - Directional tools (`Start`, `One-Way`, `Conveyor`, `Emitter`): `↻ Rotate Dir` button + tapping an already-placed tile of the same type cycles its direction 90°!
  - `Rotator`: Shows `Axis (X/Y/Z)` + `Layer (0..N-1)` + `CW / CCW`. Clicking a tile defaults `Layer` to that tile's slice on the selected axis and renders a translucent highlight ring around the affected slice!
  - `Teleporter`: Pair selector `A / B / C / D` with count badge (`1/2`, `2/2`).
  - `Detonator / Cracked / Switch / Bridge / Receiver`: Link ID selector `L1 – L6`; hovering/selecting highlights all linked tiles in 3D with pulsing outlines.
  - `Gate / Keycard`: Color selector (`Red / Cyan / Gold`).

### 5.3 Persistence & Sharing Format
Custom levels are stored in `localStorage` under `cubed_custom_levels_v1` as `CustomLevelEntry[]`:
```ts
interface CustomLevelEntry {
  id: string;           // UUID or 'custom-...'
  updatedAt: number;
  verifiedPar?: number;
  level: LevelDefinition;
}
```
**Shareable Compact Code:**
- Serialize `LevelDefinition` to compact JSON (omitting `'standard'` tiles), compress with `CompressionStream('deflate-raw')` (or lightweight RLE/JSON fallback), and encode as URL-safe Base64 (`cubed2:...`).
- Supporting `?level=cubed2:...` in `src/main.ts` lets players share a single clickable URL that opens directly in Play or Editor mode.

---

## 6. Automated Solver & Testing Architecture

1. **Math & Mechanic Tests (`tests/engine.test.ts`):**
   - Verify outer-shell cubie count (`8, 26, 56, ..., 488`) and surface tile count (`6*N²`) for all $N \in [2, 10]$.
   - Verify `stepOneTile` great-circle `4 * N` wrap invariants for even & odd $N$.
   - Verify `rotateVec3` `R^4 = I` and `R(+1)*R(-1) = I` for all $N \in [2, 10]$.
   - Verify all 8 new mechanics + edge cases (ice edge-wrap loop termination, crate edge-push + pit-fill + switch holding, laser beam cut by slice rotation/crate, shield absorption, reinforced double-step, keycard gate).
2. **Campaign Solvability Suite (`tests/levels.test.ts`):**
   - Run BFS / A* solver across all **56 levels**.
   - For $N \le 6$: exact BFS proves shortest-path `minMoves === level.par`.
   - For $7 \le N \le 10$: A* with admissible/weighted Manhattan-on-cube heuristic (plus optional solution-witness replay verification in CI) proves solvability in `< 500ms` per level and validates `par`.
3. **Editor & Serialization Tests (`tests/editor.test.ts`):**
   - Round-trip JSON & `cubed2:...` share-code encode/decode, validation errors (missing exit, unpaired teleporter, out-of-bounds coord), and resize behavior.
