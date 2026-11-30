import React, { useRef, useState } from 'react';
import {
  Anchor,
  Compass,
  Crosshair,
  Eye,
  Flame,
  Hand,
  Sword,
  ArrowUp,
} from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { useInputStore } from '../../stores/useInputStore';

export const TouchControls: React.FC = () => {
  const touchMode = useInputStore((s) => s.touchMode);
  const touchDetected = useInputStore((s) => s.touchDetected);
  const spyglassActive = useInputStore((s) => s.spyglassActive);
  const setMoveVector = useInputStore((s) => s.setMoveVector);
  const addLookDelta = useInputStore((s) => s.addLookDelta);
  const trigger = useInputStore((s) => s.trigger);
  const toggleSpyglass = useInputStore((s) => s.toggleSpyglass);

  const playMode = useGameStore((s) => s.playMode);
  const activeModal = useGameStore((s) => s.activeModal);
  const sailState = useGameStore((s) => s.sailState);
  const ammoType = useGameStore((s) => s.ammoType);
  const toggleAmmoType = useGameStore((s) => s.toggleAmmoType);
  const boardableShipId = useGameStore((s) => s.boardableShipId);
  const nearbyPortId = useGameStore((s) => s.nearbyPortId);
  const nearbyIslandId = useGameStore((s) => s.nearbyIslandId);
  const deckInteractPrompt = useGameStore((s) => s.deckInteractPrompt);
  const portReloadPct = useGameStore((s) => s.portReloadPct);
  const starboardReloadPct = useGameStore((s) => s.starboardReloadPct);

  const [knob, setKnob] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const joyPointerId = useRef<number | null>(null);
  const joyOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lookPointerId = useRef<number | null>(null);
  const lookLast = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const sailGestureLock = useRef(false);

  const shouldRender =
    activeModal === 'none' &&
    (touchMode === 'on' || (touchMode === 'auto' && touchDetected));

  if (!shouldRender) return null;

  const MAX_RADIUS = 46;

  const handleJoyDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    const rect = e.currentTarget.getBoundingClientRect();
    joyOrigin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    sailGestureLock.current = false;
    updateJoystick(e.clientX, e.clientY);
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const dx = clientX - joyOrigin.current.x;
    const dy = clientY - joyOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const angle = Math.atan2(dy, dx);
    const kx = Math.cos(angle) * clamped;
    const ky = Math.sin(angle) * clamped;
    setKnob({ x: kx, y: ky, active: true });

    const normX = kx / MAX_RADIUS;
    const normY = -ky / MAX_RADIUS; // up = +1
    const sprint = dist > MAX_RADIUS * 0.82;
    setMoveVector(normX, normY, sprint);

    if (playMode === 'helm' && !sailGestureLock.current) {
      if (normY > 0.72) {
        trigger('sailStepUpSeq');
        sailGestureLock.current = true;
      } else if (normY < -0.72) {
        trigger('sailStepDownSeq');
        sailGestureLock.current = true;
      }
    }
  };

  const handleJoyMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    updateJoystick(e.clientX, e.clientY);
  };

  const handleJoyUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== joyPointerId.current) return;
    joyPointerId.current = null;
    setKnob({ x: 0, y: 0, active: false });
    setMoveVector(0, 0, false);
  };

  const handleLookDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lookPointerId.current !== null) return;
    lookPointerId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };

  const handleLookMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    addLookDelta(dx * 0.0075, dy * 0.0055);
  };

  const handleLookUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerId !== lookPointerId.current) return;
    lookPointerId.current = null;
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-30 select-none">
      {/* Right-half touch drag zone for camera orbit */}
      <div
        data-ui-interactive="true"
        onPointerDown={handleLookDown}
        onPointerMove={handleLookMove}
        onPointerUp={handleLookUp}
        onPointerCancel={handleLookUp}
        className="pointer-events-auto absolute right-0 top-14 bottom-0 w-1/2 touch-none"
      />

      {/* Bottom-Left Virtual Joystick + Sail Step Controls */}
      <div
        data-ui-interactive="true"
        className="pointer-events-auto absolute bottom-5 left-5 pb-safe pl-safe flex items-end gap-3"
      >
        <div
          onPointerDown={handleJoyDown}
          onPointerMove={handleJoyMove}
          onPointerUp={handleJoyUp}
          onPointerCancel={handleJoyUp}
          className="relative h-32 w-32 rounded-full border-2 border-[#6b4f36]/50 bg-black/70 backdrop-blur-sm touch-none flex items-center justify-center shadow-[0_0_20px_rgba(0,255,102,0.18)]"
        >
          <div className="absolute inset-3 rounded-full border border-[#6b4f36]/20" />
          <div
            style={{
              transform: `translate(${knob.x}px, ${knob.y}px)`,
            }}
            className={`h-14 w-14 rounded-full border-2 transition-colors ${
              knob.active
                ? 'border-[#6b4f36] bg-[#6b4f36]/35 shadow-[0_0_16px_#6b4f36]'
                : 'border-[#6b4f36]/70 bg-black/90'
            }`}
          />
          <span className="pointer-events-none absolute -top-5 text-[10px] font-mono uppercase tracking-wider text-[#6b4f36]/80">
            {playMode === 'helm' ? 'HELM / SAIL' : 'MOVE / SPRINT'}
          </span>
        </div>

        {playMode === 'helm' && (
          <div className="flex flex-col gap-1.5 mb-2">
            <button
              type="button"
              onClick={() => trigger('sailStepUpSeq')}
              className="px-2.5 py-2 rounded-lg amoled-panel text-[11px] font-mono text-[#6b4f36] active:scale-95"
            >
              SAIL +
            </button>
            <div className="text-center text-[10px] font-mono text-[#c9a66b]">
              {sailState === 0 ? 'STOP' : sailState === 1 ? 'HALF' : 'FULL'}
            </div>
            <button
              type="button"
              onClick={() => trigger('sailStepDownSeq')}
              className="px-2.5 py-2 rounded-lg amoled-panel text-[11px] font-mono text-[#c9a66b] active:scale-95"
            >
              SAIL -
            </button>
          </div>
        )}
      </div>

      {/* Bottom-Right Context-Sensitive Action Cluster */}
      <div
        data-ui-interactive="true"
        className="pointer-events-auto absolute bottom-5 right-5 pb-safe pr-safe flex flex-col items-end gap-2.5"
      >
        {playMode === 'helm' ? (
          <>
            {/* Dynamic Board / Dock / Explore pulsing action */}
            {(boardableShipId || nearbyPortId || nearbyIslandId) && (
              <button
                type="button"
                onClick={() => trigger('boardOrDockSeq')}
                className="animate-phosphor-pulse flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black/95 border-2 border-[#6b4f36] text-[#6b4f36] font-mono text-xs font-bold uppercase tracking-wider active:scale-95"
              >
                <Anchor className="w-4 h-4" />
                {boardableShipId ? 'BOARD SHIP' : nearbyPortId ? 'DOCK AT PIER' : 'EXPLORE ISLAND'}
              </button>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleAmmoType}
                className="px-3 py-2.5 rounded-xl amoled-panel-amber text-xs font-mono font-bold text-[#c9a66b] active:scale-95"
              >
                {ammoType === 'round' ? 'ROUND' : 'CHAIN'}
              </button>
              <button
                type="button"
                onClick={toggleSpyglass}
                className={`p-3 rounded-xl border font-mono active:scale-95 ${
                  spyglassActive
                    ? 'bg-[#6b4f36]/20 border-[#6b4f36] text-[#6b4f36]'
                    : 'amoled-panel text-[#3d2e1e]/90'
                }`}
                aria-label="Spyglass"
              >
                <Eye className="w-5 h-5" />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => trigger('firePortSeq')}
                className={`relative h-16 w-20 rounded-2xl border-2 font-mono text-xs font-bold flex flex-col items-center justify-center active:scale-95 ${
                  portReloadPct >= 0.99
                    ? 'bg-black/90 border-[#6b4f36] text-[#6b4f36] shadow-[0_0_14px_rgba(0,255,102,0.3)]'
                    : 'bg-black/70 border-[#8c7458]/20 text-[#3d2e1e]/45'
                }`}
              >
                <Flame className="w-5 h-5 mb-0.5" />
                PORT
              </button>
              <button
                type="button"
                onClick={() => trigger('fireStarboardSeq')}
                className={`relative h-16 w-20 rounded-2xl border-2 font-mono text-xs font-bold flex flex-col items-center justify-center active:scale-95 ${
                  starboardReloadPct >= 0.99
                    ? 'bg-black/90 border-[#c9a66b] text-[#c9a66b] shadow-[0_0_14px_rgba(255,176,0,0.3)]'
                    : 'bg-black/70 border-[#8c7458]/20 text-[#3d2e1e]/45'
                }`}
              >
                <Flame className="w-5 h-5 mb-0.5" />
                STBD
              </button>
            </div>
          </>
        ) : (
          <>
            {/* Deck / Port / Boarding Mode */}
            <div className="flex items-center gap-2">
              {deckInteractPrompt && (
                <button
                  type="button"
                  onClick={() => trigger('interactSeq')}
                  className="animate-phosphor-pulse flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-black/95 border-2 border-[#6b4f36] text-[#6b4f36] font-mono text-xs font-bold uppercase active:scale-95"
                >
                  <Hand className="w-4 h-4" />
                  {deckInteractPrompt.type === 'loot'
                    ? 'LOOT'
                    : deckInteractPrompt.type === 'wheel'
                    ? 'STEER'
                    : deckInteractPrompt.type === 'enter_tavern'
                    ? 'ENTER'
                    : deckInteractPrompt.type === 'exit_tavern'
                    ? 'EXIT'
                    : 'OPEN'}
                </button>
              )}
              <button
                type="button"
                onClick={() => trigger('returnHelmSeq')}
                className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl amoled-panel-amber text-[#c9a66b] font-mono text-xs font-bold active:scale-95"
              >
                <Compass className="w-4 h-4" />
                {playMode === 'tavern' ? 'EXIT' : playMode === 'island' ? 'SHIP' : 'HELM'}
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => trigger('jumpSeq')}
                className="h-14 w-14 rounded-2xl amoled-panel flex flex-col items-center justify-center text-[#6b4f36] font-mono text-[10px] active:scale-95"
              >
                <ArrowUp className="w-5 h-5" />
                JUMP
              </button>
              <button
                type="button"
                onClick={() => trigger('pistolSeq')}
                className="h-14 w-16 rounded-2xl amoled-panel-amber flex flex-col items-center justify-center text-[#c9a66b] font-mono text-[10px] active:scale-95"
              >
                <Crosshair className="w-5 h-5" />
                PISTOL
              </button>
              <button
                type="button"
                onClick={() => trigger('attackSeq')}
                className="h-16 w-20 rounded-2xl bg-black/90 border-2 border-[#6b4f36] flex flex-col items-center justify-center text-[#6b4f36] font-mono text-xs font-bold shadow-[0_0_14px_rgba(0,255,102,0.3)] active:scale-95"
              >
                <Sword className="w-5 h-5 mb-0.5" />
                SLASH
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
