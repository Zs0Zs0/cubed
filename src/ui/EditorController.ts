import {
  MAX_CUBE_SIZE,
  MIN_CUBE_SIZE,
  createGameState,
  crossVec3,
  decodeLevelInput,
  dotVec3,
  encodeLevelShareCode,
  getCoord,
  getTangentDirs,
  normalizeLevelForExport,
  solveLevelAStar,
  solveLevelBFS,
  tileKey,
  validateLevelDefinition,
  vec3,
  vecEq,
} from '../core';
import type {
  Axis,
  CrateSpec,
  GameState,
  KeycardColor,
  LevelDefinition,
  SliceRotation,
  SolveResult,
  SwitchMode,
  TileSpec,
  Turns,
  Vec3,
} from '../core';
import type { EditorRenderConfig } from '../render/CubeRenderer';
import { saveCustomLevel, type CustomLevelEntry } from './storage';

type EditorBrush =
  | 'start'
  | 'standard'
  | 'exit'
  | 'pillar'
  | 'cracked'
  | 'fragile'
  | 'reinforced'
  | 'void'
  | 'oneWay'
  | 'ice'
  | 'conveyor'
  | 'spring'
  | 'rotator'
  | 'teleporter'
  | 'detonator'
  | 'switch'
  | 'bridge'
  | 'emitter'
  | 'receiver'
  | 'gate'
  | 'overlay_key'
  | 'overlay_hop'
  | 'overlay_shield'
  | 'overlay_keycard'
  | 'overlay_crate';

interface BrushMeta {
  id: EditorBrush;
  label: string;
  icon: string;
  overlay?: boolean;
}

const TILE_BRUSHES: readonly BrushMeta[] = [
  { id: 'start', label: 'Start', icon: '◎' },
  { id: 'standard', label: 'Erase', icon: '⌫' },
  { id: 'exit', label: 'Exit', icon: '⚑' },
  { id: 'pillar', label: 'Pillar', icon: '▮' },
  { id: 'cracked', label: 'Cracked', icon: '✸' },
  { id: 'fragile', label: 'Fragile', icon: '◇' },
  { id: 'reinforced', label: 'Reinf.', icon: '◈' },
  { id: 'void', label: 'Void', icon: '⬛' },
  { id: 'oneWay', label: 'One-Way', icon: '➤' },
  { id: 'ice', label: 'Ice', icon: '❄' },
  { id: 'conveyor', label: 'Conveyor', icon: '⏩' },
  { id: 'spring', label: 'Spring', icon: '⤴' },
  { id: 'rotator', label: 'Rotator', icon: '↻' },
  { id: 'teleporter', label: 'Portal', icon: '⬭' },
  { id: 'detonator', label: 'Detonator', icon: '◉' },
  { id: 'switch', label: 'Switch', icon: '⏻' },
  { id: 'bridge', label: 'Bridge', icon: '═' },
  { id: 'emitter', label: 'Emitter', icon: '⚡' },
  { id: 'receiver', label: 'Receiver', icon: '❖' },
  { id: 'gate', label: 'Gate', icon: '▥' },
];

const OVERLAY_BRUSHES: readonly BrushMeta[] = [
  { id: 'overlay_key', label: 'Key', icon: '🔑', overlay: true },
  { id: 'overlay_hop', label: 'Hop', icon: '⚡', overlay: true },
  { id: 'overlay_shield', label: 'Shield', icon: '🛡', overlay: true },
  { id: 'overlay_keycard', label: 'Card', icon: '🪪', overlay: true },
  { id: 'overlay_crate', label: 'Crate', icon: '📦', overlay: true },
];

export interface EditorCallbacks {
  onStateChanged: (state: GameState, renderConfig: EditorRenderConfig, snapCamera: boolean) => void;
  onTestPlay: (level: LevelDefinition) => void;
  onExitEditor: () => void;
  onCustomSaved: (entry: CustomLevelEntry) => void;
}

interface DraftSnapshot {
  cubeSize: number;
  title: string;
  par: number;
  start: { pos: Vec3; normal: Vec3; forward: Vec3 };
  tiles: Map<string, TileSpec>;
  crates: Map<string, CrateSpec>;
}

function cloneSnapshot(s: DraftSnapshot): DraftSnapshot {
  return {
    cubeSize: s.cubeSize,
    title: s.title,
    par: s.par,
    start: { ...s.start },
    tiles: new Map(Array.from(s.tiles.entries()).map(([k, v]) => [k, { ...v }])),
    crates: new Map(Array.from(s.crates.entries()).map(([k, v]) => [k, { ...v }])),
  };
}

