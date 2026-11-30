import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import {
  PLAYER_SHIP_ASSETS,
  type EnemyFactionId,
  type ShipTierId,
} from '../../config/assets';
import { MERCHANT_ROUTES, WORLD_HALF_SIZE } from '../../config/world';
import { useGameStore, type EnemyShipSnapshot } from '../../stores/useGameStore';
import { useProgressionStore } from '../../stores/useProgressionStore';
import { ALL_ISLAND_OBSTACLES, sampleShipBuoyancy } from '../../utils/oceanMath';
import { sfx } from '../../utils/soundEffects';
import { navalProjectiles, registerEnemyHitHandler } from '../combat/NavalProjectiles';
import { ShipVisual } from './ShipVisual';

interface AIShipInternal extends EnemyShipSnapshot {
  speed: number;
  sailState: 0 | 1 | 2;
  routeIdx: number;
  waypointIdx: number;
  reloadTimer: number;
  respawnTimer: number;
  patrolAngle: number;
}

const FACTION_NAMES: Record<EnemyFactionId, string[]> = {
  merchant: ['HMS Tradewind', 'Gilded Brig', 'Spice Runner', 'Portsmouth Cargo'],
  english: ['HMS Sovereign', 'HMS Vanguard', 'HMS Defiance', 'HMS Lion'],
  spanish: ['San Mateo', 'El Dorado', 'Santa Cruz', 'La Fortaleza'],
};

function tierToId(tier: 1 | 2 | 3 | 4): ShipTierId {
  return tier === 1 ? 'sloop' : tier === 2 ? 'brigantine' : tier === 3 ? 'galleon' : 'manowar';
}

function createInitialFleet(): AIShipInternal[] {
  const fleet: AIShipInternal[] = [];
  const specs: { faction: EnemyFactionId; tier: 1 | 2 | 3 | 4; x: number; z: number }[] = [
    // --- 8 Starter Bay Ships (visible within 140m–300m of spawn) ---
    { faction: 'merchant', tier: 1, x: -110, z: 130 },
    { faction: 'merchant', tier: 2, x: 135, z: 195 },
    { faction: 'english', tier: 1, x: 140, z: 245 },
    { faction: 'english', tier: 2, x: -195, z: 75 },
    { faction: 'merchant', tier: 1, x: 155, z: -80 },
    { faction: 'english', tier: 1, x: -155, z: -145 },
    { faction: 'spanish', tier: 2, x: 190, z: -185 },
    { faction: 'merchant', tier: 2, x: -245, z: 265 },

    // --- 12 Mid-Sea Trade & Patrol Ships ---
    { faction: 'merchant', tier: 2, x: -310, z: -240 },
    { faction: 'merchant', tier: 2, x: 340, z: -260 },
    { faction: 'english', tier: 2, x: -275, z: 15 },
    { faction: 'english', tier: 3, x: 420, z: -280 },
    { faction: 'spanish', tier: 2, x: -390, z: -110 },
    { faction: 'spanish', tier: 3, x: 80, z: -460 },
    { faction: 'merchant', tier: 1, x: -20, z: 440 },
    { faction: 'english', tier: 2, x: 290, z: 320 },
    { faction: 'merchant', tier: 3, x: -360, z: 310 },
    { faction: 'spanish', tier: 2, x: 470, z: 180 },
    { faction: 'english', tier: 3, x: -490, z: -320 },
    { faction: 'merchant', tier: 2, x: 540, z: -120 },

    // --- 12 Outer Caribbean & Armada Warships ---
    { faction: 'spanish', tier: 3, x: -460, z: -560 },
    { faction: 'spanish', tier: 4, x: 520, z: -690 },
    { faction: 'english', tier: 3, x: 640, z: -380 },
    { faction: 'merchant', tier: 3, x: -640, z: 80 },
    { faction: 'spanish', tier: 4, x: -690, z: -520 },
    { faction: 'english', tier: 4, x: 220, z: -680 },
    { faction: 'merchant', tier: 2, x: 690, z: 260 },
    { faction: 'spanish', tier: 3, x: -240, z: 620 },
    { faction: 'english', tier: 3, x: 280, z: 610 },
    { faction: 'merchant', tier: 3, x: -620, z: 540 },
    { faction: 'spanish', tier: 4, x: 650, z: 560 },
    { faction: 'english', tier: 4, x: -40, z: -760 },
  ];

  specs.forEach((sp, i) => {
    const maxHull = PLAYER_SHIP_ASSETS[tierToId(sp.tier)].hullHP * 0.85;
    const names = FACTION_NAMES[sp.faction];
    fleet.push({
      id: `ai-${i}`,
      name: names[i % names.length],
      faction: sp.faction,
      tier: sp.tier,
      x: sp.x,
      z: sp.z,
      heading: (i * 1.1) % (Math.PI * 2),
      hull: maxHull,
      maxHull,
      sailHp: 100,
      crippled: false,
      sunk: false,
      aggro: false,
      speed: 8,
      sailState: 2,
      routeIdx: i % MERCHANT_ROUTES.length,
      waypointIdx: 0,
      reloadTimer: 2 + (i % 3),
      respawnTimer: 0,
      patrolAngle: i * 0.8,
    });
  });

  return fleet;
}

