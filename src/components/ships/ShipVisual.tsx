import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ENEMY_SHIP_ASSETS,
  PLAYER_SHIP_ASSETS,
  type EnemyFactionId,
  type ShipTierId,
} from '../../config/assets';
import { cloneStaticGLB, loadOptionalGLB } from '../../utils/glbLoader';

interface ShipVisualProps {
  tier: ShipTierId;
  faction?: 'player' | EnemyFactionId;
  sailState?: 0 | 1 | 2;
  sailHpPct?: number;
  rudderAngle?: number;
  crippled?: boolean;
  renderGLB?: boolean;
  firstPersonDeck?: boolean;
}

export const ShipVisual: React.FC<ShipVisualProps> = ({
  tier,
  faction = 'player',
  sailState = 2,
  sailHpPct = 1,
  rudderAngle = 0,
  crippled = false,
  renderGLB = true,
  firstPersonDeck = false,
}) => {
  const cfg = PLAYER_SHIP_ASSETS[tier];
  const modelPath =
    faction === 'player' ? cfg.modelPath : ENEMY_SHIP_ASSETS[faction].modelPath;

  const [glbScene, setGlbScene] = useState<THREE.Object3D | null>(null);
  const reefUniformsRef = useRef<{ value: number }[]>([]);
  const firstPersonRef = useRef(firstPersonDeck);
  firstPersonRef.current = firstPersonDeck;

  useEffect(() => {
    const val = firstPersonDeck ? 1.0 : 0.0;
    for (const u of reefUniformsRef.current) {
      u.value = val;
    }
  }, [firstPersonDeck]);

  useEffect(() => {
    if (!renderGLB) return;
    let cancelled = false;
    loadOptionalGLB(modelPath, undefined, 'high').then((res) => {
      if (cancelled || !res) return;
      const cloned = cloneStaticGLB(res.gltf.scene);

      if (faction === 'player') {
        cloned.updateMatrixWorld(true);
        const wrapperMat = new THREE.Matrix4().compose(
          new THREE.Vector3(0, cfg.waterlineYOffset, 0),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, cfg.rotationY, 0)),
          new THREE.Vector3(cfg.scale, cfg.scale, cfg.scale)
        );
        const uniformsList: { value: number }[] = [];
        const deckClearY = cfg.deck.quarterdeckY + 0.55;
        const reefTopY = cfg.deck.quarterdeckY + 6.5;

        cloned.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          const glbToShipMat = wrapperMat.clone().multiply(mesh.matrixWorld);
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          const clonedMats = mats.map((m) => {
            if (!m) return m;
            const cm = m.clone();
            const uReef = { value: firstPersonRef.current ? 1.0 : 0.0 };
            uniformsList.push(uReef);
            cm.customProgramCacheKey = () => 'player-ship-fp-reef';
            cm.onBeforeCompile = (shader) => {
              shader.uniforms.uFirstPersonReef = uReef;
              shader.uniforms.uDeckClearY = { value: deckClearY };
              shader.uniforms.uReefTopY = { value: reefTopY };
              shader.uniforms.uGlbToShipMatrix = { value: glbToShipMat };

              shader.vertexShader = shader.vertexShader
                .replace(
                  '#include <common>',
                  `#include <common>
                  uniform mat4 uGlbToShipMatrix;
                  varying vec3 vShipLocalPos;`
                )
                .replace(
                  '#include <begin_vertex>',
                  `#include <begin_vertex>
                  vShipLocalPos = (uGlbToShipMatrix * vec4(transformed, 1.0)).xyz;`
                );

              shader.fragmentShader = shader.fragmentShader
                .replace(
                  '#include <common>',
                  `#include <common>
                  uniform float uFirstPersonReef;
                  uniform float uDeckClearY;
                  uniform float uReefTopY;
                  varying vec3 vShipLocalPos;`
                )
                .replace(
                  '#include <clipping_planes_fragment>',
                  `#include <clipping_planes_fragment>
                  if (uFirstPersonReef > 0.5 && vShipLocalPos.y > uDeckClearY && vShipLocalPos.y < uReefTopY) {
                    bool isMainMast = abs(vShipLocalPos.x) < 0.25 && abs(vShipLocalPos.z) < 0.45;
                    if (!isMainMast) discard;
                  }`
                );
            };
            cm.needsUpdate = true;
            return cm;
          });
          mesh.material = Array.isArray(mesh.material) ? clonedMats : clonedMats[0];
        });

        reefUniformsRef.current = uniformsList;
      }

      setGlbScene(cloned);
    });
    return () => {
      cancelled = true;
    };
  }, [modelPath, renderGLB, faction, cfg.waterlineYOffset, cfg.rotationY, cfg.scale, cfg.deck.quarterdeckY]);

  if (glbScene && renderGLB) {
    if (faction === 'player') {
      return (
        <group
          position={[0, cfg.waterlineYOffset, 0]}
          rotation={[0, cfg.rotationY, 0]}
          scale={cfg.scale}
        >
          <primitive object={glbScene} />
        </group>
      );
    }
    const enemyCfg = ENEMY_SHIP_ASSETS[faction];
    const enemyScale = cfg.deck.length / enemyCfg.baseUnitLength;
    const enemyY = enemyCfg.waterlineFactor * enemyScale;
    return (
      <group
        position={[0, enemyY, 0]}
        rotation={[0, enemyCfg.rotationY, 0]}
        scale={enemyScale}
      >
        <primitive object={glbScene} />
      </group>
    );
  }

  const palette =
    faction === 'player'
      ? {
          hull: '#3B2314',
          deck: '#7A5230',
          trim: '#FFB000',
          sail: '#EFE8D8',
          flag: '#111111',
        }
      : {
          hull: ENEMY_SHIP_ASSETS[faction].hullColor,
          deck: '#74502E',
          trim: ENEMY_SHIP_ASSETS[faction].trimColor,
          sail: ENEMY_SHIP_ASSETS[faction].sailColor,
          flag: ENEMY_SHIP_ASSETS[faction].flagColor,
        };

  const { width, length, deckY, quarterdeckY, quarterdeckZStart, wheelOffset } = cfg.deck;
  const mastCount = tier === 'sloop' ? 1 : tier === 'brigantine' ? 2 : 3;
  const mastZPositions =
    mastCount === 1
      ? [0.6]
      : mastCount === 2
      ? [-1.6, 3.2]
      : [-3.5, 1.2, 6.0];
  const mastHeight = 7.5 + cfg.tier * 2.1;
  const sailScaleY = crippled ? 0.18 : sailState === 0 ? 0.22 : sailState === 1 ? 0.58 : 0.95;

  return (
    <group>
      {/* Lower Hull */}
      <mesh position={[0, deckY * 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[width, deckY, length * 0.82]} />
        <meshStandardMaterial color={palette.hull} roughness={0.85} />
      </mesh>

      {/* Tapered Bow */}
      <mesh
        position={[0, deckY * 0.55, length * 0.48]}
        rotation={[0, Math.PI / 4, 0]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width * 0.71, deckY * 0.95, width * 0.71]} />
        <meshStandardMaterial color={palette.hull} roughness={0.85} />
      </mesh>

      {/* Bowsprit */}
      <mesh
        position={[0, deckY + 0.55, length * 0.65]}
        rotation={[-Math.PI * 0.39, 0, 0]}
        castShadow
      >
        <cylinderGeometry args={[0.09, 0.18, 4.4 + cfg.tier * 0.6, 8]} />
        <meshStandardMaterial color="#4A2E1B" roughness={0.8} />
      </mesh>

      {/* Main Wooden Deck */}
      <mesh position={[0, deckY - 0.05, 0.4]} receiveShadow>
        <boxGeometry args={[width * 0.94, 0.14, length * 0.8]} />
        <meshStandardMaterial color={palette.deck} roughness={0.9} />
      </mesh>

      {/* Raised Stern Quarterdeck */}
      <mesh
        position={[0, (deckY + quarterdeckY) * 0.5, quarterdeckZStart - 1.5]}
        castShadow
        receiveShadow
      >
        <boxGeometry args={[width * 0.95, quarterdeckY - deckY + 0.1, length * 0.28]} />
        <meshStandardMaterial color={palette.hull} roughness={0.85} />
      </mesh>
      <mesh position={[0, quarterdeckY - 0.04, quarterdeckZStart - 1.5]} receiveShadow>
        <boxGeometry args={[width * 0.92, 0.12, length * 0.27]} />
        <meshStandardMaterial color={palette.deck} roughness={0.9} />
      </mesh>

      {/* Gold/Faction Trim Gunwales */}
      <mesh position={[-width * 0.48, deckY + 0.32, 0]} castShadow>
        <boxGeometry args={[0.18, 0.65, length * 0.8]} />
        <meshStandardMaterial color={palette.trim} roughness={0.6} metalness={0.3} />
      </mesh>
      <mesh position={[width * 0.48, deckY + 0.32, 0]} castShadow>
        <boxGeometry args={[0.18, 0.65, length * 0.8]} />
        <meshStandardMaterial color={palette.trim} roughness={0.6} metalness={0.3} />
      </mesh>

      {/* Ship Helm Wheel */}
      <group position={wheelOffset}>
        <mesh position={[0, 0.55, 0]} castShadow>
          <boxGeometry args={[0.25, 1.1, 0.25]} />
          <meshStandardMaterial color="#3B2314" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.95, 0.18]} rotation={[0, 0, rudderAngle * 2.2]}>
          <torusGeometry args={[0.42, 0.05, 8, 16]} />
          <meshStandardMaterial color="#FFB000" metalness={0.4} roughness={0.5} />
        </mesh>
      </group>

      {/* Broadside Cannons */}
      {cfg.portCannons.map((pos, i) => (
        <mesh
          key={`p-${i}`}
          position={[pos[0] + 0.25, pos[1], pos[2]]}
          rotation={[0, 0, Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.14, 0.2, 1.05, 8]} />
          <meshStandardMaterial color="#1F2429" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
      {cfg.starboardCannons.map((pos, i) => (
        <mesh
          key={`s-${i}`}
          position={[pos[0] - 0.25, pos[1], pos[2]]}
          rotation={[0, 0, -Math.PI / 2]}
          castShadow
        >
          <cylinderGeometry args={[0.14, 0.2, 1.05, 8]} />
          <meshStandardMaterial color="#1F2429" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}

      {/* Masts, Sails & Faction Flag */}
      {mastZPositions.map((mz, idx) => {
        const h = mastHeight - idx * 0.8;
        const sailW = width * (0.95 - idx * 0.1);
        return (
          <group key={idx} position={[0, deckY, mz]}>
            <mesh position={[0, h * 0.5, 0]} castShadow>
              <cylinderGeometry args={[0.14, 0.24, h, 8]} />
              <meshStandardMaterial color="#3E2718" roughness={0.85} />
            </mesh>
            {/* Yardarm */}
            <mesh position={[0, h * 0.72, 0.1]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.08, 0.08, sailW * 1.05, 6]} />
              <meshStandardMaterial color="#3E2718" roughness={0.85} />
            </mesh>
            {/* Dynamic Billowing Sail (reefed in first-person deck view) */}
            {!firstPersonDeck && (
              <mesh
                position={[0, h * 0.72 - (h * 0.45 * sailScaleY) * 0.5, 0.22]}
                scale={[1, sailScaleY, 1]}
                castShadow
              >
                <boxGeometry args={[sailW, h * 0.45, 0.12]} />
                <meshStandardMaterial
                  color={sailHpPct < 0.4 ? '#8A7E72' : palette.sail}
                  roughness={0.92}
                />
              </mesh>
            )}
            {/* Flag at mainmast peak */}
            {idx === 0 && (
              <mesh position={[0, h + 0.3, -0.55]}>
                <boxGeometry args={[0.06, 0.75, 1.25]} />
                <meshStandardMaterial color={palette.flag} roughness={0.7} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
};
