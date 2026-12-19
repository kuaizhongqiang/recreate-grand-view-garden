import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Group, Mesh, MeshLambertMaterial } from "three";
import {
  DEFAULT_MOVEMENT_CONFIG,
  circleOverlapsCollider,
  deriveCollisionGeometry,
  deriveDoorFramePillars,
  doorFramePillarId,
  findNearestValidPosition,
  isPositionValid,
  recoverPose,
  resolveMovementConfig,
  stepMovement,
} from "../../src/stage1/world/collision.ts";
import { BLOCKOUT_COLORS, buildBlockoutScene } from "../../src/stage1/world/blockout.ts";
import {
  DEFAULT_EYE_HEIGHT,
  DEFAULT_INTERACTION_MAX_DISTANCE,
  INTERACTION_MAX_ANGLE_RADIANS,
  INTERACTION_MIN_FACING_DOT,
  deriveSightOccluders,
  evaluateInteractions,
  findTriggeredDoor,
  resolveInteractionAction,
  selectInteractionFocus,
} from "../../src/stage1/world/interaction.ts";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const PLAYER_RADIUS = DEFAULT_MOVEMENT_CONFIG.playerRadius;

function approx(actual, expected, epsilon = 1e-6, label = "value") {
  assert.ok(typeof actual === "number" && Number.isFinite(actual), `${label} should be finite, got ${String(actual)}`);
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `${label}: expected ${expected} +/- ${epsilon}, got ${actual}`,
  );
}

function clone(value) {
  return structuredClone(value);
}

function assertRectBounds(collider, expected, epsilon = 1e-9) {
  assert.ok(collider, "expected a rect collider");
  assert.equal(collider.kind, "rect");
  for (const key of ["minX", "maxX", "minZ", "maxZ"]) {
    approx(collider[key], expected[key], epsilon, `${collider.id}.${key}`);
  }
}

// ---------------------------------------------------------------------------
// Movement collision fixture: a 20x16 room with a wall strip, a box, a round
// column, a capsule, a pedestal and a south door frame.
// ---------------------------------------------------------------------------

function createMovementScene() {
  return {
    id: "scene-movement-fixture",
    title: "移动碰撞夹具",
    kind: "subscene",
    parentSceneId: null,
    anchors: [],
    layout: [
      { id: "prim-move-ground", type: "ground", position: [0, -0.1, 0], size: [20, 0.2, 16] },
      { id: "prim-move-strip", type: "wall", position: [0, 1, -2], size: [10, 2, 0.4] },
      { id: "prim-move-box", type: "box", position: [3, 0.5, 2], size: [1, 1, 1] },
      { id: "prim-move-round", type: "cylinder", position: [-3, 1, 2], radius: 0.5, height: 2 },
      { id: "prim-move-capsule", type: "capsule", position: [6, 0.9, 0], radius: 0.4, height: 1.8 },
      { id: "prim-move-pedestal", type: "pedestal", position: [-7, 0.5, -5], size: [1.2, 1, 1.2] },
      {
        id: "prim-move-door",
        type: "doorFrame",
        position: [3, 1.35, 7.2],
        size: [3, 2.7, 0.4],
        openingWidth: 1.8,
        openingHeight: 2.3,
      },
    ],
  };
}

const movementScene = createMovementScene();
const movementGeometry = deriveCollisionGeometry(movementScene);

function walk(pose, input, steps, dt = 1 / 60, geometry = movementGeometry) {
  let result = { pose, blockedX: false, blockedZ: false, recovered: false, recovery: "none" };
  for (let index = 0; index < steps; index += 1) {
    result = stepMovement(result.pose, input, dt, geometry);
  }
  return result;
}

// ---------------------------------------------------------------------------
// collision.ts: geometry derivation
// ---------------------------------------------------------------------------

test("collision: derives ground rectangles and every obstacle footprint", () => {
  assert.deepEqual(movementGeometry.grounds, [
    { id: "prim-move-ground", minX: -10, maxX: 10, minZ: -8, maxZ: 8 },
  ]);
  const byId = new Map(movementGeometry.obstacles.map((obstacle) => [obstacle.id, obstacle]));
  assert.equal(movementGeometry.obstacles.length, 7);
  assertRectBounds(byId.get("prim-move-strip"), { minX: -5, maxX: 5, minZ: -2.2, maxZ: -1.8 });
  assertRectBounds(byId.get("prim-move-box"), { minX: 2.5, maxX: 3.5, minZ: 1.5, maxZ: 2.5 });
  assertRectBounds(byId.get("prim-move-pedestal"), { minX: -7.6, maxX: -6.4, minZ: -5.6, maxZ: -4.4 });
  assert.deepEqual(byId.get("prim-move-round"), {
    kind: "circle",
    id: "prim-move-round",
    x: -3,
    z: 2,
    radius: 0.5,
  });
  assert.deepEqual(byId.get("prim-move-capsule"), {
    kind: "circle",
    id: "prim-move-capsule",
    x: 6,
    z: 0,
    radius: 0.4,
  });
});

