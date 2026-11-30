import {
  IDENTITY_MAT3,
  cubieIdFromPos,
  dotVec3,
  fromCenteredLayer,
  fromCenteredPos,
  generateAllSurfaceCoords,
  generateCubiePositions,
  getCoord,
  getTangentDirs,
  isCenteredSurfaceTile,
  isValidSurfaceTile,
  manhattanVec3,
  mulMat3,
  rotateVec3,
  rotationMat3,
  stepOneTile,
  tileKey,
  vecEq,
} from './math';
import {
  MAX_CUBE_SIZE,
  MIN_CUBE_SIZE,
  type CrateState,
  type CubieState,
  type GameEvent,
  type GameState,
  type IceSlideStep,
  type KeycardColor,
  type LaserBeamSegment,
  type LevelDefinition,
  type PlayerState,
  type SliceRotation,
  type StepResult,
  type TileKey,
  type TileState,
  type ValidMoveOption,
  type Vec3,
} from './types';

function crateKey(pos: Vec3, normal: Vec3): TileKey {
  return tileKey(pos, normal);
}

function findCrateAt(
  crates: readonly CrateState[],
  pos: Vec3,
  normal: Vec3
): CrateState | undefined {
  return crates.find((c) => vecEq(c.pos, pos) && vecEq(c.normal, normal));
}

function computeHeldLinks(
  tiles: ReadonlyMap<TileKey, TileState>,
  crates: readonly CrateState[],
  playerPos?: Vec3,
  playerNormal?: Vec3
): Set<string> {
  const held = new Set<string>();
  for (const c of crates) {
    const t = tiles.get(tileKey(c.pos, c.normal));
    if (t?.type === 'switch' && t.linkId) {
      held.add(t.linkId);
    }
  }
  if (playerPos && playerNormal) {
    const pt = tiles.get(tileKey(playerPos, playerNormal));
    if (pt?.type === 'switch' && pt.mode === 'hold' && pt.linkId) {
      held.add(pt.linkId);
    }
  }
  return held;
}

function computeLasers(
  tiles: ReadonlyMap<TileKey, TileState>,
  crates: readonly CrateState[],
  cubeSize: number
): {
  activeBeams: LaserBeamSegment[];
  activeBeamKeys: Set<TileKey>;
  poweredLinks: Set<string>;
} {
  const activeBeams: LaserBeamSegment[] = [];
  const activeBeamKeys = new Set<TileKey>();
  const poweredLinks = new Set<string>();

  const crateSet = new Set<TileKey>();
  for (const c of crates) {
    crateSet.add(crateKey(c.pos, c.normal));
  }

  const maxSteps = 4 * cubeSize;

  for (const tile of tiles.values()) {
    if (tile.type !== 'emitter' || !tile.dir) continue;

    let curPos = tile.pos;
    let curNormal = tile.normal;
    let curDir = tile.dir;
    const seen = new Set<string>();

    for (let step = 0; step < maxSteps; step++) {
      const next = stepOneTile(curPos, curNormal, curDir, cubeSize);
      const nk = tileKey(next.pos, next.normal);
      const stepSig = `${nk}|${next.forward.x},${next.forward.y},${next.forward.z}`;
      if (seen.has(stepSig)) break;
      seen.add(stepSig);

      const nextTile = tiles.get(nk);
      if (!nextTile) break;
      if (
        nextTile.type === 'pillar' ||
        nextTile.type === 'cracked' ||
        nextTile.type === 'emitter' ||
        crateSet.has(nk)
      ) {
        break;
      }

      activeBeams.push({
        pos: next.pos,
        normal: next.normal,
        dir: next.forward,
      });
      activeBeamKeys.add(nk);

      if (nextTile.type === 'receiver') {
        if (nextTile.linkId) {
          poweredLinks.add(nextTile.linkId);
        }
        break;
      }

      curPos = next.pos;
      curNormal = next.normal;
      curDir = next.forward;
    }
  }

  return { activeBeams, activeBeamKeys, poweredLinks };
}

export function isBridgeActive(
  tile: TileState,
  heldLinks: ReadonlySet<string>,
  poweredLinks: ReadonlySet<string>
): boolean {
  if (tile.type !== 'bridge') return true;
  if (tile.active) return true;
  if (tile.linkId && (heldLinks.has(tile.linkId) || poweredLinks.has(tile.linkId))) {
    return true;
  }
  return false;
}

