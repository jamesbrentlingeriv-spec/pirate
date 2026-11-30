import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  BUILDING_ASSETS,
  type AnyCharacterId,
  type SemanticAnimKey,
} from '../../config/assets';
import { SCATTERED_ISLANDS } from '../../config/world';
import { useGameStore } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import {
  cloneStaticGLB,
  hideEmbeddedEnvironmentNodes,
  loadOptionalGLB,
} from '../../utils/glbLoader';
import { sfx } from '../../utils/soundEffects';
import { CharacterModel } from '../characters/CharacterModel';
import { PropGLB } from './PropGLB';
import { SkyAndLighting } from './SkyAndLighting';

export interface IslandLootItem {
  id: string;
  kind: 'chest' | 'crate';
  pos: [number, number, number];
  looted: boolean;
  doubloons: number;
  scrap: number;
  cargo: number;
}

export interface IslandDefenderItem {
  id: string;
  name: string;
  charId: AnyCharacterId;
  pos: [number, number, number];
  hp: number;
  maxHp: number;
  dead: boolean;
}

export interface IslandRuntimeData {
  spawnPos: [number, number, number];
  boatPos: [number, number, number];
  merchantPos: [number, number, number] | null;
  loot: IslandLootItem[];
  defenders: IslandDefenderItem[];
  apronRadius: number;
}

// Shared imperative bridge between IslandExplorationScene and PlayerCharacter
let activeIslandRuntime: IslandRuntimeData | null = null;
let activeWalkableMeshes: THREE.Mesh[] = [];
let activeApronRadius = 52;
let onIslandStateChange: (() => void) | null = null;

const FOLIAGE_OR_DECOR_RE =
  /leaf|leaves|palm|foliage|tree|bush|fern|vine|rope|flag|banner|sail|lantern|sky|water|ocean/i;

const _raycaster = new THREE.Raycaster();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3(0, -1, 0);
const _normalMatrix = new THREE.Matrix3();
const _worldNormal = new THREE.Vector3();

export function getIslandRuntime(): IslandRuntimeData | null {
  return activeIslandRuntime;
}

export function getIslandMaxRadius(): number {
  return activeApronRadius * 1.04;
}

function getBeachApronHeight(x: number, z: number, apronRadius: number): number {
  const r = Math.hypot(x, z);
  const inner = apronRadius * 0.82;
  const outer = apronRadius * 1.08;
  if (r <= inner) return 0.18;
  if (r >= outer) return -0.45;
  const t = THREE.MathUtils.smoothstep(r, inner, outer);
  return THREE.MathUtils.lerp(0.18, -0.45, t);
}

function raycastWalkableHit(
  meshes: THREE.Mesh[],
  x: number,
  z: number,
  startY: number,
  minNormalY: number
): { y: number; normalY: number } | null {
  if (meshes.length === 0) return null;
  _rayOrigin.set(x, startY, z);
  _raycaster.set(_rayOrigin, _rayDir);
  const hits = _raycaster.intersectObjects(meshes, false);
  for (const hit of hits) {
    if (!hit.face) continue;
    _normalMatrix.getNormalMatrix(hit.object.matrixWorld);
    _worldNormal.copy(hit.face.normal).applyMatrix3(_normalMatrix).normalize();
    if (_worldNormal.y >= minNormalY) {
      return { y: hit.point.y, normalY: _worldNormal.y };
    }
  }
  return null;
}

/**
 * Samples the walkable island ground height at (x, z), seamlessly blending the
 * sandy beach apron with upward-facing GLB terrain/courtyard/stair meshes.
 */
export function sampleIslandGroundY(x: number, z: number, refY?: number): number {
  const apronY = getBeachApronHeight(x, z, activeApronRadius);
  const startY = refY !== undefined ? refY + 2.4 : 160;
  const hit = raycastWalkableHit(activeWalkableMeshes, x, z, startY, 0.42);
  if (hit) {
    return Math.max(apronY, hit.y);
  }
  return apronY;
}

