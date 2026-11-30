import './styles.css';
import {
  LEVELS,
  createGameState,
  decodeLevelInput,
  stepPlayer,
  toggleHopActive,
} from './core';
import type { GameState, LevelDefinition, ValidMoveOption, Vec3 } from './core';
import { SoundSynth } from './audio/synth';
import { CubeRenderer } from './render/CubeRenderer';
import { EditorController } from './ui/EditorController';
import { HudController } from './ui/HudController';
import {
  deleteCustomLevel,
  loadCustomLevels,
  loadCustomProgress,
  loadProgress,
  saveCustomCompletion,
  saveCustomLevel,
  saveLevelCompletion,
  type CustomLevelEntry,
  type CustomProgressMap,
  type ProgressMap,
} from './ui/storage';

class CubedApp {
  private readonly sound = new SoundSynth();
  private readonly renderer: CubeRenderer;
  private readonly hud: HudController;
  private readonly editor: EditorController;

  private currentLevel: LevelDefinition = LEVELS[0]!;
  private activeCustomId: string | null = null;
  private isTestPlay = false;
  private state: GameState;
  private undoStack: GameState[] = [];
  private progress: ProgressMap = loadProgress();
  private customLevels: CustomLevelEntry[] = loadCustomLevels();
  private customProgress: CustomProgressMap = loadCustomProgress();

  constructor() {
    const canvasContainer = document.getElementById('canvas-container')!;
    const hudRoot = document.getElementById('hud-root')!;

    this.state = createGameState(this.currentLevel);

    this.renderer = new CubeRenderer(canvasContainer, this.sound, (opt: ValidMoveOption) => {
      this.executeMove(opt.stepDir, opt.useHop);
    });

    this.hud = new HudController(hudRoot, LEVELS, this.sound.isMuted(), {
      onSelectLevel: (id) => this.loadCampaignLevel(id),
      onPlayCustom: (entry) => this.loadCustomLevel(entry),
      onEditCustom: (entry) => this.openEditorWithLevel(entry.level, entry.id),
      onDuplicateCustom: (entry) => {
        const dup: CustomLevelEntry = {
          id: `custom-${Date.now()}`,
          updatedAt: Date.now(),
          level: {
            ...entry.level,
            title: `${entry.level.title} (Copy)`,
          },
        };
        this.customLevels = saveCustomLevel(dup);
        this.syncHud();
      },
      onDeleteCustom: (id) => {
        this.customLevels = deleteCustomLevel(id);
        if (this.activeCustomId === id) {
          this.loadCampaignLevel(1);
        } else {
          this.syncHud();
        }
      },
      onOpenEditor: () => this.openEditorWithLevel(),
      onReturnToEditor: () => this.returnToEditorFromTestPlay(),
      onUndo: () => this.undo(),
      onRestart: () => this.restart(),
      onToggleHop: () => this.toggleHop(),
      onToggleMute: () => {
        const muted = this.sound.toggleMute();
        this.hud.setMuted(muted);
      },
      onRecenterCamera: () => {
        this.renderer.focusCameraTowardNormal(this.state.player.normal, false);
      },
    });

    this.editor = new EditorController(hudRoot, {
      onStateChanged: (edState, renderConfig, snapCamera) => {
        this.state = edState;
        this.renderer.setEditorConfig(renderConfig);
        this.renderer.syncState(edState, snapCamera);
      },
      onTestPlay: (draftLevel) => {
        this.isTestPlay = true;
        this.activeCustomId = null;
        this.currentLevel = draftLevel;
        this.state = createGameState(draftLevel);
        this.undoStack = [];
        this.hud.setTestPlayMode(true);
        this.hud.setVisible(true);
        this.hud.hideWin();
        this.renderer.setEditorConfig(null);
        this.renderer.syncState(this.state, true);
        this.syncHud();
      },
      onExitEditor: () => {
        this.isTestPlay = false;
        this.hud.setTestPlayMode(false);
        this.hud.setVisible(true);
        this.renderer.setEditorConfig(null);
        this.restart();
      },
      onCustomSaved: () => {
        this.customLevels = loadCustomLevels();
      },
    });

    // Check URL ?level=... share parameter
    const sharedParam = new URLSearchParams(window.location.search).get('level');
    if (sharedParam) {
      try {
        const decoded = decodeLevelInput(sharedParam);
        this.currentLevel = decoded;
        this.activeCustomId = `shared-${Date.now()}`;
        this.state = createGameState(decoded);
      } catch {
        // Fallback to Level 1 if share code is invalid
      }
    }

    this.renderer.syncState(this.state, true);
    this.syncHud();
    this.bindKeyboard();
  }

