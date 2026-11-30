import React from 'react';
import {
  Anchor,
  Compass,
  Eye,
  Flame,
  Gamepad2,
  Home,
  Map as MapIcon,
  Shield,
  Skull,
  Target as TargetIcon,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { PLAYER_SHIP_ASSETS } from '../../config/assets';
import { PORTS, SCATTERED_ISLANDS } from '../../config/world';
import { useGameStore } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';
import { getEffectiveShipStats, useProgressionStore } from '../../stores/useProgressionStore';

export const HudOverlay: React.FC = () => {
  const playMode = useGameStore((s) => s.playMode);
  const cameraView = useGameStore((s) => s.cameraView);
  const cycleCameraView = useGameStore((s) => s.cycleCameraView);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setScreen = useGameStore((s) => s.setScreen);
  const graphicsQuality = useGameStore((s) => s.graphicsQuality);
  const setGraphicsQuality = useGameStore((s) => s.setGraphicsQuality);
  const soundMuted = useGameStore((s) => s.soundMuted);
  const toggleSoundMuted = useGameStore((s) => s.toggleSoundMuted);

  const playerPos = useGameStore((s) => s.playerPos);
  const playerHeading = useGameStore((s) => s.playerHeading);
  const playerSpeed = useGameStore((s) => s.playerSpeed);
  const sailState = useGameStore((s) => s.sailState);
  const ammoType = useGameStore((s) => s.ammoType);
  const setAmmoType = useGameStore((s) => s.setAmmoType);
  const playerHull = useGameStore((s) => s.playerHull);
  const playerMaxHull = useGameStore((s) => s.playerMaxHull);
  const portReloadPct = useGameStore((s) => s.portReloadPct);
  const starboardReloadPct = useGameStore((s) => s.starboardReloadPct);
  const windAngle = useGameStore((s) => s.windAngle);
  const charHp = useGameStore((s) => s.charHp);
  const charMaxHp = useGameStore((s) => s.charMaxHp);
  const nearbyPortId = useGameStore((s) => s.nearbyPortId);
  const nearbyIslandId = useGameStore((s) => s.nearbyIslandId);
  const activeIslandId = useGameStore((s) => s.activeIslandId);
  const islandSummary = useGameStore((s) => s.islandSummary);
  const boardableShipId = useGameStore((s) => s.boardableShipId);
  const deckInteractPrompt = useGameStore((s) => s.deckInteractPrompt);
  const enemySnapshots = useGameStore((s) => s.enemySnapshots);
  const notifications = useGameStore((s) => s.notifications);
  const boardingSession = useGameStore((s) => s.boardingSession);
  const bountyStatus = useGameStore((s) => s.bountyStatus);
  const activeBounty = useGameStore((s) => s.activeBounty);

  const doubloons = useProgressionStore((s) => s.doubloons);
  const salvageScrap = useProgressionStore((s) => s.salvageScrap);
  const stolenCargo = useProgressionStore((s) => s.stolenCargo);
  const repairKits = useProgressionStore((s) => s.repairKits);
  const wantedLevel = useProgressionStore((s) => s.wantedLevel);
  const currentShipTier = useProgressionStore((s) => s.currentShipTier);
  const upgrades = useProgressionStore((s) => s.upgrades);

  const touchMode = useInputStore((s) => s.touchMode);
  const cycleTouchMode = useInputStore((s) => s.cycleTouchMode);
  const trigger = useInputStore((s) => s.trigger);
  const spyglassActive = useInputStore((s) => s.spyglassActive);
  const toggleSpyglass = useInputStore((s) => s.toggleSpyglass);

  const shipConfig = PLAYER_SHIP_ASSETS[currentShipTier];
  const stats = getEffectiveShipStats(currentShipTier, upgrades);
  const hullPct = Math.max(0, Math.min(100, (playerHull / Math.max(1, playerMaxHull)) * 100));
  const charHpPct = Math.max(0, Math.min(100, (charHp / Math.max(1, charMaxHp)) * 100));

  const cycleQuality = () => {
    setGraphicsQuality(
      graphicsQuality === 'low' ? 'medium' : graphicsQuality === 'medium' ? 'high' : 'low'
    );
  };

  const nearbyPort = nearbyPortId ? PORTS.find((p) => p.id === nearbyPortId) : null;
  const nearbyIsland = nearbyIslandId ? SCATTERED_ISLANDS.find((i) => i.id === nearbyIslandId) : null;
  const activeIsland = activeIslandId ? SCATTERED_ISLANDS.find((i) => i.id === activeIslandId) : null;
  const windRelDeg = ((windAngle - playerHeading) * 180) / Math.PI;
  const headingDeg = ((playerHeading * 180) / Math.PI);
  const bountyTarget = enemySnapshots.find((e) => e.id === activeBounty.id);
  const bountyDistance = Math.round(
    Math.hypot(
      (bountyTarget?.x ?? activeBounty.position[0]) - playerPos[0],
      (bountyTarget?.z ?? activeBounty.position[1]) - playerPos[2]
    )
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4 pt-safe pb-safe pl-safe pr-safe">
      {/* Top Row: Left Status + Right Radar & Toolbar */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Left Ship / Captain Telemetry */}
        <div
          data-ui-interactive="true"
          className="pointer-events-auto amoled-panel rounded-xl px-3 py-2 sm:px-4 sm:py-2.5 min-w-[205px] sm:min-w-[250px] font-mono"
        >
          <div className="flex items-center justify-between gap-3 mb-1.5">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#6b4f36]/80">
                TIER {shipConfig.tier} · {shipConfig.name}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skull
                    key={i}
                    className={`w-3.5 h-3.5 ${
                      i < wantedLevel ? 'text-[#FF3344]' : 'text-[#3d2e1e]/15'
                    }`}
                  />
                ))}
                <span className="text-[10px] text-[#3d2e1e]/50 ml-1">WANTED</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => trigger('repairKitSeq')}
              disabled={repairKits <= 0 || playerHull >= playerMaxHull}
              title="Use Hull Repair Kit [R]"
              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-[#6b4f36]/50 text-[10px] text-[#6b4f36] hover:bg-[#6b4f36]/10 disabled:opacity-35 active:scale-95"
            >
              <Wrench className="w-3 h-3" />
              <span>{repairKits}</span>
            </button>
          </div>

          {/* Hull / Captain HP Bar */}
          <div className="space-y-1.5">
            <div>
              <div className="flex justify-between text-[10px] text-[#3d2e1e]/80 mb-0.5">
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3 text-[#6b4f36]" /> HULL
                </span>
                <span>
                  {Math.round(playerHull)} / {playerMaxHull}
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#e6d5bd]/10 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    hullPct < 30 ? 'bg-[#FF3344]' : 'bg-[#6b4f36]'
                  }`}
                  style={{ width: `${hullPct}%` }}
                />
              </div>
            </div>

            {playMode !== 'helm' && (
              <div>
                <div className="flex justify-between text-[10px] text-[#3d2e1e]/80 mb-0.5">
                  <span>CAPTAIN HP</span>
                  <span>
                    {Math.round(charHp)} / {charMaxHp}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#e6d5bd]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#c9a66b] transition-all"
                    style={{ width: `${charHpPct}%` }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Economy Row */}
          <div className="mt-2 pt-1.5 border-t border-[#8c7458]/10 flex items-center justify-between text-[11px]">
            <span className="text-[#c9a66b] font-bold">{doubloons}g</span>
            <span className="text-[#6b4f36]">{salvageScrap} SCRAP</span>
            <span className="text-[#3d2e1e]/75">
              CARGO {stolenCargo}/{stats.cargoCapacity}
            </span>
          </div>
        </div>

        {/* Center Notification Feed */}
        <div
          className={`hidden md:flex flex-col items-center gap-1.5 max-w-md ${
            playMode === 'tavern' || playMode === 'island' ? 'mt-11' : ''
          }`}
        >
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`px-3 py-1 rounded-lg bg-black/90 border font-mono text-xs shadow-lg ${
                n.tone === 'amber'
                  ? 'border-[#c9a66b]/70 text-[#c9a66b]'
                  : n.tone === 'crimson'
                  ? 'border-[#FF3344]/70 text-[#FF3344]'
                  : 'border-[#6b4f36]/70 text-[#6b4f36]'
              }`}
            >
              {n.text}
            </div>
          ))}
        </div>

        {/* Top-Right Toolbar + Nautical Radar */}
        <div className="flex flex-col items-end gap-2">
          <div
            data-ui-interactive="true"
            className="pointer-events-auto flex items-center gap-1.5"
          >
            <button
              type="button"
              onClick={() => setActiveModal(activeModal === 'map' ? 'none' : 'map')}
              className="amoled-panel rounded-lg px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-mono text-[#6b4f36] hover:bg-[#6b4f36]/10 active:scale-95"
              title="Sea Chart [M]"
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">CHART</span>
            </button>
            {playMode === 'helm' && (
              <button
                type="button"
                onClick={cycleCameraView}
                className="amoled-panel rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-[#6b4f36] uppercase hover:bg-[#6b4f36]/10 active:scale-95"
                title="Cycle Camera POV [C]"
              >
                POV:{cameraView === 'deck' ? '1ST' : cameraView.toUpperCase()}
              </button>
            )}
            <button
              type="button"
              onClick={cycleQuality}
              className="amoled-panel rounded-lg px-2.5 py-1.5 text-[11px] font-mono text-[#c9a66b] uppercase hover:bg-[#c9a66b]/10 active:scale-95"
              title="Graphics Quality"
            >
              GFX:{graphicsQuality[0].toUpperCase()}
            </button>
            <button
              type="button"
              onClick={cycleTouchMode}
              className="amoled-panel rounded-lg px-2.5 py-1.5 flex items-center gap-1 text-[11px] font-mono text-[#3d2e1e]/85 hover:bg-[#e6d5bd]/10 active:scale-95"
              title="Toggle Touch Controls"
            >
              <Gamepad2 className="w-3.5 h-3.5 text-[#6b4f36]" />
              <span className="hidden sm:inline">TOUCH:{touchMode.toUpperCase()}</span>
            </button>
            <button
              type="button"
              onClick={toggleSoundMuted}
              className="amoled-panel rounded-lg p-1.5 text-[#3d2e1e]/80 hover:text-[#6b4f36] active:scale-95"
              aria-label="Toggle Sound"
            >
              {soundMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setScreen('menu')}
              className="amoled-panel rounded-lg p-1.5 text-[#3d2e1e]/80 hover:text-[#c9a66b] active:scale-95"
              title="Main Menu"
            >
              <Home className="w-4 h-4" />
            </button>
          </div>

          {/* Nautical Radar & Wind Compass */}
          <div className="amoled-panel rounded-full w-24 h-24 sm:w-28 sm:h-28 relative flex items-center justify-center overflow-hidden">
            <div className="absolute inset-2 rounded-full border border-[#6b4f36]/25" />
            <div className="absolute inset-6 rounded-full border border-[#6b4f36]/15" />
            <span className="absolute top-1 text-[9px] font-mono text-[#6b4f36]">N</span>
            <span className="absolute bottom-1 text-[9px] font-mono text-[#3d2e1e]/40">S</span>
            <span className="absolute left-1.5 text-[9px] font-mono text-[#3d2e1e]/40">W</span>
            <span className="absolute right-1.5 text-[9px] font-mono text-[#3d2e1e]/40">E</span>

            {/* Ports & Enemy Blips (range 550m) */}
            {PORTS.map((p) => {
              const dx = ((p.position[0] - playerPos[0]) / 550) * 42;
              const dz = ((p.position[1] - playerPos[2]) / 550) * 42;
              const dist = Math.hypot(dx, dz);
              const clamp = dist > 42 ? 42 / dist : 1;
              return (
                <div
                  key={p.id}
                  style={{
                    transform: `translate(${dx * clamp}px, ${dz * clamp}px)`,
                  }}
                  className="absolute w-2 h-2 rounded-sm bg-[#6b4f36]"
                />
              );
            })}

            {enemySnapshots.map((e) => {
              if (e.sunk) return null;
              const dx = ((e.x - playerPos[0]) / 550) * 42;
              const dz = ((e.z - playerPos[2]) / 550) * 42;
              if (Math.hypot(dx, dz) > 44) return null;
              return (
                <div
                  key={e.id}
                  style={{ transform: `translate(${dx}px, ${dz}px)` }}
                  className={`absolute w-1.5 h-1.5 rounded-full ${
                    e.faction === 'merchant'
                      ? 'bg-[#c9a66b]'
                      : e.crippled
                      ? 'bg-[#e6d5bd] animate-ping'
                      : 'bg-[#FF3344]'
                  }`}
                />
              );
            })}

            {/* Player Heading Triangle */}
            <div
              style={{ transform: `rotate(${-headingDeg}deg)` }}
              className="w-0 h-0 border-l-[5px] border-r-[5px] border-b-[10px] border-l-transparent border-r-transparent border-b-white"
            />

            {/* Wind Indicator */}
            <div
              style={{ transform: `rotate(${-windRelDeg}deg)` }}
              className="absolute bottom-2 right-2 text-[9px] font-mono text-[#c9a66b] flex items-center"
              title="Wind Direction"
            >
              <Compass className="w-3 h-3" />
            </div>
          </div>
        </div>
      </div>

      {/* Current bounty contract tracker */}
      {(bountyStatus === 'active' || bountyStatus === 'ready') && (
        <div
          data-testid="bounty-hud-objective"
          className="fixed left-2.5 top-[154px] z-20 w-[245px] rounded-xl border border-[#c9a66b]/50 bg-black/90 px-3 py-2 font-mono sm:left-4 sm:top-[158px]"
        >
          <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-[#c9a66b]">
            <TargetIcon className="h-3.5 w-3.5" />
            {bountyStatus === 'active' ? 'Active Bounty' : 'Return to Bounty'}
          </div>
          <div className="mt-1 text-[11px] font-bold text-[#3d2e1e]">
            {bountyStatus === 'active' ? `Sink ${activeBounty.name}` : 'Port Haven Tavern'}
          </div>
          <div className="mt-0.5 text-[9px] text-[#3d2e1e]/55">
            {bountyStatus === 'active'
              ? `${bountyDistance}m · Target marked on chart [M]`
              : `Collect ${activeBounty.reward.doubloons}g + ${activeBounty.reward.scrap} scrap outside the tavern`}
          </div>
        </div>
      )}

      {/* Boarding / Tavern Encounter Status Strip */}
      {playMode === 'boarding' && boardingSession && (
        <div className="self-center amoled-panel-amber rounded-xl px-4 py-1.5 font-mono text-xs flex items-center gap-4">
          <span className="text-[#c9a66b] font-bold">
            BOARDING: {boardingSession.enemyShipName}
          </span>
          <span className="text-[#FF3344]">
            CREW: {boardingSession.defenders.filter((d) => !d.dead).length}
          </span>
          <span className="text-[#6b4f36]">
            LOOT: {boardingSession.lootNodes.filter((l) => !l.looted).length}
          </span>
          {boardingSession.captured && (
            <span className="text-[#6b4f36] font-bold">SHIP CAPTURED — RETURN TO HELM [F]</span>
          )}
        </div>
      )}

      {playMode === 'tavern' && (
        <div
          data-ui-interactive="true"
          className="pointer-events-auto fixed top-3 left-1/2 -translate-x-1/2 z-30 pt-safe amoled-panel-amber rounded-xl px-4 py-1.5 font-mono text-xs flex items-center gap-4"
        >
          <span className="text-[#c9a66b] font-bold">
            TAVERN INTERIOR · SEPARATE SCENE
          </span>
          <button
            type="button"
            onClick={() => trigger('returnHelmSeq')}
            className="px-2.5 py-0.5 rounded bg-[#6b4f36] text-black font-bold text-[11px] hover:brightness-110 active:scale-95"
          >
            EXIT TAVERN [F]
          </button>
        </div>
      )}

      {playMode === 'island' && activeIsland && (
        <div
          data-ui-interactive="true"
          className="pointer-events-auto fixed top-2.5 left-1/2 -translate-x-1/2 z-30 pt-safe amoled-panel rounded-xl px-3 py-1 font-mono text-[11px] flex items-center gap-3 whitespace-nowrap"
        >
          <span className="text-[#6b4f36] font-bold">
            EXPLORING: {activeIsland.name.toUpperCase()}
          </span>
          <span className="text-[#c9a66b]">CHESTS: {islandSummary.lootLeft}</span>
          {islandSummary.enemiesLeft > 0 && (
            <span className="text-[#FF3344]">GUARDS: {islandSummary.enemiesLeft}</span>
          )}
          <button
            type="button"
            onClick={() => trigger('returnHelmSeq')}
            className="px-2.5 py-0.5 rounded bg-[#6b4f36] text-black font-bold text-[11px] hover:brightness-110 active:scale-95"
          >
            RETURN TO SHIP [F]
          </button>
        </div>
      )}

      {/* Bottom Context Prompts & Helm Bar */}
      <div className="flex flex-col items-center gap-2">
        {/* Mobile notifications */}
        <div className="flex md:hidden flex-col items-center gap-1">
          {notifications.slice(-2).map((n) => (
            <div
              key={n.id}
              className="px-2.5 py-0.5 rounded bg-black/90 border border-[#6b4f36]/60 font-mono text-[11px] text-[#6b4f36]"
            >
              {n.text}
            </div>
          ))}
        </div>

        {/* Context Prompt Banner */}
        {playMode === 'helm' && (boardableShipId || nearbyPort || nearbyIsland) && (
          <button
            type="button"
            data-ui-interactive="true"
            onClick={() => trigger('boardOrDockSeq')}
            className="pointer-events-auto animate-phosphor-pulse px-4 py-2 rounded-xl bg-black/95 border-2 border-[#6b4f36] text-[#6b4f36] font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-2"
          >
            <Anchor className="w-4 h-4" />
            {boardableShipId
              ? '[F] DROP ANCHOR & BOARD ENEMY SHIP'
              : nearbyPort
              ? `[F] DOCK AT ${nearbyPort.name.toUpperCase()}`
              : `[F] LAND & EXPLORE ${nearbyIsland?.name.toUpperCase()}`}
          </button>
        )}

        {playMode !== 'helm' && deckInteractPrompt && (
          <button
            type="button"
            data-ui-interactive="true"
            onClick={() =>
              trigger(deckInteractPrompt.type === 'wheel' ? 'returnHelmSeq' : 'interactSeq')
            }
            className="pointer-events-auto animate-phosphor-pulse px-4 py-2 rounded-xl bg-black/95 border-2 border-[#6b4f36] text-[#6b4f36] font-mono text-xs font-bold uppercase tracking-wider"
          >
            {deckInteractPrompt.label}
          </button>
        )}

        {/* Bottom Helm Control Strip (Desktop & Status) */}
        {playMode === 'helm' && (
          <div
            data-ui-interactive="true"
            className="pointer-events-auto amoled-panel rounded-xl px-3.5 py-2 flex items-center gap-3 sm:gap-5 font-mono text-xs"
          >
            <div className="flex items-center gap-2">
              <span className="text-[#3d2e1e]/50 text-[10px]">SAILS</span>
              <span className="text-[#6b4f36] font-bold">
                {sailState === 0 ? 'ANCHORED' : sailState === 1 ? 'HALF SAIL' : 'FULL SAIL'}
              </span>
              <span className="text-[#3d2e1e]/60 text-[10px]">{Math.round(playerSpeed)} KTS</span>
            </div>

            <div className="hidden sm:flex items-center gap-2 border-l border-[#8c7458]/15 pl-4">
              <button
                type="button"
                onClick={() => setAmmoType('round')}
                className={`px-2 py-0.5 rounded border text-[10px] ${
                  ammoType === 'round'
                    ? 'border-[#6b4f36] text-[#6b4f36] bg-[#6b4f36]/15'
                    : 'border-[#8c7458]/20 text-[#3d2e1e]/50'
                }`}
              >
                [1] ROUND
              </button>
              <button
                type="button"
                onClick={() => setAmmoType('chain')}
                className={`px-2 py-0.5 rounded border text-[10px] ${
                  ammoType === 'chain'
                    ? 'border-[#c9a66b] text-[#c9a66b] bg-[#c9a66b]/15'
                    : 'border-[#8c7458]/20 text-[#3d2e1e]/50'
                }`}
              >
                [2] CHAIN
              </button>
            </div>

            <div className="hidden sm:flex items-center gap-3 border-l border-[#8c7458]/15 pl-4">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#6b4f36]" />
                <span className="text-[10px] text-[#3d2e1e]/60">[Q] PORT</span>
                <div className="w-12 h-1.5 rounded bg-[#e6d5bd]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#6b4f36]"
                    style={{ width: `${Math.round(portReloadPct * 100)}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-[#c9a66b]" />
                <span className="text-[10px] text-[#3d2e1e]/60">[E] STBD</span>
                <div className="w-12 h-1.5 rounded bg-[#e6d5bd]/10 overflow-hidden">
                  <div
                    className="h-full bg-[#c9a66b]"
                    style={{ width: `${Math.round(starboardReloadPct * 100)}%` }}
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={toggleSpyglass}
                className={`px-2 py-0.5 rounded border text-[10px] flex items-center gap-1 ${
                  spyglassActive
                    ? 'border-[#6b4f36] text-[#6b4f36] bg-[#6b4f36]/15'
                    : 'border-[#8c7458]/20 text-[#3d2e1e]/70'
                }`}
                title="Toggle Spyglass [Z or Right-Click]"
              >
                <Eye className="w-3 h-3" /> Z / RMB
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
