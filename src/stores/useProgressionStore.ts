import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  PLAYER_SHIP_ASSETS,
  type CharacterId,
  type ShipTierId,
} from '../config/assets';
import { CHART_SECTOR_SIZE, WORLD_HALF_SIZE } from '../config/world';

export type UpgradeKey = 'cannons' | 'hull' | 'sails' | 'captainGear';

export interface UpgradeLevels {
  cannons: number; // 1..5
  hull: number; // 1..5
  sails: number; // 1..5
  captainGear: number; // 1..5
}

interface ProgressionState {
  selectedCharacter: CharacterId;
  doubloons: number;
  salvageScrap: number;
  stolenCargo: number;
  repairKits: number;
  currentShipTier: ShipTierId;
  ownedShips: ShipTierId[];
  upgrades: UpgradeLevels;
  wantedLevel: number; // 0..5
  discoveredPorts: string[];
  discoveredIslands: string[];
  exploredSectors: string[];

  setSelectedCharacter: (id: CharacterId) => void;
  addLoot: (doubloons: number, scrap: number, cargo?: number) => void;
  addWanted: (delta: number) => void;
  buyShip: (tier: ShipTierId) => { ok: boolean; reason?: string };
  selectShip: (tier: ShipTierId) => void;
  buyUpgrade: (key: UpgradeKey) => { ok: boolean; reason?: string };
  sellCargo: (bonusMultiplier: number) => number;
  buyRepairKit: () => boolean;
  consumeRepairKit: () => boolean;
  payOffWanted: (discountMultiplier: number) => boolean;
  discoverPort: (portId: string) => void;
  discoverIsland: (islandId: string) => void;
  revealWorldPosition: (x: number, z: number) => void;
  resetVoyage: () => void;
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): { doubloons: number; scrap: number } {
  const base = key === 'cannons' ? 140 : key === 'hull' ? 120 : key === 'sails' ? 110 : 100;
  return {
    doubloons: Math.round(base * currentLevel * 1.35),
    scrap: Math.round(10 * currentLevel * 1.4),
  };
}

export function getEffectiveShipStats(tier: ShipTierId, upgrades: UpgradeLevels) {
  const base = PLAYER_SHIP_ASSETS[tier];
  const hullMultiplier = 1 + (upgrades.hull - 1) * 0.22;
  const speedMultiplier = 1 + (upgrades.sails - 1) * 0.1;
  const turnMultiplier = 1 + (upgrades.sails - 1) * 0.08;
  const cannonDamageMultiplier = 1 + (upgrades.cannons - 1) * 0.2;
  const reloadMultiplier = Math.max(0.65, 1 - (upgrades.cannons - 1) * 0.07);
  const captainMaxHp = 100 + (upgrades.captainGear - 1) * 25;
  const cutlassDamage = 28 + (upgrades.captainGear - 1) * 9;
  const pistolDamage = 48 + (upgrades.captainGear - 1) * 14;

  return {
    maxHull: Math.round(base.hullHP * hullMultiplier),
    maxSpeed: base.baseSpeed * speedMultiplier,
    turnRate: base.turnRate * turnMultiplier,
    cannonDamage: Math.round(32 * cannonDamageMultiplier),
    chainSailDamage: Math.round(38 * cannonDamageMultiplier),
    reloadSeconds: base.reloadSeconds * reloadMultiplier,
    cargoCapacity: base.cargoCapacity + (upgrades.hull - 1) * 4,
    captainMaxHp,
    cutlassDamage,
    pistolDamage,
  };
}

function posToSectorKey(x: number, z: number): string {
  const sx = Math.floor((x + WORLD_HALF_SIZE) / CHART_SECTOR_SIZE);
  const sz = Math.floor((z + WORLD_HALF_SIZE) / CHART_SECTOR_SIZE);
  return `${sx},${sz}`;
}

const INITIAL_STATE = {
  selectedCharacter: 'james' as CharacterId,
  doubloons: 180,
  salvageScrap: 18,
  stolenCargo: 0,
  repairKits: 2,
  currentShipTier: 'sloop' as ShipTierId,
  ownedShips: ['sloop'] as ShipTierId[],
  upgrades: { cannons: 1, hull: 1, sails: 1, captainGear: 1 },
  wantedLevel: 0,
  discoveredPorts: ['port_haven'],
  discoveredIslands: ['isl_1', 'isl_2', 'isl_3', 'isl_4', 'isl_5', 'isl_6', 'isl_7'],
  exploredSectors: ['5,5', '4,5', '5,4', '4,4'],
};