export const EnemyShips: React.FC = () => {
  const fleetRef = useRef<AIShipInternal[]>(createInitialFleet());
  const meshRefs = useRef<(THREE.Group | null)[]>([]);
  const syncTimerRef = useRef(0);
  const bountyShipRef = useRef<AIShipInternal | null>(null);

  const boardingSession = useGameStore((s) => s.boardingSession);
  const playMode = useGameStore((s) => s.playMode);
  const bountyStatus = useGameStore((s) => s.bountyStatus);
  const activeBounty = useGameStore((s) => s.activeBounty);

  // Spawn the active bounty target ship when a contract is accepted; remove it otherwise.
  useEffect(() => {
    if (bountyStatus !== 'active') {
      if (bountyShipRef.current) {
        bountyShipRef.current.sunk = true;
        bountyShipRef.current.respawnTimer = Number.POSITIVE_INFINITY;
        bountyShipRef.current = null;
      }
      return;
    }
    const tierCfg = PLAYER_SHIP_ASSETS[tierToId(activeBounty.tier)];
    const maxHull = tierCfg.hullHP * 0.85;
    const ship: AIShipInternal = {
      id: activeBounty.id,
      name: activeBounty.name,
      faction: activeBounty.faction,
      tier: activeBounty.tier,
      x: activeBounty.position[0],
      z: activeBounty.position[1],
      heading: activeBounty.heading,
      hull: maxHull,
      maxHull,
      sailHp: 100,
      crippled: false,
      sunk: false,
      aggro: true,
      speed: 7,
      sailState: 2,
      routeIdx: 0,
      waypointIdx: 0,
      reloadTimer: 2.5,
      respawnTimer: 0,
      patrolAngle: activeBounty.heading,
    };
    fleetRef.current.push(ship);
    bountyShipRef.current = ship;
    return () => {
      if (bountyShipRef.current) {
        bountyShipRef.current.sunk = true;
        bountyShipRef.current.respawnTimer = Number.POSITIVE_INFINITY;
        bountyShipRef.current = null;
      }
    };
  }, [bountyStatus, activeBounty]);

  useEffect(() => {
    registerEnemyHitHandler((enemyId, hullDmg, sailDmg) => {
      const ship = fleetRef.current.find((s) => s.id === enemyId);
      if (!ship || ship.sunk) return;

      ship.hull = Math.max(0, ship.hull - hullDmg);
      ship.sailHp = Math.max(0, ship.sailHp - sailDmg);
      ship.aggro = true;

      if (ship.faction !== 'spanish' && useProgressionStore.getState().wantedLevel < 5) {
        if (!ship.crippled && ship.hull < ship.maxHull * 0.65) {
          useProgressionStore.getState().addWanted(1);
        }
      }

      if (ship.hull <= 0) {
        const isBountyTarget = bountyShipRef.current ? ship.id === bountyShipRef.current.id : false;
        ship.sunk = true;
        ship.respawnTimer = isBountyTarget ? Number.POSITIVE_INFINITY : 28;
        const bounty = activeBounty;
        const rewardG = isBountyTarget ? bounty.sinkLoot.doubloons : 65 * ship.tier;
        const rewardS = isBountyTarget ? bounty.sinkLoot.scrap : 8 * ship.tier;
        const rewardCargo = isBountyTarget ? bounty.sinkLoot.cargo : ship.tier;
        useProgressionStore.getState().addLoot(rewardG, rewardS, rewardCargo);
        sfx.woodHit();
        sfx.deathCry();
        sfx.lootChime();
        const gs = useGameStore.getState();
        if (isBountyTarget) gs.markBountyTargetDestroyed(ship.id);
        gs.pushNotification(
          isBountyTarget
            ? `Sunk ${ship.name}! +${rewardG}g, +${rewardS} Scrap & +${rewardCargo} Cargo!`
            : `Sunk ${ship.name}! +${rewardG}g, +${rewardS} Scrap (Board for 2x!)`,
          'amber'
        );
      } else if (!ship.crippled && (ship.hull <= ship.maxHull * 0.28 || ship.sailHp <= 12)) {
        ship.crippled = true;
        ship.sailState = 0;
        useGameStore
          .getState()
          .pushNotification(`${ship.name} is CRIPPLED! Sail close & press [F] to Board!`, 'phosphor');
      }
    });

    return () => registerEnemyHitHandler(null);
  }, []);

  // Remove a captured contract ship permanently; ordinary boarding behavior is unchanged.
  useEffect(() => {
    if (playMode !== 'helm' || boardingSession !== null) return;
    const bountyShip = bountyShipRef.current;
    if (bountyShip && useGameStore.getState().bountyStatus === 'ready') {
      bountyShip.sunk = true;
      bountyShip.hull = 0;
      bountyShip.respawnTimer = Number.POSITIVE_INFINITY;
    }
  }, [playMode, boardingSession]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const gs = useGameStore.getState();
    const wanted = useProgressionStore.getState().wantedLevel;
    const [px, , pz] = gs.playerPos;

    for (let i = 0; i < fleetRef.current.length; i++) {
      const ship = fleetRef.current[i];
      const grp = meshRefs.current[i];
      const isBountyTarget = bountyShipRef.current ? ship.id === bountyShipRef.current.id : false;

      // Hide if sunk (bounty ships never respawn; ordinary ships respawn below)
      if (isBountyTarget && ship.sunk) {
        if (grp) grp.visible = false;
        continue;
      }

      // Hide if currently being boarded (BoardingEncounter renders it statically)
      const isCurrentlyBoarded =
        gs.playMode === 'boarding' && gs.boardingSession?.enemyShipId === ship.id;

      if (ship.sunk) {
        ship.respawnTimer -= dt;
        if (ship.respawnTimer <= 0) {
          // Respawn scaled by distance & wanted level
          const angle = Math.random() * Math.PI * 2;
          const dist = 360 + Math.random() * 420;
          ship.x = THREE.MathUtils.clamp(px + Math.cos(angle) * dist, -WORLD_HALF_SIZE + 90, WORLD_HALF_SIZE - 90);
          ship.z = THREE.MathUtils.clamp(pz + Math.sin(angle) * dist, -WORLD_HALF_SIZE + 90, WORLD_HALF_SIZE - 90);
          const worldDist = Math.hypot(ship.x, ship.z);
          const scaledTier = Math.min(
            4,
            Math.max(1, Math.round(1 + worldDist / 380 + wanted * 0.35))
          ) as 1 | 2 | 3 | 4;
          ship.tier = scaledTier;
          ship.maxHull = PLAYER_SHIP_ASSETS[tierToId(scaledTier)].hullHP * 0.85;
          ship.hull = ship.maxHull;
          ship.sailHp = 100;
          ship.crippled = false;
          ship.sunk = false;
          ship.aggro = false;
          ship.sailState = 2;
        }
        if (grp) grp.visible = false;
        continue;
      }

      if (isCurrentlyBoarded) {
        if (grp) grp.visible = false;
        continue;
      }

      let distToPlayer = Math.hypot(px - ship.x, pz - ship.z);
      // 860m proximity leash keeps non-aggroed ocean traffic active near the player
      if (!ship.aggro && !ship.crippled && distToPlayer > 860) {
        const leashAngle = ((i * 2.39996) % (Math.PI * 2));
        const leashDist = 340 + (i % 6) * 52;
        ship.x = THREE.MathUtils.clamp(
          px + Math.cos(leashAngle) * leashDist,
          -WORLD_HALF_SIZE + 90,
          WORLD_HALF_SIZE - 90
        );
        ship.z = THREE.MathUtils.clamp(
          pz + Math.sin(leashAngle) * leashDist,
          -WORLD_HALF_SIZE + 90,
          WORLD_HALF_SIZE - 90
        );
        distToPlayer = Math.hypot(px - ship.x, pz - ship.z);
      }

      if (grp) grp.visible = distToPlayer < 980;

      const tierCfg = PLAYER_SHIP_ASSETS[tierToId(ship.tier)];

      if (gs.playMode === 'helm' && !ship.crippled) {
        const angleToPlayer = Math.atan2(px - ship.x, pz - ship.z);

        // Faction AI Behavior
        if (ship.faction === 'english' && wanted >= 1 && distToPlayer < 220) {
          ship.aggro = true;
        }
        if (ship.faction === 'spanish' && (wanted >= 2 || distToPlayer < 160) && distToPlayer < 240) {
          ship.aggro = true;
        }

        let desiredHeading = ship.heading;
        if (ship.faction === 'merchant') {
          if (ship.aggro && distToPlayer < 260) {
            // Flee downwind / away from player
            desiredHeading = angleToPlayer + Math.PI;
          } else {
            const route = MERCHANT_ROUTES[ship.routeIdx];
            const wp = route[ship.waypointIdx];
            if (Math.hypot(wp[0] - ship.x, wp[1] - ship.z) < 35) {
              ship.waypointIdx = (ship.waypointIdx + 1) % route.length;
            }
            desiredHeading = Math.atan2(wp[0] - ship.x, wp[1] - ship.z);
          }
        } else if (ship.aggro && distToPlayer < 320) {
          // Broadside circling maneuver (~55m range)
          const orbitSign = i % 2 === 0 ? 1 : -1;
          desiredHeading =
            distToPlayer > 68
              ? angleToPlayer
              : angleToPlayer + orbitSign * (Math.PI * 0.48);

          // Fire broadsides when in range
          ship.reloadTimer -= dt;
          if (ship.reloadTimer <= 0 && distToPlayer < 110) {
            ship.reloadTimer = 3.4 - ship.tier * 0.25;
            const shotDir = new THREE.Vector3(px - ship.x, 0, pz - ship.z).normalize();
            const origin = new THREE.Vector3(ship.x, 2.2, ship.z);
            navalProjectiles.spawnShot({
              owner: 'enemy',
              ownerId: ship.id,
              ammo: 'round',
              damage: 10 + ship.tier * 5,
              sailDamage: 0,
              origin,
              velocity: new THREE.Vector3(
                shotDir.x * 24 + (Math.random() - 0.5) * 2.5,
                6.8,
                shotDir.z * 24 + (Math.random() - 0.5) * 2.5
              ),
            });
            sfx.cannonFire(distToPlayer);
          }
        } else {
          // Gentle patrol circle
          ship.patrolAngle += dt * 0.12;
          desiredHeading = ship.patrolAngle;
        }

        // Smooth turn toward desiredHeading
        let diff = desiredHeading - ship.heading;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        ship.heading += THREE.MathUtils.clamp(diff, -0.55 * dt, 0.55 * dt);

        const sailFactor = Math.max(0.15, ship.sailHp / 100);
        const targetSpd = tierCfg.baseSpeed * 0.52 * sailFactor;
        ship.speed = THREE.MathUtils.lerp(ship.speed, targetSpd, dt * 1.5);
        ship.x += Math.sin(ship.heading) * ship.speed * dt;
        ship.z += Math.cos(ship.heading) * ship.speed * dt;

        // Avoid islands
        for (let k = 0; k < ALL_ISLAND_OBSTACLES.length; k++) {
          const isl = ALL_ISLAND_OBSTACLES[k];
          const minR = isl.radius + 14;
          const dx = ship.x - isl.x;
          const dz = ship.z - isl.z;
          const d = Math.hypot(dx, dz);
          if (d < minR && d > 0.01) {
            ship.x = isl.x + (dx / d) * minR;
            ship.z = isl.z + (dz / d) * minR;
            ship.heading += Math.PI * 0.4;
          }
        }
      } else if (ship.crippled) {
        ship.speed = THREE.MathUtils.lerp(ship.speed, 0, dt * 2);
      }

      if (grp) {
        const buoy = sampleShipBuoyancy(
          ship.x,
          ship.z,
          ship.heading,
          tierCfg.deck.length,
          tierCfg.deck.width,
          t + i
        );
        grp.position.set(ship.x, buoy.y, ship.z);
        grp.rotation.set(buoy.pitch, ship.heading, buoy.roll);
      }
    }

    // Sync lightweight snapshots to Zustand every 150ms for radar, sea chart & spyglass
    syncTimerRef.current += dt;
    if (syncTimerRef.current >= 0.15) {
      syncTimerRef.current = 0;
      gs.setEnemySnapshots(
        fleetRef.current.map((s) => ({
            id: s.id,
            name: s.name,
            faction: s.faction,
            tier: s.tier,
            x: s.x,
            z: s.z,
            heading: s.heading,
            hull: s.hull,
            maxHull: s.maxHull,
            sailHp: s.sailHp,
            crippled: s.crippled,
            sunk: s.sunk,
            aggro: s.aggro,
          }))
      );
    }
  });

  return (
    <group>
      {fleetRef.current.map((ship, idx) => (
        <group
          key={ship.id}
          ref={(el) => {
            meshRefs.current[idx] = el;
          }}
          position={[ship.x, 0, ship.z]}
        >
          {bountyShipRef.current && ship.id === bountyShipRef.current.id && (
            <group position={[0, 24, 0]}>
              <mesh rotation={[0, 0, Math.PI / 4]}>
                <octahedronGeometry args={[1.1, 0]} />
                <meshBasicMaterial color="#FFB000" depthTest={false} />
              </mesh>
              <pointLight color="#FFB000" intensity={3} distance={18} />
            </group>
          )}
          <ShipVisual
            tier={tierToId(ship.tier)}
            faction={ship.faction}
            sailState={ship.sailState}
            sailHpPct={ship.sailHp / 100}
            crippled={ship.crippled}
            renderGLB
          />
        </group>
      ))}
    </group>
  );
};