test("collision: doorFrame blocks only through its two side pillars", () => {
  const pillars = deriveDoorFramePillars(movementScene.layout.find((entry) => entry.type === "doorFrame"));
  assert.equal(pillars.length, 2);
  assert.deepEqual(
    pillars.map((pillar) => pillar.id),
    [doorFramePillarId("prim-move-door", "left"), doorFramePillarId("prim-move-door", "right")],
  );
  assert.deepEqual(pillars.map((pillar) => pillar.id), ["prim-move-door#pillar-left", "prim-move-door#pillar-right"]);
  const byId = new Map(movementGeometry.obstacles.map((obstacle) => [obstacle.id, obstacle]));
  assertRectBounds(byId.get("prim-move-door#pillar-left"), { minX: 1.5, maxX: 2.1, minZ: 7.0, maxZ: 7.4 });
  assertRectBounds(byId.get("prim-move-door#pillar-right"), { minX: 3.9, maxX: 4.5, minZ: 7.0, maxZ: 7.4 });
  assert.equal(byId.has("prim-move-door"), false, "a doorFrame is not one solid rectangle");
  // The opening is walkable, the pillars are not, and the lintel is never a blocker.
  assert.equal(isPositionValid(3, 7.2, movementGeometry, PLAYER_RADIUS), true);
  assert.equal(isPositionValid(1.8, 7.2, movementGeometry, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(4.2, 7.2, movementGeometry, PLAYER_RADIUS), false);
  // Door frame without side pillars (opening as wide as the frame) adds no blocker.
  const openingFrame = { id: "frame-open", type: "doorFrame", position: [0, 1, 0], size: [2, 2, 0.4], openingWidth: 2, openingHeight: 2 };
  assert.deepEqual(deriveDoorFramePillars(openingFrame), []);
  // A fully blocked opening (openingWidth 0) collapses into a lintel-only frame plus two pillars.
  const shut = { id: "frame-shut", type: "doorFrame", position: [0, 1, 0], size: [2, 2, 0.4], openingWidth: 0, openingHeight: 2 };
  assert.equal(deriveDoorFramePillars(shut).length, 2);
});

test("collision: excludeIds removes blockers while grounds stay intact", () => {
  const excluded = deriveCollisionGeometry(movementScene, { excludeIds: ["prim-move-capsule", "prim-move-box"] });
  assert.equal(excluded.grounds.length, 1);
  assert.equal(excluded.obstacles.some((obstacle) => obstacle.id === "prim-move-capsule"), false);
  assert.equal(excluded.obstacles.some((obstacle) => obstacle.id === "prim-move-box"), false);
  assert.equal(excluded.obstacles.length, movementGeometry.obstacles.length - 2);
  // A once-usable iterable is consumed only once, inside deriveCollisionGeometry.
  const generated = (function* generate() {
    yield "prim-move-capsule";
  })();
  const once = deriveCollisionGeometry(movementScene, { excludeIds: generated });
  assert.equal(once.obstacles.length, movementGeometry.obstacles.length - 1);
  assert.equal(isPositionValid(6, 0, excluded, PLAYER_RADIUS), true, "excluded capsule is walkable");
  assert.equal(isPositionValid(6, 0, movementGeometry, PLAYER_RADIUS), false);
  // A ground id in excludeIds removes that ground entirely.
  const noGround = deriveCollisionGeometry(movementScene, { excludeIds: ["prim-move-ground"] });
  assert.equal(noGround.grounds.length, 0);
  assert.equal(isPositionValid(0, 0, noGround, PLAYER_RADIUS), false);
});

// ---------------------------------------------------------------------------
// collision.ts: isPositionValid
// ---------------------------------------------------------------------------

test("collision: isPositionValid enforces ground inset and obstacle overlap", () => {
  assert.equal(isPositionValid(0, 0, movementGeometry, PLAYER_RADIUS), true);
  assert.equal(isPositionValid(0, 0, movementGeometry, 0), true);
  // Exact ground inset boundary is valid, just outside is not.
  assert.equal(isPositionValid(10 - PLAYER_RADIUS, 0, movementGeometry, PLAYER_RADIUS), true);
  assert.equal(isPositionValid(10 - PLAYER_RADIUS + 1e-9, 0, movementGeometry, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(0, 8 - PLAYER_RADIUS + 1e-9, movementGeometry, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(12, 0, movementGeometry, PLAYER_RADIUS), false);
  // Box obstacle: centre is invalid, tangency is allowed, overlap is not.
  assert.equal(isPositionValid(3, 2, movementGeometry, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(3, 1.5 - PLAYER_RADIUS, movementGeometry, PLAYER_RADIUS), true);
  assert.equal(isPositionValid(3, 1.5 - PLAYER_RADIUS - 1e-6, movementGeometry, PLAYER_RADIUS), true, "a little further away is valid");
  assert.equal(isPositionValid(3, 1.5 - PLAYER_RADIUS + 1e-6, movementGeometry, PLAYER_RADIUS), false, "a little closer overlaps the box");
  // Circle obstacle: tangency is allowed, overlap is not.
  const tangentZ = 2 - (0.5 + PLAYER_RADIUS);
  assert.equal(isPositionValid(-3, tangentZ, movementGeometry, PLAYER_RADIUS), true);
  assert.equal(isPositionValid(-3, tangentZ - 1e-6, movementGeometry, PLAYER_RADIUS), true, "further away from the column is valid");
  assert.equal(isPositionValid(-3, tangentZ + 1e-6, movementGeometry, PLAYER_RADIUS), false, "closer to the column overlaps it");
  // Invalid inputs never count as valid.
  assert.equal(isPositionValid(Number.NaN, 0, movementGeometry, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(0, Number.POSITIVE_INFINITY, movementGeometry, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(0, 0, movementGeometry, Number.NaN), false);
  assert.equal(isPositionValid(0, 0, movementGeometry, -0.1), false);
  // Degenerate geometry: no ground, or a radius bigger than the ground, is never valid.
  assert.equal(isPositionValid(0, 0, { grounds: [], obstacles: [] }, PLAYER_RADIUS), false);
  assert.equal(isPositionValid(0, 0, movementGeometry, 20), false);
});

test("collision: circleOverlapsCollider reports overlap and allows exact tangency", () => {
  const rect = { kind: "rect", id: "r", minX: 2, maxX: 4, minZ: 2, maxZ: 4 };
  const circle = { kind: "circle", id: "c", x: 0, z: 0, radius: 1 };
  assert.equal(circleOverlapsCollider(3, 3, 0.32, rect), true);
  assert.equal(circleOverlapsCollider(2 - 0.32, 3, 0.32, rect), false, "exact tangency is allowed");
  assert.equal(circleOverlapsCollider(2 - 0.32 + 1e-9, 3, 0.32, rect), true);
  assert.equal(circleOverlapsCollider(2 - 0.32 - 1e-6, 3, 0.32, rect), false);
  assert.equal(circleOverlapsCollider(0.5, 0, 0.4, circle), true);
  assert.equal(circleOverlapsCollider(1.4, 0, 0.4, circle), false);
  assert.equal(circleOverlapsCollider(1.4 - 1e-9, 0, 0.4, circle), true);
  assert.equal(circleOverlapsCollider(1.41, 0, 0.4, circle), false);
});


// ---------------------------------------------------------------------------
// collision.ts: stepMovement
// ---------------------------------------------------------------------------

test("collision: local forward and right vectors follow yaw and zero input never drifts", () => {
  const origin = { x: 0, z: 0, yaw: 0, pitch: 0 };
  const still = stepMovement(origin, { forward: 0, strafe: 0 }, 1 / 60, movementGeometry);
  assert.deepEqual(still.pose, origin);
  assert.equal(still.blockedX, false);
  assert.equal(still.blockedZ, false);
  assert.equal(still.recovered, false);
  // The input pose object is never mutated.
  assert.deepEqual(origin, { x: 0, z: 0, yaw: 0, pitch: 0 });

  const forward = stepMovement(origin, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry);
  approx(forward.pose.x, 0, 1e-12, "forward.x");
  approx(forward.pose.z, -3.2 / 60, 1e-9, "forward.z");
  assert.equal(forward.pose.yaw, 0);
  assert.equal(forward.pose.pitch, 0);
  assert.equal(forward.blockedX, false);
  assert.equal(forward.blockedZ, false);
  assert.equal(forward.recovered, false);
  assert.equal(forward.recovery, "none");

  const strafe = stepMovement(origin, { forward: 0, strafe: 1 }, 1 / 60, movementGeometry);
  approx(strafe.pose.x, 3.2 / 60, 1e-9, "strafe.x");
  approx(strafe.pose.z, 0, 1e-12, "strafe.z");

  // yaw +90 degrees: forward = (-1, 0), right = (0, -1).
  const quarter = { x: 5, z: 0, yaw: Math.PI / 2, pitch: 0 };
  const quarterForward = stepMovement(quarter, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry);
  approx(quarterForward.pose.x, 5 - 3.2 / 60, 1e-9, "yaw90 forward.x");
  approx(quarterForward.pose.z, 0, 1e-12, "yaw90 forward.z");
  const quarterStrafe = stepMovement(quarter, { forward: 0, strafe: 1 }, 1 / 60, movementGeometry);
  approx(quarterStrafe.pose.x, 5, 1e-12, "yaw90 strafe.x");
  approx(quarterStrafe.pose.z, -3.2 / 60, 1e-9, "yaw90 strafe.z");

  // yaw 180 degrees: forward = (0, 1).
  const halfTurn = stepMovement({ x: 0, z: 0, yaw: Math.PI, pitch: 0 }, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry);
  approx(halfTurn.pose.z, 3.2 / 60, 1e-9, "yaw180 forward.z");
  approx(halfTurn.pose.x, 0, 1e-12, "yaw180 forward.x");
});

test("collision: diagonal input is clamped to unit speed and partial input stays proportional", () => {
  const origin = { x: 0, z: 0.5, yaw: 0, pitch: 0 };
  const diagonal = stepMovement(origin, { forward: 1, strafe: 1 }, 1 / 30, movementGeometry);
  const expected = (3.2 / 30) / Math.SQRT2;
  approx(diagonal.pose.x, expected, 1e-9, "diagonal.x");
  approx(diagonal.pose.z, 0.5 - expected, 1e-9, "diagonal.z");
  const distance = Math.hypot(diagonal.pose.x - origin.x, diagonal.pose.z - origin.z);
  approx(distance, 3.2 / 30, 1e-9, "diagonal distance");
  const partial = stepMovement(origin, { forward: 0.5, strafe: 0 }, 1 / 30, movementGeometry);
  approx(partial.pose.z, 0.5 - 3.2 / 60, 1e-9, "partial forward");
  // Non-finite input components count as no input on that axis.
  const nonFinite = stepMovement(origin, { forward: Number.NaN, strafe: 1 }, 1 / 60, movementGeometry);
  approx(nonFinite.pose.x, 3.2 / 60, 1e-9, "non-finite forward still strafes");
  approx(nonFinite.pose.z, 0.5, 1e-12, "non-finite forward does not move forward");
});

test("collision: pitch is clamped and invalid or non-positive dt never moves", () => {
  const high = stepMovement({ x: 0, z: 0, yaw: 0, pitch: 2.5 }, { forward: 0, strafe: 0 }, 1 / 60, movementGeometry);
  assert.equal(high.pose.pitch, DEFAULT_MOVEMENT_CONFIG.pitchLimit);
  const low = stepMovement({ x: 0, z: 0, yaw: 0, pitch: -2.5 }, { forward: 0, strafe: 0 }, 1 / 60, movementGeometry);
  assert.equal(low.pose.pitch, -DEFAULT_MOVEMENT_CONFIG.pitchLimit);
  const customLimit = stepMovement(
    { x: 0, z: 0, yaw: 0, pitch: 0.9 },
    { forward: 0, strafe: 0 },
    1 / 60,
    movementGeometry,
    { pitchLimit: 0.5 },
  );
  assert.equal(customLimit.pose.pitch, 0.5);
  for (const dt of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]) {
    const result = stepMovement({ x: 0, z: 0, yaw: 0, pitch: 0 }, { forward: 1, strafe: 0 }, dt, movementGeometry);
    assert.deepEqual(result.pose, { x: 0, z: 0, yaw: 0, pitch: 0 }, `dt=${String(dt)} must not move`);
    assert.equal(result.blockedX, false);
    assert.equal(result.blockedZ, false);
    assert.equal(result.recovered, false);
  }
});

test("collision: walking straight into a wall stops at the wall face", () => {
  // Strip wall occupies z in [-2.2, -1.8]; the player disc reaches z = -1.8 + 0.32.
  const result = walk({ x: 0, z: 0.5, yaw: 0, pitch: 0 }, { forward: 1, strafe: 0 }, 180);
  approx(result.pose.z, -1.8 + PLAYER_RADIUS, 1e-3, "wall stop z");
  approx(result.pose.x, 0, 1e-12, "wall stop x");
  assert.equal(result.blockedZ, true);
  assert.equal(result.blockedX, false);
  assert.equal(result.recovered, false);
  assert.equal(isPositionValid(result.pose.x, result.pose.z, movementGeometry, PLAYER_RADIUS), true);
  // Further pushing in the same direction does not move through.
  const pushed = stepMovement(result.pose, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry);
  approx(pushed.pose.z, result.pose.z, 1e-9, "wall push z");
  assert.equal(pushed.blockedZ, true);
});

test("collision: diagonal input slides along a wall and can round its free end", () => {
  // Standing in front of the strip wall and pushing north-east: Z is blocked, X slides.
  const start = { x: 0, z: 0, yaw: 0, pitch: 0 };
  let pose = start;
  let sawBlockedZ = false;
  let sawBlockedX = false;
  for (let index = 0; index < 60; index += 1) {
    const step = stepMovement(pose, { forward: 1, strafe: 1 }, 1 / 60, movementGeometry);
    pose = step.pose;
    sawBlockedZ = sawBlockedZ || step.blockedZ;
    sawBlockedX = sawBlockedX || step.blockedX;
    assert.equal(step.recovered, false);
  }
  approx(pose.z, -1.8 + PLAYER_RADIUS, 1e-3, "sliding anchor z");
  approx(pose.x, 2.2627, 0.01, "slid east for one second");
  assert.equal(sawBlockedZ, true);
  assert.equal(sawBlockedX, false);
  assert.equal(isPositionValid(pose.x, pose.z, movementGeometry, PLAYER_RADIUS), true);
  // Continue for two more seconds: once past the wall end (x > 5.32) movement north resumes.
  const after = walk(pose, { forward: 1, strafe: 1 }, 120);
  assert.ok(after.pose.x > 5.32, "should pass the wall end");
  assert.ok(after.pose.z < -2.2, "should be north of the wall after rounding its end");
  assert.equal(after.recovered, false);
  assert.equal(isPositionValid(after.pose.x, after.pose.z, movementGeometry, PLAYER_RADIUS), true);
});

test("collision: diagonal input slides along the outer ground boundary", () => {
  // Face east (+X) and push right (+Z): X blocks at 10 - radius while Z keeps moving.
  const start = { x: 9, z: 0, yaw: -Math.PI / 2, pitch: 0 };
  let pose = start;
  let blockedXEver = false;
  let blockedZEver = false;
  for (let index = 0; index < 60; index += 1) {
    const step = stepMovement(pose, { forward: 1, strafe: 1 }, 1 / 60, movementGeometry);
    pose = step.pose;
    blockedXEver = blockedXEver || step.blockedX;
    blockedZEver = blockedZEver || step.blockedZ;
  }
  approx(pose.x, 10 - PLAYER_RADIUS, 1e-3, "boundary x");
  approx(pose.z, 3.2 / Math.SQRT2, 0.01, "boundary slide z");
  assert.equal(blockedXEver, true);
  assert.equal(blockedZEver, false);
  assert.equal(isPositionValid(pose.x, pose.z, movementGeometry, PLAYER_RADIUS), true);
});

test("collision: sliding into a corner blocks both axes and the pose stays valid", () => {
  // Face north-east from near the ground corner (10, 8).
  const start = { x: 9.5, z: 7.5, yaw: -(3 * Math.PI) / 4, pitch: 0 };
  const result = walk(start, { forward: 1, strafe: 0 }, 60);
  approx(result.pose.x, 10 - PLAYER_RADIUS, 1e-3, "corner x");
  approx(result.pose.z, 8 - PLAYER_RADIUS, 1e-3, "corner z");
  assert.equal(result.blockedX, true);
  assert.equal(result.blockedZ, true);
  assert.equal(result.recovered, false);
  assert.equal(isPositionValid(result.pose.x, result.pose.z, movementGeometry, PLAYER_RADIUS), true);
  const pinned = stepMovement(result.pose, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry);
  approx(pinned.pose.x, result.pose.x, 1e-9, "pinned x");
  approx(pinned.pose.z, result.pose.z, 1e-9, "pinned z");
  assert.equal(pinned.blockedX, true);
  assert.equal(pinned.blockedZ, true);
});

test("collision: rectangular, circular and capsule obstacles block movement", () => {
  // Box at x[2.5,3.5], z[1.5,2.5]: approaching from the south along +Z.
  const box = walk({ x: 3, z: 0, yaw: Math.PI, pitch: 0 }, { forward: 1, strafe: 0 }, 120);
  approx(box.pose.z, 1.5 - PLAYER_RADIUS, 1e-3, "box stop z");
  approx(box.pose.x, 3, 1e-12, "box stop x");
  assert.equal(box.blockedZ, true);
  assert.equal(box.blockedX, false);
  assert.equal(isPositionValid(box.pose.x, box.pose.z, movementGeometry, PLAYER_RADIUS), true);

  // Round column at (-3, 2), radius 0.5: stop at z = 2 - (0.5 + 0.32).
  const circle = walk({ x: -3, z: 0, yaw: Math.PI, pitch: 0 }, { forward: 1, strafe: 0 }, 120);
  approx(circle.pose.z, 2 - 0.5 - PLAYER_RADIUS, 1e-3, "circle stop z");
  approx(circle.pose.x, -3, 1e-12, "circle stop x");
  assert.equal(circle.blockedZ, true);
  assert.equal(isPositionValid(circle.pose.x, circle.pose.z, movementGeometry, PLAYER_RADIUS), true);

  // Capsule at (6, 0), radius 0.4: stop at z = -(0.4 + 0.32).
  const capsule = walk({ x: 6, z: -1, yaw: Math.PI, pitch: 0 }, { forward: 1, strafe: 0 }, 120);
  approx(capsule.pose.z, -(0.4 + PLAYER_RADIUS), 1e-3, "capsule stop z");
  assert.equal(capsule.blockedZ, true);
  assert.equal(isPositionValid(capsule.pose.x, capsule.pose.z, movementGeometry, PLAYER_RADIUS), true);
});

test("collision: a large dt is substepped and capped so it never tunnels through a wall", () => {
  for (const dt of [5, 60, 1e9]) {
    const result = stepMovement(
      { x: 0, z: 0, yaw: 0, pitch: 0 },
      { forward: 1, strafe: 0 },
      dt,
      movementGeometry,
    );
    approx(result.pose.z, -1.8 + PLAYER_RADIUS, 1e-3, `large dt=${dt} stop z`);
    approx(result.pose.x, 0, 1e-12, `large dt=${dt} x`);
    assert.equal(result.blockedZ, true);
    assert.equal(result.recovered, false, "the wall must stop the player instead of triggering recovery");
    assert.ok(result.pose.z > -1.8, "the player must remain south of the wall");
    assert.equal(isPositionValid(result.pose.x, result.pose.z, movementGeometry, PLAYER_RADIUS), true);
  }
  // Huge dt from the open side of the room also cannot jump over the wall.
  const fromNorth = stepMovement(
    { x: 0, z: -4, yaw: Math.PI, pitch: 0 },
    { forward: 1, strafe: 0 },
    100,
    movementGeometry,
  );
  approx(fromNorth.pose.z, -2.2 - PLAYER_RADIUS, 1e-3, "north side stop z");
  assert.equal(fromNorth.blockedZ, true);
  assert.equal(fromNorth.recovered, false);
});


// ---------------------------------------------------------------------------
// collision.ts: recovery
// ---------------------------------------------------------------------------

test("collision: recoverPose keeps a valid pose and only clamps out-of-range pitch", () => {
  const valid = recoverPose({ x: 0, z: 0, yaw: 0.3, pitch: 0.4 }, movementGeometry);
  assert.equal(valid.recovered, false);
  assert.equal(valid.source, "none");
  assert.deepEqual(valid.pose, { x: 0, z: 0, yaw: 0.3, pitch: 0.4 });
  const clamped = recoverPose({ x: 0, z: 0, yaw: 0.3, pitch: 3 }, movementGeometry);
  assert.equal(clamped.recovered, false);
  assert.equal(clamped.source, "none");
  assert.equal(clamped.pose.pitch, DEFAULT_MOVEMENT_CONFIG.pitchLimit);
  assert.equal(clamped.pose.yaw, 0.3);
  const clampedLow = recoverPose({ x: 0, z: 0, yaw: 0.3, pitch: -3 }, movementGeometry);
  assert.equal(clampedLow.pose.pitch, -DEFAULT_MOVEMENT_CONFIG.pitchLimit);
});

test("collision: recovery prefers the last valid fallback and only uses it when it is valid", () => {
  const fallback = { x: 1, z: 1, yaw: 0.25 };
  const fromOutside = recoverPose({ x: 100, z: 0, yaw: 0.9, pitch: 0.1 }, movementGeometry, DEFAULT_MOVEMENT_CONFIG, fallback);
  assert.equal(fromOutside.recovered, true);
  assert.equal(fromOutside.source, "fallback");
  assert.deepEqual(fromOutside.pose, { x: 1, z: 1, yaw: 0.25, pitch: 0.1 });
  // Invalid or non-finite fallback positions are ignored in favour of the nearest valid point.
  const badFallback = recoverPose({ x: 100, z: 0, yaw: 0.9, pitch: 0 }, movementGeometry, DEFAULT_MOVEMENT_CONFIG, {
    x: 50,
    z: 50,
  });
  assert.equal(badFallback.recovered, true);
  assert.equal(badFallback.source, "nearest");
  assert.equal(isPositionValid(badFallback.pose.x, badFallback.pose.z, movementGeometry, PLAYER_RADIUS), true);
  const nanFallback = recoverPose({ x: 100, z: 0, yaw: 0.9, pitch: 0 }, movementGeometry, DEFAULT_MOVEMENT_CONFIG, {
    x: Number.NaN,
    z: 0,
  });
  assert.equal(nanFallback.source, "nearest");
  assert.equal(isPositionValid(nanFallback.pose.x, nanFallback.pose.z, movementGeometry, PLAYER_RADIUS), true);
  // Fallback without yaw keeps the finite pose yaw.
  const withoutYaw = recoverPose({ x: 100, z: 0, yaw: 0.9, pitch: 0 }, movementGeometry, DEFAULT_MOVEMENT_CONFIG, { x: 1, z: 1 });
  assert.equal(withoutYaw.pose.yaw, 0.9);
});

test("collision: out-of-bounds recovery returns the nearest valid ground point", () => {
  const recovered = recoverPose({ x: 100, z: 0, yaw: 0, pitch: 0 }, movementGeometry);
  assert.equal(recovered.recovered, true);
  assert.equal(recovered.source, "nearest");
  approx(recovered.pose.x, 10 - PLAYER_RADIUS, 0.05, "nearest edge x");
  approx(recovered.pose.z, 0, 0.05, "nearest edge z");
  assert.equal(isPositionValid(recovered.pose.x, recovered.pose.z, movementGeometry, PLAYER_RADIUS), true);
  const below = recoverPose({ x: 0, z: -100, yaw: 0, pitch: 0 }, movementGeometry);
  approx(below.pose.z, -8 + PLAYER_RADIUS, 0.05, "nearest south edge z");
  assert.equal(isPositionValid(below.pose.x, below.pose.z, movementGeometry, PLAYER_RADIUS), true);
});

test("collision: positions inside box or circle obstacles recover to valid standing positions", () => {
  const fromBox = recoverPose({ x: 3, z: 2, yaw: 0.2, pitch: 0 }, movementGeometry);
  assert.equal(fromBox.recovered, true);
  assert.ok(fromBox.source === "nearest" || fromBox.source === "fallback");
  assert.equal(isPositionValid(fromBox.pose.x, fromBox.pose.z, movementGeometry, PLAYER_RADIUS), true);
  const boxDistance = Math.hypot(fromBox.pose.x - 3, fromBox.pose.z - 2);
  assert.ok(boxDistance >= 0.82 - 1e-6, "recovered point must clear the box reach");
  assert.ok(boxDistance <= 1.05, `recovered point should be near the box, got ${boxDistance}`);
  assert.equal(fromBox.pose.yaw, 0.2);
  const fromCircle = recoverPose({ x: -3, z: 2, yaw: 0, pitch: 0 }, movementGeometry);
  assert.equal(fromCircle.recovered, true);
  assert.equal(isPositionValid(fromCircle.pose.x, fromCircle.pose.z, movementGeometry, PLAYER_RADIUS), true);
  const circleDistance = Math.hypot(fromCircle.pose.x + 3, fromCircle.pose.z - 2);
  assert.ok(circleDistance >= 0.82 - 1e-6, "recovered point must clear the circle reach");
  assert.ok(circleDistance <= 1.05, `recovered point should be near the circle, got ${circleDistance}`);
});

test("collision: non-finite poses recover with or without a fallback and never return NaN", () => {
  const withFallback = recoverPose(
    { x: Number.NaN, z: Number.POSITIVE_INFINITY, yaw: Number.NaN, pitch: Number.NaN },
    movementGeometry,
    DEFAULT_MOVEMENT_CONFIG,
    { x: 1, z: 1, yaw: 0.75 },
  );
  assert.equal(withFallback.recovered, true);
  assert.equal(withFallback.source, "fallback");
  assert.deepEqual(withFallback.pose, { x: 1, z: 1, yaw: 0.75, pitch: 0 });
  const withoutFallback = recoverPose(
    { x: Number.NaN, z: Number.NaN, yaw: Number.NaN, pitch: Number.NaN },
    movementGeometry,
  );
  assert.equal(withoutFallback.recovered, true);
  assert.equal(withoutFallback.source, "nearest");
  for (const key of ["x", "z", "yaw", "pitch"]) {
    assert.ok(Number.isFinite(withoutFallback.pose[key]), `${key} must be finite`);
  }
  approx(withoutFallback.pose.x, 0, 0.25, "origin nearest x");
  approx(withoutFallback.pose.z, 0, 0.25, "origin nearest z");
  assert.equal(isPositionValid(withoutFallback.pose.x, withoutFallback.pose.z, movementGeometry, PLAYER_RADIUS), true);
  // A non-finite yaw or pitch alone is also repaired.
  const badYaw = recoverPose({ x: 0, z: 0, yaw: Number.NaN, pitch: 0 }, movementGeometry, DEFAULT_MOVEMENT_CONFIG, { x: 1, z: 1, yaw: 0.5 });
  assert.equal(badYaw.recovered, true);
  assert.equal(badYaw.pose.yaw, 0.5);
  const badPitch = recoverPose({ x: 0, z: 0, yaw: 0.4, pitch: Number.NaN }, movementGeometry);
  assert.equal(badPitch.recovered, true);
  assert.equal(badPitch.pose.pitch, 0);
  approx(badPitch.pose.x, 0, 1e-6, "bad pitch repair keeps the nearest valid x");
  assert.equal(badPitch.pose.yaw, 0.4);
  assert.equal(isPositionValid(badPitch.pose.x, badPitch.pose.z, movementGeometry, PLAYER_RADIUS), true);
});

test("collision: degenerate geometry still yields a finite pose and findNearestValidPosition reports null", () => {
  const empty = { grounds: [], obstacles: [] };
  assert.equal(findNearestValidPosition(1, 2, empty, PLAYER_RADIUS), null);
  const recoveredEmpty = recoverPose({ x: 1, z: 2, yaw: 0, pitch: 0 }, empty);
  assert.equal(recoveredEmpty.recovered, true);
  assert.deepEqual(recoveredEmpty.pose, { x: 1, z: 2, yaw: 0, pitch: 0 });
  // Ground fully covered by an obstacle: no valid point exists, projection still stays finite and inside the ground.
  const covered = {
    grounds: [{ id: "ground", minX: 0, maxX: 2, minZ: 0, maxZ: 2 }],
    obstacles: [{ kind: "rect", id: "cover", minX: -1, maxX: 3, minZ: -1, maxZ: 3 }],
  };
  assert.equal(findNearestValidPosition(5, 5, covered, PLAYER_RADIUS), null);
  const projected = recoverPose({ x: 5, z: 5, yaw: 0, pitch: 0 }, covered);
  assert.equal(projected.recovered, true);
  assert.ok(Number.isFinite(projected.pose.x) && Number.isFinite(projected.pose.z));
  assert.ok(projected.pose.x >= 0 + PLAYER_RADIUS && projected.pose.x <= 2 - PLAYER_RADIUS + 1e-9);
  assert.ok(projected.pose.z >= 0 + PLAYER_RADIUS && projected.pose.z <= 2 - PLAYER_RADIUS + 1e-9);
  // A tiny fully-valid patch is still found by the grid search (no obstacles, small ground).
  const tiny = { grounds: [{ id: "tiny", minX: 0, maxX: 1, minZ: 0, maxZ: 1 }], obstacles: [] };
  const nearest = findNearestValidPosition(5, 5, tiny, PLAYER_RADIUS);
  assert.ok(nearest);
  approx(nearest.x, 1 - PLAYER_RADIUS, 0.03, "tiny nearest x");
  approx(nearest.z, 1 - PLAYER_RADIUS, 0.03, "tiny nearest z");
});

test("collision: stepMovement recovers an invalid pose before moving and reports the source", () => {
  const fallenBack = stepMovement(
    { x: 100, z: 0, yaw: 0.4, pitch: 0 },
    { forward: 1, strafe: 0 },
    1 / 60,
    movementGeometry,
    undefined,
    { x: 1, z: 1, yaw: 0.25 },
  );
  assert.equal(fallenBack.recovered, true);
  assert.equal(fallenBack.recovery, "fallback");
  assert.deepEqual(fallenBack.pose, { x: 1, z: 1, yaw: 0.25, pitch: 0 });
  assert.equal(fallenBack.blockedX, false);
  assert.equal(fallenBack.blockedZ, false);
  const nearby = stepMovement({ x: 100, z: 0, yaw: 0, pitch: 0 }, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry);
  assert.equal(nearby.recovered, true);
  assert.equal(nearby.recovery, "nearest");
  assert.equal(isPositionValid(nearby.pose.x, nearby.pose.z, movementGeometry, PLAYER_RADIUS), true);
  approx(nearby.pose.x, 10 - PLAYER_RADIUS, 0.05, "recovered x");
  // Recovery also happens when dt is zero, so an invalid pose is never carried forward.
  const idle = stepMovement({ x: 0, z: 50, yaw: 0, pitch: 0 }, { forward: 0, strafe: 0 }, 0, movementGeometry, undefined, { x: 1, z: 1 });
  assert.equal(idle.recovered, true);
  assert.deepEqual(idle.pose, { x: 1, z: 1, yaw: 0, pitch: 0 });
  // A valid pose with zero input is not reported as recovered.
  const idleValid = stepMovement({ x: 1, z: 1, yaw: 0, pitch: 0 }, { forward: 0, strafe: 0 }, 0, movementGeometry);
  assert.equal(idleValid.recovered, false);
  assert.equal(idleValid.recovery, "none");
});

test("collision: resolveMovementConfig merges valid overrides and ignores invalid ones", () => {
  assert.deepEqual(resolveMovementConfig(), DEFAULT_MOVEMENT_CONFIG);
  const custom = resolveMovementConfig({ moveSpeed: 6.4, playerRadius: 0.2 });
  assert.equal(custom.moveSpeed, 6.4);
  assert.equal(custom.playerRadius, 0.2);
  assert.equal(custom.eyeHeight, DEFAULT_MOVEMENT_CONFIG.eyeHeight);
  assert.equal(custom.maxStepSeconds, DEFAULT_MOVEMENT_CONFIG.maxStepSeconds);
  assert.equal(custom.pitchLimit, DEFAULT_MOVEMENT_CONFIG.pitchLimit);
  const invalid = resolveMovementConfig({
    moveSpeed: Number.NaN,
    playerRadius: -1,
    maxStepSeconds: 0,
    pitchLimit: -2,
    eyeHeight: Number.POSITIVE_INFINITY,
  });
  assert.deepEqual(invalid, DEFAULT_MOVEMENT_CONFIG);
  // Overrides actually take effect in stepMovement.
  const faster = stepMovement({ x: 0, z: 0, yaw: 0, pitch: 0 }, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry, { moveSpeed: 6.4 });
  approx(faster.pose.z, -6.4 / 60, 1e-9, "custom speed");
  const frozen = stepMovement({ x: 0, z: 0, yaw: 0, pitch: 0 }, { forward: 1, strafe: 0 }, 1 / 60, movementGeometry, { moveSpeed: 0 });
  assert.deepEqual(frozen.pose, { x: 0, z: 0, yaw: 0, pitch: 0 });
  assert.equal(frozen.blockedX, false);
  assert.equal(frozen.blockedZ, false);
});


// ---------------------------------------------------------------------------
// blockout.ts
// ---------------------------------------------------------------------------

function createBuildScene() {
  return {
    id: "scene-build-fixture",
    title: "构建夹具",
    kind: "subscene",
    parentSceneId: null,
    anchors: [],
    layout: [
      { id: "prim-build-ground", type: "ground", position: [0, -0.05, 0], size: [12, 0.1, 10] },
      { id: "prim-build-wall", type: "wall", position: [0, 1.5, -4.8], size: [12, 3, 0.4] },
      {
        id: "prim-build-door",
        type: "doorFrame",
        position: [0, 1.35, 4.8],
        size: [3, 2.7, 0.4],
        openingWidth: 1.8,
        openingHeight: 2.3,
      },
      { id: "prim-build-box", type: "box", position: [3, 0.25, 1], size: [0.8, 0.5, 0.8] },
      { id: "prim-build-pedestal", type: "pedestal", position: [-2, 0.4, -1], size: [0.8, 0.8, 0.8] },
      { id: "prim-build-capsule", type: "capsule", position: [0, 0.9, 0], radius: 0.3, height: 1.8 },
      { id: "prim-build-cylinder", type: "cylinder", position: [-2, 1.05, -1], radius: 0.2, height: 0.5 },
    ],
  };
}

function meshesUnder(root) {
  const found = [];
  root.traverse((object) => {
    if (object.isMesh) found.push(object);
  });
  return found;
}

function worldBoundsOf(mesh) {
  mesh.geometry.computeBoundingBox();
  const box = mesh.geometry.boundingBox;
  assert.ok(box, "geometry bounding box should be computable");
  let offsetX = mesh.position.x;
  let offsetY = mesh.position.y;
  let offsetZ = mesh.position.z;
  let parent = mesh.parent;
  while (parent && parent.isGroup && parent.parent && parent.type !== "Scene") {
    offsetX += parent.position.x;
    offsetY += parent.position.y;
    offsetZ += parent.position.z;
    parent = parent.parent;
  }
  return {
    minX: box.min.x + offsetX,
    maxX: box.max.x + offsetX,
    minY: box.min.y + offsetY,
    maxY: box.max.y + offsetY,
    minZ: box.min.z + offsetZ,
    maxZ: box.max.z + offsetZ,
  };
}

function assertBounds(bounds, expected, epsilon = 1e-5) {
  for (const key of ["minX", "maxX", "minY", "maxY", "minZ", "maxZ"]) {
    if (expected[key] !== undefined) approx(bounds[key], expected[key], epsilon, key);
  }
}

test("blockout: builds one deterministic object per primitive with expected statistics", () => {
  const scene = createBuildScene();
  const built = buildBlockoutScene(scene);
  assert.equal(built.sceneId, "scene-build-fixture");
  assert.ok(built.root instanceof Group);
  assert.equal(built.root.name, "blockout:scene-build-fixture");
  assert.equal(built.root.userData.sceneId, "scene-build-fixture");
  assert.equal(built.isDisposed, false);
  assert.equal(built.meshesByPrimitiveId.size, scene.layout.length);
  assert.equal(built.root.children.length, scene.layout.length);
  assert.equal(built.meshes.length, 9, "six single meshes plus three doorFrame parts");
  assert.deepEqual(built.stats, { meshes: 9, geometries: 9, materials: 7, textures: 0 });
  assert.deepEqual(
    built.meshes.map((mesh) => mesh.name).sort(),
    [
      "prim-build-box",
      "prim-build-capsule",
      "prim-build-cylinder",
      "prim-build-door:lintel",
      "prim-build-door:pillar-left",
      "prim-build-door:pillar-right",
      "prim-build-ground",
      "prim-build-pedestal",
      "prim-build-wall",
    ],
  );
  const layoutIds = new Set(scene.layout.map((primitive) => primitive.id));
  for (const primitive of scene.layout) {
    const object = built.meshesByPrimitiveId.get(primitive.id);
    assert.ok(object, `missing object for ${primitive.id}`);
    assert.equal(object.userData.primitiveId, primitive.id);
    assert.equal(object.userData.primitiveType, primitive.type);
    if (primitive.type === "doorFrame") {
      assert.ok(object instanceof Group);
      assert.equal(object.children.length, 3);
      assert.deepEqual(object.children.map((child) => child.name), [
        "prim-build-door:pillar-left",
        "prim-build-door:pillar-right",
        "prim-build-door:lintel",
      ]);
      assert.ok(object.children.every((child) => child instanceof Mesh));
    } else {
      assert.ok(object instanceof Mesh);
    }
  }
  assert.ok(built.meshes.every((mesh) => mesh instanceof Mesh));
  assert.ok(built.meshes.every((mesh) => layoutIds.has(mesh.userData.primitiveId)));
  const typeOf = (id) => built.meshesByPrimitiveId.get(id).geometry.type;
  assert.equal(typeOf("prim-build-capsule"), "CapsuleGeometry");
  assert.equal(typeOf("prim-build-cylinder"), "CylinderGeometry");
  for (const id of ["prim-build-ground", "prim-build-wall", "prim-build-box", "prim-build-pedestal"]) {
    assert.equal(typeOf(id), "BoxGeometry");
  }
  for (const mesh of built.meshes) {
    assert.ok(mesh.geometry.attributes.position.count > 0, `${mesh.name} should have vertices`);
    assert.equal(mesh.geometry.attributes.position.itemSize, 3);
  }
  built.dispose();
});

test("blockout: mesh positions and extents follow the centre-of-bounds convention", () => {
  const scene = createBuildScene();
  const built = buildBlockoutScene(scene);
  const byId = built.meshesByPrimitiveId;
  const ground = byId.get("prim-build-ground");
  assert.equal(ground.position.x, 0);
  assert.equal(ground.position.y, -0.05);
  assert.equal(ground.position.z, 0);
  assertBounds(worldBoundsOf(ground), { minX: -6, maxX: 6, minY: -0.1, maxY: 0, minZ: -5, maxZ: 5 });
  assertBounds(worldBoundsOf(byId.get("prim-build-wall")), { minY: 0, maxY: 3, minZ: -5, maxZ: -4.6 });
  assertBounds(worldBoundsOf(byId.get("prim-build-box")), { minX: 2.6, maxX: 3.4, minY: 0, maxY: 0.5, minZ: 0.6, maxZ: 1.4 });
  assertBounds(worldBoundsOf(byId.get("prim-build-pedestal")), { minX: -2.4, maxX: -1.6, minY: 0, maxY: 0.8, minZ: -1.4, maxZ: -0.6 });
  // Capsule and cylinder are centred on position with their full height.
  const capsuleBounds = worldBoundsOf(byId.get("prim-build-capsule"));
  assertBounds(capsuleBounds, { minX: -0.3, maxX: 0.3, minY: 0, maxY: 1.8, minZ: -0.3, maxZ: 0.3 }, 1e-4);
  const cylinderBounds = worldBoundsOf(byId.get("prim-build-cylinder"));
  assertBounds(cylinderBounds, { minX: -2.2, maxX: -1.8, minY: 0.8, maxY: 1.3, minZ: -1.2, maxZ: -0.8 }, 1e-4);
  // Door frame parts: pillars left/right of the opening, lintel only above openingHeight.
  const doorGroup = byId.get("prim-build-door");
  const parts = new Map(doorGroup.children.map((child) => [child.userData.part, child]));
  const leftBounds = worldBoundsOf(parts.get("pillar-left"));
  const rightBounds = worldBoundsOf(parts.get("pillar-right"));
  const lintelBounds = worldBoundsOf(parts.get("lintel"));
  assertBounds(leftBounds, { minX: -1.5, maxX: -0.9, minY: 0, maxY: 2.7, minZ: 4.6, maxZ: 5.0 });
  assertBounds(rightBounds, { minX: 0.9, maxX: 1.5, minY: 0, maxY: 2.7, minZ: 4.6, maxZ: 5.0 });
  assertBounds(lintelBounds, { minX: -0.9, maxX: 0.9, minY: 2.3, maxY: 2.7, minZ: 4.6, maxZ: 5.0 });
  // The visual pillars match the collision pillars derived from the same layout.
  const pillars = deriveDoorFramePillars(scene.layout.find((entry) => entry.id === "prim-build-door"));
  const collisionRects = built.collisionGeometry.obstacles.filter((obstacle) => obstacle.kind === "rect");
  assert.equal(pillars.length, 2);
  const leftCollider = collisionRects.find((obstacle) => obstacle.id === doorFramePillarId("prim-build-door", "left"));
  assertRectBounds(leftCollider, leftBounds, 1e-4);
  assertRectBounds(built.collisionGeometry.obstacles.find((obstacle) => obstacle.id === "prim-build-door#pillar-right"), rightBounds, 1e-4);
  // No mesh part covers the walkable opening below the lintel.
  assert.ok(lintelBounds.minY >= 2.3 - 1e-6);
  assert.ok(leftBounds.maxX <= -0.9 + 1e-6);
  assert.ok(rightBounds.minX >= 0.9 - 1e-6);
  built.dispose();
});

test("blockout: materials are plain numeric Lambert materials with no textures or external assets", () => {
  const built = buildBlockoutScene(createBuildScene());
  assert.deepEqual(Object.keys(BLOCKOUT_COLORS).sort(), [
    "box",
    "capsule",
    "cylinder",
    "doorFrame",
    "ground",
    "pedestal",
    "wall",
  ]);
  for (const value of Object.values(BLOCKOUT_COLORS)) {
    assert.equal(typeof value, "number");
    assert.ok(Number.isInteger(value) && value >= 0 && value <= 0xffffff);
  }
  assert.equal(built.stats.textures, 0);
  for (const mesh of built.meshes) {
    assert.ok(mesh.material instanceof MeshLambertMaterial);
    assert.equal(mesh.material.map, null);
    assert.equal(mesh.material.color.getHex(), BLOCKOUT_COLORS[mesh.userData.primitiveType]);
  }
  // One shared material per primitive type, never one per mesh.
  const wall = built.meshesByPrimitiveId.get("prim-build-wall");
  assert.equal(wall.material.name, "blockout-wall");
  const doorChildren = built.meshesByPrimitiveId.get("prim-build-door").children;
  assert.equal(doorChildren[0].material, doorChildren[1].material);
  assert.equal(doorChildren[0].material, doorChildren[2].material);
  assert.notEqual(doorChildren[0].material, wall.material);
  assert.equal(new Set(built.meshes.map((mesh) => mesh.material)).size, 7);
  const source = readFileSync(new URL("../../src/stage1/world/blockout.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /https?:\/\//, "no remote URLs in the blockout module");
  assert.doesNotMatch(source, /TextureLoader|GLTFLoader|FontLoader|ObjectLoader|ImageLoader/);
  assert.doesNotMatch(source, /new\s+Texture\b/);
  assert.doesNotMatch(source, /from\s+["']three\/examples/);
  built.dispose();
});

test("blockout: repeated builds are deterministic, independent and do not mutate the layout", () => {
  const scene = createBuildScene();
  const before = clone(scene);
  const first = buildBlockoutScene(scene);
  const second = buildBlockoutScene(scene);
  assert.deepEqual(scene, before, "the input scene must not be mutated");
  assert.deepEqual(first.stats, second.stats);
  assert.deepEqual(first.meshes.map((mesh) => mesh.name), second.meshes.map((mesh) => mesh.name));
  assert.deepEqual(
    first.meshes.map((mesh) => mesh.geometry.type),
    second.meshes.map((mesh) => mesh.geometry.type),
  );
  assert.deepEqual(
    first.meshes.map((mesh) => [mesh.position.x, mesh.position.y, mesh.position.z]),
    second.meshes.map((mesh) => [mesh.position.x, mesh.position.y, mesh.position.z]),
  );
  assert.deepEqual(
    first.meshes.map((mesh) => mesh.geometry.attributes.position.count),
    second.meshes.map((mesh) => mesh.geometry.attributes.position.count),
  );
  assert.notEqual(first.root, second.root);
  assert.notEqual(first.meshes[0].geometry, second.meshes[0].geometry);
  // Disposing one build must not touch the other one.
  first.dispose();
  assert.equal(second.isDisposed, false);
  assert.equal(second.root.children.length, 7);
  assert.equal(second.meshes.length, 9);
  assert.equal(second.meshes[0].geometry.attributes.position.count > 0, true);
  second.dispose();
});

test("blockout: excludeIds only removes collision blockers, never meshes", () => {
  const scene = createBuildScene();
  const full = buildBlockoutScene(scene);
  const partial = buildBlockoutScene(scene, { excludeIds: ["prim-build-capsule"] });
  assert.equal(partial.meshesByPrimitiveId.has("prim-build-capsule"), true);
  assert.equal(partial.meshes.length, full.meshes.length);
  assert.deepEqual(partial.stats, full.stats);
  assert.deepEqual(full.collisionGeometry, deriveCollisionGeometry(scene));
  assert.deepEqual(partial.collisionGeometry, deriveCollisionGeometry(scene, { excludeIds: ["prim-build-capsule"] }));
  assert.equal(partial.collisionGeometry.obstacles.some((obstacle) => obstacle.id === "prim-build-capsule"), false);
  assert.equal(full.collisionGeometry.obstacles.some((obstacle) => obstacle.id === "prim-build-capsule"), true);
  full.dispose();
  partial.dispose();
});

test("blockout: dispose releases every geometry and material exactly once and is idempotent", () => {
  const built = buildBlockoutScene(createBuildScene());
  const doorGroup = built.meshesByPrimitiveId.get("prim-build-door");
  const meshes = meshesUnder(built.root);
  assert.equal(meshes.length, 9);
  const geometryCounts = new Map();
  const materialCounts = new Map();
  const wrapDispose = (resource, counts) => {
    const original = resource.dispose.bind(resource);
    counts.set(resource, 0);
    resource.dispose = () => {
      counts.set(resource, counts.get(resource) + 1);
      original();
    };
  };
  for (const mesh of meshes) wrapDispose(mesh.geometry, geometryCounts);
  for (const material of new Set(meshes.map((mesh) => mesh.material))) wrapDispose(material, materialCounts);
  assert.equal(geometryCounts.size, 9);
  assert.equal(materialCounts.size, 7);
  built.dispose();
  assert.equal(built.isDisposed, true);
  assert.equal(built.root.children.length, 0);
  assert.equal(built.meshes.length, 0);
  assert.equal(built.meshesByPrimitiveId.size, 0);
  assert.equal(doorGroup.children.length, 0, "nested doorFrame group children are released too");
  assert.deepEqual(built.stats, { meshes: 0, geometries: 0, materials: 0, textures: 0 });
  for (const [geometry, count] of geometryCounts) {
    assert.equal(count, 1, `geometry ${geometry.type} disposed ${count} times`);
  }
  for (const [material, count] of materialCounts) {
    assert.equal(count, 1, `material ${material.name} disposed ${count} times`);
  }
  // A second dispose is a no-op.
  built.dispose();
  for (const count of geometryCounts.values()) assert.equal(count, 1);
  for (const count of materialCounts.values()) assert.equal(count, 1);
  // Building again after disposal starts from clean resources.
  const again = buildBlockoutScene(createBuildScene());
  assert.deepEqual(again.stats, { meshes: 9, geometries: 9, materials: 7, textures: 0 });
  assert.equal(again.isDisposed, false);
  assert.equal(again.root.children.length, 7);
  again.dispose();
});

test("blockout: an empty layout builds and disposes cleanly", () => {
  const scene = { ...createBuildScene(), layout: [] };
  const built = buildBlockoutScene(scene);
  assert.deepEqual(built.stats, { meshes: 0, geometries: 0, materials: 0, textures: 0 });
  assert.equal(built.root.children.length, 0);
  assert.equal(built.meshes.length, 0);
  assert.equal(built.meshesByPrimitiveId.size, 0);
  assert.deepEqual(built.collisionGeometry, { grounds: [], obstacles: [] });
  built.dispose();
  assert.equal(built.isDisposed, true);
  built.dispose();
});


// ---------------------------------------------------------------------------
// interaction.ts fixtures: a main scene with a door, and a subscene with two
// characters (one behind a screen wall), one pedestal prop, and a return door.
// ---------------------------------------------------------------------------

function createInteractionManifest() {
  const roomAnchors = [
    { id: "anchor-fixture-spawn", kind: "spawn", position: [0, 0, 5], rotationY: 0, radius: 0.5 },
    { id: "anchor-fixture-room-door", kind: "door", position: [0, 0, 6.2], rotationY: 0, radius: 0.85, label: "返回主庭" },
    { id: "anchor-fixture-room-arrival", kind: "arrival", position: [0, 0, 4.8], rotationY: 0, radius: 0.5 },
    { id: "anchor-fixture-a", kind: "interaction", position: [-1.0, 0, 0.9], rotationY: 0, radius: 0.35, label: "甲角色" },
    { id: "anchor-fixture-b", kind: "interaction", position: [3.0, 0, 0.9], rotationY: 0, radius: 0.35, label: "乙角色" },
    { id: "anchor-fixture-vase", kind: "interaction", position: [-2.0, 0, -0.1], rotationY: 0, radius: 0.35, label: "占位花瓶" },
  ];
  const mainAnchors = [
    { id: "anchor-fixture-main-door", kind: "door", position: [0, 0, 3.0], rotationY: 0, radius: 0.9, label: "子室入口" },
    { id: "anchor-fixture-main-arrival", kind: "arrival", position: [0, 0, 1.2], rotationY: 3.141592653589793, radius: 0.5 },
  ];
  const roomLayout = [
    { id: "prim-fixture-room-ground", type: "ground", position: [0, -0.05, 0], size: [16, 0.1, 14] },
    { id: "prim-fixture-capsule-a", type: "capsule", position: [-1.0, 0.9, 0.0], radius: 0.35, height: 1.8 },
    { id: "prim-fixture-capsule-b", type: "capsule", position: [3.0, 0.9, -1.6], radius: 0.35, height: 1.8 },
    { id: "prim-fixture-wall-screen", type: "wall", position: [3.0, 1.25, -0.6], size: [0.5, 2.5, 0.4] },
    { id: "prim-fixture-pedestal", type: "pedestal", position: [-2.0, 0.4, -1.0], size: [0.8, 0.8, 0.8] },
    { id: "prim-fixture-cylinder-vase", type: "cylinder", position: [-2.0, 1.05, -1.0], radius: 0.2, height: 0.5 },
  ];
  const mainLayout = [
    { id: "prim-fixture-main-ground", type: "ground", position: [0, -0.05, 0], size: [20, 0.1, 20] },
    { id: "prim-fixture-main-wall", type: "wall", position: [0, 1.5, 9.5], size: [8, 3, 0.4] },
    {
      id: "prim-fixture-main-doorframe",
      type: "doorFrame",
      position: [0, 1.35, 6.0],
      size: [3, 2.7, 0.4],
      openingWidth: 1.8,
      openingHeight: 2.3,
    },
  ];
  const toFixtureAnchors = (sceneId, anchors) =>
    anchors.map((anchor) => ({
      id: anchor.id,
      sceneId,
      kind: anchor.kind,
      position: [...anchor.position],
      rotationY: anchor.rotationY,
      radius: anchor.radius,
      testOnly: true,
    }));
  return {
    schemaVersion: 1,
    worldId: "world-fixture",
    contentVersion: "0.1.0",
    title: "交互夹具",
    testOnly: true,
    entrySceneId: "scene-fixture-room",
    entryAnchorId: "anchor-fixture-spawn",
    coordinates: { units: "meters", up: "y", handedness: "right" },
    scenes: [
      {
        id: "scene-fixture-main",
        title: "主庭",
        kind: "main",
        parentSceneId: null,
        anchors: mainAnchors,
        layout: mainLayout,
      },
      {
        id: "scene-fixture-room",
        title: "子室",
        kind: "subscene",
        parentSceneId: "scene-fixture-main",
        anchors: roomAnchors,
        layout: roomLayout,
      },
    ],
    interactions: [
      {
        id: "interaction-fixture-talk-a",
        sceneId: "scene-fixture-room",
        anchorId: "anchor-fixture-a",
        action: "talk",
        trigger: "click",
        targetId: "dialogue-fixture-a",
        targetPrimitiveId: "prim-fixture-capsule-a",
        maxDistance: 3.2,
        prompt: "与甲交谈",
      },
      {
        id: "interaction-fixture-talk-b",
        sceneId: "scene-fixture-room",
        anchorId: "anchor-fixture-b",
        action: "talk",
        trigger: "click",
        targetId: "dialogue-fixture-b",
        targetPrimitiveId: "prim-fixture-capsule-b",
        maxDistance: 3.2,
        prompt: "与乙交谈",
      },
      {
        id: "interaction-fixture-inspect-vase",
        sceneId: "scene-fixture-room",
        anchorId: "anchor-fixture-vase",
        action: "inspect",
        trigger: "click",
        targetId: "info-fixture-vase",
        targetPrimitiveId: "prim-fixture-cylinder-vase",
        maxDistance: 3.2,
        prompt: "查看占位花瓶",
      },
      {
        id: "interaction-fixture-return-main",
        sceneId: "scene-fixture-room",
        anchorId: "anchor-fixture-room-door",
        action: "travel",
        trigger: "enter-zone",
        targetId: "scene-fixture-main",
        targetAnchorId: "anchor-fixture-main-arrival",
        prompt: "走出子室",
      },
      {
        id: "interaction-fixture-enter-room",
        sceneId: "scene-fixture-main",
        anchorId: "anchor-fixture-main-door",
        action: "travel",
        trigger: "enter-zone",
        targetId: "scene-fixture-room",
        targetAnchorId: "anchor-fixture-room-arrival",
        prompt: "进入子室",
      },
    ],
    infos: [
      { id: "info-fixture-vase", title: "占位花瓶", body: "用于验证检视流程的占位说明。", testOnly: true },
    ],
    dialogues: [
      {
        id: "dialogue-fixture-a",
        speakerCharacterId: "character-fixture-jia",
        lines: ["甲角色的第一句占位对白。", "甲角色的第二句占位对白。"],
        testOnly: true,
      },
      {
        id: "dialogue-fixture-b",
        speakerCharacterId: "character-fixture-yi",
        lines: ["乙角色的第一句占位对白。"],
        testOnly: true,
      },
    ],
    roadList: [
      {
        id: "roadlist-fixture-room",
        label: "子室",
        targetSceneId: "scene-fixture-room",
        targetAnchorId: "anchor-fixture-room-arrival",
        enabled: true,
        order: 1,
      },
    ],
    fixtures: {
      id: "fixtures-fixture",
      testOnly: true,
      characters: [
        { id: "character-fixture-jia", canonicalName: "甲角色", testOnly: true },
        { id: "character-fixture-yi", canonicalName: "乙角色", testOnly: true },
      ],
      scenes: [
        { id: "scene-fixture-main", name: "主庭", status: "blockout", testOnly: true },
        { id: "scene-fixture-room", name: "子室", status: "blockout", testOnly: true },
      ],
      anchors: [...toFixtureAnchors("scene-fixture-main", mainAnchors), ...toFixtureAnchors("scene-fixture-room", roomAnchors)],
    },
  };
}

const manifest = createInteractionManifest();
const ROOM = "scene-fixture-room";
const MAIN = "scene-fixture-main";
const roomScene = manifest.scenes.find((scene) => scene.id === ROOM);
const mainScene = manifest.scenes.find((scene) => scene.id === MAIN);

function evaluateRoom(x, z, yaw, extra = {}) {
  return evaluateInteractions({ manifest, sceneId: ROOM, player: { x, z, yaw }, ...extra });
}

function candidateOf(candidates, interactionId) {
  const found = candidates.find((candidate) => candidate.interactionId === interactionId);
  assert.ok(found, `missing candidate ${interactionId}`);
  return found;
}

function interactionById(source, interactionId) {
  const found = source.interactions.find((interaction) => interaction.id === interactionId);
  assert.ok(found, `missing interaction ${interactionId}`);
  return found;
}

const TALK_A = "interaction-fixture-talk-a";
const TALK_B = "interaction-fixture-talk-b";
const VASE = "interaction-fixture-inspect-vase";
const RETURN_MAIN = "interaction-fixture-return-main";
const ENTER_ROOM = "interaction-fixture-enter-room";

// ---------------------------------------------------------------------------
// interaction.ts: evaluateInteractions
// ---------------------------------------------------------------------------

test("interaction: click candidates become available; enter-zone candidates report not-click", () => {
  const candidates = evaluateRoom(-1, 1.4, 0);
  assert.deepEqual(
    candidates.map((candidate) => candidate.interactionId),
    [TALK_A, TALK_B, VASE, RETURN_MAIN],
    "manifest order is preserved and only this scene is included",
  );
  const talk = candidateOf(candidates, TALK_A);
  assert.equal(talk.available, true);
  assert.equal(talk.reason, null);
  assert.equal(talk.trigger, "click");
  assert.equal(talk.action, "talk");
  assert.equal(talk.sceneId, ROOM);
  assert.equal(talk.anchorId, "anchor-fixture-a");
  assert.equal(talk.targetId, "dialogue-fixture-a");
  assert.equal(talk.targetPrimitiveId, "prim-fixture-capsule-a");
  assert.equal(talk.prompt, "与甲交谈");
  assert.equal(talk.anchor.id, "anchor-fixture-a");
  assert.equal(talk.targetPrimitive.id, "prim-fixture-capsule-a");
  assert.equal(talk.interaction.id, TALK_A);
  approx(talk.distance, 0.5, 1e-9, "talk-a distance");
  approx(talk.facingDot, 1, 1e-9, "talk-a facing dot");
  approx(talk.angle, 0, 1e-9, "talk-a angle");
  assert.equal(talk.maxDistance, 3.2);
  const travel = candidateOf(candidates, RETURN_MAIN);
  assert.equal(travel.trigger, "enter-zone");
  assert.equal(travel.action, "travel");
  assert.equal(travel.available, false);
  assert.equal(travel.reason, "not-click");

  const mainCandidates = evaluateInteractions({ manifest, sceneId: MAIN, player: { x: 0, z: 0, yaw: 0 } });
  assert.equal(mainCandidates.length, 1);
  assert.equal(mainCandidates[0].interactionId, ENTER_ROOM);
  assert.equal(mainCandidates[0].available, false);
  assert.equal(mainCandidates[0].reason, "not-click");
  assert.deepEqual(evaluateInteractions({ manifest, sceneId: "scene-unknown", player: { x: 0, z: 0, yaw: 0 } }), []);
});

test("interaction: reach uses the interaction maxDistance and falls back to 3.2m", () => {
  assert.equal(DEFAULT_INTERACTION_MAX_DISTANCE, 3.2);
  const far = candidateOf(evaluateRoom(-1, 4.2, 0), TALK_A);
  assert.equal(far.available, false);
  assert.equal(far.reason, "too-far");
  approx(far.distance, 3.3, 1e-9, "far distance");
  assert.equal(far.maxDistance, 3.2);

  // Omit maxDistance from the record: the 3.2m default applies.
  const defaulted = clone(manifest);
  delete defaulted.interactions.find((interaction) => interaction.id === TALK_A).maxDistance;
  const nearDefault = candidateOf(
    evaluateInteractions({ manifest: defaulted, sceneId: ROOM, player: { x: -1, z: 4.0, yaw: 0 } }),
    TALK_A,
  );
  assert.equal(nearDefault.maxDistance, DEFAULT_INTERACTION_MAX_DISTANCE);
  approx(nearDefault.distance, 3.1, 1e-9, "default reach distance");
  assert.equal(nearDefault.available, true);
  assert.equal(nearDefault.reason, null);
  const farDefault = candidateOf(
    evaluateInteractions({ manifest: defaulted, sceneId: ROOM, player: { x: -1, z: 4.15, yaw: 0 } }),
    TALK_A,
  );
  assert.equal(farDefault.available, false);
  assert.equal(farDefault.reason, "too-far");

  // A shorter custom maxDistance shrinks the reach.
  const shortReach = clone(manifest);
  shortReach.interactions.find((interaction) => interaction.id === TALK_A).maxDistance = 1.0;
  const insideShort = candidateOf(
    evaluateInteractions({ manifest: shortReach, sceneId: ROOM, player: { x: -1, z: 1.8, yaw: 0 } }),
    TALK_A,
  );
  assert.equal(insideShort.available, true);
  assert.equal(insideShort.maxDistance, 1.0);
  const outsideShort = candidateOf(
    evaluateInteractions({ manifest: shortReach, sceneId: ROOM, player: { x: -1, z: 1.95, yaw: 0 } }),
    TALK_A,
  );
  assert.equal(outsideShort.available, false);
  assert.equal(outsideShort.reason, "too-far");
});

test("interaction: the 70 degree facing cone accepts inside and rejects outside or behind", () => {
  approx(INTERACTION_MAX_ANGLE_RADIANS, (70 * Math.PI) / 180, 1e-12);
  approx(INTERACTION_MIN_FACING_DOT, Math.cos(INTERACTION_MAX_ANGLE_RADIANS), 1e-12);
  assert.equal(DEFAULT_EYE_HEIGHT, 1.65);
  const inside = candidateOf(evaluateRoom(-1, 2.9, (69 * Math.PI) / 180), TALK_A);
  assert.equal(inside.available, true);
  assert.equal(inside.reason, null);
  approx(inside.facingDot, Math.cos((69 * Math.PI) / 180), 1e-9, "facing dot at 69 degrees");
  assert.ok(inside.angle <= INTERACTION_MAX_ANGLE_RADIANS + 1e-9, "angle stays in radians within the cone");
  approx(inside.angle, (69 * Math.PI) / 180, 1e-9, "angle at 69 degrees");
  const outside = candidateOf(evaluateRoom(-1, 2.9, (71 * Math.PI) / 180), TALK_A);
  assert.equal(outside.available, false);
  assert.equal(outside.reason, "behind");
  const behind = candidateOf(evaluateRoom(-1, 2.4, Math.PI), TALK_A);
  assert.equal(behind.available, false);
  assert.equal(behind.reason, "behind");
  approx(behind.facingDot, -1, 1e-9, "directly behind");
  approx(behind.angle, Math.PI, 1e-9, "behind angle");
  // Distance is checked before facing: far and behind reports too-far.
  const farBehind = candidateOf(evaluateRoom(-1, 6.0, Math.PI), TALK_A);
  assert.equal(farBehind.available, false);
  assert.equal(farBehind.reason, "too-far");
});

test("interaction: a wall occludes the character behind it until the wall is removed or excluded", () => {
  const player = { x: 3.0, z: 1.4, yaw: 0 };
  const all = evaluateRoom(player.x, player.z, player.yaw);
  const blocked = candidateOf(all, TALK_B);
  assert.equal(blocked.available, false);
  assert.equal(blocked.reason, "occluded");
  approx(blocked.distance, 0.5, 1e-9, "occluded candidate is still in reach");
  approx(blocked.facingDot, 1, 1e-9, "occluded candidate is still in front");
  assert.equal(selectInteractionFocus(all), null, "no prompt is offered while the only in-reach candidate is hidden");
  assert.equal(candidateOf(all, TALK_A).reason, "too-far");
  assert.equal(candidateOf(all, VASE).reason, "too-far");

  const noWall = clone(manifest);
  noWall.scenes.find((scene) => scene.id === ROOM).layout = noWall.scenes
    .find((scene) => scene.id === ROOM)
    .layout.filter((primitive) => primitive.id !== "prim-fixture-wall-screen");
  const open = candidateOf(
    evaluateInteractions({ manifest: noWall, sceneId: ROOM, player }),
    TALK_B,
  );
  assert.equal(open.available, true);
  assert.equal(open.reason, null);

  const fullGeometry = deriveCollisionGeometry(roomScene);
  const blockedByGeometry = candidateOf(
    evaluateInteractions({ manifest, sceneId: ROOM, player, geometry: fullGeometry }),
    TALK_B,
  );
  assert.equal(blockedByGeometry.reason, "occluded");
  const geometryWithoutWall = deriveCollisionGeometry(roomScene, { excludeIds: ["prim-fixture-wall-screen"] });
  const openByGeometry = candidateOf(
    evaluateInteractions({ manifest, sceneId: ROOM, player, geometry: geometryWithoutWall }),
    TALK_B,
  );
  assert.equal(openByGeometry.available, true);
  assert.equal(openByGeometry.reason, null);
});

test("interaction: a prop on a pedestal is not occluded by its own pedestal", () => {
  const normal = candidateOf(evaluateRoom(-2.0, -0.1, 0), VASE);
  assert.equal(normal.available, true);
  assert.equal(normal.reason, null);
  approx(normal.distance, 0, 1e-12, "standing on the anchor");
  approx(normal.facingDot, 1, 1e-9, "standing on the anchor faces the prop");
  // With a low eye the sight line passes through the pedestal box; the supporting
  // pedestal is still skipped so the prop stays inspectable.
  const lowEye = candidateOf(evaluateRoom(-2.0, -0.1, 0, { eyeHeight: 0.2 }), VASE);
  assert.equal(lowEye.available, true);
  assert.equal(lowEye.reason, null);
  // A low barrier that is not supporting the prop does occlude at the same low eye.
  const withBarrier = clone(manifest);
  withBarrier.scenes.find((scene) => scene.id === ROOM).layout.push({
    id: "prim-fixture-low-barrier",
    type: "wall",
    position: [-2.0, 0.5, -0.5],
    size: [1, 1, 0.2],
  });
  const blockedLow = candidateOf(
    evaluateInteractions({ manifest: withBarrier, sceneId: ROOM, player: { x: -2, z: -0.1, yaw: 0 }, eyeHeight: 0.2 }),
    VASE,
  );
  assert.equal(blockedLow.available, false);
  assert.equal(blockedLow.reason, "occluded");
  // At the default eye height the same low barrier is below the sight line.
  const clearHigh = candidateOf(evaluateRoom(-2.0, -0.1, 0), VASE);
  assert.equal(clearHigh.available, true);
});

test("interaction: two characters produce different independent results for the same manifest", () => {
  const nearA = evaluateRoom(-1.0, 1.4, 0);
  const talkA = candidateOf(nearA, TALK_A);
  const talkB = candidateOf(nearA, TALK_B);
  assert.equal(talkA.available, true);
  assert.notEqual(talkA.available, talkB.available);
  assert.equal(talkB.available, false);
  assert.equal(talkB.reason, "too-far");
  assert.equal(talkA.targetId, "dialogue-fixture-a");
  assert.equal(talkB.targetId, "dialogue-fixture-b");
  const resolvedA = resolveInteractionAction(manifest, talkA.interaction);
  const resolvedB = resolveInteractionAction(manifest, talkB.interaction);
  assert.equal(resolvedA.ok, true);
  assert.equal(resolvedB.ok, true);
  assert.notEqual(resolvedA.speakerName, resolvedB.speakerName);
  assert.notDeepEqual(resolvedA.dialogue.lines, resolvedB.dialogue.lines);
  // From in front of B, B is in reach but hidden; A is simply out of reach.
  const nearB = evaluateRoom(3.0, 1.4, 0);
  assert.equal(candidateOf(nearB, TALK_B).reason, "occluded");
  assert.equal(candidateOf(nearB, TALK_A).reason, "too-far");
});

test("interaction: selectInteractionFocus picks one nearest available candidate with facing as tie-break", () => {
  const nearA = evaluateRoom(-1.0, 1.4, 0);
  const talkA = candidateOf(nearA, TALK_A);
  const vase = candidateOf(nearA, VASE);
  assert.equal(talkA.available, true);
  assert.equal(vase.available, true, "the pedestal prop is also visible from this spot");
  assert.ok(talkA.distance < vase.distance);
  assert.equal(selectInteractionFocus(nearA)?.interactionId, TALK_A);
  // Step to where A is outside the facing cone: the vase becomes the single focus.
  const shifted = evaluateRoom(-1.5, 1.0, 0);
  const shiftedA = candidateOf(shifted, TALK_A);
  const shiftedVase = candidateOf(shifted, VASE);
  assert.equal(shiftedA.available, false);
  assert.equal(shiftedA.reason, "behind");
  assert.equal(shiftedVase.available, true);
  assert.equal(selectInteractionFocus(shifted)?.interactionId, VASE);
  // Away from every anchor there is no focus at all.
  assert.equal(selectInteractionFocus(evaluateRoom(6, 5, 0)), null);
  // Synthetic candidates: nearest wins, equal distance prefers the higher facing dot.
  const near = { ...talkA, interactionId: "near", available: true, reason: null, distance: 1.5, facingDot: 0.6 };
  const far = { ...talkA, interactionId: "far", available: true, reason: null, distance: 2.5, facingDot: 0.99 };
  assert.equal(selectInteractionFocus([far, near]).interactionId, "near");
  const moreCentered = { ...near, interactionId: "near-centered", facingDot: 0.95 };
  assert.equal(selectInteractionFocus([near, moreCentered]).interactionId, "near-centered");
  const tie = { ...near, interactionId: "tie" };
  assert.equal(selectInteractionFocus([near, tie]).interactionId, "near");
  assert.equal(selectInteractionFocus([{ ...near, available: false, reason: "occluded" }, far]), far);
  assert.equal(selectInteractionFocus([{ ...near, available: false, reason: "too-far" }, { ...far, available: false, reason: "behind" }]), null);
  assert.equal(selectInteractionFocus([]), null);
});

test("interaction: non-finite player input and dangling targets fail closed without throwing", () => {
  const nanX = evaluateRoom(Number.NaN, 0, 0);
  assert.equal(nanX.length, 4);
  assert.ok(nanX.every((candidate) => candidate.available === false));
  assert.equal(candidateOf(nanX, TALK_A).reason, "too-far");
  assert.equal(candidateOf(nanX, RETURN_MAIN).reason, "not-click");
  assert.equal(selectInteractionFocus(nanX), null);
  const nanYaw = evaluateRoom(-1, 1.4, Number.NaN);
  assert.ok(nanYaw.every((candidate) => candidate.available === false));
  assert.equal(candidateOf(nanYaw, TALK_A).reason, "too-far");
  // A click interaction whose targetPrimitiveId dangles is treated as not visible.
  const danglingPrimitive = clone(manifest);
  danglingPrimitive.interactions.find((interaction) => interaction.id === VASE).targetPrimitiveId = "prim-fixture-missing";
  const dangling = candidateOf(
    evaluateInteractions({ manifest: danglingPrimitive, sceneId: ROOM, player: { x: -2, z: -0.1, yaw: 0 } }),
    VASE,
  );
  assert.equal(dangling.available, false);
  assert.equal(dangling.reason, "occluded");
  assert.equal(dangling.targetPrimitive, null);
  // A click interaction whose anchor dangles cannot be reached.
  const danglingAnchor = clone(manifest);
  danglingAnchor.interactions.find((interaction) => interaction.id === TALK_A).anchorId = "anchor-fixture-missing";
  const noAnchor = candidateOf(
    evaluateInteractions({ manifest: danglingAnchor, sceneId: ROOM, player: { x: -1, z: 1.4, yaw: 0 } }),
    TALK_A,
  );
  assert.equal(noAnchor.available, false);
  assert.equal(noAnchor.reason, "too-far");
  assert.equal(noAnchor.anchor, null);
  // A non-finite eyeHeight falls back to the default eye height.
  const badEye = evaluateRoom(-1, 1.4, 0, { eyeHeight: Number.NaN });
  assert.equal(candidateOf(badEye, TALK_A).available, true);
});

test("interaction: deriveSightOccluders builds boxes for blockers and door pillars only", () => {
  const roomOccluders = deriveSightOccluders(roomScene);
  assert.deepEqual(roomOccluders.map((occluder) => occluder.id).sort(), [
    "prim-fixture-capsule-a",
    "prim-fixture-capsule-b",
    "prim-fixture-cylinder-vase",
    "prim-fixture-pedestal",
    "prim-fixture-wall-screen",
  ]);
  assert.equal(roomOccluders.length, 5, "the ground never occludes");
  const capsuleB = roomOccluders.find((occluder) => occluder.id === "prim-fixture-capsule-b");
  assert.ok(capsuleB);
  approx(capsuleB.minX, 2.65, 1e-9, "capsule box minX");
  approx(capsuleB.maxX, 3.35, 1e-9, "capsule box maxX");
  approx(capsuleB.minY, 0, 1e-9, "capsule box minY");
  approx(capsuleB.maxY, 1.8, 1e-9, "capsule box maxY");
  approx(capsuleB.minZ, -1.95, 1e-9, "capsule box minZ");
  approx(capsuleB.maxZ, -1.25, 1e-9, "capsule box maxZ");
  const wall = roomOccluders.find((occluder) => occluder.id === "prim-fixture-wall-screen");
  assert.equal(wall.primitiveId, "prim-fixture-wall-screen");
  approx(wall.minY, 0, 1e-9, "wall minY");
  approx(wall.maxY, 2.5, 1e-9, "wall maxY");
  const mainOccluders = deriveSightOccluders(mainScene);
  assert.deepEqual(
    mainOccluders.map((occluder) => occluder.id).sort(),
    ["prim-fixture-main-doorframe#pillar-left", "prim-fixture-main-doorframe#pillar-right", "prim-fixture-main-wall"],
  );
  const leftPillar = mainOccluders.find((occluder) => occluder.id === "prim-fixture-main-doorframe#pillar-left");
  assert.equal(leftPillar.primitiveId, "prim-fixture-main-doorframe");
  approx(leftPillar.minX, -1.5, 1e-9, "left pillar minX");
  approx(leftPillar.maxX, -0.9, 1e-9, "left pillar maxX");
  approx(leftPillar.minY, 0, 1e-9, "left pillar minY");
  approx(leftPillar.maxY, 2.7, 1e-9, "left pillar maxY");
  approx(leftPillar.minZ, 5.8, 1e-9, "left pillar minZ");
  approx(leftPillar.maxZ, 6.2, 1e-9, "left pillar maxZ");
  assert.equal(mainOccluders.some((occluder) => occluder.id === "prim-fixture-main-doorframe"), false, "no lintel occluder");
  assert.equal(mainOccluders.length, 3);
});


// ---------------------------------------------------------------------------
// interaction.ts: resolveInteractionAction
// ---------------------------------------------------------------------------

test("interaction: resolveInteractionAction resolves inspect, talk and travel payloads from the manifest", () => {
  const talkA = interactionById(manifest, TALK_A);
  const talkB = interactionById(manifest, TALK_B);
  const vase = interactionById(manifest, VASE);
  const returnMain = interactionById(manifest, RETURN_MAIN);
  const enterRoom = interactionById(manifest, ENTER_ROOM);

  const resolvedTalkA = resolveInteractionAction(manifest, talkA);
  assert.equal(resolvedTalkA.ok, true);
  assert.equal(resolvedTalkA.kind, "talk");
  assert.equal(resolvedTalkA.speakerName, "甲角色");
  assert.equal(resolvedTalkA.dialogue.id, "dialogue-fixture-a");
  assert.deepEqual(resolvedTalkA.dialogue.lines, ["甲角色的第一句占位对白。", "甲角色的第二句占位对白。"]);
  const resolvedTalkB = resolveInteractionAction(manifest, talkB);
  assert.equal(resolvedTalkB.ok, true);
  assert.equal(resolvedTalkB.kind, "talk");
  assert.equal(resolvedTalkB.speakerName, "乙角色");
  assert.equal(resolvedTalkB.dialogue.id, "dialogue-fixture-b");
  assert.notEqual(resolvedTalkA.speakerName, resolvedTalkB.speakerName);
  assert.notDeepEqual(resolvedTalkA.dialogue.lines, resolvedTalkB.dialogue.lines);

  const resolvedInspect = resolveInteractionAction(manifest, vase);
  assert.equal(resolvedInspect.ok, true);
  assert.equal(resolvedInspect.kind, "inspect");
  assert.equal(resolvedInspect.info.id, "info-fixture-vase");
  assert.equal(resolvedInspect.info.title, "占位花瓶");
  assert.equal(resolvedInspect.info.body, "用于验证检视流程的占位说明。");

  const resolvedReturn = resolveInteractionAction(manifest, returnMain);
  assert.equal(resolvedReturn.ok, true);
  assert.equal(resolvedReturn.kind, "travel");
  assert.equal(resolvedReturn.targetSceneId, "scene-fixture-main");
  assert.equal(resolvedReturn.targetAnchorId, "anchor-fixture-main-arrival");
  const resolvedEnter = resolveInteractionAction(manifest, enterRoom);
  assert.equal(resolvedEnter.ok, true);
  assert.equal(resolvedEnter.kind, "travel");
  assert.equal(resolvedEnter.targetSceneId, "scene-fixture-room");
  assert.equal(resolvedEnter.targetAnchorId, "anchor-fixture-room-arrival");
});

test("interaction: resolveInteractionAction rejects unknown actions and dangling references", () => {
  const talkA = interactionById(manifest, TALK_A);
  const vase = interactionById(manifest, VASE);
  const returnMain = interactionById(manifest, RETURN_MAIN);

  const unknown = resolveInteractionAction(manifest, { ...returnMain, action: "teleport" });
  assert.equal(unknown.ok, false);
  assert.equal(typeof unknown.error, "string");
  assert.match(unknown.error, /teleport/);
  assert.equal("info" in unknown, false);
  assert.equal("dialogue" in unknown, false);
  const unknownEmpty = resolveInteractionAction(manifest, { ...talkA, action: "" });
  assert.equal(unknownEmpty.ok, false);

  const missingInfo = resolveInteractionAction(manifest, { ...vase, targetId: "info-fixture-missing" });
  assert.equal(missingInfo.ok, false);
  assert.match(missingInfo.error, /info-fixture-missing/);
  const missingDialogue = resolveInteractionAction(manifest, { ...talkA, targetId: "dialogue-fixture-missing" });
  assert.equal(missingDialogue.ok, false);
  assert.match(missingDialogue.error, /dialogue-fixture-missing/);
  const orphanDialogue = clone(manifest);
  orphanDialogue.dialogues.find((dialogue) => dialogue.id === "dialogue-fixture-a").speakerCharacterId = "character-fixture-missing";
  const missingSpeaker = resolveInteractionAction(orphanDialogue, talkA);
  assert.equal(missingSpeaker.ok, false);
  assert.match(missingSpeaker.error, /character-fixture-missing/);

  const missingScene = resolveInteractionAction(manifest, { ...returnMain, targetId: "scene-fixture-missing" });
  assert.equal(missingScene.ok, false);
  assert.match(missingScene.error, /scene-fixture-missing/);
  const missingAnchor = resolveInteractionAction(manifest, { ...returnMain, targetAnchorId: "anchor-fixture-missing" });
  assert.equal(missingAnchor.ok, false);
  assert.match(missingAnchor.error, /anchor-fixture-missing/);
  const noAnchorId = resolveInteractionAction(manifest, { ...returnMain, targetAnchorId: undefined });
  assert.equal(noAnchorId.ok, false);
  assert.ok(typeof noAnchorId.error === "string" && noAnchorId.error.length > 0);

  // An action/target mismatch is reported, not coerced.
  const mismatched = resolveInteractionAction(manifest, { ...talkA, action: "inspect", targetId: "dialogue-fixture-a" });
  assert.equal(mismatched.ok, false);
  assert.match(mismatched.error, /dialogue-fixture-a/);
});

// ---------------------------------------------------------------------------
// interaction.ts: findTriggeredDoor
// ---------------------------------------------------------------------------

test("interaction: findTriggeredDoor fires inside enter-zone travel radii only", () => {
  const returnMain = interactionById(manifest, RETURN_MAIN);
  const enterRoom = interactionById(manifest, ENTER_ROOM);
  assert.equal(findTriggeredDoor(manifest, ROOM, { x: 0, z: 5.5 }), returnMain);
  assert.equal(findTriggeredDoor(manifest, ROOM, { x: 0, z: 6.2 }), returnMain);
  assert.equal(findTriggeredDoor(manifest, ROOM, { x: 0.85, z: 6.2 }), returnMain, "radius boundary is inclusive");
  assert.equal(findTriggeredDoor(manifest, ROOM, { x: 0.86, z: 6.2 }), null);
  assert.equal(findTriggeredDoor(manifest, ROOM, { x: 0, z: 4.8 }), null, "arrival anchor must not retrigger the door");
  assert.equal(findTriggeredDoor(manifest, ROOM, { x: 0, z: 5.3 }), null);
  assert.equal(findTriggeredDoor(manifest, MAIN, { x: 0, z: 3.0 }), enterRoom);
  assert.equal(findTriggeredDoor(manifest, MAIN, { x: 0.9, z: 3.0 }), enterRoom, "main door boundary is inclusive");
  assert.equal(findTriggeredDoor(manifest, MAIN, { x: 0.91, z: 3.0 }), null);
  assert.equal(findTriggeredDoor(manifest, MAIN, { x: 0, z: 1.2 }), null, "main arrival anchor is outside the door zone");
  assert.equal(findTriggeredDoor(manifest, "scene-unknown", { x: 0, z: 3.0 }), null);
  assert.equal(findTriggeredDoor(manifest, MAIN, { x: Number.NaN, z: 3.0 }), null);
});

test("interaction: findTriggeredDoor ignores disabled, non-travel, non-enter-zone or radius-less triggers", () => {
  const room = () => clone(manifest);
  const talkDoor = room();
  talkDoor.interactions.find((interaction) => interaction.id === RETURN_MAIN).action = "talk";
  assert.equal(findTriggeredDoor(talkDoor, ROOM, { x: 0, z: 6.2 }), null, "a non-travel enter-zone is not a door");
  const clickDoor = room();
  clickDoor.interactions.find((interaction) => interaction.id === RETURN_MAIN).trigger = "click";
  assert.equal(findTriggeredDoor(clickDoor, ROOM, { x: 0, z: 6.2 }), null, "a click travel is not an enter-zone trigger");
  const noRadius = room();
  delete noRadius.scenes.find((scene) => scene.id === ROOM).anchors.find((anchor) => anchor.id === "anchor-fixture-room-door").radius;
  assert.equal(findTriggeredDoor(noRadius, ROOM, { x: 0, z: 6.2 }), null, "a door without radius cannot trigger");
  const zeroRadius = room();
  zeroRadius.scenes.find((scene) => scene.id === ROOM).anchors.find((anchor) => anchor.id === "anchor-fixture-room-door").radius = 0;
  assert.equal(findTriggeredDoor(zeroRadius, ROOM, { x: 0, z: 6.2 }), null);
  const negativeRadius = room();
  negativeRadius.scenes.find((scene) => scene.id === ROOM).anchors.find((anchor) => anchor.id === "anchor-fixture-room-door").radius = -0.5;
  assert.equal(findTriggeredDoor(negativeRadius, ROOM, { x: 0, z: 6.2 }), null);
  const danglingAnchor = room();
  danglingAnchor.interactions.find((interaction) => interaction.id === RETURN_MAIN).anchorId = "anchor-fixture-missing";
  assert.equal(findTriggeredDoor(danglingAnchor, ROOM, { x: 0, z: 6.2 }), null);
  // A disabled road list entry is independent: findTriggeredDoor never reads roadList.
  const disabledRoad = room();
  disabledRoad.roadList[0].enabled = false;
  assert.equal(findTriggeredDoor(disabledRoad, ROOM, { x: 0, z: 5.5 }), interactionById(disabledRoad, RETURN_MAIN));
});

test("interaction: findTriggeredDoor returns the nearest active enter-zone when door zones overlap", () => {
  const overlap = clone(manifest);
  overlap.scenes.find((scene) => scene.id === ROOM).anchors.push({
    id: "anchor-fixture-room-door-near",
    kind: "door",
    position: [0, 0, 5.6],
    rotationY: 0,
    radius: 0.4,
  });
  overlap.interactions.push({
    id: "interaction-fixture-return-near",
    sceneId: ROOM,
    anchorId: "anchor-fixture-room-door-near",
    action: "travel",
    trigger: "enter-zone",
    targetId: MAIN,
    targetAnchorId: "anchor-fixture-main-arrival",
    prompt: "从近门返回",
  });
  const near = findTriggeredDoor(overlap, ROOM, { x: 0, z: 5.5 });
  assert.equal(near?.id, "interaction-fixture-return-near");
  const original = findTriggeredDoor(overlap, ROOM, { x: 0, z: 6.2 });
  assert.equal(original?.id, RETURN_MAIN, "the overlapping zone with the larger radius is not active at this point");
  assert.equal(findTriggeredDoor(overlap, ROOM, { x: 0, z: 7.2 }), null, "outside both zones");
});


// ---------------------------------------------------------------------------
// Shipped sandbox content (public/content/dev-sandbox/world.json) integration
// ---------------------------------------------------------------------------

const shippedWorld = JSON.parse(
  readFileSync(new URL("../../public/content/dev-sandbox/world.json", import.meta.url), "utf8"),
);

function shippedScene(sceneId) {
  const scene = shippedWorld.scenes.find((entry) => entry.id === sceneId);
  assert.ok(scene, `missing shipped scene ${sceneId}`);
  return scene;
}

function clickTargetIds(sceneId) {
  return shippedWorld.interactions
    .filter((interaction) => interaction.sceneId === sceneId && interaction.trigger === "click" && interaction.targetPrimitiveId)
    .map((interaction) => interaction.targetPrimitiveId);
}

test("world.json: every anchor is a valid standing position on its scene ground", () => {
  for (const scene of shippedWorld.scenes) {
    const geometry = deriveCollisionGeometry(scene, { excludeIds: clickTargetIds(scene.id) });
    assert.ok(geometry.grounds.length >= 1, `${scene.id} has walkable ground`);
    for (const anchor of scene.anchors) {
      assert.equal(
        isPositionValid(anchor.position[0], anchor.position[2], geometry, PLAYER_RADIUS),
        true,
        `${scene.id}/${anchor.id} at (${anchor.position[0]}, ${anchor.position[2]}) should be a valid standing position`,
      );
    }
  }
});

test("world.json: collision geometry covers every solid primitive and every door pillar, never ground or lintel", () => {
  for (const scene of shippedWorld.scenes) {
    const geometry = deriveCollisionGeometry(scene);
    const obstacleIds = new Set(geometry.obstacles.map((obstacle) => obstacle.id));
    for (const primitive of scene.layout) {
      if (primitive.type === "ground") {
        assert.ok(geometry.grounds.some((ground) => ground.id === primitive.id), `${scene.id} ground ${primitive.id}`);
        assert.equal(obstacleIds.has(primitive.id), false);
      } else if (primitive.type === "doorFrame") {
        assert.equal(obstacleIds.has(primitive.id), false, `${primitive.id} is not one solid block`);
        const pillars = deriveDoorFramePillars(primitive);
        assert.equal(pillars.length, 2);
        for (const pillar of pillars) {
          assert.ok(obstacleIds.has(pillar.id), `${scene.id} should block ${pillar.id}`);
          assert.equal(
            isPositionValid(pillar.centerX, pillar.centerZ, geometry, PLAYER_RADIUS),
            false,
            `${pillar.id} centre must be solid`,
          );
        }
        // The doorway centre just inside the frame is walkable: the opening is not blocked.
        const insideZ = primitive.position[2] + (primitive.position[2] > 0 ? -0.5 : 0.5);
        assert.equal(
          isPositionValid(primitive.position[0], insideZ, geometry, PLAYER_RADIUS),
          true,
          `${scene.id}/${primitive.id} opening should be walkable`,
        );
      } else {
        assert.ok(obstacleIds.has(primitive.id), `${scene.id} should block ${primitive.id}`);
      }
    }
  }
});

test("world.json: every travel door triggers at its anchor and every arrival anchor is safe", () => {
  const travelInteractions = shippedWorld.interactions.filter((interaction) => interaction.trigger === "enter-zone");
  assert.ok(travelInteractions.length >= 6);
  for (const interaction of travelInteractions) {
    const scene = shippedScene(interaction.sceneId);
    const anchor = scene.anchors.find((candidate) => candidate.id === interaction.anchorId);
    assert.ok(anchor, `${interaction.id} anchor should exist`);
    assert.equal(anchor.kind, "door");
    assert.ok(typeof anchor.radius === "number" && anchor.radius > 0);
    assert.equal(findTriggeredDoor(shippedWorld, scene.id, { x: anchor.position[0], z: anchor.position[2] }), interaction);
    const resolved = resolveInteractionAction(shippedWorld, interaction);
    assert.equal(resolved.ok, true);
    assert.equal(resolved.kind, "travel");
    const targetScene = shippedScene(resolved.targetSceneId);
    assert.notEqual(targetScene.id, scene.id);
    const targetAnchor = targetScene.anchors.find((candidate) => candidate.id === resolved.targetAnchorId);
    assert.ok(targetAnchor, `${interaction.id} target anchor should exist`);
    assert.equal(targetAnchor.kind, "arrival");
    assert.equal(
      findTriggeredDoor(shippedWorld, targetScene.id, { x: targetAnchor.position[0], z: targetAnchor.position[2] }),
      null,
      `${interaction.id} arrival ${targetScene.id}/${targetAnchor.id} must not immediately retrigger a door`,
    );
    const targetGeometry = deriveCollisionGeometry(targetScene, { excludeIds: clickTargetIds(targetScene.id) });
    assert.equal(
      isPositionValid(targetAnchor.position[0], targetAnchor.position[2], targetGeometry, PLAYER_RADIUS),
      true,
      `${interaction.id} arrival should be a valid standing position`,
    );
  }
});

test("world.json: road list entries target enabled subscene arrival anchors that do not retrigger", () => {
  for (const entry of shippedWorld.roadList) {
    assert.equal(entry.enabled, true);
    const scene = shippedScene(entry.targetSceneId);
    assert.equal(scene.kind, "subscene");
    const anchor = scene.anchors.find((candidate) => candidate.id === entry.targetAnchorId);
    assert.ok(anchor, `${entry.id} target anchor should exist`);
    assert.equal(anchor.kind, "arrival");
    assert.equal(findTriggeredDoor(shippedWorld, scene.id, { x: anchor.position[0], z: anchor.position[2] }), null);
  }
});

test("world.json: every click interaction is available from its own approach anchor facing its target", () => {
  const clickInteractions = shippedWorld.interactions.filter((interaction) => interaction.trigger === "click");
  assert.ok(clickInteractions.length >= 4);
  for (const interaction of clickInteractions) {
    const scene = shippedScene(interaction.sceneId);
    const anchor = scene.anchors.find((candidate) => candidate.id === interaction.anchorId);
    const target = scene.layout.find((primitive) => primitive.id === interaction.targetPrimitiveId);
    assert.ok(anchor, `${interaction.id} anchor should exist`);
    assert.ok(target, `${interaction.id} target primitive should exist`);
    assert.equal(anchor.kind, "interaction");
    const dx = target.position[0] - anchor.position[0];
    const dz = target.position[2] - anchor.position[2];
    const yaw = Math.atan2(-dx, -dz);
    const candidates = evaluateInteractions({
      manifest: shippedWorld,
      sceneId: scene.id,
      player: { x: anchor.position[0], z: anchor.position[2], yaw },
      eyeHeight: DEFAULT_EYE_HEIGHT,
      geometry: deriveCollisionGeometry(scene, { excludeIds: clickTargetIds(scene.id) }),
    });
    const candidate = candidateOf(candidates, interaction.id);
    assert.equal(candidate.available, true, `${interaction.id} should be available from its approach anchor (${candidate.reason})`);
    assert.equal(candidate.reason, null);
    assert.equal(selectInteractionFocus(candidates)?.interactionId, interaction.id);
    const resolved = resolveInteractionAction(shippedWorld, interaction);
    assert.equal(resolved.ok, true);
    if (interaction.action === "talk") {
      assert.equal(resolved.kind, "talk");
      assert.ok(resolved.speakerName.length > 0);
      assert.ok(resolved.dialogue.lines.length >= 1 && resolved.dialogue.lines.length <= 12);
      assert.ok(resolved.dialogue.lines.some((line) => line.includes("占位对白")), "dialogue should be visibly placeholder text");
    } else if (interaction.action === "inspect") {
      assert.equal(resolved.kind, "inspect");
      assert.ok(resolved.info.title.length > 0 && resolved.info.body.length > 0);
    }
  }
});

test("world.json: walking north from the main spawn enters Xiaoxiang, and its characters are reachable on arrival", () => {
  const main = shippedScene("scene-blockout-main");
  const spawn = main.anchors.find((anchor) => anchor.id === shippedWorld.entryAnchorId);
  assert.ok(spawn);
  const mainGeometry = deriveCollisionGeometry(main, { excludeIds: clickTargetIds(main.id) });
  let pose = { x: spawn.position[0], z: spawn.position[2], yaw: spawn.rotationY, pitch: 0 };
  assert.equal(isPositionValid(pose.x, pose.z, mainGeometry, PLAYER_RADIUS), true);
  let triggered = null;
  let steps = 0;
  while (steps < 1200 && triggered === null) {
    const step = stepMovement(pose, { forward: 1, strafe: 0 }, 1 / 60, mainGeometry);
    assert.equal(step.recovered, false);
    pose = step.pose;
    assert.equal(isPositionValid(pose.x, pose.z, mainGeometry, PLAYER_RADIUS), true);
    triggered = findTriggeredDoor(shippedWorld, main.id, { x: pose.x, z: pose.z });
    steps += 1;
  }
  assert.ok(triggered, "walking north from the spawn should reach a door trigger");
  assert.equal(triggered.id, "interaction-blockout-main-xiaoxiang-travel");
  const resolved = resolveInteractionAction(shippedWorld, triggered);
  assert.equal(resolved.ok, true);
  assert.equal(resolved.kind, "travel");
  assert.equal(resolved.targetSceneId, "scene-blockout-xiaoxiang");
  assert.equal(resolved.targetAnchorId, "anchor-blockout-xiaoxiang-entry");
  const room = shippedScene("scene-blockout-xiaoxiang");
  const arrival = room.anchors.find((anchor) => anchor.id === resolved.targetAnchorId);
  assert.ok(arrival);
  assert.equal(findTriggeredDoor(shippedWorld, room.id, { x: arrival.position[0], z: arrival.position[2] }), null);
  const roomGeometry = deriveCollisionGeometry(room, { excludeIds: clickTargetIds(room.id) });
  assert.equal(isPositionValid(arrival.position[0], arrival.position[2], roomGeometry, PLAYER_RADIUS), true);
  const arrivalCandidates = evaluateInteractions({
    manifest: shippedWorld,
    sceneId: room.id,
    player: { x: arrival.position[0], z: arrival.position[2], yaw: arrival.rotationY },
    eyeHeight: DEFAULT_EYE_HEIGHT,
    geometry: roomGeometry,
  });
  const focus = selectInteractionFocus(arrivalCandidates);
  assert.ok(focus, "a character prompt should be available from the Xiaoxiang arrival anchor");
  assert.equal(focus.action, "talk");
  const talk = resolveInteractionAction(shippedWorld, focus.interaction);
  assert.equal(talk.ok, true);
  assert.equal(talk.kind, "talk");
  assert.ok(["林黛玉", "紫鹃"].includes(talk.speakerName), `unexpected speaker ${talk.speakerName}`);
  // Turn around and walk back south into the return door zone.
  let backPose = { x: arrival.position[0], z: arrival.position[2], yaw: Math.PI, pitch: 0 };
  let backTrigger = null;
  let backSteps = 0;
  while (backSteps < 120 && backTrigger === null) {
    backPose = stepMovement(backPose, { forward: 1, strafe: 0 }, 1 / 60, roomGeometry).pose;
    backTrigger = findTriggeredDoor(shippedWorld, room.id, { x: backPose.x, z: backPose.z });
    backSteps += 1;
  }
  assert.ok(backTrigger, "walking back south should enter the return door zone");
  assert.equal(backTrigger.id, "interaction-blockout-xiaoxiang-return");
  const backResolved = resolveInteractionAction(shippedWorld, backTrigger);
  assert.equal(backResolved.ok, true);
  assert.equal(backResolved.kind, "travel");
  assert.equal(backResolved.targetSceneId, "scene-blockout-main");
  const backAnchor = main.anchors.find((anchor) => anchor.id === backResolved.targetAnchorId);
  assert.ok(backAnchor);
  assert.equal(backAnchor.kind, "arrival");
  assert.equal(findTriggeredDoor(shippedWorld, main.id, { x: backAnchor.position[0], z: backAnchor.position[2] }), null);
});