function createDefaultDraft(cubeSize = 4): DraftSnapshot {
  const top = cubeSize - 1;
  return {
    cubeSize,
    title: 'My Custom Cube',
    par: 6,
    start: { pos: vec3(0, top, top), normal: vec3(0, 1, 0), forward: vec3(1, 0, 0) },
    tiles: new Map([
      [
        tileKey(vec3(top, top, 0), vec3(0, 1, 0)),
        { pos: vec3(top, top, 0), normal: vec3(0, 1, 0), type: 'exit' },
      ],
    ]),
    crates: new Map(),
  };
}

function rotateTangent90(dir: Vec3, normal: Vec3): Vec3 {
  const next = crossVec3(normal, dir);
  return dotVec3(next, normal) === 0 &&
    Math.abs(next.x) + Math.abs(next.y) + Math.abs(next.z) === 1
    ? next
    : getTangentDirs(normal)[0]!;
}

export class EditorController {
  private readonly root: HTMLElement;
  private readonly callbacks: EditorCallbacks;

  private active = false;
  private editingCustomId: string | null = null;
  private draft: DraftSnapshot = createDefaultDraft(4);
  private undoStack: DraftSnapshot[] = [];
  private redoStack: DraftSnapshot[] = [];

  private brush: EditorBrush = 'pillar';
  private rotAxis: Axis = 'x';
  private rotLayer = 0;
  private rotTurns: Turns = 1;
  private pairId = 'A';
  private linkId = 'L1';
  private switchMode: SwitchMode = 'toggle';
  private bridgeInitialActive = false;
  private gateColor: KeycardColor = 'red';
  private dragPaint = false;
  private lastDirNormal: Vec3 = vec3(0, 1, 0);
  private lastDir: Vec3 = vec3(1, 0, 0);

  private verifyStatus = '';
  private verifying = false;
  private worker: Worker | null = null;

  private overlayEl!: HTMLElement;
  private titleInputEl!: HTMLInputElement;
  private sizeSelectEl!: HTMLSelectElement;
  private parInputEl!: HTMLInputElement;
  private validationBadgeEl!: HTMLElement;
  private verifyBadgeEl!: HTMLElement;
  private contextBarEl!: HTMLElement;
  private undoBtnEl!: HTMLButtonElement;
  private redoBtnEl!: HTMLButtonElement;
  private shareModalEl!: HTMLElement;
  private shareCodeEl!: HTMLTextAreaElement;
  private shareUrlEl!: HTMLInputElement;
  private importInputEl!: HTMLTextAreaElement;
  private importErrorEl!: HTMLElement;

  constructor(root: HTMLElement, callbacks: EditorCallbacks) {
    this.root = root;
    this.callbacks = callbacks;
    this.renderShell();
  }

  public isActive(): boolean {
    return this.active;
  }

  public open(fromLevel?: LevelDefinition, customId?: string): void {
    this.active = true;
    this.editingCustomId = customId ?? null;
    this.undoStack = [];
    this.redoStack = [];
    this.verifyStatus = '';

    if (fromLevel) {
      const normalized = normalizeLevelForExport(fromLevel);
      const size = normalized.cubeSize ?? 3;
      const tiles = new Map<string, TileSpec>();
      for (const t of normalized.tiles) {
        tiles.set(tileKey(t.pos, t.normal), { ...t });
      }
      const crates = new Map<string, CrateSpec>();
      for (const c of normalized.crates ?? []) {
        crates.set(tileKey(c.pos, c.normal), { ...c });
      }
      this.draft = {
        cubeSize: size,
        title: normalized.title,
        par: normalized.par,
        start: { ...normalized.start },
        tiles,
        crates,
      };
      this.rotLayer = Math.min(size - 1, this.rotLayer);
    } else {
      this.draft = createDefaultDraft(4);
      this.rotLayer = 0;
    }

    this.overlayEl.classList.remove('hidden');
    this.syncUI(true);
  }

  public resumeFromTestPlay(): void {
    this.active = true;
    this.overlayEl.classList.remove('hidden');
    this.syncUI(false);
  }

  public close(): void {
    this.active = false;
    this.overlayEl.classList.add('hidden');
    this.shareModalEl.classList.add('hidden');
  }

