import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { BUILDING_ASSETS, PLAYER_SHIP_ASSETS } from '../../config/assets';
import { BOUNTY_NPC_POSITION, BOUNTY_PORT_ID } from '../../config/bounty';
import {
  PORTS,
  SCATTERED_ISLANDS,
  SCENIC_SEA_STACKS,
  type IslandDefinition,
  type PortDefinition,
  type SeaStackDefinition,
} from '../../config/world';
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

const PortIsland: React.FC<{
  port: PortDefinition;
  isDockedHere: boolean;
  isNearPort: boolean;
}> = ({ port, isDockedHere, isNearPort }) => {
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const bountyStatus = useGameStore((s) => s.bountyStatus);
  const shipDeck = PLAYER_SHIP_ASSETS[currentShipTier].deck;
  const [doorHover, setDoorHover] = useState(false);

  const [px, pz] = port.position;
  const pierLen = Math.abs(port.pierEnd[1] - port.pierStart[1]);
  const pierCenterZ = (port.pierStart[1] + port.pierEnd[1]) * 0.5;

  const handleTavernDoorClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    useInputStore.getState().markWorldClickConsumed();
    const gs = useGameStore.getState();

    if (gs.playMode === 'port') {
      sfx.anchorDrop();
      gs.enterTavern(port.id);
      return;
    }

    if (gs.playMode === 'helm') {
      const dist = Math.hypot(
        gs.playerPos[0] - port.mooringPos[0],
        gs.playerPos[2] - port.mooringPos[2]
      );
      if (dist < 65) {
        sfx.anchorDrop();
        gs.setSailState(0);
        gs.setShipTelemetry({
          playerPos: [port.mooringPos[0], 0, port.mooringPos[2]],
          playerHeading: port.mooringHeading,
          playerSpeed: 0,
        });
        useProgressionStore.getState().discoverPort(port.id);
        gs.enterTavern(port.id);
      } else {
        gs.pushNotification(
          `Sail closer & dock at ${port.name} pier [F] to enter the Tavern!`,
          'amber'
        );
      }
    }
  };

  return (
    <group>
      {/* Blender-Sculpted Caribbean Port Island */}
      <PropGLB
        assetId="blender_port_island"
        position={[px, 0, pz]}
        scaleMultiplier={port.islandRadius / 44}
        priority="high"
      />
      {port.id === 'fort_ironclad' && (
        <mesh position={[px + 16, 6, pz - 14]} castShadow>
          <cylinderGeometry args={[3.2, 4.2, 16, 10]} />
          <meshStandardMaterial color="#6D7278" roughness={0.85} />
        </mesh>
      )}

      {/* Harbor Walkable Pier, Plaza & Building Colliders */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[3.2, 0.35, pierLen * 0.5]} position={[px, 1.85, pierCenterZ]} />
        <CuboidCollider args={[20, 0.5, 14]} position={[px, 1.7, pz + 24]} />

        {/* House & Tavern Exterior solid wall colliders */}
        <CuboidCollider
          args={[4.2, 3.5, 4.2]}
          position={[port.housePos[0], port.housePos[1] + 3.0, port.housePos[2]]}
        />
        <CuboidCollider
          args={[4.2, 4.2, 4.2]}
          position={[port.tavernPos[0], port.tavernPos[1] + 3.5, port.tavernPos[2]]}
        />

        {/* Moored Ship Deck & Gangway Bridge when docked here */}
        {isDockedHere && (
          <>
            <CuboidCollider
              args={[shipDeck.width * 0.48, 0.25, shipDeck.length * 0.44]}
              position={[port.mooringPos[0], shipDeck.deckY - 0.15, port.mooringPos[2]]}
            />
            <CuboidCollider
              args={[1.4, 0.14, 3.6]}
              position={[px + 3.2, 1.98, port.mooringPos[2]]}
              rotation={[0, Math.PI / 2, 0]}
            />
          </>
        )}
      </RigidBody>

      {/* Blender-modeled Wooden Harbor Pier GLB */}
      <PropGLB
        assetId="dock_pier"
        position={[px, 0, pierCenterZ]}
        fallbackSize={[6.4, 0.5, pierLen]}
        fallbackColor="#6F472B"
        priority="high"
      />

      {/* High-poly Port Buildings, Props & NPCs (LOD-culled beyond 320m) */}
      {isNearPort && (
        <>
          {/* Shipwright House + Drydock Crane + Harbor Cannon + Shipwright NPC */}
          <PropGLB
            assetId="house"
            position={port.housePos}
            fallbackSize={[7, 5, 7]}
            fallbackColor="#4A2F1D"
            priority="low"
          />
          <PropGLB
            assetId="drydock_crane"
            position={[port.shipwrightPos[0] - 4.0, 2.2, port.shipwrightPos[2] + 3.5]}
            rotation={[0, 0.5, 0]}
            priority="low"
          />
          <PropGLB
            assetId="cannon"
            position={[px - 2.3, 2.1, pierCenterZ + 6]}
            rotation={[0, -Math.PI / 2, 0]}
            priority="low"
          />
          <group position={port.shipwrightPos}>
            <CharacterModel characterId="npc_merchant" action="Idle" showCutlass={false} />
          </group>

          {/* Tavern Exterior + Barrels + Cargo Crate + Harbor Quartermaster NPC */}
          <PropGLB
            assetId="tavern_exterior"
            position={port.tavernPos}
            fallbackSize={[8, 6, 8]}
            fallbackColor="#583721"
            priority="low"
          />
          <PropGLB
            assetId="barrels"
            position={[port.tavernDoorPos[0] + 3.4, 2.2, port.tavernDoorPos[2] + 0.8]}
            priority="low"
          />
          <PropGLB
            assetId="cargo_crate"
            position={[port.quartermasterPos[0] - 1.6, 2.2, port.quartermasterPos[2] - 0.8]}
            priority="low"
          />
          <group position={port.quartermasterPos}>
            <CharacterModel characterId="npc_merchant" action="Idle" showCutlass={false} />
          </group>

          {/* Bounty waits outside Port Haven Tavern with a naval contract */}
          {port.id === BOUNTY_PORT_ID && (
            <group position={BOUNTY_NPC_POSITION}>
              <CharacterModel characterId="bounty" action="Idle" showCutlass={false} />
              {bountyStatus !== 'completed' && (
                <mesh position={[0, 2.2, 0]} rotation={[0, 0, Math.PI / 4]}>
                  <boxGeometry args={[0.22, 0.22, 0.22]} />
                  <meshBasicMaterial color={bountyStatus === 'ready' ? '#6b4f36' : '#c9a66b'} />
                </mesh>
              )}
              <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.55, 0.68, 24]} />
                <meshBasicMaterial
                  color={bountyStatus === 'ready' ? '#6b4f36' : '#c9a66b'}
                  transparent
                  opacity={0.65}
                />
              </mesh>
            </group>
          )}

          {/* Clickable Tavern Front Door */}
          <group position={port.tavernDoorPos}>
            <pointLight
              position={[0, 2.5, 1.2]}
              color="#c9a66b"
              intensity={doorHover ? 6.5 : 3.5}
              distance={11}
            />
            <mesh
              position={[0, 1.7, 0]}
              onPointerOver={(e) => {
                e.stopPropagation();
                setDoorHover(true);
                document.body.style.cursor = 'pointer';
              }}
              onPointerOut={() => {
                setDoorHover(false);
                document.body.style.cursor = 'auto';
              }}
              onClick={handleTavernDoorClick}
            >
              <boxGeometry args={[2.6, 3.4, 1.0]} />
              <meshStandardMaterial
                color={doorHover ? '#6b4f36' : '#c9a66b'}
                emissive={doorHover ? '#6b4f36' : '#FF8800'}
                emissiveIntensity={doorHover ? 1.1 : 0.45}
                transparent
                opacity={doorHover ? 0.55 : 0.28}
              />
            </mesh>
          </group>
        </>
      )}

      {/* Glowing Harbor Mooring Beacon Ring */}
      <mesh
        position={[port.mooringPos[0], 0.35, port.mooringPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[5.8, 6.6, 32]} />
        <meshBasicMaterial color={port.accentColor} transparent opacity={0.65} />
      </mesh>

      {/* Visual Gangway Plank when docked */}
      {isDockedHere && (
        <PropGLB
          assetId="gangplank"
          position={[px + 3.2, (shipDeck.deckY + 2.15) * 0.5, port.mooringPos[2]]}
          scaleMultiplier={[6.2, 1, 1]}
          fallbackSize={[6.2, 0.2, 2.2]}
          fallbackColor="#8B5E3C"
        />
      )}
    </group>
  );
};

