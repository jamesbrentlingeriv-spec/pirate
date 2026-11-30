import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PROP_ASSETS } from '../../config/assets';
import { useGameStore } from '../../stores/useGameStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { cloneStaticGLB, loadOptionalGLB } from '../../utils/glbLoader';
import { sampleOceanHeight } from '../../utils/oceanMath';
import { sfx } from '../../utils/soundEffects';

interface BarrelData {
  x: number;
  z: number;
  doubloons: number;
  scrap: number;
  cooldown: number;
}

export const SalvageBarrels: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const [barrelTemplate, setBarrelTemplate] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadOptionalGLB(PROP_ASSETS.barrels.modelPath).then((res) => {
      if (!cancelled && res) setBarrelTemplate(res.gltf.scene);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const barrels = useMemo<BarrelData[]>(() => {
    const list: BarrelData[] = [];
    for (let i = 0; i < 65; i++) {
      const angle = (i / 65) * Math.PI * 2 + (i % 3) * 0.14;
      const dist = 105 + ((i * 113) % 820);
      list.push({
        x: Math.cos(angle) * dist,
        z: Math.sin(angle) * dist - 80,
        doubloons: 25 + (i % 4) * 15,
        scrap: 4 + (i % 5) * 2,
        cooldown: 0,
      });
    }
    return list;
  }, []);

  const barrelClones = useMemo(() => {
    if (!barrelTemplate) return null;
    return barrels.map(() => cloneStaticGLB(barrelTemplate));
  }, [barrelTemplate, barrels]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const gs = useGameStore.getState();
    const [px, , pz] = gs.playerPos;

    if (!groupRef.current) return;
    const children = groupRef.current.children as THREE.Object3D[];

    for (let i = 0; i < barrels.length; i++) {
      const b = barrels[i];
      const obj = children[i];
      if (!obj) continue;

      if (b.cooldown > 0) {
        b.cooldown -= dt;
        obj.visible = false;
        continue;
      }

      obj.visible = true;
      const waveY = sampleOceanHeight(b.x, b.z, t);
      obj.position.set(b.x, waveY + 0.05, b.z);
      obj.rotation.z = Math.sin(t * 2 + i) * 0.16;
      obj.rotation.y += dt * 0.35;

      if (gs.playMode === 'helm') {
        const d2 = (px - b.x) * (px - b.x) + (pz - b.z) * (pz - b.z);
        if (d2 < 36) {
          b.cooldown = 45;
          useProgressionStore.getState().addLoot(b.doubloons, b.scrap, 0);
          sfx.lootChime();
          gs.pushNotification(`Salvaged +${b.doubloons}g & +${b.scrap} Scrap`, 'phosphor');
        }
      }
    }
  });

  return (
    <group ref={groupRef}>
      {barrels.map((_, i) =>
        barrelClones ? (
          <group key={i} scale={PROP_ASSETS.barrels.scale * 0.72}>
            <primitive object={barrelClones[i]} />
          </group>
        ) : (
          <mesh key={i} castShadow>
            <cylinderGeometry args={[0.55, 0.55, 1.1, 10]} />
            <meshStandardMaterial color="#8B5A2B" roughness={0.85} />
          </mesh>
        )
      )}
    </group>
  );
};