export const useProgressionStore = create<ProgressionState>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      setSelectedCharacter: (selectedCharacter) => set({ selectedCharacter }),

      addLoot: (doubloons, scrap, cargo = 0) =>
        set((s) => {
          const stats = getEffectiveShipStats(s.currentShipTier, s.upgrades);
          return {
            doubloons: s.doubloons + Math.max(0, Math.round(doubloons)),
            salvageScrap: s.salvageScrap + Math.max(0, Math.round(scrap)),
            stolenCargo: Math.min(stats.cargoCapacity, s.stolenCargo + Math.max(0, Math.round(cargo))),
          };
        }),

      addWanted: (delta) =>
        set((s) => ({
          wantedLevel: Math.max(0, Math.min(5, s.wantedLevel + delta)),
        })),

      buyShip: (tier) => {
        const s = get();
        if (s.ownedShips.includes(tier)) {
          set({ currentShipTier: tier });
          return { ok: true };
        }
        const cost = PLAYER_SHIP_ASSETS[tier].cost;
        if (s.doubloons < cost.doubloons || s.salvageScrap < cost.scrap) {
          return { ok: false, reason: 'Insufficient Doubloons or Salvage Scrap' };
        }
        set({
          doubloons: s.doubloons - cost.doubloons,
          salvageScrap: s.salvageScrap - cost.scrap,
          ownedShips: [...s.ownedShips, tier],
          currentShipTier: tier,
        });
        return { ok: true };
      },

      selectShip: (tier) => {
        if (get().ownedShips.includes(tier)) {
          set({ currentShipTier: tier });
        }
      },

      buyUpgrade: (key) => {
        const s = get();
        const lvl = s.upgrades[key];
        if (lvl >= 5) return { ok: false, reason: 'Already at Max Level 5' };
        const cost = getUpgradeCost(key, lvl);
        if (s.doubloons < cost.doubloons || s.salvageScrap < cost.scrap) {
          return { ok: false, reason: 'Insufficient Doubloons or Salvage Scrap' };
        }
        set({
          doubloons: s.doubloons - cost.doubloons,
          salvageScrap: s.salvageScrap - cost.scrap,
          upgrades: { ...s.upgrades, [key]: lvl + 1 },
        });
        return { ok: true };
      },

      sellCargo: (bonusMultiplier) => {
        const s = get();
        if (s.stolenCargo <= 0) return 0;
        const payout = Math.round(s.stolenCargo * 24 * bonusMultiplier);
        set({
          doubloons: s.doubloons + payout,
          stolenCargo: 0,
        });
        return payout;
      },

      buyRepairKit: () => {
        const s = get();
        const cost = 45;
        if (s.doubloons < cost || s.repairKits >= 6) return false;
        set({ doubloons: s.doubloons - cost, repairKits: s.repairKits + 1 });
        return true;
      },

      consumeRepairKit: () => {
        const s = get();
        if (s.repairKits <= 0) return false;
        set({ repairKits: s.repairKits - 1 });
        return true;
      },

      payOffWanted: (discountMultiplier) => {
        const s = get();
        if (s.wantedLevel <= 0) return false;
        const bribeCost = Math.round(s.wantedLevel * 90 * discountMultiplier);
        if (s.doubloons < bribeCost) return false;
        set({ doubloons: s.doubloons - bribeCost, wantedLevel: 0 });
        return true;
      },

      discoverPort: (portId) =>
        set((s) =>
          s.discoveredPorts.includes(portId)
            ? s
            : { discoveredPorts: [...s.discoveredPorts, portId] }
        ),

      discoverIsland: (islandId) =>
        set((s) =>
          (s.discoveredIslands ?? []).includes(islandId)
            ? s
            : { discoveredIslands: [...(s.discoveredIslands ?? []), islandId] }
        ),

      revealWorldPosition: (x, z) => {
        const key = posToSectorKey(x, z);
        const s = get();
        if (!s.exploredSectors.includes(key)) {
          set({ exploredSectors: [...s.exploredSectors, key] });
        }
      },

      resetVoyage: () => set({ ...INITIAL_STATE }),
    }),
    {
      name: 'pirate-pwa-progression-v1',
    }
  )
);