export function createGameState(level: LevelDefinition): GameState {
  const cubeSize = level.cubeSize ?? 3;
  if (!Number.isInteger(cubeSize) || cubeSize < MIN_CUBE_SIZE || cubeSize > MAX_CUBE_SIZE) {
    throw new Error(`Level ${level.id}: cubeSize must be an integer between ${MIN_CUBE_SIZE} and ${MAX_CUBE_SIZE}`);
  }

  const useCentered =
    level.coordMode === 'centered' ||
    (level.coordMode === undefined &&
      cubeSize === 3 &&
      isCenteredSurfaceTile(level.start.pos, level.start.normal));

  const mapPos = (p: Vec3): Vec3 => (useCentered ? fromCenteredPos(p, cubeSize) : p);
  const mapRot = (r: SliceRotation): SliceRotation =>
    useCentered
      ? { axis: r.axis, layer: fromCenteredLayer(r.layer, cubeSize), turns: r.turns }
      : r;

  const cubies: CubieState[] = generateCubiePositions(cubeSize).map((pos) => ({
    id: cubieIdFromPos(pos),
    pos,
    mat: IDENTITY_MAT3,
  }));

  const tiles = new Map<TileKey, TileState>();
  for (const { pos, normal } of generateAllSurfaceCoords(cubeSize)) {
    tiles.set(tileKey(pos, normal), {
      pos,
      normal,
      type: 'standard',
    });
  }

  let totalKeys = 0;
  for (const spec of level.tiles) {
    const pos = mapPos(spec.pos);
    const key = tileKey(pos, spec.normal);
    if (!tiles.has(key) || !isValidSurfaceTile(pos, spec.normal, cubeSize)) {
      throw new Error(`Level ${level.id}: invalid surface tile coordinate ${key} for cubeSize=${cubeSize}`);
    }
    const type = spec.type ?? 'standard';
    if (type === 'oneWay' || type === 'conveyor' || type === 'emitter') {
      if (!spec.dir || dotVec3(spec.dir, spec.normal) !== 0) {
        throw new Error(`Level ${level.id}: ${type} tile ${key} requires orthogonal dir`);
      }
    }
    const mappedRot = spec.rotation ? mapRot(spec.rotation) : undefined;
    if (type === 'rotator') {
      if (
        !mappedRot ||
        !Number.isInteger(mappedRot.layer) ||
        mappedRot.layer < 0 ||
        mappedRot.layer >= cubeSize
      ) {
        throw new Error(`Level ${level.id}: rotator tile ${key} requires valid rotation`);
      }
    }
    if (type === 'teleporter' && !spec.pairId) {
      throw new Error(`Level ${level.id}: teleporter tile ${key} requires pairId`);
    }
    if ((type === 'switch' || type === 'bridge' || type === 'receiver') && !spec.linkId) {
      throw new Error(`Level ${level.id}: ${type} tile ${key} requires linkId`);
    }
    if (type === 'gate' && !spec.color) {
      throw new Error(`Level ${level.id}: gate tile ${key} requires color`);
    }

    const pickupColor =
      spec.pickup === 'keycard' ? (spec.pickupColor ?? spec.color) : undefined;
    if (spec.pickup === 'keycard' && !pickupColor) {
      throw new Error(`Level ${level.id}: keycard pickup at ${key} requires color`);
    }
    if (spec.pickup === 'key') {
      totalKeys += 1;
    }

    tiles.set(key, {
      pos,
      normal: spec.normal,
      type,
      dir: spec.dir,
      rotation: mappedRot,
      pairId: spec.pairId,
      linkId: spec.linkId,
      mode: spec.mode,
      active: type === 'bridge' ? Boolean(spec.active) : spec.active,
      color: type === 'gate' ? spec.color : undefined,
      pickup: spec.pickup,
      pickupColor,
    });
  }

  const startPos = mapPos(level.start.pos);
  const startKey = tileKey(startPos, level.start.normal);
  if (!tiles.has(startKey) || !isValidSurfaceTile(startPos, level.start.normal, cubeSize)) {
    throw new Error(`Level ${level.id}: invalid start tile ${startKey}`);
  }
  if (dotVec3(level.start.forward, level.start.normal) !== 0) {
    throw new Error(`Level ${level.id}: start forward must be orthogonal to start normal`);
  }

  const crates: CrateState[] = [];
  const seenCrates = new Set<TileKey>();
  for (let i = 0; i < (level.crates?.length ?? 0); i++) {
    const spec = level.crates![i]!;
    const cPos = mapPos(spec.pos);
    const ck = crateKey(cPos, spec.normal);
    if (!tiles.has(ck) || !isValidSurfaceTile(cPos, spec.normal, cubeSize)) {
      throw new Error(`Level ${level.id}: invalid crate coordinate ${ck}`);
    }
    if (seenCrates.has(ck)) {
      throw new Error(`Level ${level.id}: duplicate crate at ${ck}`);
    }
    seenCrates.add(ck);
    crates.push({
      id: `crate-${i}`,
      pos: cPos,
      normal: spec.normal,
    });
  }

  const heldLinks = computeHeldLinks(tiles, crates, startPos, level.start.normal);
  const { activeBeams, activeBeamKeys, poweredLinks } = computeLasers(tiles, crates, cubeSize);

  return {
    levelId: level.id,
    levelTitle: level.title,
    cubeSize,
    par: level.par,
    moves: 0,
    totalKeys,
    won: false,
    player: {
      pos: startPos,
      normal: level.start.normal,
      forward: level.start.forward,
      keysCollected: 0,
      hopCharges: 0,
      hopActive: false,
      shieldCharges: 0,
      keycards: [],
    },
    tiles,
    cubies,
    crates,
    activeBeams,
    activeBeamKeys,
    poweredLinks,
    heldLinks,
  };
}

