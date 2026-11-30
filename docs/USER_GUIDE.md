# CUBED — Practical User's Guide

Welcome to **CUBED v2.0**, a 3D Rubik's-style spatial puzzle game where you guide your glowing **Explorer Orb** across all 6 faces of a rotating cube (`2×2×2` up to `10×10×10`) to reach the **Exit Portal**—plus an integrated **3D Cube Editor** for designing and sharing your own puzzles.

---

## 1. Quick Start

1. Open CUBED in any modern desktop or mobile browser.
2. You start on **Level 1: Around the Corner**.
3. Green diamond highlights around your Explorer Orb show every legal move.
4. Reach the glowing **Exit Portal** in as few moves as possible (at or below **Par** for **3 Stars**).

### Star Rating & Progress
- **★★★ (3 Stars):** Completed in `<= Par` moves
- **★★☆ (2 Stars):** Completed in `<= Par + 2` moves
- **★☆☆ (1 Star):** Completed in `> Par + 2` moves
- Progress and best move counts save automatically in your browser (`localStorage`).

---

## 2. Controls

### Desktop (Mouse & Keyboard)
| Input | Action |
|---|---|
| **Click** a glowing green/purple tile | Move (or Hop) to that tile |
| **W / A / S / D** or **Arrow Keys** | Move relative to your current screen view (`W`/`Up` always moves toward the top of the screen!) |
| **Left-Drag** (anywhere on cube or background) | Smoothly orbit the camera around the cube |
| **Mouse Wheel** | Zoom in / out |
| **Space** | Toggle **Hop Boost** ready state (when holding a Hop charge) |
| **Z** | **Undo** last move (unlimited undo stack) |
| **R** | **Restart** current level |

### Mobile & Touch (iOS / Android / Tablet)
| Gesture | Action |
|---|---|
| **Tap** a glowing tile | Move (or Hop) to that tile |
| **1-Finger Drag** | Orbit camera around the cube |
| **2-Finger Pinch** | Zoom in / out |
| **HUD Buttons** | Tap **Undo**, **Restart**, **Focus** (re-center camera on your orb), **Hint**, or **⚡ Hop Boost** |

> **Tip:** Stepping off the edge of a cube face wraps you smoothly 90° onto the adjacent face—you don't need to stay on one side!

---

## 3. HUD & Interface Overview

- **Top Bar:** **CUBED** logo, **Level Selector pill** (with Chapter `Ch.0`–`Ch.5` and `Custom` tabs), **MOVES**, **PAR**, **✎ Editor**, and **🔊 / 🔇** Sound toggle.
- **Subbar (Buffs & Objectives):**
  - **🔑 Keys (`0/N`):** Appears on levels with Keys. Collect all Keys to unlock the Exit Portal (turns from amber to emerald green).
  - **⚡ Hop Boost:** Appears when holding Hop charges. Tap it (or press `Space`) to highlight purple 2-tile jump targets.
  - **🛡 Shield:** Shows active Shield charges for crossing Laser Beams.
  - **🪪 Keycards:** Shows collected Red / Cyan / Gold access cards.
