import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPOSITORY_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const BASE_DIR_RELATIVE = 'blender/base';
export const BASE_MANIFEST_RELATIVE = `${BASE_DIR_RELATIVE}/base.json`;
export const TERRAIN_FILE_RELATIVE = `${BASE_DIR_RELATIVE}/terrain.glb`;
export const WATER_FILE_RELATIVE = `${BASE_DIR_RELATIVE}/water.glb`;
export const CHANGES_DIR_RELATIVE = `${BASE_DIR_RELATIVE}/changes`;
export const MASTER_PLAN_RELATIVE = 'docs/garden-plan/v0.5/园_定稿包/总平面/总平面_数据.json';
export const COURTYARD_DIR_RELATIVE = 'docs/garden-plan/v0.5/园_定稿包/院落';

export const DATUM = 0;
export const WATER_SURFACE = -0.4;
export const POND_BED = -1.2;
export const SHORELINE_BLEND = 2;
export const SLOPE_LIMIT = 0.5;
export const HILL_HEIGHTS = [15, 10, 8, 3, 4, 4];
export const HILL_FALLOFF = 'H * (1 - d^2)^2';
export const BASE_CHANGE_CLASSES = ['datum', 'water', 'shoreline', 'terrain', 'assumption', 'tooling'];
export const TERRAIN_GRID_STEP = 5;
export const TERRAIN_FRAME = { width: 420, depth: 455, columns: 7, rows: 8, cellSize: 64 };

const ROUNDING_TOLERANCE = 1e-9;

function round(value, digits) {
  const rounded = Number(value.toFixed(digits));
  return Object.is(rounded, -0) ? 0 : rounded;
}

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function readJson(root, relativePath) {
  return JSON.parse(fs.readFileSync(path.join(root, relativePath), 'utf8'));
}

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function nonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function round05(value) {
  return round(Math.round(value / 0.05) * 0.05, 2);
}

function pointInPolygon(x, y, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i];
    const [xj, yj] = polygon[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distanceToRect(x, y, rect) {
  const dx = Math.max(rect[0] - x, 0, x - rect[2]);
  const dy = Math.max(rect[1] - y, 0, y - rect[3]);
  return Math.hypot(dx, dy);
}

function insideRect(x, y, rect) {
  return x >= rect[0] && x <= rect[2] && y >= rect[1] && y <= rect[3];
}

function hillHeightAt(x, y, hills) {
  let height = 0;
  for (const hill of hills) {
    const normalized =
      ((x - hill.x) ** 2) / hill.rx ** 2 + ((y - hill.y) ** 2) / hill.ry ** 2;
    if (normalized < 1) {
      const value = hill.height * (1 - normalized) ** 2;
      if (value > height) height = value;
    }
  }
  return height;
}

function loadSource(root) {
  const masterPlanBuffer = fs.readFileSync(path.join(root, MASTER_PLAN_RELATIVE));
  const masterPlan = JSON.parse(masterPlanBuffer.toString('utf8'));
  const courtyardDir = path.join(root, COURTYARD_DIR_RELATIVE);
  const courtyardFiles = fs
    .readdirSync(courtyardDir)
    .filter((name) => name.endsWith('_数据.json'))
    .sort();
  const courtyardData = new Map();
  const revision = crypto.createHash('sha256');
  revision.update(`master-plan:${MASTER_PLAN_RELATIVE}:${sha256(masterPlanBuffer)}\n`);
  for (const fileName of courtyardFiles) {
    const relativePath = `${COURTYARD_DIR_RELATIVE}/${fileName}`;
    const buffer = fs.readFileSync(path.join(courtyardDir, fileName));
    const code = fileName.split('_')[0];
    courtyardData.set(code, JSON.parse(buffer.toString('utf8')));
    revision.update(`courtyard:${relativePath}:${sha256(buffer)}\n`);
  }
  return {
    masterPlan,
    courtyardData,
    sourceRevision: revision.digest('hex'),
  };
}

function validateMasterPlan(masterPlan) {
  if (!isPlainObject(masterPlan)) throw new Error('master plan must be a JSON object');
  if (!Array.isArray(masterPlan.boundary) || masterPlan.boundary.length < 3) {
    throw new Error('master plan boundary must have at least three vertices');
  }
  if (!isPlainObject(masterPlan.placements)) {
    throw new Error('master plan placements must be an object');
  }
  if (!Array.isArray(masterPlan.hills) || masterPlan.hills.length !== HILL_HEIGHTS.length) {
    throw new Error(
      `master plan hills must match the ${HILL_HEIGHTS.length}-entry hill height table, got ${masterPlan.hills?.length ?? 0}`,
    );
  }
  for (const [index, hill] of masterPlan.hills.entries()) {
    if (
      !isPlainObject(hill) ||
      !Number.isFinite(hill.x) ||
      !Number.isFinite(hill.y) ||
      !Number.isFinite(hill.rx) ||
      !Number.isFinite(hill.ry) ||
      hill.rx <= 0 ||
      hill.ry <= 0
    ) {
      throw new Error(`master plan hill ${index} must have numeric x, y, rx > 0, ry > 0`);
    }
  }
  if (!Array.isArray(masterPlan.water)) {
    throw new Error('master plan water must be an array');
  }
  for (const [sceneId, placement] of Object.entries(masterPlan.placements)) {
    if (
      !isPlainObject(placement) ||
      !Array.isArray(placement.local_core) ||
      placement.local_core.length !== 4 ||
      placement.local_core.some((value) => !Number.isFinite(value)) ||
      placement.local_core[2] <= placement.local_core[0] ||
      placement.local_core[3] <= placement.local_core[1]
    ) {
      throw new Error(`placement ${sceneId} local_core must be [xmin, ymin, xmax, ymax] with numeric bounds`);
    }
    if (
      !Array.isArray(placement.offset) ||
      placement.offset.length !== 2 ||
      placement.offset.some((value) => !Number.isFinite(value))
    ) {
      throw new Error(`placement ${sceneId} offset must have two finite numbers`);
    }
    if (
      !Array.isArray(placement.center) ||
      placement.center.length !== 2 ||
      placement.center.some((value) => !Number.isFinite(value))
    ) {
      throw new Error(`placement ${sceneId} center must have two finite numbers`);
    }
  }
}

function createModel(masterPlan) {
  const hills = masterPlan.hills.map((hill, index) => ({
    index,
    name: hill.name,
    x: hill.x,
    y: hill.y,
    rx: hill.rx,
    ry: hill.ry,
    height: HILL_HEIGHTS[index],
  }));
  const cores = Object.entries(masterPlan.placements).map(([sceneId, placement]) => {
    const [lx0, ly0, lx1, ly1] = placement.local_core;
    const [ox, oy] = placement.offset;
    const [cx, cy] = placement.center;
    const rect = [ox + lx0, oy + ly0, ox + lx1, oy + ly1];
    const naturalCenterHeight = hillHeightAt(cx, cy, hills);
    const sampledElevation = round05(naturalCenterHeight);
    let maxNatural = 0;
    for (const hill of hills) {
      const nearestX = Math.min(Math.max(hill.x, rect[0]), rect[2]);
      const nearestY = Math.min(Math.max(hill.y, rect[1]), rect[3]);
      const normalized =
        ((nearestX - hill.x) ** 2) / hill.rx ** 2 + ((nearestY - hill.y) ** 2) / hill.ry ** 2;
      if (normalized < 1) maxNatural = Math.max(maxNatural, hill.height * (1 - normalized) ** 2);
    }
    let minNatural = maxNatural === 0 ? 0 : Infinity;
    if (maxNatural > 0) {
      const step = 0.1;
      const nx = Math.max(1, Math.ceil((rect[2] - rect[0]) / step));
      const ny = Math.max(1, Math.ceil((rect[3] - rect[1]) / step));
      for (let i = 0; i <= nx; i += 1) {
        const x = rect[0] + ((rect[2] - rect[0]) * i) / nx;
        for (let j = 0; j <= ny; j += 1) {
          const y = rect[1] + ((rect[3] - rect[1]) * j) / ny;
          const value = hillHeightAt(x, y, hills);
          if (value < minNatural) minNatural = value;
        }
      }
    }
    const inCoreNaturalRelief = round(Math.max(0, maxNatural - minNatural), 3);
    return {
      sceneId,
      name: placement.name,
      yardFile: placement.yard_file,
      center: [cx, cy],
      offset: [ox, oy],
      localCore: [lx0, ly0, lx1, ly1],
      localCoreGarden: rect,
      naturalCenterHeight: round(naturalCenterHeight, 4),
      sampledElevation,
      inCoreNaturalRelief,
      transitionBandWidth: 0,
    };
  });

  for (let i = 0; i < cores.length; i += 1) {
    for (let j = i + 1; j < cores.length; j += 1) {
      const a = cores[i].localCoreGarden;
      const b = cores[j].localCoreGarden;
      if (a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]) {
        throw new Error(`local_core overlap between ${cores[i].sceneId} and ${cores[j].sceneId}`);
      }
    }
  }

  const model = {
    boundary: masterPlan.boundary.map(([x, y]) => [x, y]),
    hills,
    cores,
  };
  for (const core of cores) {
    core.transitionBandWidth = computeTransitionBandWidth(core, hills);
  }
  return model;
}

