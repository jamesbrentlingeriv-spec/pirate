import React, { useEffect, useState } from 'react';
import { Download, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallPwaBanner: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (!deferredPrompt || dismissed) return null;

  const handleInstall = async () => {
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
    }
  };

  return (
    <div
      data-ui-interactive="true"
      className="fixed top-2 left-1/2 -translate-x-1/2 z-50 pt-safe"
    >
      <div className="amoled-panel rounded-xl px-4 py-2 flex items-center gap-3 shadow-[0_0_24px_rgba(107,79,54,0.22)]">
        <Download className="w-4 h-4 text-[#6b4f36] shrink-0" />
        <span className="text-xs font-mono text-[#3d2e1e]">
          Install <span className="text-[#c9a66b] font-bold">A Blackened Flag</span> for offline play
        </span>
        <button
          type="button"
          onClick={handleInstall}
          className="px-3 py-1 rounded-lg bg-[#6b4f36] text-black font-mono text-xs font-bold hover:brightness-110 active:scale-95"
        >
          INSTALL APP
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          className="p-1 text-[#3d2e1e]/60 hover:text-[#3d2e1e]"
          aria-label="Dismiss install banner"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
