export type Axis = 'x' | 'y' | 'z';
export type Layer = number;
export type Turns = 1 | -1;
export type CoordMode = 'centered' | 'grid';
export type KeycardColor = 'red' | 'cyan' | 'gold';
export type SwitchMode = 'toggle' | 'hold';

export const MIN_CUBE_SIZE = 2;
export const MAX_CUBE_SIZE = 10;

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export type TileKey = string;

export interface SliceRotation {
  readonly axis: Axis;
  readonly layer: Layer;
  readonly turns: Turns;
}

export type TileType =
  | 'standard'
  | 'pillar'
  | 'cracked'
  | 'oneWay'
  | 'fragile'
  | 'reinforced'
  | 'void'
  | 'rotator'
  | 'teleporter'
  | 'detonator'
  | 'ice'
  | 'conveyor'
  | 'spring'
  | 'switch'
  | 'bridge'
  | 'emitter'
  | 'receiver'
  | 'gate'
  | 'exit';

export type PickupType = 'key' | 'hop' | 'shield' | 'keycard';

export interface TileState {
  readonly pos: Vec3;
  readonly normal: Vec3;
  readonly type: TileType;
  readonly dir?: Vec3;
  readonly rotation?: SliceRotation;
  readonly pairId?: string;
  readonly linkId?: string;
  readonly mode?: SwitchMode;
  readonly active?: boolean;
  readonly color?: KeycardColor;
  readonly pickup?: PickupType;
  readonly pickupColor?: KeycardColor;
}

export type Mat3 = readonly [
  number, number, number,
  number, number, number,
  number, number, number
];

export interface CubieState {
  readonly id: string;
  readonly pos: Vec3;
  readonly mat: Mat3;
}

export interface CrateState {
  readonly id: string;
  readonly pos: Vec3;
  readonly normal: Vec3;
}

export interface CrateSpec {
  readonly pos: Vec3;
  readonly normal: Vec3;
}

export interface LaserBeamSegment {
  readonly pos: Vec3;
  readonly normal: Vec3;
  readonly dir: Vec3;
}

export interface PlayerState {
  readonly pos: Vec3;
  readonly normal: Vec3;
  readonly forward: Vec3;
  readonly keysCollected: number;
  readonly hopCharges: number;
  readonly hopActive: boolean;
  readonly shieldCharges: number;
  readonly keycards: readonly KeycardColor[];
}

export interface TileSpec {
  readonly pos: Vec3;
  readonly normal: Vec3;
  readonly type?: TileType;
  readonly dir?: Vec3;
  readonly rotation?: SliceRotation;
  readonly pairId?: string;
  readonly linkId?: string;
  readonly mode?: SwitchMode;
  readonly active?: boolean;
  readonly color?: KeycardColor;
  readonly pickup?: PickupType;
  readonly pickupColor?: KeycardColor;
}

export interface LevelDefinition {
  readonly id: number;
  readonly chapter?: number;
  readonly cubeSize?: number;
  readonly coordMode?: CoordMode;
  readonly title: string;
  readonly subtitle: string;
  readonly hint: string;
  readonly par: number;
  readonly start: {
    readonly pos: Vec3;
    readonly normal: Vec3;
    readonly forward: Vec3;
  };
  readonly tiles: readonly TileSpec[];
  readonly crates?: readonly CrateSpec[];
}

export interface GameState {
  readonly levelId: number;
  readonly levelTitle: string;
  readonly cubeSize: number;
  readonly par: number;
  readonly moves: number;
  readonly totalKeys: number;
  readonly won: boolean;
  readonly player: PlayerState;
  readonly tiles: ReadonlyMap<TileKey, TileState>;
  readonly cubies: readonly CubieState[];
  readonly crates: readonly CrateState[];
  readonly activeBeams: readonly LaserBeamSegment[];
  readonly activeBeamKeys: ReadonlySet<TileKey>;
  readonly poweredLinks: ReadonlySet<string>;
  readonly heldLinks: ReadonlySet<string>;
}