  public buildLevelDefinition(): LevelDefinition {
    return {
      id: 1000,
      cubeSize: this.draft.cubeSize,
      coordMode: 'grid',
      title: this.draft.title.trim() || 'Custom Cube',
      subtitle: `${this.draft.cubeSize}×${this.draft.cubeSize} Custom Puzzle`,
      hint: 'Custom puzzle created in CUBED Editor.',
      par: Math.max(1, Math.round(this.draft.par) || 1),
      start: { ...this.draft.start },
      tiles: Array.from(this.draft.tiles.values()),
      crates: Array.from(this.draft.crates.values()),
    };
  }

  private pushUndo(): void {
    this.undoStack.push(cloneSnapshot(this.draft));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
    this.verifyStatus = '';
  }

  private undo(): void {
    if (this.undoStack.length === 0) return;
    this.redoStack.push(cloneSnapshot(this.draft));
    this.draft = this.undoStack.pop()!;
    this.verifyStatus = '';
    this.syncUI(false);
  }

  private redo(): void {
    if (this.redoStack.length === 0) return;
    this.undoStack.push(cloneSnapshot(this.draft));
    this.draft = this.redoStack.pop()!;
    this.verifyStatus = '';
    this.syncUI(false);
  }

  private resizeCube(nextSize: number): void {
    if (nextSize === this.draft.cubeSize) return;
    if (this.draft.tiles.size > 1 || this.draft.crates.size > 0) {
      const ok = window.confirm(
        `Resize cube from ${this.draft.cubeSize}×${this.draft.cubeSize} to ${nextSize}×${nextSize}? Existing tiles will reset to a fresh cube.`
      );
      if (!ok) {
        this.sizeSelectEl.value = String(this.draft.cubeSize);
        return;
      }
    }
    this.pushUndo();
    const fresh = createDefaultDraft(nextSize);
    fresh.title = this.draft.title;
    this.draft = fresh;
    this.rotLayer = Math.min(nextSize - 1, this.rotLayer);
    this.syncUI(true);
  }

  private defaultDirForNormal(normal: Vec3): Vec3 {
    if (vecEq(this.lastDirNormal, normal) && dotVec3(this.lastDir, normal) === 0) {
      return this.lastDir;
    }
    return getTangentDirs(normal)[0]!;
  }

  private handleTileClick(pos: Vec3, normal: Vec3, isRightClick: boolean): void {
    const key = tileKey(pos, normal);
    this.pushUndo();

    if (isRightClick || this.brush === 'standard') {
      this.draft.tiles.delete(key);
      this.draft.crates.delete(key);
      this.syncUI(false);
      return;
    }

    if (this.brush === 'start') {
      const sameTile =
        vecEq(this.draft.start.pos, pos) && vecEq(this.draft.start.normal, normal);
      const nextFwd = sameTile
        ? rotateTangent90(this.draft.start.forward, normal)
        : this.defaultDirForNormal(normal);
      this.draft.start = { pos, normal, forward: nextFwd };
      this.lastDirNormal = normal;
      this.lastDir = nextFwd;
      this.syncUI(false);
      return;
    }

    const existing = this.draft.tiles.get(key);

    if (
      this.brush === 'overlay_key' ||
      this.brush === 'overlay_hop' ||
      this.brush === 'overlay_shield' ||
      this.brush === 'overlay_keycard' ||
      this.brush === 'overlay_crate'
    ) {
      if (this.brush === 'overlay_crate') {
        if (this.draft.crates.has(key)) {
          this.draft.crates.delete(key);
        } else {
          this.draft.crates.set(key, { pos, normal });
        }
        this.syncUI(false);
        return;
      }
      const { pickup: prevPickup, pickupColor: prevPickupColor, ...baseWithoutPickup } = existing ?? {
        pos,
        normal,
        type: 'standard' as const,
      };
      let nextSpec: TileSpec = baseWithoutPickup;
      if (this.brush === 'overlay_key') {
        nextSpec = prevPickup === 'key' ? baseWithoutPickup : { ...baseWithoutPickup, pickup: 'key' };
      } else if (this.brush === 'overlay_hop') {
        nextSpec = prevPickup === 'hop' ? baseWithoutPickup : { ...baseWithoutPickup, pickup: 'hop' };
      } else if (this.brush === 'overlay_shield') {
        nextSpec =
          prevPickup === 'shield' ? baseWithoutPickup : { ...baseWithoutPickup, pickup: 'shield' };
      } else if (this.brush === 'overlay_keycard') {
        nextSpec =
          prevPickup === 'keycard' && prevPickupColor === this.gateColor
            ? baseWithoutPickup
            : { ...baseWithoutPickup, pickup: 'keycard', pickupColor: this.gateColor };
      }
      if ((nextSpec.type ?? 'standard') === 'standard' && !nextSpec.pickup) {
        this.draft.tiles.delete(key);
      } else {
        this.draft.tiles.set(key, nextSpec);
      }
      this.syncUI(false);
      return;
    }

    // Primary tile brush
    const tileType = this.brush;
    const spec: TileSpec = {
      pos,
      normal,
      type: tileType,
      pickup: existing?.pickup,
      pickupColor: existing?.pickupColor,
    };

    if (this.brush === 'oneWay' || this.brush === 'conveyor' || this.brush === 'emitter') {
      const nextDir =
        existing?.type === this.brush && existing.dir
          ? rotateTangent90(existing.dir, normal)
          : this.defaultDirForNormal(normal);
      this.lastDirNormal = normal;
      this.lastDir = nextDir;
      this.draft.tiles.set(key, { ...spec, dir: nextDir });
    } else if (this.brush === 'rotator') {
      const layer = getCoord(pos, this.rotAxis);
      this.rotLayer = layer;
      const rotation: SliceRotation = {
        axis: this.rotAxis,
        layer,
        turns: this.rotTurns,
      };
      this.draft.tiles.set(key, { ...spec, rotation });
    } else if (this.brush === 'teleporter') {
      this.draft.tiles.set(key, { ...spec, pairId: this.pairId });
    } else if (this.brush === 'detonator' || this.brush === 'cracked') {
      this.draft.tiles.set(key, { ...spec, linkId: this.linkId });
    } else if (this.brush === 'switch') {
      this.draft.tiles.set(key, { ...spec, linkId: this.linkId, mode: this.switchMode });
    } else if (this.brush === 'bridge') {
      this.draft.tiles.set(key, {
        ...spec,
        linkId: this.linkId,
        active: this.bridgeInitialActive,
      });
    } else if (this.brush === 'receiver') {
      this.draft.tiles.set(key, { ...spec, linkId: this.linkId });
    } else if (this.brush === 'gate') {
      this.draft.tiles.set(key, { ...spec, color: this.gateColor });
    } else {
      this.draft.tiles.set(key, spec);
    }

    this.syncUI(false);
  }

