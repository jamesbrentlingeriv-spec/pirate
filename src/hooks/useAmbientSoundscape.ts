import { useEffect } from 'react';
import { useGameStore } from '../stores/useGameStore';
import { sfx } from '../utils/soundEffects';

export function useAmbientSoundscape() {
  useEffect(() => {
    const handleUnlock = () => {
      sfx.unlock();
    };

    window.addEventListener('pointerdown', handleUnlock, { passive: true });
    window.addEventListener('keydown', handleUnlock, { passive: true });
    window.addEventListener('touchstart', handleUnlock, { passive: true });

    const ambientInterval = window.setInterval(() => {
      const gs = useGameStore.getState();
      sfx.updateAmbient({
        active: gs.screen === 'playing',
        indoors: gs.playMode === 'tavern',
        sailing: gs.playMode === 'helm',
        speedNorm: Math.min(1, Math.max(0, Math.abs(gs.playerSpeed) / 14)),
        muted: gs.soundMuted,
      });
    }, 120);

    let creakTimer: number | null = null;
    const scheduleNextCreak = () => {
      const delayMs = 5500 + Math.random() * 4000;
      creakTimer = window.setTimeout(() => {
        const gs = useGameStore.getState();
        if (
          gs.screen === 'playing' &&
          !gs.soundMuted &&
          (gs.playMode === 'helm' || gs.playMode === 'boarding' || gs.playMode === 'port')
        ) {
          sfx.shipCreak();
        }
        scheduleNextCreak();
      }, delayMs);
    };
    scheduleNextCreak();

    return () => {
      window.removeEventListener('pointerdown', handleUnlock);
      window.removeEventListener('keydown', handleUnlock);
      window.removeEventListener('touchstart', handleUnlock);
      window.clearInterval(ambientInterval);
      if (creakTimer !== null) window.clearTimeout(creakTimer);
    };
  }, []);
}
