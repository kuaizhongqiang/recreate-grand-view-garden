import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { isShaderPreviewRequest } from '../../src/shader-preview/request.js';
import {
  SHADER_CONTROL_DEFINITIONS,
  SHADER_DEFAULT_SETTINGS,
  clampShaderSetting,
} from '../../src/shader-preview/settings.js';

test('only the explicit shader preview query selects the standalone 3D preview', () => {
  assert.equal(isShaderPreviewRequest('?preview=shader'), true);
  assert.equal(isShaderPreviewRequest('?theme=dark&preview=SHADER'), true);
  assert.equal(isShaderPreviewRequest('?preview=%20Shader%20'), true);
  assert.equal(isShaderPreviewRequest('?preview=shader-preview'), false);
  assert.equal(isShaderPreviewRequest('?preview=water'), false);
  assert.equal(isShaderPreviewRequest('?theme=dark'), false);
  assert.equal(isShaderPreviewRequest(''), false);
});

test('cel-shaded preview controls declare the six visible controls with defaults inside their ranges', () => {
  assert.deepEqual(
    SHADER_CONTROL_DEFINITIONS.map((definition) => definition.key),
    ['wind', 'waves', 'clouds', 'shadowStrength', 'lineWeight', 'paperGrain'],
  );
  for (const definition of SHADER_CONTROL_DEFINITIONS) {
    assert.equal(SHADER_DEFAULT_SETTINGS[definition.key], definition.defaultValue);
    assert.ok(definition.min < definition.max);
    assert.ok(definition.defaultValue >= definition.min && definition.defaultValue <= definition.max);
  }
  assert.equal(SHADER_DEFAULT_SETTINGS.shadowStrength, 1);
  assert.equal(SHADER_DEFAULT_SETTINGS.lineWeight, 0.55);
  assert.equal(SHADER_DEFAULT_SETTINGS.paperGrain, 0.65);
});

test('shader control values are clamped to their slider bounds', () => {
  assert.equal(clampShaderSetting('wind', 99), 1.5);
  assert.equal(clampShaderSetting('waves', -3), 0);
  assert.equal(clampShaderSetting('shadowStrength', 9), 1);
  assert.equal(clampShaderSetting('shadowStrength', -1), 0);
  assert.equal(clampShaderSetting('shadowStrength', 0.4), 0.4);
  assert.equal(clampShaderSetting('lineWeight', 0.75), 0.75);
  assert.equal(clampShaderSetting('paperGrain', 1.2), 1.2);
  assert.equal(clampShaderSetting('shadowStrength', Number.NaN), 1);
  assert.equal(clampShaderSetting('lineWeight', Number.NaN), 0.55);
  assert.equal(clampShaderSetting('paperGrain', Number.POSITIVE_INFINITY), 0.65);
});

test('unknown shader controls are rejected instead of reaching a uniform', () => {
  assert.equal(clampShaderSetting('inkOpacity', 1), null);
  assert.equal(clampShaderSetting('', 1), null);
});

test('paper grain samples world-space positions rather than screen pixels', () => {
  const shaders = readFileSync(new URL('../../src/shader-preview/shaders.ts', import.meta.url), 'utf8');
  const post = shaders.slice(shaders.indexOf('export const inkPostFragmentShader'));
  assert.match(post, /uniform mat4 uInverseProjection;/);
  assert.match(post, /uniform mat4 uCameraMatrixWorld;/);
  assert.match(post, /vec2 paperPosition = rawDepth > 0\.99999/);
  assert.match(post, /worldPosition\.xz \* 42\.0/);
  assert.doesNotMatch(post, /paperPosition\s*=\s*gl_FragCoord/);

  const inkPass = readFileSync(new URL('../../src/shader-preview/ink-pass.ts', import.meta.url), 'utf8');
  assert.match(inkPass, /uInverseProjection:/);
  assert.match(inkPass, /uCameraMatrixWorld:/);
  assert.match(inkPass, /camera\.projectionMatrixInverse/);
  assert.match(inkPass, /camera\.matrixWorld/);
});
