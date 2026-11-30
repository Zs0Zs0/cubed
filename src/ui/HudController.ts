import { CHAPTERS } from '../core';
import type { GameState, LevelDefinition } from '../core';
import {
  computeStars,
  type CustomLevelEntry,
  type CustomProgressMap,
  type ProgressMap,
} from './storage';

export interface HudCallbacks {
  onSelectLevel: (levelId: number) => void;
  onPlayCustom: (entry: CustomLevelEntry) => void;
  onEditCustom: (entry: CustomLevelEntry) => void;
  onDuplicateCustom: (entry: CustomLevelEntry) => void;
  onDeleteCustom: (id: string) => void;
  onOpenEditor: () => void;
  onReturnToEditor: () => void;
  onUndo: () => void;
  onRestart: () => void;
  onToggleHop: () => void;
  onToggleMute: () => void;
  onRecenterCamera: () => void;
}

export class HudController {
  private readonly root: HTMLElement;
  private readonly levels: readonly LevelDefinition[];
  private readonly callbacks: HudCallbacks;

  private shellEl!: HTMLElement;
  private levelTitleEl!: HTMLElement;
  private levelSubtitleEl!: HTMLElement;
  private movesValueEl!: HTMLElement;
  private parValueEl!: HTMLElement;
  private keysPillEl!: HTMLElement;
  private shieldPillEl!: HTMLElement;
  private cardsPillEl!: HTMLElement;
  private hopBtnEl!: HTMLButtonElement;
  private undoBtnEl!: HTMLButtonElement;
  private muteBtnEl!: HTMLButtonElement;
  private backToEditorBtnEl!: HTMLButtonElement;
  private openEditorBtnEl!: HTMLButtonElement;
  private hintBannerEl!: HTMLElement;
  private levelModalEl!: HTMLElement;
  private chapterTabsEl!: HTMLElement;
  private levelListEl!: HTMLElement;
  private winModalEl!: HTMLElement;
  private winStatsEl!: HTMLElement;
  private winStarsEl!: HTMLElement;
  private nextLevelBtnEl!: HTMLButtonElement;

  private isMuted = false;
  private showHint = true;
  private activeTab: number | 'custom' = 0;
  private isTestPlay = false;

  constructor(
    root: HTMLElement,
    levels: readonly LevelDefinition[],
    initialMuted: boolean,
    callbacks: HudCallbacks
  ) {
    this.root = root;
    this.levels = levels;
    this.isMuted = initialMuted;
    this.callbacks = callbacks;
    this.render();
  }

  public setVisible(visible: boolean): void {
    this.shellEl.classList.toggle('hidden', !visible);
  }

  public setTestPlayMode(isTestPlay: boolean): void {
    this.isTestPlay = isTestPlay;
    this.backToEditorBtnEl.classList.toggle('hidden', !isTestPlay);
    this.openEditorBtnEl.classList.toggle('hidden', isTestPlay);
  }

