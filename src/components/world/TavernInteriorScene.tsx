import React, { useState } from 'react';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { useGameStore } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';
import { sfx } from '../../utils/soundEffects';
import { CharacterModel } from '../characters/CharacterModel';
import { PropGLB } from './PropGLB';

export const TavernInteriorScene: React.FC = () => {
  const [exitHover, setExitHover] = useState(false);
  const [keeperHover, setKeeperHover] = useState(false);

  const handleExitClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    useInputStore.getState().markWorldClickConsumed();
    sfx.anchorDrop();
    useGameStore.getState().exitTavern();
  };

  const handleKeeperClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    useInputStore.getState().markWorldClickConsumed();
    useGameStore.getState().setActiveModal('quartermaster');
  };

  return (
    <group>
      <color attach="background" args={['#070403']} />

      {/* Warm Candlelit Tavern Lighting */}
      <ambientLight intensity={0.95} color="#ffd6a5" />
      <hemisphereLight args={['#ffe4be', '#2a160a', 1.1]} />
      <pointLight position={[0, 4.8, 0]} intensity={22} distance={24} color="#FFB000" />
      <pointLight position={[1.4, 3.0, -2.5]} intensity={14} distance={16} color="#FF9436" />
      <pointLight position={[-1.2, 3.0, 6.2]} intensity={12} distance={14} color="#00FF66" />

      {/* Tavern Interior GLB (scale 9.0, yOffset 5.22 => floor sits at Y=0.00) */}
      <PropGLB
        assetId="tavern_interior"
        position={[0, 0, 0]}
        fallbackSize={[16, 0.2, 16]}
        fallbackColor="#3B2314"
      />

      {/* Safety dark timber subfloor */}
      <mesh position={[0, -0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#26170D" roughness={0.95} />
      </mesh>

      {/* Rapier Room Floor, Walls & Bar Colliders */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[10, 0.3, 10]} position={[0, -0.3, 0]} />
        {/* Perimeter walls */}
        <CuboidCollider args={[0.5, 4, 9]} position={[-6.8, 4, 0]} />
        <CuboidCollider args={[0.5, 4, 9]} position={[6.8, 4, 0]} />
        <CuboidCollider args={[9, 4, 0.5]} position={[0, 4, -6.8]} />
        <CuboidCollider args={[9, 4, 0.5]} position={[0, 4, 7.8]} />
        {/* Bar counter & back hearth */}
        <CuboidCollider args={[1.4, 1.2, 4.8]} position={[2.8, 1.2, -1.0]} />
        <CuboidCollider args={[5.5, 1.5, 1.2]} position={[0, 1.5, -4.6]} />
      </RigidBody>

      {/* Tavern Keeper / Quartermaster NPC (Clickable or [E]) */}
      <group
        position={[0.9, 0, -2.0]}
        rotation={[0, -Math.PI * 0.45, 0]}
        onPointerOver={(e) => {
          e.stopPropagation();
          setKeeperHover(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setKeeperHover(false);
          document.body.style.cursor = 'auto';
        }}
        onClick={handleKeeperClick}
      >
        <CharacterModel characterId="npc_merchant" action="Idle" showCutlass={false} />
        <mesh position={[0, 2.15, 0]}>
          <octahedronGeometry args={[0.16, 0]} />
          <meshBasicMaterial color={keeperHover ? '#00FF66' : '#FFB000'} />
        </mesh>
      </group>

      {/* Pirate Patrons */}
      <group position={[-3.2, 0, -1.0]} rotation={[0, 0.3, 0]}>
        <CharacterModel characterId="pirate_grunt" action="Idle" showCutlass />
      </group>
      <group position={[-3.0, 0, 2.0]} rotation={[0, Math.PI - 0.3, 0]}>
        <CharacterModel characterId="pirate_grunt" action="Idle" showCutlass={false} />
      </group>

      {/* Tavern Interior Props */}
      <PropGLB assetId="treasure_chest" position={[2.1, 0, -2.6]} rotation={[0, -0.5, 0]} />
      <PropGLB assetId="barrels" position={[2.0, 0, 1.8]} />
      <PropGLB assetId="cargo_crate" position={[-4.5, 0, 0.5]} />

      {/* Clickable Tavern Exit Door back to Port Exterior */}
      <group position={[-1.2, 0, 7.1]}>
        <mesh
          position={[0, 1.65, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            setExitHover(true);
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            setExitHover(false);
            document.body.style.cursor = 'auto';
          }}
          onClick={handleExitClick}
        >
          <boxGeometry args={[2.4, 3.3, 0.7]} />
          <meshStandardMaterial
            color={exitHover ? '#00FF66' : '#FFB000'}
            emissive={exitHover ? '#00FF66' : '#FF8800'}
            emissiveIntensity={exitHover ? 1.2 : 0.55}
            transparent
            opacity={exitHover ? 0.65 : 0.35}
          />
        </mesh>
      </group>
    </group>
  );
};
