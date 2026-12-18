/**
 * The shader preview is a separate developer entry point, not a fifth mockup
 * route. Keeping this check outside the Three.js module lets tests cover the
 * selection rule without a browser or WebGL context.
 * @param {string} search
 * @returns {boolean}
 */
export function isShaderPreviewRequest(search) {
  return new URLSearchParams(search).get('preview')?.trim().toLowerCase() === 'shader';
}