function computeTransitionBandWidth(core, hills) {
  const rect = core.localCoreGarden;
  const hc = core.sampledElevation;
  const pad = Math.max(30, 2 * hc + 0.1);
  const expanded = [rect[0] - pad, rect[1] - pad, rect[2] + pad, rect[3] + pad];
  const hillNearby = hills.some((hill) => {
    const hx0 = hill.x - hill.rx;
    const hx1 = hill.x + hill.rx;
    const hy0 = hill.y - hill.ry;
    const hy1 = hill.y + hill.ry;
    return hx0 <= expanded[2] && hx1 >= expanded[0] && hy0 <= expanded[3] && hy1 >= expanded[1];
  });
  if (hc === 0 && !hillNearby) return 0;
  if (!hillNearby) return round(2 * hc, 2);
  const step = 0.1;
  let maxActive = 0;
  for (let x = expanded[0]; x <= expanded[2] + ROUNDING_TOLERANCE; x += step) {
    for (let y = expanded[1]; y <= expanded[3] + ROUNDING_TOLERANCE; y += step) {
      const distance = distanceToRect(x, y, rect);
      if (distance <= maxActive + ROUNDING_TOLERANCE) continue;
      if (distance > pad) continue;
      const natural = hillHeightAt(x, y, hills);
      if (
        natural > hc + SLOPE_LIMIT * distance + ROUNDING_TOLERANCE ||
        natural < hc - SLOPE_LIMIT * distance - ROUNDING_TOLERANCE
      ) {
        maxActive = distance;
      }
    }
  }
  return round(maxActive, 2);
}

function clampedOutsideHeight(x, y, model) {
  const natural = hillHeightAt(x, y, model.hills);
  let lower = -Infinity;
  let upper = Infinity;
  for (const core of model.cores) {
    const distance = distanceToRect(x, y, core.localCoreGarden);
    lower = Math.max(lower, core.sampledElevation - SLOPE_LIMIT * distance);
    upper = Math.min(upper, core.sampledElevation + SLOPE_LIMIT * distance);
  }
  if (lower > upper + 1e-7) {
    throw new Error(`conflicting corridor limits at (${x}, ${y}): lower ${lower} > upper ${upper}`);
  }
  return Math.min(Math.max(natural, lower), upper);
}

function terrainHeightAt(x, y, model) {
  for (const core of model.cores) {
    if (insideRect(x, y, core.localCoreGarden)) return core.sampledElevation;
  }
  return clampedOutsideHeight(x, y, model);
}

function perimeterPoints(rect, step) {
  const [x0, y0, x1, y1] = rect;
  const points = [];
  const sample = (ax, ay, bx, by) => {
    const length = Math.hypot(bx - ax, by - ay);
    const count = Math.max(1, Math.ceil(length / step));
    for (let i = 0; i < count; i += 1) {
      points.push([ax + ((bx - ax) * i) / count, ay + ((by - ay) * i) / count]);
    }
  };
  sample(x0, y0, x1, y0);
  sample(x1, y0, x1, y1);
  sample(x1, y1, x0, y1);
  sample(x0, y1, x0, y0);
  return points;
}

