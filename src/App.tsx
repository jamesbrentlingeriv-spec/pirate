import React from 'react';
import { GameCanvas } from './components/GameCanvas';
import { BountyDialogue } from './components/ui/BountyDialogue';
import { HudOverlay } from './components/ui/HudOverlay';
import { InstallPwaBanner } from './components/ui/InstallPwaBanner';
import { MainMenu } from './components/ui/MainMenu';
import { OrientationGuard } from './components/ui/OrientationGuard';
import { PortShopModals } from './components/ui/PortShopModals';
import { SeaChartModal } from './components/ui/SeaChartModal';
import { SplashScreen } from './components/ui/SplashScreen';
import { SpyglassOverlay } from './components/ui/SpyglassOverlay';
import { TouchControls } from './components/ui/TouchControls';
import { useAmbientSoundscape } from './hooks/useAmbientSoundscape';
import { usePlayerInput } from './hooks/usePlayerInput';
import { useGameStore } from './stores/useGameStore';

export function App() {
  usePlayerInput();
  useAmbientSoundscape();
  const screen = useGameStore((s) => s.screen);

  return (
    <main className="relative w-screen h-screen bg-black overflow-hidden">
      <InstallPwaBanner />
      <OrientationGuard />
      {screen === 'splash' && <SplashScreen />}
      {screen === 'menu' && <MainMenu />}

      {screen === 'playing' && (
        <>
          <GameCanvas />
          <SpyglassOverlay />
          <HudOverlay />
          <TouchControls />
          <BountyDialogue />
          <SeaChartModal />
          <PortShopModals />
        </>
      )}
    </main>
  );
}

export default App;