const ScatteredIslandVisual: React.FC<{
  isl: IslandDefinition;
  isNear: boolean;
}> = ({ isl, isNear }) => {
  const cfg = BUILDING_ASSETS[isl.sceneAssetId];
  const [islandObj, setIslandObj] = useState<{
    scene: THREE.Object3D;
    offset: [number, number, number];
  } | null>(null);

  useEffect(() => {
    if (!isNear) return;
    let cancelled = false;
    loadOptionalGLB(cfg.modelPath).then((res) => {
      if (cancelled || !res) return;
      const cloned = cloneStaticGLB(res.gltf.scene);
      cloned.updateMatrixWorld(true);
      hideEmbeddedEnvironmentNodes(cloned, cfg.hideNodePattern);

      const box = new THREE.Box3();
      cloned.updateMatrixWorld(true);
      cloned.traverse((obj) => {
        if (obj.visible && (obj as THREE.Mesh).isMesh) {
          box.expandByObject(obj);
        }
      });
      const ctr = box.getCenter(new THREE.Vector3());
      const minY = isFinite(box.min.y) ? box.min.y : 0;
      setIslandObj({
        scene: cloned,
        offset: [-ctr.x * cfg.scale, -minY * cfg.scale - 3.0, -ctr.z * cfg.scale],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [isNear, cfg.modelPath, cfg.scale, cfg.hideNodePattern]);

  const handleLandingClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    useInputStore.getState().markWorldClickConsumed();
    const gs = useGameStore.getState();
    if (gs.playMode !== 'helm') return;
    const dist = Math.hypot(
      gs.playerPos[0] - isl.landingPos[0],
      gs.playerPos[2] - isl.landingPos[2]
    );
    if (dist < 90) {
      sfx.anchorDrop();
      gs.enterIsland(isl.id);
    } else {
      gs.pushNotification(`Sail closer to ${isl.name} shore beacon to land!`, 'amber');
    }
  };

  return (
    <group>
      {islandObj ? (
        <group
          position={[
            isl.position[0] + islandObj.offset[0],
            islandObj.offset[1],
            isl.position[1] + islandObj.offset[2],
          ]}
          scale={cfg.scale}
        >
          <primitive object={islandObj.scene} />
        </group>
      ) : (
        <PropGLB
          assetId="blender_tropical_isle_lod"
          position={[isl.position[0], -0.4, isl.position[1]]}
          rotation={[0, (isl.seed * 1.37) % (Math.PI * 2), 0]}
          scaleMultiplier={[isl.radius, isl.peakHeight, isl.radius]}
          priority="high"
        />
      )}

      {/* Glowing Shore Landing Beacon */}
      <mesh
        position={[isl.landingPos[0], 0.4, isl.landingPos[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={handleLandingClick}
      >
        <ringGeometry args={[4.4, 5.2, 28]} />
        <meshBasicMaterial color="#6b4f36" transparent opacity={0.72} />
      </mesh>
    </group>
  );
};

const ScenicSeaStack: React.FC<{ stack: SeaStackDefinition }> = ({ stack }) => {
  const [x, z] = stack.position;
  return (
    <PropGLB
      assetId={stack.variant === 'arch' ? 'blender_sea_arch' : 'blender_sea_spire'}
      position={[x, 0, z]}
      rotation={[0, stack.rotationY, 0]}
      scaleMultiplier={
        stack.variant === 'reef'
          ? [stack.scale * 1.25, stack.scale * 0.55, stack.scale * 1.25]
          : stack.scale
      }
      priority="high"
    />
  );
};

export const IslandsAndPorts: React.FC = () => {
  const playMode = useGameStore((s) => s.playMode);
  const dockedPortId = useGameStore((s) => s.dockedPortId);
  const [coarsePos, setCoarsePos] = useState<[number, number]>(() => {
    const p = useGameStore.getState().playerPos;
    return [p[0], p[2]];
  });

  useEffect(() => {
    const timer = window.setInterval(() => {
      const p = useGameStore.getState().playerPos;
      setCoarsePos((prev) =>
        Math.hypot(p[0] - prev[0], p[2] - prev[1]) > 25 ? [p[0], p[2]] : prev
      );
    }, 500);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <group>
      {PORTS.map((port) => {
        const dist = Math.hypot(
          coarsePos[0] - port.position[0],
          coarsePos[1] - port.position[1]
        );
        return (
          <PortIsland
            key={port.id}
            port={port}
            isDockedHere={playMode === 'port' && dockedPortId === port.id}
            isNearPort={dist < 360}
          />
        );
      })}

      {/* 28 Explorable 3D Tropical Islands */}
      {SCATTERED_ISLANDS.map((isl) => {
        const dist = Math.hypot(
          coarsePos[0] - isl.position[0],
          coarsePos[1] - isl.position[1]
        );
        return <ScatteredIslandVisual key={isl.id} isl={isl} isNear={dist < 950} />;
      })}

      {/* 36 Scenic Sea-Stack & Reef Clusters */}
      {SCENIC_SEA_STACKS.map((stack) => (
        <ScenicSeaStack key={stack.id} stack={stack} />
      ))}
    </group>
  );
};