  private rotateActiveDir(): void {
    const startKey = tileKey(this.draft.start.pos, this.draft.start.normal);
    if (this.brush === 'start') {
      this.pushUndo();
      this.draft.start = {
        ...this.draft.start,
        forward: rotateTangent90(this.draft.start.forward, this.draft.start.normal),
      };
      this.syncUI(false);
      return;
    }
    this.lastDir = rotateTangent90(this.lastDir, this.lastDirNormal);
    const t = this.draft.tiles.get(startKey);
    if (t && t.dir) {
      // Keep lastDir updated for next placement
    }
    this.syncUI(false);
  }

  private verifySolvable(): void {
    const level = this.buildLevelDefinition();
    const validation = validateLevelDefinition(level);
    if (!validation.valid) {
      this.verifyStatus = validation.issues[0]?.message ?? 'Fix level errors first.';
      this.updateBadges();
      return;
    }
    if (this.verifying) return;
    this.verifying = true;
    this.verifyStatus = 'Solving...';
    this.updateBadges();

    const finish = (res: SolveResult) => {
      this.verifying = false;
      if (res.solvable) {
        this.draft.par = Math.max(1, res.minMoves);
        this.parInputEl.value = String(this.draft.par);
        this.verifyStatus = `✓ Solvable in ${res.minMoves} moves! (Par updated)`;
      } else if (res.timedOut) {
        this.verifyStatus = `Search limit reached (${res.statesExplored.toLocaleString()} states). Try Test Play!`;
      } else {
        this.verifyStatus = '✕ Unsolvable with current layout.';
      }
      this.updateBadges();
    };

    try {
      if (!this.worker) {
        this.worker = new Worker(new URL('./solverWorker.ts', import.meta.url), {
          type: 'module',
        });
      }
      this.worker.onmessage = (ev: MessageEvent<SolveResult>) => finish(ev.data);
      this.worker.onerror = () => {
        const res =
          (level.cubeSize ?? 3) <= 5
            ? solveLevelBFS(level, { maxStates: 15_000, maxMs: 2500 })
            : solveLevelAStar(level, { maxStates: 25_000, maxMs: 2500 });
        finish(res);
      };
      this.worker.postMessage({ level, maxStates: 35_000, maxMs: 4000 });
    } catch {
      const res =
        (level.cubeSize ?? 3) <= 5
          ? solveLevelBFS(level, { maxStates: 15_000, maxMs: 2500 })
          : solveLevelAStar(level, { maxStates: 25_000, maxMs: 2500 });
      finish(res);
    }
  }

