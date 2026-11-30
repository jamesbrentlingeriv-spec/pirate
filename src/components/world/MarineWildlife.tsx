import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { ANIMAL_ASSETS, type AnimalAssetId } from '../../config/assets';
import { useGameStore } from '../../stores/useGameStore';
import { cloneGLBScene, loadOptionalGLB } from '../../utils/glbLoader';
import { sampleOceanHeight } from '../../utils/oceanMath';

interface AnimalInstanceSpec {
  id: string;
  species: AnimalAssetId;
  centerX: number;
  centerZ: number;
  orbitRadius: number;
  phase: number;
  speedMul: number;
  direction: 1 | -1;
}

const WILDLIFE_SPAWNS: AnimalInstanceSpec[] = [
  // 8 Loggerhead Sea Turtles near harbors & shallow coves
  { id: 'turtle-1', species: 'sea_turtle', centerX: -28, centerZ: 92, orbitRadius: 22, phase: 0.2, speedMul: 0.9, direction: 1 },
  { id: 'turtle-2', species: 'sea_turtle', centerX: 40, centerZ: 85, orbitRadius: 26, phase: 1.9, speedMul: 1.0, direction: -1 },
  { id: 'turtle-3', species: 'sea_turtle', centerX: -150, centerZ: 185, orbitRadius: 34, phase: 0.7, speedMul: 0.95, direction: 1 },
  { id: 'turtle-4', species: 'sea_turtle', centerX: 165, centerZ: 175, orbitRadius: 32, phase: 2.2, speedMul: 0.92, direction: -1 },
  { id: 'turtle-5', species: 'sea_turtle', centerX: -510, centerZ: -340, orbitRadius: 28, phase: 2.4, speedMul: 1.05, direction: 1 },
  { id: 'turtle-6', species: 'sea_turtle', centerX: 575, centerZ: -395, orbitRadius: 30, phase: 4.1, speedMul: 0.85, direction: -1 },
  { id: 'turtle-7', species: 'sea_turtle', centerX: -125, centerZ: 315, orbitRadius: 28, phase: 1.3, speedMul: 1.0, direction: 1 },
  { id: 'turtle-8', species: 'sea_turtle', centerX: 145, centerZ: 320, orbitRadius: 30, phase: 3.5, speedMul: 0.9, direction: -1 },

  // 8 Reef/Tiger Sharks patrolling mid-waters
  { id: 'rshark-1', species: 'swimming_shark', centerX: -95, centerZ: 135, orbitRadius: 42, phase: 0.5, speedMul: 1.0, direction: 1 },
  { id: 'rshark-2', species: 'swimming_shark', centerX: 120, centerZ: 120, orbitRadius: 48, phase: 2.1, speedMul: 1.1, direction: -1 },
  { id: 'rshark-3', species: 'swimming_shark', centerX: -240, centerZ: -80, orbitRadius: 55, phase: 3.3, speedMul: 0.95, direction: 1 },
  { id: 'rshark-4', species: 'swimming_shark', centerX: 250, centerZ: -120, orbitRadius: 50, phase: 1.2, speedMul: 1.05, direction: 1 },
  { id: 'rshark-5', species: 'swimming_shark', centerX: 20, centerZ: -280, orbitRadius: 65, phase: 4.8, speedMul: 1.0, direction: -1 },
  { id: 'rshark-6', species: 'swimming_shark', centerX: -340, centerZ: 280, orbitRadius: 52, phase: 2.6, speedMul: 1.05, direction: -1 },
  { id: 'rshark-7', species: 'swimming_shark', centerX: 355, centerZ: 260, orbitRadius: 54, phase: 0.8, speedMul: 0.98, direction: 1 },
  { id: 'rshark-8', species: 'swimming_shark', centerX: -20, centerZ: 350, orbitRadius: 46, phase: 4.0, speedMul: 1.02, direction: 1 },

  // 7 Great White Sharks in deeper waters
  { id: 'gwshark-1', species: 'great_white_shark', centerX: -120, centerZ: 260, orbitRadius: 58, phase: 0.9, speedMul: 1.0, direction: 1 },
  { id: 'gwshark-2', species: 'great_white_shark', centerX: 190, centerZ: -240, orbitRadius: 68, phase: 2.8, speedMul: 0.9, direction: -1 },
  { id: 'gwshark-3', species: 'great_white_shark', centerX: -410, centerZ: -260, orbitRadius: 72, phase: 4.2, speedMul: 1.05, direction: 1 },
  { id: 'gwshark-4', species: 'great_white_shark', centerX: 430, centerZ: -360, orbitRadius: 64, phase: 1.6, speedMul: 0.95, direction: -1 },
  { id: 'gwshark-5', species: 'great_white_shark', centerX: -540, centerZ: 120, orbitRadius: 74, phase: 3.1, speedMul: 1.0, direction: 1 },
  { id: 'gwshark-6', species: 'great_white_shark', centerX: 550, centerZ: 90, orbitRadius: 70, phase: 5.0, speedMul: 0.92, direction: -1 },
  { id: 'gwshark-7', species: 'great_white_shark', centerX: 40, centerZ: -560, orbitRadius: 80, phase: 2.0, speedMul: 1.0, direction: 1 },

  // 5 Giant Sperm Whales cruising grand ocean arcs
  { id: 'swhale-1', species: 'sperm_whale', centerX: -90, centerZ: 220, orbitRadius: 95, phase: 0.4, speedMul: 1.0, direction: 1 },
  { id: 'swhale-2', species: 'sperm_whale', centerX: 160, centerZ: -380, orbitRadius: 120, phase: 3.1, speedMul: 0.92, direction: -1 },
  { id: 'swhale-3', species: 'sperm_whale', centerX: -380, centerZ: 210, orbitRadius: 105, phase: 1.8, speedMul: 0.96, direction: 1 },
  { id: 'swhale-4', species: 'sperm_whale', centerX: 420, centerZ: -140, orbitRadius: 115, phase: 4.5, speedMul: 0.9, direction: -1 },
  { id: 'swhale-5', species: 'sperm_whale', centerX: 0, centerZ: 480, orbitRadius: 110, phase: 2.3, speedMul: 1.0, direction: 1 },

  // 4 Humpback Whales breaching & spouting
  { id: 'hwhale-1', species: 'humpback_whale', centerX: 130, centerZ: 170, orbitRadius: 85, phase: 1.7, speedMul: 1.0, direction: -1 },
  { id: 'hwhale-2', species: 'humpback_whale', centerX: -280, centerZ: -320, orbitRadius: 110, phase: 4.4, speedMul: 0.95, direction: 1 },
  { id: 'hwhale-3', species: 'humpback_whale', centerX: -210, centerZ: 420, orbitRadius: 95, phase: 0.9, speedMul: 1.02, direction: 1 },
  { id: 'hwhale-4', species: 'humpback_whale', centerX: 310, centerZ: 390, orbitRadius: 100, phase: 3.2, speedMul: 0.94, direction: -1 },
];

