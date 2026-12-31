import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';
import {
  ASSET_DATA_PATHS,
  REPOSITORY_ROOT,
  loadCourtyardFiles,
  loadMasterPlan,
  readJson,
} from './asset-data.mjs';

const STRUCTURAL_FIELDS = [
  'columns', 'walls', 'platforms', 'floors', 'steps', 'gallery', 'water', 'routes', 'ground', 'bridges', 'path', 'rail',
];
const BAMBOO_ASSET_NAME = '竹丛';
const EPSILON = 1e-9;

function round4(value) {
  return Math.round((value + Number.EPSILON) * 1e4) / 1e4;
}

function polygonCenter(outline) {
  const points = outline.slice();
  if (
    points.length > 1 &&
    points[0][0] === points[points.length - 1][0] &&
    points[0][1] === points[points.length - 1][1]
  ) {
    points.pop();
  }
  const sum = points.reduce((accumulator, [x, y]) => [accumulator[0] + x, accumulator[1] + y], [0, 0]);
  return [sum[0] / points.length, sum[1] / points.length];
}

function fitMatches(fitType, opening) {
  return (
    fitType.fit.openingNames.includes(opening.name) &&
    Math.abs(opening.w - fitType.fit.width) <= fitType.fit.tolerance + EPSILON &&
    Math.abs(opening.h - fitType.fit.height) <= fitType.fit.tolerance + EPSILON
  );
}

function insideBounds(bounds, x, y) {
  const [minX, minY, maxX, maxY] = bounds;
  return x >= minX - EPSILON && x <= maxX + EPSILON && y >= minY - EPSILON && y <= maxY + EPSILON;
}

function reference(fileName, field, index) {
  return `docs/garden-plan/v0.5/园_定稿包/院落/${fileName}#/${field}/${index}`;
}