function findWalkableSpot(
  meshes: THREE.Mesh[],
  apronRadius: number,
  prefX: number,
  prefZ: number,
  minY = 0.05,
  maxY = 7.5
): [number, number, number] {
  const radii = [0, 2.5, 5, 8, 12, 16];
  for (const rad of radii) {
    const steps = rad === 0 ? 1 : 8;
    for (let s = 0; s < steps; s++) {
      const ang = (s / steps) * Math.PI * 2;
      const x = prefX + Math.cos(ang) * rad;
      const z = prefZ + Math.sin(ang) * rad;
      const hit = raycastWalkableHit(meshes, x, z, 160, 0.62);
      if (hit && hit.y >= minY && hit.y <= maxY) {
        return [x, hit.y, z];
      }
    }
  }
  const fallbackY = Math.max(getBeachApronHeight(prefX, prefZ, apronRadius), 0.18);
  return [prefX, fallbackY, prefZ];
}

export function lootIslandNode(lootId: string) {
  if (!activeIslandRuntime) return;
  const node = activeIslandRuntime.loot.find((l) => l.id === lootId);
  if (!node || node.looted) return;
  node.looted = true;
  useProgressionStore.getState().addLoot(node.doubloons, node.scrap, node.cargo);
  sfx.lootChime();
  useGameStore
    .getState()
    .pushNotification(
      `Found +${node.doubloons}g, +${node.scrap} Scrap, +${node.cargo} Cargo!`,
      'amber'
    );
  onIslandStateChange?.();
}

export function damageIslandDefender(defenderId: string, amount: number): boolean {
  if (!activeIslandRuntime) return false;
  const def = activeIslandRuntime.defenders.find((d) => d.id === defenderId);
  if (!def || def.dead) return false;
  def.hp = Math.max(0, def.hp - amount);
  if (def.hp <= 0) {
    def.dead = true;
    sfx.deathCry();
    useProgressionStore.getState().addLoot(35, 4, 0);
    useGameStore.getState().pushNotification(`Defeated ${def.name}! +35g`, 'phosphor');
  }
  onIslandStateChange?.();
  return def.dead;
}

