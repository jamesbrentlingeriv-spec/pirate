import React from 'react';
import { Check, Coins, Map as MapIcon, ScrollText, X } from 'lucide-react';
import { useGameStore } from '../../stores/useGameStore';
import { sfx } from '../../utils/soundEffects';

export const BountyDialogue: React.FC = () => {
  const activeModal = useGameStore((s) => s.activeModal);
  const bountyStatus = useGameStore((s) => s.bountyStatus);
  const activeBounty = useGameStore((s) => s.activeBounty);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const acceptBounty = useGameStore((s) => s.acceptBounty);
  const declineBounty = useGameStore((s) => s.declineBounty);
  const claimBountyReward = useGameStore((s) => s.claimBountyReward);

  if (activeModal !== 'bounty') return null;

  const dialogue =
    bountyStatus === 'available'
      ? `${activeBounty.flavourLine} Sink her, and I'll make it worth your while.`
      : bountyStatus === 'active'
      ? `${activeBounty.name} is still sailing. I've marked her current position on your sea chart. Destroy that ship, then come back to me.`
      : bountyStatus === 'ready'
      ? `So ${activeBounty.name} is finally at the bottom where she belongs. Good work, Captain. Your cut is ${activeBounty.reward.doubloons} doubloons and ${activeBounty.reward.scrap} scrap.`
      : `Your reward is already in your purse. The lanes are safer thanks to you, Captain.`;

  const handleClaim = () => {
    if (bountyStatus !== 'ready') return;
    claimBountyReward();
    sfx.lootChime();
  };

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center p-3 sm:p-5 pb-safe pl-safe pr-safe">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="bounty-speaker"
        data-ui-interactive="true"
        className="pointer-events-auto w-full max-w-3xl rounded-2xl border border-[#c9a66b]/70 bg-black/95 shadow-[0_0_35px_rgba(255,176,0,0.18)] backdrop-blur-md"
      >
        <div className="flex items-center justify-between border-b border-[#c9a66b]/25 px-4 py-2.5">
          <div className="flex items-center gap-2.5">
            <div className="rounded-lg border border-[#c9a66b]/40 bg-[#c9a66b]/10 p-1.5">
              <ScrollText className="h-4 w-4 text-[#c9a66b]" />
            </div>
            <div>
              <h2 id="bounty-speaker" className="font-mono text-sm font-bold uppercase tracking-wider text-[#c9a66b]">
                Bounty
              </h2>
              <p className="font-mono text-[9px] uppercase tracking-widest text-[#3d2e1e]/45">
                Bounty Hunter · Port Haven Tavern
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close conversation"
            onClick={() => setActiveModal('none')}
            className="rounded-lg p-1.5 text-[#3d2e1e]/55 hover:bg-[#e6d5bd]/10 hover:text-[#3d2e1e]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-4 py-4 sm:px-5">
          <p className="font-mono text-xs leading-relaxed text-[#3d2e1e]/90 sm:text-sm">{dialogue}</p>
          <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {bountyStatus === 'available' && (
              <>
                <button
                  type="button"
                  onClick={declineBounty}
                  className="rounded-xl border border-[#8c7458]/25 px-4 py-2.5 font-mono text-xs font-bold text-[#3d2e1e]/65 hover:bg-[#e6d5bd]/10 hover:text-[#3d2e1e]"
                >
                  NOT NOW
                </button>
                <button
                  type="button"
                  data-testid="accept-bounty"
                  onClick={acceptBounty}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#c9a66b] bg-[#c9a66b] px-5 py-2.5 font-mono text-xs font-bold text-black hover:brightness-110 active:scale-95"
                >
                  <Check className="h-4 w-4" /> TAKE THE BOUNTY
                </button>
              </>
            )}

            {bountyStatus === 'active' && (
              <>
                <button
                  type="button"
                  onClick={() => setActiveModal('none')}
                  className="rounded-xl border border-[#8c7458]/25 px-4 py-2.5 font-mono text-xs font-bold text-[#3d2e1e]/65 hover:bg-[#e6d5bd]/10 hover:text-[#3d2e1e]"
                >
                  BACK
                </button>
                <button
                  type="button"
                  onClick={() => setActiveModal('map')}
                  className="flex items-center justify-center gap-2 rounded-xl border border-[#6b4f36]/70 px-5 py-2.5 font-mono text-xs font-bold text-[#6b4f36] hover:bg-[#6b4f36]/10"
                >
                  <MapIcon className="h-4 w-4" /> VIEW TARGET ON CHART
                </button>
              </>
            )}

            {bountyStatus === 'ready' && (
              <button
                type="button"
                data-testid="claim-bounty-reward"
                onClick={handleClaim}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#c9a66b] bg-[#c9a66b] px-5 py-2.5 font-mono text-xs font-bold text-black hover:brightness-110 active:scale-95"
              >
                <Coins className="h-4 w-4" /> CLAIM {activeBounty.reward.doubloons}g + {activeBounty.reward.scrap} SCRAP
              </button>
            )}

            {bountyStatus === 'completed' && (
              <button
                type="button"
                onClick={() => setActiveModal('none')}
                className="rounded-xl border border-[#6b4f36]/70 px-5 py-2.5 font-mono text-xs font-bold text-[#6b4f36] hover:bg-[#6b4f36]/10"
              >
                BACK TO PORT
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