  private render(): void {
    this.root.innerHTML = `
      <div class="hud-shell" id="hud-shell">
        <header class="hud-top">
          <div class="brand-group">
            <div class="brand-logo">CUBED</div>
            <button type="button" class="level-pill" id="btn-levels" aria-label="Select level">
              <span class="level-title" id="hud-level-title">Level 1</span>
              <span class="pill-caret">▾</span>
            </button>
            <button type="button" class="action-btn compact hidden" id="btn-back-editor">← Back to Editor</button>
          </div>

          <div class="stats-group">
            <div class="stat-card">
              <span class="stat-label">MOVES</span>
              <span class="stat-val" id="hud-moves">0</span>
            </div>
            <div class="stat-card">
              <span class="stat-label">PAR</span>
              <span class="stat-val par" id="hud-par">0</span>
            </div>
            <button type="button" class="action-btn compact" id="btn-editor" title="Open 3D Cube Editor">
              ✎ <span>Editor</span>
            </button>
            <button type="button" class="icon-btn" id="btn-mute" title="Toggle Sound" aria-label="Toggle Sound">
              ${this.isMuted ? '🔇' : '🔊'}
            </button>
          </div>
        </header>

        <div class="hud-subbar">
          <div class="subtitle-text" id="hud-subtitle"></div>
          <div class="buff-row">
            <div class="buff-pill keys hidden" id="hud-keys">🔑 0/0</div>
            <div class="buff-pill shield hidden" id="hud-shield">🛡 ×0</div>
            <div class="buff-pill cards hidden" id="hud-cards"></div>
            <button type="button" class="buff-pill hop hidden" id="btn-hop" title="Toggle Hop Boost (Space)">
              ⚡ Hop Boost
            </button>
          </div>
        </div>

        <div class="hint-banner" id="hud-hint"></div>

        <footer class="hud-bottom">
          <div class="action-row">
            <button type="button" class="action-btn" id="btn-undo" title="Undo (Z)">
              ↶ <span>Undo</span>
            </button>
            <button type="button" class="action-btn" id="btn-restart" title="Restart (R)">
              ⟳ <span>Restart</span>
            </button>
            <button type="button" class="action-btn" id="btn-camera" title="Focus Camera">
              ◎ <span>Focus</span>
            </button>
            <button type="button" class="action-btn ghost" id="btn-hint-toggle" title="Toggle Hint">
              ? <span>Hint</span>
            </button>
          </div>
          <div class="controls-hint">
            Tap glowing tiles or use <b>WASD / Arrows</b> • Drag to orbit • <b>Space</b> Hop • <b>Z</b> Undo • <b>R</b> Restart
          </div>
        </footer>

        <div class="modal-backdrop hidden" id="modal-levels">
          <div class="modal-card modal-levels-card">
            <div class="modal-header">
              <h2>Select Level</h2>
              <button type="button" class="close-btn" id="btn-close-levels">✕</button>
            </div>
            <div class="chapter-tabs" id="chapter-tabs"></div>
            <div class="level-grid" id="level-grid"></div>
          </div>
        </div>

        <div class="modal-backdrop hidden" id="modal-win">
          <div class="modal-card win-card">
            <div class="win-badge">LEVEL CLEARED</div>
            <div class="win-stars" id="win-stars">★★★</div>
            <div class="win-stats" id="win-stats"></div>
            <div class="win-actions">
              <button type="button" class="action-btn" id="btn-win-replay">⟳ Replay</button>
              <button type="button" class="action-btn primary" id="btn-win-next">Next Level →</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.shellEl = this.root.querySelector('#hud-shell')!;
    this.levelTitleEl = this.root.querySelector('#hud-level-title')!;
    this.levelSubtitleEl = this.root.querySelector('#hud-subtitle')!;
    this.movesValueEl = this.root.querySelector('#hud-moves')!;
    this.parValueEl = this.root.querySelector('#hud-par')!;
    this.keysPillEl = this.root.querySelector('#hud-keys')!;
    this.shieldPillEl = this.root.querySelector('#hud-shield')!;
    this.cardsPillEl = this.root.querySelector('#hud-cards')!;
    this.hopBtnEl = this.root.querySelector('#btn-hop')!;
    this.undoBtnEl = this.root.querySelector('#btn-undo')!;
    this.muteBtnEl = this.root.querySelector('#btn-mute')!;
    this.backToEditorBtnEl = this.root.querySelector('#btn-back-editor')!;
    this.openEditorBtnEl = this.root.querySelector('#btn-editor')!;
    this.hintBannerEl = this.root.querySelector('#hud-hint')!;
    this.levelModalEl = this.root.querySelector('#modal-levels')!;
    this.chapterTabsEl = this.root.querySelector('#chapter-tabs')!;
    this.levelListEl = this.root.querySelector('#level-grid')!;
    this.winModalEl = this.root.querySelector('#modal-win')!;
    this.winStatsEl = this.root.querySelector('#win-stats')!;
    this.winStarsEl = this.root.querySelector('#win-stars')!;
    this.nextLevelBtnEl = this.root.querySelector('#btn-win-next')!;

    this.root.querySelector('#btn-levels')!.addEventListener('click', () => {
      this.levelModalEl.classList.remove('hidden');
    });
    this.root.querySelector('#btn-close-levels')!.addEventListener('click', () => {
      this.levelModalEl.classList.add('hidden');
    });
    this.levelModalEl.addEventListener('click', (e) => {
      if (e.target === this.levelModalEl) {
        this.levelModalEl.classList.add('hidden');
      }
    });

    this.openEditorBtnEl.addEventListener('click', () => this.callbacks.onOpenEditor());
    this.backToEditorBtnEl.addEventListener('click', () => this.callbacks.onReturnToEditor());
    this.undoBtnEl.addEventListener('click', () => this.callbacks.onUndo());
    this.root.querySelector('#btn-restart')!.addEventListener('click', () => this.callbacks.onRestart());
    this.root.querySelector('#btn-camera')!.addEventListener('click', () => this.callbacks.onRecenterCamera());
    this.hopBtnEl.addEventListener('click', () => this.callbacks.onToggleHop());
    this.muteBtnEl.addEventListener('click', () => this.callbacks.onToggleMute());

    this.root.querySelector('#btn-hint-toggle')!.addEventListener('click', () => {
      this.showHint = !this.showHint;
      this.hintBannerEl.classList.toggle('hidden', !this.showHint);
    });

    this.root.querySelector('#btn-win-replay')!.addEventListener('click', () => {
      this.winModalEl.classList.add('hidden');
      this.callbacks.onRestart();
    });
    this.nextLevelBtnEl.addEventListener('click', () => {
      this.winModalEl.classList.add('hidden');
      if (this.isTestPlay) {
        this.callbacks.onReturnToEditor();
        return;
      }
      const nextId = Number(this.nextLevelBtnEl.dataset['nextId'] ?? '1');
      this.callbacks.onSelectLevel(nextId);
    });
  }

  public update(
    state: GameState,
    level: LevelDefinition,
    canUndo: boolean,
    progress: ProgressMap,
    customLevels: readonly CustomLevelEntry[] = [],
    customProgress: CustomProgressMap = {},
    activeCustomId?: string | null
  ): void {
    const size = level.cubeSize ?? 3;
    this.levelTitleEl.textContent = activeCustomId
      ? `${level.title} (${size}×${size})`
      : `${level.id}. ${level.title} (${size}×${size})`;
    this.levelSubtitleEl.textContent = level.subtitle;
    this.movesValueEl.textContent = String(state.moves);
    this.parValueEl.textContent = String(level.par);
    this.undoBtnEl.disabled = !canUndo;

    this.hintBannerEl.textContent = level.hint;
    this.hintBannerEl.classList.toggle('hidden', !this.showHint || !level.hint);

    if (state.totalKeys > 0) {
      this.keysPillEl.classList.remove('hidden');
      const unlocked = state.player.keysCollected >= state.totalKeys;
      this.keysPillEl.textContent = unlocked
        ? `🔑 ${state.player.keysCollected}/${state.totalKeys} Unlocked`
        : `🔑 ${state.player.keysCollected}/${state.totalKeys}`;
      this.keysPillEl.classList.toggle('unlocked', unlocked);
    } else {
      this.keysPillEl.classList.add('hidden');
    }

    if (state.player.shieldCharges > 0) {
      this.shieldPillEl.classList.remove('hidden');
      this.shieldPillEl.textContent = `🛡 Shield ×${state.player.shieldCharges}`;
    } else {
      this.shieldPillEl.classList.add('hidden');
    }

    if (state.player.keycards.length > 0) {
      this.cardsPillEl.classList.remove('hidden');
      this.cardsPillEl.textContent = `🪪 ${state.player.keycards.map((c) => c.toUpperCase()).join(' · ')}`;
    } else {
      this.cardsPillEl.classList.add('hidden');
    }

    if (state.player.hopCharges > 0) {
      this.hopBtnEl.classList.remove('hidden');
      this.hopBtnEl.classList.toggle('active', state.player.hopActive);
      this.hopBtnEl.textContent = state.player.hopActive
        ? `⚡ HOP READY (×${state.player.hopCharges}) — Tap purple tile`
        : `⚡ Hop Boost ×${state.player.hopCharges} (Space)`;
    } else {
      this.hopBtnEl.classList.add('hidden');
      this.hopBtnEl.classList.remove('active');
    }

    this.renderLevelModal(state.levelId, progress, customLevels, customProgress, activeCustomId);
  }

  private renderLevelModal(
    activeLevelId: number,
    progress: ProgressMap,
    customLevels: readonly CustomLevelEntry[],
    customProgress: CustomProgressMap,
    activeCustomId?: string | null
  ): void {
    this.chapterTabsEl.innerHTML = '';

    for (const ch of CHAPTERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `ch-tab ${this.activeTab === ch.id ? 'active' : ''}`;
      btn.textContent = `Ch.${ch.id}`;
      btn.title = `${ch.name} (${ch.sizeRange})`;
      btn.addEventListener('click', () => {
        this.activeTab = ch.id;
        this.renderLevelModal(activeLevelId, progress, customLevels, customProgress, activeCustomId);
      });
      this.chapterTabsEl.appendChild(btn);
    }

    const customTab = document.createElement('button');
    customTab.type = 'button';
    customTab.className = `ch-tab ${this.activeTab === 'custom' ? 'active' : ''}`;
    customTab.textContent = `Custom (${customLevels.length})`;
    customTab.addEventListener('click', () => {
      this.activeTab = 'custom';
      this.renderLevelModal(activeLevelId, progress, customLevels, customProgress, activeCustomId);
    });
    this.chapterTabsEl.appendChild(customTab);

    this.levelListEl.innerHTML = '';

    if (this.activeTab === 'custom') {
      const createBtn = document.createElement('button');
      createBtn.type = 'button';
      createBtn.className = 'level-card create-custom';
      createBtn.innerHTML = `
        <div class="lc-title">+ Create New Cube</div>
        <div class="lc-meta">Open 3D Cube Editor (2×2 to 10×10)</div>
      `;
      createBtn.addEventListener('click', () => {
        this.levelModalEl.classList.add('hidden');
        this.callbacks.onOpenEditor();
      });
      this.levelListEl.appendChild(createBtn);

      for (const entry of customLevels) {
        const p = customProgress[entry.id];
        const starsStr = p ? '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars) : '☆☆☆';
        const size = entry.level.cubeSize ?? 3;
        const card = document.createElement('div');
        card.className = `level-card custom-item ${activeCustomId === entry.id ? 'current' : ''} ${p ? 'completed' : ''}`;
        card.innerHTML = `
          <div class="lc-top">
            <span class="lc-num">${size}×${size} CUSTOM</span>
            <span class="lc-stars">${starsStr}</span>
          </div>
          <div class="lc-title">${entry.level.title}</div>
          <div class="lc-meta">Par ${entry.level.par}${p ? ` • Best ${p.bestMoves}` : ''}</div>
          <div class="lc-actions">
            <button type="button" class="ed-chip-btn active" data-act="play">▶ Play</button>
            <button type="button" class="ed-chip-btn" data-act="edit">✎ Edit</button>
            <button type="button" class="ed-chip-btn" data-act="dup">❐ Dup</button>
            <button type="button" class="ed-chip-btn" data-act="del">🗑</button>
          </div>
        `;
        card.querySelector('[data-act="play"]')!.addEventListener('click', () => {
          this.levelModalEl.classList.add('hidden');
          this.winModalEl.classList.add('hidden');
          this.callbacks.onPlayCustom(entry);
        });
        card.querySelector('[data-act="edit"]')!.addEventListener('click', () => {
          this.levelModalEl.classList.add('hidden');
          this.winModalEl.classList.add('hidden');
          this.callbacks.onEditCustom(entry);
        });
        card.querySelector('[data-act="dup"]')!.addEventListener('click', () => {
          this.callbacks.onDuplicateCustom(entry);
        });
        card.querySelector('[data-act="del"]')!.addEventListener('click', () => {
          this.callbacks.onDeleteCustom(entry.id);
        });
        this.levelListEl.appendChild(card);
      }
      return;
    }

    const chMeta = CHAPTERS.find((c) => c.id === this.activeTab);
    if (chMeta) {
      const hdr = document.createElement('div');
      hdr.className = 'chapter-banner';
      hdr.innerHTML = `<b>${chMeta.name}</b> — ${chMeta.subtitle} (${chMeta.sizeRange})`;
      this.levelListEl.appendChild(hdr);
    }

    const filtered = this.levels.filter((l) => (l.chapter ?? 0) === this.activeTab);
    for (const lvl of filtered) {
      const p = progress[lvl.id];
      const starsStr = p ? '★'.repeat(p.stars) + '☆'.repeat(3 - p.stars) : '☆☆☆';
      const size = lvl.cubeSize ?? 3;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-card ${!activeCustomId && lvl.id === activeLevelId ? 'current' : ''} ${p ? 'completed' : ''}`;
      btn.innerHTML = `
        <div class="lc-top">
          <span class="lc-num">LEVEL ${lvl.id} • ${size}×${size}</span>
          <span class="lc-stars">${starsStr}</span>
        </div>
        <div class="lc-title">${lvl.title}</div>
        <div class="lc-meta">Par ${lvl.par}${p ? ` • Best ${p.bestMoves}` : ''}</div>
      `;
      btn.addEventListener('click', () => {
        this.levelModalEl.classList.add('hidden');
        this.winModalEl.classList.add('hidden');
        this.callbacks.onSelectLevel(lvl.id);
      });
      this.levelListEl.appendChild(btn);
    }
  }

  public setMuted(muted: boolean): void {
    this.isMuted = muted;
    this.muteBtnEl.textContent = muted ? '🔇' : '🔊';
  }

  public showWin(level: LevelDefinition, moves: number, isCustomOrTestPlay = false): void {
    const stars = computeStars(moves, level.par);
    this.winStarsEl.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
    this.winStatsEl.innerHTML = `
      <strong>${level.title}</strong> completed in <b>${moves}</b> moves (Par ${level.par}).
    `;
    if (this.isTestPlay) {
      this.nextLevelBtnEl.textContent = '← Return to Editor';
    } else if (isCustomOrTestPlay) {
      this.nextLevelBtnEl.textContent = 'Play Campaign Level 1 →';
      this.nextLevelBtnEl.dataset['nextId'] = '1';
    } else {
      const nextLevel = this.levels.find((l) => l.id === level.id + 1);
      if (nextLevel) {
        this.nextLevelBtnEl.textContent = `Level ${nextLevel.id}: ${nextLevel.title} →`;
        this.nextLevelBtnEl.dataset['nextId'] = String(nextLevel.id);
      } else {
        this.nextLevelBtnEl.textContent = 'Play Again from Level 1 →';
        this.nextLevelBtnEl.dataset['nextId'] = '1';
      }
    }
    this.winModalEl.classList.remove('hidden');
  }

  public hideWin(): void {
    this.winModalEl.classList.add('hidden');
  }
}