export function isTileWalkable(
  tile: TileState,
  keysCollected: number,
  totalKeys: number,
  keycards: readonly KeycardColor[] = [],
  heldLinks: ReadonlySet<string> = new Set(),
  poweredLinks: ReadonlySet<string> = new Set()
): boolean {
  if (
    tile.type === 'pillar' ||
    tile.type === 'cracked' ||
    tile.type === 'void' ||
    tile.type === 'emitter'
  ) {
    return false;
  }
  if (tile.type === 'bridge' && !isBridgeActive(tile, heldLinks, poweredLinks)) {
    return false;
  }
  if (tile.type === 'gate' && (!tile.color || !keycards.includes(tile.color))) {
    return false;
  }
  if (tile.type === 'exit' && keysCollected < totalKeys) {
    return false;
  }
  return true;
}

export function canEnterTile(
  tile: TileState,
  incomingForward: Vec3,
  keysCollected: number,
  totalKeys: number,
  keycards: readonly KeycardColor[] = [],
  heldLinks: ReadonlySet<string> = new Set(),
  poweredLinks: ReadonlySet<string> = new Set(),
  activeBeamKeys: ReadonlySet<TileKey> = new Set(),
  shieldCharges = 0
): boolean {
  if (!isTileWalkable(tile, keysCollected, totalKeys, keycards, heldLinks, poweredLinks)) {
    return false;
  }
  if (tile.type === 'oneWay' && tile.dir && !vecEq(tile.dir, incomingForward)) {
    return false;
  }
  if (activeBeamKeys.has(tileKey(tile.pos, tile.normal)) && shieldCharges <= 0) {
    return false;
  }
  return true;
}

function canCrateEnterTile(
  tile: TileState,
  incomingForward: Vec3,
  player: PlayerState,
  heldLinks: ReadonlySet<string>,
  poweredLinks: ReadonlySet<string>
): { allowed: boolean; fillsVoid: boolean } {
  if (tile.type === 'void') {
    return { allowed: true, fillsVoid: true };
  }
  if (tile.type === 'bridge' && !isBridgeActive(tile, heldLinks, poweredLinks)) {
    return { allowed: true, fillsVoid: true };
  }
  if (
    tile.type === 'pillar' ||
    tile.type === 'cracked' ||
    tile.type === 'emitter' ||
    tile.type === 'exit'
  ) {
    return { allowed: false, fillsVoid: false };
  }
  if (tile.type === 'gate' && (!tile.color || !player.keycards.includes(tile.color))) {
    return { allowed: false, fillsVoid: false };
  }
  if (tile.type === 'oneWay' && tile.dir && !vecEq(tile.dir, incomingForward)) {
    return { allowed: false, fillsVoid: false };
  }
  return { allowed: true, fillsVoid: false };
}

