import React from 'react';
import { Coins, Hammer, ShieldAlert, Ship, Sword, Wrench, X } from 'lucide-react';
import { PLAYER_SHIP_ASSETS, SHIP_TIER_ORDER, type ShipTierId } from '../../config/assets';
import { PORTS } from '../../config/world';
import { useGameStore } from '../../stores/useGameStore';
import {
  getEffectiveShipStats,
  getUpgradeCost,
  useProgressionStore,
  type UpgradeKey,
} from '../../stores/useProgressionStore';
import { sfx } from '../../utils/soundEffects';

const UPGRADE_META: { key: UpgradeKey; label: string; desc: string }[] = [
  { key: 'cannons', label: 'Broadside Cannons', desc: '+20% damage & faster reload per level' },
  { key: 'hull', label: 'Hull Armor', desc: '+22% Max Hull HP & +4 Cargo Hold' },
  { key: 'sails', label: 'Sails & Rudder', desc: '+10% top speed & +8% turn rate' },
  { key: 'captainGear', label: "Captain's Gear", desc: '+25 HP, +9 Cutlass, +14 Flintlock DMG' },
];

export const PortShopModals: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const dockedPortId = useGameStore((s) => s.dockedPortId);
  const playerHull = useGameStore((s) => s.playerHull);
  const playerMaxHull = useGameStore((s) => s.playerMaxHull);
  const healPlayerHull = useGameStore((s) => s.healPlayerHull);
  const resetPlayerShipForTier = useGameStore((s) => s.resetPlayerShipForTier);
  const pushNotification = useGameStore((s) => s.pushNotification);

  const doubloons = useProgressionStore((s) => s.doubloons);
  const salvageScrap = useProgressionStore((s) => s.salvageScrap);
  const stolenCargo = useProgressionStore((s) => s.stolenCargo);
  const repairKits = useProgressionStore((s) => s.repairKits);
  const wantedLevel = useProgressionStore((s) => s.wantedLevel);
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const ownedShips = useProgressionStore((s) => s.ownedShips);
  const upgrades = useProgressionStore((s) => s.upgrades);
  const buyShip = useProgressionStore((s) => s.buyShip);
  const selectShip = useProgressionStore((s) => s.selectShip);
  const buyUpgrade = useProgressionStore((s) => s.buyUpgrade);
  const sellCargo = useProgressionStore((s) => s.sellCargo);
  const buyRepairKit = useProgressionStore((s) => s.buyRepairKit);
  const payOffWanted = useProgressionStore((s) => s.payOffWanted);

  if (activeModal !== 'shipwright' && activeModal !== 'quartermaster') return null;

  const port = PORTS.find((p) => p.id === dockedPortId) ?? PORTS[0];

  const handleHullRepair = () => {
    const missing = Math.max(0, playerMaxHull - playerHull);
    if (missing <= 0) return;
    const cost = Math.max(10, Math.round(missing * 0.2));
    if (doubloons < cost) {
      pushNotification(`Need ${cost}g to repair hull.`, 'crimson');
      return;
    }
    useProgressionStore.setState((s) => ({ doubloons: s.doubloons - cost }));
    healPlayerHull(missing);
    sfx.lootChime();
    pushNotification('Ship hull fully repaired!', 'phosphor');
  };

  const handleBuyOrEquipShip = (tier: ShipTierId) => {
    const res = buyShip(tier);
    if (!res.ok) {
      pushNotification(res.reason || 'Cannot purchase ship', 'crimson');
      return;
    }
    selectShip(tier);
    const nextStats = getEffectiveShipStats(tier, useProgressionStore.getState().upgrades);
    resetPlayerShipForTier(tier, nextStats.maxHull);
    sfx.lootChime();
    pushNotification(`Commanding ${PLAYER_SHIP_ASSETS[tier].name}!`, 'phosphor');
  };

  const handleBuyUpgrade = (key: UpgradeKey) => {
    const res = buyUpgrade(key);
    if (!res.ok) {
      pushNotification(res.reason || 'Cannot upgrade', 'crimson');
      return;
    }
    const nextState = useProgressionStore.getState();
    const nextStats = getEffectiveShipStats(nextState.currentShipTier, nextState.upgrades);
    useGameStore.getState().setShipTelemetry({ playerMaxHull: nextStats.maxHull });
    if (key === 'hull') healPlayerHull(40);
    sfx.lootChime();
  };

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
    >
      <div className="amoled-panel rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden font-mono">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#6b4f36]/25">
          <div>
            <div className="text-[11px] text-[#6b4f36]/80 uppercase">{port.name}</div>
            <h2 className="text-base font-bold text-[#c9a66b] uppercase">
              {activeModal === 'shipwright'
                ? 'Shipwright Drydock & FTL Upgrades'
                : 'Quartermaster & Tavern'}
            </h2>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span className="text-[#c9a66b] font-bold">{doubloons}g</span>
            <span className="text-[#6b4f36] font-bold">{salvageScrap} SCRAP</span>
            <button
              type="button"
              onClick={() => setActiveModal('none')}
              className="p-1.5 rounded-lg text-[#3d2e1e]/70 hover:text-[#3d2e1e] hover:bg-[#e6d5bd]/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        {activeModal === 'shipwright' ? (
          <div className="p-4 sm:p-5 overflow-y-auto space-y-5">
            {/* Hull Repair Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-black border border-[#8c7458]/15">
              <div className="text-xs">
                <span className="text-[#3d2e1e]/60">CURRENT HULL: </span>
                <span className="text-[#6b4f36] font-bold">
                  {Math.round(playerHull)} / {playerMaxHull}
                </span>
              </div>
              <button
                type="button"
                onClick={handleHullRepair}
                disabled={playerHull >= playerMaxHull}
                className="px-4 py-1.5 rounded-lg bg-[#6b4f36] text-black text-xs font-bold disabled:opacity-35"
              >
                REPAIR FULL HULL (
                {playerHull >= playerMaxHull
                  ? 'FULL'
                  : `${Math.max(10, Math.round((playerMaxHull - playerHull) * 0.2))}g`}
                )
              </button>
            </div>

            {/* 4-Tier Ship Hangar */}
            <div>
              <h3 className="text-xs uppercase tracking-wider text-[#3d2e1e]/60 mb-2.5 flex items-center gap-2">
                <Ship className="w-4 h-4 text-[#6b4f36]" /> Warship Tiers (1–4)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {SHIP_TIER_ORDER.map((tierId) => {
                  const cfg = PLAYER_SHIP_ASSETS[tierId];
                  const owned = ownedShips.includes(tierId);
                  const active = currentShipTier === tierId;
                  return (
                    <div
                      key={tierId}
                      className={`p-3 rounded-xl border flex flex-col justify-between gap-2 ${
                        active
                          ? 'bg-[#6b4f36]/10 border-[#6b4f36]'
                          : 'bg-black/80 border-[#8c7458]/15'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-[#c9a66b] font-bold">TIER {cfg.tier}</span>
                          {active && <span className="text-[#6b4f36]">EQUIPPED</span>}
                        </div>
                        <div className="text-sm font-bold text-[#3d2e1e] mt-0.5">{cfg.name}</div>
                        <div className="text-[10px] text-[#3d2e1e]/55 mb-2">{cfg.subtitle}</div>
                        <div className="space-y-0.5 text-[10px] text-[#3d2e1e]/75">
                          <div>Broadside: {cfg.cannonsPerSide}x2 Cannons</div>
                          <div>Base Hull: {cfg.hullHP} HP</div>
                          <div>Speed: {cfg.baseSpeed} kts · Cargo: {cfg.cargoCapacity}</div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleBuyOrEquipShip(tierId)}
                        disabled={active}
                        className={`w-full py-1.5 rounded-lg text-[11px] font-bold border ${
                          active
                            ? 'border-[#6b4f36]/40 text-[#6b4f36]/60'
                            : owned
                            ? 'border-[#6b4f36] text-[#6b4f36] hover:bg-[#6b4f36]/15'
                            : 'border-[#c9a66b] text-[#c9a66b] hover:bg-[#c9a66b]/15'
                        }`}
                      >
                        {active
                          ? 'ACTIVE SHIP'
                          : owned
                          ? 'BOARD & EQUIP'
                          : `BUY ${cfg.cost.doubloons}g · ${cfg.cost.scrap} SCRAP`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* FTL-Style System Upgrades */}
            <div>
              <h3 className="text-xs uppercase tracking-wider text-[#3d2e1e]/60 mb-2.5 flex items-center gap-2">
                <Hammer className="w-4 h-4 text-[#c9a66b]" /> Ship & Captain Systems (Levels 1–5)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {UPGRADE_META.map((u) => {
                  const lvl = upgrades[u.key];
                  const cost = getUpgradeCost(u.key, lvl);
                  const maxed = lvl >= 5;
                  return (
                    <div
                      key={u.key}
                      className="p-3 rounded-xl bg-black/80 border border-[#8c7458]/15 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="text-xs font-bold text-[#3d2e1e] flex items-center gap-2">
                          {u.key === 'captainGear' && <Sword className="w-3.5 h-3.5 text-[#c9a66b]" />}
                          {u.label}
                        </div>
                        <div className="text-[10px] text-[#3d2e1e]/55">{u.desc}</div>
                        <div className="flex items-center gap-1 pt-1">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <span
                              key={i}
                              className={`h-2 w-6 rounded-sm ${
                                i < lvl ? 'bg-[#6b4f36]' : 'bg-[#e6d5bd]/10'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={maxed}
                        onClick={() => handleBuyUpgrade(u.key)}
                        className="shrink-0 px-3 py-2 rounded-lg border border-[#c9a66b]/70 text-[#c9a66b] text-[10px] font-bold hover:bg-[#c9a66b]/15 disabled:opacity-35"
                      >
                        {maxed ? 'MAX' : `${cost.doubloons}g / ${cost.scrap}S`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Sell Stolen Cargo */}
            <div className="p-4 rounded-xl bg-black/80 border border-[#8c7458]/15 flex flex-col justify-between gap-4">
              <div>
                <Coins className="w-6 h-6 text-[#c9a66b] mb-2" />
                <div className="text-sm font-bold text-[#3d2e1e]">Sell Stolen Cargo</div>
                <p className="text-[11px] text-[#3d2e1e]/60 mt-1">
                  Port Rate: {Math.round(port.cargoBonusMultiplier * 100)}% (
                  {Math.round(24 * port.cargoBonusMultiplier)}g per crate).
                </p>
                <div className="mt-3 text-xs text-[#6b4f36]">
                  Cargo Hold: {stolenCargo} crates
                </div>
              </div>
              <button
                type="button"
                disabled={stolenCargo <= 0}
                onClick={() => {
                  const earned = sellCargo(port.cargoBonusMultiplier);
                  if (earned > 0) {
                    sfx.lootChime();
                    pushNotification(`Sold cargo for +${earned} Doubloons!`, 'amber');
                  }
                }}
                className="w-full py-2 rounded-lg bg-[#c9a66b] text-black text-xs font-bold disabled:opacity-35"
              >
                SELL ALL (+{Math.round(stolenCargo * 24 * port.cargoBonusMultiplier)}g)
              </button>
            </div>

            {/* Buy Hull Repair Kits */}
            <div className="p-4 rounded-xl bg-black/80 border border-[#8c7458]/15 flex flex-col justify-between gap-4">
              <div>
                <Wrench className="w-6 h-6 text-[#6b4f36] mb-2" />
                <div className="text-sm font-bold text-[#3d2e1e]">Hull Repair Timber</div>
                <p className="text-[11px] text-[#3d2e1e]/60 mt-1">
                  Emergency patch kits usable at sea [R] to restore +35% Hull HP.
                </p>
                <div className="mt-3 text-xs text-[#6b4f36]">Carried: {repairKits} / 6</div>
              </div>
              <button
                type="button"
                disabled={repairKits >= 6 || doubloons < 45}
                onClick={() => {
                  if (buyRepairKit()) {
                    sfx.lootChime();
                    pushNotification('Bought Hull Repair Kit', 'phosphor');
                  }
                }}
                className="w-full py-2 rounded-lg border border-[#6b4f36] text-[#6b4f36] text-xs font-bold hover:bg-[#6b4f36]/15 disabled:opacity-35"
              >
                BUY KIT (45g)
              </button>
            </div>

            {/* Bribe Wanted Level */}
            <div className="p-4 rounded-xl bg-black/80 border border-[#8c7458]/15 flex flex-col justify-between gap-4">
              <div>
                <ShieldAlert className="w-6 h-6 text-[#FF3344] mb-2" />
                <div className="text-sm font-bold text-[#3d2e1e]">Clear Admiralty Bounty</div>
                <p className="text-[11px] text-[#3d2e1e]/60 mt-1">
                  Bribe harbor officials to erase your Wanted/Notoriety level.
                </p>
                <div className="mt-3 text-xs text-[#FF3344]">Wanted Level: {wantedLevel} / 5</div>
              </div>
              <button
                type="button"
                disabled={wantedLevel <= 0}
                onClick={() => {
                  if (payOffWanted(port.bribeDiscountMultiplier)) {
                    sfx.lootChime();
                    pushNotification('Wanted bounty cleared!', 'phosphor');
                  } else {
                    pushNotification('Not enough Doubloons to pay bribe.', 'crimson');
                  }
                }}
                className="w-full py-2 rounded-lg border border-[#FF3344] text-[#FF3344] text-xs font-bold hover:bg-[#FF3344]/15 disabled:opacity-35"
              >
                {wantedLevel <= 0
                  ? 'NO BOUNTY'
                  : `PAY BRIBE (${Math.round(wantedLevel * 90 * port.bribeDiscountMultiplier)}g)`}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
