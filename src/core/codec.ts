import { createGameState } from './engine';
import { fromCenteredLayer, fromCenteredPos, isCenteredSurfaceTile } from './math';
import type { LevelDefinition, TileSpec } from './types';

const SHARE_PREFIX = 'cubed2:';

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]!);
  }
  const b64 = btoa(bin);
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(b64url: string): string {
  let b64 = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (b64.length % 4 !== 0) b64 += '=';

  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Normalizes any LevelDefinition (including legacy centered 3x3) into canonical grid coordinates
 * and strips redundant 'standard' tiles with no pickups.
 */
export function normalizeLevelForExport(level: LevelDefinition): LevelDefinition {
  const cubeSize = level.cubeSize ?? 3;
  const useCentered =
    level.coordMode === 'centered' ||
    (level.coordMode === undefined &&
      cubeSize === 3 &&
      isCenteredSurfaceTile(level.start.pos, level.start.normal));

  const mapPos = (p: TileSpec['pos']) => (useCentered ? fromCenteredPos(p, cubeSize) : p);

  const tiles: TileSpec[] = [];
  for (const t of level.tiles) {
    const type = t.type ?? 'standard';
    if (type === 'standard' && !t.pickup) continue;
    tiles.push({
      ...t,
      type,
      pos: mapPos(t.pos),
      rotation:
        t.rotation && useCentered
          ? { ...t.rotation, layer: fromCenteredLayer(t.rotation.layer, cubeSize) }
          : t.rotation,
    });
  }

  return {
    id: level.id,
    cubeSize,
    coordMode: 'grid',
    title: level.title,
    subtitle: level.subtitle,
    hint: level.hint,
    par: level.par,
    start: {
      pos: mapPos(level.start.pos),
      normal: level.start.normal,
      forward: level.start.forward,
    },
    tiles,
    crates: level.crates?.map((c) => ({ pos: mapPos(c.pos), normal: c.normal })),
  };
}

export function encodeLevelShareCode(level: LevelDefinition): string {
  const clean = normalizeLevelForExport(level);
  const json = JSON.stringify(clean);
  return `${SHARE_PREFIX}${toBase64Url(json)}`;
}

export function decodeLevelInput(raw: string): LevelDefinition {
  const trimmed = raw.trim();
  let jsonStr: string;
  if (trimmed.startsWith(SHARE_PREFIX)) {
    jsonStr = fromBase64Url(trimmed.slice(SHARE_PREFIX.length));
  } else if (trimmed.startsWith('{')) {
    jsonStr = trimmed;
  } else {
    // Allow raw base64url without prefix
    jsonStr = fromBase64Url(trimmed);
  }

  const parsed = JSON.parse(jsonStr) as LevelDefinition;
  if (!parsed || typeof parsed !== 'object' || !parsed.start || !Array.isArray(parsed.tiles)) {
    throw new Error('Invalid level payload.');
  }

  const normalized: LevelDefinition = {
    id: typeof parsed.id === 'number' ? parsed.id : 1000,
    cubeSize: typeof parsed.cubeSize === 'number' ? parsed.cubeSize : 3,
    coordMode: parsed.coordMode ?? 'grid',
    title: typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim() : 'Custom Cube',
    subtitle: typeof parsed.subtitle === 'string' ? parsed.subtitle : 'Custom puzzle',
    hint: typeof parsed.hint === 'string' ? parsed.hint : '',
    par: typeof parsed.par === 'number' && parsed.par >= 1 ? Math.round(parsed.par) : 10,
    start: parsed.start,
    tiles: parsed.tiles,
    crates: Array.isArray(parsed.crates) ? parsed.crates : undefined,
  };

  // Validate against core engine
  createGameState(normalized);
  return normalized;
}