  private saveCurrentDraft(): void {
    const level = normalizeLevelForExport(this.buildLevelDefinition());
    const id = this.editingCustomId ?? `custom-${Date.now()}`;
    this.editingCustomId = id;
    const entry: CustomLevelEntry = {
      id,
      updatedAt: Date.now(),
      level,
    };
    saveCustomLevel(entry);
    this.verifyStatus = '✓ Saved to Custom Levels!';
    this.updateBadges();
    this.callbacks.onCustomSaved(entry);
  }

  private openShareModal(): void {
    const level = this.buildLevelDefinition();
    try {
      const code = encodeLevelShareCode(level);
      this.shareCodeEl.value = code;
      const url = new URL(window.location.href);
      url.searchParams.set('level', code);
      this.shareUrlEl.value = url.toString();
    } catch {
      this.shareCodeEl.value = JSON.stringify(normalizeLevelForExport(level), null, 2);
      this.shareUrlEl.value = '';
    }
    this.importErrorEl.textContent = '';
    this.shareModalEl.classList.remove('hidden');
  }

  private syncUI(snapCamera: boolean): void {
    this.titleInputEl.value = this.draft.title;
    this.sizeSelectEl.value = String(this.draft.cubeSize);
    this.parInputEl.value = String(this.draft.par);
    this.undoBtnEl.disabled = this.undoStack.length === 0;
    this.redoBtnEl.disabled = this.redoStack.length === 0;

    // Highlight active brush button
    this.overlayEl.querySelectorAll<HTMLButtonElement>('.ed-tool-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset['brush'] === this.brush);
    });

    this.renderContextBar();
    this.updateBadges();

    const level = this.buildLevelDefinition();
    let state: GameState;
    try {
      state = createGameState(level);
    } catch {
      // Fallback safe state if user clicked an invalid combo
      state = createGameState({
        ...level,
        tiles: [],
        crates: [],
      });
    }

    const canDragPaint =
      this.brush === 'standard' ||
      this.brush === 'pillar' ||
      this.brush === 'ice' ||
      this.brush === 'void';
    const renderCfg: EditorRenderConfig = {
      enabled: true,
      dragPaint: canDragPaint && this.dragPaint,
      start: this.draft.start,
      highlightLinkId:
        this.brush === 'switch' ||
        this.brush === 'bridge' ||
        this.brush === 'detonator' ||
        this.brush === 'cracked' ||
        this.brush === 'receiver'
          ? this.linkId
          : undefined,
      highlightPairId: this.brush === 'teleporter' ? this.pairId : undefined,
      slicePreview:
        this.brush === 'rotator'
          ? { axis: this.rotAxis, layer: this.rotLayer }
          : undefined,
      onTileClick: (pos, normal, isRightClick) =>
        this.handleTileClick(pos, normal, isRightClick),
    };

