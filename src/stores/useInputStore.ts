import { create } from 'zustand';

export type TouchControlMode = 'auto' | 'on' | 'off';

interface InputState {
  touchMode: TouchControlMode;
  touchDetected: boolean;
  moveX: number; // -1 (left/port) to +1 (right/starboard)
  moveY: number; // -1 (back/reef) to +1 (forward/unfurl)
  sprint: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
  spyglassActive: boolean;
  spyglassZoom: number;
  worldClickConsumedAt: number;

  // Monotonic event counters consumed by controllers
  sailStepUpSeq: number;
  sailStepDownSeq: number;
  firePortSeq: number;
  fireStarboardSeq: number;
  ammoSwitchSeq: number;
  boardOrDockSeq: number;
  interactSeq: number;
  attackSeq: number;
  pistolSeq: number;
  jumpSeq: number;
  returnHelmSeq: number;
  cameraToggleSeq: number;
  mapToggleSeq: number;
  repairKitSeq: number;

  setTouchMode: (mode: TouchControlMode) => void;
  cycleTouchMode: () => void;
  markTouchDetected: () => void;
  setMoveVector: (x: number, y: number, sprint?: boolean) => void;
  addLookDelta: (dx: number, dy: number) => void;
  consumeLookDelta: () => { dx: number; dy: number };
  setSpyglassActive: (active: boolean) => void;
  toggleSpyglass: () => void;
  setSpyglassZoom: (zoom: number) => void;
  stepSpyglassZoom: (delta: number) => void;
  markWorldClickConsumed: () => void;
  trigger: (
    event:
      | 'sailStepUpSeq'
      | 'sailStepDownSeq'
      | 'firePortSeq'
      | 'fireStarboardSeq'
      | 'ammoSwitchSeq'
      | 'boardOrDockSeq'
      | 'interactSeq'
      | 'attackSeq'
      | 'pistolSeq'
      | 'jumpSeq'
      | 'returnHelmSeq'
      | 'cameraToggleSeq'
      | 'mapToggleSeq'
      | 'repairKitSeq'
  ) => void;
}

export const useInputStore = create<InputState>((set, get) => ({
  touchMode: 'auto',
  touchDetected:
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0),
  moveX: 0,
  moveY: 0,
  sprint: false,
  lookDeltaX: 0,
  lookDeltaY: 0,
  spyglassActive: false,
  spyglassZoom: 2.5,
  worldClickConsumedAt: 0,

  sailStepUpSeq: 0,
  sailStepDownSeq: 0,
  firePortSeq: 0,
  fireStarboardSeq: 0,
  ammoSwitchSeq: 0,
  boardOrDockSeq: 0,
  interactSeq: 0,
  attackSeq: 0,
  pistolSeq: 0,
  jumpSeq: 0,
  returnHelmSeq: 0,
  cameraToggleSeq: 0,
  mapToggleSeq: 0,
  repairKitSeq: 0,

  setTouchMode: (touchMode) => set({ touchMode }),
  cycleTouchMode: () =>
    set((s) => ({
      touchMode: s.touchMode === 'auto' ? 'on' : s.touchMode === 'on' ? 'off' : 'auto',
    })),
  markTouchDetected: () => {
    if (!get().touchDetected) set({ touchDetected: true });
  },
  setMoveVector: (moveX, moveY, sprint = false) => set({ moveX, moveY, sprint }),
  addLookDelta: (dx, dy) =>
    set((s) => ({
      lookDeltaX: s.lookDeltaX + dx,
      lookDeltaY: s.lookDeltaY + dy,
    })),
  consumeLookDelta: () => {
    const { lookDeltaX, lookDeltaY } = get();
    if (lookDeltaX !== 0 || lookDeltaY !== 0) {
      set({ lookDeltaX: 0, lookDeltaY: 0 });
    }
    return { dx: lookDeltaX, dy: lookDeltaY };
  },
  setSpyglassActive: (spyglassActive) => set({ spyglassActive }),
  toggleSpyglass: () => set((s) => ({ spyglassActive: !s.spyglassActive })),
  setSpyglassZoom: (zoom) =>
    set({ spyglassZoom: Math.max(2.0, Math.min(6.0, Math.round(zoom * 2) / 2)) }),
  stepSpyglassZoom: (delta) =>
    set((s) => ({
      spyglassZoom: Math.max(2.0, Math.min(6.0, Math.round((s.spyglassZoom + delta) * 2) / 2)),
    })),
  markWorldClickConsumed: () => set({ worldClickConsumedAt: performance.now() }),
  trigger: (event) => set((s) => ({ [event]: s[event] + 1 })),
}));
