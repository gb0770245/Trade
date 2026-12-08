import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Send,
  Headphones,
  User as UserIcon,
  CheckCheck,
  ExternalLink,
  Image as ImageIcon,
  Video,
  Upload,
  Trash2,
  Clock,
  CheckCircle2,
  FileText,
  RefreshCw,
  AlertCircle,
  MessageSquare,
} from 'lucide-react';
import { useApp, normalizeRedirectUrl } from '../context/AppContext';

interface UserTicketAttachment {
  id: string;
  type: 'image' | 'video';
  url: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}

interface UserSupportTicket {
  id: string;
  ticketNo: string;
  category: string;
  subject: string;
  message: string;
  referenceNo: string;
  attachments: UserTicketAttachment[];
  status: 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';
  adminReply: string;
  createdAt: number;
  updatedAt: number;
  resolvedAt: number;
}

const ISSUE_CATEGORIES = [
  'Recharge / Deposit Issue',
  'Withdrawal Issue',
  'P2P Transfer Issue',
  'KYC Verification Issue',
  'Shop Order Issue',
  'Gift Code / Bonus Issue',
  'Account / Other Issue',
];

const CATEGORY_REFERENCE_CONFIG: Record<string, { label: string; placeholder: string }> = {
  'Recharge / Deposit Issue': {
    label: 'UTR / Payment Reference No (Optional)',
    placeholder: 'e.g. 12-digit UTR number (412345678901)',
  },
  'Withdrawal Issue': {
    label: 'Withdrawal Reference / Transaction ID (Optional)',
    placeholder: 'e.g. Withdrawal Transaction ID',
  },
  'P2P Transfer Issue': {
    label: 'P2P Transfer Reference ID (Optional)',
    placeholder: 'e.g. P2P Transfer Reference ID',
  },
  'Shop Order Issue': {
    label: 'Order ID (Optional)',
    placeholder: 'e.g. Shop Order #12345',
  },
};

