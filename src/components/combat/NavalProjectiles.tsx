import React, { useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGameStore, type AmmoType } from '../../stores/useGameStore';
import { sampleOceanHeight } from '../../utils/oceanMath';
import { sfx } from '../../utils/soundEffects';

export interface ActiveProjectile {
  id: number;
  owner: 'player' | 'enemy';
  ownerId: string;
  ammo: AmmoType;
  damage: number;
  sailDamage: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

export interface FxBurst {
  id: number;
  kind: 'smoke' | 'splash' | 'hit';
  pos: THREE.Vector3;
  age: number;
  maxAge: number;
}

class NavalProjectileManager {
  projectiles: ActiveProjectile[] = [];
  bursts: FxBurst[] = [];
  private seq = 1;

  spawnShot(params: {
    owner: 'player' | 'enemy';
    ownerId: string;
    ammo: AmmoType;
    damage: number;
    sailDamage: number;
    origin: THREE.Vector3;
    velocity: THREE.Vector3;
  }) {
    this.projectiles.push({
      id: this.seq++,
      owner: params.owner,
      ownerId: params.ownerId,
      ammo: params.ammo,
      damage: params.damage,
      sailDamage: params.sailDamage,
      pos: params.origin.clone(),
      vel: params.velocity.clone(),
      life: 3.4,
    });
    this.spawnBurst('smoke', params.origin.clone(), 0.45);
  }

  spawnBurst(kind: FxBurst['kind'], pos: THREE.Vector3, maxAge = 0.6) {
    this.bursts.push({
      id: this.seq++,
      kind,
      pos,
      age: 0,
      maxAge,
    });
    if (this.bursts.length > 70) {
      this.bursts.shift();
    }
  }
}

export const navalProjectiles = new NavalProjectileManager();

// Shared enemy hit callback registered by EnemyShips
type EnemyHitCallback = (
  enemyId: string,
  hullDmg: number,
  sailDmg: number,
  hitPos: THREE.Vector3
) => void;
let onEnemyHitCb: EnemyHitCallback | null = null;
export function registerEnemyHitHandler(cb: EnemyHitCallback | null) {
  onEnemyHitCb = cb;
}

export const NavalProjectiles: React.FC = () => {
  const projGroupRef = useRef<THREE.Group>(null);
  const fxGroupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const gs = useGameStore.getState();

    // Update projectiles
    for (let i = navalProjectiles.projectiles.length - 1; i >= 0; i--) {
      const p = navalProjectiles.projectiles[i];
      p.life -= dt;
      p.vel.y -= 13.5 * dt;
      p.pos.addScaledVector(p.vel, dt);

      let remove = p.life <= 0;

      // Hit Player Ship
      if (!remove && p.owner === 'enemy') {
        const dx = p.pos.x - gs.playerPos[0];
        const dz = p.pos.z - gs.playerPos[2];
        if (dx * dx + dz * dz < 22 && p.pos.y < 5.5) {
          gs.damagePlayerHull(p.damage);
          navalProjectiles.spawnBurst('hit', p.pos.clone(), 0.55);
          sfx.woodHit();
          remove = true;
        }
      }

      // Hit Enemy Ship
      if (!remove && p.owner === 'player') {
        for (let eIdx = 0; eIdx < gs.enemySnapshots.length; eIdx++) {
          const enemy = gs.enemySnapshots[eIdx];
          if (enemy.sunk) continue;
          const dx = p.pos.x - enemy.x;
          const dz = p.pos.z - enemy.z;
          const hitRadius = 4.2 + enemy.tier * 1.4;
          if (dx * dx + dz * dz < hitRadius * hitRadius && p.pos.y < 7.5) {
            onEnemyHitCb?.(enemy.id, p.damage, p.sailDamage, p.pos.clone());
            navalProjectiles.spawnBurst('hit', p.pos.clone(), 0.55);
            sfx.woodHit();
            remove = true;
            break;
          }
        }
      }

      // Hit Ocean Surface
      if (!remove) {
        const waveY = sampleOceanHeight(p.pos.x, p.pos.z, t);
        if (p.pos.y <= waveY) {
          navalProjectiles.spawnBurst('splash', new THREE.Vector3(p.pos.x, waveY, p.pos.z), 0.55);
          sfx.waterSplash();
          remove = true;
        }
      }

      if (remove) {
        navalProjectiles.projectiles.splice(i, 1);
      }
    }

    // Update FX bursts
    for (let i = navalProjectiles.bursts.length - 1; i >= 0; i--) {
      const b = navalProjectiles.bursts[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        navalProjectiles.bursts.splice(i, 1);
      }
    }

    // Sync Instanced/Child meshes imperatively for 0 React re-renders per frame
    if (projGroupRef.current) {
      const children = projGroupRef.current.children as THREE.Mesh[];
      for (let i = 0; i < children.length; i++) {
        const m = children[i];
        const p = navalProjectiles.projectiles[i];
        if (p) {
          m.visible = true;
          m.position.copy(p.pos);
          const mat = m.material as THREE.MeshStandardMaterial;
          mat.color.set(p.ammo === 'chain' ? '#FFB000' : '#1E242B');
          mat.emissive.set(p.ammo === 'chain' ? '#FF7700' : '#000000');
          m.scale.setScalar(p.ammo === 'chain' ? 1.25 : 1.0);
        } else {
          m.visible = false;
        }
      }
    }

    if (fxGroupRef.current) {
      const children = fxGroupRef.current.children as THREE.Mesh[];
      for (let i = 0; i < children.length; i++) {
        const m = children[i];
        const b = navalProjectiles.bursts[i];
        if (b) {
          const pct = b.age / b.maxAge;
          m.visible = true;
          m.position.copy(b.pos);
          m.position.y += pct * (b.kind === 'splash' ? 2.4 : 1.2);
          const s =
            b.kind === 'splash'
              ? 0.5 + Math.sin(pct * Math.PI) * 1.8
              : 0.4 + pct * 1.9;
          m.scale.setScalar(s);
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.opacity = 1 - pct;
          mat.color.set(
            b.kind === 'splash' ? '#D6F5FF' : b.kind === 'hit' ? '#FF7B00' : '#C8C8C8'
          );
        } else {
          m.visible = false;
        }
      }
    }
  });

  return (
    <>
      <group ref={projGroupRef}>
        {Array.from({ length: 48 }).map((_, i) => (
          <mesh key={i} visible={false}>
            <sphereGeometry args={[0.28, 8, 8]} />
            <meshStandardMaterial color="#1E242B" roughness={0.5} metalness={0.6} />
          </mesh>
        ))}
      </group>
      <group ref={fxGroupRef}>
        {Array.from({ length: 64 }).map((_, i) => (
          <mesh key={i} visible={false}>
            <sphereGeometry args={[0.6, 7, 7]} />
            <meshBasicMaterial transparent opacity={0.8} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </>
  );
};
