import React, { useState, useEffect } from 'react';
import {
  X,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  AlertTriangle,
  Lock,
  RefreshCw,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

interface JaduPePublicConfig {
  isJaduPeEnabled: boolean;
  isConfigured: boolean;
  jadupeDisplayName: string;
  jadupeAutoCredit: boolean;
}

const isSafeJaduPeRedirectUrl = (raw?: string): boolean => {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'jadupe.com' ||
      host.endsWith('.jadupe.com') ||
      host === 'jadupe.in' ||
      host.endsWith('.jadupe.in')
    );
  } catch {
    return false;
  }
};

async function safeParseJsonResponse(
  res: Response
): Promise<{ ok: boolean; status: number; data: any; isHtml: boolean }> {
  const text = await res.text();
  const trimmed = text.trim();
  const isHtml = /^<!doctype\s+html|^<html/i.test(trimmed);
  if (!trimmed || isHtml) {
    return { ok: false, status: res.status, data: null, isHtml };
  }
  try {
    return { ok: res.ok, status: res.status, data: JSON.parse(trimmed), isHtml: false };
  } catch {
    return { ok: false, status: res.status, data: null, isHtml: false };
  }
}

export const RechargeModal: React.FC = () => {
  const {
    user,
    closeModal,
    showToast,
    theme,
    platformSettings,
  } = useApp();

  const minDeposit =
    typeof platformSettings?.minRecharge === 'number' && !isNaN(platformSettings.minRecharge) && platformSettings.minRecharge > 0
      ? platformSettings.minRecharge
      : 0.01;
  const isRechargeAllowed = platformSettings?.isRechargeEnabled !== false;

  const [jadupeConfig, setJadupeConfig] = useState<JaduPePublicConfig>({
    isJaduPeEnabled: platformSettings?.isJaduPeEnabled !== false,
    isConfigured: false,
    jadupeDisplayName: platformSettings?.jadupeDisplayName || 'JaduPe Instant UPI',
    jadupeAutoCredit: platformSettings?.jadupeAutoCredit !== false,
  });

  const PRESETS =
    minDeposit < 25
      ? [minDeposit, 1, 5, 10, 20, 25, 50, 100].filter((v, idx, arr) => arr.indexOf(v) === idx && v >= minDeposit)
      : [20, 25, 50, 100, 200, 500, 1000].filter((v) => v >= minDeposit);
  const [selectedAmount, setSelectedAmount] = useState<number>(() => (minDeposit < 25 ? minDeposit : 25));
  const [customAmount, setCustomAmount] = useState<string>('');

  // JaduPe Live Gateway State
  const [isCreatingJaduPe, setIsCreatingJaduPe] = useState(false);
  const [jadupeError, setJadupeError] = useState<string>('');

  // Load live JaduPe server config safely on mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/jadupe/config', { headers: { Accept: 'application/json' } });
        const parsed = await safeParseJsonResponse(res);
        const data = parsed.data;
        if (active && data?.success && data?.config) {
          setJadupeConfig({
            isJaduPeEnabled: data.config.isJaduPeEnabled !== false,
            isConfigured: Boolean(data.config.isConfigured),
            jadupeDisplayName: String(data.config.jadupeDisplayName || 'JaduPe Instant UPI'),
            jadupeAutoCredit: data.config.jadupeAutoCredit !== false,
          });
        }
      } catch {}
    })();
    return () => {
      active = false;
    };
  }, []);

  // Active USD amount entered by the user
  const activeAmount = customAmount ? parseFloat(customAmount) || 0 : selectedAmount;
  // 1 USD converts to 100 INR in payment mode (minimum 1 INR for micro-deposits)
  const paymentInrAmount = Math.max(1, Math.round(activeAmount * 100));

  // Initiate JaduPe Gateway Order & Redirect Directly to JaduPe Payment Page
  const handleStartJaduPePayment = async () => {
    if (!isRechargeAllowed || !jadupeConfig.isJaduPeEnabled) {
      showToast('Add Money is currently paused by platform administrator.', 'error');
      return;
    }
    if (activeAmount < minDeposit) {
      showToast(
        `Minimum deposit is $${minDeposit < 1 ? minDeposit.toFixed(2) : minDeposit} (₹${Math.max(1, Math.round(minDeposit * 100)).toLocaleString()})`,
        'error'
      );
      return;
    }
    if (!user?.id) {
      showToast('Please log in to add money via JaduPe.', 'error');
      return;
    }

    setIsCreatingJaduPe(true);
    setJadupeError('');

    try {
      const res = await fetch('/api/jadupe/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          amountUsd: activeAmount,
          customerName: user.nickname || 'Nexa Member',
          customerPhone: user.phone || '',
        }),
      });
      const parsed = await safeParseJsonResponse(res);
      const data = parsed.data;
      if (!data) {
        const friendlyMsg = parsed.isHtml
          ? 'JaduPe server abhi restart ho raha hai. Kripya 5 second baad retry karein.'
          : 'JaduPe server se valid response nahi mila. Kripya thodi der baad retry karein.';
        setJadupeError(friendlyMsg);
        showToast(friendlyMsg, 'error');
        return;
      }
      if (!res.ok || !data?.success) {
        const errMsg = data?.error || 'Could not initiate JaduPe payment.';
        setJadupeError(errMsg);
        showToast(errMsg, 'error');
        return;
      }

      const paymentUrl = String(data.order?.paymentUrl || '').trim();
      const orderId = String(data.order?.orderId || '').trim();
      if (!paymentUrl || !isSafeJaduPeRedirectUrl(paymentUrl)) {
        const msg = 'JaduPe payment link generate nahi ho paya. Kripya dobara try karein.';
        setJadupeError(msg);
        showToast(msg, 'error');
        return;
      }

      try {
        if (orderId) {
          sessionStorage.setItem('nexa_pending_jadupe_order_id', orderId);
          localStorage.setItem('nexa_pending_jadupe_order_id', orderId);
        }
      } catch {}

      window.location.assign(paymentUrl);
    } catch (err: any) {
      const msg = err?.message || 'Network error while connecting to JaduPe.';
      setJadupeError(msg);
      showToast(msg, 'error');
    } finally {
      setIsCreatingJaduPe(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div
        className={`w-full max-w-lg rounded-3xl p-5 sm:p-6 relative max-h-[92vh] overflow-y-auto overscroll-contain transition-all shadow-2xl ${
          theme === 'obsidian-gold'
            ? 'bg-slate-900 border border-amber-500/30 text-slate-100'
            : theme === 'cyber-hydrogen'
            ? 'bg-slate-900 border border-cyan-500/30 text-slate-100'
            : 'bg-white border border-slate-100 text-slate-800'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Add Money</h3>
              <span className="text-[10px] bg-indigo-600 text-white font-extrabold px-2 py-0.5 rounded-full shadow-sm flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                JaduPe Instant
              </span>
            </div>
            <p className="text-xs text-slate-400">Instant Wallet Recharge • 1 USD = 100 INR</p>
          </div>
          <button
            onClick={closeModal}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Paused Banner if Disabled by Admin */}
        {(!isRechargeAllowed || !jadupeConfig.isJaduPeEnabled) && (
          <div className="mt-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Add Money Temporarily Paused</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {platformSettings?.rechargeNotice ||
                  'JaduPe deposit gateway is currently undergoing scheduled maintenance. Please check back shortly.'}
              </div>
            </div>
          </div>
        )}

        <div className="mt-3.5 space-y-4">
          {/* Quick Presets */}
          <div>
            <label className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-1.5">
              Select Amount ($ USD)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PRESETS.map((amt) => {
                const isSelected = !customAmount && selectedAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => {
                      setSelectedAmount(amt);
                      setCustomAmount('');
                    }}
                    className={`py-2 px-2 rounded-xl text-xs font-bold transition-all relative cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 ring-2 ring-indigo-500'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200/60 dark:border-slate-700 hover:border-indigo-500'
                    }`}
                  >
                    ${amt < 1 ? amt.toString() : amt.toLocaleString()}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Amount input */}
          <div>
            <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-2">
              <span className="text-sm font-bold text-slate-400 mr-2">$</span>
              <input
                type="number"
                min={minDeposit}
                step="0.01"
                value={customAmount}
                onChange={(e) => setCustomAmount(e.target.value)}
                placeholder={`Or enter custom amount (Min $${minDeposit < 1 ? minDeposit.toFixed(2) : minDeposit})`}
                className="w-full text-xs font-semibold outline-none bg-transparent text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Conversion Display Banner */}
          <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 shadow-sm">
            <div className="flex items-center justify-between font-bold mb-1">
              <span className="text-[11px] text-emerald-700 dark:text-emerald-300">
                NPCI Exchange Rate Conversion
              </span>
              <span className="text-[10px] bg-emerald-600 text-white px-2 py-0.5 rounded-full font-extrabold shadow-xs">
                $1.00 USD = ₹100 INR
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between text-xs pt-1.5 border-t border-emerald-200/60 dark:border-emerald-800/60">
              <div className="flex flex-col">
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Wallet Credits</span>
                <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                  ${activeAmount.toFixed(2)} USD
                </span>
              </div>
              <div className="flex flex-col items-end">
                <span className="text-[10px] text-slate-500 dark:text-slate-400">Exact Payable INR</span>
                <span className="text-base font-black text-emerald-700 dark:text-emerald-300">
                  ₹{paymentInrAmount.toLocaleString()} INR
                </span>
              </div>
            </div>
          </div>

          {/* JaduPe Direct Payment Gateway Flow */}
          <div className="space-y-3.5">
            <div className="p-4 rounded-3xl bg-gradient-to-b from-slate-900 via-indigo-950/80 to-slate-950 border border-indigo-500/30 text-white shadow-xl space-y-3.5">
              <div className="flex items-center justify-between pb-2 border-b border-indigo-500/20">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-indigo-300" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-white">
                      {jadupeConfig.jadupeDisplayName}
                    </div>
                    <div className="text-[10px] text-indigo-300">
                      {jadupeConfig.jadupeAutoCredit
                        ? 'Instant Auto-Verify & Auto Wallet Credit'
                        : 'Automated UPI Verification + Admin Review'}
                    </div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[9px] font-extrabold uppercase">
                  0% Fee
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-[10px]">
                <div className="p-2 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="font-bold text-white">No UTR Needed</div>
                  <div className="text-slate-400 mt-0.5">Auto Detect</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="font-bold text-emerald-400">₹1L Limit</div>
                  <div className="text-slate-400 mt-0.5">All UPI Apps</div>
                </div>
                <div className="p-2 rounded-xl bg-slate-800/70 border border-slate-700/60">
                  <div className="font-bold text-indigo-300">5-15 Sec</div>
                  <div className="text-slate-400 mt-0.5">Fast Credit</div>
                </div>
              </div>

              {jadupeError && (
                <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-xs text-amber-200">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span className="text-[11px] leading-relaxed">{jadupeError}</span>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={
                  isCreatingJaduPe ||
                  !isRechargeAllowed ||
                  !jadupeConfig.isJaduPeEnabled ||
                  activeAmount < minDeposit
                }
                onClick={handleStartJaduPePayment}
                className="w-full py-3.5 rounded-xl font-bold text-white bg-gradient-to-r from-indigo-600 via-violet-600 to-indigo-700 hover:from-indigo-500 hover:to-violet-500 transition-all flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isCreatingJaduPe ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Opening JaduPe Payment...</span>
                  </>
                ) : (
                  <>
                    <Zap className="w-4 h-4 text-amber-300" />
                    <span>Pay ₹{paymentInrAmount.toLocaleString()} via JaduPe</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              <p className="text-[10px] text-slate-400 text-center leading-relaxed">
                PhonePe, Google Pay, Paytm, BHIM aur Navi UPI supported. JaduPe auto-match ke liye kabhi-kabhi amount me ₹0.01–₹0.99 paise jodta hai — wahi exact amount pay karein, aapka pura balance automatically credit ho jayega.
              </p>
            </div>
          </div>

          {/* Trust & Compliance info */}
          <div className="pt-2 flex items-center justify-center gap-4 text-[10px] text-slate-400">
            <span className="flex items-center gap-1">
              <Lock className="w-3 h-3 text-emerald-500" />
              NPCI & PCI-DSS
            </span>
            <span>•</span>
            <span>JaduPe Verified UPI</span>
            <span>•</span>
            <span>Auto Wallet Credit</span>
          </div>
        </div>
      </div>
    </div>
  );
};
