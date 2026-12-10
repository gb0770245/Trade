import React, { useEffect, useState } from 'react';
import {
  X,
  Building2,
  ShieldCheck,
  CheckCircle2,
  CreditCard,
  Smartphone,
  AlertCircle,
  Loader2,
  Trash2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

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

export const BankAccountModal: React.FC = () => {
  const { user, userKyc, saveBankDetails, deleteBankDetails, openModal, closeModal, showToast, platformSettings } = useApp();

  const existingBank = user?.bankDetails;
  const hasSavedBank = Boolean(
    existingBank && existingBank.accountNumber && existingBank.ifscCode
  );
  const isOtpRequired = platformSettings?.smsGatewayActive !== false;
  const userCleanPhone = String(user?.phone || '').replace(/\D/g, '').slice(-10);

  const [accountHolder, setAccountHolder] = useState(
    existingBank?.accountHolder || user?.nickname || ''
  );
  const [accountNumber, setAccountNumber] = useState(existingBank?.accountNumber || '');
  const [confirmAccountNumber, setConfirmAccountNumber] = useState(
    existingBank?.accountNumber || ''
  );
  const [ifscCode, setIfscCode] = useState(existingBank?.ifscCode || '');
  const [bankName, setBankName] = useState(existingBank?.bankName || 'State Bank of India');
  const [otp, setOtp] = useState('');
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [isSendingOtp, setIsSendingOtp] = useState(false);
  const [otpSentToPhone, setOtpSentToPhone] = useState(false);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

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
    setFormError('');
    setIsSendingOtp(true);
    try {
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          mobile: userCleanPhone,
          purpose: 'bank',
        }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        setOtpCountdown(60);
        setOtpSentToPhone(true);
        setOtp('');
        showToast(
          `OTP sent to +91 ${userCleanPhone}. Enter the 6-digit code to save your bank account.`,
          'success'
        );
      } else {
        const msg = data?.error || 'Failed to send OTP. Please try again.';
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

  useEffect(() => {
    if (existingBank) {
      if (existingBank.accountHolder && !accountHolder) setAccountHolder(existingBank.accountHolder);
      if (existingBank.accountNumber && !accountNumber) {
        setAccountNumber(existingBank.accountNumber);
        setConfirmAccountNumber(existingBank.accountNumber);
      }
      if (existingBank.ifscCode && !ifscCode) setIfscCode(existingBank.ifscCode);
      if (existingBank.bankName) setBankName(existingBank.bankName);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingBank?.accountNumber, existingBank?.ifscCode]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError('');

    const cleanHolder = accountHolder.trim();
    const cleanAccount = accountNumber.trim().replace(/\s+/g, '');
    const cleanConfirm = confirmAccountNumber.trim().replace(/\s+/g, '');
    const cleanIfsc = ifscCode.trim().toUpperCase();
    const cleanBank = bankName.trim();

    if (cleanHolder.length < 2) {
      const msg = 'Please enter the Account Holder Full Name as printed on your bank passbook.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!/^\d{8,18}$/.test(cleanAccount)) {
      const msg = 'Please enter a valid Bank Account Number (8 to 18 digits only).';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (cleanAccount !== cleanConfirm) {
      const msg = 'Account Number and Confirm Account Number do not match.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(cleanIfsc)) {
      const msg = 'Please enter a valid 11-character IFSC Code (e.g. SBIN0001234).';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (!cleanBank) {
      const msg = 'Please select or enter your Bank Name.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }
    if (isOtpRequired) {
      const cleanOtp = otp.trim();
      if (cleanOtp.length !== 6) {
        const msg = 'Please enter the 6-digit verification code (OTP). Click "Send OTP" first.';
        setOtpError(msg);
        setFormError(msg);
        showToast(msg, 'error');
        return;
      }
    }

    setOtpError(null);
    setIsSaving(true);
    try {
      const res = await saveBankDetails(
        {
          accountHolder: cleanHolder,
          accountNumber: cleanAccount,
          ifscCode: cleanIfsc,
          bankName: cleanBank,
          upiId: '',
        },
        isOtpRequired ? otp.trim() : undefined
      );
      if (res.success) {
        const currentKycStatus = userKyc?.status || user?.kycStatus || 'NOT_SUBMITTED';
        if (!hasSavedBank && (currentKycStatus === 'NOT_SUBMITTED' || currentKycStatus === 'REJECTED')) {
          showToast('Bank account linked! Now you can complete your Aadhaar KYC.', 'success');
          openModal('kyc');
        } else {
          closeModal();
        }
      } else {
        setFormError(res.message);
        if (res.message.toLowerCase().includes('otp')) {
          setOtpError(res.message);
        }
      }
    } catch {
      setFormError('Could not save bank details. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDeleteBank = async () => {
    if (!user || !hasSavedBank) return;
    setDeleteError('');
    if (isOtpRequired && otp.trim().length !== 6) {
      const msg = 'Please enter the 6-digit OTP sent to your registered mobile number to confirm deletion.';
      setDeleteError(msg);
      setOtpError(msg);
      showToast(msg, 'error');
      return;
    }

    setIsDeleting(true);
    try {
      const res = await deleteBankDetails(isOtpRequired ? otp.trim() : undefined);
      if (res.success) {
        setShowDeleteConfirm(false);
        setAccountNumber('');
        setConfirmAccountNumber('');
        setIfscCode('');
        setOtp('');
        setOtpSentToPhone(false);
        setOtpError(null);
        setDeleteError('');
      } else {
        setDeleteError(res.message);
        if (res.message.toLowerCase().includes('otp')) {
          setOtpError(res.message);
        }
      }
    } catch {
      setDeleteError('Could not delete bank account. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto overscroll-contain p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400 flex items-center justify-center shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">
                {hasSavedBank ? 'My Linked Bank Account' : 'Add Bank Account'}
              </h3>
              <p className="text-xs text-slate-400 truncate">
                Save your payout bank details anytime — no withdrawal needed
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="w-9 h-9 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            aria-label="Close bank account modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Saved Bank Summary Banner */}
        {hasSavedBank && existingBank && (
          <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Bank Account Linked</span>
              </span>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono text-emerald-200 font-bold">
                  {existingBank.ifscCode}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setShowDeleteConfirm((prev) => !prev);
                    setDeleteError('');
                    setFormError('');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
            <div className="text-xs text-slate-200 font-semibold">
              {existingBank.accountHolder} · {existingBank.bankName}
            </div>
            <div className="text-[11px] font-mono text-slate-400">
              <span>A/C: •••• {String(existingBank.accountNumber).slice(-4)}</span>
            </div>

            {showDeleteConfirm && (
              <div className="mt-2.5 pt-3 border-t border-rose-500/30 space-y-2.5">
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200 leading-relaxed">
                  Are you sure you want to delete{' '}
                  <strong className="text-white">
                    {existingBank.bankName} (••••{String(existingBank.accountNumber).slice(-4)})
                  </strong>
                  ? You will need to add a bank account again before requesting withdrawals.
                </div>

                {isOtpRequired && (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => {
                        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                        if (deleteError) setDeleteError('');
                        if (otpError) setOtpError(null);
                      }}
                      placeholder="Enter 6-digit OTP"
                      className="flex-1 min-w-0 text-xs px-3 py-2 rounded-xl border border-rose-500/40 bg-slate-950 text-white font-mono font-bold tracking-widest outline-none focus:border-rose-400"
                    />
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      disabled={isSendingOtp || otpCountdown > 0}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 text-[11px] font-bold whitespace-nowrap cursor-pointer disabled:opacity-50"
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
                )}

                {deleteError && (
                  <p className="text-[11px] text-rose-400 font-medium">{deleteError}</p>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeleteError('');
                    }}
                    className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmDeleteBank}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isDeleting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Deleting...</span>
                      </>
                    ) : (
                      <>
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Confirm Delete</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Info Note */}
        <div className="mt-4 p-3 rounded-2xl bg-slate-950/80 border border-slate-800 flex items-start gap-2.5 text-xs text-slate-300">
          <ShieldCheck className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Your saved bank details will automatically pre-fill whenever you request a withdrawal in the future. You can update them anytime here.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {/* Account Holder Full Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Account Holder Full Name *
            </label>
            <input
              type="text"
              required
              value={accountHolder}
              onChange={(e) => setAccountHolder(e.target.value)}
              placeholder="Full name as printed in bank passbook"
              className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-800/80 text-white outline-none focus:border-teal-500 transition-colors"
            />
          </div>

          {/* Bank Account Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Bank Account Number *
            </label>
            <div className="flex items-center rounded-xl border border-slate-700 bg-slate-800/80 px-3 focus-within:border-teal-500">
              <CreditCard className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
              <input
                type="text"
                inputMode="numeric"
                required
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))}
                placeholder="Enter 8 to 18 digit account number"
                className="w-full py-2.5 text-xs sm:text-sm font-mono bg-transparent text-white outline-none"
              />
            </div>
          </div>

          {/* Confirm Bank Account Number */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Confirm Bank Account Number *
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              value={confirmAccountNumber}
              onChange={(e) =>
                setConfirmAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 18))
              }
              placeholder="Re-enter bank account number"
              className={`w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border bg-slate-800/80 text-white font-mono outline-none transition-colors ${
                confirmAccountNumber && confirmAccountNumber !== accountNumber
                  ? 'border-rose-500 text-rose-300'
                  : 'border-slate-700 focus:border-teal-500'
              }`}
            />
            {confirmAccountNumber && confirmAccountNumber !== accountNumber && (
              <p className="text-[11px] text-rose-400 mt-1 font-medium">
                Account numbers do not match
              </p>
            )}
          </div>

          {/* IFSC Code */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Bank IFSC Code (11 Characters) *
            </label>
            <input
              type="text"
              required
              maxLength={11}
              value={ifscCode}
              onChange={(e) => setIfscCode(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 11))}
              placeholder="e.g. SBIN0001234 or HDFC0000001"
              className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-800/80 text-teal-300 font-mono font-bold uppercase outline-none focus:border-teal-500 transition-colors"
            />
          </div>

          {/* Bank Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Bank Name *
            </label>
            <input
              type="text"
              required
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. State Bank of India, HDFC Bank"
              className="w-full text-xs sm:text-sm px-3.5 py-2.5 rounded-xl border border-slate-700 bg-slate-800/80 text-white outline-none focus:border-teal-500 transition-colors"
            />
            <div className="flex flex-wrap gap-1.5 mt-2">
              {POPULAR_BANKS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBankName(b)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-medium transition-colors border cursor-pointer ${
                    bankName === b
                      ? 'bg-teal-500/20 text-teal-300 border-teal-500/40'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          {/* Mobile OTP Verification Block */}
          {isOtpRequired && (
            <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-teal-500/30 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                  <Smartphone className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>Mobile OTP Verification *</span>
                </div>
                <span className="text-[11px] font-mono text-teal-300">
                  +91 {userCleanPhone || '----------'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => {
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                    if (otpError) setOtpError(null);
                  }}
                  placeholder="Enter 6-digit OTP"
                  className={`flex-1 min-w-0 text-sm px-3.5 py-2.5 rounded-xl border bg-slate-900 text-white font-mono font-bold tracking-widest outline-none transition-colors ${
                    otpError
                      ? 'border-rose-500 text-rose-300'
                      : 'border-slate-700 focus:border-teal-500'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleSendOtp}
                  disabled={isSendingOtp || otpCountdown > 0}
                  className="px-3.5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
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

              {otpSentToPhone && !otpError && (
                <p className="text-[11px] text-emerald-400 font-medium">
                  6-digit OTP sent to +91 {userCleanPhone}. Enter it above to confirm saving your bank account.
                </p>
              )}
              {otpError && (
                <p className="text-[11px] text-rose-400 font-medium">{otpError}</p>
              )}
            </div>
          )}

          {formError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300 font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSaving}
            className="w-full min-h-[48px] py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-teal-950/40 disabled:opacity-50 cursor-pointer"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Saving Bank Account...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>{hasSavedBank ? 'Update Bank Account' : 'Save Bank Account'}</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
