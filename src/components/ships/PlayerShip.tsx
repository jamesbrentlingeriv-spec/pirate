import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PLAYER_SHIP_ASSETS } from '../../config/assets';
import { PORTS, SCATTERED_ISLANDS, WORLD_HALF_SIZE } from '../../config/world';
import { useGameStore } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';
import { getEffectiveShipStats, useProgressionStore } from '../../stores/useProgressionStore';
import { ALL_ISLAND_OBSTACLES, sampleShipBuoyancy } from '../../utils/oceanMath';
import { sfx } from '../../utils/soundEffects';
import { CharacterModel } from '../characters/CharacterModel';
import { navalProjectiles } from '../combat/NavalProjectiles';
import { ShipVisual } from './ShipVisual';

export const PlayerShip: React.FC = () => {
  const playMode = useGameStore((s) => s.playMode);
  const sailState = useGameStore((s) => s.sailState);
  const ammoType = useGameStore((s) => s.ammoType);
  const cameraView = useGameStore((s) => s.cameraView);
  const activeModal = useGameStore((s) => s.activeModal);
  const boardingSession = useGameStore((s) => s.boardingSession);
  const spyglassActive = useInputStore((s) => s.spyglassActive);

  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const upgrades = useProgressionStore((s) => s.upgrades);
  const selectedCharacter = useProgressionStore((s) => s.selectedCharacter);

  const shipCfg = PLAYER_SHIP_ASSETS[currentShipTier];
  const stats = getEffectiveShipStats(currentShipTier, upgrades);

  const shipGroupRef = useRef<THREE.Group>(null);
  const posRef = useRef(new THREE.Vector3(0, 0, 105));
  const headingRef = useRef(Math.PI);
  const speedRef = useRef(0);
  const rudderRef = useRef(0);
  const camOrbitYawRef = useRef(0);
  const camPitchRef = useRef(0.06);

  const portCooldownRef = useRef(0);
  const starboardCooldownRef = useRef(0);

  // Track input sequence counters
  const seqRef = useRef({
    sailUp: useInputStore.getState().sailStepUpSeq,
    sailDown: useInputStore.getState().sailStepDownSeq,
    firePort: useInputStore.getState().firePortSeq,
    fireStbd: useInputStore.getState().fireStarboardSeq,
    boardDock: useInputStore.getState().boardOrDockSeq,
    repairKit: useInputStore.getState().repairKitSeq,
  });

  // Ensure maxHull matches current ship + upgrades on spawn/upgrade
  useEffect(() => {
    const gs = useGameStore.getState();
    if (gs.playerMaxHull !== stats.maxHull) {
      gs.setShipTelemetry({
        playerMaxHull: stats.maxHull,
        playerHull: Math.min(gs.playerHull, stats.maxHull),
      });
    }
  }, [stats.maxHull]);

  // Water-arc broadside trajectory geometry (Port & Starboard)
  const arcGeometries = useMemo(() => {
    const makeArc = (sideSign: -1 | 1) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i <= 14; i++) {
        const t = (i / 14) * 1.85;
        const x = sideSign * (2.6 + t * 24);
        const y = 2.0 + t * 6.5 - 0.5 * 13.5 * t * t;
        pts.push(new THREE.Vector3(x, Math.max(-0.2, y), 0));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      return new THREE.TubeGeometry(curve, 16, 0.08, 6, false);
    };
    return { port: makeArc(1), starboard: makeArc(-1) };
  }, []);

  const fireBroadside = (side: 'port' | 'starboard') => {
    const gs = useGameStore.getState();
    const hardpoints = side === 'port' ? shipCfg.portCannons : shipCfg.starboardCannons;
    const sideSign = side === 'port' ? 1 : -1;
    const h = headingRef.current;
    const shipPos = posRef.current;

    const dirX = sideSign * Math.cos(h);
    const dirZ = -sideSign * Math.sin(h);

    hardpoints.forEach((hp, idx) => {
      const worldX = shipPos.x + hp[0] * Math.cos(h) + hp[2] * Math.sin(h);
      const worldZ = shipPos.z - hp[0] * Math.sin(h) + hp[2] * Math.cos(h);
      const origin = new THREE.Vector3(worldX, shipPos.y + hp[1], worldZ);

      const spread = (idx - (hardpoints.length - 1) / 2) * 0.04;
      const vx = (dirX + Math.sin(h) * spread) * 28;
      const vz = (dirZ + Math.cos(h) * spread) * 28;
      const vy = 7.2 + (Math.random() - 0.5) * 0.8;

      navalProjectiles.spawnShot({
        owner: 'player',
        ownerId: 'player',
        ammo: gs.ammoType,
        damage: gs.ammoType === 'round' ? stats.cannonDamage : Math.round(stats.cannonDamage * 0.35),
        sailDamage: gs.ammoType === 'chain' ? stats.chainSailDamage : Math.round(stats.cannonDamage * 0.25),
        origin,
        velocity: new THREE.Vector3(vx, vy, vz),
      });
    });

    sfx.cannonFire();
  };

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const gs = useGameStore.getState();
    const input = useInputStore.getState();

    // Sync local ref when fast-traveled in helm mode (never teleport ship to walking character in port!)
    if (
      gs.playMode === 'helm' &&
      (Math.abs(posRef.current.x - gs.playerPos[0]) > 4 ||
        Math.abs(posRef.current.z - gs.playerPos[2]) > 4)
    ) {
      posRef.current.set(gs.playerPos[0], gs.playerPos[1], gs.playerPos[2]);
      headingRef.current = gs.playerHeading;
      speedRef.current = gs.playerSpeed;
    }

    // Consume repair kit trigger
    if (input.repairKitSeq !== seqRef.current.repairKit) {
      seqRef.current.repairKit = input.repairKitSeq;
      if (gs.playerHull < gs.playerMaxHull && useProgressionStore.getState().consumeRepairKit()) {
        gs.healPlayerHull(Math.round(gs.playerMaxHull * 0.35));
        sfx.lootChime();
        gs.pushNotification('Hull Repair Kit applied (+35% Hull)', 'phosphor');
      }
    }

    // Cooldowns
    portCooldownRef.current = Math.max(0, portCooldownRef.current - dt);
    starboardCooldownRef.current = Math.max(0, starboardCooldownRef.current - dt);

    if (playMode !== 'helm') {
      // Locked at pier or boarding side-by-side
      if (playMode === 'port' && gs.dockedPortId) {
        const port = PORTS.find((p) => p.id === gs.dockedPortId);
        if (port) {
          posRef.current.set(port.mooringPos[0], 0, port.mooringPos[2]);
          headingRef.current = port.mooringHeading;
        }
      }
      const buoy = sampleShipBuoyancy(
        posRef.current.x,
        posRef.current.z,
        headingRef.current,
        shipCfg.deck.length,
        shipCfg.deck.width,
        t
      );
      if (shipGroupRef.current) {
        shipGroupRef.current.position.set(posRef.current.x, buoy.y * 0.35, posRef.current.z);
        shipGroupRef.current.rotation.set(buoy.pitch * 0.25, headingRef.current, buoy.roll * 0.25);
      }
      return;
    }

    // Handle Sail Step triggers
    if (input.sailStepUpSeq !== seqRef.current.sailUp) {
      seqRef.current.sailUp = input.sailStepUpSeq;
      gs.stepSailState(1);
      sfx.sailChange();
    }
    if (input.sailStepDownSeq !== seqRef.current.sailDown) {
      seqRef.current.sailDown = input.sailStepDownSeq;
      gs.stepSailState(-1);
      sfx.sailChange();
    }

    // Handle Broadsides
    if (input.firePortSeq !== seqRef.current.firePort) {
      seqRef.current.firePort = input.firePortSeq;
      if (portCooldownRef.current <= 0 && activeModal === 'none') {
        fireBroadside('port');
        portCooldownRef.current = stats.reloadSeconds;
      }
    }
    if (input.fireStarboardSeq !== seqRef.current.fireStbd) {
      seqRef.current.fireStbd = input.fireStarboardSeq;
      if (starboardCooldownRef.current <= 0 && activeModal === 'none') {
        fireBroadside('starboard');
        starboardCooldownRef.current = stats.reloadSeconds;
      }
    }

    // Handle Board or Dock trigger [F]
    if (input.boardOrDockSeq !== seqRef.current.boardDock) {
      seqRef.current.boardDock = input.boardOrDockSeq;
      if (gs.boardableShipId) {
        const target = gs.enemySnapshots.find((e) => e.id === gs.boardableShipId);
        if (target) {
          sfx.anchorDrop();
          const enemyDeck = PLAYER_SHIP_ASSETS[
            target.tier === 1
              ? 'sloop'
              : target.tier === 2
              ? 'brigantine'
              : target.tier === 3
              ? 'galleon'
              : 'manowar'
          ].deck;
          const sideGap = (shipCfg.deck.width + enemyDeck.width) * 0.5 + 2.2;
          const h = headingRef.current;
          const enemyX = posRef.current.x + Math.cos(h) * sideGap;
          const enemyZ = posRef.current.z - Math.sin(h) * sideGap;
          const gpX = (posRef.current.x + enemyX) * 0.5;
          const gpZ = (posRef.current.z + enemyZ) * 0.5;

          const defenderCount = 2 + target.tier;
          const defenders = Array.from({ length: defenderCount }).map((_, idx) => ({
            id: `def-${idx}`,
            name: target.faction === 'merchant' ? 'Armed Sailor' : 'Marine Guard',
            localPos: [
              (idx % 2 === 0 ? -1 : 1) * 1.1,
              enemyDeck.deckY + 0.1,
              (idx - (defenderCount - 1) / 2) * 2.2,
            ] as [number, number, number],
            hp: 55 + target.tier * 20,
            maxHp: 55 + target.tier * 20,
            dead: false,
          }));

          const activeBounty = useGameStore.getState().activeBounty;
          const lootMultiplier =
            target.id === activeBounty.id ? activeBounty.lootMultiplier : 1;
          const lootNodes = [
            {
              id: 'loot-chest-1',
              kind: 'chest' as const,
              localPos: [0, enemyDeck.quarterdeckY + 0.05, enemyDeck.quarterdeckZStart - 1.2] as [
                number,
                number,
                number,
              ],
              looted: false,
              doubloons: 90 * target.tier * lootMultiplier,
              scrap: 10 * target.tier * lootMultiplier,
              cargo: 2 * target.tier * lootMultiplier,
            },
            {
              id: 'loot-crate-1',
              kind: 'crate' as const,
              localPos: [-1.2, enemyDeck.deckY + 0.05, 1.5] as [number, number, number],
              looted: false,
              doubloons: 45 * target.tier * lootMultiplier,
              scrap: 6 * target.tier * lootMultiplier,
              cargo: 3 * target.tier * lootMultiplier,
            },
            {
              id: 'loot-crate-2',
              kind: 'crate' as const,
              localPos: [1.2, enemyDeck.deckY + 0.05, -1.2] as [number, number, number],
              looted: false,
              doubloons: 45 * target.tier * lootMultiplier,
              scrap: 6 * target.tier * lootMultiplier,
              cargo: 2 * target.tier * lootMultiplier,
            },
          ];

          gs.startBoarding({
            enemyShipId: target.id,
            enemyFaction: target.faction,
            enemyTier: target.tier,
            enemyShipName: target.name,
            playerShipPos: [posRef.current.x, 0, posRef.current.z],
            playerShipHeading: h,
            enemyShipPos: [enemyX, 0, enemyZ],
            enemyShipHeading: h,
            gangplankCenter: [gpX, (shipCfg.deck.deckY + enemyDeck.deckY) * 0.5 + 0.15, gpZ],
            gangplankLength: sideGap - (shipCfg.deck.width + enemyDeck.width) * 0.35 + 2.4,
            lootNodes,
            defenders,
            captured: false,
          });
          gs.pushNotification(`Boarding ${target.name}! Defeat crew & loot 2x rewards!`, 'amber');
          return;
        }
      } else if (gs.nearbyPortId) {
        const port = PORTS.find((p) => p.id === gs.nearbyPortId);
        if (port) {
          sfx.anchorDrop();
          posRef.current.set(port.mooringPos[0], 0, port.mooringPos[2]);
          headingRef.current = port.mooringHeading;
          speedRef.current = 0;
          gs.setDockedPortId(port.id);
          gs.setPortSpawnPos([port.position[0], 2.35, port.mooringPos[2] - 4]);
          gs.setSailState(0);
          gs.setShipTelemetry({
            playerPos: [port.mooringPos[0], 0, port.mooringPos[2]],
            playerHeading: port.mooringHeading,
            playerSpeed: 0,
          });
          useProgressionStore.getState().discoverPort(port.id);
          gs.setPlayMode('port');
          gs.pushNotification(`Moored at ${port.name}. Walk ashore via the pier!`, 'phosphor');
          return;
        }
      } else if (gs.nearbyIslandId) {
        sfx.anchorDrop();
        gs.enterIsland(gs.nearbyIslandId);
        return;
      }
    }

    // Steering & Sail Speed Physics
    const turnInput = activeModal === 'none' ? -input.moveX : 0;
    rudderRef.current = THREE.MathUtils.lerp(rudderRef.current, turnInput, dt * 6.5);
    const turnEfficiency = gs.sailState === 1 ? 1.25 : gs.sailState === 2 ? 0.85 : 0.45;
    headingRef.current += rudderRef.current * stats.turnRate * turnEfficiency * dt;

    const windAlignment = Math.cos(headingRef.current - gs.windAngle);
    const windBonus = 1 + Math.max(0, windAlignment) * 0.22;
    const targetSpeed =
      gs.sailState === 0
        ? 0
        : gs.sailState === 1
        ? stats.maxSpeed * 0.58 * windBonus
        : stats.maxSpeed * windBonus;

    speedRef.current = THREE.MathUtils.lerp(speedRef.current, targetSpeed, dt * 1.45);

    const nextX = posRef.current.x + Math.sin(headingRef.current) * speedRef.current * dt;
    const nextZ = posRef.current.z + Math.cos(headingRef.current) * speedRef.current * dt;

    // World bounds clamp
    posRef.current.x = THREE.MathUtils.clamp(nextX, -WORLD_HALF_SIZE + 40, WORLD_HALF_SIZE - 40);
    posRef.current.z = THREE.MathUtils.clamp(nextZ, -WORLD_HALF_SIZE + 40, WORLD_HALF_SIZE - 40);

    // Island sliding collision
    for (let i = 0; i < ALL_ISLAND_OBSTACLES.length; i++) {
      const isl = ALL_ISLAND_OBSTACLES[i];
      const minDist = isl.radius + shipCfg.deck.width * 0.65;
      const dx = posRef.current.x - isl.x;
      const dz = posRef.current.z - isl.z;
      const dist = Math.hypot(dx, dz);
      if (dist < minDist && dist > 0.001) {
        posRef.current.x = isl.x + (dx / dist) * minDist;
        posRef.current.z = isl.z + (dz / dist) * minDist;
        speedRef.current *= 0.85;
      }
    }

    // Buoyancy (smooth heave so ship rides cleanly on top of waves)
    const buoy = sampleShipBuoyancy(
      posRef.current.x,
      posRef.current.z,
      headingRef.current,
      shipCfg.deck.length,
      shipCfg.deck.width,
      t
    );
    posRef.current.y = THREE.MathUtils.lerp(posRef.current.y, buoy.y, dt * 8);

    if (shipGroupRef.current) {
      shipGroupRef.current.position.copy(posRef.current);
      shipGroupRef.current.rotation.set(
        buoy.pitch,
        headingRef.current,
        buoy.roll + rudderRef.current * 0.06
      );
    }

    // Check nearby ports
    let foundPort: string | null = null;
    for (const p of PORTS) {
      const d = Math.hypot(posRef.current.x - p.mooringPos[0], posRef.current.z - p.mooringPos[2]);
      if (d < 42) {
        foundPort = p.id;
        useProgressionStore.getState().discoverPort(p.id);
        break;
      }
    }
    if (foundPort !== gs.nearbyPortId) gs.setNearbyPortId(foundPort);

    // Check nearby explorable islands
    let foundIsland: string | null = null;
    for (const isl of SCATTERED_ISLANDS) {
      const dLand = Math.hypot(
        posRef.current.x - isl.landingPos[0],
        posRef.current.z - isl.landingPos[2]
      );
      const dCtr = Math.hypot(
        posRef.current.x - isl.position[0],
        posRef.current.z - isl.position[1]
      );
      if (dLand < 68 || dCtr < isl.radius + 38) {
        foundIsland = isl.id;
        useProgressionStore.getState().discoverIsland(isl.id);
        break;
      }
    }
    if (foundIsland !== gs.nearbyIslandId) gs.setNearbyIslandId(foundIsland);

    // Check nearby crippled ships for boarding
    let foundBoardable: string | null = null;
    for (const e of gs.enemySnapshots) {
      if (!e.sunk && e.crippled) {
        const d = Math.hypot(posRef.current.x - e.x, posRef.current.z - e.z);
        if (d < 34) {
          foundBoardable = e.id;
          break;
        }
      }
    }
    if (foundBoardable !== gs.boardableShipId) gs.setBoardableShipId(foundBoardable);

    // Reveal Sea Chart sector
    useProgressionStore.getState().revealWorldPosition(posRef.current.x, posRef.current.z);

    // Sync Telemetry to Zustand
    gs.setShipTelemetry({
      playerPos: [posRef.current.x, posRef.current.y, posRef.current.z],
      playerHeading: headingRef.current,
      playerRudder: rudderRef.current,
      playerSpeed: speedRef.current,
      portReloadPct: 1 - portCooldownRef.current / stats.reloadSeconds,
      starboardReloadPct: 1 - starboardCooldownRef.current / stats.reloadSeconds,
    });

    // Camera Rig (Helm Mode — Bow Spyglass, First-Person Quarterdeck, or Chase/Wide orbit)
    const { dx, dy } = input.consumeLookDelta();
    camOrbitYawRef.current -= dx;
    const isFirstPerson = cameraView === 'deck' && !input.spyglassActive;
    const freeLook = isFirstPerson || input.spyglassActive;
    camPitchRef.current = THREE.MathUtils.clamp(
      camPitchRef.current + dy,
      freeLook ? -0.42 : 0.06,
      freeLook ? 0.48 : 0.92
    );
    const camWorldYaw = headingRef.current + camOrbitYawRef.current;

    const persp = state.camera as THREE.PerspectiveCamera;
    const targetFov = input.spyglassActive ? 55 / input.spyglassZoom : isFirstPerson ? 62 : 55;
    if (Math.abs(persp.fov - targetFov) > 0.2) {
      persp.fov = THREE.MathUtils.lerp(persp.fov, targetFov, dt * 10);
      persp.updateProjectionMatrix();
    }

    const lookTarget = new THREE.Vector3(
      posRef.current.x,
      posRef.current.y + shipCfg.deck.quarterdeckY + 1.5,
      posRef.current.z
    );

    if (input.spyglassActive) {
      const localSpyEye = new THREE.Vector3(
        0,
        shipCfg.deck.quarterdeckY + 2.35,
        shipCfg.deck.length * 0.36
      );
      localSpyEye.applyEuler(
        new THREE.Euler(buoy.pitch * 0.25, headingRef.current, buoy.roll * 0.25)
      );
      const spyWorld = posRef.current.clone().add(localSpyEye);
      state.camera.position.lerp(spyWorld, Math.min(1, dt * 18));

      const cosPitch = Math.cos(camPitchRef.current);
      const lookDir = new THREE.Vector3(
        Math.sin(camWorldYaw) * cosPitch,
        -Math.sin(camPitchRef.current),
        Math.cos(camWorldYaw) * cosPitch
      );
      state.camera.lookAt(state.camera.position.clone().add(lookDir.multiplyScalar(60)));

      // Spyglass Target Scan (Ships up to 1350m + Ports/Islands up to 1450m)
      const camForward = lookDir.clone().normalize();
      let bestTarget: ReturnType<typeof useGameStore.getState>['spyglassTarget'] = null;
      let bestScore = 0.94;

      for (const e of gs.enemySnapshots) {
        if (e.sunk) continue;
        const toEnemy = new THREE.Vector3(e.x - spyWorld.x, 1.5 - spyWorld.y, e.z - spyWorld.z);
        const dist = toEnemy.length();
        if (dist > 1350 || dist < 1) continue;
        toEnemy.normalize();
        const dot = camForward.dot(toEnemy);
        if (dot > bestScore) {
          bestScore = dot;
          bestTarget = {
            kind: 'ship',
            id: e.id,
            name: e.name,
            faction: e.faction,
            tier: e.tier,
            hullPct: (e.hull / e.maxHull) * 100,
            sailPct: e.sailHp,
            lootDoubloons: 110 * e.tier,
            lootScrap: 12 * e.tier,
            distance: dist,
          };
        }
      }

      for (const p of PORTS) {
        const toPort = new THREE.Vector3(p.position[0] - spyWorld.x, 4 - spyWorld.y, p.position[1] - spyWorld.z);
        const dist = toPort.length();
        if (dist > 1450 || dist < 10) continue;
        toPort.normalize();
        const dot = camForward.dot(toPort);
        if (dot > bestScore) {
          bestScore = dot;
          bestTarget = {
            kind: 'port',
            id: p.id,
            name: p.name,
            subtitle: 'Safe Harbor · Shipwright, Tavern & Market',
            distance: dist,
          };
        }
      }

      for (const isl of SCATTERED_ISLANDS) {
        const toIsl = new THREE.Vector3(isl.position[0] - spyWorld.x, isl.peakHeight * 0.4 - spyWorld.y, isl.position[1] - spyWorld.z);
        const dist = toIsl.length();
        if (dist > 1450 || dist < 10) continue;
        toIsl.normalize();
        const dot = camForward.dot(toIsl);
        if (dot > bestScore) {
          bestScore = dot;
          bestTarget = {
            kind: 'island',
            id: isl.id,
            name: isl.name,
            subtitle: `${isl.lootCount} Chests · ${isl.enemyFaction ? `${isl.enemyFaction.toUpperCase()} Garrison` : 'Unclaimed Shore'}`,
            distance: dist,
          };
        }
      }

      const bearingDeg = Math.round((((camWorldYaw * 180) / Math.PI) % 360 + 360) % 360);
      gs.setSpyglassTarget(bestTarget, bearingDeg);
    } else if (isFirstPerson) {
      if (gs.spyglassTarget) gs.setSpyglassTarget(null);
      const localEye = new THREE.Vector3(
        0,
        shipCfg.deck.quarterdeckY + 1.75,
        shipCfg.deck.wheelOffset[2] + 1.05
      );
      localEye.applyEuler(
        new THREE.Euler(buoy.pitch * 0.45, headingRef.current, buoy.roll * 0.45)
      );
      const eyeWorld = posRef.current.clone().add(localEye);
      state.camera.position.lerp(eyeWorld, Math.min(1, dt * 16));

      const cosPitch = Math.cos(camPitchRef.current);
      const lookDir = new THREE.Vector3(
        Math.sin(camWorldYaw) * cosPitch,
        -Math.sin(camPitchRef.current),
        Math.cos(camWorldYaw) * cosPitch
      );
      state.camera.lookAt(state.camera.position.clone().add(lookDir.multiplyScalar(30)));
    } else {
      if (gs.spyglassTarget) gs.setSpyglassTarget(null);
      const camDist = cameraView === 'wide' ? 22 : 10;
      const camOffset = new THREE.Vector3(
        -Math.sin(camWorldYaw) * Math.cos(camPitchRef.current) * camDist,
        Math.sin(camPitchRef.current) * camDist + 2.8,
        -Math.cos(camWorldYaw) * Math.cos(camPitchRef.current) * camDist
      );
      state.camera.position.lerp(lookTarget.clone().add(camOffset), dt * 8);
      state.camera.lookAt(lookTarget);
    }
  });

  // If boarding, render player ship at locked boarding coordinates
  const lockedPos =
    playMode === 'boarding' && boardingSession
      ? boardingSession.playerShipPos
      : undefined;

  return (
    <group
      ref={shipGroupRef}
      position={lockedPos}
      rotation={
        playMode === 'boarding' && boardingSession
          ? [0, boardingSession.playerShipHeading, 0]
          : undefined
      }
    >
      <ShipVisual
        tier={currentShipTier}
        faction="player"
        sailState={playMode === 'helm' ? sailState : 0}
        rudderAngle={rudderRef.current}
        firstPersonDeck={playMode === 'helm' && (cameraView === 'deck' || spyglassActive)}
      />

      {/* Captain standing at the helm wheel during Chase/Wide Helm Mode */}
      {playMode === 'helm' && cameraView !== 'deck' && (
        <group
          position={[
            shipCfg.deck.wheelOffset[0],
            shipCfg.deck.wheelOffset[1],
            shipCfg.deck.wheelOffset[2] - 0.55,
          ]}
        >
          <CharacterModel characterId={selectedCharacter} action="Steer_Wheel" showCutlass={false} />
        </group>
      )}

      {/* 3D Quarterdeck Helm Wheel visible in First-Person Helm Mode */}
      {playMode === 'helm' && cameraView === 'deck' && (
        <group position={[0, shipCfg.deck.quarterdeckY + 0.12, shipCfg.deck.wheelOffset[2] + 1.55]}>
          <mesh position={[0, 0.4, 0]} castShadow>
            <boxGeometry args={[0.18, 0.8, 0.18]} />
            <meshStandardMaterial color="#3B2314" roughness={0.85} />
          </mesh>
          <mesh position={[0, 0.72, 0.12]} rotation={[0, 0, rudderRef.current * 2.2]}>
            <torusGeometry args={[0.3, 0.038, 8, 16]} />
            <meshStandardMaterial color="#FFB000" metalness={0.45} roughness={0.45} />
          </mesh>
        </group>
      )}

      {/* Water-Arc Broadside Aiming Trajectories in Helm Mode */}
      {playMode === 'helm' && (
        <>
          <mesh geometry={arcGeometries.port}>
            <meshBasicMaterial
              color={ammoType === 'round' ? '#00FF66' : '#FFB000'}
              transparent
              opacity={0.32}
            />
          </mesh>
          <mesh geometry={arcGeometries.starboard}>
            <meshBasicMaterial
              color={ammoType === 'round' ? '#00FF66' : '#FFB000'}
              transparent
              opacity={0.32}
            />
          </mesh>
        </>
      )}
    </group>
  );
};