export function buildPlacements({ root = REPOSITORY_ROOT } = {}) {
  const masterPlan = loadMasterPlan(root);
  const courtyards = loadCourtyardFiles(root);
  const catalog = readJson(root, ASSET_DATA_PATHS.catalog);
  const registry = readJson(root, ASSET_DATA_PATHS.registry);
  const objectAssetIds = new Map();
  for (const entry of registry.entries) {
    if (entry.key?.startsWith('object:')) objectAssetIds.set(entry.key.slice('object:'.length), entry.assetId);
  }
  const fitTypes = catalog.types.filter((type) => type.fit);

  const files = new Map();
  const report = {
    schemaVersion: 1,
    generatedBy: 'scripts/seed-asset-placements.mjs',
    summary: {
      scenes: 0,
      placements: 0,
      placementsByField: { furniture: 0, trees: 0, rocks: 0, plant_areas: 0, bamboo: 0 },
      openings: { total: 0, matched: 0, unmatched: 0 },
      unmappedObjectEntries: 0,
      skippedOutsideLocalCore: 0,
    },
    structuralFields: STRUCTURAL_FIELDS,
    scenes: {},
  };

  for (const [sceneId, scene] of Object.entries(masterPlan.placements)) {
    const courtyard = courtyards.get(scene.yard_file);
    if (!courtyard) throw new Error(`scene ${sceneId} references missing courtyard group ${scene.yard_file}`);
    const { fileName, data } = courtyard;
    const bounds = scene.local_core;
    const locationId = `location-${sceneId.toLowerCase()}-courtyard`;
    const placements = [];
    const sceneSummary = {
      courtyardFile: `docs/garden-plan/v0.5/园_定稿包/院落/${fileName}`,
      localCore: bounds,
      placements: 0,
      fields: { furniture: 0, trees: 0, rocks: 0, plant_areas: 0, bamboo: 0 },
      openings: { total: 0, matched: 0, unmatched: [] },
      unmapped: [],
      skippedOutsideLocalCore: [],
    };

    const addPlacement = ({ suffix, assetName, x, y, z = 0, field, index }) => {
      const assetId = objectAssetIds.get(assetName);
      if (!assetId) {
        sceneSummary.unmapped.push({ field, index, name: assetName, reason: 'no catalog type for object name' });
        report.summary.unmappedObjectEntries += 1;
        return;
      }
      placements.push({
        id: `placement-${sceneId.toLowerCase()}-${suffix}`,
        assetId,
        locationId,
        position: { x: round4(x), y: round4(y), z: round4(z) },
        rotationY: 0,
        basis: {
          kind: 'fill',
          reference: reference(fileName, field, index),
          reason: `Seeded from the v0.5 courtyard data ${field} entry; no textual collation attached.`,
        },
        status: 'proposed',
      });
      sceneSummary.fields[field] += 1;
      report.summary.placementsByField[field] += 1;
    };

    for (const [index, item] of (data.furniture ?? []).entries()) {
      if (!insideBounds(bounds, item.x, item.y)) {
        sceneSummary.skippedOutsideLocalCore.push({ field: 'furniture', index, name: item.name, x: item.x, y: item.y });
        report.summary.skippedOutsideLocalCore += 1;
        continue;
      }
      addPlacement({
        suffix: `furniture-${String(index + 1).padStart(3, '0')}`,
        assetName: item.name,
        x: item.x,
        y: item.y,
        field: 'furniture',
        index,
      });
    }

    for (const [index, item] of (data.trees ?? []).entries()) {
      const name = item[0] || '未命名乔木';
      const [, x, y] = item;
      if (!insideBounds(bounds, x, y)) {
        sceneSummary.skippedOutsideLocalCore.push({ field: 'trees', index, name, x, y });
        report.summary.skippedOutsideLocalCore += 1;
        continue;
      }
      addPlacement({
        suffix: `tree-${String(index + 1).padStart(3, '0')}`,
        assetName: name,
        x,
        y,
        field: 'trees',
        index,
      });
    }

    for (const [index, item] of (data.rocks ?? []).entries()) {
      const [x, y] = polygonCenter(item.outline);
      if (!insideBounds(bounds, x, y)) {
        sceneSummary.skippedOutsideLocalCore.push({ field: 'rocks', index, name: item.name, x, y });
        report.summary.skippedOutsideLocalCore += 1;
        continue;
      }
      addPlacement({
        suffix: `rock-${String(index + 1).padStart(3, '0')}`,
        assetName: item.name,
        x,
        y,
        field: 'rocks',
        index,
      });
    }

    for (const [index, item] of (data.plant_areas ?? []).entries()) {
      const [x0, y0, x1, y1] = item.rect;
      const x = (x0 + x1) / 2;
      const y = (y0 + y1) / 2;
      if (!insideBounds(bounds, x, y)) {
        sceneSummary.skippedOutsideLocalCore.push({ field: 'plant_areas', index, name: item.name, x, y });
        report.summary.skippedOutsideLocalCore += 1;
        continue;
      }
      addPlacement({
        suffix: `plant-area-${String(index + 1).padStart(3, '0')}`,
        assetName: item.name,
        x,
        y,
        field: 'plant_areas',
        index,
      });
    }

    for (const [index, point] of (data.bamboo ?? []).entries()) {
      const [x, y] = point;
      if (!insideBounds(bounds, x, y)) {
        sceneSummary.skippedOutsideLocalCore.push({ field: 'bamboo', index, name: BAMBOO_ASSET_NAME, x, y });
        report.summary.skippedOutsideLocalCore += 1;
        continue;
      }
      addPlacement({
        suffix: `bamboo-${String(index + 1).padStart(3, '0')}`,
        assetName: BAMBOO_ASSET_NAME,
        x,
        y,
        field: 'bamboo',
        index,
      });
    }

    for (const [index, opening] of (data.openings ?? []).entries()) {
      sceneSummary.openings.total += 1;
      report.summary.openings.total += 1;
      const matches = fitTypes.filter((type) => fitMatches(type, opening));
      if (matches.length === 1) {
        sceneSummary.openings.matched += 1;
        report.summary.openings.matched += 1;
      } else {
        const unmatched = {
          index,
          id: opening.id,
          name: opening.name,
          width: round4(opening.w),
          height: round4(opening.h),
          reason: matches.length === 0 ? 'no catalog fit rule matched' : 'multiple catalog fit rules matched',
        };
        sceneSummary.openings.unmatched.push(unmatched);
        report.summary.openings.unmatched += 1;
      }
    }

    sceneSummary.placements = placements.length;
    report.scenes[sceneId] = sceneSummary;
    report.summary.scenes += 1;
    report.summary.placements += placements.length;
    files.set(sceneId, {
      schemaVersion: 1,
      sceneId,
      frame: 'courtyard-local',
      placements,
    });
  }

  return { files, report };
}

export function writePlacements({ root = REPOSITORY_ROOT } = {}) {
  const { files, report } = buildPlacements({ root });
  const directory = path.join(root, ASSET_DATA_PATHS.placementsDirectory);
  fs.rmSync(directory, { recursive: true, force: true });
  fs.mkdirSync(directory, { recursive: true });
  for (const [sceneId, file] of files.entries()) {
    fs.writeFileSync(path.join(directory, `${sceneId}.json`), `${JSON.stringify(file, null, 2)}\n`, 'utf8');
  }
  const reportPath = path.join(root, ASSET_DATA_PATHS.placementCoverage);
  fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  return { files, report };
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (invokedPath === fileURLToPath(import.meta.url)) {
  const { files, report } = writePlacements();
  console.log(
    `Seeded ${report.summary.placements} placements across ${files.size} scene files; openings ${report.summary.openings.matched}/${report.summary.openings.total} matched fit rules; ${report.summary.unmappedObjectEntries} unmapped object entries and ${report.summary.skippedOutsideLocalCore} entries skipped outside local_core.`,
  );
}