interface LoadedAnimalTemplate {
  scene: THREE.Object3D;
  clip: THREE.AnimationClip | null;
}

const AnimalInstance: React.FC<{
  spec: AnimalInstanceSpec;
  template: LoadedAnimalTemplate;
}> = ({ spec, template }) => {
  const cfg = ANIMAL_ASSETS[spec.species];
  const groupRef = useRef<THREE.Group>(null);
  const spoutRef = useRef<THREE.Mesh>(null);
  const angleRef = useRef(spec.phase);

  const { cloned, mixer } = useMemo(() => {
    const c = cloneGLBScene(template.scene);
    const m = new THREE.AnimationMixer(c);
    if (template.clip) {
      const act = m.clipAction(template.clip);
      act.play();
    }
    return { cloned: c, mixer: m };
  }, [template]);

  const isWhale = spec.species === 'sperm_whale' || spec.species === 'humpback_whale';

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const gs = useGameStore.getState();
    const [px, , pz] = gs.playerPos;

    const angularVel = ((cfg.swimSpeed * spec.speedMul) / spec.orbitRadius) * spec.direction;
    angleRef.current += angularVel * dt;

    const x = spec.centerX + Math.cos(angleRef.current) * spec.orbitRadius;
    const z = spec.centerZ + Math.sin(angleRef.current) * spec.orbitRadius;
    const dist = Math.hypot(x - px, z - pz);

    if (!groupRef.current) return;
    if (dist > 440) {
      groupRef.current.visible = false;
      return;
    }

    groupRef.current.visible = true;
    mixer.update(dt);

    const waveY = sampleOceanHeight(x, z, t);
    const breachWave = isWhale ? Math.sin(t * 0.55 + spec.phase) * 0.65 : 0;
    const heading =
      Math.atan2(
        -Math.sin(angleRef.current) * spec.direction,
        Math.cos(angleRef.current) * spec.direction
      ) + cfg.rotationY;

    groupRef.current.position.set(x, waveY + cfg.yOffset + breachWave, z);
    groupRef.current.rotation.set(
      isWhale ? Math.cos(t * 0.55 + spec.phase) * 0.08 : 0,
      heading,
      0
    );

    if (spoutRef.current && isWhale) {
      const spoutCycle = (t * 0.35 + spec.phase) % 1;
      const active = spoutCycle < 0.28;
      spoutRef.current.visible = active;
      if (active) {
        const s = spoutCycle / 0.28;
        spoutRef.current.position.y = 2.8 + s * 4.5;
        spoutRef.current.scale.set(0.6 + s * 1.4, 1.0 + s * 2.5, 0.6 + s * 1.4);
      }
    }
  });

  return (
    <group ref={groupRef}>
      <group scale={cfg.scale}>
        <primitive object={cloned} />
      </group>
      {isWhale && (
        <mesh ref={spoutRef} visible={false} position={[0, 3.0, 1.5]}>
          <coneGeometry args={[0.7, 2.2, 8]} />
          <meshBasicMaterial color="#E0F7FF" transparent opacity={0.55} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};

export const MarineWildlife: React.FC = () => {
  const [templates, setTemplates] = useState<Partial<Record<AnimalAssetId, LoadedAnimalTemplate>>>(
    {}
  );

  useEffect(() => {
    let cancelled = false;
    (Object.keys(ANIMAL_ASSETS) as AnimalAssetId[]).forEach((species) => {
      const cfg = ANIMAL_ASSETS[species];
      loadOptionalGLB(cfg.modelPath).then((res) => {
        if (cancelled || !res) return;
        const clip =
          res.clips.find((c) => c.name === cfg.preferredClip) ?? res.clips[0] ?? null;
        setTemplates((prev) => ({
          ...prev,
          [species]: { scene: res.gltf.scene, clip },
        }));
      });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <group>
      {WILDLIFE_SPAWNS.map((spec) => {
        const tpl = templates[spec.species];
        if (!tpl) return null;
        return <AnimalInstance key={spec.id} spec={spec} template={tpl} />;
      })}
    </group>
  );
};
