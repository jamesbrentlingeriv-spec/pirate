import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useGameStore } from '../../stores/useGameStore';

export const SplashScreen: React.FC = () => {
  const setScreen = useGameStore((s) => s.setScreen);
  const [showGif, setShowGif] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= 1024);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const handleVideoEnded = useCallback(() => {
    setShowGif(true);
  }, []);

  const handleTap = useCallback(() => {
    setScreen('menu');
  }, [setScreen]);

  const mediaClasses = isDesktop
    ? 'w-[90vw] max-h-[90vh] aspect-[16/9] object-contain bg-black'
    : 'w-full h-full object-cover bg-black';

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-[60] bg-black flex items-center justify-center"
      onClick={handleTap}
      onPointerDown={handleTap}
    >
      {!showGif ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          onEnded={handleVideoEnded}
          className={mediaClasses}
          src="/main menu.mp4"
        />
      ) : (
        <img
          src="/main menu.gif"
          alt="Splash"
          className={mediaClasses}
          onClick={handleTap}
          onPointerDown={handleTap}
        />
      )}
    </div>
  );
};
