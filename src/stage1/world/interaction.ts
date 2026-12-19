import type {
  ActionKind,
  BlockoutPrimitive,
  DialogueDefinition,
  InfoDefinition,
  InteractionDefinition,
  SceneAnchor,
  SceneRecord,
  TriggerKind,
  WorldManifest,
} from "../content/types.ts";
import {
  DEFAULT_MOVEMENT_CONFIG,
  deriveDoorFramePillars,
  type CollisionGeometry,
} from "./collision.ts";

/**
 * Stage 1 interaction evaluation. Pure TypeScript: no DOM, Three.js or
 * hardcoded content ids. Everything is resolved from the validated manifest.
 */

/** Eye height used when the caller does not pass one (matches the movement default). */
export const DEFAULT_EYE_HEIGHT = DEFAULT_MOVEMENT_CONFIG.eyeHeight;

/** Fallback reach when a click interaction omits maxDistance. */
export const DEFAULT_INTERACTION_MAX_DISTANCE = 3.2;

/** Maximum angle between the horizontal facing direction and the anchor direction. */
export const INTERACTION_MAX_ANGLE_RADIANS = (70 * Math.PI) / 180;

/** Facing dot threshold equivalent to the 70 degree limit. */
export const INTERACTION_MIN_FACING_DOT = Math.cos(INTERACTION_MAX_ANGLE_RADIANS);

const SUPPORT_EPSILON = 1e-6;
const SEGMENT_SHRINK = 1e-6;

export type InteractionBlockReason = "too-far" | "behind" | "occluded" | "not-click";

export interface InteractionCandidate {
  /** The content interaction record being evaluated. */
  interaction: InteractionDefinition;
  interactionId: string;
  sceneId: string;
  anchorId: string;
  trigger: TriggerKind;
  action: ActionKind;
  targetId: string;
  targetPrimitiveId: string | null;
  prompt: string;
  anchor: SceneAnchor | null;
  targetPrimitive: BlockoutPrimitive | null;
  available: boolean;
  reason: InteractionBlockReason | null;
  /** XZ distance from the player to the interaction anchor (Infinity when unresolved). */
  distance: number;
  maxDistance: number;
  /** Horizontal facing dot: 1 is straight ahead, -1 is directly behind. */
  facingDot: number;
  /** Angle between facing and anchor direction in radians. */
  angle: number;
}

export interface InteractionPlayerView {
  x: number;
  z: number;
  yaw: number;
  pitch?: number;
}

export interface EvaluateInteractionsArgs {
  manifest: WorldManifest;
  sceneId: string;
  player: InteractionPlayerView;
  eyeHeight?: number;
  /** Optional collision geometry; when provided only its obstacle ids count as sight blockers. */
  geometry?: CollisionGeometry;
}

