import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  BUILDING_ASSETS,
  PROP_ASSETS,
  type BuildingAssetId,
  type PropAssetId,
  type StaticModelConfig,
} from '../../config/assets';
import { cloneStaticGLB, loadOptionalGLB, type GLBLoadPriority } from '../../utils/glbLoader';

interface PropGLBProps {
  assetId: PropAssetId | BuildingAssetId;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scaleMultiplier?: number | [number, number, number];
  fallbackSize?: [number, number, number];
  fallbackColor?: string;
  priority?: GLBLoadPriority;
}

function getConfig(assetId: PropAssetId | BuildingAssetId): StaticModelConfig {
  if (assetId in BUILDING_ASSETS) {
    return BUILDING_ASSETS[assetId as BuildingAssetId];
  }
  return PROP_ASSETS[assetId as PropAssetId];
}

export const PropGLB: React.FC<PropGLBProps> = ({
  assetId,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scaleMultiplier = 1,
  fallbackSize,
  fallbackColor = '#6B4423',
  priority = 'normal',
}) => {
  const cfg = getConfig(assetId);
  const [sceneClone, setSceneClone] = useState<THREE.Object3D | null>(null);

  useEffect(() => {
    let cancelled = false;
    setSceneClone(null);
    loadOptionalGLB(cfg.modelPath, undefined, priority).then((res) => {
      if (cancelled || !res) return;
      setSceneClone(cloneStaticGLB(res.gltf.scene));
    });
    return () => {
      cancelled = true;
    };
  }, [cfg.modelPath, priority]);

  const sx = Array.isArray(scaleMultiplier) ? scaleMultiplier[0] : scaleMultiplier;
  const sy = Array.isArray(scaleMultiplier) ? scaleMultiplier[1] : scaleMultiplier;
  const sz = Array.isArray(scaleMultiplier) ? scaleMultiplier[2] : scaleMultiplier;

  return (
    <group position={position} rotation={rotation}>
      {sceneClone ? (
        <group
          position={[0, cfg.yOffset * sy, 0]}
          rotation={[0, cfg.rotationY, 0]}
          scale={[cfg.scale * sx, cfg.scale * sy, cfg.scale * sz]}
        >
          <primitive object={sceneClone} />
        </group>
      ) : fallbackSize ? (
        <mesh position={[0, fallbackSize[1] * 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={fallbackSize} />
          <meshStandardMaterial color={fallbackColor} roughness={0.85} />
        </mesh>
      ) : null}
    </group>
  );
};