export function getValidMoves(state: GameState): ValidMoveOption[] {
  if (state.won) return [];

  const { player, tiles, totalKeys, cubeSize, crates, activeBeamKeys, heldLinks, poweredLinks } =
    state;
  const currentTile = tiles.get(tileKey(player.pos, player.normal));
  if (!currentTile) return [];

  const options: ValidMoveOption[] = [];
  for (const stepDir of getTangentDirs(player.normal)) {
    if (currentTile.type === 'oneWay' && currentTile.dir && !vecEq(currentTile.dir, stepDir)) {
      continue;
    }

    const s1 = stepOneTile(player.pos, player.normal, stepDir, cubeSize);
    const dest1 = tiles.get(tileKey(s1.pos, s1.normal));
    const crate1 = findCrateAt(crates, s1.pos, s1.normal);

    if (dest1) {
      if (crate1) {
        // Check pushing the crate 1 tile further in s1.forward
        const playerCanStandOnDest1 = canEnterTile(
          dest1,
          s1.forward,
          player.keysCollected,
          totalKeys,
          player.keycards,
          heldLinks,
          poweredLinks,
          activeBeamKeys,
          player.shieldCharges
        );
        if (playerCanStandOnDest1) {
          const cNext = stepOneTile(crate1.pos, crate1.normal, s1.forward, cubeSize);
          const crateDestTile = tiles.get(tileKey(cNext.pos, cNext.normal));
          const blockingCrate = findCrateAt(crates, cNext.pos, cNext.normal);
          if (crateDestTile && !blockingCrate) {
            const crateCheck = canCrateEnterTile(
              crateDestTile,
              cNext.forward,
              player,
              heldLinks,
              poweredLinks
            );
            if (crateCheck.allowed) {
              options.push({
                stepDir,
                useHop: false,
                targetPos: s1.pos,
                targetNormal: s1.normal,
                targetForward: s1.forward,
                wrapped: s1.wrapped,
                pushesCrate: true,
                crateTargetPos: cNext.pos,
                crateTargetNormal: cNext.normal,
                consumesShield: activeBeamKeys.has(tileKey(s1.pos, s1.normal)),
              });
            }
          }
        }
      } else if (
        canEnterTile(
          dest1,
          s1.forward,
          player.keysCollected,
          totalKeys,
          player.keycards,
          heldLinks,
          poweredLinks,
          activeBeamKeys,
          player.shieldCharges
        )
      ) {
        options.push({
          stepDir,
          useHop: false,
          targetPos: s1.pos,
          targetNormal: s1.normal,
          targetForward: s1.forward,
          wrapped: s1.wrapped,
          consumesShield: activeBeamKeys.has(tileKey(s1.pos, s1.normal)),
        });
      }
    }

    if (player.hopCharges > 0) {
      const s2 = stepOneTile(s1.pos, s1.normal, s1.forward, cubeSize);
      const dest2 = tiles.get(tileKey(s2.pos, s2.normal));
      const crate2 = findCrateAt(crates, s2.pos, s2.normal);
      if (
        dest2 &&
        !crate2 &&
        canEnterTile(
          dest2,
          s2.forward,
          player.keysCollected,
          totalKeys,
          player.keycards,
          heldLinks,
          poweredLinks,
          activeBeamKeys,
          player.shieldCharges
        )
      ) {
        options.push({
          stepDir,
          useHop: true,
          targetPos: s2.pos,
          targetNormal: s2.normal,
          targetForward: s2.forward,
          wrapped: s1.wrapped || s2.wrapped,
          jumpedOver: { pos: s1.pos, normal: s1.normal },
          consumesShield: activeBeamKeys.has(tileKey(s2.pos, s2.normal)),
        });
      }
    }
  }

  return options;
}

export function toggleHopActive(state: GameState): GameState {
  if (state.won || state.player.hopCharges <= 0) {
    return state;
  }
  return {
    ...state,
    player: {
      ...state.player,
      hopActive: !state.player.hopActive,
    },
  };
}

function applySliceRotation(
  tiles: Map<TileKey, TileState>,
  cubies: CubieState[],
  crates: CrateState[],
  player: PlayerState,
  rot: SliceRotation,
  cubeSize: number
): {
  tiles: Map<TileKey, TileState>;
  cubies: CubieState[];
  crates: CrateState[];
  player: PlayerState;
  playerRode: boolean;
} {
  const rotMat = rotationMat3(rot);

  const nextCubies: CubieState[] = cubies.map((c) => {
    if (getCoord(c.pos, rot.axis) !== rot.layer) {
      return c;
    }
    return {
      id: c.id,
      pos: rotateVec3(c.pos, rot, cubeSize),
      mat: mulMat3(rotMat, c.mat),
    };
  });

  const nextTiles = new Map<TileKey, TileState>();
  for (const tile of tiles.values()) {
    if (getCoord(tile.pos, rot.axis) !== rot.layer) {
      nextTiles.set(tileKey(tile.pos, tile.normal), tile);
      continue;
    }
    const newPos = rotateVec3(tile.pos, rot, cubeSize);
    const newNormal = rotateVec3(tile.normal, rot);
    const newDir = tile.dir ? rotateVec3(tile.dir, rot) : undefined;
    nextTiles.set(tileKey(newPos, newNormal), {
      ...tile,
      pos: newPos,
      normal: newNormal,
      dir: newDir,
    });
  }

  const nextCrates: CrateState[] = crates.map((c) => {
    if (getCoord(c.pos, rot.axis) !== rot.layer) {
      return c;
    }
    return {
      id: c.id,
      pos: rotateVec3(c.pos, rot, cubeSize),
      normal: rotateVec3(c.normal, rot),
    };
  });

  const playerRode = getCoord(player.pos, rot.axis) === rot.layer;
  const nextPlayer: PlayerState = playerRode
    ? {
        ...player,
        pos: rotateVec3(player.pos, rot, cubeSize),
        normal: rotateVec3(player.normal, rot),
        forward: rotateVec3(player.forward, rot),
      }
    : player;

  return {
    tiles: nextTiles,
    cubies: nextCubies,
    crates: nextCrates,
    player: nextPlayer,
    playerRode,
  };
}

