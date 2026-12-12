import React, { useState, useEffect, useMemo } from 'react';
import { X, Building2, AlertCircle, ArrowDownToLine, ShieldCheck, Smartphone, Clock } from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  evaluateWithdrawal24hLimit,
  validateWithdrawalAgainst24hLimit,
  formatCountdownClock,
  type WithdrawalLimitStatus,
} from '../utils/withdrawalLimits';

const POPULAR_BANKS = [
  'State Bank of India',
  'HDFC Bank',
  'ICICI Bank',
  'Punjab National Bank',
  'Bank of Baroda',
  'Axis Bank',
  'Canara Bank',
  'Kotak Mahindra Bank',
];

export const WithdrawModal: React.FC = () => {
  const { user, userKyc, openModal, withdraw, saveBankDetails, closeModal, showToast, theme, platformSettings, transactions } = useApp();
  const kycStatus = userKyc?.status || user?.kycStatus || 'NOT_SUBMITTED';
  const isKycApproved = kycStatus === 'APPROVED';
  const [amount, setAmount] = useState<string>('5.00');
  const [otp, setOtp] = useState<string>('');
  const [otpCountdown, setOtpCountdown] = useState<number>(0);
  const [isSendingOtp, setIsSendingOtp] = useState<boolean>(false);
  const [otpSentToPhone, setOtpSentToPhone] = useState<boolean>(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingBankOnly, setIsSavingBankOnly] = useState(false);
  const isSubmittingRef = React.useRef(false);

  const isOtpRequired = platformSettings?.smsGatewayActive !== false;
  const userCleanPhone = String(user?.phone || '').replace(/\D/g, '').slice(-10);

  useEffect(() => {
    if (otpCountdown <= 0) return;
    const timer = setTimeout(() => setOtpCountdown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCountdown]);

  const handleSendOtp = async () => {
    if (!userCleanPhone || userCleanPhone.length !== 10) {
      const msg = 'Valid 10-digit registered mobile number not found on your profile.';
      setOtpError(msg);
      showToast(msg, 'error');
      return;
    }

    setOtpError(null);
    setIsSendingOtp(true);
    try {
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: userCleanPhone,
          purpose: 'withdraw',
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setOtpCountdown(60);
        setOtpSentToPhone(true);
        setOtp('');
        showToast(
          `OTP sent to +91 ${userCleanPhone}. Please enter the 6-digit code received.`,
          'success'
        );
      } else {
        const msg = data.error || 'Failed to send OTP. Please try again.';
        setOtpError(msg);
        showToast(msg, 'error');
      }
    } catch {
      const msg = 'Connection error while sending OTP. Please try again.';
      setOtpError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSendingOtp(false);
    }
  };

  // Check if user already has an active pending withdrawal
  const pendingWithdrawal = transactions.find(
    (t) => t.type === 'withdraw' && t.status === 'processing' && (t.userId === user?.id || (user?.phone && t.userId === user?.phone))
  );
  const hasPendingWithdrawal = Boolean(pendingWithdrawal);

  // Form states with fallback to existing user.bankDetails
  const [accountHolder, setAccountHolder] = useState(user?.bankDetails?.accountHolder || user?.nickname || '');
  const [accountNumber, setAccountNumber] = useState(user?.bankDetails?.accountNumber || '');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState(user?.bankDetails?.accountNumber || '');
  const [ifscCode, setIfscCode] = useState(user?.bankDetails?.ifscCode || '');
  const [bankName, setBankName] = useState(user?.bankDetails?.bankName || 'State Bank of India');

  // Admin-controlled fee percentage (defaults to 5% if not configured by admin)
  const feePercent =
    platformSettings?.withdrawalFeePercent !== undefined
      ? platformSettings.withdrawalFeePercent
      : 5;

  const numAmount = parseFloat(amount) || 0;
  const feeAmount = Number(((numAmount * feePercent) / 100).toFixed(2));
  const netArrival = Number((numAmount - feeAmount).toFixed(2));

  const minWithdraw = platformSettings?.minWithdrawal || 2;
  const isWithdrawAllowed = platformSettings?.isWithdrawalEnabled !== false;

  const [serverLimitStatus, setServerLimitStatus] = useState<WithdrawalLimitStatus | null>(null);
  const [nowTickMs, setNowTickMs] = useState<number>(() => Date.now());

  // Fetch authoritative 24-hour withdrawal status from server database
  useEffect(() => {
    if (!user?.id && !user?.phone) return;
    let cancelled = false;
    const params = new URLSearchParams();
    if (user?.id) params.set('userId', user.id);
    if (user?.phone) params.set('phone', user.phone);
    fetch(`/api/user/withdrawal-limit-status?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.success && data.status) {
          setServerLimitStatus(data.status);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [
    user?.id,
    user?.phone,
    transactions.length,
    platformSettings?.isDailyWithdrawalLimitEnabled,
    platformSettings?.maxWithdrawal24h,
    platformSettings?.maxWithdrawalsPer24h,
  ]);

  const limitStatus24h = useMemo(() => {
    const localStatus = evaluateWithdrawal24hLimit(
      transactions,
      user?.id,
      user?.phone,
      {
        isDailyWithdrawalLimitEnabled: Boolean(platformSettings?.isDailyWithdrawalLimitEnabled),
        maxWithdrawal24h: Number(platformSettings?.maxWithdrawal24h) || 0,
        maxWithdrawalsPer24h: Number(platformSettings?.maxWithdrawalsPer24h) || 0,
        minWithdrawal: minWithdraw,
      },
      nowTickMs
    );

    if (!localStatus.enabled) return localStatus;
    if (!serverLimitStatus || !serverLimitStatus.enabled) return localStatus;

    // Recompute live retryAfterMs using server's recentWithdrawals merged with local transactions
    const mergedTxs = [
      ...transactions,
      ...(Array.isArray(serverLimitStatus.recentWithdrawals)
        ? serverLimitStatus.recentWithdrawals.map((w) => ({
            id: w.id,
            userId: user?.id,
            phone: user?.phone,
            type: 'withdraw',
            amount: w.amount,
            createdAt: w.createdAtMs,
            status: w.status,
          }))
        : []),
    ];

    return evaluateWithdrawal24hLimit(
      mergedTxs,
      user?.id,
      user?.phone,
      {
        isDailyWithdrawalLimitEnabled: Boolean(platformSettings?.isDailyWithdrawalLimitEnabled),
        maxWithdrawal24h: Number(platformSettings?.maxWithdrawal24h) || 0,
        maxWithdrawalsPer24h: Number(platformSettings?.maxWithdrawalsPer24h) || 0,
        minWithdrawal: minWithdraw,
      },
      nowTickMs
    );
  }, [
    transactions,
    serverLimitStatus,
    user?.id,
    user?.phone,
    platformSettings?.isDailyWithdrawalLimitEnabled,
    platformSettings?.maxWithdrawal24h,
    platformSettings?.maxWithdrawalsPer24h,
    minWithdraw,
    nowTickMs,
  ]);

  // Live 1-second countdown ticker while 24h cooldown is active
  useEffect(() => {
    if (!limitStatus24h.enabled || !limitStatus24h.nextUnlockAt) return;
    const interval = window.setInterval(() => {
      setNowTickMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [limitStatus24h.enabled, limitStatus24h.nextUnlockAt]);

  const is24hLimitLocked = limitStatus24h.enabled && limitStatus24h.isLocked;
  const effectiveMaxWithdraw = useMemo(() => {
    const walletBal = Number(user?.withdrawalBalance || 0);
    if (limitStatus24h.enabled && limitStatus24h.remainingAmount24h !== null) {
      return Math.max(0, Number(Math.min(walletBal, limitStatus24h.remainingAmount24h).toFixed(2)));
    }
    return walletBal;
  }, [user?.withdrawalBalance, limitStatus24h.enabled, limitStatus24h.remainingAmount24h]);

  const exceeds24hAmountNow =
    limitStatus24h.enabled &&
    limitStatus24h.remainingAmount24h !== null &&
    numAmount > limitStatus24h.remainingAmount24h + 1e-6;

  const handleSaveBankOnly = async () => {
    if (!user) return;
    const cleanHolder = accountHolder.trim();
    const cleanAccount = accountNumber.trim().replace(/\s+/g, '');
    const cleanConfirm = confirmAccountNumber.trim().replace(/\s+/g, '');
    const cleanIfsc = ifscCode.trim().toUpperCase();
    const cleanBank = bankName.trim();

    if (cleanHolder.length < 2) {
      showToast('Please enter Account Holder Full Name.', 'error');
      return;
    }
    if (!/^\d{8,18}$/.test(cleanAccount)) {
      showToast('Please enter a valid Bank Account Number (8 to 18 digits).', 'error');
      return;
    }
    if (cleanAccount !== cleanConfirm) {
      showToast('Account Number & Confirm Account Number do not match!', 'error');
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      showToast('Please enter a valid 11-character IFSC Code (e.g. SBIN0001234)', 'error');
      return;
    }
    if (isOtpRequired && otp.trim().length !== 6) {
      const msg = 'Please verify with 6-digit OTP first. Click "Send OTP" below and enter the code.';
      setOtpError(msg);
      showToast(msg, 'error');
      return;
    }

    setOtpError(null);
    setIsSavingBankOnly(true);
    try {
      const res = await saveBankDetails(
        {
          accountHolder: cleanHolder,
          accountNumber: cleanAccount,
          ifscCode: cleanIfsc,
          bankName: cleanBank || 'Bank Account',
          upiId: user.bankDetails?.upiId || '',
        },
        isOtpRequired ? otp.trim() : undefined
      );
      if (!res.success && res.message.toLowerCase().includes('otp')) {
        setOtpError(res.message);
      }
    } finally {
      setIsSavingBankOnly(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    if (!isKycApproved) {
      showToast(
        kycStatus === 'PENDING'
          ? 'Your KYC is pending Admin verification. You can submit withdrawals once verified.'
          : 'Please complete your Aadhaar KYC and get Admin verification before requesting a withdrawal.',
        'error'
      );
      return;
    }

    if (hasPendingWithdrawal) {
      showToast('You already have a withdrawal request under review. Please wait until an Admin processes it.', 'error');
      return;
    }

    if (isSubmittingRef.current || isSubmitting) {
      console.warn('Withdrawal submission already active. Ignoring double trigger.');
      return;
    }
    isSubmittingRef.current = true;

    if (!isWithdrawAllowed) {
      showToast('Withdrawals are currently paused by administrator.', 'error');
      isSubmittingRef.current = false;
      return;
    }

    if (numAmount < minWithdraw) {
      showToast(`Minimum withdrawal amount is $${minWithdraw.toFixed(2)}`, 'error');
      isSubmittingRef.current = false;
      return;
    }

    if (limitStatus24h.enabled) {
      const check24h = validateWithdrawalAgainst24hLimit(limitStatus24h, numAmount, minWithdraw, Date.now());
      if (!check24h.allowed) {
        showToast(check24h.error || '24-hour withdrawal limit reached. Please try again after 24 hours.', 'error');
        isSubmittingRef.current = false;
        return;
      }
    }

    if (numAmount > user.withdrawalBalance) {
      showToast('Requested amount exceeds current Withdrawal Balance', 'error');
      isSubmittingRef.current = false;
      return;
    }

    const cleanHolder = accountHolder.trim();
    const cleanAccount = accountNumber.trim().replace(/\s+/g, '');
    const cleanConfirm = confirmAccountNumber.trim().replace(/\s+/g, '');
    const cleanIfsc = ifscCode.trim().toUpperCase();
    const cleanBank = bankName.trim();

    if (!cleanHolder) {
      showToast('Please enter Account Holder Name.', 'error');
      isSubmittingRef.current = false;
      return;
    }
    if (!cleanAccount || cleanAccount.length < 8) {
      showToast('Please enter a valid Bank Account Number (8 to 18 digits).', 'error');
      isSubmittingRef.current = false;
      return;
    }
    if (cleanAccount !== cleanConfirm) {
      showToast('Account Number & Confirm Account Number do not match!', 'error');
      isSubmittingRef.current = false;
      return;
    }
    if (!cleanIfsc || cleanIfsc.length !== 11) {
      showToast('Please enter a valid 11-character IFSC Code (e.g. SBIN0001234)', 'error');
      isSubmittingRef.current = false;
      return;
    }

    if (isOtpRequired) {
      const cleanOtp = otp.trim();
      if (cleanOtp.length !== 6) {
        const msg = 'Please enter the 6-digit verification code (OTP). Click "Send OTP" first.';
        setOtpError(msg);
        showToast(msg, 'error');
        isSubmittingRef.current = false;
        return;
      }
    }

    setOtpError(null);
    setIsSubmitting(true);
    let withdrawOk = false;
    try {
      const res = await withdraw(
        numAmount,
        {
          accountHolder: cleanHolder,
          accountNumber: cleanAccount,
          ifscCode: cleanIfsc,
          bankName: cleanBank || 'Bank Account',
          upiId: '',
        },
        isOtpRequired ? otp.trim() : undefined
      );
      withdrawOk = Boolean(res?.success);
      if (!res?.success && res?.message) {
        if (res.message.toLowerCase().includes('otp')) {
          setOtpError(res.message);
        }
      }
    } finally {
      setIsSubmitting(false);
      if (withdrawOk) {
        setTimeout(() => {
          isSubmittingRef.current = false;
        }, 2500);
      } else {
        isSubmittingRef.current = false;
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div
        className={`w-full max-w-md rounded-3xl p-6 relative overflow-hidden transition-all shadow-2xl max-h-[92vh] overflow-y-auto overscroll-contain ${
          theme === 'obsidian-gold'
            ? 'bg-slate-900 border border-amber-500/30 text-slate-100'
            : theme === 'cyber-hydrogen'
            ? 'bg-slate-900 border border-cyan-500/30 text-slate-100'
            : 'bg-slate-900 border border-slate-800 text-slate-100'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-500/30">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">Bank Account Withdrawal</h3>
              <p className="text-xs text-slate-400">Fast 24/7 IMPS / NEFT Direct Settlement</p>
            </div>
          </div>
          <button
            onClick={closeModal}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mandatory Aadhaar KYC Verification Gate Banner */}
        {!isKycApproved && (
          <div className="mt-3 p-3.5 rounded-2xl bg-indigo-500/15 border border-indigo-400/40 space-y-2.5 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">
                  {kycStatus === 'PENDING'
                    ? 'KYC Pending Admin Verification'
                    : kycStatus === 'REJECTED'
                    ? 'KYC Rejected — Re-submit Required'
                    : 'Aadhaar KYC Required for Withdrawal'}
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                  {kycStatus === 'PENDING'
                    ? 'Your Aadhaar KYC has been submitted. Withdrawals will unlock once verified by an Admin.'
                    : kycStatus === 'REJECTED'
                    ? `Your KYC was rejected${userKyc?.rejectionReason ? ` (${userKyc.rejectionReason})` : ''}. Please submit valid Aadhaar details again.`
                    : 'Withdrawals remain locked until you submit your Aadhaar KYC (front/back photo, full name, Aadhaar number, and DOB) and get Admin verification.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openModal('kyc')}
              className="w-full min-h-[40px] py-2 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              {kycStatus === 'PENDING'
                ? 'View KYC Status'
                : kycStatus === 'REJECTED'
                ? 'Re-submit Aadhaar KYC'
                : 'Complete Aadhaar KYC Now'}
            </button>
          </div>
        )}

        {/* Paused Banner if Disabled by Admin */}
        {!isWithdrawAllowed && (
          <div className="mt-3 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
            <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">Withdrawals Temporarily Paused</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {platformSettings?.withdrawalNotice ||
                  'Withdrawal service is currently undergoing scheduled audit. Please check back shortly.'}
              </div>
            </div>
          </div>
        )}

        {/* Pending Withdrawal Notice Banner */}
        {hasPendingWithdrawal && (
          <div className="mt-3 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-start gap-2.5 text-xs text-amber-200">
            <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-amber-300">Previous Withdrawal Under Review</div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                Your withdrawal request of ${Number(pendingWithdrawal?.amount || 0).toFixed(2)} is currently under Admin review. You can submit a new withdrawal request once this payout is approved or rejected.
              </div>
            </div>
          </div>
        )}

        {/* 24-Hour Withdrawal Limit Cooldown Banner */}
        {is24hLimitLocked && (
          <div className="mt-3 p-3.5 rounded-2xl bg-rose-500/15 border border-rose-500/40 flex items-start gap-2.5 text-xs text-rose-200">
            <Clock className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="font-bold text-rose-300">24-Hour Withdrawal Limit Reached</div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                {limitStatus24h.lockReason === 'count' ? (
                  <>
                    You have used <strong>{limitStatus24h.usedCount24h}/{limitStatus24h.maxCount24h}</strong> allowed withdrawal
                    {limitStatus24h.maxCount24h === 1 ? '' : 's'} in the last 24 hours.
                  </>
                ) : (
                  <>
                    You have withdrawn <strong>${limitStatus24h.usedAmount24h.toFixed(2)}</strong> out of the{' '}
                    <strong>${limitStatus24h.maxAmount24h.toFixed(2)}</strong> 24-hour withdrawal limit.
                  </>
                )}{' '}
                You can submit your next withdrawal once the 24-hour cooldown ends.
              </div>
              {limitStatus24h.retryAfterMs > 0 && (
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/70 border border-rose-500/35 text-rose-300 font-mono text-[11px] font-extrabold tabular-nums">
                  <Clock className="w-3.5 h-3.5 text-rose-400" />
                  <span>Next withdrawal unlocks in {formatCountdownClock(limitStatus24h.retryAfterMs)}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Balance Overview Card */}
        <div className="mt-4 p-4 rounded-2xl bg-gradient-to-r from-teal-900 via-emerald-800 to-teal-800 text-white shadow-lg border border-teal-500/30">
          <div className="flex justify-between items-center text-xs opacity-90">
            <span className="font-medium">Withdrawal Balance Available</span>
            <span className="font-bold bg-white/20 px-2 py-0.5 rounded-full text-[10px] text-emerald-200">
              VIP {user?.vipLevel || 0} Member
            </span>
          </div>
          <div className="text-2xl font-black mt-1 font-mono tracking-tight text-white">
            ${(user?.withdrawalBalance || 0).toFixed(2)}
          </div>
          <div className="flex justify-between items-center text-[11px] text-teal-100 mt-2 pt-2 border-t border-white/15">
            <span>Minimum: <strong>${minWithdraw.toFixed(2)}</strong></span>
            <span>Fee: <strong>{feePercent}%</strong> {feePercent === 0 ? '(Free)' : ''}</span>
          </div>

          {limitStatus24h.enabled && (
            <div className="mt-2.5 pt-2.5 border-t border-white/15 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between text-teal-100">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <Clock className="w-3.5 h-3.5 text-amber-300" />
                  <span>24-Hour Limit</span>
                </span>
                <span className="font-mono font-bold text-white">
                  {limitStatus24h.maxAmount24h > 0
                    ? `$${limitStatus24h.usedAmount24h.toFixed(2)} / $${limitStatus24h.maxAmount24h.toFixed(2)}`
                    : `${limitStatus24h.usedCount24h} / ${limitStatus24h.maxCount24h} times`}
                </span>
              </div>
              {limitStatus24h.maxAmount24h > 0 && limitStatus24h.remainingAmount24h !== null && (
                <>
                  <div className="w-full h-1.5 rounded-full bg-black/30 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        is24hLimitLocked ? 'bg-rose-400' : 'bg-amber-300'
                      }`}
                      style={{
                        width: `${Math.min(100, Math.round((limitStatus24h.usedAmount24h / Math.max(0.01, limitStatus24h.maxAmount24h)) * 100))}%`,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-teal-100/90">
                    <span>
                      Remaining now: <strong className="text-amber-200 font-mono">${limitStatus24h.remainingAmount24h.toFixed(2)}</strong>
                    </span>
                    {limitStatus24h.maxCount24h > 0 && (
                      <span>
                        Count: <strong className="font-mono">{limitStatus24h.usedCount24h}/{limitStatus24h.maxCount24h}</strong>
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleWithdrawSubmit} className="mt-4 space-y-4">
          {/* Amount input */}
          <div>
            <div className="flex justify-between items-center text-xs font-semibold text-slate-300 mb-1.5">
              <span>Withdrawal Amount ($)</span>
              <button
                type="button"
                disabled={is24hLimitLocked}
                onClick={() => setAmount(effectiveMaxWithdraw.toString())}
                className="text-teal-400 hover:text-teal-300 font-bold hover:underline text-[11px] disabled:opacity-40 cursor-pointer"
              >
                {limitStatus24h.enabled && limitStatus24h.remainingAmount24h !== null && limitStatus24h.remainingAmount24h < (user?.withdrawalBalance || 0)
                  ? `Max Allowed Now ($${effectiveMaxWithdraw.toFixed(2)})`
                  : `Withdraw All ($${(user?.withdrawalBalance || 0).toFixed(2)})`}
              </button>
            </div>
            <div className={`flex items-center rounded-xl border bg-slate-800/80 px-3.5 py-2.5 transition-all ${
              exceeds24hAmountNow
                ? 'border-rose-500 ring-1 ring-rose-500/50'
                : 'border-slate-700 focus-within:border-teal-500 focus-within:ring-1 focus-within:ring-teal-500'
            }`}>
              <span className="text-base font-bold text-teal-400 mr-2">$</span>
              <input
                type="number"
                step="0.01"
                min={minWithdraw}
                max={effectiveMaxWithdraw}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder={`Enter amount (min $${minWithdraw})`}
                disabled={is24hLimitLocked}
                className="w-full text-base font-bold outline-none bg-transparent text-white font-mono disabled:opacity-50"
                required
              />
            </div>
            {exceeds24hAmountNow && !is24hLimitLocked && limitStatus24h.remainingAmount24h !== null && (
              <p className="text-[11px] text-amber-400 font-medium mt-1.5">
                Maximum allowed in your remaining 24-hour limit is <strong>${limitStatus24h.remainingAmount24h.toFixed(2)}</strong>.
              </p>
            )}
          </div>

          {/* Bank Destination Header */}
          <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-700/60">
              <span className="text-xs font-bold text-white flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Bank Account Details</span>
              </span>
              <button
                type="button"
                onClick={handleSaveBankOnly}
                disabled={isSavingBankOnly || isSubmitting}
                className="px-2.5 py-1 rounded-lg bg-teal-600/20 hover:bg-teal-600 text-teal-300 hover:text-white border border-teal-500/40 text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSavingBankOnly ? 'Saving...' : 'Save Bank Only'}
              </button>
            </div>

            {/* Account Holder Name */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Account Holder Full Name
              </label>
              <input
                type="text"
                value={accountHolder}
                onChange={(e) => setAccountHolder(e.target.value)}
                placeholder="Full name as printed in bank passbook"
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white outline-none focus:border-teal-500 transition-colors"
                required
              />
            </div>

            {/* Bank Account Number */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Bank Account Number
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Enter 9 to 18 digit bank account number"
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white font-mono outline-none focus:border-teal-500 transition-colors"
                required
              />
            </div>

            {/* Confirm Account Number */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Confirm Bank Account Number
              </label>
              <input
                type="text"
                value={confirmAccountNumber}
                onChange={(e) => setConfirmAccountNumber(e.target.value)}
                placeholder="Re-enter bank account number"
                className={`w-full text-xs px-3 py-2.5 rounded-xl border bg-slate-900 text-white font-mono outline-none transition-colors ${
                  confirmAccountNumber && confirmAccountNumber !== accountNumber
                    ? 'border-rose-500 text-rose-300'
                    : 'border-slate-700 focus:border-teal-500'
                }`}
                required
              />
              {confirmAccountNumber && confirmAccountNumber !== accountNumber && (
                <p className="text-[10px] text-rose-400 mt-1 font-medium">Account numbers do not match</p>
              )}
            </div>

            {/* IFSC Code */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Bank IFSC Code (11 Letters)
              </label>
              <input
                type="text"
                maxLength={11}
                value={ifscCode}
                onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                placeholder="e.g. SBIN0001234 or HDFC0000001"
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-teal-300 font-mono font-bold uppercase outline-none focus:border-teal-500 transition-colors"
                required
              />
            </div>

            {/* Bank Name */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Bank Name
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                placeholder="e.g. State Bank of India, HDFC Bank"
                className="w-full text-xs px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-white outline-none focus:border-teal-500 transition-colors"
                required
              />
              {/* Quick Bank Chips */}
              <div className="flex flex-wrap gap-1.5 mt-2">
                {POPULAR_BANKS.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBankName(b)}
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-medium transition-colors border ${
                      bankName === b
                        ? 'bg-teal-500/20 text-teal-300 border-teal-500/40'
                        : 'bg-slate-900/60 text-slate-400 border-slate-800 hover:text-slate-200'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Breakdown summary */}
          <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700 space-y-2 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Withdrawal Amount</span>
              <span className="font-semibold text-white font-mono">
                ${numAmount.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-slate-400">
              <span>Withdrawal Fee ({feePercent}%)</span>
              <span className="text-amber-400 font-semibold font-mono">
                - ${feeAmount.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between pt-1.5 border-t border-slate-700 text-sm font-bold">
              <span className="text-white">Actual Amount Credited</span>
              <span className="text-emerald-400 font-mono text-base font-black">
                ${Math.max(0, netArrival).toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-teal-400 font-medium">
              <span>Estimated INR to Bank</span>
              <span className="font-mono font-bold">
                ₹{(Math.max(0, netArrival) * 100).toFixed(2)}
              </span>
            </div>
          </div>

          {/* SMS OTP Verification Box (Required when SMS OTP Gateway is ON) */}
          {isOtpRequired && (
            <div className="p-3.5 rounded-2xl bg-slate-800/70 border border-slate-700/80 space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>Mobile OTP Verification</span>
                </span>
                <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1 tabular-nums">
                  <Smartphone className="w-3 h-3 text-teal-400" />
                  +91 {userCleanPhone || 'Registered'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 flex items-center min-h-[44px] rounded-xl border border-slate-700 bg-slate-900 px-3 focus-within:border-teal-500 transition-colors">
                  <ShieldCheck className="w-4 h-4 text-slate-400 mr-2 shrink-0" />
                  <input
                    type="text"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                      if (otpError) setOtpError(null);
                    }}
                    placeholder="Enter 6-digit OTP"
                    className="w-full text-xs outline-none bg-transparent text-white font-mono tracking-widest tabular-nums placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-500"
                    maxLength={6}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={otpCountdown > 0 || isSendingOtp || hasPendingWithdrawal || !isKycApproved || is24hLimitLocked}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-bold bg-teal-500/20 text-teal-300 border border-teal-500/35 hover:bg-teal-500/30 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
                >
                  {isSendingOtp
                    ? 'Sending...'
                    : otpCountdown > 0
                    ? `Resend (${otpCountdown}s)`
                    : otpSentToPhone
                    ? 'Resend OTP'
                    : 'Send OTP'}
                </button>
              </div>

              {otpError ? (
                <p className="text-[11px] text-rose-400 font-medium leading-snug">{otpError}</p>
              ) : otpSentToPhone ? (
                <p className="text-[11px] text-emerald-400 font-medium leading-snug">
                  OTP dispatched to +91 {userCleanPhone}. Enter the 6-digit code to confirm withdrawal.
                </p>
              ) : (
                <p className="text-[11px] text-slate-400 leading-snug">
                  Tap "Send OTP" to receive a 6-digit verification code on your registered mobile number.
                </p>
              )}
            </div>
          )}

          {/* Safety Notice tip */}
          <div className="flex items-start gap-2 text-[11px] text-slate-400 p-2.5 rounded-xl bg-slate-800/40 border border-slate-800">
            <AlertCircle className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
            <span>
              Withdrawals are processed 24/7. Please verify your Account Number and IFSC Code carefully before submitting.
            </span>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={isSubmitting || !isWithdrawAllowed || hasPendingWithdrawal || !isKycApproved || is24hLimitLocked}
            className={`w-full py-3.5 rounded-2xl font-bold text-white transition-all flex items-center justify-center gap-2 shadow-xl ${
              hasPendingWithdrawal || !isKycApproved || is24hLimitLocked
                ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-80'
                : 'bg-gradient-to-r from-teal-600 via-emerald-600 to-teal-500 hover:from-teal-500 hover:to-emerald-500 active:scale-[0.99] shadow-teal-950/50 disabled:opacity-50 cursor-pointer'
            }`}
          >
            {isSubmitting ? (
              <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : !isKycApproved ? (
              <span>
                {kycStatus === 'PENDING'
                  ? 'KYC Pending Admin Verification'
                  : 'Complete & Verify KYC to Withdraw'}
              </span>
            ) : !isWithdrawAllowed ? (
              <span>Withdrawals Currently Paused by Admin</span>
            ) : hasPendingWithdrawal ? (
              <span>Previous Withdrawal Pending Approval (${Number(pendingWithdrawal?.amount || 0).toFixed(2)})</span>
            ) : is24hLimitLocked ? (
              <span className="inline-flex items-center gap-1.5 font-mono text-xs">
                <Clock className="w-4 h-4 text-rose-400" />
                <span>
                  24h Limit Reached
                  {limitStatus24h.retryAfterMs > 0
                    ? ` · Unlocks in ${formatCountdownClock(limitStatus24h.retryAfterMs)}`
                    : ''}
                </span>
              </span>
            ) : (
              <>
                <ArrowDownToLine className="w-4 h-4" />
                <span>Confirm Withdrawal of ${numAmount.toFixed(2)}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