const CATEGORY_SUBJECT_PLACEHOLDER: Record<string, string> = {
  'Recharge / Deposit Issue': 'e.g. Deposit payment deducted but balance not credited',
  'Withdrawal Issue': 'e.g. Withdrawal pending or not received in bank',
  'P2P Transfer Issue': 'e.g. P2P transfer amount not credited to recipient',
  'KYC Verification Issue': 'e.g. Aadhaar KYC verification pending or rejected',
  'Shop Order Issue': 'e.g. Order delivery delay or item issue',
  'Gift Code / Bonus Issue': 'e.g. Gift code not working or bonus not credited',
  'Account / Other Issue': 'e.g. Account login, security, or general support request',
};

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDateTimeIST(ms: number): string {
  if (!ms) return '';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

export const CustomerSupportChat: React.FC = () => {
  const {
    user,
    supportMessages,
    sendSupportMessage,
    isSupportTyping,
    closeModal,
    openModal,
    showToast,
    theme,
    platformSettings,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'new' | 'tickets' | 'chat'>('new');
  const [category, setCategory] = useState(ISSUE_CATEGORIES[0]);
  const [subject, setSubject] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [message, setMessage] = useState('');
  const [attachments, setAttachments] = useState<UserTicketAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [tickets, setTickets] = useState<UserSupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const [inputText, setInputText] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  const activeHelpLinks = (platformSettings?.helpCenterLinks || []).filter(
    (l) => l.isActive !== false && l.url && l.url.trim()
  );
  const directHelpUrl = normalizeRedirectUrl(platformSettings?.helpCenterUrl);

  const quickQuestions = [
    'How do I add money via PhonePe/UPI?',
    'What is the minimum withdrawal amount?',
    'How do I upgrade to VIP 1?',
    'Explain the referral commission rates',
  ];

  const loadMyTickets = useCallback(async () => {
    if (!user?.id && !user?.phone) {
      setTickets([]);
      return;
    }
    setLoadingTickets(true);
    try {
      const qs = new URLSearchParams();
      if (user?.id) qs.set('userId', user.id);
      if (user?.phone) qs.set('phone', user.phone);
      const res = await fetch(`/api/support/tickets?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success && Array.isArray(data.tickets)) {
        setTickets(data.tickets);
      }
    } catch {}
    setLoadingTickets(false);
  }, [user?.id, user?.phone]);

  useEffect(() => {
    loadMyTickets();
  }, [loadMyTickets]);

  const readFileAsDataUrl = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file'));
      reader.readAsDataURL(file);
    });

  const handleFileUpload = async (files: FileList | null, expectedKind: 'image' | 'video') => {
    if (!files || files.length === 0) return;
    if (!user) {
      showToast('Please login first to upload photo or video proof.', 'error');
      openModal('auth');
      return;
    }
    const remainingSlots = 5 - attachments.length;
    if (remainingSlots <= 0) {
      showToast('Maximum 5 photo/video attachments allowed per ticket.', 'error');
      return;
    }

    const filesToUpload = Array.from(files).slice(0, remainingSlots);
    setIsUploading(true);
    try {
      for (const file of filesToUpload) {
        const isVideo = file.type.startsWith('video/');
        const isImage = file.type.startsWith('image/');
        if (expectedKind === 'image' && !isImage) {
          showToast(`"${file.name}" is not a valid image (please use JPG, PNG, WEBP, or GIF).`, 'error');
          continue;
        }
        if (expectedKind === 'video' && !isVideo) {
          showToast(`"${file.name}" is not a valid video (please use MP4, WEBM, or MOV).`, 'error');
          continue;
        }
        const maxBytes = isVideo ? 25 * 1024 * 1024 : 8 * 1024 * 1024;
        if (file.size > maxBytes) {
          showToast(
            `${isVideo ? 'Video' : 'Photo'} "${file.name}" is too large (Max ${isVideo ? '25MB' : '8MB'}).`,
            'error'
          );
          continue;
        }

        const dataBase64 = await readFileAsDataUrl(file);
        const res = await fetch('/api/support/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            phone: user.phone,
            mimeType: file.type,
            fileName: file.name,
            dataBase64,
          }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.success || !data.attachment) {
          showToast(data?.error || `Failed to upload ${file.name}`, 'error');
          continue;
        }
        setAttachments((prev) => [...prev, data.attachment as UserTicketAttachment]);
      }
    } catch {
      showToast('Upload failed. Please check your connection and try again.', 'error');
    } finally {
      setIsUploading(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
      if (videoInputRef.current) videoInputRef.current.value = '';
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      openModal('auth');
      return;
    }
    if (subject.trim().length < 2) {
      showToast('Please enter an issue title / subject.', 'error');
      return;
    }
    if (message.trim().length < 5) {
      showToast('Please describe your issue clearly (at least 5 characters).', 'error');
      return;
    }

    const activeRefConfig = CATEGORY_REFERENCE_CONFIG[category];
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          phone: user.phone,
          nickname: user.nickname,
          category,
          subject: subject.trim(),
          message: message.trim(),
          referenceNo: activeRefConfig ? referenceNo.trim() : '',
          attachments,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Could not submit Help Desk ticket.', 'error');
        return;
      }

      showToast(
        `Help Desk Ticket ${data.ticket?.ticketNo || ''} submitted! Our support team will review and reply shortly.`,
        'success'
      );
      setSubject('');
      setReferenceNo('');
      setMessage('');
      setAttachments([]);
      await loadMyTickets();
      setActiveTab('tickets');
    } catch {
      showToast('Network error while submitting ticket. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    sendSupportMessage(inputText);
    setInputText('');
  };

  const isDarkTheme = theme === 'obsidian-gold' || theme === 'cyber-hydrogen';

  const statusBadge = (status: UserSupportTicket['status']) => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'IN_REVIEW':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'CLOSED':
        return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700';
      default:
        return 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800';
    }
  };

  const statusLabel = (status: UserSupportTicket['status']) => {
    if (status === 'IN_REVIEW') return 'In Review';
    if (status === 'RESOLVED') return 'Resolved';
    if (status === 'CLOSED') return 'Closed';
    return 'Open';
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div
        className={`w-full max-w-md h-[90vh] max-h-[680px] rounded-3xl p-4 sm:p-5 relative overflow-hidden transition-all shadow-2xl flex flex-col ${
          theme === 'obsidian-gold'
            ? 'bg-slate-900 border border-amber-500/30 text-slate-100'
            : theme === 'cyber-hydrogen'
            ? 'bg-slate-900 border border-cyan-500/30 text-slate-100'
            : 'bg-white border border-slate-100 text-slate-800'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black tracking-tight leading-tight">
                Help Desk & Support Center
              </h3>
              <p className="text-[11px] text-slate-400">
                Upload photo/video proof & track admin resolution
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeModal}
            className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1.5 py-2.5 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'new'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Submit Issue</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('tickets');
              loadMyTickets();
            }}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'tickets'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>My Tickets</span>
            {tickets.length > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[9px] font-black ${
                  activeTab === 'tickets'
                    ? 'bg-white/20 text-white'
                    : 'bg-teal-600/15 text-teal-700 dark:text-teal-300'
                }`}
              >
                {tickets.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('chat')}
            className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-teal-700 text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>Quick Help</span>
          </button>
        </div>

        {/* Direct Help Center Links configured by Admin (if any) */}
        {(directHelpUrl || activeHelpLinks.length > 0) && (
          <div className="py-2 border-b border-slate-100 dark:border-slate-800/80 flex items-center gap-2 overflow-x-auto scrollbar-none shrink-0">
            {directHelpUrl && (
              <a
                href={directHelpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <span>Official Help Link</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {activeHelpLinks.map((link) => {
              const href = normalizeRedirectUrl(link.url);
              if (!href || href === directHelpUrl) return null;
              return (
                <a
                  key={link.id}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <span>{link.title || 'Help Link'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              );
            })}
          </div>
        )}

        {/* TAB 1: SUBMIT ISSUE WITH PHOTO / VIDEO UPLOAD */}
        {activeTab === 'new' && (
          <div className="flex-1 overflow-y-auto py-3 pr-0.5 space-y-3">
            {!user ? (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center space-y-3 mt-4">
                <AlertCircle className="w-9 h-9 text-amber-500 mx-auto" />
                <p className="text-xs font-bold">
                  Please log in first to submit an issue and upload photo or video proof.
                </p>
                <button
                  type="button"
                  onClick={() => openModal('auth')}
                  className="px-5 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Login / Register
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitTicket} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-bold mb-1 opacity-80">
                    Issue Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setCategory(nextCat);
                      if (!CATEGORY_REFERENCE_CONFIG[nextCat]) {
                        setReferenceNo('');
                      }
                    }}
                    className={`w-full px-3 py-2.5 rounded-xl text-xs font-semibold border outline-none focus:border-teal-500 ${
                      isDarkTheme
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-slate-50 border-slate-200 text-slate-900'
                    }`}
                  >
                    {ISSUE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold mb-1 opacity-80">
                    Issue Title / Subject *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={140}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={
                      CATEGORY_SUBJECT_PLACEHOLDER[category] ||
                      'Briefly summarize your issue'
                    }
                    className={`w-full px-3 py-2.5 rounded-xl text-xs border outline-none focus:border-teal-500 ${
                      isDarkTheme
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                </div>

                {CATEGORY_REFERENCE_CONFIG[category] && (
                  <div>
                    <label className="block text-[11px] font-bold mb-1 opacity-80">
                      {CATEGORY_REFERENCE_CONFIG[category].label}
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={referenceNo}
                      onChange={(e) => setReferenceNo(e.target.value)}
                      placeholder={CATEGORY_REFERENCE_CONFIG[category].placeholder}
                      className={`w-full px-3 py-2.5 rounded-xl text-xs font-mono border outline-none focus:border-teal-500 ${
                        isDarkTheme
                          ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                          : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                      }`}
                    />
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold mb-1 opacity-80">
                    Issue Details *
                  </label>
                  <textarea
                    required
                    rows={3}
                    maxLength={2000}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your issue in detail so our support team can review your account data and resolve it quickly..."
                    className={`w-full px-3 py-2.5 rounded-xl text-xs border outline-none resize-none focus:border-teal-500 ${
                      isDarkTheme
                        ? 'bg-slate-800 border-slate-700 text-white placeholder-slate-500'
                        : 'bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400'
                    }`}
                  />
                </div>

                {/* Photo & Video Upload Section */}
                <div
                  className={`p-3 rounded-2xl border space-y-2.5 ${
                    isDarkTheme
                      ? 'bg-slate-800/50 border-slate-700'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold">
                      Upload Photo / Video Proof ({attachments.length}/5)
                    </span>
                    <span className="text-[10px] text-slate-400">
                      Photo ≤8MB • Video ≤25MB
                    </span>
                  </div>

                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files, 'image')}
                  />
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files, 'video')}
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isUploading || attachments.length >= 5}
                      onClick={() => photoInputRef.current?.click()}
                      className="py-2.5 px-3 rounded-xl border border-teal-500/40 bg-teal-500/10 hover:bg-teal-500/20 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <ImageIcon className="w-4 h-4" />
                      <span>Upload Photo</span>
                    </button>

                    <button
                      type="button"
                      disabled={isUploading || attachments.length >= 5}
                      onClick={() => videoInputRef.current?.click()}
                      className="py-2.5 px-3 rounded-xl border border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                      <span>Upload Video</span>
                    </button>
                  </div>

                  {isUploading && (
                    <div className="text-[11px] text-teal-600 dark:text-teal-400 font-semibold flex items-center gap-1.5">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Uploading proof file... please wait</span>
                    </div>
                  )}

                  {attachments.length > 0 && (
                    <div className="space-y-2 pt-1">
                      {attachments.map((att) => (
                        <div
                          key={att.id}
                          className={`p-2 rounded-xl border flex items-center gap-2.5 ${
                            isDarkTheme
                              ? 'bg-slate-900 border-slate-700'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          {att.type === 'image' ? (
                            <img
                              src={att.url}
                              alt={att.fileName}
                              onClick={() => setLightboxImage(att.url)}
                              className="w-12 h-12 rounded-lg object-cover border border-slate-200 dark:border-slate-700 cursor-pointer shrink-0"
                            />
                          ) : (
                            <video
                              src={att.url}
                              className="w-14 h-12 rounded-lg object-cover bg-black shrink-0"
                              muted
                              playsInline
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] font-bold truncate">{att.fileName}</div>
                            <div className="text-[10px] text-slate-400 uppercase">
                              {att.type} • {formatBytes(att.sizeBytes)}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setAttachments((prev) => prev.filter((item) => item.id !== att.id))
                            }
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer shrink-0"
                            title="Remove attachment"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || isUploading}
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-black shadow-md active:scale-[0.99] transition-all disabled:opacity-50 cursor-pointer flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>{isSubmitting ? 'Submitting Ticket...' : 'Submit Issue to Help Desk'}</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 2: MY SUBMITTED TICKETS & ADMIN REPLIES */}
        {activeTab === 'tickets' && (
          <div className="flex-1 overflow-y-auto py-3 pr-0.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold opacity-80">
                Your Help Desk Tickets ({tickets.length})
              </span>
              <button
                type="button"
                onClick={loadMyTickets}
                className="text-[11px] font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${loadingTickets ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {loadingTickets && tickets.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading your tickets...</div>
            ) : tickets.length === 0 ? (
              <div className="py-10 text-center space-y-2.5 rounded-2xl border border-dashed border-slate-200 dark:border-slate-700 p-4">
                <FileText className="w-8 h-8 text-slate-400 mx-auto" />
                <p className="text-xs font-bold">No Help Desk tickets submitted yet.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('new')}
                  className="px-4 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold cursor-pointer"
                >
                  Submit New Issue
                </button>
              </div>
            ) : (
              tickets.map((tkt) => (
                <div
                  key={tkt.id}
                  className={`p-3.5 rounded-2xl border space-y-2.5 ${
                    isDarkTheme
                      ? 'bg-slate-800/60 border-slate-700'
                      : 'bg-slate-50 border-slate-200/90'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-mono font-black text-teal-600 dark:text-teal-400">
                          {tkt.ticketNo}
                        </span>
                        <span className="text-[10px] text-slate-400">• {tkt.category}</span>
                      </div>
                      <h4 className="text-xs font-bold mt-0.5 leading-snug">{tkt.subject}</h4>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${statusBadge(
                        tkt.status
                      )}`}
                    >
                      {statusLabel(tkt.status)}
                    </span>
                  </div>

                  <p className="text-[11px] opacity-85 whitespace-pre-wrap leading-relaxed">
                    {tkt.message}
                  </p>

                  {tkt.referenceNo && (
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                      Ref / UTR: <strong>{tkt.referenceNo}</strong>
                    </div>
                  )}

                  {tkt.attachments && tkt.attachments.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="flex flex-wrap gap-2">
                        {tkt.attachments
                          .filter((a) => a.type === 'image')
                          .map((att) => (
                            <img
                              key={att.id}
                              src={att.url}
                              alt={att.fileName}
                              onClick={() => setLightboxImage(att.url)}
                              className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 cursor-pointer"
                            />
                          ))}
                      </div>
                      {tkt.attachments
                        .filter((a) => a.type === 'video')
                        .map((att) => (
                          <div key={att.id} className="rounded-xl overflow-hidden bg-black border border-slate-700">
                            <video
                              src={att.url}
                              controls
                              playsInline
                              className="w-full max-h-44 object-contain"
                            />
                          </div>
                        ))}
                    </div>
                  )}

                  {tkt.adminReply && (
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 space-y-1">
                      <div className="text-[10px] font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Admin Support Reply:</span>
                      </div>
                      <p className="text-[11px] text-emerald-900 dark:text-emerald-100 whitespace-pre-wrap leading-relaxed">
                        {tkt.adminReply}
                      </p>
                    </div>
                  )}

                  <div className="text-[10px] text-slate-400 flex items-center gap-1 pt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>Submitted {formatDateTimeIST(tkt.createdAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 3: QUICK HELP CHAT */}
        {activeTab === 'chat' && (
          <>
            <div className="py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0 border-b border-slate-100 dark:border-slate-800/80">
              {quickQuestions.map((q, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => sendSupportMessage(q)}
                  className="text-[10px] whitespace-nowrap px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-teal-50 dark:hover:bg-teal-950/60 hover:text-teal-700 dark:hover:text-teal-300 border border-slate-200/60 dark:border-slate-700 transition-colors shrink-0 cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 py-3 pr-1 text-xs">
              {supportMessages.map((msg) => {
                const isUser = msg.sender === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-start gap-2 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                  >
                    {isUser ? (
                      <div className="w-7 h-7 rounded-full flex items-center justify-center text-xs shrink-0 bg-teal-700 text-white">
                        <UserIcon className="w-3.5 h-3.5" />
                      </div>
                    ) : (
                      <img
                        src="/logo.png"
                        alt="Nexa AI"
                        className="w-7 h-7 rounded-full object-cover shrink-0 shadow-xs ring-1 ring-amber-400/50"
                      />
                    )}
                    <div
                      className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 shadow-sm leading-relaxed ${
                        isUser
                          ? 'bg-teal-700 text-white rounded-tr-none'
                          : 'bg-slate-100 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 rounded-tl-none border border-slate-200/60 dark:border-slate-700/60'
                      }`}
                    >
                      <p>{msg.text}</p>
                      <div
                        className={`text-[9px] mt-1 flex items-center justify-end gap-1 ${
                          isUser ? 'text-teal-200' : 'text-slate-400'
                        }`}
                      >
                        <span>{msg.timestamp}</span>
                        {isUser && <CheckCheck className="w-3 h-3" />}
                      </div>
                    </div>
                  </div>
                );
              })}

              {isSupportTyping && (
                <div className="flex items-center gap-2">
                  <img
                    src="/logo.png"
                    alt="Nexa AI"
                    className="w-7 h-7 rounded-full object-cover shrink-0 shadow-xs ring-1 ring-amber-400/50"
                  />
                  <div className="bg-slate-100 dark:bg-slate-800 rounded-2xl px-3 py-2 text-slate-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-100" />
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400 animate-bounce delay-200" />
                  </div>
                </div>
              )}
            </div>

            <form onSubmit={handleSendChat} className="pt-2 border-t border-slate-100 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-1.5 pl-3 focus-within:border-teal-500">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Ask about deposits, VIP, or withdrawals..."
                  className="w-full text-xs outline-none bg-transparent text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={!inputText.trim()}
                  className="p-2.5 rounded-xl bg-teal-700 text-white hover:bg-teal-800 transition-colors disabled:opacity-40 shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </form>
          </>
        )}
      </div>

      {/* Fullscreen Photo Preview Lightbox */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxImage}
            alt="Proof preview"
            className="max-w-full max-h-[88vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}
    </div>
  );
};
