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
`;

const OUTPUT_GLSL = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>
`;

const INK_TONE_GLSL = /* glsl */ `
uniform vec3 uLightDirection;
uniform vec3 uToneLight;
uniform vec3 uToneMid;
uniform vec3 uToneDark;
uniform float uLightCut;
uniform float uDarkCut;
uniform float uToneBias;
uniform float uEdgeRoughness;
uniform float uEdgeFrequency;

vec3 inkTone(vec3 interpolatedNormal, vec3 worldPosition) {
  vec3 normal = normalize(interpolatedNormal);
  if (!gl_FrontFacing) normal = -normal;
  float ndl = dot(normal, normalize(uLightDirection));
  float rough = (valueNoise(
    worldPosition.xz * uEdgeFrequency + vec2(worldPosition.y, -worldPosition.y) * 0.73
  ) - 0.5) * uEdgeRoughness;
  float value = ndl + uToneBias + rough;
  float lower = smoothstep(uDarkCut - 0.018, uDarkCut + 0.018, value);
  float upper = smoothstep(uLightCut - 0.018, uLightCut + 0.018, value);
  vec3 color = mix(uToneDark, uToneMid, lower);
  return mix(color, uToneLight, upper);
}
`;

export const inkVertexShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  vWorldNormal = normalize(mat3(viewMatrix) * normalMatrix * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const inkFragmentShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

${NOISE_GLSL}
${INK_TONE_GLSL}

void main() {
  vec3 color = inkTone(vWorldNormal, vWorldPos);
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;

export const flatFragmentShader = /* glsl */ `
uniform vec3 uFlatColor;

void main() {
  gl_FragColor = vec4(uFlatColor, 1.0);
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

${NOISE_GLSL}

void main() {
  vec3 direction = normalize(vWorldDirection);
  float height = clamp(direction.y, 0.0, 1.0);
  vec3 color = mix(uSkyHorizon, uSkyTop, pow(height, 0.62));

  float azimuth = atan(direction.z, direction.x);
  float wash = fbm(vec2(azimuth * 1.5 + 2.0, direction.y * 5.2 + 1.4));
  float washBand = smoothstep(0.52, 0.57, wash + height * 0.08);
  color = mix(color, uSkyTop, washBand * 0.16 * smoothstep(0.02, 0.22, height));

  float sunAmount = dot(direction, normalize(uSunDirection));
  float doorRough = (valueNoise(direction.xz * 31.0 + direction.y * 17.0) - 0.5) * 0.00022;
  float disc = smoothstep(0.99934, 0.99960, sunAmount + doorRough);
  color = mix(color, uSunDisc, disc);
  float halo = smoothstep(0.9960, 0.9992, sunAmount) * (1.0 - disc);
  color = mix(color, uSunDisc, halo * 0.12);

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
  float alpha = smoothstep(cut, cut + 0.026, density);
  alpha *= smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
  alpha *= smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.83, vUv.y);
  alpha *= uOpacity * clamp(uCloudAmount + 0.20, 0.0, 1.35);

  float shadeField = vUv.y + (body - 0.5) * 0.48 + (streak - 0.5) * 0.08;
  float litBand = smoothstep(0.30, 0.335, shadeField);
  vec3 color = mix(uCloudShadow, uCloudLight, litBand);

  gl_FragColor = vec4(color, alpha);
  ${OUTPUT_GLSL}
}
`;

export const groundVertexShader = /* glsl */ `
varying vec3 vWorldPos;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const groundFragmentShader = /* glsl */ `
uniform vec3 uGroundLight;
uniform vec3 uGroundWash;
uniform vec3 uGroundDark;
uniform vec3 uPaper;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec2 p = vWorldPos.xz;
  float broad = fbm(p * 0.115 + vec2(3.4, -1.2));
  float medium = fbm(p * 0.36 + vec2(-4.1, 2.3));
  float field = broad * 0.68 + medium * 0.32;

  float washBand = smoothstep(0.46, 0.49, field);
  float deepBand = smoothstep(0.63, 0.66, field + (medium - 0.5) * 0.05);
  vec3 color = mix(uGroundLight, uGroundWash, washBand * 0.64);
  color = mix(color, uGroundDark, deepBand * 0.68);

  float hatch = fbm(vec2(p.x * 0.26 + p.y * 0.07, p.y * 1.8) + vec2(8.2, -3.5));
  float dryBand = smoothstep(0.56, 0.59, hatch) * (1.0 - smoothstep(0.66, 0.69, hatch));
  dryBand *= smoothstep(0.34, 0.43, field) * (1.0 - smoothstep(0.58, 0.65, field));
  color = mix(color, uGroundDark, dryBand * 0.22);

  float distanceFade = smoothstep(25.0, 47.0, distance(p, vec2(0.0, -6.0)));
  color = mix(color, uPaper, distanceFade * 0.52);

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
uniform vec3 uWaterLight;
uniform vec3 uWaterMid;
uniform vec3 uWaterDark;
uniform vec2 uPondCenter;
uniform vec2 uPondRadii;
varying vec3 vWorldPos;

${NOISE_GLSL}

void main() {
  vec2 p = vWorldPos.xz;
  vec2 q = (p - uPondCenter) / uPondRadii;
  float radius = length(q);
  float angle = atan(q.y, q.x);
  float edge = 0.892 + 0.010 * sin(angle * 7.0 + 0.8);
  if (radius > edge) discard;

  float time = uTime * uWave * 0.78;
  float wash = fbm(p * 0.30 + vec2(time * 0.022, -time * 0.018));
  float washBand = smoothstep(0.56, 0.588, wash + (radius - 0.45) * 0.06);
  vec3 color = mix(uWaterLight, uWaterMid, washBand * 0.72);

  float farSide = smoothstep(-0.08, -0.72, q.y);
  float mirror = fbm(vec2(p.x * 0.54 + 2.0, p.y * 0.54 - 3.0));
  float mirrorBand = smoothstep(0.56, 0.59, mirror + farSide * 0.15);
  color = mix(color, uWaterDark, mirrorBand * farSide * 0.58);

  float wobble = fbm(vec2(radius * 1.8 - time * 0.06, angle * 1.25 + 2.3));
  float phase = radius * 4.7 - time * 0.17 + wobble * 0.48 + sin(angle * 3.0) * 0.09;
  float ring = 1.0 - smoothstep(0.020, 0.055, abs(fract(phase) - 0.5));
  float strokeBreak = fbm(vec2(angle * 2.2 + 4.0, radius * 1.35 - time * 0.05));
  ring *= smoothstep(0.43, 0.55, strokeBreak);
  ring *= smoothstep(0.10, 0.24, radius) * (1.0 - smoothstep(0.68, 0.84, radius));
  color = mix(color, uWaterDark, ring * 0.68 * mix(0.42, 1.0, clamp(uWave, 0.0, 1.0)));

  float innerWash = fbm(vec2(p.x * 0.9 + time * 0.04, p.y * 0.9 - time * 0.025));
  float dryFleck = smoothstep(0.64, 0.68, innerWash) * (1.0 - smoothstep(0.74, 0.79, innerWash));
  dryFleck *= smoothstep(0.20, 0.38, radius) * (1.0 - smoothstep(0.74, 0.86, radius));
  color = mix(color, uWaterMid, dryFleck * 0.36);

  float shoreBand = smoothstep(edge - 0.026, edge - 0.008, radius);
  color = mix(color, uWaterDark, shoreBand * 0.62);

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
${INK_TONE_GLSL}

void main() {
  vec3 color = inkTone(vWorldNormal, vWorldPos);
  float dryTip = smoothstep(0.78, 0.98, vFlex) * (valueNoise(vWorldPos.xz * 3.7 + 2.0) - 0.5) * 0.10;
  color += dryTip;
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
${INK_TONE_GLSL}

void main() {
  vec3 color = inkTone(vWorldNormal, vWorldPos);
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
  float wash = fbm(vec2(vWorldPos.x * 0.032 + 1.3, vWorldPos.y * 0.115));
  float value = height + (wash - 0.5) * 0.14;
  float lower = smoothstep(0.13, 0.17, value);
  float upper = smoothstep(0.47, 0.51, value);
  vec3 middle = mix(uPaper, uRidgeColor, 0.46);
  vec3 color = mix(uPaper, middle, lower);
  color = mix(color, uRidgeColor, upper);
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
  float pressure = fbm(vUv * vec2(uAspect, 1.0) * vec2(5.6, 7.1) + vec2(3.3, 9.2));
  float brushRadius = max(1.0, uPixelRatio) * mix(0.70, 2.60, weightNorm) * mix(0.72, 1.28, pressure);
  vec2 brushStep = texel * max(0.55, brushRadius);
  float centerTone = perceptualTone(vUv);
  float leftTone = perceptualTone(vUv - vec2(brushStep.x, 0.0));
  float rightTone = perceptualTone(vUv + vec2(brushStep.x, 0.0));
  float downTone = perceptualTone(vUv - vec2(0.0, brushStep.y));
  float upTone = perceptualTone(vUv + vec2(0.0, brushStep.y));
  float highTone = max(max(leftTone, rightTone), max(downTone, upTone));
  float lowTone = min(min(leftTone, rightTone), min(downTone, upTone));
  float toneJump = max(highTone - centerTone, centerTone - lowTone);
  float toneEdge = smoothstep(0.082, 0.26, toneJump);

  float centerDepth = linearDepth(vUv);
  float leftDepth = linearDepth(vUv - vec2(brushStep.x, 0.0));
  float rightDepth = linearDepth(vUv + vec2(brushStep.x, 0.0));
  float downDepth = linearDepth(vUv - vec2(0.0, brushStep.y));
  float upDepth = linearDepth(vUv + vec2(0.0, brushStep.y));
  float depthJump = abs(leftDepth + rightDepth + downDepth + upDepth - 4.0 * centerDepth)
    / max(centerDepth, 1.0);
  float depthEdge = smoothstep(0.055, 0.23, depthJump * 1.25);

  vec2 paperPosition = gl_FragCoord.xy / max(1.0, uPixelRatio);
  float brushField = fbm(vUv * vec2(uAspect, 1.0) * vec2(31.0, 43.0) + vec2(4.2, 1.7));
  float dryBreak = smoothstep(0.30, 0.54, brushField);
  float tooth = valueNoise(paperPosition * 0.45 + vec2(3.1, 8.4));
  float fiber = fbm(paperPosition * vec2(0.027, 0.145) + vec2(9.3, 2.4));
  float wash = fbm(paperPosition * vec2(0.0034, 0.0062) + vec2(1.8, 6.1));

  float edge = max(depthEdge, toneEdge * 0.72);
  edge *= mix(0.58, 1.0, dryBreak);
  edge *= 0.84 + tooth * 0.30;
  float linePresence = smoothstep(0.30, 0.63, edge * mix(0.34, 1.32, weightNorm));
  float inkAmount = linePresence * mix(0.78, 0.98, dryBreak) * smoothstep(0.0, 0.12, weightNorm);

  vec3 color = texture2D(tColor, vUv).rgb;
  float grain = (tooth - 0.5) * 0.48 + (fiber - 0.5) * 0.38 + (wash - 0.5) * 0.30;
  color *= 1.0 + grain * clamp(uPaperGrain, 0.0, 1.5) * 0.15;
  color = mix(color, uPaper, 0.025 + (0.5 - centerTone) * 0.012);
  color = mix(color, uInk, inkAmount);

  float vignette = smoothstep(0.58, 1.18, length((vUv - 0.5) * vec2(uAspect * 0.72, 1.0)));
  color = mix(color, uInk, vignette * 0.035);

  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;
