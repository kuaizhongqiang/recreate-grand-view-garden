/**
 * @typedef {'wind' | 'waves' | 'clouds' | 'shadowStrength' | 'lineWeight' | 'paperGrain'} ShaderControlKey
 * @typedef {{ key: ShaderControlKey, label: string, min: number, max: number, step: number, defaultValue: number }} ShaderControlDefinition
 */

/** @type {readonly ShaderControlDefinition[]} */
export const SHADER_CONTROL_DEFINITIONS = Object.freeze([
  { key: 'wind', label: '风力', min: 0, max: 1.5, step: 0.05, defaultValue: 0.65 },
  { key: 'waves', label: '水波', min: 0, max: 1.8, step: 0.05, defaultValue: 0.85 },
  { key: 'clouds', label: '云量', min: 0, max: 1.5, step: 0.05, defaultValue: 0.95 },
  { key: 'shadowStrength', label: '阴影', min: 0, max: 1, step: 0.05, defaultValue: 1 },
  { key: 'lineWeight', label: '墨线', min: 0, max: 1.5, step: 0.05, defaultValue: 0.55 },
  { key: 'paperGrain', label: '纸纹', min: 0, max: 1.5, step: 0.05, defaultValue: 0.65 },
]);

/** @type {Readonly<Record<ShaderControlKey, number>>} */
export const SHADER_DEFAULT_SETTINGS = Object.freeze(
  /** @type {Record<ShaderControlKey, number>} */ (
    Object.fromEntries(SHADER_CONTROL_DEFINITIONS.map((definition) => [definition.key, definition.defaultValue]))
  ),
);

/**
 * Clamp a raw control value to the declared slider range. Unknown controls and
 * non-finite values are rejected so a malformed input cannot reach a shader.
 * @param {string} key
 * @param {number} value
 * @returns {number | null}
 */
export function clampShaderSetting(key, value) {
  const definition = SHADER_CONTROL_DEFINITIONS.find((entry) => entry.key === key);
  if (!definition) return null;
  if (!Number.isFinite(value)) return definition.defaultValue;
  return Math.min(definition.max, Math.max(definition.min, value));
}
