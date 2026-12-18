const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

float valueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash12(i), hash12(i + vec2(1.0, 0.0)), u.x),
    mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  mat2 rotation = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amplitude * valueNoise(p);
    p = rotation * p * 2.03 + vec2(11.7, 5.3);
    amplitude *= 0.5;
  }
  return value;
}

// Large, soft pigment-variation field shared by the cel colour blocks. It is
// anchored in world space so the wash stays on surfaces while the camera moves;
// the y shear keeps tall walls and foliage from sampling a single value.
float largeWash(vec3 worldPosition) {
  vec2 p = worldPosition.xz * 0.19 + vec2(worldPosition.y * 0.30, -worldPosition.y * 0.21);
  float broad = valueNoise(p + vec2(5.7, 1.3));
  float detail = valueNoise(p * 2.05 + vec2(11.3, 7.1));
  return clamp(((broad * 0.72 + detail * 0.28) - 0.5) * 2.8, -1.0, 1.0);
}
`;

const OUTPUT_GLSL = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

/**
 * One 4096 px orthographic depth map from the art-directed key light. Receiving
 * materials run a PCSS-style soft filter: a rotated golden-spiral blocker
 * search estimates occluder distance, then a denser penumbra filter widens with
 * that distance and stays tight at contact. Occluded colour still resolves to
 * the material dark cel tone, so shadow interiors stay flat colour blocks and
 * only their boundaries receive the soft penumbra.
 */
const SHADOW_GLSL = /* glsl */ `
uniform mat4 uShadowMatrix;
uniform sampler2D tShadowMap;
uniform vec2 uShadowTexel;
uniform float uShadowStrength;
uniform float uShadowBias;
uniform float uShadowNormalBias;
uniform float uShadowTexelWorld;
uniform float uShadowDepthRange;
uniform float uShadowLightSize;
uniform float uShadowMinRadius;
uniform float uShadowMaxFilterTexels;

float shadowInterleavedNoise(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel, vec2(0.06711056, 0.00583715))));
}

float celShadow(vec3 worldPosition, vec3 worldNormal, vec3 lightDirection) {
  if (uShadowStrength <= 0.001) return 1.0;
  vec3 offsetPosition = worldPosition + worldNormal * uShadowNormalBias;
  vec4 shadowPosition = uShadowMatrix * vec4(offsetPosition, 1.0);
  vec3 coord = shadowPosition.xyz / shadowPosition.w;
  if (coord.x < 0.0 || coord.x > 1.0 || coord.y < 0.0 || coord.y > 1.0 || coord.z > 1.0) return 1.0;

  float bias = uShadowBias * (1.2 + (1.0 - abs(dot(worldNormal, lightDirection))));
  float receiverDepth = coord.z - bias;
  float rotation = shadowInterleavedNoise(gl_FragCoord.xy) * 6.2831853;
  vec2 texelSize = uShadowTexel;

  // Blocker search across the widest penumbra footprint. The sunflower spiral
  // covers the disk evenly; per-pixel rotation turns it into low-discrepancy
  // noise instead of a visible pattern.
  float blockerSum = 0.0;
  float blockerCount = 0.0;
  float centerDepth = texture2D(tShadowMap, coord.xy).r;
  if (centerDepth < receiverDepth) {
    blockerSum += centerDepth;
    blockerCount += 1.0;
  }
  for (int i = 0; i < 20; i++) {
    float fraction = (float(i) + 0.5) / 20.0;
    float radius = sqrt(fraction) * uShadowMaxFilterTexels;
    float angle = float(i) * 2.39996323 + rotation;
    vec2 uv = coord.xy + vec2(cos(angle), sin(angle)) * (radius * texelSize);
    float mapDepth = texture2D(tShadowMap, uv).r;
    if (mapDepth < receiverDepth) {
      blockerSum += mapDepth;
      blockerCount += 1.0;
    }
  }
  if (blockerCount < 0.5) return 1.0;

  // Contact-hardening penumbra: a tight base radius plus occluder distance
  // scaled by the key light's angular size, converted back to shadow texels.
  float averageBlockerDepth = blockerSum / blockerCount;
  float blockerDistance = max(receiverDepth - averageBlockerDepth, 0.0) * uShadowDepthRange;
  float radiusWorld = uShadowMinRadius + blockerDistance * uShadowLightSize;
  float filterRadius = clamp(radiusWorld / uShadowTexelWorld, 1.0, uShadowMaxFilterTexels);

  float lit = 0.0;
  for (int i = 0; i < 32; i++) {
    float fraction = (float(i) + 0.5) / 32.0;
    float radius = sqrt(fraction) * filterRadius;
    float angle = float(i) * 2.39996323 + rotation + 1.61803399;
    vec2 uv = coord.xy + vec2(cos(angle), sin(angle)) * (radius * texelSize);
    float mapDepth = texture2D(tShadowMap, uv).r;
    lit += step(receiverDepth, mapDepth);
  }
  float visibility = lit / 32.0;
  return mix(1.0, visibility, clamp(uShadowStrength, 0.0, 1.0));
}
`;

const CEL_TONE_GLSL = /* glsl */ `
uniform vec3 uLightDirection;
uniform vec3 uToneLight;
uniform vec3 uToneMid;
uniform vec3 uToneDark;
uniform float uLightCut;
uniform float uDarkCut;
uniform float uToneBias;
uniform float uEdgeRoughness;
uniform float uEdgeFrequency;
uniform float uReceiveShadow;

