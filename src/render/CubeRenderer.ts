import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getCoord,
  getTangentDirs,
  getValidMoves,
  isBridgeActive,
  tileKey,
} from '../core';
import type {
  Axis,
  GameEvent,
  GameState,
  KeycardColor,
  Mat3,
  TileState,
  ValidMoveOption,
  Vec3,
} from '../core';
import type { SoundSynth } from '../audio/synth';

const CUBIE_PITCH = 1.06;
const CUBIE_SIZE = 0.98;
const TILE_SURFACE_OFFSET = 0.502;
const PLAYER_HOVER_HEIGHT = 0.24;

export interface EditorRenderConfig {
  enabled: boolean;
  dragPaint?: boolean;
  start: { pos: Vec3; normal: Vec3; forward: Vec3 };
  highlightLinkId?: string;
  highlightPairId?: string;
  slicePreview?: { axis: Axis; layer: number };
  onTileClick: (pos: Vec3, normal: Vec3, isRightClick: boolean) => void;
  onTileHover?: (pos: Vec3, normal: Vec3) => void;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface HighlightEntry {
  hitMesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
  option: ValidMoveOption;
}

interface EditorHitEntry {
  hitMesh: THREE.Mesh;
  pos: Vec3;
  normal: Vec3;
}

type ActiveAnimation =
  | {
      kind: 'move';
      elapsed: number;
      duration: number;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      fromQuat: THREE.Quaternion;
      toQuat: THREE.Quaternion;
      fromNormal: THREE.Vector3;
      toNormal: THREE.Vector3;
      hopped: boolean;
      wrapped: boolean;
      crateMesh?: THREE.Object3D;
      crateFromPos?: THREE.Vector3;
      crateToPos?: THREE.Vector3;
      crateFromNormal?: THREE.Vector3;
      crateToNormal?: THREE.Vector3;
      crateFilledVoid?: boolean;
      onMid?: () => void;
      midFired?: boolean;
      onComplete: () => void;
    }
  | {
      kind: 'icePath';
      elapsed: number;
      duration: number;
      waypoints: Array<{ pos: THREE.Vector3; quat: THREE.Quaternion }>;
      onComplete: () => void;
    }
  | {
      kind: 'teleport';
      elapsed: number;
      duration: number;
      fromPos: THREE.Vector3;
      toPos: THREE.Vector3;
      toQuat: THREE.Quaternion;
      swapped: boolean;
      onComplete: () => void;
    }
  | {
      kind: 'sliceRotate';
      elapsed: number;
      duration: number;
      axis: 'x' | 'y' | 'z';
      targetAngle: number;
      pivot: THREE.Group;
      cubieGroups: THREE.Group[];
      playerRode: boolean;
      ridingCrates: THREE.Object3D[];
      onComplete: () => void;
    };

function toThreeVec3(v: Vec3): THREE.Vector3 {
  return new THREE.Vector3(v.x, v.y, v.z);
}

function cubieWorldPos(pos: Vec3, cubeSize: number): THREE.Vector3 {
  const half = (cubeSize - 1) / 2;
  return new THREE.Vector3(
    (pos.x - half) * CUBIE_PITCH,
    (pos.y - half) * CUBIE_PITCH,
    (pos.z - half) * CUBIE_PITCH
  );
}

function surfaceWorldPos(
  pos: Vec3,
  normal: Vec3,
  cubeSize: number,
  extraHeight = 0
): THREE.Vector3 {
  const half = (cubeSize - 1) / 2;
  return new THREE.Vector3(
    (pos.x - half) * CUBIE_PITCH + normal.x * (TILE_SURFACE_OFFSET + extraHeight),
    (pos.y - half) * CUBIE_PITCH + normal.y * (TILE_SURFACE_OFFSET + extraHeight),
    (pos.z - half) * CUBIE_PITCH + normal.z * (TILE_SURFACE_OFFSET + extraHeight)
  );
}

function keycardHex(color: KeycardColor | undefined): number {
  if (color === 'red') return 0xf43f5e;
  if (color === 'gold') return 0xfbbf24;
  return 0x22d3ee;
}

/**
 * Transform a world vector into cubie local coordinates via transpose(mat).
 */
function worldToLocalVec3(v: Vec3, mat: Mat3): THREE.Vector3 {
  return new THREE.Vector3(
    mat[0] * v.x + mat[3] * v.y + mat[6] * v.z,
    mat[1] * v.x + mat[4] * v.y + mat[7] * v.z,
    mat[2] * v.x + mat[5] * v.y + mat[8] * v.z
  );
}

function orientationFromNormalAndForward(normal: Vec3, forward: Vec3): THREE.Quaternion {
  const up = toThreeVec3(normal).normalize();
  const fwd = toThreeVec3(forward).normalize();
  const right = new THREE.Vector3().crossVectors(up, fwd).normalize();
  const mat = new THREE.Matrix4().makeBasis(right, up, fwd);
  return new THREE.Quaternion().setFromRotationMatrix(mat);
}

export class CubeRenderer {
  private readonly container: HTMLElement;
  private readonly sound: SoundSynth;
  private readonly onTileMoveSelected: (option: ValidMoveOption) => void;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly cubeRoot: THREE.Group;
  private coreMesh: THREE.Mesh;
  private readonly cubieGroups = new Map<string, THREE.Group>();
  private readonly tileGroups = new Map<string, THREE.Group>();
  private readonly cratesGroup: THREE.Group;
  private readonly crateMeshes = new Map<string, THREE.Group>();
  private readonly beamsGroup: THREE.Group;
  private readonly highlightsGroup: THREE.Group;
  private readonly editorOverlayGroup: THREE.Group;
  private readonly editorHitGroup: THREE.Group;
  private readonly particlesGroup: THREE.Group;

  private readonly playerGroup: THREE.Group;
  private readonly playerCoreMat: THREE.MeshStandardMaterial;
  private readonly playerRingMesh: THREE.Mesh;
  private readonly playerLight: THREE.PointLight;
  private readonly playerShieldBubble: THREE.Mesh;

  private readonly animatedMeshes: Array<{ mesh: THREE.Object3D; mode: 'spin' | 'bob' | 'pulse'; phase: number }> = [];
  private highlightEntries: HighlightEntry[] = [];
  private editorHitEntries: EditorHitEntry[] = [];
  private particles: Particle[] = [];
  private animQueue: Array<() => void> = [];
  private activeAnim: ActiveAnimation | null = null;

  private currentState: GameState | null = null;
  private currentCubeSize = 3;
  private editorConfig: EditorRenderConfig | null = null;
  private hoveredEditorKey: string | null = null;
  private editorHoverRing: THREE.Mesh | null = null;
  private isDragPainting = false;
  private lastDragPaintKey: string | null = null;

  private rafId = 0;
  private lastTime = 0;
  private clockTime = 0;

  // Spherical orbit state
  private yaw = 0.68;
  private pitch = 0.62;
  private distance = 7.5;
  private targetYaw = 0.68;
  private targetPitch = 0.62;
  private targetDistance = 7.5;
  private minDistance = 5.0;
  private maxDistance = 13.6;

  // Pointer & touch interaction
  private activePointers = new Map<number, { x: number; y: number }>();
  private dragPointerId: number | null = null;
  private dragButton = 0;
  private dragStart = { x: 0, y: 0 };
  private dragLast = { x: 0, y: 0 };
  private dragDistance = 0;
  private pinchStartDist = 0;
  private pinchStartZoom = 7.5;
  private readonly raycaster = new THREE.Raycaster();

  // Shared geometries & cached materials for smooth 10x10 performance
  private readonly cubieGeo: RoundedBoxGeometry;
  private readonly cubieMat: THREE.MeshStandardMaterial;
  private readonly tilePlateGeo: THREE.BoxGeometry;
  private readonly pillarGeo: RoundedBoxGeometry;
  private readonly pillarCapGeo: THREE.BoxGeometry;
  private readonly crateGeo: RoundedBoxGeometry;
  private readonly crateFrameGeo: THREE.BoxGeometry;
  private readonly hitPlaneGeo: THREE.PlaneGeometry;
  private readonly ringHitGeo: THREE.RingGeometry;
  private readonly matCache = new Map<string, THREE.Material>();

  constructor(
    container: HTMLElement,
    sound: SoundSynth,
    onTileMoveSelected: (option: ValidMoveOption) => void
  ) {
    this.container = container;
    this.sound = sound;
    this.onTileMoveSelected = onTileMoveSelected;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x090d16, 0.024);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);
    this.updateCameraTransform();

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    container.appendChild(this.renderer.domElement);

