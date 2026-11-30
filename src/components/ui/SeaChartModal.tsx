import React from 'react';
import { Anchor, Compass, MapPin, Navigation, Target as TargetIcon, X } from 'lucide-react';
import { BOUNTY_NPC_POSITION } from '../../config/bounty';
import {
  CHART_SECTOR_SIZE,
  MERCHANT_ROUTES,
  PORTS,
  SCATTERED_ISLANDS,
  WORLD_HALF_SIZE,
} from '../../config/world';
import { useGameStore } from '../../stores/useGameStore';
import { useProgressionStore } from '../../stores/useProgressionStore';

export const SeaChartModal: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const playMode = useGameStore((s) => s.playMode);
  const playerPos = useGameStore((s) => s.playerPos);
  const enemySnapshots = useGameStore((s) => s.enemySnapshots);
  const setShipTelemetry = useGameStore((s) => s.setShipTelemetry);
  const enterIsland = useGameStore((s) => s.enterIsland);
  const pushNotification = useGameStore((s) => s.pushNotification);
  const bountyStatus = useGameStore((s) => s.bountyStatus);
  const activeBounty = useGameStore((s) => s.activeBounty);

  const discoveredPorts = useProgressionStore((s) => s.discoveredPorts);
  const discoveredIslands = useProgressionStore((s) => s.discoveredIslands ?? []);
  const exploredSectors = useProgressionStore((s) => s.exploredSectors);

  if (activeModal !== 'map') return null;

  const toPct = (coord: number) => ((coord + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * 100;
  const bountyTarget = enemySnapshots.find((e) => e.id === activeBounty.id);
  const bountyTargetX = bountyTarget?.x ?? activeBounty.position[0];
  const bountyTargetZ = bountyTarget?.z ?? activeBounty.position[1];

  const handleFastTravel = (portId: string) => {
    if (playMode !== 'helm') {
      pushNotification('Return to your ship helm before fast traveling.', 'amber');
      return;
    }
    const port = PORTS.find((p) => p.id === portId);
    if (!port) return;
    setShipTelemetry({
      playerPos: [port.mooringPos[0], 0, port.mooringPos[2] + 24],
      playerHeading: Math.PI,
      playerSpeed: 0,
    });
    setActiveModal('none');
    pushNotification(`Fast traveled to ${port.name} waters.`, 'phosphor');
  };

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-40 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="amoled-panel rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#6b4f36]/25">
          <div className="flex items-center gap-2 font-mono">
            <Compass className="w-5 h-5 text-[#6b4f36]" />
            <h2 className="text-sm sm:text-base font-bold text-[#6b4f36] uppercase tracking-wider">
              Caribbean Sea Chart · 2400m x 2400m
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="p-1.5 rounded-lg text-[#3d2e1e]/70 hover:text-[#3d2e1e] hover:bg-[#e6d5bd]/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 overflow-y-auto">
          {/* Interactive Chart Canvas */}
          <div className="md:col-span-2 relative aspect-square w-full max-h-[62vh] bg-[#020B12] rounded-xl border border-[#6b4f36]/40 overflow-hidden">
            {/* Explored Sector Grid */}
            <div className="absolute inset-0 grid grid-cols-10 grid-rows-10">
              {Array.from({ length: 100 }).map((_, idx) => {
                const sx = idx % 10;
                const sz = Math.floor(idx / 10);
                const explored = exploredSectors.includes(`${sx},${sz}`);
                return (
                  <div
                    key={idx}
                    className={`border border-[#6b4f36]/10 ${
                      explored ? 'bg-[#051B29]/55' : 'bg-black/75'
                    }`}
                  />
                );
              })}
            </div>

            {/* Merchant Trade Routes SVG */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100">
              {MERCHANT_ROUTES.map((route, idx) => {
                const pts = route.map(([x, z]) => `${toPct(x)},${toPct(z)}`).join(' ');
                return (
                  <polyline
                    key={idx}
                    points={`${pts} ${toPct(route[0][0])},${toPct(route[0][1])}`}
                    fill="none"
                    stroke="#c9a66b"
                    strokeWidth="0.45"
                    strokeDasharray="1.5 1.5"
                    opacity="0.55"
                  />
                );
              })}
            </svg>

            {/* Scattered Islands */}
            {SCATTERED_ISLANDS.map((isl) => (
              <div
                key={isl.id}
                style={{
                  left: `${toPct(isl.position[0])}%`,
                  top: `${toPct(isl.position[1])}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 group"
              >
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-700/80 border border-emerald-400/60" />
                <span className="hidden group-hover:block absolute left-3 top-0 whitespace-nowrap bg-black/90 px-1.5 py-0.5 rounded text-[9px] font-mono text-[#3d2e1e]/80">
                  {isl.name}
                </span>
              </div>
            ))}

            {/* 3 Ports */}
            {PORTS.map((p) => {
              const known = discoveredPorts.includes(p.id);
              return (
                <div
                  key={p.id}
                  style={{
                    left: `${toPct(p.position[0])}%`,
                    top: `${toPct(p.position[1])}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                >
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center border ${
                      known
                        ? 'bg-[#6b4f36]/25 border-[#6b4f36] text-[#6b4f36]'
                        : 'bg-[#e6d5bd]/10 border-[#8c7458]/40 text-[#3d2e1e]/50'
                    }`}
                  >
                    <Anchor className="w-2.5 h-2.5" />
                  </div>
                  <span className="mt-0.5 px-1 rounded bg-black/85 font-mono text-[9px] text-[#6b4f36] whitespace-nowrap">
                    {p.name}
                  </span>
                </div>
              );
            })}

            {/* Active AI Ships */}
            {enemySnapshots.map((e) => {
              if (e.sunk || e.id === activeBounty.id) return null;
              return (
                <div
                  key={e.id}
                  style={{
                    left: `${toPct(e.x)}%`,
                    top: `${toPct(e.z)}%`,
                  }}
                  title={`${e.name} (Tier ${e.tier})`}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full ${
                    e.faction === 'merchant'
                      ? 'bg-[#c9a66b]'
                      : e.faction === 'english'
                      ? 'bg-sky-400'
                      : 'bg-[#FF3344]'
                  }`}
                />
              );
            })}

            {/* Live bounty objective and return-to-port marker */}
            {bountyStatus === 'active' && (
              <div
                data-testid="bounty-map-objective"
                style={{ left: `${toPct(bountyTargetX)}%`, top: `${toPct(bountyTargetZ)}%` }}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-[#c9a66b]"
                title={`Bounty target: ${activeBounty.name}`}
              >
                <TargetIcon className="h-7 w-7 animate-pulse drop-shadow-[0_0_5px_#c9a66b]" />
                <span className="absolute left-5 top-5 whitespace-nowrap rounded border border-[#c9a66b]/50 bg-black/95 px-1.5 py-1 font-mono text-[9px] font-bold text-[#c9a66b]">
                  BOUNTY: {activeBounty.name}
                </span>
              </div>
            )}
            {bountyStatus === 'ready' && (
              <div
                style={{
                  left: `${toPct(BOUNTY_NPC_POSITION[0])}%`,
                  top: `${toPct(BOUNTY_NPC_POSITION[2])}%`,
                }}
                className="absolute z-10 -translate-x-1/2 -translate-y-1/2 text-[#6b4f36]"
                title="Return to Bounty"
              >
                <MapPin className="h-7 w-7 animate-pulse drop-shadow-[0_0_5px_#6b4f36]" />
                <span className="absolute left-5 top-5 whitespace-nowrap rounded border border-[#6b4f36]/50 bg-black/95 px-1.5 py-1 font-mono text-[9px] font-bold text-[#6b4f36]">
                  RETURN TO BOUNTY
                </span>
              </div>
            )}

            {/* Player Ship Marker */}
            <div
              style={{
                left: `${toPct(playerPos[0])}%`,
                top: `${toPct(playerPos[2])}%`,
              }}
              className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
            >
              <div className="w-3.5 h-3.5 rounded-full bg-[#e6d5bd] border-2 border-[#6b4f36] shadow-[0_0_10px_#6b4f36]" />
            </div>
          </div>

          {/* Right Legend & Fast Travel */}
          <div className="flex flex-col justify-between gap-3 font-mono text-xs">
            <div className="space-y-2.5 overflow-y-auto max-h-[38vh] pr-1">
              {(bountyStatus === 'active' || bountyStatus === 'ready') && (
                <div className="rounded-xl border border-[#c9a66b]/60 bg-[#c9a66b]/5 p-3">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#c9a66b]">
                    <TargetIcon className="h-4 w-4" />
                    {bountyStatus === 'active' ? 'Active Bounty' : 'Bounty Complete'}
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-[#3d2e1e]">{activeBounty.name}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-[#3d2e1e]/65">
                    {bountyStatus === 'active'
                      ? `Destroy the marked ${activeBounty.faction} ship. Its rich cargo is yours to keep.`
                      : `Return to Bounty outside Port Haven Tavern to collect ${activeBounty.reward.doubloons}g and ${activeBounty.reward.scrap} scrap.`}
                  </p>
                  {bountyStatus === 'active' && bountyTarget && (
                    <p className="mt-1.5 text-[10px] text-[#c9a66b]">
                      Target hull: {Math.ceil((bountyTarget.hull / bountyTarget.maxHull) * 100)}%
                    </p>
                  )}
                </div>
              )}
              <div className="text-[11px] uppercase tracking-wider text-[#3d2e1e]/60">
                Discovered Ports
              </div>
              {PORTS.map((p) => {
                const known = discoveredPorts.includes(p.id);
                return (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-xl bg-black/80 border border-[#8c7458]/15 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#6b4f36]">{p.name}</span>
                      <span className="text-[10px] text-[#3d2e1e]/50">
                        {known ? 'DISCOVERED' : 'UNCHARTED'}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#3d2e1e]/65">{p.subtitle}</p>
                    {known && (
                      <button
                        type="button"
                        onClick={() => handleFastTravel(p.id)}
                        className="w-full py-1.5 rounded-lg border border-[#6b4f36]/60 text-[#6b4f36] text-[11px] hover:bg-[#6b4f36]/15 flex items-center justify-center gap-1.5"
                      >
                        <Navigation className="w-3 h-3" /> FAST TRAVEL
                      </button>
                    )}
                  </div>
                );
              })}

              <div className="text-[11px] uppercase tracking-wider text-[#3d2e1e]/60 pt-2">
                Explorable Islands (On Foot)
              </div>
              {SCATTERED_ISLANDS.map((isl) => {
                const known = discoveredIslands.includes(isl.id);
                return (
                  <div
                    key={isl.id}
                    className="p-2.5 rounded-xl bg-black/80 border border-[#8c7458]/15 space-y-1.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#c9a66b]">{isl.name}</span>
                      <span className="text-[10px] text-[#3d2e1e]/50">
                        {known ? 'CHARTED' : 'UNCHARTED'}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#3d2e1e]/65">{isl.subtitle}</p>
                    {known && playMode === 'helm' && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModal('none');
                          enterIsland(isl.id);
                        }}
                        className="w-full py-1.5 rounded-lg border border-[#c9a66b]/60 text-[#c9a66b] text-[11px] hover:bg-[#c9a66b]/15 flex items-center justify-center gap-1.5"
                      >
                        <Navigation className="w-3 h-3" /> EXPLORE ASHORE
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="p-3 rounded-xl bg-black/80 border border-[#8c7458]/15 space-y-1.5 text-[10px]">
              <div className="text-[#3d2e1e]/60 uppercase mb-1">Legend</div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#e6d5bd] border border-[#6b4f36]" /> Your Ship
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#c9a66b]" /> Merchant Convoy
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-400" /> English Royal Navy
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#FF3344]" /> Spanish Armada
              </div>
              <div className="text-[#3d2e1e]/50 pt-1">
                Sector Grid: {CHART_SECTOR_SIZE}m · Explored {exploredSectors.length}/100
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
