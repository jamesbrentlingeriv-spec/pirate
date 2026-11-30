import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  ALL_CHARACTER_ASSETS,
  PROP_ASSETS,
  type AnyCharacterId,
  type SemanticAnimKey,
} from '../../config/assets';
import {
  cloneGLBScene,
  cloneStaticGLB,
  loadOptionalGLB,
  resolveCharacterAnimationMap,
  type GLBInspectionReport,
} from '../../utils/glbLoader';

interface CharacterModelProps {
  characterId: AnyCharacterId;
  action?: SemanticAnimKey;
  onReport?: (report: GLBInspectionReport) => void;
  showCutlass?: boolean;
  showFlintlock?: boolean;
  muzzleFlash?: boolean;
}

function findHandBone(root: THREE.Object3D, boneName: string): THREE.Object3D | undefined {
  const direct = root.getObjectByName(boneName) || root.getObjectByName(boneName.replace(/:/g, ''));
  if (direct) return direct;
  const suffix = boneName.split(':').pop()?.toLowerCase() ?? '';
  let found: THREE.Object3D | undefined;
  root.traverse((obj) => {
    if (!found && obj.name.toLowerCase().endsWith(suffix)) {
      found = obj;
    }
  });
  return found;
}

export const CharacterModel: React.FC<CharacterModelProps> = ({
  characterId,
  action = 'Idle',
  onReport,
  showCutlass = true,
  showFlintlock = false,
  muzzleFlash = false,
}) => {
  const cfg = ALL_CHARACTER_ASSETS[characterId];
  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const activeActionRef = useRef<THREE.AnimationAction | null>(null);
  const clipMapRef = useRef<Partial<Record<SemanticAnimKey, THREE.AnimationClip>>>({});

  const [clonedScene, setClonedScene] = useState<THREE.Object3D | null>(null);

  // Fallback low-poly cutlass if cutlass.glb hasn't streamed yet
  const fallbackCutlass = useMemo(() => {
    const g = new THREE.Group();
    const hilt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: '#4A2C16', roughness: 0.7 })
    );
    hilt.position.set(0, 0.04, 0);
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.012, 0.62, 0.048),
      new THREE.MeshStandardMaterial({ color: '#D8E2EC', metalness: 0.9, roughness: 0.2 })
    );
    blade.position.set(0, 0.43, 0.01);
    g.add(hilt, blade);
    return g;
  }, []);

  // Fallback low-poly flintlock if flintlock.glb hasn't streamed yet
  const fallbackFlintlock = useMemo(() => {
    const g = new THREE.Group();
    const grip = new THREE.Mesh(
      new THREE.BoxGeometry(0.035, 0.14, 0.05),
      new THREE.MeshStandardMaterial({ color: '#4A2C16', roughness: 0.75 })
    );
    grip.position.set(0, 0.02, 0);
    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.02, 0.28, 6),
      new THREE.MeshStandardMaterial({ color: '#9BA8B5', metalness: 0.85, roughness: 0.25 })
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.12);
    g.add(grip, barrel);
    return g;
  }, []);

  // 1. Load & bind character rig immediately at high priority (never blocked by weapon GLBs)
  useEffect(() => {
    let cancelled = false;
    setClonedScene(null);
    activeActionRef.current = null;
    mixerRef.current?.stopAllAction();
    mixerRef.current = null;

    loadOptionalGLB(cfg.modelPath, characterId, 'high').then((asset) => {
      if (cancelled) return;
      if (!asset) {
        if (onReport) {
          onReport({
            url: cfg.modelPath,
            loaded: false,
            isFallback: true,
            meshCount: 0,
            boneCount: 0,
            rawClips: [],
            boundClips: {},
          });
        }
        return;
      }

      const sceneClone = cloneGLBScene(asset.gltf.scene);
      sceneClone.scale.setScalar(cfg.scale);
      sceneClone.position.set(0, cfg.yOffset, 0);
      sceneClone.updateMatrixWorld(true);

      const mixer = new THREE.AnimationMixer(sceneClone);
      mixerRef.current = mixer;
      clipMapRef.current = resolveCharacterAnimationMap(characterId, asset.clips);

      setClonedScene(sceneClone);
      if (onReport) onReport(asset.report);
    });

    return () => {
      cancelled = true;
    };
  }, [characterId, cfg.modelPath, cfg.scale, cfg.yOffset, onReport]);

  // 2. Attach cutlass & flintlock independently (show instant fallback, swap GLB when ready)
  useEffect(() => {
    if (!clonedScene) return;
    let cancelled = false;
    const tmpScale = new THREE.Vector3(1, 1, 1);

    const rightHand = findHandBone(clonedScene, cfg.rightHandBone);
    const leftHand = findHandBone(clonedScene, cfg.leftHandBone);

    const prevRight = rightHand?.getObjectByName('RightHandWeaponHolder');
    if (prevRight) rightHand?.remove(prevRight);
    const prevLeft = leftHand?.getObjectByName('LeftHandFlintlockHolder');
    if (prevLeft) leftHand?.remove(prevLeft);

    if (showCutlass && rightHand) {
      rightHand.getWorldScale(tmpScale);
      const invScale = 1 / Math.max(0.001, tmpScale.x);
      const holder = new THREE.Group();
      holder.name = 'RightHandWeaponHolder';
      holder.scale.setScalar(invScale);
      holder.rotation.set(Math.PI * 0.45, 0, 0);
      holder.position.set(0, 0.06 * invScale, 0);
      holder.add(fallbackCutlass.clone());
      rightHand.add(holder);

      loadOptionalGLB(PROP_ASSETS.cutlass.modelPath, undefined, 'high').then((cutlassAsset) => {
        if (cancelled || !cutlassAsset) return;
        holder.clear();
        const sword = cloneStaticGLB(cutlassAsset.gltf.scene);
        sword.scale.setScalar(PROP_ASSETS.cutlass.scale);
        sword.position.set(0, PROP_ASSETS.cutlass.yOffset, 0.02);
        holder.add(sword);
      });
    }

    if (showFlintlock && leftHand) {
      leftHand.getWorldScale(tmpScale);
      const invScale = 1 / Math.max(0.001, tmpScale.x);
      const holder = new THREE.Group();
      holder.name = 'LeftHandFlintlockHolder';
      holder.scale.setScalar(invScale);
      holder.position.set(0, 0.06 * invScale, 0.04 * invScale);
      holder.add(fallbackFlintlock.clone());
      leftHand.add(holder);

      loadOptionalGLB(PROP_ASSETS.flintlock.modelPath, undefined, 'normal').then((flintlockAsset) => {
        if (cancelled || !flintlockAsset) return;
        holder.clear();
        const gun = cloneStaticGLB(flintlockAsset.gltf.scene);
        gun.scale.setScalar(PROP_ASSETS.flintlock.scale);
        gun.rotation.set(0, PROP_ASSETS.flintlock.rotationY, 0);
        holder.add(gun);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [
    clonedScene,
    showCutlass,
    showFlintlock,
    cfg.rightHandBone,
    cfg.leftHandBone,
    fallbackCutlass,
    fallbackFlintlock,
  ]);

  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || !clonedScene) return;

    const targetClip = clipMapRef.current[action] || clipMapRef.current.Idle;
    if (!targetClip) return;

    const nextAction = mixer.clipAction(targetClip);
    const isOneShot =
      action === 'Attack_Sword' ||
      action === 'Attack_Sword_2' ||
      action === 'Attack_Sword_3' ||
      action === 'Attack_Sword_4' ||
      action === 'Attack_Sword_5' ||
      action === 'Shoot_Pistol' ||
      action === 'Jump';

    nextAction.setLoop(isOneShot ? THREE.LoopOnce : THREE.LoopRepeat, isOneShot ? 1 : Infinity);
    nextAction.clampWhenFinished = isOneShot;

    if (activeActionRef.current !== nextAction) {
      if (activeActionRef.current) {
        activeActionRef.current.fadeOut(0.16);
      }
      nextAction.reset().fadeIn(0.16).play();
      activeActionRef.current = nextAction;
    }
  }, [action, clonedScene]);

  useFrame((_, delta) => {
    if (mixerRef.current) {
      mixerRef.current.update(Math.min(delta, 0.05));
    }
  });

  return (
    <group ref={groupRef}>
      {clonedScene ? (
        <primitive object={clonedScene} />
      ) : (
        <group>
          <mesh position={[0, 0.95, 0]} castShadow>
            <capsuleGeometry args={[0.26, 0.72, 4, 8]} />
            <meshStandardMaterial color={cfg.accentColor} roughness={0.65} />
          </mesh>
          <mesh position={[0, 1.56, 0]} castShadow>
            <sphereGeometry args={[0.19, 10, 10]} />
            <meshStandardMaterial color="#E2B89B" roughness={0.7} />
          </mesh>
        </group>
      )}
      {muzzleFlash && (
        <mesh position={[-0.35, 1.25, 0.55]}>
          <sphereGeometry args={[0.18, 6, 6]} />
          <meshBasicMaterial color="#FFB000" />
        </mesh>
      )}
    </group>
  );
};
