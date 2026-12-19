export const STAGE1_SCHEMA_VERSION = 1 as const;

export type Vec3 = [number, number, number];
export const ACTION_KINDS = ['inspect', 'talk', 'travel'] as const;
export type ActionKind = (typeof ACTION_KINDS)[number];

export const TRIGGER_KINDS = ['click', 'enter-zone'] as const;
export type TriggerKind = (typeof TRIGGER_KINDS)[number];

export const ANCHOR_KINDS = ['spawn', 'arrival', 'interaction', 'door'] as const;
export type AnchorKind = (typeof ANCHOR_KINDS)[number];

export const PRIMITIVE_TYPES = ['ground', 'wall', 'doorFrame', 'box', 'pedestal', 'capsule', 'cylinder'] as const;
export type PrimitiveType = (typeof PRIMITIVE_TYPES)[number];

export interface LayoutPrimitiveBase {
  id: string;
  type: PrimitiveType;
  position: Vec3;
}

export interface GroundPrimitive extends LayoutPrimitiveBase {
  type: 'ground';
  /** Width, thickness and depth in metres. */
  size: Vec3;
}

export interface WallPrimitive extends LayoutPrimitiveBase {
  type: 'wall';
  /** Width, height and depth in metres. */
  size: Vec3;
}

export interface BoxPrimitive extends LayoutPrimitiveBase {
  type: 'box' | 'pedestal';
  size: Vec3;
}

export interface DoorFramePrimitive extends LayoutPrimitiveBase {
  type: 'doorFrame';
  /** Outer width, height and depth in metres. */
  size: Vec3;
  openingWidth: number;
  openingHeight: number;
}

export interface CapsulePrimitive extends LayoutPrimitiveBase {
  type: 'capsule';
  radius: number;
  height: number;
}

export interface CylinderPrimitive extends LayoutPrimitiveBase {
  type: 'cylinder';
  radius: number;
  height: number;
}

export type BlockoutPrimitive =
  | GroundPrimitive
  | WallPrimitive
  | BoxPrimitive
  | DoorFramePrimitive
  | CapsulePrimitive
  | CylinderPrimitive;

export interface SceneAnchor {
  id: string;
  kind: AnchorKind;
  position: Vec3;
  /** Radians around +Y; zero faces -Z. */
  rotationY: number;
  radius?: number;
  label?: string;
}

export interface SceneRecord {
  id: string;
  title: string;
  kind: 'main' | 'subscene';
  parentSceneId: string | null;
  anchors: SceneAnchor[];
  layout: BlockoutPrimitive[];
}

export interface InteractionDefinition {
  id: string;
  sceneId: string;
  anchorId: string;
  action: ActionKind;
  trigger: TriggerKind;
  /** Info, dialogue or target scene ID, selected by action. */
  targetId: string;
  /** For enter-zone travel actions only. */
  targetAnchorId?: string;
  /** For click actions only. */
  targetPrimitiveId?: string;
  /** For click actions only. */
  maxDistance?: number;
  prompt: string;
}

export interface InfoDefinition {
  id: string;
  title: string;
  body: string;
  testOnly: true;
}

export interface DialogueDefinition {
  id: string;
  speakerCharacterId: string;
  lines: string[];
  testOnly: true;
}

export interface CharacterFixtureRecord {
  id: string;
  canonicalName: string;
  testOnly: true;
}

export interface SceneFixtureRecord {
  id: string;
  name: string;
  status: 'blockout';
  testOnly: true;
}

export interface AnchorFixtureRecord {
  id: string;
  sceneId: string;
  kind: AnchorKind;
  position: Vec3;
  rotationY: number;
  radius?: number;
  testOnly: true;
}

export interface BlockoutFixtureSet {
  id: string;
  testOnly: true;
  characters: CharacterFixtureRecord[];
  scenes: SceneFixtureRecord[];
  anchors: AnchorFixtureRecord[];
}

export interface RoadListEntry {
  id: string;
  label: string;
  targetSceneId: string;
  targetAnchorId: string;
  enabled: boolean;
  order: number;
}

export interface WorldManifest {
  schemaVersion: typeof STAGE1_SCHEMA_VERSION;
  worldId: string;
  contentVersion: string;
  title: string;
  testOnly: true;
  entrySceneId: string;
  entryAnchorId: string;
  coordinates: {
    units: 'meters';
    up: 'y';
    handedness: 'right';
  };
  scenes: SceneRecord[];
  interactions: InteractionDefinition[];
  infos: InfoDefinition[];
  dialogues: DialogueDefinition[];
  roadList: RoadListEntry[];
  fixtures: BlockoutFixtureSet;
}

export interface ValidationError {
  code: string;
  file: string;
  recordId?: string;
  field?: string;
  message: string;
}

export type ValidationResult =
  | { ok: true; value: WorldManifest }
  | { ok: false; errors: ValidationError[] };

