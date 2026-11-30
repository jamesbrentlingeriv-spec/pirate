import { PORTS, SCATTERED_ISLANDS } from '../config/world';

export interface GerstnerWaveParams {
  dx: number;
  dz: number;
  steepness: number;
  wavelength: number;
  speed: number;
}

// 4 Gerstner waves shared verbatim in CPU math & Ocean GLSL shader
export const GERSTNER_WAVES: GerstnerWaveParams[] = [
  { dx: 0.85, dz: 0.52, steepness: 0.13, wavelength: 42.0, speed: 1.15 },
  { dx: -0.45, dz: 0.89, steepness: 0.10, wavelength: 26.0, speed: 1.35 },
  { dx: 0.96, dz: -0.28, steepness: 0.07, wavelength: 15.0, speed: 1.65 },
  { dx: -0.78, dz: -0.62, steepness: 0.05, wavelength: 9.0, speed: 2.0 },
];

export interface IslandObstacle {
  x: number;
  z: number;
  radius: number;
  isPort: boolean;
}

export const ALL_ISLAND_OBSTACLES: IslandObstacle[] = [
  ...PORTS.map((p) => ({
    x: p.position[0],
    z: p.position[1],
    radius: p.islandRadius,
    isPort: true,
  })),
  ...SCATTERED_ISLANDS.map((i) => ({
    x: i.position[0],
    z: i.position[1],
    radius: i.radius,
    isPort: false,
  })),
];

/**
 * Returns 0 in deep ocean, rising to 1 in shallow turquoise reefs and calm port harbors.
 */
export function getBathymetryFactor(x: number, z: number): number {
  let maxShallow = 0;
  for (let i = 0; i < ALL_ISLAND_OBSTACLES.length; i++) {
    const isl = ALL_ISLAND_OBSTACLES[i];
    const dx = x - isl.x;
    const dz = z - isl.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const shelfOuter = isl.radius + (isl.isPort ? 52 : 34);
    if (dist < shelfOuter) {
      const t = 1 - Math.max(0, (dist - isl.radius) / (shelfOuter - isl.radius));
      if (t > maxShallow) maxShallow = t;
    }
  }
  return maxShallow;
}

export function sampleOceanHeight(x: number, z: number, time: number): number {
  const shallow = getBathymetryFactor(x, z);
  const damping = 1.0 - shallow * 0.52;

  let y = 0;
  for (let i = 0; i < GERSTNER_WAVES.length; i++) {
    const w = GERSTNER_WAVES[i];
    const len = Math.hypot(w.dx, w.dz) || 1;
    const nx = w.dx / len;
    const nz = w.dz / len;
    const k = (Math.PI * 2) / w.wavelength;
    const c = Math.sqrt(9.8 / k) * w.speed;
    const a = (w.steepness / k) * damping;
    const f = k * (nx * x + nz * z - c * time);
    y += a * Math.sin(f);
  }
  return y;
}

export function sampleShipBuoyancy(
  x: number,
  z: number,
  heading: number,
  length: number,
  width: number,
  time: number
): { y: number; pitch: number; roll: number } {
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);
  const halfL = length * 0.36;
  const halfW = width * 0.38;

  const hCenter = sampleOceanHeight(x, z, time);
  const hBow = sampleOceanHeight(x + sinH * halfL, z + cosH * halfL, time);
  const hStern = sampleOceanHeight(x - sinH * halfL, z - cosH * halfL, time);
  const hStarboard = sampleOceanHeight(x - cosH * halfW, z + sinH * halfW, time);
  const hPort = sampleOceanHeight(x + cosH * halfW, z - sinH * halfW, time);

  const avg = (hCenter + hBow + hStern + hStarboard + hPort) * 0.2;
  const crest = Math.max(hCenter, (hBow + hStern) * 0.5, (hPort + hStarboard) * 0.5);
  const y = crest * 0.7 + avg * 0.3 + 0.28;

  const rawPitch = Math.atan2(hStern - hBow, halfL * 2) * 0.5;
  const rawRoll = Math.atan2(hPort - hStarboard, halfW * 2) * 0.45;
  const pitch = Math.max(-0.1, Math.min(0.1, rawPitch));
  const roll = Math.max(-0.1, Math.min(0.1, rawRoll));

  return { y, pitch, roll };
}