${SHADOW_GLSL}

vec3 celToneWithLight(vec3 interpolatedNormal, vec3 worldPosition, vec3 lightTone) {
  vec3 normal = normalize(interpolatedNormal);
  if (!gl_FrontFacing) normal = -normal;
  vec3 lightDir = normalize(uLightDirection);
  float ndl = dot(normal, lightDir);
  float rough = (valueNoise(
    worldPosition.xz * uEdgeFrequency + vec2(worldPosition.y, -worldPosition.y) * 0.73
  ) - 0.5) * uEdgeRoughness;
  float value = ndl + uToneBias + rough;
  float lower = smoothstep(uDarkCut - 0.025, uDarkCut + 0.025, value);
  float upper = smoothstep(uLightCut - 0.025, uLightCut + 0.025, value);
  vec3 color = mix(uToneDark, uToneMid, lower);
  color = mix(color, lightTone, upper);
  float visibility = celShadow(worldPosition, normal, lightDir);
  color = mix(uToneDark, color, mix(1.0, visibility, uReceiveShadow));
  // The block boundary stays crisp, but pigment density drifts inside it like
  // a large wet wash instead of filling with one flat colour. Pooled pigment
  // warms slightly; thinner wash cools slightly.
  float wash = largeWash(worldPosition);
  color *= 1.0 + wash * 0.24;
  color = mix(color, color * vec3(1.045, 1.005, 0.955), clamp(wash, 0.0, 1.0) * 0.55);
  color = mix(color, color * vec3(0.958, 1.0, 1.04), clamp(-wash, 0.0, 1.0) * 0.45);
  return color;
}

vec3 celTone(vec3 interpolatedNormal, vec3 worldPosition) {
  return celToneWithLight(interpolatedNormal, worldPosition, uToneLight);
}
`;

export const celVertexShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(viewMatrix) * normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const celFragmentShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

${NOISE_GLSL}
${CEL_TONE_GLSL}

void main() {
  vec3 color = celTone(vWorldNormal, vWorldPos);
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const flatFragmentShader = /* glsl */ `
uniform vec3 uFlatColor;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec3 color = uFlatColor * (1.0 + largeWash(vWorldPos) * 0.18);
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const skyVertexShader = /* glsl */ `
varying vec3 vWorldDirection;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldDirection = normalize(world.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const skyFragmentShader = /* glsl */ `
uniform vec3 uSunDirection;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSunDisc;
varying vec3 vWorldDirection;

void main() {
  vec3 direction = normalize(vWorldDirection);
  float skyRamp = pow(clamp(direction.y / 0.31, 0.0, 1.0), 0.62);
  vec3 color = mix(uSkyHorizon, uSkyTop, skyRamp);

  float sunAmount = dot(direction, normalize(uSunDirection));
  float disc = smoothstep(0.99905, 0.99928, sunAmount);
  color = mix(color, uSunDisc, disc);
  float halo = smoothstep(0.9925, 0.9975, sunAmount) * (1.0 - disc);
  color = mix(color, uSunDisc, halo * 0.10);

  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const cloudVertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const cloudFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uCloudAmount;
uniform float uWind;
uniform float uSeed;
uniform float uOpacity;
uniform vec3 uCloudLight;
uniform vec3 uCloudShadow;
varying vec2 vUv;

${NOISE_GLSL}

void main() {
  float drift = uTime * uWind * (0.006 + uWind * 0.010) * (0.5 + uSeed * 0.5);
  float body = fbm(vec2(vUv.x * 2.1 + uSeed * 11.0 + drift, vUv.y * 4.2 + uSeed * 3.7));
  float streak = fbm(vec2(vUv.x * 4.2 - uSeed * 2.0 + drift * 1.2, vUv.y * 8.0 + uSeed * 5.2));

  vec2 centered = (vUv - vec2(0.5, 0.54)) * vec2(1.0, 2.05);
  float bodyDome = 1.0 - length(centered);
  float density = bodyDome * 0.86 + (body - 0.5) * 0.92 + (streak - 0.5) * 0.10;
  float cut = 0.58 - uCloudAmount * 0.12;
  float alpha = smoothstep(cut, cut + 0.015, density);
  alpha *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  alpha *= smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.83, vUv.y);
  alpha *= uOpacity * clamp(uCloudAmount + 0.20, 0.0, 1.35);

  float shadeField = vUv.y + (body - 0.5) * 0.48 + (streak - 0.5) * 0.08;
  float litBand = smoothstep(0.315, 0.335, shadeField);
  vec3 color = mix(uCloudShadow, uCloudLight, litBand);

  gl_FragColor = vec4(color, alpha);
  ${OUTPUT_GLSL}
}
`;

export const groundVertexShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(viewMatrix) * normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const groundFragmentShader = /* glsl */ `
uniform vec3 uGroundPatch;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

