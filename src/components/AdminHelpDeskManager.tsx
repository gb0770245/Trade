import React, { useState, useEffect, useCallback } from 'react';
import {
  Headphones,
  RefreshCw,
  Search,
  Image as ImageIcon,
  Video,
  Database,
  CheckCircle2,
  Clock,
  Send,
  Trash2,
  Copy,
  Download,
  User,
  Wallet,
  ShieldCheck,
  Building2,
  FileText,
  X,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';

interface SupportAttachment {
  id: string;
  type: 'image' | 'video';
  url: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}

interface AdminSupportTicket {
  id: string;
  ticketNo: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  category: string;
  subject: string;
  message: string;
  referenceNo: string;
  attachments: SupportAttachment[];
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';
  adminReply: string;
  adminInternalNote: string;
  collectedDataJson: string;
  createdAt: number;
  updatedAt: number;
  resolvedAt: number;
}

interface CollectedUserData {
  collectedAt: string;
  profile: {
    id: string;
    nickname: string;
    phone: string;
    invitationCode: string;
    invitedBy: string | null;
    inviterName: string | null;
    status: string;
    vipLevel: number;
    createdAt: string;
  };
  wallets: {
    rechargeBalance: number;
    withdrawalBalance: number;
    productRevenue: number;
    totalInvested: number;
    totalCommissionEarned: number;
    totalReferrals: number;
    spinChances: number;
    checkInStreak: number;
  } | null;
  bankDetails: {
    accountHolder?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    upiId?: string;
  } | null;
  kyc: {
    status: string;
    fullName?: string;
    aadhaarMasked?: string;
    dob?: string;
    rejectionReason?: string;
  };
  counts: {
    transactions: number;
    investmentOrders: number;
    shopOrders: number;
    supportTickets: number;
  };
  recentTransactions: Array<{
    id: string;
    type: string;
    amount: number;
    title: string;
    status: string;
    referenceNo: string;
    timestamp: string;
  }>;
  investmentOrders: Array<{
    id: string;
    productName: string;
    price: number;
    dailyEarnings: number;
    status: string;
    purchaseDate: string;
    daysClaimed: number;
    cycleDays: number;
  }>;
  shopOrders: Array<{
    id: string;
    orderNo: string;
    productName: string;
    quantity: number;
    totalAmount: number;
    paymentMethod: string;
    paymentStatus: string;
    orderStatus: string;
  }>;
}

interface AdminHelpDeskManagerProps {
  adminPin: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

function formatIST(ms: number): string {
  if (!ms) return '-';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const AdminHelpDeskManager: React.FC<AdminHelpDeskManagerProps> = ({
  adminPin,
  showToast,
}) => {
  const [tickets, setTickets] = useState<AdminSupportTicket[]>([]);
  const [counts, setCounts] = useState({ total: 0, open: 0, inReview: 0, resolved: 0, closed: 0 });
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED'>('ALL');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [internalNote, setInternalNote] = useState('');
  const [editStatus, setEditStatus] = useState<AdminSupportTicket['status']>('OPEN');
  const [saving, setSaving] = useState(false);

  const [collectedData, setCollectedData] = useState<CollectedUserData | null>(null);
  const [collectingData, setCollectingData] = useState(false);
  const [dataSectionTab, setDataSectionTab] = useState<'overview' | 'transactions' | 'orders'>('overview');
  const [lightboxImg, setLightboxImg] = useState<string | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/support/tickets', {
        headers: {
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setTickets(Array.isArray(data.tickets) ? data.tickets : []);
        if (data.counts) setCounts(data.counts);
      } else {
        showToast(data?.error || 'Failed to load Help Desk tickets', 'error');
      }
    } catch {
      showToast('Network error loading Help Desk tickets', 'error');
    } finally {
      setLoading(false);
    }
  }, [adminPin, showToast]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const selectedTicket = tickets.find((t) => t.id === selectedId) || null;

  const handleSelectTicket = (tkt: AdminSupportTicket) => {
    setSelectedId(tkt.id);
    setReplyText(tkt.adminReply || '');
    setInternalNote(tkt.adminInternalNote || '');
    setEditStatus(tkt.status);
    setDataSectionTab('overview');
    if (tkt.collectedDataJson) {
      try {
        setCollectedData(JSON.parse(tkt.collectedDataJson));
      } catch {
        setCollectedData(null);
      }
    } else {
      setCollectedData(null);
    }
  };

  const handleCollectUserData = async (ticketId: string) => {
    setCollectingData(true);
    try {
      const res = await fetch(`/api/admin/support/tickets/${encodeURIComponent(ticketId)}/user-data`, {
        headers: {
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.userData) {
        showToast(data?.error || 'Failed to collect user data', 'error');
        return;
      }
      setCollectedData(data.userData as CollectedUserData);
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticketId ? { ...t, collectedDataJson: JSON.stringify(data.userData) } : t
        )
      );
      showToast('Fresh live user data collected & saved to ticket!', 'success');
    } catch {
      showToast('Network error collecting user data', 'error');
    } finally {
      setCollectingData(false);
    }
  };

  const handleSaveTicketUpdate = async (overrideStatus?: AdminSupportTicket['status']) => {
    if (!selectedTicket) return;
    const targetStatus = overrideStatus || editStatus;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/support/tickets/${encodeURIComponent(selectedTicket.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({
          status: targetStatus,
          adminReply: replyText,
          adminInternalNote: internalNote,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.ticket) {
        showToast(data?.error || 'Failed to update ticket', 'error');
        return;
      }
      setEditStatus(data.ticket.status);
      setTickets((prev) => prev.map((t) => (t.id === data.ticket.id ? data.ticket : t)));
      await loadTickets();
      showToast(`Ticket ${selectedTicket.ticketNo} updated (${targetStatus})!`, 'success');
    } catch {
      showToast('Network error updating ticket', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTicket = async (tkt: AdminSupportTicket) => {
    try {
      const res = await fetch(`/api/admin/support/tickets/${encodeURIComponent(tkt.id)}`, {
        method: 'DELETE',
        headers: {
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Failed to delete ticket', 'error');
        return;
      }
      if (selectedId === tkt.id) {
        setSelectedId(null);
        setCollectedData(null);
      }
      await loadTickets();
      showToast(`Ticket ${tkt.ticketNo} deleted.`, 'info');
    } catch {
      showToast('Network error deleting ticket', 'error');
    }
  };

  const handleCopyUserReport = () => {
    if (!selectedTicket) return;
    const lines = [
      `=== HELP DESK TICKET REPORT (${selectedTicket.ticketNo}) ===`,
      `Status: ${selectedTicket.status}`,
      `Category: ${selectedTicket.category}`,
      `Subject: ${selectedTicket.subject}`,
      `Reference / UTR: ${selectedTicket.referenceNo || 'N/A'}`,
      `User Issue: ${selectedTicket.message}`,
      `Media Proof: ${selectedTicket.attachments.length} file(s)`,
      `Submitted: ${formatIST(selectedTicket.createdAt)}`,
      '',
      '--- USER ACCOUNT DATA ---',
      `User ID: ${collectedData?.profile.id || selectedTicket.userId}`,
      `Name: ${collectedData?.profile.nickname || selectedTicket.userNickname}`,
      `Phone: ${collectedData?.profile.phone || selectedTicket.userPhone}`,
      `KYC Status: ${collectedData?.kyc.status || 'Unknown'}`,
      collectedData?.wallets
        ? `Wallets: Recharge=$${collectedData.wallets.rechargeBalance.toFixed(2)} | Withdrawal=$${collectedData.wallets.withdrawalBalance.toFixed(2)} | Invested=$${collectedData.wallets.totalInvested.toFixed(2)}`
        : 'Wallets: Not collected yet',
      collectedData?.bankDetails
        ? `Bank/UPI: ${collectedData.bankDetails.accountHolder || ''} | ${collectedData.bankDetails.bankName || ''} | A/C: ${collectedData.bankDetails.accountNumber || ''} | IFSC: ${collectedData.bankDetails.ifscCode || ''} | UPI: ${collectedData.bankDetails.upiId || ''}`
        : 'Bank/UPI: None',
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    showToast('Ticket & User Data summary copied to clipboard!', 'success');
  };

  const handleDownloadJsonReport = () => {
    if (!selectedTicket) return;
    const payload = {
      ticket: {
        ticketNo: selectedTicket.ticketNo,
        status: selectedTicket.status,
        category: selectedTicket.category,
        subject: selectedTicket.subject,
        message: selectedTicket.message,
        referenceNo: selectedTicket.referenceNo,
        attachments: selectedTicket.attachments,
        adminReply: selectedTicket.adminReply,
        adminInternalNote: selectedTicket.adminInternalNote,
        createdAt: new Date(selectedTicket.createdAt).toISOString(),
      },
      collectedUserData: collectedData,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `helpdesk-${selectedTicket.ticketNo}-data.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Downloaded ${selectedTicket.ticketNo} JSON report!`, 'success');
  };

  const filteredTickets = tickets.filter((t) => {
    if (statusFilter !== 'ALL' && t.status !== statusFilter) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      t.ticketNo.toLowerCase().includes(q) ||
      t.userNickname.toLowerCase().includes(q) ||
      t.userPhone.toLowerCase().includes(q) ||
      t.userId.toLowerCase().includes(q) ||
      t.subject.toLowerCase().includes(q) ||
      t.message.toLowerCase().includes(q) ||
      t.referenceNo.toLowerCase().includes(q)
    );
  });

  const statusPillClass = (status: AdminSupportTicket['status']) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40';
      case 'IN_REVIEW':
        return 'bg-blue-500/15 text-blue-300 border-blue-500/40';
      case 'CLOSED':
        return 'bg-slate-700/60 text-slate-300 border-slate-600';
      default:
        return 'bg-amber-500/15 text-amber-300 border-amber-500/40';
    }
  };

  return (
    <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <Headphones className="w-5 h-5 text-pink-400" />
            <h3 className="text-base font-bold text-white">
              User Help Desk Tickets & Data Collector
            </h3>
            {counts.open > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                {counts.open} Open
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Review user-submitted issues and photo/video proof, collect live account data, and resolve tickets.
          </p>
        </div>

        <button
          type="button"
          onClick={loadTickets}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 border border-slate-700 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Tickets</span>
        </button>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {[
          { label: 'Total Tickets', value: counts.total, key: 'ALL' as const, color: 'text-white' },
          { label: 'Open', value: counts.open, key: 'OPEN' as const, color: 'text-amber-400' },
          { label: 'In Review', value: counts.inReview, key: 'IN_REVIEW' as const, color: 'text-blue-400' },
          { label: 'Resolved', value: counts.resolved, key: 'RESOLVED' as const, color: 'text-emerald-400' },
          { label: 'Closed', value: counts.closed, key: 'CLOSED' as const, color: 'text-slate-400' },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setStatusFilter(item.key)}
            className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
              statusFilter === item.key
                ? 'bg-slate-800 border-pink-500/60 ring-1 ring-pink-500/30'
                : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
            }`}
          >
            <div className="text-[10px] font-semibold text-slate-400 uppercase">{item.label}</div>
            <div className={`text-lg font-black font-mono mt-0.5 ${item.color}`}>{item.value}</div>
          </button>
        ))}
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search by Ticket #, User Name, Phone, UTR/Ref, or Issue text..."
          className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-pink-500"
        />
      </div>

      {/* Main Split View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Ticket Queue */}
        <div className="lg:col-span-5 space-y-2.5 max-h-[680px] overflow-y-auto pr-1">
          {filteredTickets.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-950/50 border border-dashed border-slate-800 text-center space-y-2">
              <Headphones className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-xs font-bold text-slate-400">No Help Desk tickets match your filter.</p>
            </div>
          ) : (
            filteredTickets.map((tkt) => {
              const imgCount = tkt.attachments.filter((a) => a.type === 'image').length;
              const vidCount = tkt.attachments.filter((a) => a.type === 'video').length;
              const isSelected = selectedId === tkt.id;

              return (
                <button
                  key={tkt.id}
                  type="button"
                  onClick={() => handleSelectTicket(tkt)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition-all space-y-2 cursor-pointer ${
                    isSelected
                      ? 'bg-slate-800/90 border-pink-500/60 shadow-lg'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-black text-pink-400">
                      {tkt.ticketNo}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${statusPillClass(
                        tkt.status
                      )}`}
                    >
                      {tkt.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div>
                    <div className="text-xs font-bold text-white line-clamp-1">{tkt.subject}</div>
                    <div className="text-[11px] text-slate-400 line-clamp-2 mt-0.5">{tkt.message}</div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/80 text-[10px] text-slate-400">
                    <span className="font-semibold text-slate-300">
                      {tkt.userNickname || 'Member'} ({tkt.userPhone || tkt.userId})
                    </span>
                    <div className="flex items-center gap-2">
                      {imgCount > 0 && (
                        <span className="flex items-center gap-0.5 text-teal-400 font-bold">
                          <ImageIcon className="w-3 h-3" /> {imgCount}
                        </span>
                      )}
                      {vidCount > 0 && (
                        <span className="flex items-center gap-0.5 text-indigo-400 font-bold">
                          <Video className="w-3 h-3" /> {vidCount}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Right: Ticket Inspector + User Data Collector + Resolution */}
        <div className="lg:col-span-7">
          {!selectedTicket ? (
            <div className="h-full min-h-[340px] rounded-2xl bg-slate-950/50 border border-dashed border-slate-800 flex flex-col items-center justify-center p-8 text-center space-y-2">
              <FileText className="w-10 h-10 text-slate-600" />
              <p className="text-sm font-bold text-slate-300">Select a Ticket to Inspect & Resolve</p>
              <p className="text-xs text-slate-500 max-w-sm">
                Click any ticket from the left list to view the user issue, uploaded photos/videos, and complete account details here.
              </p>
            </div>
          ) : (
            <div className="rounded-2xl bg-slate-950/80 border border-slate-800 p-4 sm:p-5 space-y-5">
              {/* Ticket Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3.5">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-black text-pink-400">
                      {selectedTicket.ticketNo}
                    </span>
                    <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 font-semibold">
                      {selectedTicket.category}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusPillClass(
                        selectedTicket.status
                      )}`}
                    >
                      {selectedTicket.status.replace('_', ' ')}
                    </span>
                  </div>
                  <h4 className="text-sm font-black text-white mt-1.5">{selectedTicket.subject}</h4>
                  <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-3 flex-wrap">
                    <span>
                      User: <strong className="text-slate-200">{selectedTicket.userNickname}</strong> (+91{' '}
                      {selectedTicket.userPhone})
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatIST(selectedTicket.createdAt)}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteTicket(selectedTicket)}
                  className="p-2 rounded-xl text-rose-400 hover:bg-rose-500/15 border border-rose-500/30 cursor-pointer"
                  title="Delete Ticket"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Section 1: User Issue & Uploaded Photo / Video Proof */}
              <div className="space-y-3">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  User Submitted Issue & Proof
                </div>
                <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                  <p className="text-xs text-slate-100 whitespace-pre-wrap leading-relaxed">
                    {selectedTicket.message}
                  </p>
                  {selectedTicket.referenceNo && (
                    <div className="pt-2 border-t border-slate-800 text-[11px] font-mono text-amber-300">
                      Reference / UTR / Order ID: <strong>{selectedTicket.referenceNo}</strong>
                    </div>
                  )}
                </div>

                {selectedTicket.attachments.length > 0 ? (
                  <div className="space-y-2.5">
                    {/* Images */}
                    {selectedTicket.attachments.filter((a) => a.type === 'image').length > 0 && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                        {selectedTicket.attachments
                          .filter((a) => a.type === 'image')
                          .map((att) => (
                            <div
                              key={att.id}
                              className="rounded-xl overflow-hidden bg-slate-900 border border-slate-800 group relative"
                            >
                              <img
                                src={att.url}
                                alt={att.fileName}
                                onClick={() => setLightboxImg(att.url)}
                                className="w-full h-28 object-cover cursor-pointer hover:opacity-90 transition-opacity"
                              />
                              <div className="px-2 py-1.5 flex items-center justify-between text-[10px] text-slate-400">
                                <span className="truncate">{att.fileName}</span>
                                <a
                                  href={att.url}
                                  download={att.fileName}
                                  className="text-teal-400 hover:text-teal-300 shrink-0 ml-1"
                                  title="Download Photo"
                                >
                                  <Download className="w-3 h-3" />
                                </a>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}

                    {/* Videos */}
                    {selectedTicket.attachments
                      .filter((a) => a.type === 'video')
                      .map((att) => (
                        <div
                          key={att.id}
                          className="rounded-xl overflow-hidden bg-black border border-slate-800"
                        >
                          <video
                            src={att.url}
                            controls
                            playsInline
                            className="w-full max-h-72 object-contain"
                          />
                          <div className="px-3 py-2 bg-slate-900 flex items-center justify-between text-[11px] text-slate-300">
                            <span className="flex items-center gap-1.5 truncate">
                              <Video className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                              <span className="truncate">{att.fileName}</span>
                              <span className="text-slate-500">({formatBytes(att.sizeBytes)})</span>
                            </span>
                            <a
                              href={att.url}
                              download={att.fileName}
                              className="text-indigo-400 hover:text-indigo-300 font-bold flex items-center gap-1 shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download</span>
                            </a>
                          </div>
                        </div>
                      ))}
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-500 italic">
                    No photo or video proof attached to this ticket.
                  </div>
                )}
              </div>

              {/* Section 2: Admin User Data Collector */}
              <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/30 border border-indigo-500/30 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Database className="w-4 h-4 text-indigo-400" />
                    <span className="text-xs font-black text-white">
                      User Data Collector (Resolve Investigation)
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      disabled={collectingData}
                      onClick={() => handleCollectUserData(selectedTicket.id)}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${collectingData ? 'animate-spin' : ''}`} />
                      <span>{collectingData ? 'Collecting...' : 'Collect Live User Data'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyUserReport}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 border border-slate-700 cursor-pointer"
                      title="Copy Summary"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJsonReport}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 border border-slate-700 cursor-pointer"
                      title="Download JSON Report"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export</span>
                    </button>
                  </div>
                </div>

                {!collectedData ? (
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span>
                      Click "Collect Live User Data" to fetch the user's wallet balance, KYC status, bank details, transactions, and orders instantly.
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                      <span>Snapshot Collected: {formatIST(Date.parse(collectedData.collectedAt))}</span>
                      <div className="flex items-center gap-1">
                        {(['overview', 'transactions', 'orders'] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setDataSectionTab(tab)}
                            className={`px-2 py-0.5 rounded-md font-bold capitalize cursor-pointer ${
                              dataSectionTab === tab
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {tab === 'transactions'
                              ? `Tx (${collectedData.counts.transactions})`
                              : tab === 'orders'
                              ? `Orders (${collectedData.counts.investmentOrders + collectedData.counts.shopOrders})`
                              : 'Overview'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {dataSectionTab === 'overview' && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px]">
                        {/* Profile */}
                        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                          <div className="text-[10px] font-bold text-indigo-300 flex items-center gap-1">
                            <User className="w-3 h-3" /> Profile Info
                          </div>
                          <div className="text-slate-300">
                            ID: <span className="font-mono text-white">{collectedData.profile.id}</span>
                          </div>
                          <div className="text-slate-300">
                            Name: <strong className="text-white">{collectedData.profile.nickname}</strong>
                          </div>
                          <div className="text-slate-300">
                            Phone: <span className="font-mono text-white">{collectedData.profile.phone}</span>
                          </div>
                          <div className="text-slate-300">
                            Status: <span className="uppercase font-bold text-emerald-400">{collectedData.profile.status}</span> • VIP {collectedData.profile.vipLevel}
                          </div>
                        </div>

                        {/* Wallets */}
                        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                          <div className="text-[10px] font-bold text-emerald-300 flex items-center gap-1">
                            <Wallet className="w-3 h-3" /> Wallet Balances
                          </div>
                          {collectedData.wallets ? (
                            <>
                              <div className="text-slate-300">
                                Recharge: <strong className="font-mono text-white">${collectedData.wallets.rechargeBalance.toFixed(2)}</strong>
                              </div>
                              <div className="text-slate-300">
                                Withdrawal: <strong className="font-mono text-emerald-400">${collectedData.wallets.withdrawalBalance.toFixed(2)}</strong>
                              </div>
                              <div className="text-slate-300">
                                Invested: <strong className="font-mono text-white">${collectedData.wallets.totalInvested.toFixed(2)}</strong>
                              </div>
                              <div className="text-slate-300">
                                Revenue: <strong className="font-mono text-amber-300">${collectedData.wallets.productRevenue.toFixed(2)}</strong>
                              </div>
                            </>
                          ) : (
                            <div className="text-slate-500">Account record not found</div>
                          )}
                        </div>

                        {/* KYC */}
                        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                          <div className="text-[10px] font-bold text-cyan-300 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> KYC Verification
                          </div>
                          <div className="text-slate-300">
                            Status:{' '}
                            <strong
                              className={
                                collectedData.kyc.status === 'APPROVED'
                                  ? 'text-emerald-400'
                                  : collectedData.kyc.status === 'PENDING'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                              }
                            >
                              {collectedData.kyc.status}
                            </strong>
                          </div>
                          {collectedData.kyc.fullName && (
                            <div className="text-slate-300">Aadhaar Name: {collectedData.kyc.fullName}</div>
                          )}
                          {collectedData.kyc.aadhaarMasked && (
                            <div className="text-slate-300 font-mono">Aadhaar: {collectedData.kyc.aadhaarMasked}</div>
                          )}
                        </div>

                        {/* Bank / UPI */}
                        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1">
                          <div className="text-[10px] font-bold text-amber-300 flex items-center gap-1">
                            <Building2 className="w-3 h-3" /> Bank / UPI Details
                          </div>
                          {collectedData.bankDetails ? (
                            <>
                              <div className="text-slate-300 truncate">
                                Holder: {collectedData.bankDetails.accountHolder || '-'}
                              </div>
                              <div className="text-slate-300 font-mono truncate">
                                A/C: {collectedData.bankDetails.accountNumber || '-'}
                              </div>
                              <div className="text-slate-300 font-mono truncate">
                                IFSC: {collectedData.bankDetails.ifscCode || '-'} | UPI: {collectedData.bankDetails.upiId || '-'}
                              </div>
                            </>
                          ) : (
                            <div className="text-slate-500">No bank/UPI saved</div>
                          )}
                        </div>
                      </div>
                    )}

                    {dataSectionTab === 'transactions' && (
                      <div className="max-h-52 overflow-y-auto space-y-1.5 pr-1">
                        {collectedData.recentTransactions.length === 0 ? (
                          <div className="text-xs text-slate-500 p-3 text-center">No transactions found.</div>
                        ) : (
                          collectedData.recentTransactions.map((tx) => (
                            <div
                              key={tx.id}
                              className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-200 truncate">{tx.title || tx.type}</div>
                                <div className="text-[10px] text-slate-400 font-mono truncate">
                                  {tx.referenceNo ? `Ref: ${tx.referenceNo} • ` : ''}
                                  {tx.timestamp}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                <div className="font-mono font-black text-emerald-400">
                                  ${Number(tx.amount).toFixed(2)}
                                </div>
                                <div className="text-[9px] uppercase text-slate-400">{tx.status}</div>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {dataSectionTab === 'orders' && (
                      <div className="max-h-52 overflow-y-auto space-y-2 pr-1 text-[11px]">
                        {collectedData.investmentOrders.length === 0 && collectedData.shopOrders.length === 0 ? (
                          <div className="text-xs text-slate-500 p-3 text-center">No orders found.</div>
                        ) : (
                          <>
                            {collectedData.investmentOrders.map((ord) => (
                              <div
                                key={ord.id}
                                className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-white truncate">[Plan] {ord.productName}</div>
                                  <div className="text-[10px] text-slate-400">
                                    Days: {ord.daysClaimed}/{ord.cycleDays} • {ord.purchaseDate}
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="font-mono font-bold text-teal-400">${ord.price}</div>
                                  <div className="text-[9px] uppercase text-slate-400">{ord.status}</div>
                                </div>
                              </div>
                            ))}
                            {collectedData.shopOrders.map((so) => (
                              <div
                                key={so.id}
                                className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2"
                              >
                                <div className="min-w-0">
                                  <div className="font-bold text-white truncate">
                                    [Shop {so.orderNo}] {so.productName} ×{so.quantity}
                                  </div>
                                  <div className="text-[10px] text-slate-400">
                                    {so.paymentMethod} ({so.paymentStatus})
                                  </div>
                                </div>
                                <div className="text-right shrink-0">
                                  <div className="font-mono font-bold text-amber-400">
                                    ${so.totalAmount.toFixed(2)}
                                  </div>
                                  <div className="text-[9px] uppercase text-slate-400">{so.orderStatus}</div>
                                </div>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Section 3: Resolve Ticket & Send Reply to User */}
              <div className="space-y-3 pt-1 border-t border-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Ticket Resolution & Admin Reply
                  </span>
                  <div className="flex items-center gap-1.5">
                    {(['OPEN', 'IN_REVIEW', 'RESOLVED', 'CLOSED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setEditStatus(st)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                          editStatus === st
                            ? statusPillClass(st)
                            : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-300 mb-1">
                    Reply to User (Visible to the user in Help Desk)
                  </label>
                  <textarea
                    rows={3}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a clear resolution message for the user (e.g. Your UTR has been verified and the balance has been credited)..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">
                    Private Admin Investigation Note (Admins Only)
                  </label>
                  <input
                    type="text"
                    value={internalNote}
                    onChange={(e) => setInternalNote(e.target.value)}
                    placeholder="Optional internal note for admin tracking..."
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveTicketUpdate()}
                    className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold border border-slate-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{saving ? 'Saving...' : 'Save Update'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveTicketUpdate('RESOLVED')}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Mark Resolved & Reply</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Photo Preview Lightbox */}
      {lightboxImg && (
        <div
          onClick={() => setLightboxImg(null)}
          className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <div className="absolute top-4 right-4 flex items-center gap-2">
            <a
              href={lightboxImg}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
              title="Open Original"
            >
              <ExternalLink className="w-5 h-5" />
            </a>
            <button
              type="button"
              onClick={() => setLightboxImg(null)}
              className="p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <img
            src={lightboxImg}
            alt="Full proof preview"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