function collectPickupOnTile(
  tiles: Map<TileKey, TileState>,
  player: PlayerState,
  events: GameEvent[]
): PlayerState {
  const lk = tileKey(player.pos, player.normal);
  const landTile = tiles.get(lk);
  if (!landTile?.pickup) return player;

  const picked = landTile.pickup;
  const pickedColor = landTile.pickupColor;
  let nextPlayer = player;
  if (picked === 'key') {
    nextPlayer = { ...nextPlayer, keysCollected: nextPlayer.keysCollected + 1 };
  } else if (picked === 'hop') {
    nextPlayer = { ...nextPlayer, hopCharges: nextPlayer.hopCharges + 1 };
  } else if (picked === 'shield') {
    nextPlayer = { ...nextPlayer, shieldCharges: nextPlayer.shieldCharges + 1 };
  } else if (picked === 'keycard' && pickedColor) {
    if (!nextPlayer.keycards.includes(pickedColor)) {
      const nextCards = [...nextPlayer.keycards, pickedColor].sort();
      nextPlayer = { ...nextPlayer, keycards: nextCards };
    }
  }

  const { pickup: _removed, pickupColor: _removedCol, ...rest } = landTile;
  tiles.set(lk, rest);
  events.push({
    kind: 'pickup',
    pickup: picked,
    color: pickedColor,
    pos: player.pos,
    normal: player.normal,
  });

  return nextPlayer;
}