function runAssertions(model) {
  let coreSamples = 0;
  let coreMaxDelta = 0;
  for (const core of model.cores) {
    for (const [x, y] of perimeterPoints(core.localCoreGarden, 1)) {
      const inside = terrainHeightAt(x, y, model);
      const outside = clampedOutsideHeight(x, y, model);
      const delta = Math.abs(inside - outside);
      if (delta > coreMaxDelta) coreMaxDelta = delta;
      coreSamples += 1;
      if (delta > 1e-7) {
        throw new Error(
          `local_core edge continuity failed for ${core.sceneId} at (${x}, ${y}): delta ${delta}`,
        );
      }
    }
  }

  let raysChecked = 0;
  let outerSamples = 0;
  let outerMaxDelta = 0;
  let slopeSamples = 0;
  let maxSlope = 0;
  let bandsChecked = 0;
  const rayStep = 0.05;
  const angleStepDegrees = 0.5;
  for (const core of model.cores) {
    if (core.transitionBandWidth <= 0) continue;
    bandsChecked += 1;
    const rect = core.localCoreGarden;
    const cx = (rect[0] + rect[2]) / 2;
    const cy = (rect[1] + rect[3]) / 2;
    const hc = core.sampledElevation;
    for (let angle = 0; angle < 360; angle += angleStepDegrees) {
      raysChecked += 1;
      const radians = (angle * Math.PI) / 180;
      const dx = Math.cos(radians);
      const dy = Math.sin(radians);
      let exit = Infinity;
      if (dx > 0) exit = Math.min(exit, (rect[2] - cx) / dx);
      if (dx < 0) exit = Math.min(exit, (rect[0] - cx) / dx);
      if (dy > 0) exit = Math.min(exit, (rect[3] - cy) / dy);
      if (dy < 0) exit = Math.min(exit, (rect[1] - cy) / dy);
      const maxDistance = core.transitionBandWidth + 0.5;
      const samples = [];
      for (let t = 0; t <= maxDistance + ROUNDING_TOLERANCE; t += rayStep) {
        const radius = exit + t;
        const x = cx + dx * radius;
        const y = cy + dy * radius;
        if (model.cores.some((other) => other !== core && insideRect(x, y, other.localCoreGarden))) {
          continue;
        }
        const distance = distanceToRect(x, y, rect);
        const natural = hillHeightAt(x, y, model.hills);
        const active =
          t > ROUNDING_TOLERANCE &&
          (natural > hc + SLOPE_LIMIT * distance + 1e-9 ||
            natural < hc - SLOPE_LIMIT * distance - 1e-9);
        samples.push({
          x,
          y,
          radialOffset: t,
          distance,
          natural,
          active,
          height: terrainHeightAt(x, y, model),
          onBoundary: t <= ROUNDING_TOLERANCE,
        });
      }
      const lastActiveIndex = samples.reduce((last, item, index) => (item.active ? index : last), -1);
      if (lastActiveIndex >= 0) {
        const t = Math.min(Math.max(samples[lastActiveIndex].radialOffset, 0), maxDistance);
        let lo = t;
        const nextIndex = samples.findIndex((item) => item.radialOffset > t);
        const next = nextIndex >= 0 ? samples[nextIndex] : null;
        if (next) {
          let hi = next.radialOffset;
          for (let iteration = 0; iteration < 40; iteration += 1) {
            const mid = (lo + hi) / 2;
            const radius = exit + mid;
            const x = cx + dx * radius;
            const y = cy + dy * radius;
            const distance = distanceToRect(x, y, rect);
            const natural = hillHeightAt(x, y, model.hills);
            if (
              natural > hc + SLOPE_LIMIT * distance + 1e-9 ||
              natural < hc - SLOPE_LIMIT * distance - 1e-9
            ) {
              lo = mid;
            } else {
              hi = mid;
            }
          }
          const edgeInside = terrainHeightAt(cx + dx * (exit + lo - 1e-5), cy + dy * (exit + lo - 1e-5), model);
          const edgeOutside = terrainHeightAt(cx + dx * (exit + lo + 1e-5), cy + dy * (exit + lo + 1e-5), model);
          const delta = Math.abs(edgeInside - edgeOutside);
          if (delta > outerMaxDelta) outerMaxDelta = delta;
          outerSamples += 1;
          if (delta > 1e-3) {
            throw new Error(
              `band outer continuity failed for ${core.sceneId} at angle ${angle}: delta ${delta}`,
            );
          }
        }
      }
      for (let index = 1; index < samples.length; index += 1) {
        const previous = samples[index - 1];
        const current = samples[index];
        const blendedPair = current.active && (previous.active || previous.onBoundary);
        if (!blendedPair) continue;
        const horizontal = Math.hypot(current.x - previous.x, current.y - previous.y);
        if (horizontal <= 0) continue;
        const slope = Math.abs(current.height - previous.height) / horizontal;
        slopeSamples += 1;
        if (slope > maxSlope) maxSlope = slope;
        if (slope > SLOPE_LIMIT + 1e-4) {
          throw new Error(`band slope failed for ${core.sceneId}: ${slope} > ${SLOPE_LIMIT}`);
        }
      }
    }
  }

  return {
    coreEdgeContinuity: {
      passed: coreMaxDelta <= 1e-7,
      courtyardsChecked: model.cores.length,
      samplesChecked: coreSamples,
      maxDelta: round(coreMaxDelta, 9),
    },
    bandOuterContinuity: {
      passed: outerMaxDelta <= 1e-3,
      bandsChecked,
      raysChecked,
      samplesChecked: outerSamples,
      maxDelta: round(outerMaxDelta, 9),
    },
    bandSlope: {
      passed: maxSlope <= SLOPE_LIMIT + 1e-4,
      limit: SLOPE_LIMIT,
      maxObservedSlope: round(maxSlope, 6),
      samplesChecked: slopeSamples,
    },
  };
}