    this.callbacks.onStateChanged(state, renderCfg, snapCamera);
  }

  private updateBadges(): void {
    const level = this.buildLevelDefinition();
    const val = validateLevelDefinition(level);
    if (val.valid && val.issues.length === 0) {
      this.validationBadgeEl.textContent = '✓ Ready';
      this.validationBadgeEl.className = 'ed-badge ok';
    } else if (val.valid) {
      this.validationBadgeEl.textContent = `⚠ ${val.issues[0]!.message}`;
      this.validationBadgeEl.className = 'ed-badge warn';
    } else {
      this.validationBadgeEl.textContent = `✕ ${val.issues[0]!.message}`;
      this.validationBadgeEl.className = 'ed-badge err';
    }
    this.verifyBadgeEl.textContent = this.verifyStatus;
    this.verifyBadgeEl.classList.toggle('hidden', !this.verifyStatus);
  }

  private renderContextBar(): void {
    const b = this.brush;
    const parts: string[] = [];

    if (b === 'start' || b === 'oneWay' || b === 'conveyor' || b === 'emitter') {
      parts.push(`
        <span class="ed-ctx-label">Tip: Click placed tile to rotate 90°</span>
        <button type="button" class="ed-chip-btn" id="ed-rot-dir">↻ Rotate Dir</button>
      `);
    } else if (b === 'rotator') {
      const layers = Array.from({ length: this.draft.cubeSize }, (_, i) => i);
      parts.push(`
        <span class="ed-ctx-label">Axis:</span>
        ${(['x', 'y', 'z'] as const)
          .map(
            (ax) =>
              `<button type="button" class="ed-chip-btn ${this.rotAxis === ax ? 'active' : ''}" data-axis="${ax}">${ax.toUpperCase()}</button>`
          )
          .join('')}
        <span class="ed-ctx-label">Slice:</span>
        <select class="ed-select-mini" id="ed-rot-layer">
          ${layers.map((l) => `<option value="${l}" ${l === this.rotLayer ? 'selected' : ''}>${l}</option>`).join('')}
        </select>
        <button type="button" class="ed-chip-btn ${this.rotTurns === 1 ? 'active' : ''}" data-turns="1">CW ↻</button>
        <button type="button" class="ed-chip-btn ${this.rotTurns === -1 ? 'active' : ''}" data-turns="-1">CCW ↺</button>
      `);
    } else if (b === 'teleporter') {
      const counts = new Map<string, number>();
      for (const t of this.draft.tiles.values()) {
        if (t.type === 'teleporter' && t.pairId) {
          counts.set(t.pairId, (counts.get(t.pairId) ?? 0) + 1);
        }
      }
      parts.push(`<span class="ed-ctx-label">Pair:</span>`);
      for (const id of ['A', 'B', 'C', 'D']) {
        const c = counts.get(id) ?? 0;
        parts.push(
          `<button type="button" class="ed-chip-btn ${this.pairId === id ? 'active' : ''}" data-pair="${id}">${id} (${c}/2)</button>`
        );
      }
    } else if (
      b === 'detonator' ||
      b === 'cracked' ||
      b === 'switch' ||
      b === 'bridge' ||
      b === 'receiver'
    ) {
      parts.push(`<span class="ed-ctx-label">Link:</span>`);
      for (const id of ['L1', 'L2', 'L3', 'L4']) {
        parts.push(
          `<button type="button" class="ed-chip-btn ${this.linkId === id ? 'active' : ''}" data-link="${id}">${id}</button>`
        );
      }
      if (b === 'switch') {
        parts.push(`
          <span class="ed-ctx-label">Mode:</span>
          <button type="button" class="ed-chip-btn ${this.switchMode === 'toggle' ? 'active' : ''}" data-swmode="toggle">Toggle</button>
          <button type="button" class="ed-chip-btn ${this.switchMode === 'hold' ? 'active' : ''}" data-swmode="hold">Hold</button>
        `);
      }
      if (b === 'bridge') {
        parts.push(`
          <button type="button" class="ed-chip-btn ${this.bridgeInitialActive ? 'active' : ''}" id="ed-bridge-init">
            Start: ${this.bridgeInitialActive ? 'Open' : 'Closed'}
          </button>
        `);
      }
    } else if (b === 'gate' || b === 'overlay_keycard') {
      parts.push(`<span class="ed-ctx-label">Color:</span>`);
      for (const c of ['red', 'cyan', 'gold'] as const) {
        parts.push(
          `<button type="button" class="ed-chip-btn ${this.gateColor === c ? 'active' : ''}" data-gcol="${c}">${c.toUpperCase()}</button>`
        );
      }
    } else if (b === 'standard' || b === 'pillar' || b === 'ice' || b === 'void') {
      parts.push(`
        <button type="button" class="ed-chip-btn ${this.dragPaint ? 'active' : ''}" id="ed-drag-paint">
          🖌 Drag-Paint: ${this.dragPaint ? 'ON' : 'OFF'}
        </button>
        <span class="ed-ctx-label">Drag background to orbit • Right-click to erase</span>
      `);
    } else {
      parts.push(
        `<span class="ed-ctx-label">Left-click tile to paint • Right-click to erase • Drag background to orbit</span>`
      );
    }

    this.contextBarEl.innerHTML = parts.join('');

    this.contextBarEl.querySelector('#ed-drag-paint')?.addEventListener('click', () => {
      this.dragPaint = !this.dragPaint;
      this.syncUI(false);
    });

    this.contextBarEl.querySelector('#ed-rot-dir')?.addEventListener('click', () => {
      this.rotateActiveDir();
    });
    this.contextBarEl.querySelectorAll<HTMLButtonElement>('[data-axis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.rotAxis = btn.dataset['axis'] as Axis;
        this.syncUI(false);
      });
    });
    this.contextBarEl.querySelector('#ed-rot-layer')?.addEventListener('change', (e) => {
      this.rotLayer = Number((e.target as HTMLSelectElement).value);
      this.syncUI(false);
    });
    this.contextBarEl.querySelectorAll<HTMLButtonElement>('[data-turns]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.rotTurns = Number(btn.dataset['turns']) as Turns;
        this.syncUI(false);
      });
    });
    this.contextBarEl.querySelectorAll<HTMLButtonElement>('[data-pair]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.pairId = btn.dataset['pair']!;
        this.syncUI(false);
      });
    });
    this.contextBarEl.querySelectorAll<HTMLButtonElement>('[data-link]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.linkId = btn.dataset['link']!;
        this.syncUI(false);
      });
    });
    this.contextBarEl.querySelectorAll<HTMLButtonElement>('[data-swmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.switchMode = btn.dataset['swmode'] as SwitchMode;
        this.syncUI(false);
      });
    });
    this.contextBarEl.querySelector('#ed-bridge-init')?.addEventListener('click', () => {
      this.bridgeInitialActive = !this.bridgeInitialActive;
      this.syncUI(false);
    });
    this.contextBarEl.querySelectorAll<HTMLButtonElement>('[data-gcol]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.gateColor = btn.dataset['gcol'] as KeycardColor;
        this.syncUI(false);
      });
    });
  }

  private renderShell(): void {
    const sizes = Array.from(
      { length: MAX_CUBE_SIZE - MIN_CUBE_SIZE + 1 },
      (_, i) => MIN_CUBE_SIZE + i
    );

    const container = document.createElement('div');
    container.className = 'editor-shell hidden';
    container.id = 'editor-shell';
    container.innerHTML = `
      <header class="ed-top">
        <div class="ed-top-row">
          <button type="button" class="action-btn" id="ed-exit" title="Return to Game">← Play Mode</button>
          <input type="text" class="ed-title-input" id="ed-title" maxlength="36" placeholder="Level Title" />
          <label class="ed-inline-field">
            <span>Size</span>
            <select class="ed-select" id="ed-size">
              ${sizes.map((s) => `<option value="${s}">${s}×${s}</option>`).join('')}
            </select>
          </label>
          <label class="ed-inline-field">
            <span>Par</span>
            <input type="number" class="ed-par-input" id="ed-par" min="1" max="999" value="6" />
          </label>
        </div>

        <div class="ed-top-row">
          <button type="button" class="action-btn" id="ed-undo">↶ Undo</button>
          <button type="button" class="action-btn" id="ed-redo">↷ Redo</button>
          <button type="button" class="action-btn" id="ed-clear">🗑 Clear</button>
          <button type="button" class="action-btn" id="ed-verify">✓ Verify Solvable</button>
          <button type="button" class="action-btn primary" id="ed-test-play">▶ Test Play</button>
          <button type="button" class="action-btn" id="ed-save">💾 Save</button>
          <button type="button" class="action-btn" id="ed-share">⇄ Share / Import</button>
        </div>

        <div class="ed-status-row">
          <span class="ed-badge ok" id="ed-validation-badge">✓ Ready</span>
          <span class="ed-badge info hidden" id="ed-verify-badge"></span>
        </div>
      </header>

      <footer class="ed-dock">
        <div class="ed-context-bar" id="ed-context-bar"></div>
        <div class="ed-palette-scroll">
          <div class="ed-palette-group">
            ${TILE_BRUSHES.map(
              (b) => `
              <button type="button" class="ed-tool-btn" data-brush="${b.id}" title="${b.label}">
                <span class="ed-tool-icon">${b.icon}</span>
                <span class="ed-tool-lbl">${b.label}</span>
              </button>
            `
            ).join('')}
          </div>
          <div class="ed-palette-divider"></div>
          <div class="ed-palette-group">
            ${OVERLAY_BRUSHES.map(
              (b) => `
              <button type="button" class="ed-tool-btn overlay" data-brush="${b.id}" title="${b.label}">
                <span class="ed-tool-icon">${b.icon}</span>
                <span class="ed-tool-lbl">${b.label}</span>
              </button>
            `
            ).join('')}
          </div>
        </div>
      </footer>

      <div class="modal-backdrop hidden" id="modal-editor-share">
        <div class="modal-card">
          <div class="modal-header">
            <h2>Share or Import Level</h2>
            <button type="button" class="close-btn" id="ed-share-close">✕</button>
          </div>
          <div class="ed-share-body">
            <label class="ed-share-lbl">Shareable URL</label>
            <div class="ed-copy-row">
              <input type="text" class="ed-share-input" id="ed-share-url" readonly />
              <button type="button" class="action-btn" id="ed-copy-url">Copy URL</button>
            </div>
            <label class="ed-share-lbl">Share Code / JSON</label>
            <textarea class="ed-share-textarea" id="ed-share-code" rows="3" readonly></textarea>
            <button type="button" class="action-btn" id="ed-copy-code">Copy Share Code</button>
            <hr class="ed-hr" />
            <label class="ed-share-lbl">Import (paste cubed2:... code or JSON)</label>
            <textarea class="ed-share-textarea" id="ed-import-input" rows="3" placeholder="cubed2:... or { ... }"></textarea>
            <div class="ed-import-err" id="ed-import-err"></div>
            <button type="button" class="action-btn primary" id="ed-import-btn">Import into Editor</button>
          </div>
        </div>
      </div>
    `;

    this.root.appendChild(container);
    this.overlayEl = container;
    this.titleInputEl = container.querySelector('#ed-title')!;
    this.sizeSelectEl = container.querySelector('#ed-size')!;
    this.parInputEl = container.querySelector('#ed-par')!;
    this.validationBadgeEl = container.querySelector('#ed-validation-badge')!;
    this.verifyBadgeEl = container.querySelector('#ed-verify-badge')!;
    this.contextBarEl = container.querySelector('#ed-context-bar')!;
    this.undoBtnEl = container.querySelector('#ed-undo')!;
    this.redoBtnEl = container.querySelector('#ed-redo')!;
    this.shareModalEl = container.querySelector('#modal-editor-share')!;
    this.shareCodeEl = container.querySelector('#ed-share-code')!;
    this.shareUrlEl = container.querySelector('#ed-share-url')!;
    this.importInputEl = container.querySelector('#ed-import-input')!;
    this.importErrorEl = container.querySelector('#ed-import-err')!;

    this.titleInputEl.addEventListener('input', () => {
      this.draft.title = this.titleInputEl.value;
    });
    this.parInputEl.addEventListener('change', () => {
      this.draft.par = Math.max(1, Number(this.parInputEl.value) || 1);
    });
    this.sizeSelectEl.addEventListener('change', () => {
      this.resizeCube(Number(this.sizeSelectEl.value));
    });

    this.undoBtnEl.addEventListener('click', () => this.undo());
    this.redoBtnEl.addEventListener('click', () => this.redo());
    container.querySelector('#ed-clear')!.addEventListener('click', () => {
      if (window.confirm('Clear all placed tiles & crates on this cube?')) {
        this.pushUndo();
        const fresh = createDefaultDraft(this.draft.cubeSize);
        fresh.title = this.draft.title;
        this.draft = fresh;
        this.syncUI(false);
      }
    });
    container.querySelector('#ed-verify')!.addEventListener('click', () => this.verifySolvable());
    container.querySelector('#ed-test-play')!.addEventListener('click', () => {
      const lvl = this.buildLevelDefinition();
      const val = validateLevelDefinition(lvl);
      if (!val.valid) {
        this.verifyStatus = val.issues[0]?.message ?? 'Fix errors before Test Play.';
        this.updateBadges();
        return;
      }
      this.close();
      this.callbacks.onTestPlay(lvl);
    });
    container.querySelector('#ed-save')!.addEventListener('click', () => this.saveCurrentDraft());
    container.querySelector('#ed-share')!.addEventListener('click', () => this.openShareModal());
    container.querySelector('#ed-exit')!.addEventListener('click', () => {
      this.close();
      this.callbacks.onExitEditor();
    });

    container.querySelectorAll<HTMLButtonElement>('.ed-tool-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.brush = btn.dataset['brush'] as EditorBrush;
        this.syncUI(false);
      });
    });

    container.querySelector('#ed-share-close')!.addEventListener('click', () => {
      this.shareModalEl.classList.add('hidden');
    });
    this.shareModalEl.addEventListener('click', (e) => {
      if (e.target === this.shareModalEl) this.shareModalEl.classList.add('hidden');
    });
    container.querySelector('#ed-copy-url')!.addEventListener('click', () => {
      void navigator.clipboard?.writeText(this.shareUrlEl.value);
    });
    container.querySelector('#ed-copy-code')!.addEventListener('click', () => {
      void navigator.clipboard?.writeText(this.shareCodeEl.value);
    });
    container.querySelector('#ed-import-btn')!.addEventListener('click', () => {
      try {
        const lvl = decodeLevelInput(this.importInputEl.value);
        this.shareModalEl.classList.add('hidden');
        this.open(lvl, this.editingCustomId ?? undefined);
      } catch (err) {
        this.importErrorEl.textContent =
          err instanceof Error ? err.message : 'Invalid level code or JSON.';
      }
    });
  }
}