export interface ValidMoveOption {
  readonly stepDir: Vec3;
  readonly useHop: boolean;
  readonly targetPos: Vec3;
  readonly targetNormal: Vec3;
  readonly targetForward: Vec3;
  readonly wrapped: boolean;
  readonly jumpedOver?: { readonly pos: Vec3; readonly normal: Vec3 };
  readonly pushesCrate?: boolean;
  readonly crateTargetPos?: Vec3;
  readonly crateTargetNormal?: Vec3;
  readonly consumesShield?: boolean;
}

export interface IceSlideStep {
  readonly pos: Vec3;
  readonly normal: Vec3;
  readonly forward: Vec3;
  readonly wrapped: boolean;
}

export type GameEvent =
  | {
      readonly kind: 'move';
      readonly fromPos: Vec3;
      readonly fromNormal: Vec3;
      readonly toPos: Vec3;
      readonly toNormal: Vec3;
      readonly wrapped: boolean;
      readonly hopped: boolean;
      readonly jumpedOver?: { readonly pos: Vec3; readonly normal: Vec3 };
    }
  | {
      readonly kind: 'pushCrate';
      readonly crateId: string;
      readonly fromPos: Vec3;
      readonly fromNormal: Vec3;
      readonly toPos: Vec3;
      readonly toNormal: Vec3;
      readonly wrapped: boolean;
      readonly filledVoid: boolean;
    }
  | {
      readonly kind: 'degradeReinforced';
      readonly pos: Vec3;
      readonly normal: Vec3;
    }
  | {
      readonly kind: 'shatterFragile';
      readonly pos: Vec3;
      readonly normal: Vec3;
    }
  | {
      readonly kind: 'pickup';
      readonly pickup: PickupType;
      readonly color?: KeycardColor;
      readonly pos: Vec3;
      readonly normal: Vec3;
    }
  | {
      readonly kind: 'shieldAbsorb';
      readonly pos: Vec3;
      readonly normal: Vec3;
    }
  | {
      readonly kind: 'detonate';
      readonly padPos: Vec3;
      readonly padNormal: Vec3;
      readonly destroyed: ReadonlyArray<{ readonly pos: Vec3; readonly normal: Vec3 }>;
    }
  | {
      readonly kind: 'toggleSwitch';
      readonly pos: Vec3;
      readonly normal: Vec3;
      readonly linkId: string;
    }
  | {
      readonly kind: 'teleport';
      readonly fromPos: Vec3;
      readonly fromNormal: Vec3;
      readonly toPos: Vec3;
      readonly toNormal: Vec3;
      readonly pairId: string;
    }
  | {
      readonly kind: 'sliceRotate';
      readonly rotation: SliceRotation;
      readonly playerRode: boolean;
      readonly newPlayerPos: Vec3;
      readonly newPlayerNormal: Vec3;
      readonly newPlayerForward: Vec3;
    }
  | {
      readonly kind: 'conveyorPush';
      readonly fromPos: Vec3;
      readonly fromNormal: Vec3;
      readonly toPos: Vec3;
      readonly toNormal: Vec3;
      readonly wrapped: boolean;
    }
  | {
      readonly kind: 'iceSlide';
      readonly steps: readonly IceSlideStep[];
    }
  | {
      readonly kind: 'springLaunch';
      readonly fromPos: Vec3;
      readonly fromNormal: Vec3;
      readonly toPos: Vec3;
      readonly toNormal: Vec3;
      readonly wrapped: boolean;
      readonly jumpedOver?: { readonly pos: Vec3; readonly normal: Vec3 };
    }
  | {
      readonly kind: 'win';
      readonly moves: number;
      readonly par: number;
    };

export interface StepResult {
  readonly state: GameState;
  readonly moved: boolean;
  readonly events: readonly GameEvent[];
}
