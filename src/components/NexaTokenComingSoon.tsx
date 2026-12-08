import React, { useState, useEffect } from 'react';
import { Bell, Check, ChevronRight, X, ShieldCheck, Layers, Coins } from 'lucide-react';
import { useApp } from '../context/AppContext';

const TOKEN_IMAGE_URL = '/assets/aistudio/Screenshot_2026-11-23_09.52.20_e5446d0e.png';

export const NexaTokenComingSoon: React.FC = () => {
  const { user, showToast } = useApp();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [imageError, setImageError] = useState(false);

  const storageKey = `nexa_token_notify_${user?.id || user?.phone || 'guest'}`;
  const [isNotified, setIsNotified] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem(storageKey) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      setIsNotified(localStorage.getItem(storageKey) === '1');
    } catch {
      setIsNotified(false);
    }
  }, [storageKey]);

  const handleToggleNotify = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const next = !isNotified;
    setIsNotified(next);
    try {
      if (next) {
        localStorage.setItem(storageKey, '1');
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {}

    if (next) {
      showToast('Nexa Coin (₹0.35) launch alert enabled! You will be notified as soon as it launches.', 'success');
    } else {
      showToast('Nexa Coin launch alert removed.', 'info');
    }
  };

  const renderCoinVisual = (sizeClass: string) => (
    <div
      className={`${sizeClass} rounded-full overflow-hidden shrink-0 ring-2 ring-amber-400/70 shadow-lg shadow-amber-500/20 bg-gradient-to-br from-amber-500/20 via-blue-950 to-slate-950 flex items-center justify-center relative`}
    >
      {!imageError ? (
        <img
          src={TOKEN_IMAGE_URL}
          alt="Nexa Coin"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className="w-full h-full object-cover object-[50%_44%] scale-[1.14] select-none pointer-events-none"
        />
      ) : (
        <div className="flex flex-col items-center justify-center text-amber-300">
          <Coins className="w-7 h-7" />
          <span className="text-[9px] font-bold tracking-wider mt-0.5">NXAI</span>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Home Page Feature Card — Nexa Coin ₹0.35 Coming Soon */}
      <section aria-label="Nexa Coin Coming Soon" className="mt-3">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setIsModalOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setIsModalOpen(true);
            }
          }}
          className="w-full text-left rounded-3xl bg-gradient-to-br from-[#07142b] via-[#0c2147] to-[#0f172a] border border-amber-400/35 p-4 shadow-lg shadow-slate-900/15 hover:border-amber-400/60 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-[0.99]"
        >
          <div className="flex items-center gap-3.5">
            {renderCoinVisual('w-16 h-16')}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-amber-300 tracking-wide flex-wrap">
                <span>Coming Soon</span>
                <span aria-hidden="true" className="text-amber-300/50">·</span>
                <span className="text-emerald-300 font-bold">₹0.35 INR</span>
              </div>

              <h3 className="text-base font-extrabold text-white tracking-tight leading-snug mt-0.5">
                Nexa Coin <span className="text-amber-300 font-mono text-sm">₹0.35</span>
              </h3>

              <p className="text-xs text-slate-300 leading-relaxed mt-0.5 line-clamp-2">
                Launching at ₹0.35 INR — Official Nexa ecosystem coin with member rewards &amp; staking.
              </p>
            </div>
          </div>

          <div className="mt-3.5 pt-3 border-t border-white/10 flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={handleToggleNotify}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                isNotified
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/30'
                  : 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 hover:from-amber-300 hover:to-yellow-400 shadow-md shadow-amber-500/20'
              }`}
            >
              {isNotified ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Notify Enabled</span>
                </>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5" />
                  <span>Notify Me</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setIsModalOpen(true);
              }}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-200 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <span>Coin Details</span>
              <ChevronRight className="w-3.5 h-3.5 text-amber-300" />
            </button>
          </div>
        </div>
      </section>

      {/* Coin Coming Soon Detail Sheet / Modal */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-in fade-in p-0 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-gradient-to-b from-[#07142b] via-[#0b1d3d] to-[#0f172a] border-t sm:border border-amber-400/35 text-slate-100 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
            {/* Mobile Sheet Handle */}
            <div className="pt-3 pb-1 sm:hidden flex justify-center">
              <div className="w-10 h-1.5 rounded-full bg-white/20" />
            </div>

            {/* Header */}
            <div className="px-5 pt-3 pb-3 flex items-center justify-between border-b border-white/10">
              <div>
                <p className="text-[11px] font-semibold text-amber-300">
                  Official Launch Preview · Coming Soon
                </p>
                <h3 className="text-base font-extrabold text-white mt-0.5">
                  Nexa Coin (NXAI) · ₹0.35
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Close Nexa Coin Preview"
                className="min-h-[44px] min-w-[44px] rounded-full hover:bg-white/10 text-slate-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="p-5 overflow-y-auto space-y-5">
              {/* Hero Token Artwork */}
              <div className="flex flex-col items-center text-center">
                {renderCoinVisual('w-36 h-36')}
                <div className="mt-4 px-4 py-1.5 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-300 text-xs font-extrabold font-mono">
                  Launch Price: ₹0.35 INR · Coming Soon
                </div>
                <h4 className="text-lg font-extrabold text-white mt-3 tracking-tight">
                  Nexa Coin — Powered by Blockchain
                </h4>
                <p className="text-xs text-slate-300 mt-1 max-w-xs leading-relaxed">
                  Nexa Coin is preparing for official launch at ₹0.35 INR. Active platform members will get priority early access, staking benefits, and ecosystem rewards.
                </p>
              </div>

              {/* Key Highlights */}
              <div className="divide-y divide-white/10 border-y border-white/10">
                <div className="py-3 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-400/15 text-amber-300 flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">01. Verified Blockchain Contract</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Transparent supply &amp; audited smart contract built for fast, low-fee settlements.
                    </p>
                  </div>
                </div>

                <div className="py-3 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-400/15 text-sky-300 flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">02. Early Member Airdrop &amp; Rewards</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Existing Nexa AI users and active team builders receive priority allocation at launch.
                    </p>
                  </div>
                </div>

                <div className="py-3 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-400/15 text-emerald-300 flex items-center justify-center shrink-0">
                    <Coins className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">03. Staking &amp; Utility Ecosystem</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Innovate, earn, and grow with token staking pools and direct wallet conversion.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Sticky Action */}
            <div className="p-4 border-t border-white/10 bg-[#07142b]/95 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleToggleNotify}
                className={`flex-1 min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                  isNotified
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 hover:bg-emerald-500/30'
                    : 'bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 hover:from-amber-300 hover:to-yellow-400 shadow-lg shadow-amber-500/20'
                }`}
              >
                {isNotified ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Early Access Alert Active</span>
                  </>
                ) : (
                  <>
                    <Bell className="w-4 h-4" />
                    <span>Notify Me on Launch</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[46px] px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
