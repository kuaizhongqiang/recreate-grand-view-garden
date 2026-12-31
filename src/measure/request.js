/**
 * The measurement preview is a separate developer entry point selected by
 * ?preview=measure. It loads a manifest from the manifest query parameter and
 * never changes the default Stage 1 entry. Keeping this check outside the
 * Three.js module lets Node tests cover it without a browser or WebGL context.
 * @param {string} search
 * @returns {boolean}
 */
export function isMeasurePreviewRequest(search) {
  return new URLSearchParams(search).get('preview')?.trim().toLowerCase() === 'measure';
}

/**
 * Read the manifest URL from the query string. Returns null when the manifest
 * parameter is absent or blank.
 * @param {string} search
 * @returns {{ manifestUrl: string | null }}
 */
export function parseMeasureRequest(search) {
  const value = new URLSearchParams(search).get('manifest')?.trim() ?? '';
  return { manifestUrl: value || null };
}
