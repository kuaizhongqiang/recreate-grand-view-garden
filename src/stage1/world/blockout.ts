import {
  BoxGeometry,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshLambertMaterial,
} from "three";
import type { BufferGeometry, Material, Object3D } from "three";
import type { PrimitiveType, SceneRecord } from "../content/types.ts";
import { deriveCollisionGeometry, type CollisionGeometry } from "./collision.ts";

/**
 * Stage 1 blockout builder: turns one validated scene layout into deterministic
 * low-poly Three.js meshes. No textures, fonts, models or remote URLs are used;
 * colours are plain numeric literals in this module only.
 *
 * Every primitive.position is the centre of its bounding volume. Ground spans
 * position.y +/- size[1]/2 (content places it so the top face sits at y = 0).
 * Capsule and cylinder positions are the centre of their full height; a capsule
 * uses CapsuleGeometry(radius, middleLength) with middleLength = height - 2*radius.
 */

/** Readable blockout colours by primitive type, as numeric three.js colours. */
export const BLOCKOUT_COLORS: Readonly<Record<PrimitiveType, number>> = {
  ground: 0x6f7a63,
  wall: 0xcac2ae,
  doorFrame: 0x7c4a3a,
  box: 0xa8825f,
  pedestal: 0x8e9299,
  capsule: 0x4f7fa6,
  cylinder: 0xb98d4a,
};

export interface BlockoutStats {
  meshes: number;
  geometries: number;
  materials: number;
  textures: number;
}

export interface BuiltScene {
  sceneId: string;
  root: Group;
  meshes: Mesh[];
  meshesByPrimitiveId: Map<string, Object3D>;
  collisionGeometry: CollisionGeometry;
  stats: BlockoutStats;
  dispose(): void;
  isDisposed: boolean;
}

function collectTextures(materials: Iterable<Material>): Set<unknown> {
  const textures = new Set<unknown>();
  for (const material of materials) {
    for (const value of Object.values(material)) {
      if (value && typeof value === "object" && (value as { isTexture?: unknown }).isTexture === true) {
        textures.add(value);
      }
    }
  }
  return textures;
}

/**
 * Build a blockout scene from one SceneRecord.
 *
 * Every layout primitive gets a visual object. options.excludeIds is forwarded
 * only to deriveCollisionGeometry, so callers can keep interactive targets
 * non-solid without removing their meshes. Primitives that are excluded from
 * collision are still rendered.
 */