- **Bottom Bar:** **Undo**, **Restart**, **Focus** (rotates camera back toward your orb's face), and **Hint** toggle.

---

## 4. Field Guide to Game Elements

### Core Elements (v1.0 & v2.0)
| Element | Look | Behavior |
|---|---|---|
| **Standard Tile** | Dark slate plate | Safe walkable surface. |
| **Exit Portal** | Octahedron beacon + ring | Goal tile. **Amber** when locked (collect all 🔑 Keys first); **Emerald** when unlocked. |
| **Solid Pillar** | Tall slate block | Impassable obstacle (can be leaped over with **Hop Boost** or **Spring**). |
| **Cracked Block** | Dark block with glowing orange fissures | Impassable until shattered by a **Detonator**. |
| **Detonator** | Glowing orange button pad | Stepping on it blasts linked (or adjacent) Cracked Blocks and turns into a standard tile. |
| **One-Way Arrow** | Blue tile with glowing chevron | You can only enter and exit moving in the arrow's direction. |
| **Fragile Glass** | Translucent cyan cracked ice | Safe to land on once; shatters into an impassable **Void Pit** as soon as you leave it. |
| **Void Pit** | Dark recessed red rim | Impassable chasm. Can be leaped over with **Hop Boost** (or filled with a **Crate** in v2.0). |
| **Slice Rotator Pad** | Spinning arc arrow (Red = X, Green = Y, Blue = Z) | Stepping on it rotates an entire slice of the cube 90°! If you're standing on that slice, you ride along with it. |
| **Teleporter** | Twin glowing rings (Cyan `A`/`M` or Magenta `B`/`N`) | Stepping on one warps you instantly to its matching twin (unless the destination is blocked). |
| **Key Pickup (🔑)** | Floating gold key | Collect all Keys on the cube to unlock the Exit Portal. |
| **Hop Boost (⚡)** | Floating purple crystal | Grants 1 jump charge. Activate (`Space` / tap button) to leap 2 tiles over a Pillar, Void, or edge. |

### New Elements (v2.0)
| Element | Look | Behavior |
|---|---|---|
| **Ice Tile** | Glossy frost-blue surface | Frictionless! You automatically slide straight forward across consecutive Ice tiles (wrapping edges!) until hitting land or stopping before a wall/void. Counts as 1 move. |
| **Conveyor Belt** | Animated amber chevron track | Pushes you 1 tile in its arrow direction as soon as you land on it. Rotates when its slice rotates. |
| **Reinforced Glass** | Double-framed teal crystal | Survives **2** steps: first departure cracks it into Fragile Glass; second departure shatters it into Void. |
| **Spring Pad** | Coiled violet launch ring | Automatically launches you 2 tiles forward in the direction you stepped onto it—no Hop charge needed! |
| **Pressure Switch & Toggle Bridge** | Lime pedal & holographic lattice | Stepping on a Switch (or parking a Crate on it) toggles/opens linked Bridges between solid floor and open Void. |
| **Pushable Crate** | Metallic cube with corner brackets | Walk into it to push it 1 tile (even over cube edges!). Crates fill Void pits permanently, hold down Switches, and block Laser Beams. |
| **Laser Emitter & Receiver** | Crimson turret & optical prism | Emitters shoot beams along their face. Unblocked beams cannot be crossed without a **Shield**. Aim a beam into a **Receiver** (often by rotating a slice!) to power linked Bridges. |
| **Color Keycard & Gate** | Colored card & energy barrier | Collect Red/Cyan/Gold Keycards to deactivate matching Color Gates. |
| **Shield (🛡️)** | Floating white-cyan hex | Lets you walk safely through 1 active Laser Beam tile. |

---

## 5. Campaign Structure

- **Chapter 0 — Awakening (Levels 1–6, 3×3):** Core movement, edge wrapping, slice rotators, fragile glass, teleporters, detonators, hop boost, and keys.
- **Chapter 1 — Glacier & Gear (Levels 7–16, 2×2–4×4):** Ice slides, conveyors, reinforced glass, and spring pads.
- **Chapter 2 — Switches & Crates (Levels 17–26, 3×3–5×5):** Edge-pushing crates, pit-filling, and toggle bridges.
- **Chapter 3 — Photon Cube (Levels 27–36, 4×4–6×6):** Laser beams, receivers, shields, and keycard gates.
- **Chapter 4 — Titan Vaults (Levels 37–46, 6×6–8×8):** Multi-wing puzzles blending all mechanics.
- **Chapter 5 — Omega Deca (Levels 47–56, 8×8–10×10):** Master-tier mega-cubes culminating in the 10×10×10 finale.

---

## 6. Using the Cube Editor

The **Cube Editor** lets you design, test, validate, and share your own puzzles of any size from **2×2×2** up to **10×10×10**.

### Step-by-Step: Creating Your First Custom Level

1. **Open the Editor:** Tap **✎ Editor** in the top HUD (or **+ Create New Cube** in the Custom tab).
2. **Choose Cube Size & Title:**
   - Select a cube size from **2×2** to **10×10** in the top bar (start with `3×3` or `4×4` while learning).
   - Enter a name for your level.
3. **Place Start & Exit:**
   - Select **Start** from the tool dock and click any tile on the cube to set where the player spawns. Click again (or tap **↻ Rotate Dir**) to set which way the orb faces.
   - Select **Exit** and click a destination tile.
4. **Sculpt Terrain & Mechanics:**
   - Orbit the cube by dragging the background so you can paint on all 6 faces.
   - Select **Pillar**, **Void**, **Ice**, **Fragile**, **Reinforced**, or **Spring** and click/tap tiles to paint.
   - **Right-click** (or use **Standard / Erase**) to clear a tile back to standard floor.
5. **Wire Interactive Elements:**
   - **Directional Tiles (`One-Way`, `Conveyor`, `Emitter`):** Place on a tile, then tap the tile again (or use **↻ Rotate Dir**) until the arrow points the right way.
   - **Slice Rotator (`Rotator`):** Choose Axis (`X / Y / Z`), Slice (`0` to `N-1`, auto-synced to the clicked tile's slice!), and Turn (`CW / CCW`). A glowing highlight previews which slice will rotate!
   - **Teleporters (`A`, `B`, `C`, `D`):** Pick a Pair ID and place **exactly 2** portals with that ID.
   - **Links (`Detonator`/`Cracked`, `Switch`/`Bridge`, `Receiver`/`Bridge`):** Pick a Link ID (`L1–L4`), choose `Toggle` vs `Hold` mode for switches, and watch linked tiles highlight in 3D!
   - **Drag-Paint:** Enable **🖌 Drag-Paint** when using `Erase`, `Pillar`, `Ice`, or `Void` to paint walls and lanes continuously across faces.
   - **Pickups & Crates:** Use the purple overlay tools on the right of the palette (`Key`, `Hop`, `Shield`, `Card`, `Crate`) to drop pickups or crates onto walkable tiles.
6. **Check & Test-Play:**
   - Check the **Validation Pill** in the top bar (confirms Start exists, Exit exists, and all portals are paired).
   - Click **✓ Verify Solvable** to let the built-in solver prove your level can be beaten and automatically calculate the optimal **Par**!
   - Click **▶ Test Play** to play your draft immediately with full animations, Undo, and Restart. Click **← Back to Editor** anytime to tweak tiles.
7. **Save & Share:**
   - Click **💾 Save** to store the level in your **Custom** tab in the Level Selector.
   - Click **⇄ Share / Import** to copy a compact share code (`cubed2:...`) or shareable link (`?level=...`) to send to friends—they can open it directly or **Import** it into their own Editor!

---

## 7. Tips & Troubleshooting

- **Lost track of your orb on a large cube?** Click **◎ Focus** in the bottom bar to smoothly swing the camera to your orb's current face.
- **Stuck after a wrong turn?** Use **Undo (`Z`)** freely—undoing never locks you out of 3 Stars.
- **Editor solver says "Search limit reached" on a huge 10×10 map?** That doesn't always mean unsolvable—large cubes with many rotators have huge search spaces. Use **▶ Test Play** to playtest and set your own Par manually!
- **No sound?** Check the top-right **🔊 / 🔇** button and ensure your browser tab isn't muted (Web Audio starts on your first click/tap).