export function stepPlayer(
  state: GameState,
  stepDir: Vec3,
  useHop?: boolean
): StepResult {
  if (state.won) {
    return { state, moved: false, events: [] };
  }

  const effectiveHop = useHop ?? state.player.hopActive;
  const validOptions = getValidMoves(state);
  const chosen = validOptions.find(
    (opt) => vecEq(opt.stepDir, stepDir) && opt.useHop === effectiveHop
  );

  if (!chosen) {
    return { state, moved: false, events: [] };
  }

  const { cubeSize, totalKeys } = state;
  const events: GameEvent[] = [];
  let tiles = new Map<TileKey, TileState>(state.tiles);
  let cubies = [...state.cubies];
  let crates = [...state.crates];

  const prevPos = state.player.pos;
  const prevNormal = state.player.normal;

  let player: PlayerState = {
    ...state.player,
    pos: chosen.targetPos,
    normal: chosen.targetNormal,
    forward: chosen.targetForward,
    hopCharges: chosen.useHop ? state.player.hopCharges - 1 : state.player.hopCharges,
    hopActive: false,
  };

  const nextMoves = state.moves + 1;

  // 1. Move & optional Crate push
  if (chosen.pushesCrate && chosen.crateTargetPos && chosen.crateTargetNormal) {
    const crateIdx = crates.findIndex(
      (c) => vecEq(c.pos, chosen.targetPos) && vecEq(c.normal, chosen.targetNormal)
    );
    if (crateIdx >= 0) {
      const crate = crates[crateIdx]!;
      const crateDestKey = tileKey(chosen.crateTargetPos, chosen.crateTargetNormal);
      const crateDestTile = tiles.get(crateDestKey);
      const wrapped = !vecEq(crate.normal, chosen.crateTargetNormal);
      const isRetractedBridge =
        crateDestTile?.type === 'bridge' &&
        !isBridgeActive(crateDestTile, state.heldLinks, state.poweredLinks);
      const fillsVoid = crateDestTile?.type === 'void' || Boolean(isRetractedBridge);

      if (fillsVoid && crateDestTile) {
        tiles.set(crateDestKey, {
          pos: crateDestTile.pos,
          normal: crateDestTile.normal,
          type: 'standard',
        });
        crates.splice(crateIdx, 1);
      } else {
        crates[crateIdx] = {
          id: crate.id,
          pos: chosen.crateTargetPos,
          normal: chosen.crateTargetNormal,
        };
      }

      // If crate left a switch, ensure that linkId is deactivated when no longer held
      const crateOldTile = tiles.get(tileKey(crate.pos, crate.normal));
      if (crateOldTile?.type === 'switch' && crateOldTile.linkId) {
        for (const [tk, tv] of tiles.entries()) {
          if (tv.type === 'bridge' && tv.linkId === crateOldTile.linkId && tv.active) {
            tiles.set(tk, { ...tv, active: false });
          }
        }
      }

      events.push({
        kind: 'pushCrate',
        crateId: crate.id,
        fromPos: crate.pos,
        fromNormal: crate.normal,
        toPos: chosen.crateTargetPos,
        toNormal: chosen.crateTargetNormal,
        wrapped,
        filledVoid: fillsVoid,
      });
    }
  }

  events.push({
    kind: 'move',
    fromPos: prevPos,
    fromNormal: prevNormal,
    toPos: player.pos,
    toNormal: player.normal,
    wrapped: chosen.wrapped,
    hopped: chosen.useHop,
    jumpedOver: chosen.jumpedOver,
  });

  if (chosen.consumesShield) {
    player = { ...player, shieldCharges: Math.max(0, player.shieldCharges - 1) };
    events.push({
      kind: 'shieldAbsorb',
      pos: player.pos,
      normal: player.normal,
    });
  }

  // 2. Leave-tile effect: reinforced -> fragile, fragile -> void
  const prevKey = tileKey(prevPos, prevNormal);
  const prevTile = tiles.get(prevKey);
  if (prevTile?.type === 'reinforced') {
    tiles.set(prevKey, {
      ...prevTile,
      type: 'fragile',
    });
    events.push({
      kind: 'degradeReinforced',
      pos: prevPos,
      normal: prevNormal,
    });
  } else if (prevTile?.type === 'fragile') {
    tiles.set(prevKey, {
      ...prevTile,
      type: 'void',
    });
    events.push({
      kind: 'shatterFragile',
      pos: prevPos,
      normal: prevNormal,
    });
  }

  // Recompute dynamic links & beams before landing chain
  let heldLinks = computeHeldLinks(tiles, crates, player.pos, player.normal);
  let laserState = computeLasers(tiles, crates, cubeSize);

  // 3. Collect pickup on initial landing tile
  player = collectPickupOnTile(tiles, player, events);

  // 4. Landing-tile & chain effects (with cycle guard)
  const maxChain = 4 * cubeSize;
  const visitedChain = new Set<string>();

  for (let chain = 0; chain < maxChain; chain++) {
    const landKey = tileKey(player.pos, player.normal);
    const landTile = tiles.get(landKey);
    if (!landTile) break;

    const chainSig = `${landKey}|${player.forward.x},${player.forward.y},${player.forward.z}|${crates.length}`;

    if (landTile.type === 'detonator') {
      const destroyed: Array<{ pos: Vec3; normal: Vec3 }> = [];
      for (const [k, t] of tiles.entries()) {
        if (t.type !== 'cracked') continue;
        const match = landTile.linkId
          ? t.linkId === landTile.linkId
          : manhattanVec3(t.pos, landTile.pos) <= 1 &&
            (vecEq(t.normal, landTile.normal) || vecEq(t.pos, landTile.pos));
        if (match) {
          tiles.set(k, {
            pos: t.pos,
            normal: t.normal,
            type: 'standard',
          });
          destroyed.push({ pos: t.pos, normal: t.normal });
        }
      }
      tiles.set(landKey, {
        pos: landTile.pos,
        normal: landTile.normal,
        type: 'standard',
      });
      events.push({
        kind: 'detonate',
        padPos: landTile.pos,
        padNormal: landTile.normal,
        destroyed,
      });
      laserState = computeLasers(tiles, crates, cubeSize);
      break;
    }

    if (landTile.type === 'switch' && landTile.linkId && landTile.mode !== 'hold') {
      for (const [k, t] of tiles.entries()) {
        if (t.type === 'bridge' && t.linkId === landTile.linkId) {
          tiles.set(k, { ...t, active: !t.active });
        }
      }
      events.push({
        kind: 'toggleSwitch',
        pos: landTile.pos,
        normal: landTile.normal,
        linkId: landTile.linkId,
      });
      break;
    }

    if (landTile.type === 'teleporter' && landTile.pairId) {
      let twin: TileState | undefined;
      for (const t of tiles.values()) {
        if (
          t.type === 'teleporter' &&
          t.pairId === landTile.pairId &&
          !(vecEq(t.pos, landTile.pos) && vecEq(t.normal, landTile.normal))
        ) {
          twin = t;
          break;
        }
      }
      if (
        twin &&
        !findCrateAt(crates, twin.pos, twin.normal) &&
        canEnterTile(
          twin,
          player.forward,
          player.keysCollected,
          totalKeys,
          player.keycards,
          heldLinks,
          laserState.poweredLinks,
          laserState.activeBeamKeys,
          player.shieldCharges
        )
      ) {
        const fromPos = player.pos;
        const fromNormal = player.normal;
        const nextForward =
          dotVec3(player.forward, twin.normal) === 0
            ? player.forward
            : getTangentDirs(twin.normal)[0]!;
        player = {
          ...player,
          pos: twin.pos,
          normal: twin.normal,
          forward: nextForward,
        };
        events.push({
          kind: 'teleport',
          fromPos,
          fromNormal,
          toPos: twin.pos,
          toNormal: twin.normal,
          pairId: landTile.pairId,
        });
        const twinKey = tileKey(twin.pos, twin.normal);
        if (laserState.activeBeamKeys.has(twinKey)) {
          player = { ...player, shieldCharges: Math.max(0, player.shieldCharges - 1) };
          events.push({ kind: 'shieldAbsorb', pos: twin.pos, normal: twin.normal });
        }
        player = collectPickupOnTile(tiles, player, events);
      }
      break;
    }

    if (landTile.type === 'rotator' && landTile.rotation) {
      const rotated = applySliceRotation(
        tiles,
        cubies,
        crates,
        player,
        landTile.rotation,
        cubeSize
      );
      tiles = rotated.tiles;
      cubies = rotated.cubies;
      crates = rotated.crates;
      player = rotated.player;
      events.push({
        kind: 'sliceRotate',
        rotation: landTile.rotation,
        playerRode: rotated.playerRode,
        newPlayerPos: player.pos,
        newPlayerNormal: player.normal,
        newPlayerForward: player.forward,
      });
      heldLinks = computeHeldLinks(tiles, crates, player.pos, player.normal);
      laserState = computeLasers(tiles, crates, cubeSize);
      break;
    }

    if (landTile.type === 'conveyor' && landTile.dir) {
      if (visitedChain.has(chainSig)) break;
      visitedChain.add(chainSig);

      const sConv = stepOneTile(player.pos, player.normal, landTile.dir, cubeSize);
      const convDest = tiles.get(tileKey(sConv.pos, sConv.normal));
      if (
        convDest &&
        !findCrateAt(crates, sConv.pos, sConv.normal) &&
        canEnterTile(
          convDest,
          sConv.forward,
          player.keysCollected,
          totalKeys,
          player.keycards,
          heldLinks,
          laserState.poweredLinks,
          laserState.activeBeamKeys,
          player.shieldCharges
        )
      ) {
        const fromPos = player.pos;
        const fromNormal = player.normal;
        player = {
          ...player,
          pos: sConv.pos,
          normal: sConv.normal,
          forward: sConv.forward,
        };
        events.push({
          kind: 'conveyorPush',
          fromPos,
          fromNormal,
          toPos: player.pos,
          toNormal: player.normal,
          wrapped: sConv.wrapped,
        });
        const convDestKey = tileKey(player.pos, player.normal);
        if (laserState.activeBeamKeys.has(convDestKey)) {
          player = { ...player, shieldCharges: Math.max(0, player.shieldCharges - 1) };
          events.push({ kind: 'shieldAbsorb', pos: player.pos, normal: player.normal });
        }
        player = collectPickupOnTile(tiles, player, events);
        heldLinks = computeHeldLinks(tiles, crates, player.pos, player.normal);
        continue;
      }
      break;
    }

    if (landTile.type === 'ice') {
      if (visitedChain.has(chainSig)) break;
      visitedChain.add(chainSig);

      const slideSteps: IceSlideStep[] = [];
      const slideSeen = new Set<string>();
      slideSeen.add(
        `${tileKey(player.pos, player.normal)}|${player.forward.x},${player.forward.y},${player.forward.z}`
      );

      let keepSliding = true;
      while (keepSliding) {
        const sNext = stepOneTile(player.pos, player.normal, player.forward, cubeSize);
        const nextK = tileKey(sNext.pos, sNext.normal);
        const nextTile = tiles.get(nextK);
        if (
          !nextTile ||
          findCrateAt(crates, sNext.pos, sNext.normal) ||
          !canEnterTile(
            nextTile,
            sNext.forward,
            player.keysCollected,
            totalKeys,
            player.keycards,
            heldLinks,
            laserState.poweredLinks,
            laserState.activeBeamKeys,
            player.shieldCharges
          )
        ) {
          break;
        }

        const slideSig = `${nextK}|${sNext.forward.x},${sNext.forward.y},${sNext.forward.z}`;
        if (slideSeen.has(slideSig)) {
          break;
        }
        slideSeen.add(slideSig);

        player = {
          ...player,
          pos: sNext.pos,
          normal: sNext.normal,
          forward: sNext.forward,
        };
        slideSteps.push({
          pos: sNext.pos,
          normal: sNext.normal,
          forward: sNext.forward,
          wrapped: sNext.wrapped,
        });

        if (laserState.activeBeamKeys.has(nextK)) {
          player = { ...player, shieldCharges: Math.max(0, player.shieldCharges - 1) };
          events.push({ kind: 'shieldAbsorb', pos: sNext.pos, normal: sNext.normal });
        }
        player = collectPickupOnTile(tiles, player, events);
        heldLinks = computeHeldLinks(tiles, crates, player.pos, player.normal);

        if (nextTile.type !== 'ice') {
          keepSliding = false;
        }
      }

      if (slideSteps.length > 0) {
        events.push({
          kind: 'iceSlide',
          steps: slideSteps,
        });
        const stoppedTile = tiles.get(tileKey(player.pos, player.normal));
        if (stoppedTile && stoppedTile.type !== 'ice') {
          continue;
        }
      }
      break;
    }

    if (landTile.type === 'spring') {
      if (visitedChain.has(chainSig)) break;
      visitedChain.add(chainSig);

      const s1 = stepOneTile(player.pos, player.normal, player.forward, cubeSize);
      const s2 = stepOneTile(s1.pos, s1.normal, s1.forward, cubeSize);
      const s2Key = tileKey(s2.pos, s2.normal);
      const s2Tile = tiles.get(s2Key);
      if (
        s2Tile &&
        !findCrateAt(crates, s2.pos, s2.normal) &&
        canEnterTile(
          s2Tile,
          s2.forward,
          player.keysCollected,
          totalKeys,
          player.keycards,
          heldLinks,
          laserState.poweredLinks,
          laserState.activeBeamKeys,
          player.shieldCharges
        )
      ) {
        const fromPos = player.pos;
        const fromNormal = player.normal;
        player = {
          ...player,
          pos: s2.pos,
          normal: s2.normal,
          forward: s2.forward,
        };
        events.push({
          kind: 'springLaunch',
          fromPos,
          fromNormal,
          toPos: player.pos,
          toNormal: player.normal,
          wrapped: s1.wrapped || s2.wrapped,
          jumpedOver: { pos: s1.pos, normal: s1.normal },
        });
        if (laserState.activeBeamKeys.has(s2Key)) {
          player = { ...player, shieldCharges: Math.max(0, player.shieldCharges - 1) };
          events.push({ kind: 'shieldAbsorb', pos: player.pos, normal: player.normal });
        }
        player = collectPickupOnTile(tiles, player, events);
        heldLinks = computeHeldLinks(tiles, crates, player.pos, player.normal);
        continue;
      }
      break;
    }

    break;
  }

  // 5. Final laser & link state recomputation
  heldLinks = computeHeldLinks(tiles, crates, player.pos, player.normal);
  laserState = computeLasers(tiles, crates, cubeSize);

  // 6. Win check
  const finalTile = tiles.get(tileKey(player.pos, player.normal));
  let won = false;
  if (finalTile?.type === 'exit' && player.keysCollected >= totalKeys) {
    won = true;
    events.push({
      kind: 'win',
      moves: nextMoves,
      par: state.par,
    });
  }

  const nextState: GameState = {
    ...state,
    moves: nextMoves,
    won,
    player,
    tiles,
    cubies,
    crates,
    activeBeams: laserState.activeBeams,
    activeBeamKeys: laserState.activeBeamKeys,
    poweredLinks: laserState.poweredLinks,
    heldLinks,
  };

  return {
    state: nextState,
    moved: true,
    events,
  };
}