/** Axis-aligned 3D sight blocker derived from one layout primitive. */
export interface SightOccluder {
  /** Collider id: the primitive id, or the pillar id for a doorFrame. */
  id: string;
  primitiveId: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

/**
 * Build axis-aligned box occluders for line-of-sight checks from the layout.
 * Walls, boxes, pedestals and doorFrame pillars use their box extents; capsules
 * and cylinders use the bounding box of their cylinder/radius footprint. The
 * floor and the doorFrame lintel never occlude.
 */
export function deriveSightOccluders(scene: SceneRecord): SightOccluder[] {
  const occluders: SightOccluder[] = [];
  for (const primitive of scene.layout) {
    const [x, y, z] = primitive.position;
    if (primitive.type === "wall" || primitive.type === "box" || primitive.type === "pedestal") {
      occluders.push({
        id: primitive.id,
        primitiveId: primitive.id,
        minX: x - primitive.size[0] / 2,
        maxX: x + primitive.size[0] / 2,
        minY: y - primitive.size[1] / 2,
        maxY: y + primitive.size[1] / 2,
        minZ: z - primitive.size[2] / 2,
        maxZ: z + primitive.size[2] / 2,
      });
      continue;
    }
    if (primitive.type === "cylinder" || primitive.type === "capsule") {
      const radius = primitive.radius;
      const halfHeight = primitive.height / 2;
      occluders.push({
        id: primitive.id,
        primitiveId: primitive.id,
        minX: x - radius,
        maxX: x + radius,
        minY: y - halfHeight,
        maxY: y + halfHeight,
        minZ: z - radius,
        maxZ: z + radius,
      });
      continue;
    }
    if (primitive.type === "doorFrame") {
      for (const pillar of deriveDoorFramePillars(primitive)) {
        occluders.push({
          id: pillar.id,
          primitiveId: primitive.id,
          minX: pillar.minX,
          maxX: pillar.maxX,
          minY: pillar.centerY - pillar.height / 2,
          maxY: pillar.centerY + pillar.height / 2,
          minZ: pillar.minZ,
          maxZ: pillar.maxZ,
        });
      }
    }
  }
  return occluders;
}

function clipSlab(
  origin: number,
  delta: number,
  min: number,
  max: number,
  state: { tmin: number; tmax: number },
): boolean {
  if (Math.abs(delta) < 1e-12) return origin >= min && origin <= max;
  let t1 = (min - origin) / delta;
  let t2 = (max - origin) / delta;
  if (t1 > t2) {
    const swap = t1;
    t1 = t2;
    t2 = swap;
  }
  if (t1 > state.tmin) state.tmin = t1;
  if (t2 < state.tmax) state.tmax = t2;
  return state.tmin <= state.tmax;
}

function segmentIntersectsOccluder(
  eye: readonly [number, number, number],
  target: readonly [number, number, number],
  box: SightOccluder,
): boolean {
  const minX = box.minX + SEGMENT_SHRINK;
  const maxX = box.maxX - SEGMENT_SHRINK;
  const minY = box.minY + SEGMENT_SHRINK;
  const maxY = box.maxY - SEGMENT_SHRINK;
  const minZ = box.minZ + SEGMENT_SHRINK;
  const maxZ = box.maxZ - SEGMENT_SHRINK;
  if (minX > maxX || minY > maxY || minZ > maxZ) return false;
  const state = { tmin: 0, tmax: 1 };
  if (!clipSlab(eye[0], target[0] - eye[0], minX, maxX, state)) return false;
  if (!clipSlab(eye[1], target[1] - eye[1], minY, maxY, state)) return false;
  if (!clipSlab(eye[2], target[2] - eye[2], minZ, maxZ, state)) return false;
  return state.tmin <= state.tmax;
}

/**
 * A prop standing on a pedestal (or any box whose top is at or below the target
 * centre and whose footprint contains that centre) must not occlude itself.
 */
function isSupportingObstacle(box: SightOccluder, targetCenter: readonly [number, number, number]): boolean {
  if (targetCenter[1] < box.maxY - SUPPORT_EPSILON) return false;
  return (
    targetCenter[0] >= box.minX - SUPPORT_EPSILON &&
    targetCenter[0] <= box.maxX + SUPPORT_EPSILON &&
    targetCenter[2] >= box.minZ - SUPPORT_EPSILON &&
    targetCenter[2] <= box.maxZ + SUPPORT_EPSILON
  );
}

function clampDot(value: number): number {
  return value < -1 ? -1 : value > 1 ? 1 : value;
}

/**
 * Evaluate every interaction of one scene for the current player view.
 *
 * Click interactions become available only when the anchor is within
 * maxDistance (default 3.2), inside the 70 degree facing cone and the target
 * primitive centre is not hidden behind a layout obstacle. Enter-zone
 * interactions are reported with reason "not-click" and available false so
 * the reason vocabulary is complete; they are triggered through
 * findTriggeredDoor instead.
 */
export function evaluateInteractions(args: EvaluateInteractionsArgs): InteractionCandidate[] {
  const { manifest, sceneId, player } = args;
  const scene = manifest.scenes.find((candidateScene) => candidateScene.id === sceneId);
  if (!scene) return [];
  const eyeHeight =
    typeof args.eyeHeight === "number" && Number.isFinite(args.eyeHeight) ? args.eyeHeight : DEFAULT_EYE_HEIGHT;
  const playerX = player && Number.isFinite(player.x) ? player.x : Number.NaN;
  const playerZ = player && Number.isFinite(player.z) ? player.z : Number.NaN;
  const playerYaw = player && Number.isFinite(player.yaw) ? player.yaw : Number.NaN;
  const playerUsable = Number.isFinite(playerX) && Number.isFinite(playerZ) && Number.isFinite(playerYaw);
  const forwardX = playerUsable ? -Math.sin(playerYaw) : 0;
  const forwardZ = playerUsable ? -Math.cos(playerYaw) : 0;
  const eye: [number, number, number] = [playerX, eyeHeight, playerZ];
  const occluders = deriveSightOccluders(scene);
  const allowedOccluders = args.geometry
    ? new Set(args.geometry.obstacles.map((obstacle) => obstacle.id))
    : null;
  const anchorById = new Map(scene.anchors.map((anchor) => [anchor.id, anchor] as const));
  const primitiveById = new Map(scene.layout.map((primitive) => [primitive.id, primitive] as const));
  const candidates: InteractionCandidate[] = [];

  for (const interaction of manifest.interactions) {
    if (interaction.sceneId !== sceneId) continue;
    const anchor = anchorById.get(interaction.anchorId) ?? null;
    const targetPrimitive = interaction.targetPrimitiveId
      ? (primitiveById.get(interaction.targetPrimitiveId) ?? null)
      : null;
    const maxDistance =
      typeof interaction.maxDistance === "number" &&
      Number.isFinite(interaction.maxDistance) &&
      interaction.maxDistance > 0
        ? interaction.maxDistance
        : DEFAULT_INTERACTION_MAX_DISTANCE;
    let distance = Number.POSITIVE_INFINITY;
    let facingDot = 0;
    let angle = Number.POSITIVE_INFINITY;
    if (anchor && playerUsable) {
      const dx = anchor.position[0] - playerX;
      const dz = anchor.position[2] - playerZ;
      distance = Math.hypot(dx, dz);
      if (distance > 0) {
        facingDot = clampDot((forwardX * dx + forwardZ * dz) / distance);
        angle = Math.acos(facingDot);
      } else {
        facingDot = 1;
        angle = 0;
      }
    } else if (anchor) {
      distance = Number.NaN;
    }
    const base = {
      interaction,
      interactionId: interaction.id,
      sceneId: interaction.sceneId,
      anchorId: interaction.anchorId,
      trigger: interaction.trigger,
      action: interaction.action,
      targetId: interaction.targetId,
      targetPrimitiveId: interaction.targetPrimitiveId ?? null,
      prompt: interaction.prompt,
      anchor,
      targetPrimitive,
      distance,
      maxDistance,
      facingDot,
      angle,
    };
    if (interaction.trigger !== "click") {
      candidates.push({ ...base, available: false, reason: "not-click" });
      continue;
    }
    if (!anchor || !playerUsable) {
      candidates.push({ ...base, available: false, reason: "too-far" });
      continue;
    }
    if (!(distance <= maxDistance)) {
      candidates.push({ ...base, available: false, reason: "too-far" });
      continue;
    }
    if (facingDot < INTERACTION_MIN_FACING_DOT - 1e-9) {
      candidates.push({ ...base, available: false, reason: "behind" });
      continue;
    }
    if (!targetPrimitive) {
      candidates.push({ ...base, available: false, reason: "occluded" });
      continue;
    }
    const targetCenter = targetPrimitive.position;
    let occluded = false;
    for (const box of occluders) {
      if (box.primitiveId === targetPrimitive.id) continue;
      if (allowedOccluders && !allowedOccluders.has(box.id)) continue;
      if (isSupportingObstacle(box, targetCenter)) continue;
      if (segmentIntersectsOccluder(eye, targetCenter, box)) {
        occluded = true;
        break;
      }
    }
    candidates.push({ ...base, available: !occluded, reason: occluded ? "occluded" : null });
  }
  return candidates;
}

/**
 * Pick the single best available candidate: nearest first, then the highest
 * facing dot, then manifest order. Returns null when nothing is available.
 */
export function selectInteractionFocus(
  candidates: readonly InteractionCandidate[],
): InteractionCandidate | null {
  let best: InteractionCandidate | null = null;
  for (const candidate of candidates) {
    if (candidate.available !== true || (candidate.reason ?? null) !== null) continue;
    if (!best) {
      best = candidate;
      continue;
    }
    const distanceDelta = candidate.distance - best.distance;
    if (distanceDelta < -1e-9) {
      best = candidate;
      continue;
    }
    if (Math.abs(distanceDelta) <= 1e-9 && candidate.facingDot > best.facingDot + 1e-9) {
      best = candidate;
    }
  }
  return best;
}

export type InteractionResolution =
  | { ok: true; kind: "inspect"; info: InfoDefinition }
  | { ok: true; kind: "talk"; dialogue: DialogueDefinition; speakerName: string }
  | { ok: true; kind: "travel"; targetSceneId: string; targetAnchorId: string }
  | { ok: false; error: string };

function missingRecord(kind: string, id: string, interactionId: string): InteractionResolution {
  return { ok: false, error: kind + " record \"" + id + "\" referenced by interaction \"" + interactionId + "\" was not found." };
}

/**
 * Resolve an interaction to its runtime payload. Unknown actions and dangling
 * content references are rejected with a readable error instead of throwing.
 */
export function resolveInteractionAction(
  manifest: WorldManifest,
  interaction: InteractionDefinition,
): InteractionResolution {
  const action: string = interaction.action;
  switch (action) {
    case "inspect": {
      const info = manifest.infos.find((entry) => entry.id === interaction.targetId);
      if (!info) return missingRecord("Info", interaction.targetId, interaction.id);
      return { ok: true, kind: "inspect", info };
    }
    case "talk": {
      const dialogue = manifest.dialogues.find((entry) => entry.id === interaction.targetId);
      if (!dialogue) return missingRecord("Dialogue", interaction.targetId, interaction.id);
      const speaker = manifest.fixtures.characters.find(
        (character) => character.id === dialogue.speakerCharacterId,
      );
      if (!speaker) return missingRecord("Speaker character", dialogue.speakerCharacterId, interaction.id);
      return { ok: true, kind: "talk", dialogue, speakerName: speaker.canonicalName };
    }
    case "travel": {
      const targetSceneId = interaction.targetId;
      const targetAnchorId = interaction.targetAnchorId;
      if (typeof targetAnchorId !== "string" || targetAnchorId.length === 0) {
        return { ok: false, error: "Travel interaction \"" + interaction.id + "\" has no targetAnchorId." };
      }
      const targetScene = manifest.scenes.find((scene) => scene.id === targetSceneId);
      if (!targetScene) return missingRecord("Target scene", targetSceneId, interaction.id);
      const targetAnchor = targetScene.anchors.find((anchor) => anchor.id === targetAnchorId);
      if (!targetAnchor) return missingRecord("Target anchor", targetAnchorId, interaction.id);
      return { ok: true, kind: "travel", targetSceneId, targetAnchorId };
    }
    default:
      return {
        ok: false,
        error: "Unknown interaction action \"" + String(action) + "\" on interaction \"" + interaction.id + "\".",
      };
  }
}

/**
 * Return the nearest enabled enter-zone travel interaction of the scene whose
 * door anchor radius contains the player position, or null. Interactions that
 * are not click-zone travels, have no anchor/radius, or have a non-positive
 * radius never trigger.
 */
export function findTriggeredDoor(
  manifest: WorldManifest,
  sceneId: string,
  position: { x: number; z: number },
): InteractionDefinition | null {
  if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return null;
  const scene = manifest.scenes.find((candidateScene) => candidateScene.id === sceneId);
  if (!scene) return null;
  let best: { interaction: InteractionDefinition; distance: number } | null = null;
  for (const interaction of manifest.interactions) {
    if (interaction.sceneId !== sceneId) continue;
    if (interaction.trigger !== "enter-zone" || interaction.action !== "travel") continue;
    const anchor = scene.anchors.find((candidateAnchor) => candidateAnchor.id === interaction.anchorId);
    if (!anchor) continue;
    const radius = anchor.radius;
    if (typeof radius !== "number" || !Number.isFinite(radius) || radius <= 0) continue;
    const distance = Math.hypot(position.x - anchor.position[0], position.z - anchor.position[2]);
    if (distance <= radius && (!best || distance < best.distance)) best = { interaction, distance };
  }
  return best ? best.interaction : null;
}
