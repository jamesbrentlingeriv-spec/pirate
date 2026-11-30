import React, { useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import {
  PLAYER_SHIP_ASSETS,
  type AnyCharacterId,
  type EnemyFactionId,
  type SemanticAnimKey,
  type ShipTierId,
} from '../../config/assets';
import { useGameStore } from '../../stores/useGameStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { sfx } from '../../utils/soundEffects';
import { CharacterModel } from '../characters/CharacterModel';
import { ShipVisual } from '../ships/ShipVisual';
import { PropGLB } from '../world/PropGLB';

function tierToId(tier: 1 | 2 | 3 | 4): ShipTierId {
  return tier === 1 ? 'sloop' : tier === 2 ? 'brigantine' : tier === 3 ? 'galleon' : 'manowar';
}

function factionToCharacterId(faction: EnemyFactionId): AnyCharacterId {
  if (faction === 'english') return 'english_soldier';
  if (faction === 'spanish') return 'spanish_soldier';
  return 'pirate_grunt';
}

export const BoardingEncounter: React.FC = () => {
  const playMode = useGameStore((s) => s.playMode);
  const boardingSession = useGameStore((s) => s.boardingSession);
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);

  const defenderGroupRefs = useRef<(THREE.Group | null)[]>([]);
  const attackCooldowns = useRef<number[]>([]);
  const [defenderAnims, setDefenderAnims] = useState<Record<string, SemanticAnimKey>>({});

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const gs = useGameStore.getState();
    const session = gs.boardingSession;
    if (gs.playMode !== 'boarding' || !session) return;

    const [px, , pz] = gs.playerPos;
    const h = session.enemyShipHeading;
    const ex = session.enemyShipPos[0];
    const ez = session.enemyShipPos[2];

    let animChanged = false;
    const nextAnims: Record<string, SemanticAnimKey> = { ...defenderAnims };

    session.defenders.forEach((def, idx) => {
      if (def.dead) return;
      const grp = defenderGroupRefs.current[idx];
      if (!grp) return;

      const worldX = ex + def.localPos[0] * Math.cos(h) + def.localPos[2] * Math.sin(h);
      const worldZ = ez - def.localPos[0] * Math.sin(h) + def.localPos[2] * Math.cos(h);
      const dx = px - worldX;
      const dz = pz - worldZ;
      const dist = Math.hypot(dx, dz);

      let desiredAnim: SemanticAnimKey = 'Idle';
      if (dist < 14 && dist > 1.35) {
        const step = 2.6 * dt;
        const wxDir = dx / dist;
        const wzDir = dz / dist;
        const lx = wxDir * Math.cos(h) - wzDir * Math.sin(h);
        const lz = wxDir * Math.sin(h) + wzDir * Math.cos(h);
        def.localPos[0] = THREE.MathUtils.clamp(def.localPos[0] + lx * step, -2.5, 2.5);
        def.localPos[2] = THREE.MathUtils.clamp(def.localPos[2] + lz * step, -6.0, 6.0);
        desiredAnim = 'Run';
      }

      grp.position.set(def.localPos[0], def.localPos[1], def.localPos[2]);
      grp.lookAt(
        grp.position.x + (dx * Math.cos(h) - dz * Math.sin(h)),
        grp.position.y,
        grp.position.z + (dx * Math.sin(h) + dz * Math.cos(h))
      );

      attackCooldowns.current[idx] = Math.max(0, (attackCooldowns.current[idx] || 0) - dt);
      if (dist <= 1.75 && attackCooldowns.current[idx] <= 0) {
        attackCooldowns.current[idx] = 1.35;
        gs.damageCharacter(8 + session.enemyTier * 3);
        sfx.cutlassSlash();
        if (useGameStore.getState().charHp <= 0) {
          sfx.deathCry();
          const halfHp = Math.max(25, Math.round(gs.charMaxHp * 0.5));
          useGameStore.getState().setCharTelemetry(halfHp, gs.charMaxHp, gs.pistolReloadPct);
          gs.pushNotification('Knocked down during boarding! Crew pulled you back to the helm.', 'amber');
          gs.endBoarding();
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

    if (animChanged) {
      setDefenderAnims(nextAnims);
    }
  });

  if (playMode !== 'boarding' || !boardingSession) return null;

  const playerDeck = PLAYER_SHIP_ASSETS[currentShipTier].deck;
  const enemyDeck = PLAYER_SHIP_ASSETS[tierToId(boardingSession.enemyTier)].deck;
  const crewCharId = factionToCharacterId(boardingSession.enemyFaction);

  return (
    <group>
      {/* Player Ship Fixed Deck & Quarterdeck Colliders */}
      <RigidBody
        type="fixed"
        colliders={false}
        position={boardingSession.playerShipPos}
        rotation={[0, boardingSession.playerShipHeading, 0]}
      >
        <CuboidCollider
          args={[playerDeck.width * 0.48, 0.25, playerDeck.length * 0.42]}
          position={[0, playerDeck.deckY - 0.15, 0]}
        />
        <CuboidCollider
          args={[playerDeck.width * 0.46, 0.25, playerDeck.length * 0.15]}
          position={[0, playerDeck.quarterdeckY - 0.15, playerDeck.quarterdeckZStart - 1.5]}
        />
      </RigidBody>

      {/* Enemy Ship Visual + Loot + Rigged Enemy Crew */}
      <group
        position={boardingSession.enemyShipPos}
        rotation={[0, boardingSession.enemyShipHeading, 0]}
      >
        <ShipVisual
          tier={tierToId(boardingSession.enemyTier)}
          faction={boardingSession.enemyFaction}
          sailState={0}
          crippled
        />

        {/* Lootable Treasure Chests & Cargo Crates (GLB) */}
        {boardingSession.lootNodes.map((node) => {
          if (node.looted) return null;
          return (
            <group key={node.id} position={node.localPos}>
              <PropGLB
                assetId={node.kind === 'chest' ? 'treasure_chest' : 'cargo_crate'}
                fallbackSize={node.kind === 'chest' ? [0.9, 0.65, 0.6] : [0.85, 0.85, 0.85]}
                fallbackColor={node.kind === 'chest' ? '#FFB000' : '#8B5A2B'}
              />
              <mesh position={[0, 1.35, 0]}>
                <octahedronGeometry args={[0.16, 0]} />
                <meshBasicMaterial color="#00FF66" />
              </mesh>
            </group>
          );
        })}

        {/* Rigged Enemy Crew Defenders */}
        {boardingSession.defenders.map((def, idx) => {
          if (def.dead) return null;
          return (
            <group
              key={def.id}
              ref={(el) => {
                defenderGroupRefs.current[idx] = el;
              }}
              position={def.localPos}
            >
              <CharacterModel
                characterId={crewCharId}
                action={defenderAnims[def.id] ?? 'Idle'}
                showCutlass
              />
              <mesh position={[0, 2.05, 0]}>
                <boxGeometry args={[0.8 * (def.hp / def.maxHp), 0.1, 0.08]} />
                <meshBasicMaterial color="#FF3344" />
              </mesh>
            </group>
          );
        })}
      </group>

      {/* Enemy Ship Rapier Colliders */}
      <RigidBody
        type="fixed"
        colliders={false}
        position={boardingSession.enemyShipPos}
        rotation={[0, boardingSession.enemyShipHeading, 0]}
      >
        <CuboidCollider
          args={[enemyDeck.width * 0.48, 0.25, enemyDeck.length * 0.42]}
          position={[0, enemyDeck.deckY - 0.15, 0]}
        />
        <CuboidCollider
          args={[enemyDeck.width * 0.46, 0.25, enemyDeck.length * 0.15]}
          position={[0, enemyDeck.quarterdeckY - 0.15, enemyDeck.quarterdeckZStart - 1.5]}
        />
      </RigidBody>

      {/* Physical Wooden Gangplank Bridging Both Ships (Blender GLB + Rapier Collider) */}
      <RigidBody
        type="fixed"
        colliders={false}
        position={boardingSession.gangplankCenter}
        rotation={[0, boardingSession.enemyShipHeading, 0]}
      >
        <CuboidCollider args={[boardingSession.gangplankLength * 0.5, 0.16, 1.15]} />
      </RigidBody>
      <PropGLB
        assetId="gangplank"
        position={boardingSession.gangplankCenter}
        rotation={[0, boardingSession.enemyShipHeading, 0]}
        scaleMultiplier={[boardingSession.gangplankLength, 1, 1]}
        fallbackSize={[boardingSession.gangplankLength, 0.22, 2.1]}
        fallbackColor="#8B5A2B"
      />
    </group>
  );
};
