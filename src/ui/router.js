/** @typedef {'start' | 'mainMap' | 'insideMap' | 'dialogMap'} RouteId */
/** @typedef {'tipsPanel' | 'personDialog' | 'infoFloat' | 'functionFloat' | 'miniMapFloat'} LayerId */

/** @type {ReadonlyArray<{ id: RouteId, label: string, note: string, caption: string }>} */
export const ROUTE_DEFINITIONS = Object.freeze([
  { id: 'start', label: '启卷', note: '卷首 · 入境', caption: 'Start' },
  { id: 'mainMap', label: '游园图', note: '全园 · 择院', caption: 'Main map' },
  { id: 'insideMap', label: '入园', note: '苑内 · 观景', caption: 'Inside map' },
  { id: 'dialogMap', label: '对谈', note: '人物 · 问答', caption: 'Dialog map' },
]);

/** @type {ReadonlyArray<RouteId>} */
export const ROUTE_IDS = Object.freeze(ROUTE_DEFINITIONS.map((route) => route.id));

/** @type {ReadonlyArray<{ id: LayerId, label: string, caption: string }>} */
export const LAYER_DEFINITIONS = Object.freeze([
  { id: 'tipsPanel', label: '游园提示', caption: 'Guidance' },
  { id: 'personDialog', label: '人物对谈', caption: 'Person dialog' },
  { id: 'infoFloat', label: '景物信息', caption: 'Info float' },
  { id: 'functionFloat', label: '功能入口', caption: 'Function float' },
  { id: 'miniMapFloat', label: '方位小图', caption: 'Mini map float' },
]);

/** @type {ReadonlyArray<LayerId>} */
export const LAYER_IDS = Object.freeze(LAYER_DEFINITIONS.map((layer) => layer.id));

/** @type {ReadonlyMap<string, RouteId>} */
const ALIASES = new Map([
  ['start', 'start'],
  ['mainmap', 'mainMap'],
  ['main-map', 'mainMap'],
  ['insidemap', 'insideMap'],
  ['inside-map', 'insideMap'],
  ['dialogmap', 'dialogMap'],
  ['dialog-map', 'dialogMap'],
]);

/**
 * Normalize a location hash into one of the four mockup routes. Unknown or
 * empty hashes fall back to the start screen without throwing.
 * @param {string} hash
 * @returns {RouteId}
 */
export function parseRoute(hash) {
  const value = String(hash ?? '')
    .trim()
    .replace(/^#/, '')
    .replace(/^\/+/, '')
    .split(/[/?#]/)[0]
    .trim()
    .toLowerCase();
  return ALIASES.get(value) ?? 'start';
}

/**
 * @param {RouteId} routeId
 * @returns {`#/${RouteId}`}
 */
export function routeHref(routeId) {
  if (!ROUTE_IDS.includes(routeId)) throw new Error(`Unknown route: ${routeId}`);
  return `#/${routeId}`;
}

/**
 * Each route starts from a deliberate layer composition. The layer sheet lets
 * reviewers reveal any remaining component without changing the route.
 * @param {RouteId} routeId
 * @returns {Record<LayerId, boolean>}
 */
export function defaultLayers(routeId) {
  /** @type {Record<LayerId, boolean>} */
  const layers = {
    tipsPanel: false,
    personDialog: false,
    infoFloat: false,
    functionFloat: false,
    miniMapFloat: false,
  };
  if (routeId === 'mainMap') {
    layers.tipsPanel = true;
    layers.infoFloat = true;
    layers.functionFloat = true;
    layers.miniMapFloat = true;
  } else if (routeId === 'insideMap') {
    layers.tipsPanel = true;
    layers.infoFloat = true;
    layers.functionFloat = true;
    layers.miniMapFloat = true;
  } else if (routeId === 'dialogMap') {
    layers.personDialog = true;
    layers.functionFloat = true;
    layers.miniMapFloat = true;
  }
  return layers;
}

/**
 * @param {string} layerId
 * @returns {layerId is LayerId}
 */
export function isLayerId(layerId) {
  return LAYER_IDS.includes(/** @type {LayerId} */ (layerId));
}
