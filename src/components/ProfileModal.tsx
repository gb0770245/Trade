import React, { useRef, useState } from 'react';
import {
  X,
  User as UserIcon,
  Camera,
  Trash2,
  Copy,
  CheckCircle2,
  Clock,
  AlertCircle,
  Lock,
  Phone,
  Calendar,
  Hash,
  Users,
  IdCard,
  Building2,
  ChevronRight,
  KeyRound,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';

const isSafeAvatarImage = (avatar?: string): boolean =>
  typeof avatar === 'string' &&
  (avatar.startsWith('data:image/jpeg;base64,') ||
    avatar.startsWith('data:image/jpg;base64,') ||
    avatar.startsWith('data:image/png;base64,') ||
    avatar.startsWith('data:image/webp;base64,'));

const compressAvatarFile = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image processing unavailable.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = Math.max(0, (img.width - minSide) / 2);
        const sy = Math.max(0, (img.height - minSide) / 2);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });

const maskAadhaar = (num?: string): string => {
  const digits = String(num || '').replace(/\D/g, '');
  if (digits.length < 4) return '•••• •••• ••••';
  return `•••• •••• ${digits.slice(-4)}`;
};

const formatDate = (iso?: string): string => {
  if (!iso) return 'Active Member';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Active Member';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const ProfileModal: React.FC = () => {
  const {
    user,
    userKyc,
    closeModal,
    openModal,
    logout,
    showToast,
    updateUserAvatar,
    changeUserPassword,
  } = useApp();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [copiedField, setCopiedField] = useState<'id' | 'invite' | null>(null);

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [pwdBusy, setPwdBusy] = useState(false);
  const [pwdError, setPwdError] = useState('');

  if (!user) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
        <div className="w-full max-w-md rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto mb-3">
            <UserIcon className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-white">Sign In Required</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
            Please log in to view and manage your profile details.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={closeModal}
              className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => openModal('auth')}
              className="flex-1 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer"
            >
              Log In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const kycStatus = userKyc?.status || user.kycStatus || 'NOT_SUBMITTED';
  const hasBankAccount = Boolean(
    user.bankDetails &&
      String(user.bankDetails.accountHolder || '').trim().length >= 2 &&
      /^\d{8,18}$/.test(String(user.bankDetails.accountNumber || '').replace(/\s+/g, '')) &&
      /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(user.bankDetails.ifscCode || '').trim().toUpperCase())
  );
  const customAvatar = isSafeAvatarImage(user.avatar) ? user.avatar : null;
  const totalBalance = (Number(user.rechargeBalance) || 0) + (Number(user.withdrawalBalance) || 0);

  const handleCopy = (value: string, field: 'id' | 'invite', label: string) => {
    if (!value) return;
    navigator.clipboard.writeText(value);
    setCopiedField(field);
    showToast(`${label} copied!`, 'info');
    setTimeout(() => setCopiedField(null), 1800);
  };

  const handleAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, or WEBP).', 'error');
      return;
    }
    setAvatarBusy(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      await updateUserAvatar(dataUrl);
    } catch (err: any) {
      showToast(err?.message || 'Could not process selected photo.', 'error');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarBusy(true);
    try {
      await updateUserAvatar('HD');
    } finally {
      setAvatarBusy(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdError('');
    if (!currentPassword.trim()) {
      setPwdError('Please enter your current password.');
      return;
    }
    if (newPassword.trim().length < 6) {
      setPwdError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setPwdError('New password and confirm password do not match.');
      return;
    }
    if (currentPassword.trim() === newPassword.trim()) {
      setPwdError('New password must be different from your current password.');
      return;
    }

    setPwdBusy(true);
    try {
      const res = await changeUserPassword(currentPassword.trim(), newPassword.trim());
      if (res.success) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setShowPasswordForm(false);
      } else {
        setPwdError(res.message || 'Unable to update password.');
      }
    } finally {
      setPwdBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="w-full max-w-md max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Sticky Header */}
        <div className="px-5 py-4 bg-white dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-500/15 text-teal-600 dark:text-teal-400 flex items-center justify-center">
              <UserIcon className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight">
                My Profile
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Personal info, verification & account security
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
            aria-label="Close My Profile"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Identity Hero Card */}
          <div className="rounded-2xl bg-gradient-to-br from-teal-800 via-teal-900 to-slate-900 text-white p-4 shadow-lg">
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-teal-400/50 bg-slate-950 flex items-center justify-center shadow-md">
                  <img
                    src={customAvatar || '/logo.png'}
                    alt="Profile avatar"
                    className={
                      customAvatar
                        ? 'w-full h-full object-cover select-none'
                        : 'w-full h-full object-contain p-1.5 select-none'
                    }
                  />
                </div>
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-md border-2 border-teal-900 transition-transform active:scale-95 cursor-pointer disabled:opacity-60"
                  title="Change profile photo"
                  aria-label="Change profile photo"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h4 className="text-base font-extrabold capitalize truncate">
                    {user.nickname}
                  </h4>
                  <span
                    className="inline-flex items-center gap-0.5 text-[10px] text-teal-200/80"
                    title="Registered account name is locked"
                  >
                    <Lock className="w-3 h-3" />
                  </span>
                </div>
                <div className="text-xs text-teal-200 font-mono mt-0.5">
                  {user.phone}
                </div>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold capitalize ${
                      user.status === 'suspended' || user.status === 'frozen'
                        ? 'bg-rose-500/25 text-rose-200 border border-rose-400/30'
                        : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
                    }`}
                  >
                    <ShieldCheck className="w-3 h-3" />
                    <span>{user.status || 'Active'}</span>
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                      kycStatus === 'APPROVED'
                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30'
                        : kycStatus === 'PENDING'
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/30'
                        : 'bg-white/10 text-teal-100 border border-white/15'
                    }`}
                  >
                    {kycStatus === 'APPROVED' ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : kycStatus === 'PENDING' ? (
                      <Clock className="w-3 h-3" />
                    ) : (
                      <AlertCircle className="w-3 h-3" />
                    )}
                    <span>
                      {kycStatus === 'APPROVED'
                        ? 'KYC Verified'
                        : kycStatus === 'PENDING'
                        ? 'KYC Pending'
                        : kycStatus === 'REJECTED'
                        ? 'KYC Rejected'
                        : 'KYC Unverified'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            {/* Photo action bar */}
            <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px]">
              <button
                type="button"
                disabled={avatarBusy}
                onClick={() => fileInputRef.current?.click()}
                className="text-amber-300 hover:text-amber-200 font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{avatarBusy ? 'Updating photo...' : 'Change Profile Photo'}</span>
              </button>
              {customAvatar && (
                <button
                  type="button"
                  disabled={avatarBusy}
                  onClick={handleRemoveAvatar}
                  className="text-rose-300 hover:text-rose-200 font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Account Details Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 text-xs overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                <Hash className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>User ID</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                  {user.id}
                </span>
                <button
                  type="button"
                  onClick={() => handleCopy(user.id, 'id', 'User ID')}
                  className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-teal-600 dark:text-teal-400 cursor-pointer"
                  aria-label="Copy User ID"
                >
                  {copiedField === 'id' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                <Phone className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Mobile Number</span>
              </div>
              <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                {user.phone}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                <Users className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Invitation Code</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-extrabold text-amber-600 dark:text-amber-400 tracking-wider">
                  {user.invitationCode || '—'}
                </span>
                {user.invitationCode && (
                  <button
                    type="button"
                    onClick={() => handleCopy(user.invitationCode, 'invite', 'Invitation code')}
                    className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-amber-600 dark:text-amber-400 cursor-pointer"
                    aria-label="Copy Invitation Code"
                  >
                    {copiedField === 'invite' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </div>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                <UserIcon className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Sponsor</span>
              </div>
              <span className="font-semibold text-slate-900 dark:text-slate-100 text-right truncate max-w-[190px]">
                {user.invitedBy
                  ? `${user.inviterName || 'Sponsor'} (${user.invitedBy})`
                  : 'Direct Registration'}
              </span>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 text-slate-500 dark:text-slate-400">
                <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Member Since</span>
              </div>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {formatDate(user.createdAt)}
              </span>
            </div>
          </div>

          {/* Wallet Quick Summary */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5">
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 dark:text-slate-100">
                <Wallet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <span>Wallet Summary</span>
              </div>
              <span className="text-xs font-black text-teal-700 dark:text-teal-400 num-tabular">
                Total ${totalBalance.toFixed(2)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <div className="text-xs font-extrabold text-slate-900 dark:text-white num-tabular">
                  ${(Number(user.rechargeBalance) || 0).toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Add Money</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <div className="text-xs font-extrabold text-emerald-600 dark:text-emerald-400 num-tabular">
                  ${(Number(user.withdrawalBalance) || 0).toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Withdrawal</div>
              </div>
              <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                <div className="text-xs font-extrabold text-slate-900 dark:text-white num-tabular">
                  ${(Number(user.productRevenue) || 0).toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">Income</div>
              </div>
            </div>
          </div>

          {/* Linked Bank & KYC Shortcuts */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {/* Bank Account */}
            <button
              type="button"
              onClick={() => openModal('bank')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    hasBankAccount
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                  }`}
                >
                  <Building2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Linked Bank Account
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {hasBankAccount && user.bankDetails
                      ? `${user.bankDetails.bankName} · ••••${String(user.bankDetails.accountNumber).slice(-4)} (${user.bankDetails.ifscCode})`
                      : 'Not linked yet — required before KYC & withdrawals'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 text-[11px] font-bold text-teal-600 dark:text-teal-400">
                <span>{hasBankAccount ? 'Edit' : 'Add'}</span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>

            {/* Aadhaar KYC */}
            <button
              type="button"
              onClick={() => openModal('kyc')}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    kycStatus === 'APPROVED'
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : kycStatus === 'PENDING'
                      ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                      : kycStatus === 'REJECTED'
                      ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                      : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                  }`}
                >
                  <IdCard className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Aadhaar KYC Verification
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {userKyc?.aadhaarMasked || userKyc?.aadhaarNumber
                      ? `${userKyc.aadhaarMasked || maskAadhaar(userKyc.aadhaarNumber)}${userKyc.dob ? ` · DOB ${userKyc.dob}` : ''}`
                      : hasBankAccount
                      ? 'Submit Aadhaar front/back & live selfie'
                      : 'Add Bank Account first to apply for KYC'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                <span>
                  {kycStatus === 'APPROVED'
                    ? 'Verified'
                    : kycStatus === 'PENDING'
                    ? 'Pending'
                    : kycStatus === 'REJECTED'
                    ? 'Retry'
                    : 'Verify'}
                </span>
                <ChevronRight className="w-4 h-4" />
              </div>
            </button>
          </div>

          {/* Security: Change Login Password */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                setShowPasswordForm((prev) => !prev);
                setPwdError('');
              }}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer text-left"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    Change Login Password
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Update your account password securely
                  </div>
                </div>
              </div>
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                {showPasswordForm ? 'Hide' : 'Update'}
              </span>
            </button>

            {showPasswordForm && (
              <form
                onSubmit={handlePasswordSubmit}
                className="px-4 pb-4 pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5"
              >
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Current Password
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrentPwd ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter current password"
                      autoComplete="current-password"
                      className="w-full px-3 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      aria-label={showCurrentPwd ? 'Hide current password' : 'Show current password'}
                    >
                      {showCurrentPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    New Password
                  </label>
                  <div className="relative">
                    <input
                      type={showNewPwd ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      autoComplete="new-password"
                      className="w-full px-3 py-2.5 pr-10 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPwd((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                      aria-label={showNewPwd ? 'Hide new password' : 'Show new password'}
                    >
                      {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    Confirm New Password
                  </label>
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    autoComplete="new-password"
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {pwdError && (
                  <p className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                    {pwdError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pwdBusy}
                  className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-extrabold shadow-sm transition-all active:scale-[0.99] cursor-pointer disabled:opacity-60"
                >
                  {pwdBusy ? 'Updating Password...' : 'Save New Password'}
                </button>
              </form>
            )}
          </div>

          {/* Sign Out Button */}
          <button
            type="button"
            onClick={logout}
            className="w-full py-3 rounded-2xl bg-rose-500/10 hover:bg-rose-500/15 border border-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-extrabold flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out of Account</span>
          </button>
        </div>
      </div>
    </div>
  );
};