    const ambient = new THREE.HemisphereLight(0xc7dcff, 0x23304f, 1.55);
    this.scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.75);
    keyLight.position.set(8, 12, 10);
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-9, -6, -8);
    this.scene.add(rimLight);

    const warmRim = new THREE.DirectionalLight(0xc084fc, 0.75);
    warmRim.position.set(6, -9, 6);
    this.scene.add(warmRim);

    this.buildStarfield();

    this.cubeRoot = new THREE.Group();
    this.scene.add(this.cubeRoot);

    const coreGeo = new THREE.SphereGeometry(0.42 * 3 * CUBIE_PITCH, 24, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x090c14,
      roughness: 0.4,
      metalness: 0.7,
    });
    this.coreMesh = new THREE.Mesh(coreGeo, coreMat);
    this.cubeRoot.add(this.coreMesh);

    this.cratesGroup = new THREE.Group();
    this.cubeRoot.add(this.cratesGroup);

    this.beamsGroup = new THREE.Group();
    this.cubeRoot.add(this.beamsGroup);

    this.highlightsGroup = new THREE.Group();
    this.cubeRoot.add(this.highlightsGroup);

    this.editorOverlayGroup = new THREE.Group();
    this.cubeRoot.add(this.editorOverlayGroup);

    this.editorHitGroup = new THREE.Group();
    this.cubeRoot.add(this.editorHitGroup);

    this.particlesGroup = new THREE.Group();
    this.scene.add(this.particlesGroup);

    this.cubieGeo = new RoundedBoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE, 2, 0.08);
    this.cubieMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.35,
      metalness: 0.55,
    });
    this.tilePlateGeo = new THREE.BoxGeometry(0.84, 0.04, 0.84);
    this.pillarGeo = new RoundedBoxGeometry(0.66, 0.56, 0.66, 2, 0.06);
    this.pillarCapGeo = new THREE.BoxGeometry(0.46, 0.04, 0.46);
    this.crateGeo = new RoundedBoxGeometry(0.68, 0.58, 0.68, 2, 0.06);
    this.crateFrameGeo = new THREE.BoxGeometry(0.72, 0.1, 0.72);
    this.hitPlaneGeo = new THREE.PlaneGeometry(0.92, 0.92);
    this.hitPlaneGeo.rotateX(-Math.PI / 2);
    this.ringHitGeo = new THREE.RingGeometry(0.28, 0.38, 4);
    this.ringHitGeo.rotateZ(Math.PI / 4);
    this.ringHitGeo.rotateX(-Math.PI / 2);

    this.playerGroup = new THREE.Group();
    const { coreMat: pCoreMat, ringMesh, shieldBubble } = this.buildPlayerMesh();
    this.playerCoreMat = pCoreMat;
    this.playerRingMesh = ringMesh;
    this.playerShieldBubble = shieldBubble;
    this.playerLight = new THREE.PointLight(0x38bdf8, 1.4, 3.2);
    this.playerGroup.add(this.playerLight);
    this.cubeRoot.add(this.playerGroup);

    this.bindEvents();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private getCachedMaterial<T extends THREE.Material>(key: string, factory: () => T): T {
    const existing = this.matCache.get(key);
    if (existing) return existing as T;
    const mat = factory();
    this.matCache.set(key, mat);
    return mat;
  }

  private buildStarfield(): void {
    const count = 480;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 34 + Math.random() * 44;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.14,
      transparent: true,
      opacity: 0.55,
    });
    this.scene.add(new THREE.Points(geo, mat));
  }

  private buildPlayerMesh(): {
    coreMat: THREE.MeshStandardMaterial;
    ringMesh: THREE.Mesh;
    shieldBubble: THREE.Mesh;
  } {
    const coreGeo = new THREE.SphereGeometry(0.21, 24, 24);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.4,
      roughness: 0.15,
      metalness: 0.3,
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    this.playerGroup.add(core);

    const ringGeo = new THREE.TorusGeometry(0.26, 0.032, 12, 32);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.8,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.playerGroup.add(ringMesh);

    const visorGeo = new THREE.ConeGeometry(0.085, 0.16, 4);
    visorGeo.rotateX(Math.PI / 2);
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x7dd3fc,
      emissiveIntensity: 1.2,
      roughness: 0.2,
    });
    const visor = new THREE.Mesh(visorGeo, visorMat);
    visor.position.set(0, 0.02, 0.25);
    this.playerGroup.add(visor);

    const shieldGeo = new THREE.IcosahedronGeometry(0.34, 1);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
    shieldBubble.visible = false;
    this.playerGroup.add(shieldBubble);

    return { coreMat, ringMesh, shieldBubble };
  }

  private configureScaleForCubeSize(cubeSize: number, snapDistance: boolean): void {
    const sizeChanged = cubeSize !== this.currentCubeSize;
    this.currentCubeSize = cubeSize;

    const defaultDist = 2.1 * cubeSize + 1.2;
    this.minDistance = 1.4 * cubeSize + 0.8;
    this.maxDistance = 3.2 * cubeSize + 4.0;
    this.scene.fog = new THREE.FogExp2(0x090d16, 0.08 / (cubeSize + 1));

    if (sizeChanged) {
      this.coreMesh.geometry.dispose();
      this.coreMesh.geometry = new THREE.SphereGeometry(
        0.42 * cubeSize * CUBIE_PITCH,
        24,
        24
      );
      // Clear cubie groups when cube dimension changes
      for (const g of this.cubieGroups.values()) {
        g.parent?.remove(g);
      }
      this.cubieGroups.clear();
    }

    if (snapDistance || sizeChanged) {
      this.targetDistance = defaultDist;
      this.distance = defaultDist;
      this.updateCameraTransform();
    } else {
      this.targetDistance = THREE.MathUtils.clamp(
        this.targetDistance,
        this.minDistance,
        this.maxDistance
      );
    }
  }

  public setEditorConfig(config: EditorRenderConfig | null): void {
    this.editorConfig = config;
    if (!config || !config.enabled) {
      this.hoveredEditorKey = null;
    }
    if (this.currentState) {
      this.syncState(this.currentState, false);
    }
  }

  public isBusy(): boolean {
    return this.activeAnim !== null || this.animQueue.length > 0;
  }

  /**
   * Immediately synchronizes the entire 3D scene to a deterministic GameState.
   * Used on level load, Undo, Restart, and at the end of animations.
   */
  public syncState(state: GameState, snapCameraToPlayer = false): void {
    this.activeAnim = null;
    this.animQueue = [];
    this.currentState = state;
    this.animatedMeshes.length = 0;

    const cubeSize = state.cubeSize;
    this.configureScaleForCubeSize(cubeSize, snapCameraToPlayer);

    // Ensure outer-shell cubie groups exist and match state.cubies
    const activeIds = new Set<string>();
    for (const c of state.cubies) {
      activeIds.add(c.id);
      let group = this.cubieGroups.get(c.id);
      if (!group) {
        group = new THREE.Group();
        const body = new THREE.Mesh(this.cubieGeo, this.cubieMat);
        group.add(body);
        this.cubieGroups.set(c.id, group);
        this.cubeRoot.add(group);
      }
      if (group.parent !== this.cubeRoot) {
        this.cubeRoot.add(group);
      }
      group.position.copy(cubieWorldPos(c.pos, cubeSize));
      const m4 = new THREE.Matrix4().set(
        c.mat[0], c.mat[1], c.mat[2], 0,
        c.mat[3], c.mat[4], c.mat[5], 0,
        c.mat[6], c.mat[7], c.mat[8], 0,
        0, 0, 0, 1
      );
      group.quaternion.setFromRotationMatrix(m4);
      group.scale.setScalar(1);
    }

    for (const [id, g] of this.cubieGroups.entries()) {
      if (!activeIds.has(id)) {
        g.parent?.remove(g);
        this.cubieGroups.delete(id);
      }
    }

    // Clear previous tile visual attachments
    for (const tg of this.tileGroups.values()) {
      tg.parent?.remove(tg);
    }
    this.tileGroups.clear();

    const cubieByPos = new Map<string, (typeof state.cubies)[number]>();
    for (const c of state.cubies) {
      cubieByPos.set(`${c.pos.x},${c.pos.y},${c.pos.z}`, c);
    }

    for (const tile of state.tiles.values()) {
      const cubie = cubieByPos.get(`${tile.pos.x},${tile.pos.y},${tile.pos.z}`);
      if (!cubie) continue;
      const cubieGroup = this.cubieGroups.get(cubie.id);
      if (!cubieGroup) continue;

      const localNormal = worldToLocalVec3(tile.normal, cubie.mat).normalize();
      const localDir = tile.dir ? worldToLocalVec3(tile.dir, cubie.mat).normalize() : undefined;

      const tileGroup = this.buildTileVisual(tile, state, localNormal, localDir);
      tileGroup.position.copy(localNormal).multiplyScalar(TILE_SURFACE_OFFSET);

      const up = new THREE.Vector3(0, 1, 0);
      const q = new THREE.Quaternion().setFromUnitVectors(up, localNormal);
      tileGroup.quaternion.copy(q);

      cubieGroup.add(tileGroup);
      this.tileGroups.set(tileKey(tile.pos, tile.normal), tileGroup);
    }

    // Crates
    this.rebuildCrates(state);

    // Laser beams
    this.rebuildBeams(state);

    // Player vs Editor mode
    const inEditor = Boolean(this.editorConfig?.enabled);
    this.playerGroup.visible = !inEditor;
    if (!inEditor) {
      if (this.playerGroup.parent !== this.cubeRoot) {
        this.cubeRoot.add(this.playerGroup);
      }
      this.playerGroup.position.copy(
        surfaceWorldPos(state.player.pos, state.player.normal, cubeSize, PLAYER_HOVER_HEIGHT)
      );
      this.playerGroup.quaternion.copy(
        orientationFromNormalAndForward(state.player.normal, state.player.forward)
      );
      this.playerGroup.scale.setScalar(1);
      this.updatePlayerVisualState(state);
    }

    this.rebuildHighlights(state);
    this.rebuildEditorOverlays(state);

    if (snapCameraToPlayer) {
      this.focusCameraTowardNormal(
        inEditor ? this.editorConfig!.start.normal : state.player.normal,
        true
      );
    } else if (!inEditor) {
      this.ensurePlayerFaceVisible(state.player.normal);
    }
  }

  private updatePlayerVisualState(state: GameState): void {
    const hopActive = state.player.hopActive;
    if (hopActive) {
      this.playerCoreMat.color.setHex(0xc084fc);
      this.playerCoreMat.emissive.setHex(0x9333ea);
      this.playerLight.color.setHex(0xc084fc);
    } else {
      this.playerCoreMat.color.setHex(0x38bdf8);
      this.playerCoreMat.emissive.setHex(0x0284c7);
      this.playerLight.color.setHex(0x38bdf8);
    }
    this.playerShieldBubble.visible = state.player.shieldCharges > 0;
  }

  private rebuildCrates(state: GameState): void {
    while (this.cratesGroup.children.length > 0) {
      this.cratesGroup.remove(this.cratesGroup.children[0]!);
    }
    this.crateMeshes.clear();

    const bodyMat = this.getCachedMaterial('crate-body', () =>
      new THREE.MeshStandardMaterial({
        color: 0x475569,
        roughness: 0.35,
        metalness: 0.7,
      })
    );
    const frameMat = this.getCachedMaterial('crate-frame', () =>
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xd97706,
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.6,
      })
    );

    for (const crate of state.crates) {
      const cg = new THREE.Group();
      const body = new THREE.Mesh(this.crateGeo, bodyMat);
      const band = new THREE.Mesh(this.crateFrameGeo, frameMat);
      band.position.y = 0.04;
      cg.add(body, band);

      cg.position.copy(surfaceWorldPos(crate.pos, crate.normal, state.cubeSize, 0.3));
      cg.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        toThreeVec3(crate.normal)
      );
      this.cratesGroup.add(cg);
      this.crateMeshes.set(crate.id, cg);
    }
  }

  private rebuildBeams(state: GameState): void {
    while (this.beamsGroup.children.length > 0) {
      this.beamsGroup.remove(this.beamsGroup.children[0]!);
    }
    if (state.activeBeams.length === 0) return;

    const beamGeo = new THREE.CylinderGeometry(0.055, 0.055, CUBIE_PITCH, 8);
    beamGeo.rotateX(Math.PI / 2);
    const beamMat = this.getCachedMaterial('laser-beam', () =>
      new THREE.MeshBasicMaterial({
        color: 0xf43f5e,
        transparent: true,
        opacity: 0.88,
      })
    );
    const glowGeo = new THREE.CylinderGeometry(0.11, 0.11, CUBIE_PITCH, 8);
    glowGeo.rotateX(Math.PI / 2);
    const glowMat = this.getCachedMaterial('laser-glow', () =>
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.28,
      })
    );

    for (const seg of state.activeBeams) {
      const beam = new THREE.Mesh(beamGeo, beamMat);
      const glow = new THREE.Mesh(glowGeo, glowMat);
      const p = surfaceWorldPos(seg.pos, seg.normal, state.cubeSize, 0.18);
      const q = orientationFromNormalAndForward(seg.normal, seg.dir);
      beam.position.copy(p);
      beam.quaternion.copy(q);
      glow.position.copy(p);
      glow.quaternion.copy(q);
      this.beamsGroup.add(beam, glow);
    }
  }

  private buildTileVisual(
    tile: TileState,
    state: GameState,
    localNormal: THREE.Vector3,
    localDir?: THREE.Vector3
  ): THREE.Group {
    const g = new THREE.Group();
    const { type } = tile;

    if (type === 'void') {
      const rimGeo = new THREE.RingGeometry(0.24, 0.42, 4);
      rimGeo.rotateZ(Math.PI / 4);
      rimGeo.rotateX(-Math.PI / 2);
      const rimMat = this.getCachedMaterial('void-rim', () =>
        new THREE.MeshStandardMaterial({
          color: 0x0f172a,
          emissive: 0x991b1b,
          emissiveIntensity: 0.45,
          side: THREE.DoubleSide,
        })
      );
      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.y = -0.005;
      g.add(rim);
      return g;
    }

    if (type === 'bridge') {
      const active = isBridgeActive(tile, state.heldLinks, state.poweredLinks);
      if (!active) {
        const wireMat = this.getCachedMaterial('bridge-retracted', () =>
          new THREE.MeshBasicMaterial({
            color: 0x22d3ee,
            wireframe: true,
            transparent: true,
            opacity: 0.35,
          })
        );
        const frame = new THREE.Mesh(this.tilePlateGeo, wireMat);
        g.add(frame);
        return g;
      }
      const activeMat = this.getCachedMaterial('bridge-active', () =>
        new THREE.MeshStandardMaterial({
          color: 0x0e7490,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.65,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      const plate = new THREE.Mesh(this.tilePlateGeo, activeMat);
      g.add(plate);
      const barMat = this.getCachedMaterial('bridge-bar', () =>
        new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.2,
        })
      );
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.1), barMat);
      b1.position.set(0, 0.025, -0.2);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.025, 0.1), barMat);
      b2.position.set(0, 0.025, 0.2);
      g.add(b1, b2);
      return g;
    }

    let plateKey = `plate-${type}`;
    let plateColor = 0x1e293b;
    let emissive = 0x000000;
    let emissiveIntensity = 0;
    let opacity = 1;
    let transparent = false;
    let roughness = 0.42;

    if (type === 'fragile') {
      plateColor = 0x67e8f9;
      emissive = 0x0891b2;
      emissiveIntensity = 0.45;
      opacity = 0.72;
      transparent = true;
      roughness = 0.1;
    } else if (type === 'reinforced') {
      plateColor = 0x14b8a6;
      emissive = 0x0d9488;
      emissiveIntensity = 0.42;
      opacity = 0.86;
      transparent = true;
      roughness = 0.12;
    } else if (type === 'ice') {
      plateColor = 0x93c5fd;
      emissive = 0x2563eb;
      emissiveIntensity = 0.38;
      roughness = 0.08;
    } else if (type === 'conveyor') {
      plateColor = 0x292524;
      emissive = 0xd97706;
      emissiveIntensity = 0.25;
    } else if (type === 'spring') {
      plateColor = 0x2e1065;
      emissive = 0xa855f7;
      emissiveIntensity = 0.4;
    } else if (type === 'switch') {
      plateColor = 0x14532d;
      emissive = tile.mode === 'hold' ? 0xfacc15 : 0x22c55e;
      emissiveIntensity = 0.35;
      plateKey = `plate-switch-${tile.mode ?? 'toggle'}`;
    } else if (type === 'oneWay') {
      plateColor = 0x172554;
      emissive = 0x1d4ed8;
      emissiveIntensity = 0.25;
    } else if (type === 'rotator' && tile.rotation) {
      const axisColors = { x: 0xfb7185, y: 0x34d399, z: 0x60a5fa } as const;
      plateColor = 0x162032;
      emissive = axisColors[tile.rotation.axis];
      emissiveIntensity = 0.35;
      plateKey = `plate-rot-${tile.rotation.axis}`;
    } else if (type === 'teleporter') {
      const portalColor = tile.pairId === 'B' || tile.pairId === 'N' ? 0xe879f9 : 0x22d3ee;
      plateColor = 0x101c33;
      emissive = portalColor;
      emissiveIntensity = 0.35;
      plateKey = `plate-tp-${portalColor}`;
    } else if (type === 'detonator') {
      plateColor = 0x2d1810;
      emissive = 0xf97316;
      emissiveIntensity = 0.35;
    } else if (type === 'emitter') {
      plateColor = 0x3b0a18;
      emissive = 0xe11d48;
      emissiveIntensity = 0.4;
    } else if (type === 'receiver') {
      const powered = tile.linkId ? state.poweredLinks.has(tile.linkId) : false;
      plateColor = powered ? 0x064e3b : 0x1e293b;
      emissive = powered ? 0x10b981 : 0xf43f5e;
      emissiveIntensity = powered ? 0.65 : 0.25;
      plateKey = `plate-recv-${powered ? 1 : 0}`;
    } else if (type === 'gate') {
      const open = tile.color ? state.player.keycards.includes(tile.color) : false;
      plateColor = 0x1e293b;
      emissive = keycardHex(tile.color);
      emissiveIntensity = open ? 0.15 : 0.45;
      plateKey = `plate-gate-${tile.color ?? 'cyan'}-${open ? 1 : 0}`;
    } else if (type === 'exit') {
      const unlocked = state.player.keysCollected >= state.totalKeys;
      plateColor = unlocked ? 0x064e3b : 0x451a03;
      emissive = unlocked ? 0x10b981 : 0xf59e0b;
      emissiveIntensity = 0.55;
      plateKey = `plate-exit-${unlocked ? 1 : 0}`;
    }

    const plateMat = this.getCachedMaterial(plateKey, () =>
      new THREE.MeshStandardMaterial({
        color: plateColor,
        emissive,
        emissiveIntensity,
        roughness,
        metalness: 0.35,
        transparent,
        opacity,
      })
    );
    const plate = new THREE.Mesh(this.tilePlateGeo, plateMat);
    g.add(plate);

    // Helper for aligning directional details in tile local XZ
    const orientWithDir = (holder: THREE.Object3D) => {
      if (!localDir) return;
      const qInv = new THREE.Quaternion()
        .setFromUnitVectors(new THREE.Vector3(0, 1, 0), localNormal)
        .invert();
      const arrowDir = localDir.clone().applyQuaternion(qInv).normalize();
      holder.rotation.y = Math.atan2(arrowDir.x, arrowDir.z);
    };

    if (type === 'pillar') {
      const pillarMat = this.getCachedMaterial('pillar-body', () =>
        new THREE.MeshStandardMaterial({
          color: 0x334155,
          roughness: 0.38,
          metalness: 0.65,
        })
      );
      const pillar = new THREE.Mesh(this.pillarGeo, pillarMat);
      pillar.position.y = 0.28;
      g.add(pillar);

      const capMat = this.getCachedMaterial('pillar-cap', () =>
        new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.3,
          metalness: 0.7,
        })
      );
      const cap = new THREE.Mesh(this.pillarCapGeo, capMat);
      cap.position.y = 0.57;
      g.add(cap);
    } else if (type === 'cracked') {
      const blockMat = this.getCachedMaterial('cracked-body', () =>
        new THREE.MeshStandardMaterial({
          color: 0x431407,
          emissive: 0x9a3412,
          emissiveIntensity: 0.25,
          roughness: 0.65,
        })
      );
      const block = new THREE.Mesh(this.pillarGeo, blockMat);
      block.position.y = 0.27;
      g.add(block);

      const seamMat = this.getCachedMaterial('cracked-seam', () =>
        new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xf97316,
          emissiveIntensity: 1.5,
        })
      );
      const seam1 = new THREE.Mesh(new THREE.BoxGeometry(0.71, 0.06, 0.08), seamMat);
      seam1.position.y = 0.28;
      seam1.rotation.y = 0.5;
      const seam2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.71), seamMat);
      seam2.position.y = 0.32;
      seam2.rotation.y = 0.3;
      const seamTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.03, 0.08), seamMat);
      seamTop.position.y = 0.545;
      seamTop.rotation.y = -0.6;
      g.add(seam1, seam2, seamTop);
      this.animatedMeshes.push({ mesh: seamTop, mode: 'pulse', phase: tile.pos.x + tile.pos.z });
    } else if (type === 'fragile') {
      const crackMat = this.getCachedMaterial('fragile-crack', () =>
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.85 })
      );
      const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.015, 0.035), crackMat);
      c1.position.y = 0.025;
      c1.rotation.y = Math.PI / 4;
      const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.015, 0.03), crackMat);
      c2.position.y = 0.025;
      c2.rotation.y = -Math.PI / 3;
      g.add(c1, c2);
    } else if (type === 'reinforced') {
      const rimMat = this.getCachedMaterial('reinforced-rim', () =>
        new THREE.MeshStandardMaterial({
          color: 0x99f6e4,
          emissive: 0x2dd4bf,
          emissiveIntensity: 0.9,
        })
      );
      const r = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.028, 8, 4), rimMat);
      r.rotation.x = Math.PI / 2;
      r.rotation.z = Math.PI / 4;
      r.position.y = 0.03;
      g.add(r);
    } else if (type === 'ice') {
      const sheenMat = this.getCachedMaterial('ice-sheen', () =>
        new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 })
      );
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.015, 0.06), sheenMat);
      s1.position.set(-0.06, 0.025, -0.06);
      s1.rotation.y = Math.PI / 4;
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.015, 0.05), sheenMat);
      s2.position.set(0.14, 0.025, 0.14);
      s2.rotation.y = Math.PI / 4;
      g.add(s1, s2);
    } else if (type === 'oneWay' && localDir) {
      const chevronGroup = new THREE.Group();
      orientWithDir(chevronGroup);
      const chevMat = this.getCachedMaterial('oneway-chev', () =>
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 1.4,
        })
      );
      const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.34), chevMat);
      leftArm.position.set(-0.1, 0.03, 0.02);
      leftArm.rotation.y = Math.PI / 4;
      const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.34), chevMat);
      rightArm.position.set(0.1, 0.03, 0.02);
      rightArm.rotation.y = -Math.PI / 4;
      chevronGroup.add(leftArm, rightArm);
      g.add(chevronGroup);
      this.animatedMeshes.push({ mesh: chevronGroup, mode: 'pulse', phase: 0 });
    } else if (type === 'conveyor' && localDir) {
      const convGroup = new THREE.Group();
      orientWithDir(convGroup);
      const convMat = this.getCachedMaterial('conv-chev', () =>
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xf59e0b,
          emissiveIntensity: 1.35,
        })
      );
      for (const zOff of [-0.14, 0.12]) {
        const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.24), convMat);
        l.position.set(-0.08, 0.03, zOff);
        l.rotation.y = Math.PI / 4;
        const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.025, 0.24), convMat);
        r.position.set(0.08, 0.03, zOff);
        r.rotation.y = -Math.PI / 4;
        convGroup.add(l, r);
      }
      g.add(convGroup);
      this.animatedMeshes.push({ mesh: convGroup, mode: 'pulse', phase: 0.7 });
    } else if (type === 'spring') {
      const spMat = this.getCachedMaterial('spring-pad', () =>
        new THREE.MeshStandardMaterial({
          color: 0xe879f9,
          emissive: 0xc026d3,
          emissiveIntensity: 1.4,
        })
      );
      const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 10, 24), spMat);
      r1.rotation.x = Math.PI / 2;
      r1.position.y = 0.04;
      const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 10, 20), spMat);
      r2.rotation.x = Math.PI / 2;
      r2.position.y = 0.09;
      g.add(r1, r2);
      this.animatedMeshes.push({ mesh: r2, mode: 'bob', phase: 1.1 });
    } else if (type === 'switch') {
      const col = tile.mode === 'hold' ? 0xfacc15 : 0x4ade80;
      const swMat = this.getCachedMaterial(`sw-${col}`, () =>
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.3,
        })
      );
      const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.36), swMat);
      pedal.position.y = 0.04;
      g.add(pedal);
      this.animatedMeshes.push({ mesh: pedal, mode: 'pulse', phase: 0.4 });
    } else if (type === 'emitter' && localDir) {
      const emGroup = new THREE.Group();
      orientWithDir(emGroup);
      const bodyMat = this.getCachedMaterial('emitter-body', () =>
        new THREE.MeshStandardMaterial({
          color: 0x4c0519,
          roughness: 0.3,
          metalness: 0.7,
        })
      );
      const lensMat = this.getCachedMaterial('emitter-lens', () =>
        new THREE.MeshStandardMaterial({
          color: 0xfb7185,
          emissive: 0xf43f5e,
          emissiveIntensity: 2.0,
        })
      );
      const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 0.3, 12), bodyMat);
      turret.position.y = 0.16;
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.22, 10), lensMat);
      nozzle.rotation.x = Math.PI / 2;
      nozzle.position.set(0, 0.18, 0.2);
      emGroup.add(turret, nozzle);
      g.add(emGroup);
    } else if (type === 'receiver') {
      const powered = tile.linkId ? state.poweredLinks.has(tile.linkId) : false;
      const col = powered ? 0x10b981 : 0xf43f5e;
      const recvMat = this.getCachedMaterial(`recv-gem-${powered ? 1 : 0}`, () =>
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: powered ? 1.8 : 1.0,
        })
      );
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), recvMat);
      prism.position.y = 0.19;
      g.add(prism);
      this.animatedMeshes.push({ mesh: prism, mode: 'spin', phase: 1.2 });
    } else if (type === 'gate') {
      const open = tile.color ? state.player.keycards.includes(tile.color) : false;
      const col = keycardHex(tile.color);
      if (!open) {
        const barMat = this.getCachedMaterial(`gate-bar-${col}`, () =>
          new THREE.MeshStandardMaterial({
            color: col,
            emissive: col,
            emissiveIntensity: 1.6,
          })
        );
        for (const xOff of [-0.22, 0, 0.22]) {
          const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.48, 8), barMat);
          bar.position.set(xOff, 0.26, 0);
          g.add(bar);
        }
      }
    } else if (type === 'rotator' && tile.rotation) {
      const axisColors = { x: 0xfb7185, y: 0x34d399, z: 0x60a5fa } as const;
      const col = axisColors[tile.rotation.axis];
      const padMat = this.getCachedMaterial(`rot-pad-${col}`, () =>
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.25,
        })
      );
      const ringGeo = new THREE.TorusGeometry(0.24, 0.035, 10, 28, Math.PI * 1.55);
      ringGeo.rotateX(Math.PI / 2);
      const ring = new THREE.Mesh(ringGeo, padMat);
      ring.position.y = 0.04;
      if (tile.rotation.turns === -1) {
        ring.scale.x = -1;
      }
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), padMat);
      tip.position.set(tile.rotation.turns === 1 ? 0.24 : -0.24, 0.04, 0.04);
      tip.rotation.x = Math.PI / 2;
      const rotHolder = new THREE.Group();
      rotHolder.add(ring, tip);
      g.add(rotHolder);
      this.animatedMeshes.push({
        mesh: rotHolder,
        mode: 'spin',
        phase: tile.rotation.turns,
      });
    } else if (type === 'teleporter') {
      const portalColor =
        tile.pairId === 'B' || tile.pairId === 'N'
          ? 0xe879f9
          : tile.pairId === 'C'
            ? 0x34d399
            : tile.pairId === 'D'
              ? 0xfbbf24
              : 0x22d3ee;
      const ringMat = this.getCachedMaterial(`tp-ring-${portalColor}`, () =>
        new THREE.MeshStandardMaterial({
          color: portalColor,
          emissive: portalColor,
          emissiveIntensity: 1.6,
        })
      );
      const outerRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.03, 10, 32), ringMat);
      outerRing.rotation.x = Math.PI / 2;
      outerRing.position.y = 0.045;
      const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.025, 10, 24), ringMat);
      innerRing.rotation.x = Math.PI / 2;
      innerRing.position.y = 0.09;
      g.add(outerRing, innerRing);
      this.animatedMeshes.push({ mesh: innerRing, mode: 'bob', phase: tile.pairId?.charCodeAt(0) ?? 0 });
    } else if (type === 'detonator') {
      const detMat = this.getCachedMaterial('det-btn', () =>
        new THREE.MeshStandardMaterial({
          color: 0xfb923c,
          emissive: 0xf97316,
          emissiveIntensity: 1.5,
        })
      );
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.1, 16), detMat);
      btn.position.y = 0.06;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 8, 24), detMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 0.03;
      g.add(btn, ring);
      this.animatedMeshes.push({ mesh: btn, mode: 'pulse', phase: 1.2 });
    } else if (type === 'exit') {
      const unlocked = state.player.keysCollected >= state.totalKeys;
      const exitColor = unlocked ? 0x10b981 : 0xf59e0b;
      const exitMat = this.getCachedMaterial(`exit-mat-${unlocked ? 1 : 0}`, () =>
        new THREE.MeshStandardMaterial({
          color: exitColor,
          emissive: exitColor,
          emissiveIntensity: unlocked ? 1.8 : 1.0,
        })
      );
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 12, 32), exitMat);
      ring1.rotation.x = Math.PI / 2;
      ring1.position.y = 0.05;
      const coreBeacon = new THREE.Mesh(
        unlocked ? new THREE.OctahedronGeometry(0.15, 0) : new THREE.BoxGeometry(0.2, 0.2, 0.2),
        exitMat
      );
      coreBeacon.position.y = 0.22;
      g.add(ring1, coreBeacon);
      this.animatedMeshes.push({ mesh: coreBeacon, mode: 'spin', phase: 1 });
      this.animatedMeshes.push({ mesh: coreBeacon, mode: 'bob', phase: 0.5 });
    }

    // Floating Pickups
    if (tile.pickup === 'key') {
      const keyMat = this.getCachedMaterial('pickup-key', () =>
        new THREE.MeshStandardMaterial({
          color: 0xfbbf24,
          emissive: 0xd97706,
          emissiveIntensity: 1.4,
          roughness: 0.2,
          metalness: 0.7,
        })
      );
      const keyGroup = new THREE.Group();
      const head = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.035, 10, 20), keyMat);
      head.position.y = 0.09;
      const stem = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.16, 0.045), keyMat);
      stem.position.y = -0.04;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.04), keyMat);
      tooth.position.set(0.05, -0.09, 0);
      keyGroup.add(head, stem, tooth);
      keyGroup.position.y = 0.26;
      g.add(keyGroup);
      this.animatedMeshes.push({ mesh: keyGroup, mode: 'spin', phase: 1.5 });
      this.animatedMeshes.push({ mesh: keyGroup, mode: 'bob', phase: 2.0 });
    } else if (tile.pickup === 'hop') {
      const hopMat = this.getCachedMaterial('pickup-hop', () =>
        new THREE.MeshStandardMaterial({
          color: 0xc084fc,
          emissive: 0x9333ea,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        })
      );
      const hopGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), hopMat);
      hopGem.position.y = 0.24;
      g.add(hopGem);
      this.animatedMeshes.push({ mesh: hopGem, mode: 'spin', phase: -1.8 });
      this.animatedMeshes.push({ mesh: hopGem, mode: 'bob', phase: 0.8 });
    } else if (tile.pickup === 'shield') {
      const shMat = this.getCachedMaterial('pickup-shield', () =>
        new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.6,
          roughness: 0.15,
        })
      );
      const shGem = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 6), shMat);
      shGem.rotation.x = Math.PI / 2;
      shGem.position.y = 0.25;
      g.add(shGem);
      this.animatedMeshes.push({ mesh: shGem, mode: 'spin', phase: 1.3 });
      this.animatedMeshes.push({ mesh: shGem, mode: 'bob', phase: 1.1 });
    } else if (tile.pickup === 'keycard') {
      const col = keycardHex(tile.pickupColor);
      const cardMat = this.getCachedMaterial(`pickup-card-${col}`, () =>
        new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.5,
          roughness: 0.2,
        })
      );
      const card = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.03), cardMat);
      card.position.y = 0.26;
      card.rotation.z = 0.2;
      g.add(card);
      this.animatedMeshes.push({ mesh: card, mode: 'spin', phase: 1.7 });
      this.animatedMeshes.push({ mesh: card, mode: 'bob', phase: 0.4 });
    }

    return g;
  }

  public rebuildHighlights(state: GameState): void {
    while (this.highlightsGroup.children.length > 0) {
      this.highlightsGroup.remove(this.highlightsGroup.children[0]!);
    }
    this.highlightEntries = [];

    if (state.won || this.editorConfig?.enabled) return;

    const options = getValidMoves(state);
    for (const opt of options) {
      if (opt.useHop && !state.player.hopActive) continue;

      const color = opt.useHop ? 0xc084fc : 0x34d399;
      const ringMat = this.getCachedMaterial(`hl-ring-${color}`, () =>
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.82,
          side: THREE.DoubleSide,
        })
      );
      const ringMesh = new THREE.Mesh(this.ringHitGeo, ringMat);

      const hitMat = this.getCachedMaterial('hl-hit-invis', () =>
        new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
      );
      const hitMesh = new THREE.Mesh(this.hitPlaneGeo, hitMat);

      const pos = surfaceWorldPos(opt.targetPos, opt.targetNormal, state.cubeSize, 0.032);
      const q = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        toThreeVec3(opt.targetNormal)
      );

      ringMesh.position.copy(pos);
      ringMesh.quaternion.copy(q);
      hitMesh.position.copy(pos);
      hitMesh.quaternion.copy(q);

      this.highlightsGroup.add(ringMesh, hitMesh);
      this.highlightEntries.push({ hitMesh, ringMesh, option: opt });
    }
  }

  private rebuildEditorOverlays(state: GameState): void {
    while (this.editorOverlayGroup.children.length > 0) {
      this.editorOverlayGroup.remove(this.editorOverlayGroup.children[0]!);
    }
    while (this.editorHitGroup.children.length > 0) {
      this.editorHitGroup.remove(this.editorHitGroup.children[0]!);
    }
    this.editorHitEntries = [];
    this.editorHoverRing = null;

    const cfg = this.editorConfig;
    if (!cfg || !cfg.enabled) return;

    const hitMat = this.getCachedMaterial('editor-hit-invis', () =>
      new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide })
    );

    // Hit planes for every surface tile so clicking any face paints
    for (const tile of state.tiles.values()) {
      const hitMesh = new THREE.Mesh(this.hitPlaneGeo, hitMat);
      hitMesh.position.copy(surfaceWorldPos(tile.pos, tile.normal, state.cubeSize, 0.03));
      hitMesh.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        toThreeVec3(tile.normal)
      );
      this.editorHitGroup.add(hitMesh);
      this.editorHitEntries.push({ hitMesh, pos: tile.pos, normal: tile.normal });
    }

    // Start Marker
    const startGroup = new THREE.Group();
    const sMat = this.getCachedMaterial('editor-start-marker', () =>
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.3,
        transparent: true,
        opacity: 0.85,
      })
    );
    const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 10, 24), sMat);
    sRing.rotation.x = Math.PI / 2;
    const sNose = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.22, 4), sMat);
    sNose.rotation.x = Math.PI / 2;
    sNose.position.set(0, 0.08, 0.26);
    startGroup.add(sRing, sNose);
    startGroup.position.copy(
      surfaceWorldPos(cfg.start.pos, cfg.start.normal, state.cubeSize, 0.12)
    );
    startGroup.quaternion.copy(
      orientationFromNormalAndForward(cfg.start.normal, cfg.start.forward)
    );
    this.editorOverlayGroup.add(startGroup);

    // Link / Pair highlights
    if (cfg.highlightLinkId || cfg.highlightPairId) {
      const hlMat = this.getCachedMaterial('editor-link-hl', () =>
        new THREE.MeshBasicMaterial({
          color: 0xfacc15,
          transparent: true,
          opacity: 0.9,
          side: THREE.DoubleSide,
        })
      );
      for (const tile of state.tiles.values()) {
        const matchLink = cfg.highlightLinkId && tile.linkId === cfg.highlightLinkId;
        const matchPair = cfg.highlightPairId && tile.pairId === cfg.highlightPairId;
        if (!matchLink && !matchPair) continue;
        const ring = new THREE.Mesh(this.ringHitGeo, hlMat);
        ring.position.copy(surfaceWorldPos(tile.pos, tile.normal, state.cubeSize, 0.04));
        ring.quaternion.setFromUnitVectors(
          new THREE.Vector3(0, 1, 0),
          toThreeVec3(tile.normal)
        );
        this.editorOverlayGroup.add(ring);
      }
    }

    // Slice preview ring
    if (cfg.slicePreview) {
      const { axis, layer } = cfg.slicePreview;
      const half = (state.cubeSize - 1) / 2;
      const span = state.cubeSize * CUBIE_PITCH + 0.3;
      const sliceGeo = new THREE.BoxGeometry(
        axis === 'x' ? CUBIE_PITCH * 0.96 : span,
        axis === 'y' ? CUBIE_PITCH * 0.96 : span,
        axis === 'z' ? CUBIE_PITCH * 0.96 : span
      );
      const sliceMat = this.getCachedMaterial('editor-slice-preview', () =>
        new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
        })
      );
      const sliceBox = new THREE.Mesh(sliceGeo, sliceMat);
      sliceBox.position[axis] = (layer - half) * CUBIE_PITCH;
      this.editorOverlayGroup.add(sliceBox);
    }

    // Hover ring
    const hoverMat = this.getCachedMaterial('editor-hover-ring', () =>
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide,
      })
    );
    this.editorHoverRing = new THREE.Mesh(this.ringHitGeo, hoverMat);
    this.editorHoverRing.visible = false;
    this.editorOverlayGroup.add(this.editorHoverRing);
  }

  public playTransition(
    prevState: GameState,
    nextState: GameState,
    events: readonly GameEvent[],
    onAllComplete: () => void
  ): void {
    while (this.highlightsGroup.children.length > 0) {
      this.highlightsGroup.remove(this.highlightsGroup.children[0]!);
    }
    this.highlightEntries = [];

    const cubeSize = nextState.cubeSize;
    const tasks: Array<() => void> = [];
    const cratePushEv = events.find((e) => e.kind === 'pushCrate');

    for (const ev of events) {
      if (ev.kind === 'move') {
        const moveEv = ev;
        tasks.push(() => {
          this.sound.playStep(moveEv.wrapped, moveEv.hopped);
          if (cratePushEv && cratePushEv.kind === 'pushCrate') {
            this.sound.playCratePush();
          }
          const fromPos = surfaceWorldPos(moveEv.fromPos, moveEv.fromNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const toPos = surfaceWorldPos(moveEv.toPos, moveEv.toNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const fromQuat = this.playerGroup.quaternion.clone();

          const forwardVec = moveEv.wrapped
            ? new THREE.Vector3(-moveEv.fromNormal.x, -moveEv.fromNormal.y, -moveEv.fromNormal.z)
            : new THREE.Vector3(
                moveEv.toPos.x - moveEv.fromPos.x,
                moveEv.toPos.y - moveEv.fromPos.y,
                moveEv.toPos.z - moveEv.fromPos.z
              ).normalize();

          const toQuat = orientationFromNormalAndForward(
            moveEv.toNormal,
            { x: forwardVec.x, y: forwardVec.y, z: forwardVec.z }
          );

          const crateMesh =
            cratePushEv && cratePushEv.kind === 'pushCrate'
              ? this.crateMeshes.get(cratePushEv.crateId)
              : undefined;

          this.activeAnim = {
            kind: 'move',
            elapsed: 0,
            duration: moveEv.hopped ? 0.28 : 0.2,
            fromPos,
            toPos,
            fromQuat,
            toQuat,
            fromNormal: toThreeVec3(moveEv.fromNormal),
            toNormal: toThreeVec3(moveEv.toNormal),
            hopped: moveEv.hopped,
            wrapped: moveEv.wrapped,
            crateMesh,
            crateFromPos:
              cratePushEv && cratePushEv.kind === 'pushCrate'
                ? surfaceWorldPos(cratePushEv.fromPos, cratePushEv.fromNormal, cubeSize, 0.3)
                : undefined,
            crateToPos:
              cratePushEv && cratePushEv.kind === 'pushCrate'
                ? surfaceWorldPos(
                    cratePushEv.toPos,
                    cratePushEv.toNormal,
                    cubeSize,
                    cratePushEv.filledVoid ? 0.02 : 0.3
                  )
                : undefined,
            crateFromNormal:
              cratePushEv && cratePushEv.kind === 'pushCrate'
                ? toThreeVec3(cratePushEv.fromNormal)
                : undefined,
            crateToNormal:
              cratePushEv && cratePushEv.kind === 'pushCrate'
                ? toThreeVec3(cratePushEv.toNormal)
                : undefined,
            crateFilledVoid:
              cratePushEv && cratePushEv.kind === 'pushCrate' ? cratePushEv.filledVoid : false,
            onMid: () => {
              const degrade = events.find((e) => e.kind === 'degradeReinforced');
              if (degrade && degrade.kind === 'degradeReinforced') {
                this.sound.playShatter();
                this.spawnBurst(
                  surfaceWorldPos(degrade.pos, degrade.normal, cubeSize, 0.05),
                  0x2dd4bf,
                  10
                );
              }
              const shatter = events.find((e) => e.kind === 'shatterFragile');
              if (shatter && shatter.kind === 'shatterFragile') {
                this.sound.playShatter();
                this.spawnBurst(
                  surfaceWorldPos(shatter.pos, shatter.normal, cubeSize, 0.05),
                  0x67e8f9,
                  16
                );
                const oldTile = this.tileGroups.get(tileKey(shatter.pos, shatter.normal));
                if (oldTile) oldTile.visible = false;
              }
            },
            onComplete: () => {
              if (cratePushEv && cratePushEv.kind === 'pushCrate' && cratePushEv.filledVoid) {
                this.spawnBurst(
                  surfaceWorldPos(cratePushEv.toPos, cratePushEv.toNormal, cubeSize, 0.15),
                  0xf59e0b,
                  16
                );
              }
              for (const pEv of events) {
                if (pEv.kind === 'pickup' && pEv.pos.x === moveEv.toPos.x && pEv.pos.y === moveEv.toPos.y && pEv.pos.z === moveEv.toPos.z) {
                  this.sound.playPickup(pEv.pickup);
                  this.spawnBurst(
                    surfaceWorldPos(pEv.pos, pEv.normal, cubeSize, 0.22),
                    pEv.pickup === 'key' ? 0xfbbf24 : pEv.pickup === 'shield' ? 0x67e8f9 : 0xc084fc,
                    18
                  );
                } else if (pEv.kind === 'shieldAbsorb' && pEv.pos.x === moveEv.toPos.x && pEv.pos.y === moveEv.toPos.y && pEv.pos.z === moveEv.toPos.z) {
                  this.sound.playShieldAbsorb();
                  this.spawnBurst(
                    surfaceWorldPos(pEv.pos, pEv.normal, cubeSize, 0.22),
                    0x67e8f9,
                    20
                  );
                }
              }
              const detEv = events.find((e) => e.kind === 'detonate');
              if (detEv && detEv.kind === 'detonate') {
                this.sound.playExplosion();
                for (const d of detEv.destroyed) {
                  this.spawnBurst(surfaceWorldPos(d.pos, d.normal, cubeSize, 0.25), 0xf97316, 26);
                }
              }
              const swEv = events.find((e) => e.kind === 'toggleSwitch');
              if (swEv && swEv.kind === 'toggleSwitch') {
                this.sound.playSwitch();
                this.spawnBurst(
                  surfaceWorldPos(swEv.pos, swEv.normal, cubeSize, 0.15),
                  0x4ade80,
                  12
                );
              }
              this.advanceQueue(nextState, onAllComplete);
            },
          };
        });
      } else if (ev.kind === 'conveyorPush') {
        const cEv = ev;
        tasks.push(() => {
          this.sound.playConveyor();
          const fromPos = surfaceWorldPos(cEv.fromPos, cEv.fromNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const toPos = surfaceWorldPos(cEv.toPos, cEv.toNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const fromQuat = this.playerGroup.quaternion.clone();
          const toQuat = orientationFromNormalAndForward(cEv.toNormal, nextState.player.forward);
          this.activeAnim = {
            kind: 'move',
            elapsed: 0,
            duration: 0.16,
            fromPos,
            toPos,
            fromQuat,
            toQuat,
            fromNormal: toThreeVec3(cEv.fromNormal),
            toNormal: toThreeVec3(cEv.toNormal),
            hopped: false,
            wrapped: cEv.wrapped,
            onComplete: () => this.advanceQueue(nextState, onAllComplete),
          };
        });
      } else if (ev.kind === 'springLaunch') {
        const sEv = ev;
        tasks.push(() => {
          this.sound.playSpring();
          const fromPos = surfaceWorldPos(sEv.fromPos, sEv.fromNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const toPos = surfaceWorldPos(sEv.toPos, sEv.toNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const fromQuat = this.playerGroup.quaternion.clone();
          const toQuat = orientationFromNormalAndForward(sEv.toNormal, nextState.player.forward);
          this.spawnBurst(fromPos, 0xe879f9, 14);
          this.activeAnim = {
            kind: 'move',
            elapsed: 0,
            duration: 0.28,
            fromPos,
            toPos,
            fromQuat,
            toQuat,
            fromNormal: toThreeVec3(sEv.fromNormal),
            toNormal: toThreeVec3(sEv.toNormal),
            hopped: true,
            wrapped: sEv.wrapped,
            onComplete: () => this.advanceQueue(nextState, onAllComplete),
          };
        });
      } else if (ev.kind === 'iceSlide') {
        const iceEv = ev;
        tasks.push(() => {
          this.sound.playIceSlide();
          const waypoints: Array<{ pos: THREE.Vector3; quat: THREE.Quaternion }> = [
            {
              pos: this.playerGroup.position.clone(),
              quat: this.playerGroup.quaternion.clone(),
            },
          ];
          for (const step of iceEv.steps) {
            waypoints.push({
              pos: surfaceWorldPos(step.pos, step.normal, cubeSize, PLAYER_HOVER_HEIGHT),
              quat: orientationFromNormalAndForward(step.normal, step.forward),
            });
          }
          this.activeAnim = {
            kind: 'icePath',
            elapsed: 0,
            duration: Math.min(0.55, Math.max(0.14, iceEv.steps.length * 0.085)),
            waypoints,
            onComplete: () => this.advanceQueue(nextState, onAllComplete),
          };
        });
      } else if (ev.kind === 'teleport') {
        const tpEv = ev;
        tasks.push(() => {
          this.sound.playTeleport();
          const fromPos = surfaceWorldPos(tpEv.fromPos, tpEv.fromNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const toPos = surfaceWorldPos(tpEv.toPos, tpEv.toNormal, cubeSize, PLAYER_HOVER_HEIGHT);
          const portalColor = tpEv.pairId === 'B' || tpEv.pairId === 'N' ? 0xe879f9 : 0x22d3ee;
          this.spawnBurst(fromPos, portalColor, 18);
          const toQuat = orientationFromNormalAndForward(tpEv.toNormal, nextState.player.forward);
          this.activeAnim = {
            kind: 'teleport',
            elapsed: 0,
            duration: 0.3,
            fromPos,
            toPos,
            toQuat,
            swapped: false,
            onComplete: () => {
              this.spawnBurst(toPos, portalColor, 18);
              this.advanceQueue(nextState, onAllComplete);
            },
          };
        });
      } else if (ev.kind === 'sliceRotate') {
        const rotEv = ev;
        tasks.push(() => {
          this.sound.playRotate();
          const { rotation, playerRode } = rotEv;
          const pivot = new THREE.Group();
          this.cubeRoot.add(pivot);

          const rotatingCubieGroups: THREE.Group[] = [];
          for (const c of prevState.cubies) {
            if (getCoord(c.pos, rotation.axis) === rotation.layer) {
              const g = this.cubieGroups.get(c.id);
              if (g) {
                pivot.attach(g);
                rotatingCubieGroups.push(g);
              }
            }
          }
          const ridingCrates: THREE.Object3D[] = [];
          for (const c of prevState.crates) {
            if (getCoord(c.pos, rotation.axis) === rotation.layer) {
              const cm = this.crateMeshes.get(c.id);
              if (cm) {
                pivot.attach(cm);
                ridingCrates.push(cm);
              }
            }
          }
          if (playerRode) {
            pivot.attach(this.playerGroup);
          }

          this.activeAnim = {
            kind: 'sliceRotate',
            elapsed: 0,
            duration: 0.32,
            axis: rotation.axis,
            targetAngle: rotation.turns * (Math.PI / 2),
            pivot,
            cubieGroups: rotatingCubieGroups,
            playerRode,
            ridingCrates,
            onComplete: () => {
              for (const g of rotatingCubieGroups) {
                this.cubeRoot.attach(g);
              }
              for (const cm of ridingCrates) {
                this.cratesGroup.attach(cm);
              }
              if (playerRode) {
                this.cubeRoot.attach(this.playerGroup);
              }
              this.cubeRoot.remove(pivot);
              this.advanceQueue(nextState, onAllComplete);
            },
          };
        });
      }
    }

    if (events.some((e) => e.kind === 'win')) {
      tasks.push(() => {
        this.sound.playWin();
        this.spawnBurst(this.playerGroup.position.clone(), 0x10b981, 32);
        this.advanceQueue(nextState, onAllComplete);
      });
    }

    this.animQueue = tasks;
    this.advanceQueue(nextState, onAllComplete);
  }

  private advanceQueue(nextState: GameState, onAllComplete: () => void): void {
    const nextTask = this.animQueue.shift();
    if (nextTask) {
      nextTask();
    } else {
      this.syncState(nextState, false);
      onAllComplete();
    }
  }

  private spawnBurst(origin: THREE.Vector3, color: number, count: number): void {
    const geo = new THREE.BoxGeometry(0.08, 0.08, 0.08);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(origin);
      const dir = new THREE.Vector3(
        Math.random() * 2 - 1,
        Math.random() * 2 - 1,
        Math.random() * 2 - 1
      )
        .normalize()
        .multiplyScalar(1.4 + Math.random() * 2.2);
      this.particlesGroup.add(mesh);
      this.particles.push({
        mesh,
        vel: dir,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.25,
      });
    }
  }

  /**
   * Computes which cardinal tangent direction on the player's current face
   * best matches the camera-relative screen input ('up' | 'down' | 'left' | 'right').
   */
  public getCameraRelativeStepDir(
    screenDir: 'up' | 'down' | 'left' | 'right',
    playerNormal: Vec3
  ): Vec3 {
    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);

    let desired = new THREE.Vector3();
    if (screenDir === 'up') desired.copy(camUp);
    else if (screenDir === 'down') desired.copy(camUp).negate();
    else if (screenDir === 'right') desired.copy(camRight);
    else desired.copy(camRight).negate();

    const n = toThreeVec3(playerNormal);
    desired.addScaledVector(n, -desired.dot(n));

    if (desired.lengthSq() < 1e-4) {
      desired.copy(camFwd);
      if (screenDir === 'down') desired.negate();
      desired.addScaledVector(n, -desired.dot(n));
    }
    desired.normalize();

    const candidates = getTangentDirs(playerNormal);
    let best = candidates[0]!;
    let bestScore = -Infinity;
    for (const c of candidates) {
      const score = desired.x * c.x + desired.y * c.y + desired.z * c.z;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  public focusCameraTowardNormal(normal: Vec3, immediate = false): void {
    const n = new THREE.Vector3(normal.x, normal.y, normal.z).normalize();
    const offset = n.clone().multiplyScalar(1.0).add(new THREE.Vector3(0.35, 0.45, 0.35));
    offset.normalize();

    this.targetYaw = Math.atan2(offset.x, offset.z);
    this.targetPitch = Math.asin(THREE.MathUtils.clamp(offset.y, -0.85, 0.85));
    if (immediate) {
      this.yaw = this.targetYaw;
      this.pitch = this.targetPitch;
      this.updateCameraTransform();
    }
  }

  private ensurePlayerFaceVisible(normal: Vec3): void {
    const camDir = this.camera.position.clone().normalize();
    const dot = camDir.x * normal.x + camDir.y * normal.y + camDir.z * normal.z;
    if (dot < 0.12) {
      this.focusCameraTowardNormal(normal, false);
    }
  }

  private updateCameraTransform(): void {
    const cosPitch = Math.cos(this.pitch);
    const x = this.distance * cosPitch * Math.sin(this.yaw);
    const y = this.distance * Math.sin(this.pitch);
    const z = this.distance * cosPitch * Math.cos(this.yaw);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(0, 0, 0);
  }

  private bindEvents(): void {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';

    el.addEventListener('pointerdown', this.handlePointerDown);
    el.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    el.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('resize', this.handleResize);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    if (this.editorConfig?.enabled) {
      e.preventDefault();
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.activePointers.size === 1) {
      this.dragPointerId = e.pointerId;
      this.dragButton = e.button;
      this.dragStart = { x: e.clientX, y: e.clientY };
      this.dragLast = { x: e.clientX, y: e.clientY };
      this.dragDistance = 0;
      this.isDragPainting = false;
      this.lastDragPaintKey = null;

      if (this.editorConfig?.enabled && this.editorConfig.dragPaint && e.button === 0) {
        const hit = this.raycastEditorTile(e.clientX, e.clientY);
        if (hit) {
          this.isDragPainting = true;
          this.lastDragPaintKey = tileKey(hit.pos, hit.normal);
          this.editorConfig.onTileClick(hit.pos, hit.normal, false);
        }
      }
    } else if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      this.pinchStartDist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      this.pinchStartZoom = this.targetDistance;
      this.dragPointerId = null;
      this.isDragPainting = false;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (this.editorConfig?.enabled && this.activePointers.size === 0) {
      this.updateEditorHover(e.clientX, e.clientY);
    }

    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (this.activePointers.size === 2) {
      const pts = Array.from(this.activePointers.values());
      const dist = Math.hypot(pts[0]!.x - pts[1]!.x, pts[0]!.y - pts[1]!.y);
      if (this.pinchStartDist > 0) {
        const scale = this.pinchStartDist / Math.max(20, dist);
        this.targetDistance = THREE.MathUtils.clamp(
          this.pinchStartZoom * scale,
          this.minDistance,
          this.maxDistance
        );
      }
      return;
    }

    if (this.isDragPainting && this.dragPointerId === e.pointerId && this.editorConfig?.enabled) {
      const hit = this.raycastEditorTile(e.clientX, e.clientY);
      if (hit) {
        const k = tileKey(hit.pos, hit.normal);
        if (k !== this.lastDragPaintKey) {
          this.lastDragPaintKey = k;
          this.editorConfig.onTileClick(hit.pos, hit.normal, false);
        }
      }
      return;
    }

    if (this.dragPointerId === e.pointerId) {
      const dx = e.clientX - this.dragLast.x;
      const dy = e.clientY - this.dragLast.y;
      this.dragLast = { x: e.clientX, y: e.clientY };
      this.dragDistance += Math.hypot(dx, dy);

      this.targetYaw -= dx * 0.0075;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.0075, -1.35, 1.35);
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    const wasDragPaint = this.isDragPainting;
    const wasTap =
      !wasDragPaint &&
      this.dragPointerId === e.pointerId &&
      this.dragDistance < 8 &&
      Math.hypot(e.clientX - this.dragStart.x, e.clientY - this.dragStart.y) < 10;

    const btn = this.dragButton;
    this.activePointers.delete(e.pointerId);
    if (this.dragPointerId === e.pointerId) {
      this.dragPointerId = null;
      this.isDragPainting = false;
      this.lastDragPaintKey = null;
    }

    if (wasTap && !this.isBusy() && this.currentState) {
      if (this.editorConfig?.enabled) {
        this.pickEditorTile(e.clientX, e.clientY, btn === 2);
      } else if (btn === 0) {
        this.pickAndTriggerTile(e.clientX, e.clientY);
      }
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    this.targetDistance = THREE.MathUtils.clamp(
      this.targetDistance + e.deltaY * 0.006 * (this.currentCubeSize / 3),
      this.minDistance,
      this.maxDistance
    );
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private raycastEditorTile(clientX: number, clientY: number): EditorHitEntry | null {
    if (this.editorHitEntries.length === 0) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hits = this.raycaster.intersectObjects(
      this.editorHitEntries.map((h) => h.hitMesh),
      false
    );
    if (hits.length === 0) return null;
    const hitObj = hits[0]!.object;
    return this.editorHitEntries.find((h) => h.hitMesh === hitObj) ?? null;
  }

  private updateEditorHover(clientX: number, clientY: number): void {
    const cfg = this.editorConfig;
    if (!cfg || !cfg.enabled || !this.currentState) return;
    const entry = this.raycastEditorTile(clientX, clientY);
    if (!entry) {
      if (this.editorHoverRing) this.editorHoverRing.visible = false;
      this.hoveredEditorKey = null;
      return;
    }
    if (this.editorHoverRing) {
      this.editorHoverRing.visible = true;
      this.editorHoverRing.position.copy(
        surfaceWorldPos(entry.pos, entry.normal, this.currentState.cubeSize, 0.036)
      );
      this.editorHoverRing.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        toThreeVec3(entry.normal)
      );
    }
    const k = tileKey(entry.pos, entry.normal);
    if (k !== this.hoveredEditorKey) {
      this.hoveredEditorKey = k;
      cfg.onTileHover?.(entry.pos, entry.normal);
    }
  }

  private pickEditorTile(clientX: number, clientY: number, isRightClick: boolean): void {
    const cfg = this.editorConfig;
    if (!cfg || !cfg.enabled) return;
    const entry = this.raycastEditorTile(clientX, clientY);
    if (entry) {
      cfg.onTileClick(entry.pos, entry.normal, isRightClick);
    }
  }

  private pickAndTriggerTile(clientX: number, clientY: number): void {
    if (this.highlightEntries.length === 0) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );

    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes = this.highlightEntries.map((h) => h.hitMesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length > 0) {
      const hitObj = hits[0]!.object;
      const entry = this.highlightEntries.find((h) => h.hitMesh === hitObj);
      if (entry) {
        this.onTileMoveSelected(entry.option);
      }
    }
  }

  private loop = (now: number): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.clockTime += dt;

    const camLerp = 1 - Math.exp(-10 * dt);
    this.yaw += (this.targetYaw - this.yaw) * camLerp;
    this.pitch += (this.targetPitch - this.pitch) * camLerp;
    this.distance += (this.targetDistance - this.distance) * camLerp;
    this.updateCameraTransform();

    for (const item of this.animatedMeshes) {
      if (item.mode === 'spin') {
        item.mesh.rotation.y += dt * 1.6 * (item.phase || 1);
      } else if (item.mode === 'bob') {
        item.mesh.position.y =
          0.18 + Math.sin(this.clockTime * 3.0 + item.phase) * 0.04;
      } else if (item.mode === 'pulse') {
        const s = 1 + Math.sin(this.clockTime * 4.0 + item.phase) * 0.08;
        item.mesh.scale.set(s, 1, s);
      }
    }

    for (let i = 0; i < this.highlightEntries.length; i++) {
      const h = this.highlightEntries[i]!;
      const pulse = 1 + Math.sin(this.clockTime * 5 + i * 0.5) * 0.07;
      h.ringMesh.scale.setScalar(pulse);
    }

    if (!this.activeAnim && this.currentState && !this.editorConfig?.enabled) {
      const n = this.currentState.player.normal;
      const bob = Math.sin(this.clockTime * 3.4) * 0.03;
      this.playerGroup.position.copy(
        surfaceWorldPos(
          this.currentState.player.pos,
          n,
          this.currentState.cubeSize,
          PLAYER_HOVER_HEIGHT + bob
        )
      );
      this.playerRingMesh.rotation.y += dt * 1.4;
    }

    if (this.activeAnim) {
      this.stepActiveAnimation(dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]!;
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particlesGroup.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.particles.splice(i, 1);
      } else {
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(0.94);
        p.mesh.rotation.x += dt * 8;
        p.mesh.rotation.y += dt * 6;
        const alpha = 1 - p.life / p.maxLife;
        (p.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
        p.mesh.scale.setScalar(alpha);
      }
    }

    this.renderer.render(this.scene, this.camera);
  };

  private stepActiveAnimation(dt: number): void {
    const anim = this.activeAnim;
    if (!anim) return;

    anim.elapsed += dt;
    const rawT = Math.min(1, anim.elapsed / anim.duration);
    const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;

    if (anim.kind === 'move') {
      if (!anim.midFired && rawT >= 0.4) {
        anim.midFired = true;
        anim.onMid?.();
      }
      const pos = new THREE.Vector3().lerpVectors(anim.fromPos, anim.toPos, t);
      const arcHeight = anim.hopped ? 0.62 : anim.wrapped ? 0.34 : 0.22;
      const avgNormal = new THREE.Vector3().addVectors(anim.fromNormal, anim.toNormal).normalize();
      pos.addScaledVector(avgNormal, Math.sin(Math.PI * rawT) * arcHeight);
      this.playerGroup.position.copy(pos);
      this.playerGroup.quaternion.slerpQuaternions(anim.fromQuat, anim.toQuat, t);

      if (anim.crateMesh && anim.crateFromPos && anim.crateToPos) {
        const cPos = new THREE.Vector3().lerpVectors(anim.crateFromPos, anim.crateToPos, t);
        if (anim.crateFromNormal && anim.crateToNormal) {
          const cAvg = new THREE.Vector3()
            .addVectors(anim.crateFromNormal, anim.crateToNormal)
            .normalize();
          cPos.addScaledVector(cAvg, Math.sin(Math.PI * rawT) * 0.14);
        }
        anim.crateMesh.position.copy(cPos);
        if (anim.crateFilledVoid) {
          anim.crateMesh.scale.setScalar(Math.max(0.1, 1 - rawT * 0.85));
        }
      }

      if (rawT >= 1) {
        this.activeAnim = null;
        anim.onComplete();
      }
    } else if (anim.kind === 'icePath') {
      const segs = anim.waypoints.length - 1;
      if (segs <= 0) {
        this.activeAnim = null;
        anim.onComplete();
        return;
      }
      const scaled = rawT * segs;
      const idx = Math.min(segs - 1, Math.floor(scaled));
      const localT = scaled - idx;
      const w0 = anim.waypoints[idx]!;
      const w1 = anim.waypoints[idx + 1]!;
      this.playerGroup.position.lerpVectors(w0.pos, w1.pos, localT);
      this.playerGroup.quaternion.slerpQuaternions(w0.quat, w1.quat, localT);
      if (rawT >= 1) {
        this.activeAnim = null;
        anim.onComplete();
      }
    } else if (anim.kind === 'teleport') {
      if (rawT < 0.5) {
        const s = Math.max(0.05, 1 - rawT * 2);
        this.playerGroup.position.copy(anim.fromPos);
        this.playerGroup.scale.setScalar(s);
      } else {
        if (!anim.swapped) {
          anim.swapped = true;
          this.playerGroup.position.copy(anim.toPos);
          this.playerGroup.quaternion.copy(anim.toQuat);
        }
        const s = (rawT - 0.5) * 2;
        this.playerGroup.scale.setScalar(Math.max(0.05, s));
      }
      if (rawT >= 1) {
        this.playerGroup.scale.setScalar(1);
        this.activeAnim = null;
        anim.onComplete();
      }
    } else if (anim.kind === 'sliceRotate') {
      anim.pivot.rotation[anim.axis] = anim.targetAngle * t;
      if (rawT >= 1) {
        anim.pivot.rotation[anim.axis] = anim.targetAngle;
        this.activeAnim = null;
        anim.onComplete();
      }
    }
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.handlePointerDown);
    el.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    el.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.dispose();
  }
}
