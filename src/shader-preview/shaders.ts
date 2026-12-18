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
  for (int i = 0; i < 5; i++) {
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

export const skyVertexShader = /* glsl */ `
varying vec3 vWorldDirection;

void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldDirection = normalize(world.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const skyFragmentShader = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDirection;
uniform vec3 uSkyTop;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGlow;
uniform vec3 uSunDisc;
uniform vec3 uFog;
varying vec3 vWorldDirection;

${NOISE_GLSL}

void main() {
  vec3 direction = normalize(vWorldDirection);
  float height = clamp(direction.y, 0.0, 1.0);
  vec3 color = mix(uSkyHorizon, uSkyTop, pow(height, 0.34));

  float sunAmount = max(dot(direction, normalize(uSunDirection)), 0.0);
  color += uSkyGlow * pow(sunAmount, 7.0) * 0.24;
  color += uSkyGlow * pow(sunAmount, 46.0) * 0.16;

  float disc = smoothstep(0.9988, 0.99955, sunAmount);
  color = mix(color, uSunDisc * 1.5, disc);

  float horizonHaze = exp(-abs(direction.y) * 18.0);
  color = mix(color, uSkyHorizon, horizonHaze * 0.18);

  float wash = fbm(vec2(atan(direction.z, direction.x) * 1.7 + uTime * 0.002, direction.y * 5.2 + 2.0));
  color += (wash - 0.5) * 0.035;

  color = mix(color, uFog, smoothstep(0.0, 0.22, -direction.y) * 0.55);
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
  float drift = uTime * (0.010 + uWind * 0.017) * (0.6 + uSeed * 0.4);
  float body = fbm(vec2(vUv.x * 2.8 + uSeed * 11.0 + drift, vUv.y * 2.3 + uSeed * 4.7));
  float detail = fbm(vec2(vUv.x * 5.6 - uSeed * 2.0 + drift * 1.7, vUv.y * 4.9 + uSeed * 8.1));

  vec2 q = vUv - vec2(0.5, 0.45);
  q.x *= 1.7;
  q.y *= 2.5;
  float dome = 1.0 - length(q);
  float density = dome + (body - 0.5) * 0.86 + (detail - 0.5) * 0.18;
  float alpha = smoothstep(0.0, 0.24, density);

  alpha *= smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  alpha *= smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
  alpha *= uOpacity * clamp(uCloudAmount, 0.0, 1.6);

  float light = smoothstep(0.32, 0.86, clamp(vUv.y * 0.86 + (detail - 0.5) * 0.58 + dome * 0.22, 0.0, 1.0));
  vec3 color = mix(uCloudShadow, uCloudLight, light);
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
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const groundFragmentShader = /* glsl */ `
uniform vec3 uGroundEarth;
uniform vec3 uGroundMoss;
uniform vec3 uGroundStone;
uniform vec3 uGroundInk;
uniform vec3 uSunLight;
uniform vec3 uSunDirection;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;

${NOISE_GLSL}

void main() {
  vec2 p = vWorldPos.xz;
  float broad = fbm(p * 0.18 + 2.0);
  float fine = fbm(p * 0.92 + 11.0);
  float fleck = valueNoise(p * 5.0 + 3.0);

  vec3 color = mix(uGroundEarth, uGroundMoss, smoothstep(0.36, 0.64, broad + (fine - 0.5) * 0.24));
  float stoneMix = smoothstep(0.58, 0.74, fbm(p * 0.42 + 13.0) + (fine - 0.5) * 0.22);
  color = mix(color, uGroundStone, stoneMix * 0.7);
  float inkPatch = smoothstep(0.62, 0.84, fbm(p * 0.76 + 31.0));
  color = mix(color, uGroundInk, inkPatch * 0.2);
  color = mix(color, uGroundInk, smoothstep(0.82, 0.96, fleck) * 0.08);

  vec3 normal = normalize(vWorldNormal);
  float ndl = dot(normal, normalize(uSunDirection));
  float toon = smoothstep(-0.04, 0.25, ndl) * 0.26
    + smoothstep(0.38, 0.55, ndl) * 0.16
    + smoothstep(0.72, 0.88, ndl) * 0.12;
  color *= 0.62 + toon;
  color += uSunLight * toon * 0.055;

  float contour = abs(fract(vWorldPos.y * 0.95 + broad * 0.22) - 0.5);
  float contourLine = (1.0 - smoothstep(0.0, 0.07, contour))
    * smoothstep(0.05, 0.25, vWorldPos.y)
    * (1.0 - smoothstep(0.45, 0.7, fine));
  color = mix(color, uGroundInk, contourLine * 0.09);

  float distanceToCamera = distance(cameraPosition, vWorldPos);
  color = mix(color, uFog, smoothstep(uFogNear, uFogFar, distanceToCamera));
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
uniform vec3 uWaterDeep;
uniform vec3 uWaterShallow;
uniform vec3 uWaterFoam;
uniform vec3 uWaterSparkle;
uniform vec3 uSunDirection;
uniform vec3 uSunLight;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorldPos;

${NOISE_GLSL}

float waveHeight(vec2 p) {
  float t = uTime * (0.5 + 0.35 * uWave);
  return sin(p.x * 0.82 + t) * 0.32
    + sin(p.y * 1.18 - t * 0.82 + p.x * 0.22) * 0.24
    + (fbm(p * 0.6 + vec2(t * 0.12, -t * 0.09)) - 0.5) * 0.9;
}

void main() {
  vec2 p = vWorldPos.xz;
  float t = uTime * (0.42 + 0.3 * uWave);
  float stepSize = 0.08;
  float height = waveHeight(p);
  vec2 gradient = vec2(
    waveHeight(p + vec2(stepSize, 0.0)) - height,
    waveHeight(p + vec2(0.0, stepSize)) - height
  ) / stepSize;
  float strength = 0.14 + 0.22 * uWave;
  vec3 normal = normalize(vec3(-gradient.x * strength, 1.0, -gradient.y * strength));

  vec3 viewDirection = normalize(cameraPosition - vWorldPos);
  float facing = clamp(dot(normal, viewDirection), 0.0, 1.0);
  float fresnel = pow(1.0 - facing, 3.0);
  float washTone = fbm(p * 0.36 + vec2(t * 0.04, -t * 0.03));
  float shallow = clamp(fresnel * 0.58 + height * 0.08 + washTone * 0.3 + 0.16, 0.0, 1.0);
  vec3 color = mix(uWaterDeep, uWaterShallow, shallow);

  float streak = smoothstep(0.55, 0.82, fbm(p * 0.3 + vec2(t * 0.05, -t * 0.04)) + 0.1);
  color = mix(color, uWaterDeep * 0.84, streak * 0.28);

  vec3 sunDirection = normalize(uSunDirection);
  vec3 halfVector = normalize(viewDirection + sunDirection);
  float glint = pow(max(dot(normal, halfVector), 0.0), 220.0);
  float sheen = pow(max(dot(normal, halfVector), 0.0), 24.0) * 0.16;
  color += uWaterSparkle * glint * (0.55 + 0.18 * uWave);
  color += uSunLight * sheen * (0.22 + 0.12 * uWave);

  float ripple = smoothstep(0.74, 0.9, valueNoise(p * 2.6 + vec2(t * 0.22, -t * 0.16)));
  color = mix(color, uWaterFoam, ripple * 0.06);

  float shoreline = length(vec2(p.x / 8.35, (p.y + 0.7) / 5.65));
  float foamBand = smoothstep(0.865, 0.895, shoreline) * (1.0 - smoothstep(0.918, 0.946, shoreline));
  color = mix(color, uWaterFoam, foamBand * 0.2);

  float distanceToCamera = distance(cameraPosition, vWorldPos);
  color = mix(color, uFog, smoothstep(uFogNear, uFogFar, distanceToCamera));
  float alpha = mix(0.9, 0.985, fresnel);
  gl_FragColor = vec4(color, alpha);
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
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vFlex = aFlex;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const foliageFragmentShader = /* glsl */ `
uniform vec3 uFoliageLight;
uniform vec3 uFoliageDark;
uniform vec3 uSunLight;
uniform vec3 uSunDirection;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFlex;

void main() {
  float ndl = abs(dot(normalize(vWorldNormal), normalize(uSunDirection)));
  float toon = smoothstep(0.06, 0.28, ndl) * 0.3 + smoothstep(0.48, 0.72, ndl) * 0.3;
  float shade = clamp(toon + vFlex * 0.25, 0.0, 1.0);
  vec3 color = mix(uFoliageDark, uFoliageLight, shade);
  color *= 0.82 + toon * 0.24;
  color += uSunLight * toon * 0.07;

  float distanceToCamera = distance(cameraPosition, vWorldPos);
  color = mix(color, uFog, smoothstep(uFogNear, uFogFar, distanceToCamera));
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
  vWorldNormal = normalize(mat3(modelMatrix) * normal);
  vFlex = aFlex;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const stalkFragmentShader = /* glsl */ `
uniform vec3 uStemColor;
uniform vec3 uSunLight;
uniform vec3 uSunDirection;
uniform vec3 uFog;
uniform float uFogNear;
uniform float uFogFar;
varying vec3 vWorldPos;
varying vec3 vWorldNormal;
varying float vFlex;

void main() {
  float ndl = abs(dot(normalize(vWorldNormal), normalize(uSunDirection)));
  float toon = smoothstep(0.04, 0.24, ndl) * 0.26 + smoothstep(0.48, 0.7, ndl) * 0.26;
  vec3 color = uStemColor * mix(0.66, 1.02, vFlex);
  color *= 0.68 + toon;
  color += uSunLight * toon * 0.055;

  float phase = fract(vWorldPos.y * 1.25);
  float node = min(phase, 1.0 - phase);
  color *= 1.0 - (1.0 - smoothstep(0.0, 0.035, node)) * 0.34;

  float distanceToCamera = distance(cameraPosition, vWorldPos);
  color = mix(color, uFog, smoothstep(uFogNear, uFogFar, distanceToCamera));
  gl_FragColor = vec4(color, 1.0);
  ${OUTPUT_GLSL}
}
`;