function cleanRing(points) {
  const ring = [];
  for (const point of points) {
    if (!Array.isArray(point) || point.length < 2) continue;
    const x = Number(point[0]);
    const y = Number(point[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const last = ring[ring.length - 1];
    if (!last || Math.hypot(last[0] - x, last[1] - y) > 1e-9) ring.push([x, y]);
  }
  if (ring.length > 1) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (Math.hypot(first[0] - last[0], first[1] - last[1]) <= 1e-9) ring.pop();
  }
  return ring;
}

function signedArea(ring) {
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return area / 2;
}

function ensureCounterClockwise(ring) {
  return signedArea(ring) < 0 ? [...ring].reverse() : ring;
}

function clipPolygonToRect(ring, rect) {
  const [xmin, ymin, xmax, ymax] = rect;
  const planes = [
    { inside: (p) => p[0] >= xmin, intersect: (a, b) => [xmin, a[1] + ((b[1] - a[1]) * (xmin - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[0] <= xmax, intersect: (a, b) => [xmax, a[1] + ((b[1] - a[1]) * (xmax - a[0])) / (b[0] - a[0])] },
    { inside: (p) => p[1] >= ymin, intersect: (a, b) => [a[0] + ((b[0] - a[0]) * (ymin - a[1])) / (b[1] - a[1]), ymin] },
    { inside: (p) => p[1] <= ymax, intersect: (a, b) => [a[0] + ((b[0] - a[0]) * (ymax - a[1])) / (b[1] - a[1]), ymax] },
  ];
  let output = [...ring];
  for (const plane of planes) {
    if (output.length === 0) break;
    const input = output;
    output = [];
    for (let i = 0; i < input.length; i += 1) {
      const current = input[i];
      const previous = input[(i + input.length - 1) % input.length];
      const currentInside = plane.inside(current);
      const previousInside = plane.inside(previous);
      if (currentInside) {
        if (!previousInside) output.push(plane.intersect(previous, current));
        output.push(current);
      } else if (previousInside) {
        output.push(plane.intersect(previous, current));
      }
    }
  }
  return cleanRing(output);
}

function ribbonFromLine(line, width) {
  const points = line.map(([x, y]) => [x, y]);
  const half = width / 2;
  const left = [];
  const right = [];
  for (let i = 0; i < points.length; i += 1) {
    const previous = points[i - 1] ?? points[i];
    const next = points[i + 1] ?? points[i];
    const tangents = [];
    if (i > 0) tangents.push([points[i][0] - previous[0], points[i][1] - previous[1]]);
    if (i < points.length - 1) tangents.push([next[0] - points[i][0], next[1] - points[i][1]]);
    const normals = tangents
      .map(([tx, ty]) => {
        const length = Math.hypot(tx, ty);
        return length > 0 ? [-ty / length, tx / length] : null;
      })
      .filter(Boolean);
    const base = normals[0] ?? [0, 1];
    const normal = normals.length === 2
      ? (() => {
          const sum = [normals[0][0] + normals[1][0], normals[0][1] + normals[1][1]];
          const length = Math.hypot(sum[0], sum[1]);
          return length > 0 ? [sum[0] / length, sum[1] / length] : base;
        })()
      : base;
    left.push([points[i][0] + normal[0] * half, points[i][1] + normal[1] * half]);
    right.push([points[i][0] - normal[0] * half, points[i][1] - normal[1] * half]);
  }
  return [...left, ...right.reverse()];
}

function extractWaterPolygons(masterPlan, courtyardData, model) {
  const polygons = [];
  masterPlan.water.forEach((polygon, index) => {
    const ring = cleanRing(polygon);
    if (ring.length >= 3 && Math.abs(signedArea(ring)) > 1e-6) {
      polygons.push({
        source: 'master-plan',
        index,
        ring: ensureCounterClockwise(ring),
      });
    }
  });
  for (const core of model.cores) {
    const data = courtyardData.get(core.yardFile);
    if (!data || data.water === undefined || data.water === null) continue;
    const [ox, oy] = core.offset;
    let localPolygons = [];
    if (Array.isArray(data.water)) {
      localPolygons = data.water.map((polygon) => cleanRing(polygon));
    } else if (isPlainObject(data.water) && Array.isArray(data.water.line)) {
      const width = Number.isFinite(data.water.width) ? data.water.width : 1;
      localPolygons = [ribbonFromLine(data.water.line, width)];
    }
    localPolygons.forEach((polygon, index) => {
      if (polygon.length < 3) return;
      const gardenRing = polygon.map(([x, y]) => [x + ox, y + oy]);
      const clipped = cleanRing(clipPolygonToRect(gardenRing, core.localCoreGarden));
      if (clipped.length >= 3 && Math.abs(signedArea(clipped)) > 1e-4) {
        polygons.push({
          source: 'courtyard',
          sceneId: core.sceneId,
          index,
          ring: ensureCounterClockwise(clipped),
        });
      }
    });
  }
  return polygons;
}

function cross2(a, b, c) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function pointInTriangle(p, a, b, c) {
  const c1 = cross2(a, b, p);
  const c2 = cross2(b, c, p);
  const c3 = cross2(c, a, p);
  return c1 >= -1e-12 && c2 >= -1e-12 && c3 >= -1e-12;
}

function triangulateRing(ring) {
  const indices = ring.map((_, index) => index);
  const triangles = [];
  let guard = 0;
  while (indices.length > 3 && guard < 10000) {
    guard += 1;
    let found = false;
    for (let i = 0; i < indices.length; i += 1) {
      const a = indices[(i + indices.length - 1) % indices.length];
      const b = indices[i];
      const c = indices[(i + 1) % indices.length];
      if (cross2(ring[a], ring[b], ring[c]) <= 1e-10) continue;
      let blocked = false;
      for (const p of indices) {
        if (p === a || p === b || p === c) continue;
        if (pointInTriangle(ring[p], ring[a], ring[b], ring[c])) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;
      triangles.push([a, b, c]);
      indices.splice(i, 1);
      found = true;
      break;
    }
    if (!found) {
      for (let i = 1; i < indices.length - 1; i += 1) {
        triangles.push([indices[0], indices[i], indices[i + 1]]);
      }
      return triangles;
    }
  }
  if (indices.length === 3) triangles.push([indices[0], indices[1], indices[2]]);
  return triangles;
}

function buildFlatPolygonMesh(polygons, z) {
  const positions = [];
  const indices = [];
  for (const descriptor of polygons) {
    const ring = descriptor.ring;
    const base = positions.length;
    for (const [x, y] of ring) positions.push([round(x, 4), round(y, 4), z]);
    for (const [a, b, c] of triangulateRing(ring)) indices.push(base + a, base + b, base + c);
  }
  return { positions, indices };
}

function buildShorelineBlendMesh(polygons) {
  const positions = [];
  const indices = [];
  for (const descriptor of polygons) {
    const ring = descriptor.ring;
    for (let i = 0; i < ring.length; i += 1) {
      const p = ring[i];
      const q = ring[(i + 1) % ring.length];
      const dx = q[0] - p[0];
      const dy = q[1] - p[1];
      const length = Math.hypot(dx, dy);
      if (length <= 1e-9) continue;
      const nx = -dy / length;
      const ny = dx / length;
      const offset = positions.length;
      positions.push(
        [round(p[0], 4), round(p[1], 4), WATER_SURFACE],
        [round(q[0], 4), round(q[1], 4), WATER_SURFACE],
        [round(q[0] + nx * SHORELINE_BLEND, 4), round(q[1] + ny * SHORELINE_BLEND, 4), POND_BED],
        [round(p[0] + nx * SHORELINE_BLEND, 4), round(p[1] + ny * SHORELINE_BLEND, 4), POND_BED],
      );
      indices.push(offset, offset + 1, offset + 2, offset, offset + 2, offset + 3);
    }
  }
  return { positions, indices };
}

function buildTerrainMesh(model) {
  const xs = new Set();
  const ys = new Set();
  const add = (set, value) => set.add(round(value, 6));
  for (let x = 0; x <= TERRAIN_FRAME.width + ROUNDING_TOLERANCE; x += TERRAIN_GRID_STEP) add(xs, x);
  for (let y = 0; y <= TERRAIN_FRAME.depth + ROUNDING_TOLERANCE; y += TERRAIN_GRID_STEP) add(ys, y);
  for (const [x, y] of model.boundary) {
    add(xs, x);
    add(ys, y);
  }
  for (const core of model.cores) {
    add(xs, core.localCoreGarden[0]);
    add(xs, core.localCoreGarden[2]);
    add(ys, core.localCoreGarden[1]);
    add(ys, core.localCoreGarden[3]);
  }
  const xList = [...xs].sort((a, b) => a - b);
  const yList = [...ys].sort((a, b) => a - b);
  const vertexByGrid = new Map();
  const positions = [];
  const indices = [];
  const vertexIndex = (i, j) => {
    const key = `${i},${j}`;
    if (vertexByGrid.has(key)) return vertexByGrid.get(key);
    const x = xList[i];
    const y = yList[j];
    const index = positions.length;
    positions.push([round(x, 4), round(y, 4), round(terrainHeightAt(x, y, model), 4)]);
    vertexByGrid.set(key, index);
    return index;
  };
  for (let i = 0; i < xList.length - 1; i += 1) {
    for (let j = 0; j < yList.length - 1; j += 1) {
      const cx = (xList[i] + xList[i + 1]) / 2;
      const cy = (yList[j] + yList[j + 1]) / 2;
      if (!pointInPolygon(cx, cy, model.boundary)) continue;
      const ll = vertexIndex(i, j);
      const lr = vertexIndex(i + 1, j);
      const ur = vertexIndex(i + 1, j + 1);
      const ul = vertexIndex(i, j + 1);
      indices.push(ll, lr, ur, ll, ur, ul);
    }
  }
  return { positions, indices };
}

function normalize(vector) {
  const length = Math.hypot(vector[0], vector[1], vector[2]);
  if (length <= 1e-12) return [0, 0, 1];
  return [vector[0] / length, vector[1] / length, vector[2] / length];
}

function computeNormals(mesh) {
  const normals = mesh.positions.map(() => [0, 0, 0]);
  for (let i = 0; i < mesh.indices.length; i += 3) {
    const a = mesh.positions[mesh.indices[i]];
    const b = mesh.positions[mesh.indices[i + 1]];
    const c = mesh.positions[mesh.indices[i + 2]];
    const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const normal = [
      ab[1] * ac[2] - ab[2] * ac[1],
      ab[2] * ac[0] - ab[0] * ac[2],
      ab[0] * ac[1] - ab[1] * ac[0],
    ];
    for (const index of [mesh.indices[i], mesh.indices[i + 1], mesh.indices[i + 2]]) {
      normals[index][0] += normal[0];
      normals[index][1] += normal[1];
      normals[index][2] += normal[2];
    }
  }
  return normals.map((normal) => normalize(normal).map((value) => round(value, 5)));
}

function buildGlb(nodes, assetExtras) {
  const binaryParts = [];
  const bufferViews = [];
  const accessors = [];
  const meshes = [];
  const gltfNodes = [];
  let byteLength = 0;
  const pushArrayView = (array, target) => {
    const buffer = Buffer.from(array.buffer, array.byteOffset, array.byteLength);
    const bufferViewIndex = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: byteLength, byteLength: buffer.length, target });
    binaryParts.push(buffer);
    byteLength += buffer.length;
    return bufferViewIndex;
  };
  for (const [nodeIndex, node] of nodes.entries()) {
    const positionArray = new Float32Array(node.mesh.positions.length * 3);
    node.mesh.positions.forEach((position, index) => {
      positionArray[index * 3] = position[0];
      positionArray[index * 3 + 1] = position[1];
      positionArray[index * 3 + 2] = position[2];
    });
    const normals = computeNormals(node.mesh);
    const normalArray = new Float32Array(normals.length * 3);
    normals.forEach((normal, index) => {
      normalArray[index * 3] = normal[0];
      normalArray[index * 3 + 1] = normal[1];
      normalArray[index * 3 + 2] = normal[2];
    });
    const indexArray = new Uint32Array(node.mesh.indices);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const position of node.mesh.positions) {
      for (let axis = 0; axis < 3; axis += 1) {
        if (position[axis] < min[axis]) min[axis] = position[axis];
        if (position[axis] > max[axis]) max[axis] = position[axis];
      }
    }
    const positionView = pushArrayView(positionArray, 34962);
    const normalView = pushArrayView(normalArray, 34962);
    const indexView = pushArrayView(indexArray, 34963);
    const positionAccessor = accessors.length;
    accessors.push({
      bufferView: positionView,
      componentType: 5126,
      count: node.mesh.positions.length,
      type: 'VEC3',
      min,
      max,
    });
    const normalAccessor = accessors.length;
    accessors.push({
      bufferView: normalView,
      componentType: 5126,
      count: node.mesh.positions.length,
      type: 'VEC3',
    });
    const indexAccessor = accessors.length;
    accessors.push({
      bufferView: indexView,
      componentType: 5125,
      count: node.mesh.indices.length,
      type: 'SCALAR',
    });
    const meshIndex = meshes.length;
    meshes.push({
      name: node.name,
      primitives: [
        {
          attributes: { POSITION: positionAccessor, NORMAL: normalAccessor },
          indices: indexAccessor,
          mode: 4,
        },
      ],
    });
    gltfNodes.push({ name: node.name, mesh: meshIndex });
  }
  const json = {
    asset: {
      version: '2.0',
      generator: 'recreate-grand-view-garden base generator',
      extras: assetExtras,
    },
    scene: 0,
    scenes: [{ name: 'scene', nodes: gltfNodes.map((_, index) => index) }],
    nodes: gltfNodes,
    meshes,
    accessors,
    bufferViews,
    buffers: [{ byteLength }],
  };
  let jsonBuffer = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPadding = (4 - (jsonBuffer.length % 4)) % 4;
  if (jsonPadding > 0) jsonBuffer = Buffer.concat([jsonBuffer, Buffer.alloc(jsonPadding, 0x20)]);
  const binaryBuffer = Buffer.concat(binaryParts);
  const binaryPadding = (4 - (binaryBuffer.length % 4)) % 4;
  const paddedBinary =
    binaryPadding > 0 ? Buffer.concat([binaryBuffer, Buffer.alloc(binaryPadding)]) : binaryBuffer;
  const totalLength = 12 + 8 + jsonBuffer.length + 8 + paddedBinary.length;
  const header = Buffer.alloc(12);
  header.write('glTF', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);
  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuffer.length, 0);
  jsonHeader.write('JSON', 4, 'ascii');
  const binaryHeader = Buffer.alloc(8);
  binaryHeader.writeUInt32LE(paddedBinary.length, 0);
  binaryHeader.write('BIN\0', 4, 'ascii');
  return Buffer.concat([header, jsonHeader, jsonBuffer, binaryHeader, paddedBinary]);
}

function buildGaps() {
  return {
    notes: [
      '#107 schematic gaps: roads, water systems, and garden scenery remain schematic; the Y11 Luxue Guang and Y13 Aojing Creek Lodge waterside faces do not face the water; the Y1 Xiaoxiang Lodge channel is not connected to the garden water system. Responsible stages and check criteria are in docs/asset-prerequisite-decisions.md (#107).',
      "#108 named deferred buildings: 榆荫堂 (Yuyin Hall), 舡坞 (boat dock), 玉皇庙与达摩庵 (Jade Emperor Temple and Dharma Hermitage), 东北角楼 (northeast corner tower), and 薛姨妈新居 (Aunt Xue's new residence). No Blockout, white-model, or terrain geometry is generated for them; responsible stages are in docs/asset-prerequisite-decisions.md (#108).",
      'The coarse base terrain and water are derived from v0.5 data only; the schematic state alone is not a Blockout or white-model gate failure, and seam and terrain reports record each gap as open until its check passes.',
    ],
    Y11_waterside_face: {
      issue: '#107',
      status: 'known gap',
      responsibleStage: 'Y11 courtyard stage (white-model and placement gates); corrections wait for new v0.5-equivalent or maintainer-approved data',
      checkField: 'gaps.Y11_waterside_face',
      note: 'The primary entrance wall faces south while the courtyard water lies to the north; keep v0.5 data and layout unchanged and do not adjust orientation or openings locally.',
      doc: 'docs/asset-prerequisite-decisions.md#107',
    },
    Y13_waterside_face: {
      issue: '#107',
      status: 'known gap',
      responsibleStage: 'Y13 courtyard stage (white-model and placement gates); Terrain stage owns any water connection',
      checkField: 'gaps.Y13_waterside_face',
      note: 'The primary entrance wall faces the courtyard water polygon, but the nearest whole-garden water polygon is about 15.4 m from the wall midpoint; keep v0.5 data and layout unchanged.',
      doc: 'docs/asset-prerequisite-decisions.md#107',
    },
    Y1_channel: {
      issue: '#107',
      status: 'known gap',
      responsibleStage: 'Terrain stage, reported in the terrain and seam report',
      checkField: 'gaps.Y1_channel',
      note: 'The Y1 water.line endpoints in garden coordinates (269, 124) and (266.2, 101) are about 17.5 m from the nearest whole-garden water polygon; keep v0.5 Y1 data and layout unchanged.',
      doc: 'docs/asset-prerequisite-decisions.md#107',
    },
    schematicState: {
      issue: '#107',
      roads: 'schematic',
      water: 'schematic',
      gardenScenery: 'schematic',
      note: 'Roads, water systems, and garden scenery remain schematic in v0.5; record each item in the terrain and seam report until its check passes.',
      doc: 'docs/asset-prerequisite-decisions.md#107',
    },
    deferredBuildings: [
      {
        name: '榆荫堂',
        nameEn: 'Yuyin Hall',
        issue: '#108',
        status: 'deferred',
        disposition: 'No Blockout, white-model, or terrain geometry in this milestone; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data.',
      },
      {
        name: '舡坞',
        nameEn: 'boat dock',
        issue: '#108',
        status: 'deferred',
        disposition: 'No Blockout, white-model, or terrain geometry in this milestone; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data.',
      },
      {
        name: '玉皇庙与达摩庵',
        nameEn: 'Jade Emperor Temple and Dharma Hermitage',
        issue: '#108',
        status: 'deferred',
        disposition: 'No Blockout, white-model, or terrain geometry in this milestone; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data.',
      },
      {
        name: '东北角楼',
        nameEn: 'northeast corner tower',
        issue: '#108',
        status: 'deferred',
        disposition: 'No Blockout, white-model, or terrain geometry in this milestone; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data.',
      },
      {
        name: '薛姨妈新居',
        nameEn: "Aunt Xue's new residence",
        issue: '#108',
        status: 'deferred',
        disposition: 'No Blockout, white-model, or terrain geometry in this milestone; no coordinates or shapes are invented; revisit only with new v0.5-equivalent or maintainer-approved data.',
      },
    ],
  };
}

export function buildBase({ root = REPOSITORY_ROOT, masterPlan: masterPlanOverride, baseVersion = 1, changeRecords = [] } = {}) {
  if (!Number.isInteger(baseVersion) || baseVersion < 1) {
    throw new Error(`baseVersion must be a positive integer, got ${baseVersion}`);
  }
  const source = loadSource(root);
  const masterPlan = masterPlanOverride ?? source.masterPlan;
  validateMasterPlan(masterPlan);
  const model = createModel(masterPlan);
  const assertions = runAssertions(model);
  if (
    !assertions.coreEdgeContinuity.passed ||
    !assertions.bandOuterContinuity.passed ||
    !assertions.bandSlope.passed
  ) {
    throw new Error('shared base assertions failed');
  }
  const terrainMesh = buildTerrainMesh(model);
  const waterPolygons = extractWaterPolygons(masterPlan, source.courtyardData, model);
  const waterSurfaceMesh = buildFlatPolygonMesh(waterPolygons, WATER_SURFACE);
  const pondBedMesh = buildFlatPolygonMesh(waterPolygons, POND_BED);
  const shorelineMesh = buildShorelineBlendMesh(waterPolygons);

  const terrainBuffer = buildGlb(
    [{ name: 'terrain', mesh: terrainMesh }],
    { baseVersion, coordinates: 'x east, y north, z up; metres' },
  );
  const waterBuffer = buildGlb(
    [
      { name: 'water-surface', mesh: waterSurfaceMesh },
      { name: 'pond-bed', mesh: pondBedMesh },
      { name: 'shoreline-blend', mesh: shorelineMesh },
    ],
    {
      baseVersion,
      waterSurface: WATER_SURFACE,
      pondBed: POND_BED,
      shorelineBlend: SHORELINE_BLEND,
      coordinates: 'x east, y north, z up; metres',
    },
  );

  const courtyards = {};
  for (const core of model.cores) {
    courtyards[core.sceneId] = {
      sceneId: core.sceneId,
      name: core.name,
      yardFile: core.yardFile,
      center: core.center,
      offset: core.offset,
      localCore: core.localCore,
      localCoreGarden: core.localCoreGarden.map((value) => round(value, 4)),
      naturalCenterHeight: core.naturalCenterHeight,
      sampledElevation: core.sampledElevation,
      inCoreNaturalRelief: core.inCoreNaturalRelief,
      transitionBandWidth: core.transitionBandWidth,
    };
  }

  const masterWaterCount = waterPolygons.filter((polygon) => polygon.source === 'master-plan').length;
  const courtyardWaterCount = waterPolygons.filter((polygon) => polygon.source === 'courtyard').length;

  const manifest = {
    schemaVersion: 1,
    baseVersion,
    generator: {
      script: 'blender/base/generate-base.mjs',
      runtime: 'node',
      deterministic: true,
    },
    source: {
      masterPlan: MASTER_PLAN_RELATIVE,
      courtyards: COURTYARD_DIR_RELATIVE,
      revision: source.sourceRevision,
    },
    units: 'metres',
    coordinates: {
      authoring: 'x east, y north, z up; courtyard-local + offset = garden coordinates',
      runtime: 'x, z, -y',
    },
    datum: DATUM,
    datumReference: 'general garden ground at the Y17 garden gate ground',
    waterSurface: WATER_SURFACE,
    pondBed: POND_BED,
    shorelineBlend: SHORELINE_BLEND,
    slopeLimit: SLOPE_LIMIT,
    hillFormula: HILL_FALLOFF,
    hillHeights: [...HILL_HEIGHTS],
    hillHeightTable: model.hills.map((hill) => ({
      index: hill.index,
      name: hill.name,
      x: hill.x,
      y: hill.y,
      rx: hill.rx,
      ry: hill.ry,
      height: hill.height,
      falloff: HILL_FALLOFF,
      assumption: true,
    })),
    assumptions: {
      hillHeights: true,
      hillFalloff: true,
      hillOverlapMaximum: true,
      hillLocalCoreZeroing: true,
      transitionBandSlopeCone: true,
      terrainMeshGrid: true,
      waterSchematic: true,
      notes: [
        'Hill heights 15, 10, 8, 3, 4, and 4 m are assumed from docs/asset-production-pipeline.md because v0.5 hills entries give only centre and radii.',
        'Hill height is H * (1 - d^2)^2 with the maximum where ellipses overlap; hill contributions are zeroed inside every local_core and replaced by the courtyard plateau at its sampled elevation.',
        'Outside every local_core, natural height is clamped to the 0.5-slope cone around each courtyard plateau at Euclidean distance from the local_core boundary; transition band width is computed where the clamp is active.',
        'The coarse terrain mesh uses a deterministic 5 m grid extended with boundary and local_core coordinate lines; terrain refinement is a later stage.',
        'The master plan water entries are treated as polygons closed implicitly for the coarse water mesh and remain schematic; the 2 m shoreline blend is represented by the shoreline-blend strip between water surface and pond bed.',
      ],
    },
    terrainFrame: TERRAIN_FRAME,
    courtyards,
    waterSources: {
      masterPlanPolygons: masterWaterCount,
      courtyardPolygons: courtyardWaterCount,
      surfaceLevel: WATER_SURFACE,
      pondBed: POND_BED,
      shorelineBlend: SHORELINE_BLEND,
    },
    assertions,
    gaps: buildGaps(),
    changeRecords: changeRecords.map((record) => ({
      baseVersion: record.baseVersion,
      path: record.path,
      sha256: record.sha256,
    })),
    files: {
      terrain: {
        path: TERRAIN_FILE_RELATIVE,
        format: 'glb',
        bytes: terrainBuffer.length,
        sha256: sha256(terrainBuffer),
        vertices: terrainMesh.positions.length,
        triangles: terrainMesh.indices.length / 3,
      },
      water: {
        path: WATER_FILE_RELATIVE,
        format: 'glb',
        bytes: waterBuffer.length,
        sha256: sha256(waterBuffer),
        vertices:
          waterSurfaceMesh.positions.length + pondBedMesh.positions.length + shorelineMesh.positions.length,
        triangles:
          (waterSurfaceMesh.indices.length + pondBedMesh.indices.length + shorelineMesh.indices.length) / 3,
      },
    },
  };
  return {
    manifest,
    buffers: { terrain: terrainBuffer, water: waterBuffer },
  };
}

export function validateChangeRecord(record, { previousVersion, baseVersion, sceneIds } = {}) {
  const errors = [];
  if (!isPlainObject(record)) return ['change record must be a JSON object'];
  if (!Number.isInteger(record.baseVersion) || record.baseVersion < 2) {
    errors.push('change record baseVersion must be an integer >= 2');
  }
  if (!Number.isInteger(record.previousVersion) || record.previousVersion < 1) {
    errors.push('change record previousVersion must be an integer >= 1');
  }
  if (
    Number.isInteger(record.baseVersion) &&
    Number.isInteger(record.previousVersion) &&
    record.baseVersion !== record.previousVersion + 1
  ) {
    errors.push(
      `change record must increment baseVersion by one per change: ${record.previousVersion} -> ${record.baseVersion}`,
    );
  }
  if (previousVersion !== undefined && record.previousVersion !== previousVersion) {
    errors.push(`change record previousVersion ${record.previousVersion} must equal ${previousVersion}`);
  }
  if (baseVersion !== undefined && record.baseVersion !== baseVersion) {
    errors.push(`change record baseVersion ${record.baseVersion} must equal ${baseVersion}`);
  }
  if (!BASE_CHANGE_CLASSES.includes(record.changeClass)) {
    errors.push(`change record changeClass must be one of ${BASE_CHANGE_CLASSES.join(', ')}`);
  }
  if (!nonEmptyString(record.reason)) errors.push('change record reason must be a non-empty string');
  if (!Array.isArray(record.affectedCourtyards) || record.affectedCourtyards.length === 0) {
    errors.push('change record affectedCourtyards must be a non-empty array');
  } else {
    for (const sceneId of record.affectedCourtyards) {
      if (!nonEmptyString(sceneId)) {
        errors.push('change record affectedCourtyards entries must be non-empty strings');
        continue;
      }
      if (sceneId === 'all') continue;
      if (sceneIds && !sceneIds.includes(sceneId)) {
        errors.push(`change record unknown courtyard ${sceneId}`);
      }
    }
  }
  if (!Array.isArray(record.affectedChunks) || record.affectedChunks.length === 0) {
    errors.push('change record affectedChunks must be a non-empty array');
  } else {
    for (const chunk of record.affectedChunks) {
      if (chunk !== 'all' && !(typeof chunk === 'string' && /^c[0-6]r[0-7]$/.test(chunk))) {
        errors.push(`change record affectedChunks entry ${JSON.stringify(chunk)} must be "all" or c<0-6>r<0-7>`);
      }
    }
  }
  for (const field of ['before', 'after']) {
    if (!isPlainObject(record[field]) || Object.keys(record[field]).length === 0) {
      errors.push(`change record ${field} must be a non-empty object`);
    }
  }
  if (
    !Array.isArray(record.evidence) ||
    record.evidence.length === 0 ||
    record.evidence.some((item) => !nonEmptyString(item))
  ) {
    errors.push('change record evidence must be a non-empty array of non-empty strings');
  }
  if (!isPlainObject(record.approval)) {
    errors.push('change record approval must be an object with approvedBy, role, and approvedIn');
  } else {
    if (!nonEmptyString(record.approval.approvedBy)) {
      errors.push('change record approval.approvedBy must be a non-empty string');
    }
    if (!['maintainer', 'code-owner'].includes(record.approval.role)) {
      errors.push('change record approval.role must be maintainer or code-owner');
    }
    if (!nonEmptyString(record.approval.approvedIn)) {
      errors.push('change record approval.approvedIn must name the approving pull request');
    }
  }
  return errors;
}

export function validateVersionTransition({ existingVersion, requestedVersion, record, sceneIds } = {}) {
  const errors = [];
  if (!Number.isInteger(existingVersion) || existingVersion < 1) {
    errors.push('existing baseVersion must be a positive integer');
  }
  if (!Number.isInteger(requestedVersion) || requestedVersion < 1) {
    errors.push('requested baseVersion must be a positive integer');
  }
  if (errors.length > 0) return errors;
  if (requestedVersion < existingVersion) {
    errors.push(`requested baseVersion ${requestedVersion} cannot decrease existing baseVersion ${existingVersion}`);
  }
  if (requestedVersion > existingVersion + 1) {
    errors.push(
      `baseVersion must increment by one per change; requested ${requestedVersion} from ${existingVersion}`,
    );
  }
  if (requestedVersion === existingVersion) {
    if (record) errors.push('a change record is only valid when incrementing baseVersion by one');
  } else if (requestedVersion === existingVersion + 1) {
    if (!record) {
      errors.push(`missing change record blender/base/changes/${requestedVersion}.json`);
    } else {
      errors.push(
        ...validateChangeRecord(record, {
          previousVersion: existingVersion,
          baseVersion: requestedVersion,
          sceneIds,
        }),
      );
    }
  }
  return errors;
}

function readChanges(root, upToVersion, sceneIds) {
  const directory = path.join(root, CHANGES_DIR_RELATIVE);
  if (!fs.existsSync(directory)) return [];
  const fileNames = fs
    .readdirSync(directory)
    .filter((name) => /^\d+\.json$/.test(name))
    .sort((a, b) => Number.parseInt(a, 10) - Number.parseInt(b, 10));
  const records = [];
  for (const fileName of fileNames) {
    const version = Number.parseInt(fileName, 10);
    if (version > upToVersion) continue;
    const relativePath = `${CHANGES_DIR_RELATIVE}/${fileName}`;
    const buffer = fs.readFileSync(path.join(directory, fileName));
    let record;
    try {
      record = JSON.parse(buffer.toString('utf8'));
    } catch (error) {
      throw new Error(`invalid JSON in ${relativePath}: ${error.message}`);
    }
    const errors = validateVersionTransition({
      existingVersion: version - 1,
      requestedVersion: version,
      record,
      sceneIds,
    });
    if (errors.length > 0) {
      throw new Error(`${relativePath}: ${errors.join('; ')}`);
    }
    records.push({ baseVersion: version, path: relativePath, sha256: sha256(buffer), record });
  }
  return records;
}

function serializeManifest(manifest) {
  return `${JSON.stringify(manifest, null, 2)}\n`;
}

export function runGenerator({
  root = REPOSITORY_ROOT,
  requestedVersion = null,
  check = false,
} = {}) {
  const manifestPath = path.join(root, BASE_MANIFEST_RELATIVE);
  const existing = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : null;
  const existingVersion = existing ? existing.baseVersion : null;
  if (check) {
    if (!existing) throw new Error(`missing checked-in ${BASE_MANIFEST_RELATIVE}`);
    const model = createModel((loadSource(root).masterPlan));
    const changeRecords = readChanges(root, existingVersion, model.cores.map((core) => core.sceneId));
    const generated = buildBase({ root, baseVersion: existingVersion, changeRecords });
    const expectedManifest = serializeManifest(generated.manifest);
    const actualManifest = fs.readFileSync(manifestPath, 'utf8');
    if (actualManifest !== expectedManifest) {
      throw new Error(`${BASE_MANIFEST_RELATIVE} does not match a fresh deterministic generation`);
    }
    for (const [key, relativePath] of [
      ['terrain', TERRAIN_FILE_RELATIVE],
      ['water', WATER_FILE_RELATIVE],
    ]) {
      const actual = fs.readFileSync(path.join(root, relativePath));
      if (!actual.equals(generated.buffers[key])) {
        throw new Error(`${relativePath} does not match a fresh deterministic generation`);
      }
    }
    return { manifest: generated.manifest, checked: true };
  }

  const sceneIds = Object.keys(loadSource(root).masterPlan.placements);
  let targetVersion;
  let record = null;
  if (existingVersion === null) {
    targetVersion = requestedVersion ?? 1;
    if (targetVersion !== 1) throw new Error('the first shared base must be baseVersion 1');
  } else {
    targetVersion = requestedVersion ?? existingVersion;
    if (targetVersion < existingVersion) {
      throw new Error(`requested baseVersion ${targetVersion} cannot decrease existing baseVersion ${existingVersion}`);
    }
    if (targetVersion > existingVersion + 1) {
      throw new Error(`baseVersion must increment by one per change; requested ${targetVersion} from ${existingVersion}`);
    }
    if (targetVersion === existingVersion + 1) {
      const changePath = path.join(root, CHANGES_DIR_RELATIVE, `${targetVersion}.json`);
      if (!fs.existsSync(changePath)) {
        throw new Error(`missing change record ${CHANGES_DIR_RELATIVE}/${targetVersion}.json`);
      }
      const buffer = fs.readFileSync(changePath);
      try {
        record = JSON.parse(buffer.toString('utf8'));
      } catch (error) {
        throw new Error(`invalid JSON in ${CHANGES_DIR_RELATIVE}/${targetVersion}.json: ${error.message}`);
      }
      const transitionErrors = validateVersionTransition({
        existingVersion,
        requestedVersion: targetVersion,
        record,
        sceneIds,
      });
      if (transitionErrors.length > 0) {
        throw new Error(`${CHANGES_DIR_RELATIVE}/${targetVersion}.json: ${transitionErrors.join('; ')}`);
      }
    }
  }
  const changeRecords = existingVersion === null ? [] : readChanges(root, targetVersion, sceneIds);
  if (record && !changeRecords.some((item) => item.baseVersion === targetVersion)) {
    throw new Error(`change record ${CHANGES_DIR_RELATIVE}/${targetVersion}.json was not loaded`);
  }
  const generated = buildBase({ root, baseVersion: targetVersion, changeRecords });
  fs.mkdirSync(path.join(root, BASE_DIR_RELATIVE), { recursive: true });
  fs.writeFileSync(manifestPath, serializeManifest(generated.manifest), 'utf8');
  fs.writeFileSync(path.join(root, TERRAIN_FILE_RELATIVE), generated.buffers.terrain);
  fs.writeFileSync(path.join(root, WATER_FILE_RELATIVE), generated.buffers.water);
  return { manifest: generated.manifest, checked: false };
}

function parseCliArgs(argv) {
  const options = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--check') options.check = true;
    else if (arg === '--version') {
      const value = Number.parseInt(argv[i + 1] ?? '', 10);
      if (!Number.isInteger(value)) throw new Error('--version requires a positive integer');
      options.requestedVersion = value;
      i += 1;
    } else if (arg === '--root') {
      options.root = path.resolve(argv[i + 1] ?? '');
      i += 1;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else {
      throw new Error(`unknown argument ${arg}`);
    }
  }
  return options;
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
const modulePath = fileURLToPath(import.meta.url);
const isMain = invokedPath.toLowerCase() === modulePath.toLowerCase();

if (isMain) {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    if (options.help) {
      process.stdout.write('Usage: node blender/base/generate-base.mjs [--version <n>] [--check]\n');
      process.exit(0);
    }
    const result = runGenerator(options);
    const manifest = result.manifest;
    process.stdout.write(
      `${result.checked ? 'checked' : 'generated'} baseVersion ${manifest.baseVersion} terrain ${manifest.files.terrain.sha256} water ${manifest.files.water.sha256}\n`,
    );
  } catch (error) {
    process.stderr.write(`base generation failed: ${error.message}\n`);
    process.exitCode = 1;
  }
}
