import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { Physics } from '@react-three/rapier';
import {
  ALL_CHARACTER_ASSETS,
  BUILDING_ASSETS,
  CHARACTER_ASSETS,
  ENEMY_SHIP_ASSETS,
  PLAYER_SHIP_ASSETS,
} from '../config/assets';
import { useGameStore } from '../stores/useGameStore';
import { useProgressionStore } from '../stores/useProgressionStore';
import { loadOptionalGLB } from '../utils/glbLoader';
import { BoardingEncounter } from './boarding/BoardingEncounter';
import { PlayerCharacter } from './characters/PlayerCharacter';
import { NavalProjectiles } from './combat/NavalProjectiles';
import { EnemyShips } from './ships/EnemyShips';
import { PlayerShip } from './ships/PlayerShip';
import { IslandExplorationScene } from './world/IslandExplorationScene';
import { IslandsAndPorts } from './world/IslandsAndPorts';
import { MarineWildlife } from './world/MarineWildlife';
import { Ocean } from './world/Ocean';
import { SalvageBarrels } from './world/SalvageBarrels';
import { SkyAndLighting } from './world/SkyAndLighting';
import { TavernInteriorScene } from './world/TavernInteriorScene';

export const GameCanvas: React.FC = () => {
  const screen = useGameStore((s) => s.screen);
  const playMode = useGameStore((s) => s.playMode);
  const activeIslandId = useGameStore((s) => s.activeIslandId);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const selectedCharacter = useProgressionStore((s) => s.selectedCharacter);
  const [islandSpawn, setIslandSpawn] = useState<[number, number, number] | null>(null);

  useEffect(() => {
    if (screen !== 'playing') return;
    loadOptionalGLB(CHARACTER_ASSETS[selectedCharacter].modelPath, selectedCharacter, 'high');
    loadOptionalGLB(ALL_CHARACTER_ASSETS.npc_merchant.modelPath, 'npc_merchant', 'high');
    loadOptionalGLB(ALL_CHARACTER_ASSETS.bounty.modelPath, 'bounty', 'high');
    loadOptionalGLB(PLAYER_SHIP_ASSETS[currentShipTier].modelPath, undefined, 'high');
    loadOptionalGLB(ENEMY_SHIP_ASSETS.merchant.modelPath, undefined, 'high');
    loadOptionalGLB(ENEMY_SHIP_ASSETS.english.modelPath, undefined, 'high');
    loadOptionalGLB(ENEMY_SHIP_ASSETS.spanish.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_port_island.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_tropical_isle_lod.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_sea_spire.modelPath, undefined, 'high');
    loadOptionalGLB(BUILDING_ASSETS.blender_sea_arch.modelPath, undefined, 'high');
  }, [screen, currentShipTier, selectedCharacter]);

  const handleIslandSpawnReady = useCallback((pos: [number, number, number]) => {
    setIslandSpawn(pos);
  }, []);

  if (screen !== 'playing') return null;

  const isMobile =
    typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const dpr: [number, number] =
    graphicsQuality === 'low' ? [1, 1] : isMobile ? [1, 1.5] : [1, 2];

  const isTavern = playMode === 'tavern';
  const isIsland = playMode === 'island';

  useEffect(() => {
    setIslandSpawn(null);
  }, [isIsland, activeIslandId]);

  return (
    <div className="fixed inset-0 z-10 canvas-touch-none">
      <Canvas
        shadows={graphicsQuality !== 'low'}
        dpr={dpr}
        camera={{ fov: 55, near: 0.2, far: 3200, position: [0, 12, 130] }}
        className="w-full h-full canvas-touch-none"
      >
        <Suspense fallback={null}>
          {isTavern ? (
            /* Separate World-Space Tavern Interior Scene */
            <Physics gravity={[0, -20, 0]}>
              <TavernInteriorScene />
              <PlayerCharacter />
            </Physics>
          ) : isIsland ? (
            /* Separate World-Space Explorable Island Scene */
            <Physics gravity={[0, -20, 0]}>
              <IslandExplorationScene onSpawnReady={handleIslandSpawnReady} />
              {islandSpawn && <PlayerCharacter islandSpawnPos={islandSpawn} />}
            </Physics>
          ) : (
            /* Open-World Ocean, Ships, Marine Wildlife & Ports */
            <>
              <SkyAndLighting />
              <Ocean />
              <MarineWildlife />
              <SalvageBarrels />
              <NavalProjectiles />
              <PlayerShip />
              <EnemyShips />

              <Physics gravity={[0, -20, 0]}>
                <IslandsAndPorts />
                <BoardingEncounter />
                <PlayerCharacter />
              </Physics>
            </>
          )}
        </Suspense>
      </Canvas>
    </div>
  );
};