export function buildBlockoutScene(
  scene: SceneRecord,
  options: { excludeIds?: Iterable<string> } = {},
): BuiltScene {
  const root = new Group();
  root.name = "blockout:" + scene.id;
  root.userData = { sceneId: scene.id, blockout: true };

  const meshes: Mesh[] = [];
  const meshesByPrimitiveId = new Map<string, Object3D>();
  const ownedGeometries = new Set<BufferGeometry>();
  const ownedMaterials = new Set<MeshLambertMaterial>();
  const materialByType = new Map<PrimitiveType, MeshLambertMaterial>();
  const stats: BlockoutStats = { meshes: 0, geometries: 0, materials: 0, textures: 0 };

  const materialFor = (type: PrimitiveType): MeshLambertMaterial => {
    const existing = materialByType.get(type);
    if (existing) return existing;
    const material = new MeshLambertMaterial({ color: BLOCKOUT_COLORS[type] });
    material.name = "blockout-" + type;
    materialByType.set(type, material);
    ownedMaterials.add(material);
    return material;
  };

  const registerMesh = (mesh: Mesh, primitiveId: string, primitiveType: PrimitiveType, part?: string): void => {
    mesh.name = part ? primitiveId + ":" + part : primitiveId;
    mesh.userData = part ? { primitiveId, primitiveType, part } : { primitiveId, primitiveType };
    meshes.push(mesh);
  };

  for (const primitive of scene.layout) {
    if (primitive.type === "ground" || primitive.type === "wall" || primitive.type === "box" || primitive.type === "pedestal") {
      const geometry = new BoxGeometry(primitive.size[0], primitive.size[1], primitive.size[2]);
      ownedGeometries.add(geometry);
      const mesh = new Mesh(geometry, materialFor(primitive.type));
      registerMesh(mesh, primitive.id, primitive.type);
      mesh.position.set(primitive.position[0], primitive.position[1], primitive.position[2]);
      root.add(mesh);
      meshesByPrimitiveId.set(primitive.id, mesh);
      continue;
    }

    if (primitive.type === "doorFrame") {
      const [cx, cy, cz] = primitive.position;
      const [outerWidth, frameHeight, depth] = primitive.size;
      const group = new Group();
      group.name = primitive.id;
      group.position.set(cx, cy, cz);
      group.userData = { primitiveId: primitive.id, primitiveType: "doorFrame" };
      const pillarWidth = (outerWidth - primitive.openingWidth) / 2;
      const parts: Array<{ part: string; width: number; height: number; depth: number; x: number; y: number }> = [];
      if (pillarWidth > 0) {
        const offset = primitive.openingWidth / 2 + pillarWidth / 2;
        parts.push({ part: "pillar-left", width: pillarWidth, height: frameHeight, depth, x: -offset, y: 0 });
        parts.push({ part: "pillar-right", width: pillarWidth, height: frameHeight, depth, x: offset, y: 0 });
      }
      const lintelHeight = frameHeight - primitive.openingHeight;
      if (lintelHeight > 0) {
        parts.push({
          part: "lintel",
          width: primitive.openingWidth,
          height: lintelHeight,
          depth,
          x: 0,
          y: frameHeight / 2 - lintelHeight / 2,
        });
      }
      for (const part of parts) {
        const geometry = new BoxGeometry(part.width, part.height, part.depth);
        ownedGeometries.add(geometry);
        const mesh = new Mesh(geometry, materialFor("doorFrame"));
        registerMesh(mesh, primitive.id, "doorFrame", part.part);
        mesh.position.set(part.x, part.y, 0);
        group.add(mesh);
      }
      root.add(group);
      meshesByPrimitiveId.set(primitive.id, group);
      continue;
    }

    if (primitive.type === "capsule") {
      const middleLength = Math.max(0, primitive.height - primitive.radius * 2);
      const geometry = new CapsuleGeometry(primitive.radius, middleLength, 4, 12);
      ownedGeometries.add(geometry);
      const mesh = new Mesh(geometry, materialFor("capsule"));
      registerMesh(mesh, primitive.id, "capsule");
      mesh.position.set(primitive.position[0], primitive.position[1], primitive.position[2]);
      root.add(mesh);
      meshesByPrimitiveId.set(primitive.id, mesh);
      continue;
    }

    if (primitive.type === "cylinder") {
      const geometry = new CylinderGeometry(primitive.radius, primitive.radius, primitive.height, 12);
      ownedGeometries.add(geometry);
      const mesh = new Mesh(geometry, materialFor("cylinder"));
      registerMesh(mesh, primitive.id, "cylinder");
      mesh.position.set(primitive.position[0], primitive.position[1], primitive.position[2]);
      root.add(mesh);
      meshesByPrimitiveId.set(primitive.id, mesh);
    }
  }

  const textures = collectTextures(ownedMaterials);
  stats.meshes = meshes.length;
  stats.geometries = ownedGeometries.size;
  stats.materials = ownedMaterials.size;
  stats.textures = textures.size;

  const built: BuiltScene = {
    sceneId: scene.id,
    root,
    meshes,
    meshesByPrimitiveId,
    collisionGeometry: deriveCollisionGeometry(scene, options),
    stats,
    isDisposed: false,
    dispose(): void {
      if (built.isDisposed) return;
      built.isDisposed = true;
      for (const geometry of ownedGeometries) geometry.dispose();
      for (const material of ownedMaterials) material.dispose();
      for (const texture of textures) {
        const disposable = texture as { dispose?: () => void };
        if (typeof disposable.dispose === "function") disposable.dispose();
      }
      ownedGeometries.clear();
      ownedMaterials.clear();
      textures.clear();
      for (const child of root.children) {
        const container = child as { clear?: () => void };
        if (typeof container.clear === "function" && child.children.length > 0) container.clear();
      }
      root.clear();
      meshes.length = 0;
      meshesByPrimitiveId.clear();
      stats.meshes = 0;
      stats.geometries = 0;
      stats.materials = 0;
      stats.textures = 0;
    },
  };
  return built;
}
