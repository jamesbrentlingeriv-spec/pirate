import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, type RapierRigidBody } from '@react-three/rapier';
import { PLAYER_SHIP_ASSETS, type SemanticAnimKey } from '../../config/assets';
import { BOUNTY_NPC_POSITION, BOUNTY_PORT_ID } from '../../config/bounty';
import { PORTS } from '../../config/world';
import { useGameStore, type PlayMode } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';
import { getEffectiveShipStats, useProgressionStore } from '../../stores/useProgressionStore';
import { sfx } from '../../utils/soundEffects';
import { CharacterModel } from './CharacterModel';
import {
  damageIslandDefender,
  getIslandMaxRadius,
  getIslandRuntime,
  lootIslandNode,
  sampleIslandGroundY,
} from '../world/IslandExplorationScene';

export const PlayerCharacter: React.FC<{ islandSpawnPos?: [number, number, number] }> = ({
  islandSpawnPos,
}) => {
  const playMode = useGameStore((s) => s.playMode);
  const dockedPortId = useGameStore((s) => s.dockedPortId);
  const boardingSession = useGameStore((s) => s.boardingSession);
  const selectedCharacter = useProgressionStore((s) => s.selectedCharacter);
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const upgrades = useProgressionStore((s) => s.upgrades);

  const shipDeck = PLAYER_SHIP_ASSETS[currentShipTier].deck;
  const stats = getEffectiveShipStats(currentShipTier, upgrades);

  const bodyRef = useRef<RapierRigidBody>(null);
  const visualRef = useRef<THREE.Group>(null);
  const prevPlayModeRef = useRef<PlayMode>('helm');
  const camYawRef = useRef(0);
  const camPitchRef = useRef(0.32);
  const charYawRef = useRef(0);
  const comboStepRef = useRef(0);
  const actionTimerRef = useRef(0);
  const pistolCooldownRef = useRef(0);
  const muzzleFlashTimerRef = useRef(0);
  const [animState, setAnimState] = useState<SemanticAnimKey>('Idle');
  const [muzzleFlash, setMuzzleFlash] = useState(false);

  const seqRef = useRef({
    jump: useInputStore.getState().jumpSeq,
    attack: useInputStore.getState().attackSeq,
    pistol: useInputStore.getState().pistolSeq,
    interact: useInputStore.getState().interactSeq,
    returnHelm: useInputStore.getState().returnHelmSeq,
  });

  // Reset character position on entering port, boarding, or tavern mode
  useEffect(() => {
    const prevMode = prevPlayModeRef.current;
    prevPlayModeRef.current = playMode;

    if (playMode === 'helm') return;
    const gs = useGameStore.getState();
    gs.setCharTelemetry(stats.captainMaxHp, stats.captainMaxHp, 1);

    let spawnX = gs.playerPos[0];
    let spawnY = shipDeck.deckY + 0.5;
    let spawnZ = gs.playerPos[2];

    if (playMode === 'tavern') {
      spawnX = -1.2;
      spawnY = 0.5;
      spawnZ = 5.2;
      charYawRef.current = Math.PI;
      camYawRef.current = 0;
      camPitchRef.current = 0.22;
    } else if (playMode === 'island' && islandSpawnPos) {
      spawnX = islandSpawnPos[0];
      spawnY = islandSpawnPos[1];
      spawnZ = islandSpawnPos[2];
      charYawRef.current = Math.PI;
      camYawRef.current = 0;
      camPitchRef.current = 0.28;
    } else if (playMode === 'port') {
      spawnX = gs.portSpawnPos[0];
      spawnY = gs.portSpawnPos[1];
      spawnZ = gs.portSpawnPos[2];
      if (prevMode !== 'tavern') {
        charYawRef.current = Math.PI;
        camYawRef.current = 0;
        camPitchRef.current = 0.24;
      } else {
        charYawRef.current = 0;
      }
    } else if (playMode === 'boarding' && boardingSession) {
      spawnX = boardingSession.playerShipPos[0];
      spawnZ = boardingSession.playerShipPos[2];
      spawnY = shipDeck.deckY + 0.5;
    }

    if (bodyRef.current) {
      bodyRef.current.setTranslation({ x: spawnX, y: spawnY, z: spawnZ }, true);
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }
  }, [playMode, dockedPortId, boardingSession?.enemyShipId, islandSpawnPos, shipDeck.deckY, stats.captainMaxHp]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const gs = useGameStore.getState();
    if (gs.playMode === 'helm' || !bodyRef.current) return;

    const input = useInputStore.getState();
    const pos = bodyRef.current.translation();
    const vel = bodyRef.current.linvel();

    gs.setShipTelemetry({ playerPos: [pos.x, pos.y, pos.z] });

    // Respawn on deck/floor if fallen below bounds
    if (pos.y < -2.2) {
      if (gs.playMode === 'tavern') {
        bodyRef.current.setTranslation({ x: -1.2, y: 0.6, z: 5.2 }, true);
      } else if (gs.playMode === 'island') {
        const sp = islandSpawnPos ?? [0, 1.2, 10];
        bodyRef.current.setTranslation({ x: sp[0], y: sp[1] + 0.5, z: sp[2] }, true);
      } else {
        const fallbackPos =
          gs.playMode === 'port' && gs.dockedPortId
            ? PORTS.find((p) => p.id === gs.dockedPortId)?.mooringPos ?? [0, 2.5, 56]
            : gs.boardingSession?.playerShipPos ?? [0, 2.5, 0];
        bodyRef.current.setTranslation(
          { x: fallbackPos[0], y: shipDeck.deckY + 0.8, z: fallbackPos[2] },
          true
        );
      }
      bodyRef.current.setLinvel({ x: 0, y: 0, z: 0 }, true);
    }

    // [F] Return to Helm OR Exit Tavern OR Return to Ship from Island
    if (input.returnHelmSeq !== seqRef.current.returnHelm) {
      seqRef.current.returnHelm = input.returnHelmSeq;
      if (gs.activeModal !== 'none') return;
      if (gs.playMode === 'island') {
        sfx.anchorDrop();
        gs.exitIsland();
        return;
      } else if (gs.playMode === 'tavern') {
        sfx.anchorDrop();
        gs.exitTavern();
        return;
      } else if (gs.playMode === 'port') {
        const port = PORTS.find((p) => p.id === gs.dockedPortId);
        if (port) {
          gs.setShipTelemetry({
            playerPos: [port.mooringPos[0], 0, port.mooringPos[2] + 18],
            playerHeading: Math.PI,
            playerSpeed: 0,
          });
        }
        gs.setDockedPortId(null);
        gs.setPlayMode('helm');
        gs.pushNotification('Cast off lines! Back at the helm.', 'phosphor');
        return;
      } else if (gs.playMode === 'boarding' && gs.boardingSession) {
        const session = gs.boardingSession;
        if (session.captured) {
          const activeBounty = useGameStore.getState().activeBounty;
          const isBountyTarget = session.enemyShipId === activeBounty.id;
          const lootMultiplier = isBountyTarget ? activeBounty.lootMultiplier : 1;
          const bonusG = 80 * session.enemyTier * lootMultiplier;
          const bonusS = 10 * session.enemyTier * lootMultiplier;
          useProgressionStore
            .getState()
            .addLoot(bonusG, bonusS, session.enemyTier * lootMultiplier);
          gs.healPlayerHull(Math.round(gs.playerMaxHull * 0.25));
          gs.pushNotification(
            `Captured ${session.enemyShipName}! +${bonusG}g, +${bonusS} Scrap & +25% Hull Repair!`,
            'amber'
          );
          if (isBountyTarget) gs.markBountyTargetDestroyed(session.enemyShipId);
        } else {
          gs.pushNotification('Returned to helm.', 'phosphor');
        }
        gs.endBoarding();
        return;
      }
    }

    // Camera Orbit
    const { dx, dy } = input.consumeLookDelta();
    camYawRef.current -= dx;
    camPitchRef.current = THREE.MathUtils.clamp(camPitchRef.current + dy, -0.25, 1.0);

    // Movement relative to camera yaw
    const moveSpeed = input.sprint ? 7.6 : 4.6;
    const activeModal = gs.activeModal !== 'none';
    const mx = activeModal ? 0 : input.moveX;
    const my = activeModal ? 0 : input.moveY;

    const forwardX = -Math.sin(camYawRef.current);
    const forwardZ = -Math.cos(camYawRef.current);
    const rightX = Math.cos(camYawRef.current);
    const rightZ = -Math.sin(camYawRef.current);

    const worldMoveX = forwardX * my + rightX * mx;
    const worldMoveZ = forwardZ * my + rightZ * mx;
    const mag = Math.hypot(worldMoveX, worldMoveZ);
    const islandGroundY =
      gs.playMode === 'island' ? sampleIslandGroundY(pos.x, pos.z, pos.y) : -99;

    if (mag > 0.05) {
      const nx = worldMoveX / mag;
      const nz = worldMoveZ / mag;
      let vx = nx * moveSpeed;
      let vz = nz * moveSpeed;

      if (gs.playMode === 'island') {
        const aheadX = pos.x + nx * 0.6;
        const aheadZ = pos.z + nz * 0.6;
        const aheadY = sampleIslandGroundY(aheadX, aheadZ, pos.y);
        const maxR = getIslandMaxRadius();
        if (aheadY - pos.y > 1.35 || Math.hypot(aheadX, aheadZ) > maxR) {
          vx = 0;
          vz = 0;
        }
      }

      bodyRef.current.setLinvel({ x: vx, y: vel.y, z: vz }, true);
      const targetYaw = Math.atan2(nx, nz);
      let diff = targetYaw - charYawRef.current;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      charYawRef.current += diff * Math.min(1, dt * 12);
    } else {
      bodyRef.current.setLinvel({ x: vel.x * 0.72, y: vel.y, z: vel.z * 0.72 }, true);
    }

    // Smooth island terrain following & radial boundary clamp
    if (gs.playMode === 'island') {
      const maxR = getIslandMaxRadius();
      const rNow = Math.hypot(pos.x, pos.z);
      let clampedX = pos.x;
      let clampedZ = pos.z;
      if (rNow > maxR && rNow > 0.001) {
        clampedX = (pos.x / rNow) * maxR;
        clampedZ = (pos.z / rNow) * maxR;
      }
      const curVel = bodyRef.current.linvel();
      if (curVel.y <= 0.25 && pos.y <= islandGroundY + 0.55) {
        const nextY = Math.max(
          islandGroundY,
          THREE.MathUtils.lerp(pos.y, islandGroundY, Math.min(1, dt * 24))
        );
        bodyRef.current.setTranslation({ x: clampedX, y: nextY, z: clampedZ }, true);
        bodyRef.current.setLinvel({ x: curVel.x, y: 0, z: curVel.z }, true);
      } else if (clampedX !== pos.x || clampedZ !== pos.z) {
        bodyRef.current.setTranslation({ x: clampedX, y: pos.y, z: clampedZ }, true);
      }
    }

    if (visualRef.current) {
      visualRef.current.rotation.y = charYawRef.current;
    }

    // Jump
    if (input.jumpSeq !== seqRef.current.jump) {
      seqRef.current.jump = input.jumpSeq;
      const canJump =
        gs.playMode === 'island' ? pos.y <= islandGroundY + 0.45 : Math.abs(vel.y) < 0.35;
      if (!activeModal && canJump) {
        bodyRef.current.setLinvel({ x: vel.x, y: 6.4, z: vel.z }, true);
        setAnimState('Jump');
        actionTimerRef.current = 0.55;
      }
    }

    // Cutlass Combo Attack
    if (input.attackSeq !== seqRef.current.attack) {
      seqRef.current.attack = input.attackSeq;
      if (!activeModal) {
        sfx.cutlassSlash();
        const comboClips: SemanticAnimKey[] = [
          'Attack_Sword',
          'Attack_Sword_2',
          'Attack_Sword_3',
          'Attack_Sword_4',
          'Attack_Sword_5',
        ];
        const comboIdx = comboStepRef.current % comboClips.length;
        setAnimState(comboClips[comboIdx]);
        comboStepRef.current++;
        actionTimerRef.current = comboIdx === 4 ? 0.62 : 0.48;

        if (gs.playMode === 'boarding' && gs.boardingSession) {
          const ex = gs.boardingSession.enemyShipPos[0];
          const ez = gs.boardingSession.enemyShipPos[2];
          const h = gs.boardingSession.enemyShipHeading;
          gs.boardingSession.defenders.forEach((def) => {
            if (def.dead) return;
            const wx = ex + def.localPos[0] * Math.cos(h) + def.localPos[2] * Math.sin(h);
            const wz = ez - def.localPos[0] * Math.sin(h) + def.localPos[2] * Math.cos(h);
            if (Math.hypot(wx - pos.x, wz - pos.z) < 2.6) {
              const killed = gs.damageBoardingDefender(def.id, stats.cutlassDamage);
              sfx.cutlassHit();
              if (killed) {
                sfx.deathCry();
                useProgressionStore.getState().addLoot(30, 3, 0);
                gs.pushNotification(`Defeated ${def.name}! +30g`, 'phosphor');
              }
            }
          });
        } else if (gs.playMode === 'island') {
          const rt = getIslandRuntime();
          rt?.defenders.forEach((def) => {
            if (def.dead) return;
            if (Math.hypot(def.pos[0] - pos.x, def.pos[2] - pos.z) < 2.8) {
              damageIslandDefender(def.id, stats.cutlassDamage);
              sfx.cutlassHit();
            }
          });
        }
      }
    }

    // Flintlock Pistol Shot
    pistolCooldownRef.current = Math.max(0, pistolCooldownRef.current - dt);
    if (muzzleFlashTimerRef.current > 0) {
      muzzleFlashTimerRef.current -= dt;
      if (muzzleFlashTimerRef.current <= 0) setMuzzleFlash(false);
    }

    if (input.pistolSeq !== seqRef.current.pistol) {
      seqRef.current.pistol = input.pistolSeq;
      if (!activeModal && pistolCooldownRef.current <= 0) {
        pistolCooldownRef.current = 1.6;
        muzzleFlashTimerRef.current = 0.14;
        setMuzzleFlash(true);
        sfx.pistolShot();
        setAnimState('Shoot_Pistol');
        actionTimerRef.current = 0.45;

        if (gs.playMode === 'boarding' && gs.boardingSession) {
          const ex = gs.boardingSession.enemyShipPos[0];
          const ez = gs.boardingSession.enemyShipPos[2];
          const h = gs.boardingSession.enemyShipHeading;
          let nearestId: string | null = null;
          let nearestDist = 14;
          gs.boardingSession.defenders.forEach((def) => {
            if (def.dead) return;
            const wx = ex + def.localPos[0] * Math.cos(h) + def.localPos[2] * Math.sin(h);
            const wz = ez - def.localPos[0] * Math.sin(h) + def.localPos[2] * Math.cos(h);
            const d = Math.hypot(wx - pos.x, wz - pos.z);
            if (d < nearestDist) {
              nearestDist = d;
              nearestId = def.id;
            }
          });
          if (nearestId) {
            const killed = gs.damageBoardingDefender(nearestId, stats.pistolDamage);
            sfx.cutlassHit();
            if (killed) {
              sfx.deathCry();
              useProgressionStore.getState().addLoot(30, 3, 0);
              gs.pushNotification('Flintlock takedown! +30g', 'amber');
            }
          }
        } else if (gs.playMode === 'island') {
          const rt = getIslandRuntime();
          let nearestId: string | null = null;
          let nearestDist = 15;
          rt?.defenders.forEach((def) => {
            if (def.dead) return;
            const d = Math.hypot(def.pos[0] - pos.x, def.pos[2] - pos.z);
            if (d < nearestDist) {
              nearestDist = d;
              nearestId = def.id;
            }
          });
          if (nearestId) {
            damageIslandDefender(nearestId, stats.pistolDamage);
            sfx.cutlassHit();
          }
        }
      }
    }

    gs.setCharTelemetry(gs.charHp, stats.captainMaxHp, 1 - pistolCooldownRef.current / 1.6);

    // Context Interact Prompt (Island, Tavern Interior, Port NPCs/Door, Boarding Loot, Wheel)
    let prompt: ReturnType<typeof useGameStore.getState>['deckInteractPrompt'] = null;
    if (gs.playMode === 'island') {
      const rt = getIslandRuntime();
      if (rt) {
        for (const node of rt.loot) {
          if (node.looted) continue;
          if (Math.hypot(node.pos[0] - pos.x, node.pos[2] - pos.z) < 2.8) {
            prompt = {
              type: 'loot',
              label: `[E] LOOT ${node.kind.toUpperCase()}`,
              targetId: node.id,
            };
            break;
          }
        }
        if (
          !prompt &&
          rt.merchantPos &&
          Math.hypot(rt.merchantPos[0] - pos.x, rt.merchantPos[2] - pos.z) < 3.4
        ) {
          prompt = { type: 'quartermaster', label: '[E] TRADE WITH ISLAND SMUGGLER' };
        }
        if (!prompt && Math.hypot(rt.boatPos[0] - pos.x, rt.boatPos[2] - pos.z) < 3.8) {
          prompt = { type: 'return_ship', label: '[E] / [F] ROW BACK TO SHIP' };
        }
      }
    } else if (gs.playMode === 'tavern') {
      if (Math.hypot(pos.x - 0.9, pos.z - -2.0) < 3.4) {
        prompt = { type: 'quartermaster', label: '[E] TALK TO TAVERN KEEPER' };
      } else if (Math.hypot(pos.x - -1.2, pos.z - 7.0) < 3.0) {
        prompt = { type: 'exit_tavern', label: '[E] EXIT TAVERN TO PORT' };
      }
    } else if (gs.playMode === 'port' && gs.dockedPortId) {
      const port = PORTS.find((p) => p.id === gs.dockedPortId);
      if (port) {
        if (
          port.id === BOUNTY_PORT_ID &&
          Math.hypot(
            pos.x - BOUNTY_NPC_POSITION[0],
            pos.z - BOUNTY_NPC_POSITION[2]
          ) < 3.8
        ) {
          prompt = {
            type: 'bounty',
            label:
              gs.bountyStatus === 'ready'
                ? '[E] COLLECT REWARD FROM BOUNTY'
                : '[E] TALK TO BOUNTY',
          };
        } else if (
          Math.hypot(pos.x - port.tavernDoorPos[0], pos.z - port.tavernDoorPos[2]) < 4.5
        ) {
          prompt = {
            type: 'enter_tavern',
            label: '[E] ENTER TAVERN (OR CLICK DOOR)',
            targetId: port.id,
          };
        } else if (
          Math.hypot(pos.x - port.shipwrightPos[0], pos.z - port.shipwrightPos[2]) < 5.5
        ) {
          prompt = { type: 'shipwright', label: '[E] OPEN SHIPWRIGHT DRYDOCK' };
        } else if (
          Math.hypot(pos.x - port.quartermasterPos[0], pos.z - port.quartermasterPos[2]) < 5.5
        ) {
          prompt = { type: 'quartermaster', label: '[E] OPEN QUARTERMASTER & TAVERN' };
        } else if (Math.hypot(pos.x - port.mooringPos[0], pos.z - port.mooringPos[2]) < 6.0) {
          prompt = { type: 'wheel', label: '[F] TAKE HELM & SET SAIL' };
        }
      }
    } else if (gs.playMode === 'boarding' && gs.boardingSession) {
      const session = gs.boardingSession;
      const ex = session.enemyShipPos[0];
      const ez = session.enemyShipPos[2];
      const h = session.enemyShipHeading;
      for (const node of session.lootNodes) {
        if (node.looted) continue;
        const wx = ex + node.localPos[0] * Math.cos(h) + node.localPos[2] * Math.sin(h);
        const wz = ez - node.localPos[0] * Math.sin(h) + node.localPos[2] * Math.cos(h);
        if (Math.hypot(wx - pos.x, wz - pos.z) < 2.8) {
          prompt = {
            type: 'loot',
            label: `[E] LOOT ${node.kind.toUpperCase()} (2X BONUS)`,
            targetId: node.id,
          };
          break;
        }
      }
      if (!prompt && Math.hypot(pos.x - session.playerShipPos[0], pos.z - session.playerShipPos[2]) < 6.5) {
        prompt = { type: 'wheel', label: '[F] RETURN TO HELM & SET SAIL' };
      }
    }
    gs.setDeckInteractPrompt(prompt);

    if (input.interactSeq !== seqRef.current.interact) {
      seqRef.current.interact = input.interactSeq;
      if (prompt?.type === 'bounty') {
        gs.setActiveModal('bounty');
      } else if (prompt?.type === 'enter_tavern' && prompt.targetId) {
        sfx.anchorDrop();
        gs.enterTavern(prompt.targetId);
        return;
      } else if (prompt?.type === 'return_ship') {
        sfx.anchorDrop();
        gs.exitIsland();
        return;
      } else if (prompt?.type === 'exit_tavern') {
        sfx.anchorDrop();
        gs.exitTavern();
        return;
      } else if (prompt?.type === 'shipwright') {
        gs.setActiveModal('shipwright');
      } else if (prompt?.type === 'quartermaster') {
        gs.setActiveModal('quartermaster');
      } else if (prompt?.type === 'loot' && prompt.targetId && gs.playMode === 'island') {
        lootIslandNode(prompt.targetId);
      } else if (prompt?.type === 'loot' && prompt.targetId && gs.boardingSession) {
        const node = gs.boardingSession.lootNodes.find((n) => n.id === prompt.targetId);
        if (node && !node.looted) {
          gs.markBoardingLooted(node.id);
          useProgressionStore.getState().addLoot(node.doubloons, node.scrap, node.cargo);
          sfx.lootChime();
          gs.pushNotification(
            `Looted +${node.doubloons}g, +${node.scrap} Scrap, +${node.cargo} Cargo!`,
            'amber'
          );
        }
      }
    }

    // Animation State Machine
    if (actionTimerRef.current > 0) {
      actionTimerRef.current -= dt;
    } else if (mag > 0.08) {
      setAnimState(input.sprint ? 'Run' : 'Walk');
    } else {
      setAnimState('Idle');
    }

    // Third-person Orbit Camera (clamped inside Tavern walls when indoors)
    const persp = state.camera as THREE.PerspectiveCamera;
    if (Math.abs(persp.fov - 55) > 0.2) {
      persp.fov = THREE.MathUtils.lerp(persp.fov, 55, dt * 8);
      persp.updateProjectionMatrix();
    }

    const target = new THREE.Vector3(pos.x, pos.y + 1.45, pos.z);
    const dist = gs.playMode === 'tavern' ? 3.0 : 4.1;
    let camX = pos.x + Math.sin(camYawRef.current) * Math.cos(camPitchRef.current) * dist;
    let camY = pos.y + 1.6 + Math.sin(camPitchRef.current) * dist;
    let camZ = pos.z + Math.cos(camYawRef.current) * Math.cos(camPitchRef.current) * dist;

    if (gs.playMode === 'tavern') {
      camX = THREE.MathUtils.clamp(camX, -6.1, 6.1);
      camY = THREE.MathUtils.clamp(camY, 0.8, 5.4);
      camZ = THREE.MathUtils.clamp(camZ, -6.1, 7.1);
    }

    state.camera.position.lerp(new THREE.Vector3(camX, camY, camZ), dt * 12);
    state.camera.lookAt(target);
  });

  if (playMode === 'helm') return null;

  const gsInit = useGameStore.getState();
  const initialPos: [number, number, number] =
    playMode === 'tavern'
      ? [-1.2, 0.5, 5.2]
      : playMode === 'island'
      ? islandSpawnPos ?? [0, 1.0, 10]
      : playMode === 'port'
      ? gsInit.portSpawnPos
      : boardingSession
      ? [
          boardingSession.playerShipPos[0],
          shipDeck.deckY + 0.5,
          boardingSession.playerShipPos[2],
        ]
      : [0, shipDeck.deckY + 0.5, 0];

  return (
    <RigidBody
      ref={bodyRef}
      position={initialPos}
      colliders={false}
      enabledRotations={[false, false, false]}
      mass={1}
      linearDamping={0.4}
    >
      <CapsuleCollider args={[0.5, 0.35]} position={[0, 0.85, 0]} />
      <group ref={visualRef}>
        <CharacterModel
          characterId={selectedCharacter}
          action={animState}
          showCutlass
          showFlintlock={playMode === 'boarding' || playMode === 'port'}
          muzzleFlash={muzzleFlash}
        />
      </group>
    </RigidBody>
  );
};
