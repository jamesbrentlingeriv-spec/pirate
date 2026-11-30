import React, { useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';

export const OrientationGuard: React.FC = () => {
  const [showGuard, setShowGuard] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const isSmallPortrait = window.innerWidth < 860 && window.innerHeight > window.innerWidth;
      setShowGuard(isSmallPortrait);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!showGuard || dismissed) return null;

  return (
    <div
      data-ui-interactive="true"
      className="fixed inset-0 z-50 bg-black/95 flex flex-col items-center justify-center p-6 text-center"
    >
      <div className="amoled-panel-amber rounded-2xl p-6 max-w-xs flex flex-col items-center gap-4">
        <RotateCw className="w-10 h-10 text-[#c9a66b] animate-spin" style={{ animationDuration: '3s' }} />
        <h2 className="font-mono text-base font-bold text-[#c9a66b] uppercase tracking-wider">
          Rotate to Landscape
        </h2>
        <p className="text-xs font-mono text-[#3d2e1e]/75 leading-relaxed">
          Broadside cannons and dual virtual joysticks are tuned for widescreen landscape play.
        </p>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="px-4 py-2 rounded-lg border border-[#6b4f36]/60 text-[#6b4f36] font-mono text-xs hover:bg-[#6b4f36]/10"
        >
          Continue Anyway
        </button>
      </div>
    </div>
  );
};
