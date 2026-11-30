import { useEffect, useRef } from 'react';
import { useGameStore } from '../stores/useGameStore';
import { useInputStore } from '../stores/useInputStore';

export function usePlayerInput() {
  const keysRef = useRef<Set<string>>(new Set());
  const draggingRef = useRef(false);
  const rmbDraggingRef = useRef(false);
  const rmbDownAtRef = useRef(0);
  const rmbWasActiveRef = useRef(false);
  const lastMouseRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragDistanceRef = useRef(0);

  useEffect(() => {
    const syncMovement = () => {
      const keys = keysRef.current;
      let mx = 0;
      let my = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) my += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) my -= 1;
      const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
      useInputStore.getState().setMoveVector(mx, my, sprint);
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const game = useGameStore.getState();
      if (game.screen !== 'playing') return;

      if (e.code === 'Escape') {
        if (game.activeModal !== 'none') {
          game.setActiveModal('none');
        }
        useInputStore.getState().setSpyglassActive(false);
        return;
      }

      if (e.code === 'KeyM') {
        game.setActiveModal(game.activeModal === 'map' ? 'none' : 'map');
        return;
      }

      if (game.activeModal !== 'none') return;

      const wasPressed = keysRef.current.has(e.code);
      keysRef.current.add(e.code);
      syncMovement();

      if (wasPressed) return;

      const input = useInputStore.getState();

      if (game.playMode === 'helm') {
        if (e.code === 'KeyW' || e.code === 'ArrowUp') {
          input.trigger('sailStepUpSeq');
        } else if (e.code === 'KeyS' || e.code === 'ArrowDown') {
          input.trigger('sailStepDownSeq');
        } else if (e.code === 'KeyQ') {
          input.trigger('firePortSeq');
        } else if (e.code === 'KeyE') {
          input.trigger('fireStarboardSeq');
        } else if (e.code === 'Digit1') {
          game.setAmmoType('round');
        } else if (e.code === 'Digit2') {
          game.setAmmoType('chain');
        } else if (e.code === 'KeyF') {
          input.trigger('boardOrDockSeq');
        } else if (e.code === 'KeyC') {
          game.cycleCameraView();
        } else if (e.code === 'KeyZ') {
          input.setSpyglassActive(!input.spyglassActive);
        } else if (e.code === 'KeyR') {
          input.trigger('repairKitSeq');
        }
      } else {
        // Deck / Port / Boarding Mode
        if (e.code === 'Space') {
          e.preventDefault();
          input.trigger('jumpSeq');
        } else if (e.code === 'KeyE') {
          input.trigger('interactSeq');
        } else if (e.code === 'KeyF') {
          input.trigger('returnHelmSeq');
        } else if (e.code === 'KeyR') {
          input.trigger('repairKitSeq');
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
      syncMovement();
    };

    const onBlur = () => {
      rmbDraggingRef.current = false;
      draggingRef.current = false;
      keysRef.current.clear();
      useInputStore.getState().setMoveVector(0, 0, false);
      useInputStore.getState().setSpyglassActive(false);
    };

    const onTouchStart = () => {
      useInputStore.getState().markTouchDetected();
    };

    const onMouseDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && target.closest('[data-ui-interactive="true"]')) return;

      const game = useGameStore.getState();
      if (game.screen !== 'playing' || game.activeModal !== 'none') return;

      if (e.button === 0) {
        draggingRef.current = true;
        dragDistanceRef.current = 0;
        lastMouseRef.current = { x: e.clientX, y: e.clientY };
      } else if (e.button === 2) {
        if (game.playMode === 'helm') {
          rmbDraggingRef.current = true;
          lastMouseRef.current = { x: e.clientX, y: e.clientY };
          rmbDownAtRef.current = performance.now();
          const inp = useInputStore.getState();
          rmbWasActiveRef.current = inp.spyglassActive;
          if (!inp.spyglassActive) {
            inp.setSpyglassActive(true);
          }
        } else {
          useInputStore.getState().trigger('pistolSeq');
        }
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current && !rmbDraggingRef.current) return;
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      dragDistanceRef.current += Math.abs(dx) + Math.abs(dy);
      const inp = useInputStore.getState();
      const sensScale = inp.spyglassActive ? 0.45 / (inp.spyglassZoom / 2.5) : 1;
      inp.addLookDelta(dx * 0.0065 * sensScale, dy * 0.005 * sensScale);
    };

    const onMouseUp = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (e.button === 0 && draggingRef.current) {
        draggingRef.current = false;
        const game = useGameStore.getState();
        const justClickedWorldObj =
          performance.now() - useInputStore.getState().worldClickConsumedAt < 120;
        if (
          !justClickedWorldObj &&
          dragDistanceRef.current < 8 &&
          game.screen === 'playing' &&
          game.activeModal === 'none' &&
          game.playMode !== 'helm' &&
          !(target && target.closest('[data-ui-interactive="true"]'))
        ) {
          useInputStore.getState().trigger('attackSeq');
        }
      } else if (e.button === 2) {
        rmbDraggingRef.current = false;
        const game = useGameStore.getState();
        if (game.playMode === 'helm') {
          const heldMs = performance.now() - rmbDownAtRef.current;
          if (heldMs >= 220 || rmbWasActiveRef.current) {
            useInputStore.getState().setSpyglassActive(false);
          }
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || !target.closest('[data-ui-interactive="true"]')) {
        e.preventDefault();
      }
    };

    const onWheel = (e: WheelEvent) => {
      const game = useGameStore.getState();
      if (game.screen !== 'playing' || game.activeModal !== 'none' || game.playMode !== 'helm') {
        return;
      }
      const inp = useInputStore.getState();
      if (inp.spyglassActive) {
        inp.stepSpyglassZoom(e.deltaY < 0 ? 0.5 : -0.5);
        return;
      }
      if (e.deltaY < -8) {
        if (game.cameraView === 'wide') game.setCameraView('chase');
        else if (game.cameraView === 'chase') game.setCameraView('deck');
      } else if (e.deltaY > 8) {
        if (game.cameraView === 'deck') game.setCameraView('chase');
        else if (game.cameraView === 'chase') game.setCameraView('wide');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('wheel', onWheel, { passive: true });

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('wheel', onWheel);
    };
  }, []);
}
