import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  IdCard,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Search,
  ZoomIn,
  X,
  User as UserIcon,
  Calendar,
  Phone,
  Trash2,
  AlertTriangle,
  Camera,
  Download,
} from 'lucide-react';
import { KycRecord } from '../types';
import { formatISTDateTime } from '../services/dbService';

const sanitizeFilenamePart = (val?: string): string =>
  String(val || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'user';

const downloadKycImage = async (dataUrl: string, baseName: string): Promise<boolean> => {
  if (!dataUrl || typeof dataUrl !== 'string') return false;
  const extMatch = dataUrl.match(/^data:image\/(png|webp|jpeg|jpg);base64,/i);
  const rawExt = (extMatch?.[1] || 'jpg').toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const filename = `${baseName}.${ext}`;

  try {
    const resp = await fetch(dataUrl);
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return true;
  }
};

interface AdminKycManagerProps {
  adminPin: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function formatAadhaarDisplay(num?: string): string {
  const digits = String(num || '').replace(/\D/g, '');
  if (digits.length !== 12) return num || '—';
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
}

export const AdminKycManager: React.FC<AdminKycManagerProps> = ({ adminPin, showToast }) => {
  const [records, setRecords] = useState<KycRecord[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [processingUserId, setProcessingUserId] = useState('');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [zoomedImage, setZoomedImage] = useState<{ src: string; title: string; fileBase: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<KycRecord | null>(null);

  const pinHeader = adminPin || '8888';

  const loadKycRecords = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/admin/kyc/list', {
        headers: { Accept: 'application/json', 'x-admin-pin': pinHeader },
      });
      const data = await res.json();
      if (res.ok && data?.success && Array.isArray(data.records)) {
        setRecords(data.records);
        if (data.stats) setStats(data.stats);
      } else {
        showToast(data?.error || 'Could not load KYC submissions.', 'error');
      }
    } catch {
      showToast('Network error loading KYC submissions.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [pinHeader, showToast]);

  useEffect(() => {
    loadKycRecords();
  }, [loadKycRecords]);

  const handleReviewAction = async (userId: string, action: 'APPROVE' | 'REJECT') => {
    setProcessingUserId(userId);
    try {
      const reason =
        action === 'REJECT'
          ? (rejectReasons[userId] || '').trim() ||
            'Aadhaar photo unclear or details mismatch. Please re-submit valid Aadhaar front & back photos.'
          : '';
      const res = await fetch(`/api/admin/kyc/${encodeURIComponent(userId)}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': pinHeader,
        },
        body: JSON.stringify({ action, rejectionReason: reason }),
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast(
          action === 'APPROVE'
            ? `KYC verified for User #${userId}! Withdrawal & P2P unlocked.`
            : `KYC rejected for User #${userId}.`,
          action === 'APPROVE' ? 'success' : 'info'
        );
        await loadKycRecords();
      } else {
        showToast(data?.error || 'Failed to update KYC status.', 'error');
      }
    } catch {
      showToast('Network error while reviewing KYC.', 'error');
    } finally {
      setProcessingUserId('');
    }
  };

  const handleDeleteKyc = async (rec: KycRecord) => {
    setProcessingUserId(rec.userId);
    try {
      const res = await fetch(`/api/admin/kyc/${encodeURIComponent(rec.userId)}`, {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          'x-admin-pin': pinHeader,
        },
      });
      const data = await res.json();
      if (res.ok && data?.success) {
        showToast(
          `KYC document deleted permanently for ${rec.fullName} (ID: ${rec.userId}).`,
          'success'
        );
        setDeleteTarget(null);
        setRecords((prev) => prev.filter((item) => item.userId !== rec.userId));
        await loadKycRecords();
      } else {
        showToast(data?.error || 'Failed to delete KYC document.', 'error');
      }
    } catch {
      showToast('Network error while deleting KYC document.', 'error');
    } finally {
      setProcessingUserId('');
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (statusFilter !== 'ALL' && rec.status !== statusFilter) return false;
      if (!q) return true;
      return (
        rec.userId.toLowerCase().includes(q) ||
        rec.userPhone.toLowerCase().includes(q) ||
        rec.fullName.toLowerCase().includes(q) ||
        (rec.userNickname || '').toLowerCase().includes(q) ||
        (rec.aadhaarNumber || '').includes(q.replace(/\s+/g, ''))
      );
    });
  }, [records, statusFilter, searchQuery]);

  return (
    <div className="space-y-5">
      {/* Header & Filter Controls */}
      <div className="p-5 rounded-2xl bg-slate-900/90 border border-indigo-500/30 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-400/40 flex items-center justify-center text-indigo-400 shrink-0">
            <IdCard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white">User Aadhaar KYC Verification</h2>
            <p className="text-xs text-slate-400">
              Users cannot make P2P transfers or withdrawals until their Aadhaar KYC is verified and approved by an Admin.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
            {(
              [
                { key: 'ALL', label: `All (${stats.total})` },
                { key: 'PENDING', label: `Pending (${stats.pending})` },
                { key: 'APPROVED', label: `Verified (${stats.approved})` },
                { key: 'REJECTED', label: `Rejected (${stats.rejected})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                  statusFilter === tab.key
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={loadKycRecords}
            disabled={isLoading}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Refresh KYC List"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-indigo-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by Name, User ID, Mobile, or Aadhaar number..."
          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* KYC Submissions List */}
      {isLoading && records.length === 0 ? (
        <div className="p-10 rounded-2xl bg-slate-900/70 border border-slate-800 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
          <RefreshCw className="w-6 h-6 animate-spin text-indigo-400" />
          <span>Loading KYC requests...</span>
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="p-10 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 text-center space-y-2">
          <IdCard className="w-10 h-10 text-slate-600 mx-auto" />
          <div className="text-sm font-bold text-slate-300">No KYC submissions found</div>
          <p className="text-xs text-slate-500">
            When users submit their Aadhaar front/back photos, full name, Aadhaar number, and date of birth from their Account section, requests will appear here for verification.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {filteredRecords.map((rec) => {
            const isBusy = processingUserId === rec.userId;
            return (
              <div
                key={rec.userId}
                className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Top Row: User Info + Status */}
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-extrabold text-white truncate">{rec.fullName}</span>
                        <span className="text-xs font-mono text-teal-400">ID: {rec.userId}</span>
                      </div>
                      <div className="flex items-center gap-3 flex-wrap text-[11px] text-slate-400">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3 h-3" />
                          {rec.userPhone || 'N/A'}
                        </span>
                        {rec.userNickname && (
                          <span className="flex items-center gap-1">
                            <UserIcon className="w-3 h-3" />
                            {rec.userNickname}
                          </span>
                        )}
                        <span className="flex items-center gap-1 font-mono tabular-nums">
                          <Calendar className="w-3 h-3" />
                          DOB: {rec.dob}
                        </span>
                      </div>
                    </div>

                    <div
                      className={`text-xs font-bold flex items-center gap-1 shrink-0 ${
                        rec.status === 'APPROVED'
                          ? 'text-emerald-400'
                          : rec.status === 'REJECTED'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                      }`}
                    >
                      {rec.status === 'APPROVED' && <CheckCircle2 className="w-4 h-4" />}
                      {rec.status === 'REJECTED' && <XCircle className="w-4 h-4" />}
                      {rec.status === 'PENDING' && <Clock className="w-4 h-4" />}
                      <span>
                        {rec.status === 'APPROVED'
                          ? 'Verified'
                          : rec.status === 'REJECTED'
                          ? 'Rejected'
                          : 'Pending Review'}
                      </span>
                    </div>
                  </div>

                  {/* Aadhaar Number & Timestamp */}
                  <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800 text-xs">
                    <div>
                      <div className="text-[10px] text-slate-400">Aadhaar Number</div>
                      <div className="font-mono font-bold text-cyan-300 mt-0.5 tabular-nums tracking-wide">
                        {formatAadhaarDisplay(rec.aadhaarNumber || rec.aadhaarMasked)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-400">Submitted At</div>
                      <div className="text-slate-200 mt-0.5 text-[11px]">
                        {formatISTDateTime(rec.submittedAt)}
                      </div>
                    </div>
                  </div>

                  {/* Live Selfie + Front & Back Aadhaar Photos */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">
                        KYC Documents &amp; Live Photo
                      </span>
                      {(rec.liveSelfieImage || rec.aadhaarFrontImage || rec.aadhaarBackImage) && (
                        <button
                          type="button"
                          onClick={async () => {
                            const prefix = `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}`;
                            const items: Array<{ src: string; name: string }> = [];
                            if (rec.liveSelfieImage) items.push({ src: rec.liveSelfieImage, name: `${prefix}_Live_Selfie` });
                            if (rec.aadhaarFrontImage) items.push({ src: rec.aadhaarFrontImage, name: `${prefix}_Aadhaar_Front` });
                            if (rec.aadhaarBackImage) items.push({ src: rec.aadhaarBackImage, name: `${prefix}_Aadhaar_Back` });
                            for (let i = 0; i < items.length; i++) {
                              await downloadKycImage(items[i].src, items[i].name);
                              if (i < items.length - 1) {
                                await new Promise((r) => setTimeout(r, 250));
                              }
                            }
                            showToast(`Downloaded ${items.length} KYC photo(s) for ${rec.fullName}.`, 'success');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-teal-600/20 hover:bg-teal-600 text-teal-300 hover:text-white border border-teal-500/40 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download All</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <div className="text-[11px] font-semibold text-teal-300 flex items-center gap-1">
                            <Camera className="w-3.5 h-3.5" />
                            <span>Live Selfie Photo</span>
                          </div>
                          {rec.liveSelfieImage && (
                            <button
                              type="button"
                              onClick={async () => {
                                const base = `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}_Live_Selfie`;
                                await downloadKycImage(rec.liveSelfieImage!, base);
                                showToast('Live Selfie photo downloaded!', 'success');
                              }}
                              className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-teal-600 text-teal-300 hover:text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="Download Live Selfie Photo"
                            >
                              <Download className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                          )}
                        </div>
                        {rec.liveSelfieImage ? (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedImage({
                                src: rec.liveSelfieImage!,
                                title: `${rec.fullName} — Live KYC Selfie Photo`,
                                fileBase: `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}_Live_Selfie`,
                              })
                            }
                            className="relative group w-full aspect-[16/10] rounded-xl overflow-hidden border border-teal-500/60 hover:border-teal-400 bg-slate-950 cursor-zoom-in block"
                          >
                            <img
                              src={rec.liveSelfieImage}
                              alt={`${rec.fullName} Live KYC Selfie`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-600/90 text-white text-[9px] font-black uppercase tracking-wider">
                              Live
                            </span>
                            <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-semibold flex items-center gap-1">
                              <ZoomIn className="w-3 h-3" /> Zoom
                            </span>
                          </button>
                        ) : (
                          <div className="aspect-[16/10] rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-[11px] text-slate-500">
                            No Live Photo
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <div className="text-[11px] font-semibold text-slate-300">Aadhaar Front</div>
                          {rec.aadhaarFrontImage && (
                            <button
                              type="button"
                              onClick={async () => {
                                const base = `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}_Aadhaar_Front`;
                                await downloadKycImage(rec.aadhaarFrontImage!, base);
                                showToast('Aadhaar Front document downloaded!', 'success');
                              }}
                              className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-teal-600 text-teal-300 hover:text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="Download Aadhaar Front"
                            >
                              <Download className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                          )}
                        </div>
                        {rec.aadhaarFrontImage ? (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedImage({
                                src: rec.aadhaarFrontImage!,
                                title: `${rec.fullName} — Aadhaar Front`,
                                fileBase: `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}_Aadhaar_Front`,
                              })
                            }
                            className="relative group w-full aspect-[16/10] rounded-xl overflow-hidden border border-slate-700 hover:border-teal-500 bg-slate-950 cursor-zoom-in block"
                          >
                            <img
                              src={rec.aadhaarFrontImage}
                              alt={`${rec.fullName} Aadhaar Front`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-semibold flex items-center gap-1">
                              <ZoomIn className="w-3 h-3" /> Zoom
                            </span>
                          </button>
                        ) : (
                          <div className="aspect-[16/10] rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-[11px] text-slate-500">
                            No Front Photo
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-1 mb-1.5">
                          <div className="text-[11px] font-semibold text-slate-300">Aadhaar Back</div>
                          {rec.aadhaarBackImage && (
                            <button
                              type="button"
                              onClick={async () => {
                                const base = `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}_Aadhaar_Back`;
                                await downloadKycImage(rec.aadhaarBackImage!, base);
                                showToast('Aadhaar Back document downloaded!', 'success');
                              }}
                              className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-teal-600 text-teal-300 hover:text-white text-[10px] font-bold flex items-center gap-1 transition-colors cursor-pointer"
                              title="Download Aadhaar Back"
                            >
                              <Download className="w-3 h-3" />
                              <span>Save</span>
                            </button>
                          )}
                        </div>
                        {rec.aadhaarBackImage ? (
                          <button
                            type="button"
                            onClick={() =>
                              setZoomedImage({
                                src: rec.aadhaarBackImage!,
                                title: `${rec.fullName} — Aadhaar Back`,
                                fileBase: `KYC_${sanitizeFilenamePart(rec.fullName)}_${sanitizeFilenamePart(rec.userId)}_Aadhaar_Back`,
                              })
                            }
                            className="relative group w-full aspect-[16/10] rounded-xl overflow-hidden border border-slate-700 hover:border-teal-500 bg-slate-950 cursor-zoom-in block"
                          >
                            <img
                              src={rec.aadhaarBackImage}
                              alt={`${rec.fullName} Aadhaar Back`}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded bg-slate-950/80 text-white text-[10px] font-semibold flex items-center gap-1">
                              <ZoomIn className="w-3 h-3" /> Zoom
                            </span>
                          </button>
                        ) : (
                          <div className="aspect-[16/10] rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-[11px] text-slate-500">
                            No Back Photo
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {rec.status === 'REJECTED' && rec.rejectionReason && (
                    <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-300">
                      <strong>Rejection Reason:</strong> {rec.rejectionReason}
                    </div>
                  )}
                </div>

                {/* Admin Review Actions */}
                <div className="pt-3 border-t border-slate-800 space-y-2.5">
                  <input
                    type="text"
                    value={rejectReasons[rec.userId] || ''}
                    onChange={(e) =>
                      setRejectReasons((prev) => ({ ...prev, [rec.userId]: e.target.value }))
                    }
                    placeholder="Optional rejection reason (if rejecting)..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-rose-500"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      disabled={isBusy || rec.status === 'APPROVED'}
                      onClick={() => handleReviewAction(rec.userId, 'APPROVE')}
                      className="min-h-[42px] py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{rec.status === 'APPROVED' ? 'Verified' : 'Verify & Approve'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || rec.status === 'REJECTED'}
                      onClick={() => handleReviewAction(rec.userId, 'REJECT')}
                      className="min-h-[42px] py-2 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer transition-colors"
                    >
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Reject KYC</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => setDeleteTarget(rec)}
                      className="min-h-[42px] py-2 px-3 rounded-xl bg-slate-800 hover:bg-rose-700 text-slate-300 hover:text-white border border-slate-700 hover:border-rose-500 text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-45 cursor-pointer transition-colors"
                      title="Permanently delete this user's KYC record and Aadhaar photos"
                    >
                      <Trash2 className="w-4 h-4 shrink-0" />
                      <span>Delete KYC</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Full-Screen Zoom Modal for Aadhaar Front/Back Inspection */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-sm flex flex-col items-center justify-center p-4"
          onClick={() => setZoomedImage(null)}
        >
          <div
            className="w-full max-w-4xl flex items-center justify-between gap-3 text-white mb-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="text-sm font-bold truncate">{zoomedImage.title}</div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await downloadKycImage(zoomedImage.src, zoomedImage.fileBase);
                  showToast('Image downloaded successfully!', 'success');
                }}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download</span>
              </button>
              <button
                type="button"
                onClick={() => setZoomedImage(null)}
                className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                aria-label="Close zoom"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>
          <img
            src={zoomedImage.src}
            alt={zoomedImage.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[82vh] max-w-full object-contain rounded-xl border border-slate-700"
          />
        </div>
      )}

      {/* Delete KYC Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            if (processingUserId !== deleteTarget.userId) setDeleteTarget(null);
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-slate-900 border border-rose-500/40 shadow-2xl p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black text-white">Delete User KYC Document?</h3>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                  Are you sure you want to permanently delete{' '}
                  <span className="font-bold text-white">{deleteTarget.fullName}</span>{' '}
                  (ID: <span className="font-mono text-teal-400">{deleteTarget.userId}</span>, Phone:{' '}
                  <span className="font-mono text-slate-200">{deleteTarget.userPhone || 'N/A'}</span>)?
                </p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div>• Live selfie photo, Aadhaar front &amp; back photos, and KYC details will be permanently erased from the database.</div>
              <div>• The user&apos;s KYC status will reset so they can submit new KYC documents again.</div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                disabled={processingUserId === deleteTarget.userId}
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={processingUserId === deleteTarget.userId}
                onClick={() => handleDeleteKyc(deleteTarget)}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {processingUserId === deleteTarget.userId ? 'Deleting...' : 'Delete Permanently'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