export const IslandExplorationScene: React.FC<{
  onSpawnReady: (pos: [number, number, number]) => void;
}> = ({ onSpawnReady }) => {
  const activeIslandId = useGameStore((s) => s.activeIslandId);
  const island = SCATTERED_ISLANDS.find((i) => i.id === activeIslandId) ?? SCATTERED_ISLANDS[0];
  const cfg = BUILDING_ASSETS[island.sceneAssetId];
  const exploreScale = cfg.exploreScale ?? cfg.scale;

  const [preparedGroup, setPreparedGroup] = useState<THREE.Group | null>(null);
  const [runtime, setRuntime] = useState<IslandRuntimeData | null>(null);
  const [, setVersion] = useState(0);
  const [boatHover, setBoatHover] = useState(false);

  const defenderGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const attackCooldowns = useRef<number[]>([]);
  const [defenderAnims, setDefenderAnims] = useState<Record<string, SemanticAnimKey>>({});

  useEffect(() => {
    onIslandStateChange = () => {
      setVersion((v) => v + 1);
      if (activeIslandRuntime) {
        useGameStore.getState().setIslandSummary(
          activeIslandRuntime.loot.filter((l) => !l.looted).length,
          activeIslandRuntime.defenders.filter((d) => !d.dead).length
        );
      }
    };
    return () => {
      onIslandStateChange = null;
      activeIslandRuntime = null;
      activeWalkableMeshes = [];
      activeApronRadius = 52;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    setPreparedGroup(null);
    setRuntime(null);
    activeIslandRuntime = null;
    activeWalkableMeshes = [];

    loadOptionalGLB(cfg.modelPath, undefined, 'high').then((res) => {
      if (cancelled) return;
      const wrapper = new THREE.Group();
      const walkableMeshes: THREE.Mesh[] = [];
      let apronRadius = 52;
      let sizeZ = 48;

      if (res) {
        const cloned = cloneStaticGLB(res.gltf.scene);
        cloned.updateMatrixWorld(true);
        hideEmbeddedEnvironmentNodes(cloned, cfg.hideNodePattern);

        const scaled = new THREE.Group();
        scaled.scale.setScalar(exploreScale);
        scaled.add(cloned);
        scaled.updateMatrixWorld(true);

        const box = new THREE.Box3();
        scaled.traverse((obj) => {
          if (obj.visible && (obj as THREE.Mesh).isMesh) {
            box.expandByObject(obj);
          }
        });
        const sz = box.getSize(new THREE.Vector3());
        const ctr = box.getCenter(new THREE.Vector3());
        scaled.position.set(-ctr.x, 0, -ctr.z);
        scaled.updateMatrixWorld(true);

        const sizeX = Math.max(20, sz.x);
        sizeZ = Math.max(20, sz.z);
        apronRadius = Math.max(46, Math.max(sizeX, sizeZ) * 0.56);

        // Collect walkable non-foliage, non-skinned meshes
        scaled.traverse((obj) => {
          if (!obj.visible || !(obj as THREE.Mesh).isMesh) return;
          if ((obj as THREE.SkinnedMesh).isSkinnedMesh) return;
          const mesh = obj as THREE.Mesh;
          let isFoliage = FOLIAGE_OR_DECOR_RE.test(mesh.name || '');
          if (!isFoliage) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const m of mats) {
              if (m && FOLIAGE_OR_DECOR_RE.test(m.name || '')) {
                isFoliage = true;
                break;
              }
            }
          }
          if (!isFoliage) {
            walkableMeshes.push(mesh);
          }
        });

        // 7x7 shoreline calibration grid -> 20th-percentile upward ground hit
        const groundSamples: number[] = [];
        for (let gx = -3; gx <= 3; gx++) {
          for (let gz = -3; gz <= 3; gz++) {
            const sx = (gx / 3) * sizeX * 0.35;
            const szPos = (gz / 3) * sizeZ * 0.35;
            const hit = raycastWalkableHit(walkableMeshes, sx, szPos, 160, 0.5);
            if (hit) groundSamples.push(hit.y);
          }
        }
        groundSamples.sort((a, b) => a - b);
        const shoreBaseY =
          groundSamples.length > 0
            ? groundSamples[Math.floor((groundSamples.length - 1) * 0.2)]
            : isFinite(box.min.y)
            ? box.min.y
            : 0;

        let offsetY = 0.35 - shoreBaseY;
        if (isFinite(box.max.y) && box.max.y + offsetY < 1.8) {
          offsetY = 1.8 - box.max.y;
        }
        scaled.position.y = offsetY;
        scaled.updateMatrixWorld(true);

        wrapper.add(scaled);
      }

      activeWalkableMeshes = walkableMeshes;
      activeApronRadius = apronRadius;

      const boatPrefZ = Math.min(apronRadius * 0.72, Math.max(16, sizeZ * 0.44));
      const boatPos = findWalkableSpot(walkableMeshes, apronRadius, 0, boatPrefZ, -0.35, 3.0);
      const spawnRaw = findWalkableSpot(
        walkableMeshes,
        apronRadius,
        0,
        boatPos[2] - 4.5,
        0.05,
        6.5
      );
      const spawnPos: [number, number, number] = [spawnRaw[0], spawnRaw[1] + 0.15, spawnRaw[2]];

      const merchantPos = island.hasMerchant
        ? findWalkableSpot(walkableMeshes, apronRadius, -5.0, boatPos[2] - 9.0, 0.05, 7.5)
        : null;

      const lootOffsets: [number, number][] = [
        [6.5, -2.0],
        [-7.5, -5.0],
        [3.0, -9.5],
        [-2.0, 4.5],
      ];
      const loot: IslandLootItem[] = [];
      for (let i = 0; i < island.lootCount; i++) {
        const [lx, lz] = lootOffsets[i % lootOffsets.length];
        const lPos = findWalkableSpot(walkableMeshes, apronRadius, lx, lz, 0.05, 8.5);
        loot.push({
          id: `isl-loot-${i}`,
          kind: i === 0 ? 'chest' : 'crate',
          pos: lPos,
          looted: false,
          doubloons: i === 0 ? 140 : 65,
          scrap: i === 0 ? 15 : 8,
          cargo: 2,
        });
      }

      const defenders: IslandDefenderItem[] = [];
      if (island.enemyFaction) {
        const charId: AnyCharacterId =
          island.enemyFaction === 'english'
            ? 'english_soldier'
            : island.enemyFaction === 'spanish'
            ? 'spanish_soldier'
            : 'pirate_grunt';
        const label =
          island.enemyFaction === 'english'
            ? 'Island Marine'
            : island.enemyFaction === 'spanish'
            ? 'Armada Sentry'
            : 'Island Raider';
        const guardSpots: [number, number][] = [
          [4.5, -4.0],
          [-5.5, -3.5],
          [0.5, -8.5],
        ];
        guardSpots.forEach(([gx, gz], idx) => {
          const gPos = findWalkableSpot(walkableMeshes, apronRadius, gx, gz, 0.05, 8.5);
          defenders.push({
            id: `isl-def-${idx}`,
            name: label,
            charId,
            pos: gPos,
            hp: 75,
            maxHp: 75,
            dead: false,
          });
        });
      }

      const rt: IslandRuntimeData = {
        spawnPos,
        boatPos,
        merchantPos,
        loot,
        defenders,
        apronRadius,
      };
      activeIslandRuntime = rt;
      setPreparedGroup(wrapper);
      setRuntime(rt);
      useGameStore.getState().setIslandSummary(loot.length, defenders.length);
      onSpawnReady(rt.spawnPos);
    });

    return () => {
      cancelled = true;
    };
  }, [
    island.id,
    cfg.modelPath,
    exploreScale,
    cfg.hideNodePattern,
    island.hasMerchant,
    island.lootCount,
    island.enemyFaction,
    onSpawnReady,
  ]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const gs = useGameStore.getState();

    // Hold camera overlooking the beach while island GLB streams in
    if (gs.playMode === 'island' && !runtime) {
      state.camera.position.set(0, 7, 26);
      state.camera.lookAt(0, 1.5, 0);
      return;
    }

    if (gs.playMode !== 'island' || !activeIslandRuntime || !preparedGroup) return;

    const [px, , pz] = gs.playerPos;
    let animChanged = false;
    const nextAnims: Record<string, SemanticAnimKey> = { ...defenderAnims };

    activeIslandRuntime.defenders.forEach((def, idx) => {
      if (def.dead) return;
      const grp = defenderGroupRefs.current[idx];
      if (!grp) return;

      const dx = px - def.pos[0];
      const dz = pz - def.pos[2];
      const dist = Math.hypot(dx, dz);

      let desiredAnim: SemanticAnimKey = 'Idle';
      if (dist < 16 && dist > 1.45) {
        const step = 2.8 * dt;
        def.pos[0] += (dx / dist) * step;
        def.pos[2] += (dz / dist) * step;
        def.pos[1] = sampleIslandGroundY(def.pos[0], def.pos[2], def.pos[1]);
        desiredAnim = 'Run';
      }

      grp.position.set(def.pos[0], def.pos[1], def.pos[2]);
      grp.lookAt(px, def.pos[1], pz);

      attackCooldowns.current[idx] = Math.max(0, (attackCooldowns.current[idx] || 0) - dt);
      if (dist <= 1.8 && attackCooldowns.current[idx] <= 0) {
        attackCooldowns.current[idx] = 1.4;
        gs.damageCharacter(10);
        sfx.cutlassSlash();
        if (useGameStore.getState().charHp <= 0) {
          sfx.deathCry();
          const halfHp = Math.max(25, Math.round(gs.charMaxHp * 0.5));
          useGameStore.getState().setCharTelemetry(halfHp, gs.charMaxHp, gs.pistolReloadPct);
          gs.pushNotification('Wounded! Caught your second wind.', 'amber');
        } else {
          sfx.hurtGrunt();
        }
        desiredAnim = 'Attack_Sword';
      }

      if (nextAnims[def.id] !== desiredAnim) {
        nextAnims[def.id] = desiredAnim;
        animChanged = true;
      }
    });

    if (animChanged) setDefenderAnims(nextAnims);
  });

  const handleBoatClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    useInputStore.getState().markWorldClickConsumed();
    sfx.anchorDrop();
    useGameStore.getState().exitIsland();
  };

  const apronRadius = runtime?.apronRadius ?? 52;

  return (
    <group>
      <SkyAndLighting />

      {/* Surrounding Turquoise Lagoon Water & Shallow Surf Safety Floor */}
      <mesh position={[0, -0.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[320, 48]} />
        <meshStandardMaterial color="#12A8A0" roughness={0.25} metalness={0.1} />
      </mesh>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[140, 0.4, 140]} position={[0, -0.9, 0]} />
      </RigidBody>

      {/* Low-profile Golden Sandy Beach Apron (keeps every island grounded above water) */}
      <mesh position={[0, -0.22, 0]} receiveShadow>
        <cylinderGeometry args={[apronRadius * 0.9, apronRadius * 1.08, 0.8, 40]} />
        <meshStandardMaterial color="#E4CA92" roughness={0.95} />
      </mesh>

      {/* Island 3D GLB (grounding & cliffs handled cleanly by sampleIslandGroundY) */}
      {preparedGroup && <primitive object={preparedGroup} />}

      {/* Lootable Chests & Cargo Crates */}
      {runtime?.loot.map((node) =>
        node.looted ? null : (
          <group key={node.id} position={node.pos}>
            <PropGLB
              assetId={node.kind === 'chest' ? 'treasure_chest' : 'cargo_crate'}
              fallbackSize={[0.8, 0.7, 0.8]}
              fallbackColor="#FFB000"
            />
            <mesh position={[0, 1.35, 0]}>
              <octahedronGeometry args={[0.16, 0]} />
              <meshBasicMaterial color="#00FF66" />
            </mesh>
          </group>
        )
      )}

      {/* Island Smuggler / Trader NPC */}
      {runtime?.merchantPos && (
        <group
          position={runtime.merchantPos}
          onClick={(e) => {
            e.stopPropagation();
            useInputStore.getState().markWorldClickConsumed();
            useGameStore.getState().setActiveModal('quartermaster');
          }}
        >
          <CharacterModel characterId="npc_merchant" action="Idle" showCutlass={false} />
          <mesh position={[0, 2.15, 0]}>
            <octahedronGeometry args={[0.16, 0]} />
            <meshBasicMaterial color="#FFB000" />
          </mesh>
        </group>
      )}

      {/* Island Guard Defenders */}
      {runtime?.defenders.map((def, idx) =>
        def.dead ? null : (
          <group
            key={def.id}
            ref={(el) => {
              defenderGroupRefs.current[idx] = el;
            }}
            position={def.pos}
          >
            <CharacterModel
              characterId={def.charId}
              action={defenderAnims[def.id] ?? 'Idle'}
              showCutlass
            />
            <mesh position={[0, 2.05, 0]}>
              <boxGeometry args={[0.8 * (def.hp / def.maxHp), 0.1, 0.08]} />
              <meshBasicMaterial color="#FF3344" />
            </mesh>
          </group>
        )
      )}

      {/* Moored Return Rowboat & Glowing Beacon */}
      {runtime && (
        <group
          position={runtime.boatPos}
          onPointerOver={(e) => {
            e.stopPropagation();
            setBoatHover(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setBoatHover(false);
            document.body.style.cursor = 'auto';
          }}
          onClick={handleBoatClick}
        >
          <mesh position={[0, 0.25, 0]} castShadow>
            <boxGeometry args={[1.6, 0.55, 3.4]} />
            <meshStandardMaterial color="#5E3A22" roughness={0.88} />
          </mesh>
          <mesh position={[0, 1.5, 0]}>
            <octahedronGeometry args={[0.25, 0]} />
            <meshBasicMaterial color={boatHover ? '#FFB000' : '#00FF66'} />
          </mesh>
        </group>
      )}
    </group>
  );
};
