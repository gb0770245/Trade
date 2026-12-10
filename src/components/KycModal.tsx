import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Upload,
  CheckCircle2,
  RefreshCw,
  IdCard,
  Calendar,
  User as UserIcon,
  Lock,
  Camera,
  RotateCcw,
  SwitchCamera,
  Building2,
  ArrowRight,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { formatISTDateTime } from '../services/dbService';
import { getDeviceTrackingHeaders } from '../utils/deviceFingerprint';

const compressKycPhoto = (file: File): Promise<string | null> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (!rawUrl) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const maxDim = 1000;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });

function formatAadhaarGrouped(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 12);
  return clean.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export const KycModal: React.FC = () => {
  const { user, userKyc, refreshUserKyc, openModal, closeModal, showToast } = useApp();

  const [fullName, setFullName] = useState(userKyc?.fullName || user?.nickname || '');
  const [aadhaarDigits, setAadhaarDigits] = useState('');
  const [dob, setDob] = useState(userKyc?.dob || '');
  const [frontPhoto, setFrontPhoto] = useState('');
  const [backPhoto, setBackPhoto] = useState('');
  const [liveSelfiePhoto, setLiveSelfiePhoto] = useState('');
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {}
    }
    setIsCameraOpen(false);
    setIsCameraStarting(false);
  }, []);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [isCameraOpen, isCameraStarting]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const startLiveCamera = useCallback(
    async (facing: 'user' | 'environment' = 'user') => {
      setCameraError('');
      setFormError('');

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Live camera is not supported on this browser. Please open this app in Chrome or Safari over HTTPS and allow camera access.'
        );
        return;
      }

      // Stop any existing stream before opening a new one
      if (streamRef.current) {
        for (const track of streamRef.current.getTracks()) {
          try {
            track.stop();
          } catch {}
        }
        streamRef.current = null;
      }

      setIsCameraOpen(true);
      setIsCameraStarting(true);
      setCameraFacing(facing);

      try {
        let stream: MediaStream;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              facingMode: { ideal: facing },
              width: { ideal: 960 },
              height: { ideal: 960 },
            },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
      } catch (err: any) {
        stopCamera();
        const msg =
          err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
            ? 'Camera permission was denied. Please allow live camera access in your browser settings and try again.'
            : 'Could not open live camera. Please check camera permissions and try again.';
        setCameraError(msg);
      } finally {
        setIsCameraStarting(false);
      }
    },
    [stopCamera]
  );

  const handleCaptureLivePhoto = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) {
      showToast('Camera is still focusing. Please wait a second and tap Capture again.', 'info');
      return;
    }

    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      showToast('Could not capture photo from camera. Please try again.', 'error');
      return;
    }

    if (cameraFacing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    setLiveSelfiePhoto(dataUrl);
    setCameraError('');
    stopCamera();
    showToast('Live KYC photo captured successfully!', 'success');
  };

  useEffect(() => {
    if (userKyc?.fullName && !fullName) setFullName(userKyc.fullName);
    if (userKyc?.dob && !dob) setDob(userKyc.dob);
  }, [userKyc?.fullName, userKyc?.dob, fullName, dob]);

  const kycStatus = userKyc?.status || user?.kycStatus || 'NOT_SUBMITTED';
  const todayIso = new Date().toISOString().split('T')[0];
  const savedBank = user?.bankDetails;
  const hasBankAccount = Boolean(
    savedBank &&
      String(savedBank.accountHolder || '').trim().length >= 2 &&
      /^\d{8,18}$/.test(String(savedBank.accountNumber || '').replace(/\s+/g, '')) &&
      /^[A-Z]{4}0[A-Z0-9]{6}$/.test(String(savedBank.ifscCode || '').trim().toUpperCase()) &&
      String(savedBank.bankName || '').trim().length >= 2
  );

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshUserKyc();
    } finally {
      setIsRefreshing(false);
    }
  };

  const handlePhotoSelect = async (
    side: 'front' | 'back',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (JPG, PNG, or WEBP).', 'error');
      return;
    }
    const compressed = await compressKycPhoto(file);
    if (!compressed) {
      showToast('Could not process this photo. Please try a clearer image.', 'error');
      return;
    }
    if (side === 'front') {
      setFrontPhoto(compressed);
      showToast('Aadhaar Front photo selected!', 'success');
    } else {
      setBackPhoto(compressed);
      showToast('Aadhaar Back photo selected!', 'success');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setFormError('');

    if (!hasBankAccount) {
      const msg = 'Please add your Bank Account first before applying for Aadhaar KYC.';
      setFormError(msg);
      showToast(msg, 'error');
      return;
    }

    const cleanName = fullName.trim();
    const cleanAadhaar = aadhaarDigits.replace(/\D/g, '');
    if (cleanName.length < 2) {
      setFormError('Please enter your full name exactly as printed on your Aadhaar card.');
      return;
    }
    if (cleanAadhaar.length !== 12) {
      setFormError('Please enter a valid 12-digit Aadhaar Number.');
      return;
    }
    if (!dob) {
      setFormError('Please select your Date of Birth (DOB).');
      return;
    }
    if (!frontPhoto) {
      setFormError('Please upload the Front photo of your Aadhaar Card.');
      return;
    }
    if (!backPhoto) {
      setFormError('Please upload the Back photo of your Aadhaar Card.');
      return;
    }
    if (!liveSelfiePhoto) {
      setFormError('Please capture your Live Photo using the camera before submitting KYC.');
      return;
    }

    stopCamera();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/kyc/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...getDeviceTrackingHeaders(),
        },
        body: JSON.stringify({
          userId: user.id,
          phone: user.phone,
          fullName: cleanName,
          aadhaarNumber: cleanAadhaar,
          dob,
          aadhaarFrontImage: frontPhoto,
          aadhaarBackImage: backPhoto,
          liveSelfieImage: liveSelfiePhoto,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        const msg = data?.error || 'Could not submit KYC. Please try again.';
        setFormError(msg);
        showToast(msg, 'error');
        return;
      }

      showToast('KYC submitted! Withdrawal and P2P Transfer will unlock once verified by Admin.', 'success');
      await refreshUserKyc();
    } catch {
      const msg = 'Network error while submitting KYC. Please try again.';
      setFormError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCamera();
          closeModal();
        }
      }}
    >
      <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-800 text-slate-100 shadow-2xl max-h-[92vh] overflow-y-auto overscroll-contain p-5 sm:p-6">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 text-teal-400 flex items-center justify-center shrink-0">
              <IdCard className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-white truncate">Aadhaar KYC Verification</h3>
              <p className="text-xs text-slate-400 truncate">Required for Withdrawal & P2P Transfer</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="w-9 h-9 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Refresh KYC status"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-teal-400' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                stopCamera();
                closeModal();
              }}
              className="w-9 h-9 rounded-xl hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              aria-label="Close KYC modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* STATE 1: APPROVED */}
        {kycStatus === 'APPROVED' && (
          <div className="mt-5 space-y-4">
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-emerald-300">KYC Verified & Approved</div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Your Aadhaar KYC has been successfully verified. You can now use Bank Withdrawal and P2P Transfer without restrictions.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Name on Aadhaar</span>
                <span className="font-semibold text-white">{userKyc?.fullName || user?.nickname}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Aadhaar Number</span>
                <span className="font-mono font-semibold text-teal-300 tabular-nums">
                  {userKyc?.aadhaarMasked || 'XXXX-XXXX-XXXX'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Date of Birth</span>
                <span className="font-mono text-slate-200 tabular-nums">{userKyc?.dob || '—'}</span>
              </div>
              {userKyc?.reviewedAt ? (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <span className="text-slate-400">Verified On</span>
                  <span className="text-slate-300">{formatISTDateTime(userKyc.reviewedAt)}</span>
                </div>
              ) : null}
            </div>

            <button
              type="button"
              onClick={closeModal}
              className="w-full min-h-[46px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        )}

        {/* STATE 2: PENDING ADMIN VERIFICATION */}
        {kycStatus === 'PENDING' && (
          <div className="mt-5 space-y-4">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-3">
              <Clock className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-amber-300">KYC Verification Pending</div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Your Aadhaar details and front/back photos have been submitted. Withdrawal and P2P Transfer will unlock automatically once approved by Admin.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Submitted Name</span>
                <span className="font-semibold text-white">{userKyc?.fullName || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Aadhaar Number</span>
                <span className="font-mono font-semibold text-amber-300 tabular-nums">
                  {userKyc?.aadhaarMasked || 'XXXX-XXXX-XXXX'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Date of Birth</span>
                <span className="font-mono text-slate-200 tabular-nums">{userKyc?.dob || '—'}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">Documents</span>
                <span className="text-emerald-400 font-semibold">
                  {userKyc?.hasLiveSelfie ? 'Aadhaar Front, Back & Live Photo' : 'Front & Back Uploaded'}
                </span>
              </div>
              {userKyc?.submittedAt ? (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-800">
                  <span className="text-slate-400">Submitted At</span>
                  <span className="text-slate-300">{formatISTDateTime(userKyc.submittedAt)}</span>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="min-h-[44px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span>Check Status</span>
              </button>
              <button
                type="button"
                onClick={closeModal}
                className="min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* STATE 3A: BANK ACCOUNT REQUIRED BEFORE APPLYING FOR KYC */}
        {(kycStatus === 'NOT_SUBMITTED' || kycStatus === 'REJECTED') && !hasBankAccount && (
          <div className="mt-5 space-y-4">
            <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/35 flex items-start gap-3">
              <Building2 className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-amber-300">
                  Add Bank Account First to Apply for KYC
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  Linking your bank account is mandatory before submitting Aadhaar KYC. Please add and verify your bank details first — KYC will unlock immediately after.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 font-black text-[11px] flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <div className="font-bold text-white">Add Bank Account</div>
                    <div className="text-[11px] text-slate-400">Account Holder, Number, IFSC & OTP</div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-bold">
                  Required
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-800 opacity-65">
                <div className="flex items-center gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-slate-800 border border-slate-700 text-slate-400 font-black text-[11px] flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <div className="font-bold text-slate-300">Submit Aadhaar KYC</div>
                    <div className="text-[11px] text-slate-500">Aadhaar Details, Photos & Live Selfie</div>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 text-[10px] font-bold flex items-center gap-1">
                  <Lock className="w-3 h-3" />
                  <span>Locked</span>
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                stopCamera();
                openModal('bank');
              }}
              className="w-full min-h-[48px] py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-teal-950/40 cursor-pointer"
            >
              <Building2 className="w-4 h-4" />
              <span>Add Bank Account First</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* STATE 3B: NOT SUBMITTED OR REJECTED & BANK LINKED (SHOW FORM) */}
        {(kycStatus === 'NOT_SUBMITTED' || kycStatus === 'REJECTED') && hasBankAccount && (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            {/* Linked Bank Confirmation Strip */}
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <div className="min-w-0">
                  <div className="font-bold text-emerald-300 truncate">
                    Bank Account Linked · {savedBank?.bankName}
                  </div>
                  <div className="text-[10px] font-mono text-slate-300 truncate">
                    A/C ••••{String(savedBank?.accountNumber || '').slice(-4)} · {savedBank?.ifscCode}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  openModal('bank');
                }}
                className="text-[11px] font-bold text-teal-300 hover:underline shrink-0 cursor-pointer"
              >
                Edit
              </button>
            </div>

            {kycStatus === 'REJECTED' ? (
              <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-rose-300">Previous KYC Rejected — Re-submit Required</div>
                  <p className="text-slate-300 mt-0.5 leading-relaxed">
                    {userKyc?.rejectionReason ||
                      'Please upload clear Aadhaar Front & Back photos with matching Name, Aadhaar Number, and DOB.'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-2xl bg-teal-500/10 border border-teal-500/30 flex items-start gap-2.5 text-xs text-slate-300">
                <Lock className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  Until you complete your Aadhaar KYC and it is verified by Admin, <strong>P2P Transfer</strong> and <strong>Withdrawal</strong> will remain locked.
                </p>
              </div>
            )}

            {/* Full Name */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Full Name (As on Aadhaar Card) *
              </label>
              <div className="flex items-center rounded-xl border border-slate-700 bg-slate-800/80 px-3 focus-within:border-teal-500">
                <UserIcon className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter full name as on Aadhaar"
                  className="w-full py-2.5 text-xs sm:text-sm bg-transparent text-white outline-none"
                />
              </div>
            </div>

            {/* 12-Digit Aadhaar Number */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-300">
                  Aadhaar Number (12 Digits) *
                </label>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                  {aadhaarDigits.length}/12
                </span>
              </div>
              <div className="flex items-center rounded-xl border border-slate-700 bg-slate-800/80 px-3 focus-within:border-teal-500">
                <IdCard className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={formatAadhaarGrouped(aadhaarDigits)}
                  onChange={(e) => setAadhaarDigits(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  placeholder="1234 5678 9012"
                  className="w-full py-2.5 text-sm font-mono font-bold tracking-wider bg-transparent text-white outline-none tabular-nums"
                />
              </div>
            </div>

            {/* Date of Birth */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Date of Birth (DOB) *
              </label>
              <div className="flex items-center rounded-xl border border-slate-700 bg-slate-800/80 px-3 focus-within:border-teal-500">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0 mr-2" />
                <input
                  type="date"
                  required
                  min="1920-01-01"
                  max={todayIso}
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  className="w-full py-2.5 text-xs sm:text-sm font-mono bg-transparent text-white outline-none"
                />
              </div>
            </div>

            {/* Aadhaar Front & Back Photo Uploads */}
            <div className="grid grid-cols-2 gap-3">
              {/* Front Photo */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Aadhaar Front Photo *
                </label>
                {frontPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-teal-500/50 bg-slate-950 aspect-[16/10]">
                    <img
                      src={frontPhoto}
                      alt="Aadhaar Front Preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setFrontPhoto('')}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-950/85 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove front photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-600 hover:border-teal-500 bg-slate-950/70 hover:bg-slate-800/60 aspect-[16/10] cursor-pointer transition-colors p-2 text-center">
                    <Upload className="w-5 h-5 text-teal-400" />
                    <span className="text-[11px] font-semibold text-slate-200">Upload Front</span>
                    <span className="text-[10px] text-slate-400">JPG / PNG</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoSelect('front', e)}
                    />
                  </label>
                )}
              </div>

              {/* Back Photo */}
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Aadhaar Back Photo *
                </label>
                {backPhoto ? (
                  <div className="relative rounded-xl overflow-hidden border border-teal-500/50 bg-slate-950 aspect-[16/10]">
                    <img
                      src={backPhoto}
                      alt="Aadhaar Back Preview"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setBackPhoto('')}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-slate-950/85 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                      aria-label="Remove back photo"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <label className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-600 hover:border-teal-500 bg-slate-950/70 hover:bg-slate-800/60 aspect-[16/10] cursor-pointer transition-colors p-2 text-center">
                    <Upload className="w-5 h-5 text-teal-400" />
                    <span className="text-[11px] font-semibold text-slate-200">Upload Back</span>
                    <span className="text-[10px] text-slate-400">JPG / PNG</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handlePhotoSelect('back', e)}
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Live Selfie Photo Capture (Required for Admin Face Verification) */}
            <div className="rounded-2xl border border-teal-500/30 bg-slate-950/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <label className="block text-xs font-bold text-white">
                    Live Selfie Photo Capture *
                  </label>
                  <p className="text-[11px] text-slate-400">
                    Take a clear live photo of your face so Admin can verify it matches your Aadhaar card.
                  </p>
                </div>
                {liveSelfiePhoto && (
                  <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-black uppercase shrink-0">
                    Captured
                  </span>
                )}
              </div>

              {isCameraOpen ? (
                <div className="space-y-2.5">
                  <div className="relative rounded-2xl overflow-hidden bg-black border border-teal-500/50 aspect-[4/3]">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className={`w-full h-full object-cover ${cameraFacing === 'user' ? 'scale-x-[-1]' : ''}`}
                    />
                    {/* Oval Face Guide */}
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                      <div className="w-36 h-44 rounded-full border-2 border-dashed border-teal-400/80 shadow-[0_0_0_9999px_rgba(2,6,23,0.35)]" />
                    </div>
                    {isCameraStarting && (
                      <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center text-xs text-slate-300 font-semibold">
                        Starting camera...
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => startLiveCamera(cameraFacing === 'user' ? 'environment' : 'user')}
                      className="absolute top-2.5 right-2.5 px-2.5 py-1.5 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-white text-[11px] font-bold flex items-center gap-1 border border-slate-700 cursor-pointer"
                      title="Switch front/back camera"
                    >
                      <SwitchCamera className="w-3.5 h-3.5 text-teal-400" />
                      <span>Flip</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="min-h-[42px] rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleCaptureLivePhoto}
                      disabled={isCameraStarting}
                      className="min-h-[42px] rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-4 h-4" />
                      <span>Capture Live Photo</span>
                    </button>
                  </div>
                </div>
              ) : liveSelfiePhoto ? (
                <div className="flex items-center gap-3">
                  <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-emerald-500/60 bg-slate-900 shrink-0">
                    <img
                      src={liveSelfiePhoto}
                      alt="Captured Live KYC Selfie"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="text-xs font-bold text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      <span>Live photo ready for Admin review</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => startLiveCamera('user')}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer border border-slate-700"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Retake Live</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setLiveSelfiePhoto('')}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-600/30 text-rose-300 text-[11px] font-bold cursor-pointer border border-rose-500/30"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => startLiveCamera('user')}
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    <span>Open Live Camera</span>
                  </button>
                  {cameraError && (
                    <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-300 leading-snug">
                      {cameraError}
                    </div>
                  )}
                </div>
              )}
            </div>

            {formError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-300 font-medium">
                {formError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-teal-950/40 disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Submit KYC for Admin Verification</span>
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