${NOISE_GLSL}
${CEL_TONE_GLSL}

void main() {
  vec2 p = vWorldPos.xz;
  float broad = fbm(p * 0.105 + vec2(3.4, -1.2));
  float medium = fbm(p * 0.31 + vec2(-4.1, 2.3));
  float field = broad * 0.68 + medium * 0.32;

  float patchMask = smoothstep(0.495, 0.515, field);
  vec3 lightTone = mix(uToneLight, uGroundPatch, patchMask);
  vec3 color = celToneWithLight(vWorldNormal, vWorldPos, lightTone);

  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const waterVertexShader = /* glsl */ `
varying vec3 vWorldPos;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const waterFragmentShader = /* glsl */ `
uniform float uTime;
uniform float uWave;
uniform vec3 uLightDirection;
uniform vec3 uWaterLight;
uniform vec3 uWaterMid;
uniform vec3 uWaterDark;
uniform vec2 uPondCenter;
uniform vec2 uPondRadii;
varying vec3 vWorldPos;

${NOISE_GLSL}
${SHADOW_GLSL}

void main() {
  vec2 p = vWorldPos.xz;
  vec2 q = (p - uPondCenter) / uPondRadii;
  float radius = length(q);
  float angle = atan(q.y, q.x);
  float edge = 0.892 + 0.010 * sin(angle * 7.0 + 0.8);
  if (radius > edge) discard;

  float time = uTime * uWave;
  float swell = fbm(p * 0.22 + vec2(time * 0.012, -time * 0.009));
  float deepBand = smoothstep(0.555, 0.575, swell + (0.5 - radius) * 0.16);
  vec3 color = mix(uWaterMid, uWaterLight, deepBand * 0.28);

  float shore = smoothstep(edge - 0.20, edge - 0.175, radius);
  color = mix(color, uWaterLight, shore * 0.92);

  float wobble = fbm(vec2(radius * 1.55 - time * 0.045, angle * 1.15 + 2.3));
  float phase = radius * 4.6 - time * 0.16 + wobble * 0.34 + sin(angle * 3.0) * 0.07;
  float arc = abs(fract(phase) - 0.5);
  float ring = 1.0 - smoothstep(0.026, 0.055, arc);
  float breaks = smoothstep(0.44, 0.50, fbm(vec2(angle * 2.0 + 4.0, radius * 1.25 - time * 0.035)));
  ring *= breaks * smoothstep(0.12, 0.26, radius) * (1.0 - smoothstep(0.70, 0.84, radius));
  ring *= clamp(uWave / 0.85, 0.0, 1.2);
  color = mix(color, uWaterLight, ring * 0.85);

  float visibility = celShadow(vWorldPos, vec3(0.0, 1.0, 0.0), normalize(uLightDirection));
  color = mix(uWaterDark, color, visibility);
  color *= 1.0 + largeWash(vWorldPos) * 0.18;

  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const foliageVertexShader = /* glsl */ `
uniform float uTime;
uniform float uWind;
attribute float aFlex;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFlex;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float phase = world.x * 0.43 + world.z * 0.31;
  float wave = sin(uTime * 1.55 + phase) + 0.34 * sin(uTime * 2.9 + phase * 1.7 + world.y * 0.6);
  float gust = uWind * (0.055 + 0.085 * uWind);
  world.x += wave * gust * aFlex;
  world.z += wave * gust * 0.55 * aFlex;
  world.y += sin(uTime * 1.8 + phase * 1.4) * uWind * 0.025 * aFlex;
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(viewMatrix) * normalMatrix * normal);
  vFlex = aFlex;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const foliageFragmentShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFlex;

${NOISE_GLSL}
${CEL_TONE_GLSL}

void main() {
  vec3 color = celTone(vWorldNormal, vWorldPos);
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const stalkVertexShader = /* glsl */ `
uniform float uTime;
uniform float uWind;
attribute float aFlex;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFlex;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  float phase = world.x * 0.39 + world.z * 0.27;
  float wave = sin(uTime * 1.2 + phase) + 0.35 * sin(uTime * 2.6 + phase * 1.8);
  float sway = wave * uWind * (0.06 + 0.10 * uWind) * aFlex;
  world.x += sway;
  world.z += sway * 0.62;
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(viewMatrix) * normalMatrix * normal);
  vFlex = aFlex;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const stalkFragmentShader = /* glsl */ `
uniform vec3 uNodeColor;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFlex;

${NOISE_GLSL}
${CEL_TONE_GLSL}

void main() {
  vec3 color = celTone(vWorldNormal, vWorldPos);
  float phase = fract(vWorldPos.y * 1.12);
  float node = min(phase, 1.0 - phase);
  float nodeLine = 1.0 - smoothstep(0.0, 0.045, node);
  color = mix(color, uNodeColor, nodeLine * 0.56);
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const ridgeVertexShader = /* glsl */ `
varying vec3 vWorldPos;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const ridgeFragmentShader = /* glsl */ `
uniform vec3 uRidgeColor;
uniform vec3 uPaper;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  float height = clamp((vWorldPos.y + 3.0) / 23.0, 0.0, 1.0);
  float dither = (valueNoise(vec2(vWorldPos.x * 0.035 + 1.3, vWorldPos.y * 0.08)) - 0.5) * 0.07;
  float cut = 0.27 + dither;
  float band = smoothstep(cut - 0.012, cut + 0.012, height);
  vec3 haze = mix(uRidgeColor, uPaper, 0.42);
  vec3 color = mix(haze, uRidgeColor, band);
  float crownCut = 0.68 + dither * 0.6;
  float crown = smoothstep(crownCut - 0.010, crownCut + 0.010, height);
  color = mix(color, mix(uRidgeColor, uPaper, 0.16), crown);
  color *= 1.0 + largeWash(vWorldPos) * 0.17;
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const inkPostVertexShader = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

export const inkPostFragmentShader = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 uResolution;
uniform float uPixelRatio;
uniform float uAspect;
uniform float uNear;
uniform float uFar;
uniform float uLineWeight;
uniform float uPaperGrain;
uniform vec3 uInk;
uniform vec3 uPaper;
uniform mat4 uInverseProjection;
uniform mat4 uCameraMatrixWorld;
varying vec2 vUv;

${NOISE_GLSL}

float linearDepth(vec2 uv) {
  float depth = texture2D(tDepth, uv).x;
  float clipZ = depth * 2.0 - 1.0;
  return (2.0 * uNear * uFar) / (uFar + uNear - clipZ * (uFar - uNear));
}

float perceptualTone(vec2 uv) {
  vec3 color = max(texture2D(tColor, uv).rgb, 0.0);
  return dot(sqrt(color), vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 texel = 1.0 / uResolution;
  float weightNorm = clamp(uLineWeight, 0.0, 1.5) / 1.5;
  float wobble = valueNoise(vUv * vec2(uAspect, 1.0) * vec2(7.3, 9.1) + vec2(2.7, 5.1));
  float lineRadius = max(1.0, uPixelRatio) * mix(0.55, 1.9, weightNorm) * mix(0.82, 1.14, wobble);
  vec2 stepSize = texel * lineRadius;

  float centerDepth = linearDepth(vUv);
  float leftDepth = linearDepth(vUv - vec2(stepSize.x, 0.0));
  float rightDepth = linearDepth(vUv + vec2(stepSize.x, 0.0));
  float downDepth = linearDepth(vUv - vec2(0.0, stepSize.y));
  float upDepth = linearDepth(vUv + vec2(0.0, stepSize.y));
  float depthJump = abs(leftDepth + rightDepth + downDepth + upDepth - 4.0 * centerDepth)
    / max(centerDepth, 1.0);
  float depthEdge = smoothstep(0.035, 0.16, depthJump * 1.25);

  float centerTone = perceptualTone(vUv);
  float leftTone = perceptualTone(vUv - vec2(stepSize.x, 0.0));
  float rightTone = perceptualTone(vUv + vec2(stepSize.x, 0.0));
  float downTone = perceptualTone(vUv - vec2(0.0, stepSize.y));
  float upTone = perceptualTone(vUv + vec2(0.0, stepSize.y));
  float highTone = max(max(leftTone, rightTone), max(downTone, upTone));
  float lowTone = min(min(leftTone, rightTone), min(downTone, upTone));
  float toneJump = max(highTone - centerTone, centerTone - lowTone);
  float toneEdge = smoothstep(0.13, 0.32, toneJump);

  float edge = max(depthEdge, toneEdge * 0.42);
  float dryBreak = smoothstep(0.25, 0.42, valueNoise(vUv * vec2(uAspect, 1.0) * vec2(41.0, 57.0) + vec2(4.2, 1.7)));
  edge *= mix(0.82, 1.0, dryBreak);
  float inkAmount = smoothstep(0.26, 0.62, edge * mix(0.42, 1.25, weightNorm));
  inkAmount *= smoothstep(0.0, 0.08, weightNorm);
  inkAmount *= mix(0.72, 0.95, wobble);

  vec3 color = texture2D(tColor, vUv).rgb;
  float rawDepth = texture2D(tDepth, vUv).x;
  vec2 ndc = vUv * 2.0 - 1.0;
  vec4 viewPosition = uInverseProjection * vec4(ndc, rawDepth * 2.0 - 1.0, 1.0);
  viewPosition /= viewPosition.w;
  vec3 worldPosition = (uCameraMatrixWorld * viewPosition).xyz;
  vec4 skyView = uInverseProjection * vec4(ndc, 1.0, 1.0);
  vec3 worldDirection = normalize(mat3(uCameraMatrixWorld) * (skyView.xyz / skyView.w));
  // Paper is attached to the scene, never to the screen: opaque surfaces use
  // their world position reconstructed from depth, and the sky uses a stable
  // projection of the world-space view ray. Both keep grain locked to the
  // scene through orbit, zoom and pan.
  vec2 paperPosition = rawDepth > 0.99999
    ? (worldDirection.xz / (0.65 + max(worldDirection.y, 0.0))) * 430.0
    : worldPosition.xz * 42.0 + vec2(worldPosition.y * 13.0, -worldPosition.y * 9.0);
  float footprint = max(length(dFdx(paperPosition)), length(dFdy(paperPosition)));
  float fineFade = clamp(1.75 - footprint * 0.8, 0.0, 1.0);
  float paperAmount = clamp(uPaperGrain, 0.0, 1.5);

  // Hand-made paper: fine tooth, pulp flecks, a broad cloud of pulp density
  // and two crossed fibre fields. The cloud supplies the large paper grain;
  // the tooth and fibres stay fine enough to read as texture, not mud.
  float tooth = valueNoise(paperPosition * 0.66 + vec2(3.1, 8.4));
  float pulp = valueNoise(paperPosition * 1.95 + vec2(1.7, 4.6));
  float cloud = valueNoise(paperPosition * vec2(0.016, 0.024) + vec2(4.2, 7.9)) * 0.62
    + valueNoise(paperPosition * vec2(0.041, 0.057) + vec2(8.1, 3.2)) * 0.38;
  float fibreA = fbm(paperPosition * vec2(0.022, 0.105) + vec2(9.3, 2.4));
  vec2 turnedFibre = mat2(0.82, 0.57, -0.57, 0.82) * paperPosition;
  float fibreB = fbm(turnedFibre * vec2(0.058, 0.012) + vec2(2.7, 6.8));
  // The contour ridges of the stretched noise fields read as long, slightly
  // wavy cellulose strands lying in two directions.
  float ridgeA = 1.0 - abs(fibreA - 0.5) * 2.0;
  float ridgeB = 1.0 - abs(fibreB - 0.5) * 2.0;
  float strands = smoothstep(0.85, 0.96, ridgeA) + smoothstep(0.87, 0.97, ridgeB);
  float fleck = smoothstep(0.74, 0.84, pulp) * (1.0 - smoothstep(0.88, 0.96, pulp));

  float grain = (tooth - 0.5) * 0.50 * fineFade
    + (pulp - 0.5) * 0.22 * fineFade * fineFade
    + (cloud - 0.5) * 1.40
    + (fibreA - 0.5) * 0.55
    + (fibreB - 0.5) * 0.40;
  color *= 1.0 + grain * paperAmount * 0.175;
  color = mix(color, uPaper, clamp(paperAmount * (0.024 + strands * 0.052), 0.0, 0.18));
  color *= 1.0 - fleck * paperAmount * 0.06;
  color = mix(color, uInk, clamp(inkAmount, 0.0, 0.95));
  // Let the tooth interrupt the ink slightly so lines also feel printed.
  color *= 1.0 + (tooth - 0.5) * paperAmount * 0.035 * fineFade;

  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;