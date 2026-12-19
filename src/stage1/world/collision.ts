import type { DoorFramePrimitive, SceneRecord } from "../content/types.ts";

/**
 * Stage 1 collision geometry derived from a scene layout.
 *
 * Pure TypeScript: no Three.js, DOM or browser-global dependencies. Every
 * layout primitive.position is the centre of its bounding volume; collision
 * only uses the XZ footprint, so the Y component is ignored here. A doorFrame
 * blocks only through its two side pillars, never through the opening or the
 * lintel above it.
 */

export interface GroundRect {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type Collider =
  | { kind: "rect"; id: string; minX: number; maxX: number; minZ: number; maxZ: number }
  | { kind: "circle"; id: string; x: number; z: number; radius: number };

export interface CollisionGeometry {
  grounds: GroundRect[];
  obstacles: Collider[];
}

export interface PlayerPose {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface MovementConfig {
  playerRadius: number;
  eyeHeight: number;
  moveSpeed: number;
  maxStepSeconds: number;
  pitchLimit: number;
}

export const DEFAULT_MOVEMENT_CONFIG: MovementConfig = {
  playerRadius: 0.32,
  eyeHeight: 1.65,
  moveSpeed: 3.2,
  maxStepSeconds: 1 / 30,
  pitchLimit: 1.25,
};

/** Upper bound on simulated time per call so an absurd dt cannot walk across the map. */
const MAX_SUBSTEPS = 120;

/** Grid resolution used only by the rare recovery path. */
const RECOVERY_GRID_STEP = 0.2;

function clampValue(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

function finiteOr(value: number | undefined, fallback: number, min: number, minExclusive: boolean): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  if (minExclusive ? value <= min : value < min) return fallback;
  return value;
}

/** Merge partial movement overrides with the defaults, ignoring invalid values. */
export function resolveMovementConfig(overrides?: Partial<MovementConfig>): MovementConfig {
  const d = DEFAULT_MOVEMENT_CONFIG;
  return {
    playerRadius: finiteOr(overrides?.playerRadius, d.playerRadius, 0, false),
    eyeHeight: finiteOr(overrides?.eyeHeight, d.eyeHeight, 0, false),
    moveSpeed: finiteOr(overrides?.moveSpeed, d.moveSpeed, 0, false),
    maxStepSeconds: finiteOr(overrides?.maxStepSeconds, d.maxStepSeconds, 0, true),
    pitchLimit: finiteOr(overrides?.pitchLimit, d.pitchLimit, 0, false),
  };
}

/** Stable collider id for one pillar of a doorFrame; shared with sight occluders. */
export function doorFramePillarId(doorFrameId: string, side: "left" | "right"): string {
  return doorFrameId + "#pillar-" + side;
}

export interface DoorFramePillar {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  centerX: number;
  centerY: number;
  centerZ: number;
  width: number;
  height: number;
  depth: number;
}

/**
 * The two solid side pillars of a doorFrame. The opening spans X and the
 * passage runs along Z; the lintel above openingHeight is never returned.
 */
export function deriveDoorFramePillars(primitive: DoorFramePrimitive): DoorFramePillar[] {
  const [cx, cy, cz] = primitive.position;
  const [outerWidth, height, depth] = primitive.size;
  const pillarWidth = (outerWidth - primitive.openingWidth) / 2;
  if (!(pillarWidth > 0) || !(height > 0) || !(depth > 0)) return [];
  const halfOpening = primitive.openingWidth / 2;
  const minZ = cz - depth / 2;
  const maxZ = cz + depth / 2;
  const make = (side: "left" | "right", centerX: number): DoorFramePillar => ({
    id: doorFramePillarId(primitive.id, side),
    minX: centerX - pillarWidth / 2,
    maxX: centerX + pillarWidth / 2,
    minZ,
    maxZ,
    centerX,
    centerY: cy,
    centerZ: cz,
    width: pillarWidth,
    height,
    depth,
  });
  return [
    make("left", cx - halfOpening - pillarWidth / 2),
    make("right", cx + halfOpening + pillarWidth / 2),
  ];
}

/**
 * Derive walkable ground rectangles and solid XZ blockers from a scene layout.
 * Ids listed in options.excludeIds are left out entirely (for example
 * interactive targets that must stay non-solid).
 */
export function deriveCollisionGeometry(
  scene: SceneRecord,
  options: { excludeIds?: Iterable<string> } = {},
): CollisionGeometry {
  const excluded = new Set<string>(options.excludeIds ?? []);
  const grounds: GroundRect[] = [];
  const obstacles: Collider[] = [];
  for (const primitive of scene.layout) {
    if (excluded.has(primitive.id)) continue;
    const [x, , z] = primitive.position;
    switch (primitive.type) {
      case "ground": {
        const halfX = primitive.size[0] / 2;
        const halfZ = primitive.size[2] / 2;
        grounds.push({ id: primitive.id, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ });
        break;
      }
      case "wall":
      case "box":
      case "pedestal": {
        const halfX = primitive.size[0] / 2;
        const halfZ = primitive.size[2] / 2;
        obstacles.push({ kind: "rect", id: primitive.id, minX: x - halfX, maxX: x + halfX, minZ: z - halfZ, maxZ: z + halfZ });
        break;
      }
      case "cylinder":
      case "capsule": {
        obstacles.push({ kind: "circle", id: primitive.id, x, z, radius: primitive.radius });
        break;
      }
      case "doorFrame": {
        for (const pillar of deriveDoorFramePillars(primitive)) {
          obstacles.push({ kind: "rect", id: pillar.id, minX: pillar.minX, maxX: pillar.maxX, minZ: pillar.minZ, maxZ: pillar.maxZ });
        }
        break;
      }
    }
  }
  return { grounds, obstacles };
}

/** True when a player disc at (x, z) overlaps the collider; exact tangency is allowed. */
export function circleOverlapsCollider(x: number, z: number, radius: number, obstacle: Collider): boolean {
  if (obstacle.kind === "circle") {
    const dx = x - obstacle.x;
    const dz = z - obstacle.z;
    const reach = radius + obstacle.radius;
    return dx * dx + dz * dz < reach * reach;
  }
  const dx = x < obstacle.minX ? obstacle.minX - x : x > obstacle.maxX ? x - obstacle.maxX : 0;
  const dz = z < obstacle.minZ ? obstacle.minZ - z : z > obstacle.maxZ ? z - obstacle.maxZ : 0;
  if (dx === 0 && dz === 0) return true;
  return dx * dx + dz * dz < radius * radius;
}

/**
 * A position is valid when the player disc is inside at least one ground
 * rectangle inset by radius and touches no obstacle footprint.
 */
export function isPositionValid(x: number, z: number, geometry: CollisionGeometry, radius: number): boolean {
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(radius) || radius < 0) return false;
  let onGround = false;
  for (const ground of geometry.grounds) {
    if (
      x >= ground.minX + radius &&
      x <= ground.maxX - radius &&
      z >= ground.minZ + radius &&
      z <= ground.maxZ - radius
    ) {
      onGround = true;
      break;
    }
  }
  if (!onGround) return false;
  for (const obstacle of geometry.obstacles) {
    if (circleOverlapsCollider(x, z, radius, obstacle)) return false;
  }
  return true;
}

function obstaclesBlock(x: number, z: number, geometry: CollisionGeometry, radius: number): boolean {
  for (const obstacle of geometry.obstacles) {
    if (circleOverlapsCollider(x, z, radius, obstacle)) return true;
  }
  return false;
}

/**
 * Nearest valid standing position to (x, z), searched on each ground rectangle
 * and then refined locally. Deterministic. Returns null when no valid point
 * exists in the geometry at all.
 */
export function findNearestValidPosition(
  x: number,
  z: number,
  geometry: CollisionGeometry,
  radius: number,
): { x: number; z: number } | null {
  if (!Number.isFinite(radius) || radius < 0) return null;
  const targetX = Number.isFinite(x) ? x : 0;
  const targetZ = Number.isFinite(z) ? z : 0;
  const step = Math.min(RECOVERY_GRID_STEP, Math.max(0.05, radius > 0 ? radius / 2 : 0.05));
  let best: { x: number; z: number; d2: number } | null = null;
  for (const ground of geometry.grounds) {
    const minX = ground.minX + radius;
    const maxX = ground.maxX - radius;
    const minZ = ground.minZ + radius;
    const maxZ = ground.maxZ - radius;
    if (maxX < minX || maxZ < minZ) continue;
    const countX = Math.max(1, Math.ceil((maxX - minX) / step));
    const countZ = Math.max(1, Math.ceil((maxZ - minZ) / step));
    for (let ix = 0; ix <= countX; ix += 1) {
      const cx = minX + ((maxX - minX) * ix) / countX;
      for (let iz = 0; iz <= countZ; iz += 1) {
        const cz = minZ + ((maxZ - minZ) * iz) / countZ;
        if (obstaclesBlock(cx, cz, geometry, radius)) continue;
        const d2 = (cx - targetX) * (cx - targetX) + (cz - targetZ) * (cz - targetZ);
        if (!best || d2 < best.d2) best = { x: cx, z: cz, d2 };
      }
    }
  }
  if (!best) return null;
  let refinedX = best.x;
  let refinedZ = best.z;
  let bestD2 = best.d2;
  const fine = step / 8;
  for (let pass = 0; pass < 24; pass += 1) {
    const originX = refinedX;
    const originZ = refinedZ;
    let improved = false;
    for (let ox = -1; ox <= 1; ox += 1) {
      for (let oz = -1; oz <= 1; oz += 1) {
        if (ox === 0 && oz === 0) continue;
        const nx = originX + ox * fine;
        const nz = originZ + oz * fine;
        if (!isPositionValid(nx, nz, geometry, radius)) continue;
        const d2 = (nx - targetX) * (nx - targetX) + (nz - targetZ) * (nz - targetZ);
        if (d2 < bestD2) {
          bestD2 = d2;
          refinedX = nx;
          refinedZ = nz;
          improved = true;
        }
      }
    }
    if (!improved) break;
  }
  return { x: refinedX, z: refinedZ };
}

function projectOntoNearestGround(x: number, z: number, geometry: CollisionGeometry, radius: number): { x: number; z: number } {
  let best: { x: number; z: number; d2: number } | null = null;
  for (const ground of geometry.grounds) {
    const minX = ground.minX + radius;
    const maxX = ground.maxX - radius;
    const minZ = ground.minZ + radius;
    const maxZ = ground.maxZ - radius;
    const px = minX <= maxX ? clampValue(x, minX, maxX) : (ground.minX + ground.maxX) / 2;
    const pz = minZ <= maxZ ? clampValue(z, minZ, maxZ) : (ground.minZ + ground.maxZ) / 2;
    const d2 = (px - x) * (px - x) + (pz - z) * (pz - z);
    if (!best || d2 < best.d2) best = { x: px, z: pz, d2 };
  }
  return best ? { x: best.x, z: best.z } : { x, z };
}

export type RecoverySource = "fallback" | "nearest" | "none";

export interface PoseFallback {
  x: number;
  z: number;
  yaw?: number;
}

export interface PoseRecovery {
  pose: PlayerPose;
  recovered: boolean;
  source: RecoverySource;
}

/**
 * Return a valid, finite pose. A still-valid pose is kept (pitch clamped to
 * the configured limit). An invalid or non-finite pose is moved to the last
 * valid fallback when that fallback is valid, otherwise to the nearest valid
 * standing position. When no valid point exists at all, the pose is projected
 * onto the nearest ground rectangle so the caller never receives NaN.
 */
export function recoverPose(
  pose: PlayerPose,
  geometry: CollisionGeometry,
  config: MovementConfig = DEFAULT_MOVEMENT_CONFIG,
  fallback?: PoseFallback,
): PoseRecovery {
  const limit = config.pitchLimit;
  const pitch = Number.isFinite(pose.pitch) ? clampValue(pose.pitch, -limit, limit) : 0;
  const fallbackYaw = fallback && Number.isFinite(fallback.yaw) ? (fallback.yaw as number) : undefined;
  const poseYaw = Number.isFinite(pose.yaw) ? pose.yaw : undefined;
  const yaw = poseYaw ?? fallbackYaw ?? 0;
  const saneX = Number.isFinite(pose.x) ? pose.x : undefined;
  const saneZ = Number.isFinite(pose.z) ? pose.z : undefined;
  if (
    saneX !== undefined &&
    saneZ !== undefined &&
    Number.isFinite(pose.yaw) &&
    Number.isFinite(pose.pitch) &&
    isPositionValid(saneX, saneZ, geometry, config.playerRadius)
  ) {
    return { pose: { x: saneX, z: saneZ, yaw, pitch }, recovered: false, source: "none" };
  }
  if (
    fallback &&
    Number.isFinite(fallback.x) &&
    Number.isFinite(fallback.z) &&
    isPositionValid(fallback.x, fallback.z, geometry, config.playerRadius)
  ) {
    return {
      pose: { x: fallback.x, z: fallback.z, yaw: fallbackYaw ?? yaw, pitch },
      recovered: true,
      source: "fallback",
    };
  }
  const nearest = findNearestValidPosition(saneX ?? 0, saneZ ?? 0, geometry, config.playerRadius);
  if (nearest) {
    return { pose: { x: nearest.x, z: nearest.z, yaw, pitch }, recovered: true, source: "nearest" };
  }
  const projected = projectOntoNearestGround(saneX ?? 0, saneZ ?? 0, geometry, config.playerRadius);
  return { pose: { x: projected.x, z: projected.z, yaw, pitch }, recovered: true, source: "nearest" };
}

export interface MovementResult {
  pose: PlayerPose;
  blockedX: boolean;
  blockedZ: boolean;
  recovered: boolean;
  recovery: RecoverySource;
}

function approachValid(from: number, to: number, isValid: (value: number) => boolean): number {
  let valid = from;
  let invalid = to;
  for (let i = 0; i < 8; i += 1) {
    const mid = (valid + invalid) / 2;
    if (isValid(mid)) valid = mid;
    else invalid = mid;
  }
  return valid;
}

/**
 * Advance a first-person pose by one input sample.
 *
 * forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw). X is resolved
 * before Z on every substep so a diagonal push slides along a wall. Invalid
 * poses are recovered first (and no movement happens on that call). dt that
 * is not finite or is <= 0 never moves.
 */
export function stepMovement(
  pose: PlayerPose,
  input: { forward: number; strafe: number },
  dt: number,
  geometry: CollisionGeometry,
  configPartial?: Partial<MovementConfig>,
  fallback?: PoseFallback,
): MovementResult {
  const config = resolveMovementConfig(configPartial);
  const base = recoverPose(pose, geometry, config, fallback);
  if (base.recovered) {
    return { pose: base.pose, blockedX: false, blockedZ: false, recovered: true, recovery: base.source };
  }
  if (!Number.isFinite(dt) || dt <= 0) {
    return { pose: base.pose, blockedX: false, blockedZ: false, recovered: false, recovery: "none" };
  }
  const rawForward = input && Number.isFinite(input.forward) ? input.forward : 0;
  const rawStrafe = input && Number.isFinite(input.strafe) ? input.strafe : 0;
  const magnitude = Math.hypot(rawForward, rawStrafe);
  if (magnitude === 0 || config.moveSpeed === 0) {
    return { pose: base.pose, blockedX: false, blockedZ: false, recovered: false, recovery: "none" };
  }
  let forward = rawForward;
  let strafe = rawStrafe;
  if (magnitude > 1) {
    forward /= magnitude;
    strafe /= magnitude;
  }
  const yaw = base.pose.yaw;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const cappedDt = Math.min(dt, config.maxStepSeconds * MAX_SUBSTEPS);
  const stepCount = Math.max(1, Math.ceil(cappedDt / config.maxStepSeconds - 1e-9));
  const totalDx = (-sin * forward + cos * strafe) * config.moveSpeed * cappedDt;
  const totalDz = (-cos * forward - sin * strafe) * config.moveSpeed * cappedDt;
  const dxStep = totalDx / stepCount;
  const dzStep = totalDz / stepCount;
  const radius = config.playerRadius;
  let x = base.pose.x;
  let z = base.pose.z;
  let blockedX = false;
  let blockedZ = false;
  for (let step = 0; step < stepCount; step += 1) {
    if (dxStep !== 0) {
      const targetX = x + dxStep;
      if (isPositionValid(targetX, z, geometry, radius)) x = targetX;
      else {
        blockedX = true;
        x = approachValid(x, targetX, (candidate) => isPositionValid(candidate, z, geometry, radius));
      }
    }
    if (dzStep !== 0) {
      const targetZ = z + dzStep;
      if (isPositionValid(x, targetZ, geometry, radius)) z = targetZ;
      else {
        blockedZ = true;
        z = approachValid(z, targetZ, (candidate) => isPositionValid(x, candidate, geometry, radius));
      }
    }
  }
  return {
    pose: { x, z, yaw: base.pose.yaw, pitch: base.pose.pitch },
    blockedX,
    blockedZ,
    recovered: false,
    recovery: "none",
  };
}