  private openEditorWithLevel(level?: LevelDefinition, customId?: string): void {
    this.isTestPlay = false;
    this.hud.hideWin();
    this.hud.setTestPlayMode(false);
    this.hud.setVisible(false);
    this.editor.open(level, customId);
  }

  private returnToEditorFromTestPlay(): void {
    this.isTestPlay = false;
    this.hud.hideWin();
    this.hud.setTestPlayMode(false);
    this.hud.setVisible(false);
    this.editor.resumeFromTestPlay();
  }

  private loadCampaignLevel(levelId: number): void {
    const found = LEVELS.find((l) => l.id === levelId) ?? LEVELS[0]!;
    this.isTestPlay = false;
    this.activeCustomId = null;
    this.currentLevel = found;
    this.state = createGameState(found);
    this.undoStack = [];
    this.hud.setTestPlayMode(false);
    this.hud.hideWin();
    this.renderer.setEditorConfig(null);
    this.renderer.syncState(this.state, true);
    this.syncHud();
  }

  private loadCustomLevel(entry: CustomLevelEntry): void {
    this.isTestPlay = false;
    this.activeCustomId = entry.id;
    this.currentLevel = entry.level;
    this.state = createGameState(entry.level);
    this.undoStack = [];
    this.hud.setTestPlayMode(false);
    this.hud.hideWin();
    this.renderer.setEditorConfig(null);
    this.renderer.syncState(this.state, true);
    this.syncHud();
  }

  private restart(): void {
    this.state = createGameState(this.currentLevel);
    this.undoStack = [];
    this.hud.hideWin();
    this.renderer.syncState(this.state, true);
    this.syncHud();
  }

  private undo(): void {
    if (this.editor.isActive() || this.renderer.isBusy() || this.undoStack.length === 0) return;
    const prev = this.undoStack.pop()!;
    this.state = prev;
    this.hud.hideWin();
    this.renderer.syncState(this.state, false);
    this.syncHud();
  }

  private toggleHop(): void {
    if (
      this.editor.isActive() ||
      this.renderer.isBusy() ||
      this.state.won ||
      this.state.player.hopCharges <= 0
    ) {
      return;
    }
    this.state = toggleHopActive(this.state);
    this.renderer.syncState(this.state, false);
    this.syncHud();
  }

  private executeMove(stepDir: Vec3, useHop?: boolean): void {
    if (this.editor.isActive() || this.renderer.isBusy() || this.state.won) return;

    const prevState = this.state;
    const result = stepPlayer(prevState, stepDir, useHop);
    if (!result.moved) return;

    this.undoStack.push(prevState);
    this.state = result.state;
    this.syncHud();

    this.renderer.playTransition(prevState, result.state, result.events, () => {
      if (this.state.won) {
        if (!this.isTestPlay) {
          if (this.activeCustomId) {
            this.customProgress = saveCustomCompletion(
              this.activeCustomId,
              this.state.moves,
              this.currentLevel.par
            );
          } else {
            this.progress = saveLevelCompletion(
              this.currentLevel.id,
              this.state.moves,
              this.currentLevel.par
            );
          }
        }
        this.syncHud();
        this.hud.showWin(
          this.currentLevel,
          this.state.moves,
          this.isTestPlay || Boolean(this.activeCustomId)
        );
      }
    });
  }

  private syncHud(): void {
    this.hud.update(
      this.state,
      this.currentLevel,
      this.undoStack.length > 0,
      this.progress,
      this.customLevels,
      this.customProgress,
      this.activeCustomId
    );
  }

  private bindKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }
      if (this.editor.isActive()) return;

      const key = e.key.toLowerCase();

      if (key === 'z') {
        e.preventDefault();
        this.undo();
        return;
      }
      if (key === 'r') {
        e.preventDefault();
        this.restart();
        return;
      }
      if (key === ' ') {
        e.preventDefault();
        this.toggleHop();
        return;
      }

      let screenDir: 'up' | 'down' | 'left' | 'right' | null = null;
      if (key === 'w' || e.key === 'ArrowUp') screenDir = 'up';
      else if (key === 's' || e.key === 'ArrowDown') screenDir = 'down';
      else if (key === 'a' || e.key === 'ArrowLeft') screenDir = 'left';
      else if (key === 'd' || e.key === 'ArrowRight') screenDir = 'right';

      if (screenDir) {
        e.preventDefault();
        if (this.renderer.isBusy() || this.state.won) return;
        const stepDir = this.renderer.getCameraRelativeStepDir(
          screenDir,
          this.state.player.normal
        );
        this.executeMove(stepDir);
      }
    });
  }
}

new CubedApp();

