import React from 'react';
import { ENEMY_SHIP_ASSETS } from '../../config/assets';
import { useGameStore } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';

export const SpyglassOverlay: React.FC = () => {
  const spyglassActive = useInputStore((s) => s.spyglassActive);
  const spyglassZoom = useInputStore((s) => s.spyglassZoom);
  const stepSpyglassZoom = useInputStore((s) => s.stepSpyglassZoom);
  const setSpyglassActive = useInputStore((s) => s.setSpyglassActive);
  const playMode = useGameStore((s) => s.playMode);
  const spyglassTarget = useGameStore((s) => s.spyglassTarget);
  const spyglassBearing = useGameStore((s) => s.spyglassBearing);

  if (!spyglassActive || playMode !== 'helm') return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center">
      {/* Vignette ring */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, transparent 30%, rgba(0,0,0,0.62) 48%, rgba(0,0,0,0.96) 66%)',
        }}
      />

      {/* Brass/Phosphor Spyglass Reticle */}
      <div className="relative w-72 h-72 sm:w-96 sm:h-96 rounded-full border-2 border-[#c9a66b]/75 flex items-center justify-center shadow-[0_0_40px_rgba(0,255,102,0.16)]">
        <div className="absolute inset-3 rounded-full border border-[#6b4f36]/40" />
        <div className="w-8 h-[1px] bg-[#6b4f36]/80" />
        <div className="absolute h-8 w-[1px] bg-[#6b4f36]/80" />

        <div className="absolute top-4 px-2.5 py-0.5 rounded bg-black/85 border border-[#6b4f36]/55 font-mono text-[11px] text-[#6b4f36]">
          SPYGLASS {spyglassZoom.toFixed(1)}x · {spyglassBearing}°
        </div>

        {/* Interactive Zoom & Close Controls */}
        <div
          data-ui-interactive="true"
          className="pointer-events-auto absolute -top-9 flex items-center gap-1.5 font-mono text-[11px]"
        >
          <button
            type="button"
            onClick={() => stepSpyglassZoom(-0.5)}
            className="px-2 py-0.5 rounded bg-black/90 border border-[#c9a66b]/50 text-[#c9a66b] hover:bg-[#c9a66b]/15 active:scale-95"
            title="Zoom Out"
          >
            [ - ]
          </button>
          <button
            type="button"
            onClick={() => stepSpyglassZoom(0.5)}
            className="px-2 py-0.5 rounded bg-black/90 border border-[#6b4f36]/50 text-[#6b4f36] hover:bg-[#6b4f36]/15 active:scale-95"
            title="Zoom In"
          >
            [ + ]
          </button>
          <button
            type="button"
            onClick={() => setSpyglassActive(false)}
            className="px-2 py-0.5 rounded bg-black/90 border border-[#8c7458]/30 text-[#3d2e1e]/80 hover:text-[#3d2e1e] active:scale-95"
            title="Exit Spyglass [Esc / Z]"
          >
            [✕ EXIT]
          </button>
        </div>

        {spyglassTarget ? (
          <div className="absolute -bottom-4 translate-y-full w-68 sm:w-72 amoled-panel rounded-xl p-3 font-mono text-xs">
            <div className="flex items-center justify-between border-b border-[#8c7458]/10 pb-1.5 mb-1.5 gap-2">
              <span className="font-bold text-[#c9a66b] truncate">{spyglassTarget.name}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#e6d5bd]/10 text-[#3d2e1e]/80 shrink-0">
                {spyglassTarget.kind === 'ship'
                  ? `TIER ${spyglassTarget.tier ?? 1}`
                  : spyglassTarget.kind === 'port'
                  ? 'PORT HARBOR'
                  : 'ISLAND'}
              </span>
            </div>

            {spyglassTarget.kind === 'ship' ? (
              <div className="grid grid-cols-2 gap-y-1 text-[11px]">
                <span className="text-[#3d2e1e]/60">Faction:</span>
                <span className="text-right text-[#6b4f36]">
                  {spyglassTarget.faction ? ENEMY_SHIP_ASSETS[spyglassTarget.faction].label : 'Unknown'}
                </span>
                <span className="text-[#3d2e1e]/60">Hull / Sails:</span>
                <span className="text-right text-[#3d2e1e]">
                  {Math.round(spyglassTarget.hullPct ?? 100)}% / {Math.round(spyglassTarget.sailPct ?? 100)}%
                </span>
                <span className="text-[#3d2e1e]/60">Loot Value:</span>
                <span className="text-right text-[#c9a66b]">
                  {spyglassTarget.lootDoubloons ?? 0}g · {spyglassTarget.lootScrap ?? 0} scrap
                </span>
                <span className="text-[#3d2e1e]/60">Range:</span>
                <span className="text-right text-[#3d2e1e]/80">{Math.round(spyglassTarget.distance)}m</span>
              </div>
            ) : (
              <div className="space-y-1 text-[11px]">
                <div className="text-[#6b4f36]">{spyglassTarget.subtitle}</div>
                <div className="flex justify-between text-[#3d2e1e]/70">
                  <span>Range:</span>
                  <span>{Math.round(spyglassTarget.distance)}m</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="absolute bottom-6 font-mono text-[11px] text-[#6b4f36]/75 bg-black/75 px-3 py-1 rounded">
            DRAG TO PAN · SCROLL OR +/- TO ZOOM
          </div>
        )}
      </div>
    </div>
  );
};
