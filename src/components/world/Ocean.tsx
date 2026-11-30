import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore } from '../../stores/useGameStore';
import { PLAYER_SHIP_ASSETS } from '../../config/assets';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { ALL_ISLAND_OBSTACLES } from '../../utils/oceanMath';

const VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform vec4 uIslands[32];
uniform vec3 uPlayerPos;
uniform float uPlayerHeading;
uniform vec2 uHullHalfExtents;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vShallow;
varying float vCrest;

float getShallow(vec2 xz) {
  float maxS = 0.0;
  for (int i = 0; i < 32; i++) {
    vec4 isl = uIslands[i];
    float dist = distance(xz, isl.xy);
    float outer = isl.z + (isl.w > 0.5 ? 52.0 : 34.0);
    if (dist < outer) {
      float t = 1.0 - max(0.0, (dist - isl.z) / (outer - isl.z));
      maxS = max(maxS, t);
    }
  }
  return maxS;
}

vec3 gerstnerWave(vec2 pos, vec2 dir, float steepness, float wavelength, float speed, float damping, inout vec3 tangent, inout vec3 binormal) {
  float k = 6.2831853 / wavelength;
  float c = sqrt(9.8 / k) * speed;
  vec2 d = normalize(dir);
  float f = k * (dot(d, pos) - c * uTime);
  float a = (steepness / k) * damping;

  float cosF = cos(f);
  float sinF = sin(f);

  tangent += vec3(
    -d.x * d.x * (steepness * damping * sinF),
    d.x * (steepness * damping * cosF),
    -d.x * d.y * (steepness * damping * sinF)
  );
  binormal += vec3(
    -d.x * d.y * (steepness * damping * sinF),
    d.y * (steepness * damping * cosF),
    -d.y * d.y * (steepness * damping * sinF)
  );

  return vec3(
    d.x * (a * cosF) * 0.45,
    a * sinF,
    d.y * (a * cosF) * 0.45
  );
}