/**
 * Deterministic state hash used by BFS/A* solvability verification.
 * Captures player position/normal/inventory, crates, active links, and all non-standard or pickup-bearing tiles.
 */
export function canonicalStateHash(state: GameState): string {
  const { player } = state;
  const cards = player.keycards.join(',');
  const pPart = `P:${player.pos.x},${player.pos.y},${player.pos.z}|${player.normal.x},${player.normal.y},${player.normal.z}|K${player.keysCollected}|H${player.hopCharges}|S${player.shieldCharges}|C(${cards})`;

  const crateParts = state.crates
    .map((c) => `${c.pos.x},${c.pos.y},${c.pos.z}|${c.normal.x},${c.normal.y},${c.normal.z}`)
    .sort()
    .join(',');

  const heldPart = Array.from(state.heldLinks).sort().join(',');

  const tileParts: string[] = [];
  const keys = Array.from(state.tiles.keys()).sort();
  for (const k of keys) {
    const t = state.tiles.get(k)!;
    if (t.type === 'standard' && !t.pickup) continue;
    let entry = `${k}=${t.type}`;
    if (t.dir) entry += `:d(${t.dir.x},${t.dir.y},${t.dir.z})`;
    if (t.rotation) entry += `:r(${t.rotation.axis},${t.rotation.layer},${t.rotation.turns})`;
    if (t.pairId) entry += `:p(${t.pairId})`;
    if (t.linkId) entry += `:l(${t.linkId})`;
    if (t.mode) entry += `:m(${t.mode})`;
    if (t.active) entry += `:a(1)`;
    if (t.color) entry += `:c(${t.color})`;
    if (t.pickup) entry += `:i(${t.pickup}${t.pickupColor ? ':' + t.pickupColor : ''})`;
    tileParts.push(entry);
  }
  return `${pPart};R:${crateParts};L:${heldPart};${tileParts.join(';')}`;
}

