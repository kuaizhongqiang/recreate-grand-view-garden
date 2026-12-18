import assert from 'node:assert/strict';
import test from 'node:test';
import { isShaderPreviewRequest } from '../../src/shader-preview/request.js';

test('only the explicit shader preview query selects the standalone 3D preview', () => {
  assert.equal(isShaderPreviewRequest('?preview=shader'), true);
  assert.equal(isShaderPreviewRequest('?theme=dark&preview=SHADER'), true);
  assert.equal(isShaderPreviewRequest('?preview=%20Shader%20'), true);
  assert.equal(isShaderPreviewRequest('?preview=shader-preview'), false);
  assert.equal(isShaderPreviewRequest('?preview=water'), false);
  assert.equal(isShaderPreviewRequest('?theme=dark'), false);
  assert.equal(isShaderPreviewRequest(''), false);
});