void main() {
  vec4 worldInit = modelMatrix * vec4(position, 1.0);
  vec2 xz = worldInit.xz;
  float shallow = getShallow(xz);
  float damping = 1.0 - shallow * 0.52;

  vec3 tangent = vec3(1.0, 0.0, 0.0);
  vec3 binormal = vec3(0.0, 0.0, 1.0);
  vec3 offset = vec3(0.0);

  offset += gerstnerWave(xz, vec2(0.85, 0.52), 0.13, 42.0, 1.15, damping, tangent, binormal);
  offset += gerstnerWave(xz, vec2(-0.45, 0.89), 0.10, 26.0, 1.35, damping, tangent, binormal);
  offset += gerstnerWave(xz, vec2(0.96, -0.28), 0.07, 15.0, 1.65, damping, tangent, binormal);
  offset += gerstnerWave(xz, vec2(-0.78, -0.62), 0.05, 9.0, 2.0, damping, tangent, binormal);

  vec4 displaced = worldInit + vec4(offset, 0.0);

  // Depress water inside the player ship's hull footprint so waves never clip inside the deck
  vec2 rel = displaced.xz - uPlayerPos.xz;
  float sh = sin(uPlayerHeading);
  float ch = cos(uPlayerHeading);
  float localZ = rel.x * sh + rel.y * ch;
  float localX = rel.x * ch - rel.y * sh;
  vec2 normHull = vec2(localX / max(1.0, uHullHalfExtents.x), localZ / max(1.0, uHullHalfExtents.y));
  float hullMask = 1.0 - smoothstep(0.72, 1.05, length(normHull));
  if (hullMask > 0.0) {
    displaced.y = min(displaced.y, uPlayerPos.y - 0.65 * hullMask);
  }

  vWorldPos = displaced.xyz;
  vNormal = normalize(cross(binormal, tangent));
  vShallow = shallow;
  vCrest = clamp(offset.y * 0.65 + 0.35, 0.0, 1.0);

  gl_Position = projectionMatrix * viewMatrix * displaced;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform vec3 uPlayerPos;
uniform float uPlayerSpeed;
uniform vec4 uIslands[32];

varying vec3 vWorldPos;
varying vec3 vNormal;
varying float vShallow;
varying float vCrest;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);

  // Tropical water palette: deep cobalt -> Caribbean teal -> shallow turquoise reef
  vec3 deepColor = vec3(0.015, 0.095, 0.19);
  vec3 midColor = vec3(0.035, 0.28, 0.42);
  vec3 reefColor = vec3(0.07, 0.72, 0.68);

  vec3 baseWater = mix(deepColor, midColor, vCrest * 0.75);
  baseWater = mix(baseWater, reefColor, smoothstep(0.08, 0.88, vShallow));

  // Fresnel sky reflection
  float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
  vec3 skyReflect = vec3(0.45, 0.75, 0.92);
  vec3 color = mix(baseWater, skyReflect, fresnel * 0.48);

  // Sun specular sparkle
  float spec = pow(max(dot(N, H), 0.0), 96.0);
  color += vec3(1.0, 0.92, 0.72) * spec * 0.95;

  // Crest foam & shoreline reef foam
  float nFoam = hash21(floor(vWorldPos.xz * 0.9) + floor(uTime * 1.5) * 0.1);
  float crestFoam = smoothstep(0.78, 0.96, vCrest) * (0.35 + 0.35 * nFoam);
  float shoreFoam = smoothstep(0.66, 0.94, vShallow) * (0.45 + 0.4 * sin(uTime * 3.0 + vWorldPos.x * 0.3));
  color = mix(color, vec3(0.92, 0.98, 1.0), clamp(crestFoam + shoreFoam, 0.0, 0.85));

  // Player ship wake ring
  float pDist = distance(vWorldPos.xz, uPlayerPos.xz);
  if (pDist < 28.0 && uPlayerSpeed > 1.5) {
    float wakeWave = sin(pDist * 1.6 - uTime * 7.5);
    float wakeMask = (1.0 - pDist / 28.0) * smoothstep(0.55, 0.95, wakeWave) * clamp(uPlayerSpeed / 12.0, 0.0, 1.0);
    color = mix(color, vec3(0.85, 0.97, 1.0), wakeMask * 0.55);
  }

  // Horizon distance fog blend
  float camDist = distance(cameraPosition.xz, vWorldPos.xz);
  float fog = smoothstep(540.0, 1420.0, camDist);
  vec3 horizonColor = vec3(0.42, 0.68, 0.84);
  color = mix(color, horizonColor, fog);

  gl_FragColor = vec4(color, 1.0);
}
`;

export const Ocean: React.FC = () => {
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const meshRef = useRef<THREE.Mesh>(null);

  const segments = graphicsQuality === 'low' ? 56 : graphicsQuality === 'medium' ? 104 : 164;

  const islandsUniform = useMemo(() => {
    const arr: THREE.Vector4[] = [];
    for (let i = 0; i < 32; i++) {
      const isl = ALL_ISLAND_OBSTACLES[i];
      if (isl) {
        arr.push(new THREE.Vector4(isl.x, isl.z, isl.radius, isl.isPort ? 1 : 0));
      } else {
        arr.push(new THREE.Vector4(99999, 99999, 1, 0));
      }
    }
    return arr;
  }, []);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.55, 0.62, 0.48).normalize() },
      uPlayerPos: { value: new THREE.Vector3(0, 0, 105) },
      uPlayerHeading: { value: Math.PI },
      uHullHalfExtents: { value: new THREE.Vector2(2.6, 7.25) },
      uPlayerSpeed: { value: 0 },
      uIslands: { value: islandsUniform },
    }),
    [islandsUniform]
  );

  useFrame((state) => {
    uniforms.uTime.value = state.clock.elapsedTime;
    const gs = useGameStore.getState();
    const deck = PLAYER_SHIP_ASSETS[useProgressionStore.getState().currentShipTier].deck;
    uniforms.uPlayerPos.value.set(gs.playerPos[0], gs.playerPos[1], gs.playerPos[2]);
    uniforms.uPlayerHeading.value = gs.playerHeading;
    uniforms.uHullHalfExtents.value.set(deck.width * 0.5, deck.length * 0.5);
    uniforms.uPlayerSpeed.value = gs.playerSpeed;

    if (meshRef.current) {
      // Snap ocean grid around player in 10m steps to prevent vertex swimming
      const snap = 10;
      meshRef.current.position.x = Math.round(gs.playerPos[0] / snap) * snap;
      meshRef.current.position.z = Math.round(gs.playerPos[2] / snap) * snap;
    }
  });

  return (
    <mesh ref={meshRef} rotation={[-Math.PI / 2, 0, 0]} receiveShadow={false}>
      <planeGeometry args={[1800, 1800, segments, segments]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
      />
    </mesh>
  );
};
