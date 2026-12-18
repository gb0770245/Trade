import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import {
  Users,
  ArrowDownToLine,
  ArrowUpFromLine,
  Layers,
  Settings,
  Bell,
  Ticket,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Edit,
  Shield,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Plus,
  Trash2,
  DollarSign,
  TrendingUp,
  Lock,
  Unlock,
  KeyRound,
  ExternalLink,
  ChevronRight,
  Sliders,
  Power,
  CreditCard,
  QrCode,
  Building,
  Building2,
  Save,
  Check,
  X,
  Eye,
  LogOut,
  Smartphone,
  Copy,
  Sparkles,
  Coins,
  Flame,
  Gift,
  Percent,
  ShoppingBag,
  Truck,
  Image as ImageIcon,
  MessageSquare,
  Send,
  Clock,
  AlertCircle,
  FileText,
  EyeOff,
  Upload,
  Trophy,
  Download,
  UserCheck,
  Link as LinkIcon,
  HelpCircle,
  Play,
  Pause,
  RotateCcw,
  Database,
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownLeft,
  ArrowRight,
  MonitorSmartphone,
  Video,
  Loader2,
  MapPin,
  Navigation,
  Camera,
} from 'lucide-react';
import { useApp, normalizeRedirectUrl, deduplicateTransactions } from '../context/AppContext';

const isCustomAvatarImage = (avatar?: string): boolean =>
  typeof avatar === 'string' &&
  /^data:image\/(jpeg|jpg|png|webp);base64,/.test(avatar);

const compressAdminAvatarFile = (file: File): Promise<string> =>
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

const triggerDataUrlDownload = async (dataUrl: string, baseFileName: string) => {
  const safeBase = baseFileName.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'photo';
  const extMatch = dataUrl.match(/^data:image\/(png|webp|jpeg|jpg);base64,/i);
  const rawExt = (extMatch?.[1] || 'jpg').toLowerCase();
  const ext = rawExt === 'jpeg' ? 'jpg' : rawExt;
  const filename = `${safeBase}.${ext}`;

  try {
    const resp = await fetch(dataUrl);
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};
import { dbService, formatTransactionTimeIST, formatISTDateTime } from '../services/dbService';
import { User, Transaction, InvestmentProduct, InvestmentOrder, NoticeItem, NoticeMediaAttachment, CustomPromoCode, PlatformSettings, SpinPrizeConfig, OtpLogItem, HelpCenterLinkItem, AdminSessionInfo, AdminTabKey } from '../types';
import { getOrderClaimStatus, formatCountdown, formatCountdownHuman } from '../utils/dividendUtils';
import { evaluateFlashSaleStatus } from '../utils/productPurchaseRules';
import { formatRealTimeNoticeDate, formatLiveClock, getNoticeMediaList } from '../utils/noticeTime';
const AdminBannerManager = lazy(() =>
  import('./AdminBannerManager').then((m) => ({ default: m.AdminBannerManager }))
);
const AdminAdMobManager = lazy(() =>
  import('./AdminAdMobManager').then((m) => ({ default: m.AdminAdMobManager }))
);
const AdminJaduPeManager = lazy(() =>
  import('./AdminJaduPeManager').then((m) => ({ default: m.AdminJaduPeManager }))
);
const AdminShopManager = lazy(() =>
  import('./AdminShopManager').then((m) => ({ default: m.AdminShopManager }))
);
const AdminKycManager = lazy(() =>
  import('./AdminKycManager').then((m) => ({ default: m.AdminKycManager }))
);
const AdminHelpDeskManager = lazy(() =>
  import('./AdminHelpDeskManager').then((m) => ({ default: m.AdminHelpDeskManager }))
);
const AdminFraudDetector = lazy(() =>
  import('./AdminFraudDetector').then((m) => ({ default: m.AdminFraudDetector }))
);
const AdminSubAdminsManager = lazy(() =>
  import('./AdminSubAdminsManager').then((m) => ({ default: m.AdminSubAdminsManager }))
);
const AdminNotificationCenter = lazy(() =>
  import('./AdminNotificationCenter').then((m) => ({ default: m.AdminNotificationCenter }))
);

const AdminSubTabFallback: React.FC = () => (
  <div className="p-8 rounded-2xl bg-slate-900/70 border border-slate-800 flex items-center justify-center gap-2.5 text-xs text-slate-400">
    <div className="w-4 h-4 rounded-full border-2 border-emerald-500/30 border-t-emerald-400 animate-spin" />
    <span>Loading module...</span>
  </div>
);

function toDateTimeLocalValue(ms?: number | null): string {
  if (!ms || !Number.isFinite(ms) || ms <= 0) return '';
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromDateTimeLocalValue(val: string): number | null {
  const clean = String(val || '').trim();
  if (!clean) return null;
  const parsed = new Date(clean).getTime();
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export const AdminPanel: React.FC<{ portalMode?: 'admin' | 'agent' }> = ({ portalMode = 'admin' }) => {
  const isAgentPortal = portalMode === 'agent';
  const {
    adminUsers,
    loadAdminUsers,
    adminCreateUser,
    adminUpdateUser,
    adminDeleteUser,
    adminTransactions,
    loadAdminTransactions,
    adminApproveRecharge,
    adminRejectRecharge,
    adminApproveWithdrawal,
    adminRejectWithdrawal,
    adminManualBalanceAdjust,
    adminOrders,
    loadAdminOrders,
    adminApproveOrder,
    adminPauseOrder,
    adminResumeOrder,
    adminCancelOrder,
    adminPayoutOrderDividend,
    adminResetOrderTimer,
    adminUpdateOrder,
    adminDeleteOrder,
    products,
    addProduct,
    updateProduct,
    deleteProduct,
    platformSettings,
    updatePlatformSettings,
    notices,
    addNotice,
    deleteNotice,
    promoCodes,
    addPromoCode,
    deletePromoCode,
    adminGrantExtraSpins,
    updateSpinPrizes,
    setIsAdminView,
    showToast,
    theme,
    openModal,
    ecommerceOrders,
  } = useApp();

  const initialTrackParam =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('trackUser')?.trim() || null
      : null;

  const [activeTab, setActiveTab] = useState<AdminTabKey>(initialTrackParam ? 'antifraud' : 'users');
  const [trackUserIdForMap, setTrackUserIdForMap] = useState<string | null>(initialTrackParam);
  const [userLiveLocations, setUserLiveLocations] = useState<
    Record<
      string,
      {
        userId: string;
        phone: string;
        isOnline: boolean;
        presenceStatus: string;
        latitude: number | null;
        longitude: number | null;
        locationAccuracy: number | null;
        locationAddress: string;
        locationPermission: string;
        locationUpdatedAt: number;
        hasLiveLocation: boolean;
        googleMapsUrl: string;
        liveTrackPath: string;
      }
    >
  >({});

  // User Investment Orders Management States
  const [orderSearchQuery, setOrderSearchQuery] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'active' | 'paused' | 'completed' | 'cancelled' | 'pending_approval'>('all');
  const [selectedOrderForEdit, setSelectedOrderForEdit] = useState<InvestmentOrder | null>(null);
  const [selectedOrderForCancel, setSelectedOrderForCancel] = useState<InvestmentOrder | null>(null);
  const [cancelRefundAmount, setCancelRefundAmount] = useState<number>(0);
  const [cancelRefundWallet, setCancelRefundWallet] = useState<'rechargeBalance' | 'withdrawalBalance'>('rechargeBalance');
  const [cancelReason, setCancelReason] = useState<string>('Contract cancelled by administrator & refunded');
  const [orderEditForm, setOrderEditForm] = useState<{
    dailyEarnings: number;
    totalRevenue: number;
    cycleDays: number;
    daysElapsed: number;
    status: InvestmentOrder['status'];
  }>({
    dailyEarnings: 0,
    totalRevenue: 0,
    cycleDays: 30,
    daysElapsed: 0,
    status: 'active',
  });
  // Mandatory Portal-Isolated Auth State (Token held in React memory; HttpOnly cookie persists session across refresh with 5-min idle timeout)
  const ADMIN_IDLE_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState<boolean>(false);
  const [orderLiveNow, setOrderLiveNow] = useState(Date.now());
  useEffect(() => {
    if (!isAdminAuthenticated || activeTab !== 'orders') return;
    setOrderLiveNow(Date.now());
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        setOrderLiveNow(Date.now());
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [isAdminAuthenticated, activeTab]);
  const [isCheckingSession, setIsCheckingSession] = useState<boolean>(true);
  const [adminAuthToken, setAdminAuthToken] = useState<string | null>(null);
  const [adminSession, setAdminSession] = useState<AdminSessionInfo | null>(null);
  const lastActivityRef = React.useRef<number>(Date.now());
  const lastHeartbeatRef = React.useRef<number>(Date.now());
  const adminTokenRef = React.useRef<string | null>(null);
  const [masterAuthStatus, setMasterAuthStatus] = useState<{
    loaded: boolean;
    initialized: boolean;
    envManaged: boolean;
  }>({ loaded: false, initialized: true, envManaged: false });
  const [adminUsernameInput, setAdminUsernameInput] = useState('');
  const [adminPinInput, setAdminPinInput] = useState('');
  const [adminConfirmPassInput, setAdminConfirmPassInput] = useState('');
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminAuthError, setAdminAuthError] = useState('');
  const [isVerifyingAuth, setIsVerifyingAuth] = useState(false);

  // Master Admin Username & Password Change Form States (Settings Tab)
  const [credCurrentPassword, setCredCurrentPassword] = useState('');
  const [credNewUsername, setCredNewUsername] = useState('');
  const [credNewPassword, setCredNewPassword] = useState('');
  const [credConfirmPassword, setCredConfirmPassword] = useState('');
  const [isUpdatingCreds, setIsUpdatingCreds] = useState(false);

  useEffect(() => {
    adminTokenRef.current = adminAuthToken;
  }, [adminAuthToken]);

  const performAdminLogout = React.useCallback(
    async (reason: 'manual' | 'inactivity' = 'manual') => {
      const currentToken = adminTokenRef.current;
      const portal = isAgentPortal ? 'agent' : 'admin';
      try {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(currentToken ? { Authorization: `Bearer ${currentToken}` } : {}),
          },
          body: JSON.stringify({ portal }),
        });
      } catch {
        // Best-effort server revocation
      }

      if (typeof window !== 'undefined') {
        sessionStorage.removeItem('nexa_admin_authenticated');
        localStorage.removeItem('nexa_admin_authenticated');
      }
      adminTokenRef.current = null;
      setAdminAuthToken(null);
      setAdminSession(null);
      setIsAdminAuthenticated(false);
      setAdminPinInput('');

      if (reason === 'inactivity') {
        const msg = '5 minutes tak koi activity nahi hui, isliye security ke liye aapko automatically logout kar diya gaya hai.';
        setAdminAuthError(msg);
        showToast('Session expired after 5 minutes of inactivity', 'error');
      } else {
        setAdminAuthError('');
        showToast(isAgentPortal ? 'Agent session locked' : 'Admin Console locked successfully', 'info');
      }
    },
    [isAgentPortal, showToast]
  );

  // Restore active session across page refresh via server-verified HttpOnly cookie (portal-isolated)
  useEffect(() => {
    let cancelled = false;
    const portal = isAgentPortal ? 'agent' : 'admin';

    setIsCheckingSession(true);
    setAdminAuthToken(null);
    setAdminSession(null);
    setIsAdminAuthenticated(false);
    setAdminUsernameInput('');
    setAdminPinInput('');
    setAdminConfirmPassInput('');
    setAdminAuthError('');

    fetch(`/api/admin/auth/session?portal=${portal}&t=${Date.now()}`, {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    })
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (cancelled) return;
        if (isAgentPortal) {
          setMasterAuthStatus({ loaded: true, initialized: true, envManaged: false });
        } else if (data && typeof data.initialized === 'boolean') {
          setMasterAuthStatus({
            loaded: true,
            initialized: Boolean(data.initialized),
            envManaged: Boolean(data.envManaged),
          });
        } else {
          setMasterAuthStatus({ loaded: true, initialized: true, envManaged: false });
        }

        if (res.ok && data?.success && data?.token && data?.session) {
          const sessionObj = data.session as AdminSessionInfo;
          const now = Date.now();
          lastActivityRef.current = now;
          lastHeartbeatRef.current = now;
          adminTokenRef.current = String(data.token);
          setAdminAuthToken(String(data.token));
          setAdminSession(sessionObj);
          if (sessionObj.isMaster) {
            setCredNewUsername(sessionObj.username);
          }
          setIsAdminAuthenticated(true);
          if (!sessionObj.isMaster && !sessionObj.permissions.includes(activeTab)) {
            const firstAllowed = sessionObj.permissions[0];
            if (firstAllowed) setActiveTab(firstAllowed);
          }
        } else if (data?.idleExpired) {
          setAdminAuthError('5 minutes tak koi activity nahi hui, isliye aapka session expire ho gaya hai. Dobara login karein.');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setMasterAuthStatus({ loaded: true, initialized: true, envManaged: false });
        }
      })
      .finally(() => {
        if (!cancelled) setIsCheckingSession(false);
      });

    return () => {
      cancelled = true;
    };
  }, [portalMode]);

  // 5-Minute Inactivity Auto-Logout & Activity-Driven Sliding Heartbeat
  useEffect(() => {
    if (!isAdminAuthenticated) return;

    const nowInit = Date.now();
    lastActivityRef.current = nowInit;
    lastHeartbeatRef.current = nowInit;
    let heartbeatInFlight = false;
    let loggedOut = false;

    const sendHeartbeatIfNeeded = async () => {
      if (loggedOut || heartbeatInFlight) return;
      const now = Date.now();
      const idleMs = now - lastActivityRef.current;
      if (idleMs >= ADMIN_IDLE_TIMEOUT_MS) {
        loggedOut = true;
        await performAdminLogout('inactivity');
        return;
      }
      // Only extend server cookie/token if real user activity happened since last heartbeat
      if (lastActivityRef.current > lastHeartbeatRef.current && now - lastHeartbeatRef.current >= 45_000) {
        heartbeatInFlight = true;
        try {
          const res = await fetch('/api/admin/auth/heartbeat', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              ...(adminTokenRef.current ? { Authorization: `Bearer ${adminTokenRef.current}` } : {}),
            },
            body: JSON.stringify({ portal: isAgentPortal ? 'agent' : 'admin' }),
          });
          const data = await res.json().catch(() => null);
          if (res.ok && data?.success && data?.token) {
            lastHeartbeatRef.current = Date.now();
            adminTokenRef.current = String(data.token);
            setAdminAuthToken(String(data.token));
          } else if (res.status === 401) {
            loggedOut = true;
            await performAdminLogout('inactivity');
          }
        } catch {
          // Transient error; next interval will retry
        } finally {
          heartbeatInFlight = false;
        }
      }
    };

    const markUserActivity = () => {
      if (loggedOut) return;
      const now = Date.now();
      if (now - lastActivityRef.current >= ADMIN_IDLE_TIMEOUT_MS) {
        loggedOut = true;
        void performAdminLogout('inactivity');
        return;
      }
      lastActivityRef.current = now;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastActivityRef.current >= ADMIN_IDLE_TIMEOUT_MS) {
          loggedOut = true;
          void performAdminLogout('inactivity');
        } else {
          void sendHeartbeatIfNeeded();
        }
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
      'click',
      'pointerdown',
    ];
    activityEvents.forEach((evt) => window.addEventListener(evt, markUserActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const idleCheckTimer = window.setInterval(() => {
      void sendHeartbeatIfNeeded();
    }, 5_000);

    return () => {
      activityEvents.forEach((evt) => window.removeEventListener(evt, markUserActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.clearInterval(idleCheckTimer);
    };
  }, [isAdminAuthenticated, isAgentPortal, performAdminLogout]);

  // masterAuthStatus is hydrated directly from the single /api/admin/auth/session call above

  // Keep Settings username field prefilled with current Master Admin username
  useEffect(() => {
    if (adminSession?.isMaster && adminSession.username && !credNewUsername) {
      setCredNewUsername(adminSession.username);
    }
  }, [adminSession?.isMaster, adminSession?.username]);

  const canAccessTab = (tab: AdminTabKey): boolean => {
    if (!adminSession) return !isAgentPortal;
    if (adminSession.isMaster) return true;
    if (tab === 'subadmins') return false;
    return adminSession.permissions.includes(tab);
  };

  const handleMasterFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError('');
    const uname = adminUsernameInput.trim();
    const pass = adminPinInput.trim();
    const confirm = adminConfirmPassInput.trim();
    if (uname.length < 3) {
      setAdminAuthError('Admin username must be at least 3 characters.');
      return;
    }
    if (pass.length < 6) {
      setAdminAuthError('Admin password must be at least 6 characters.');
      return;
    }
    if (pass !== confirm) {
      setAdminAuthError('Passwords do not match.');
      return;
    }

    setIsVerifyingAuth(true);
    try {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ username: uname, password: pass }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token || !data.session) {
        const msg = data?.error || 'Could not initialize Master Admin credentials.';
        setAdminAuthError(msg);
        showToast(msg, 'error');
        return;
      }

      const sessionObj = data.session as AdminSessionInfo;
      const now = Date.now();
      lastActivityRef.current = now;
      lastHeartbeatRef.current = now;
      adminTokenRef.current = String(data.token);
      setMasterAuthStatus({ loaded: true, initialized: true, envManaged: false });
      setAdminAuthToken(String(data.token));
      setAdminSession(sessionObj);
      setCredNewUsername(sessionObj.username);
      setIsAdminAuthenticated(true);
      setAdminPinInput('');
      setAdminConfirmPassInput('');
      setAdminAuthError('');
      showToast(`Master Admin "${sessionObj.username}" created & signed in!`, 'success');
    } catch (err: any) {
      const msg = err?.message || 'Unable to reach server for Master Admin setup.';
      setAdminAuthError(msg);
      showToast(msg, 'error');
    } finally {
      setIsVerifyingAuth(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminAuthError('');
    const uname = adminUsernameInput.trim();
    const secret = adminPinInput.trim();
    if (!uname) {
      setAdminAuthError(isAgentPortal ? 'Please enter your Agent username.' : 'Please enter your Admin username.');
      return;
    }
    if (!secret) {
      setAdminAuthError('Password is required.');
      return;
    }

    setIsVerifyingAuth(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({
          portal: isAgentPortal ? 'agent' : 'admin',
          username: uname,
          password: secret,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.token || !data.session) {
        if (data?.needsSetup && !isAgentPortal) {
          setMasterAuthStatus({ loaded: true, initialized: false, envManaged: false });
        }
        const msg = data?.error || 'Invalid username or password.';
        setAdminAuthError(msg);
        showToast(msg, 'error');
        return;
      }

      const sessionObj = data.session as AdminSessionInfo;
      const now = Date.now();
      lastActivityRef.current = now;
      lastHeartbeatRef.current = now;
      adminTokenRef.current = String(data.token);
      setAdminAuthToken(String(data.token));
      setAdminSession(sessionObj);
      if (sessionObj.isMaster) {
        setCredNewUsername(sessionObj.username);
      }
      setIsAdminAuthenticated(true);
      setAdminPinInput('');
      setAdminAuthError('');

      if (!sessionObj.isMaster && !sessionObj.permissions.includes(activeTab)) {
        const firstAllowed = sessionObj.permissions[0];
        if (firstAllowed) setActiveTab(firstAllowed);
      }

      showToast(
        sessionObj.isMaster
          ? `Welcome back, ${sessionObj.username}!`
          : `Signed in as ${sessionObj.displayName} (${sessionObj.roleName})`,
        'success'
      );
    } catch (err: any) {
      const msg = err?.message || 'Unable to verify credentials with server.';
      setAdminAuthError(msg);
      showToast(msg, 'error');
    } finally {
      setIsVerifyingAuth(false);
    }
  };

  const handleUpdateMasterCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminAuthToken || !adminSession?.isMaster) {
      showToast('Master Admin session required.', 'error');
      return;
    }
    if (!credCurrentPassword.trim()) {
      showToast('Please enter your current password.', 'error');
      return;
    }
    if (credNewUsername.trim().length < 3) {
      showToast('Admin username must be at least 3 characters.', 'error');
      return;
    }
    if (credNewPassword.trim() && credNewPassword.trim().length < 6) {
      showToast('New password must be at least 6 characters.', 'error');
      return;
    }
    if (credNewPassword.trim() && credNewPassword.trim() !== credConfirmPassword.trim()) {
      showToast('New password and confirmation do not match.', 'error');
      return;
    }

    setIsUpdatingCreds(true);
    try {
      const res = await fetch('/api/admin/auth/credentials', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
          Authorization: `Bearer ${adminAuthToken}`,
        },
        body: JSON.stringify({
          currentPassword: credCurrentPassword.trim(),
          newUsername: credNewUsername.trim(),
          newPassword: credNewPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data?.error || 'Could not update Master Admin credentials.');
      }
      if (data.token) {
        adminTokenRef.current = String(data.token);
        setAdminAuthToken(String(data.token));
      }
      if (data.session) {
        setAdminSession(data.session as AdminSessionInfo);
        setCredNewUsername(String(data.session.username || credNewUsername.trim()));
      }
      setCredCurrentPassword('');
      setCredNewPassword('');
      setCredConfirmPassword('');
      showToast('Master Admin username & password saved permanently!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update Master Admin credentials.', 'error');
    } finally {
      setIsUpdatingCreds(false);
    }
  };

  const handleAdminLogout = () => {
    void performAdminLogout('manual');
  };

  // Auto-sync live user GPS locations & links for the Users Management table
  useEffect(() => {
    if (!isAdminAuthenticated || !adminAuthToken || activeTab !== 'users') return;
    let cancelled = false;

    const fetchUserLocations = async () => {
      try {
        const res = await fetch('/api/admin/antifraud/live-ips', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${adminAuthToken}`,
          },
        });
        const data = await res.json().catch(() => null);
        if (cancelled || !res.ok || !data?.success || !Array.isArray(data.liveUsers)) return;
        const nextMap: typeof userLiveLocations = {};
        for (const row of data.liveUsers) {
          if (row.userId) nextMap[String(row.userId)] = row;
          const p10 = String(row.phone || '').replace(/\D/g, '').slice(-10);
          if (p10.length === 10) nextMap[`phone:${p10}`] = row;
        }
        setUserLiveLocations(nextMap);
      } catch {
        // Non-blocking refresh
      }
    };

    void fetchUserLocations();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchUserLocations();
      }
    }, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isAdminAuthenticated, adminAuthToken, activeTab]);

  // OTP Management & Logs States
  const [otpLogs, setOtpLogs] = useState<OtpLogItem[]>([]);
  const [isLoadingOtpLogs, setIsLoadingOtpLogs] = useState(false);
  const [showAdminOtpSecret, setShowAdminOtpSecret] = useState(true);
  const [testSmsPhone, setTestSmsPhone] = useState('');
  const [testSmsPurpose, setTestSmsPurpose] = useState<'register' | 'forgot-password'>('register');
  const [testCustomOtp, setTestCustomOtp] = useState('');
  const [isSendingTestSms, setIsSendingTestSms] = useState(false);
  const [lastTestSmsResult, setLastTestSmsResult] = useState<{
    mobile: string;
    otp: string;
    formattedMessage: string;
    provider: string;
    statusText: string;
    delivered: boolean;
  } | null>(null);
  const [otpLogSearch, setOtpLogSearch] = useState('');

  const fetchOtpLogs = async () => {
    setIsLoadingOtpLogs(true);
    try {
      const res = await fetch('/api/admin/otp-logs');
      const data = await res.json();
      if (data.success && Array.isArray(data.logs)) {
        setOtpLogs(data.logs);
      }
    } catch (err) {
      console.error('Failed to fetch OTP logs:', err);
    } finally {
      setIsLoadingOtpLogs(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'otp' || activeTab === 'helpcenter' || activeTab === 'settings') {
      fetch('/api/admin/otp-settings')
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.success && data.settings) {
            setLocalSettings((prev) => ({
              ...prev,
              ...data.settings,
            }));
          }
        })
        .catch(() => {});
    }
    if (activeTab === 'otp') {
      fetchOtpLogs();
      const interval = setInterval(fetchOtpLogs, 4000);
      return () => clearInterval(interval);
    }
  }, [activeTab]);

  const handleSaveOtpSettingsAll = async (customOverride?: Partial<PlatformSettings>, customMsg?: string) => {
    setIsSavingSettings(true);
    try {
      const nextSettings = customOverride ? { ...localSettings, ...customOverride } : localSettings;
      if (customOverride) {
        setLocalSettings(nextSettings);
      }
      await updatePlatformSettings(nextSettings);
      showToast(customMsg || 'SMS Template & Gateway settings saved permanently to Server & Cloud!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to save OTP settings', 'error');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSendTestSms = async (overridePhone?: string, overridePurpose?: 'register' | 'forgot-password') => {
    const rawPhone = overridePhone !== undefined ? overridePhone : testSmsPhone;
    const clean = rawPhone.replace(/\D/g, '').slice(-10);
    if (!clean || clean.length !== 10) {
      showToast('Please enter a valid 10-digit mobile number for SMS dispatch', 'error');
      return;
    }
    const activePurpose = overridePurpose || testSmsPurpose;
    setIsSendingTestSms(true);
    try {
      // Save current local settings to server first so gateway uses latest config
      await updatePlatformSettings(localSettings);

      const template =
        activePurpose === 'forgot-password'
          ? (localSettings.forgotPasswordOtpTemplate || 'Your Nexa AI password reset code is {OTP}. Valid for 5 minutes.')
          : (localSettings.registrationOtpTemplate || 'Dear user, your Nexa AI registration verification code is {OTP}. Valid for 5 minutes.');

      const res = await fetch('/api/admin/test-otp-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: clean,
          purpose: activePurpose,
          template,
          customOtp: overridePhone ? '' : testCustomOtp.trim(),
          provider: localSettings.smsGatewayProvider || 'apitxt',
          senderId: localSettings.smsSenderId || 'NEXAAI',
          authKey: localSettings.smsAuthKey,
          customWebhookUrl: localSettings.customSmsWebhookUrl || '',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setLastTestSmsResult({
          mobile: clean,
          otp: data.otp,
          formattedMessage: data.formattedMessage,
          provider: data.provider || localSettings.smsGatewayProvider || 'apitxt',
          statusText: data.statusText || 'Dispatched',
          delivered: Boolean(data.delivered),
        });
        showToast(`OTP [${data.otp}] dispatched to +91 ${clean} via ${data.provider || 'SMS Gateway'}!`, 'success');
        await fetchOtpLogs();
      } else {
        showToast(data.error || 'Failed to dispatch SMS', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Error sending SMS', 'error');
    } finally {
      setIsSendingTestSms(false);
    }
  };

  const handleAdminVerifyOtpLog = async (log: OtpLogItem) => {
    try {
      const res = await fetch('/api/admin/otp-logs/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: log.id, mobile: log.mobile }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message || `OTP ${log.otp} verified for +91 ${log.mobile}`, 'success');
        await fetchOtpLogs();
      } else {
        showToast(data.error || 'Could not verify OTP log', 'error');
      }
    } catch (err: any) {
      showToast(err.message || 'Failed to verify OTP', 'error');
    }
  };

  const handleClearOtpLogs = async () => {
    try {
      const res = await fetch('/api/admin/otp-logs/clear', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        setOtpLogs([]);
        setLastTestSmsResult(null);
        showToast('All OTP dispatch logs cleared!', 'info');
      }
    } catch (err: any) {
      showToast('Failed to clear OTP logs', 'error');
    }
  };

  // Search & Filter States
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<'all' | 'active' | 'frozen'>('all');
  const [selectedUserForEdit, setSelectedUserForEdit] = useState<User | null>(null);

  // Backup & Relink Upliner States
  const [showRelinkModal, setShowRelinkModal] = useState(false);
  const [targetRelinkUserId, setTargetRelinkUserId] = useState('');
  const [selectedUplineUserId, setSelectedUplineUserId] = useState('');
  const [relinkCustomCode, setRelinkCustomCode] = useState('');
  const [isRelinking, setIsRelinking] = useState(false);

  const handleDownloadBackup = async () => {
    try {
      const res = await fetch('/api/backup/users');
      const data = await res.json();
      const exportList = data.users && data.users.length > 0 ? data.users : adminUsers;
      const blob = new Blob([JSON.stringify(exportList, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexa_users_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Users backup downloaded successfully!', 'success');
    } catch {
      showToast('Failed to download users backup', 'error');
    }
  };

  const handleExecuteRelink = async () => {
    if (!targetRelinkUserId) {
      showToast('Please select a member to re-link', 'error');
      return;
    }

    const cleanCustomCode = relinkCustomCode.trim().toUpperCase();
    if (!selectedUplineUserId && !cleanCustomCode) {
      showToast('Please select an upline sponsor from the list or enter an invitation code', 'error');
      return;
    }

    if (selectedUplineUserId && targetRelinkUserId === selectedUplineUserId) {
      showToast('A user cannot be their own sponsor', 'error');
      return;
    }

    setIsRelinking(true);
    try {
      const targetUser = adminUsers.find((u) => u.id === targetRelinkUserId);
      if (!targetUser) {
        showToast('Selected member not found in database', 'error');
        return;
      }

      let uplineUser = selectedUplineUserId
        ? adminUsers.find((u) => u.id === selectedUplineUserId)
        : null;

      if (!uplineUser && cleanCustomCode) {
        uplineUser = adminUsers.find(
          (u) =>
            (u.invitationCode && u.invitationCode.trim().toUpperCase() === cleanCustomCode) ||
            (u.phone && u.phone.replace(/\D/g, '').slice(-10) === cleanCustomCode.replace(/\D/g, '').slice(-10)) ||
            (u.id && u.id.trim() === cleanCustomCode)
        );
      }

      const finalUplineCode = uplineUser?.invitationCode || cleanCustomCode || '4AB86';
      const finalUplineId = uplineUser?.id || undefined;
      const finalUplineName = uplineUser?.nickname || (cleanCustomCode ? `Sponsor (${cleanCustomCode})` : 'Sponsor');

      // 1. Send update to permanent SQLite SQL backend
      const res = await fetch('/api/backup/relink-upliner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: targetUser.id,
          userPhone: targetUser.phone,
          uplineId: finalUplineId,
          uplineCode: finalUplineCode,
          uplinePhone: uplineUser?.phone,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Server failed to re-link upliner');
      }

      // 2. Sync to Firestore & Admin state
      await adminUpdateUser(targetUser.id, {
        invitedBy: finalUplineCode,
        inviterId: finalUplineId,
        inviterName: finalUplineName,
      });

      showToast(`Success! ${targetUser.nickname || targetUser.phone} is now linked under sponsor ${finalUplineName} (${finalUplineCode})!`, 'success');
      setShowRelinkModal(false);
      setRelinkCustomCode('');
      setSelectedUplineUserId('');
      await loadAdminUsers();
    } catch (err: any) {
      showToast(err.message || 'Error re-linking sponsor', 'error');
    } finally {
      setIsRelinking(false);
    }
  };

  // Add New User Modal State (Admin Direct User Creation)
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [newUserForm, setNewUserForm] = useState({
    nickname: '',
    phone: '',
    password: '',
    invitedBy: '',
    rechargeBalance: 0,
    withdrawalBalance: 0,
    productRevenue: 0,
    vipLevel: 0,
    spinChances: 0,
    status: 'active' as 'active' | 'frozen',
    bankHolder: '',
    bankName: '',
    bankAccount: '',
    bankIfsc: '',
  });

  const handleOpenAddUserModal = () => {
    setNewUserForm({
      nickname: '',
      phone: '',
      password: '',
      invitedBy: '4AB86',
      rechargeBalance: 0,
      withdrawalBalance: 0,
      productRevenue: 0,
      vipLevel: 0,
      spinChances: 0,
      status: 'active',
      bankHolder: '',
      bankName: '',
      bankAccount: '',
      bankIfsc: '',
    });
    setShowAddUserModal(true);
  };

  const handleAdminCreateNewUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreatingUser) return;
    setIsCreatingUser(true);
    try {
      const hasBank =
        newUserForm.bankHolder.trim() ||
        newUserForm.bankName.trim() ||
        newUserForm.bankAccount.trim() ||
        newUserForm.bankIfsc.trim();

      const res = await adminCreateUser({
        nickname: newUserForm.nickname.trim(),
        phone: newUserForm.phone.trim(),
        password: newUserForm.password.trim(),
        invitedBy: newUserForm.invitedBy.trim(),
        rechargeBalance: Number(newUserForm.rechargeBalance) || 0,
        withdrawalBalance: Number(newUserForm.withdrawalBalance) || 0,
        productRevenue: Number(newUserForm.productRevenue) || 0,
        vipLevel: Number(newUserForm.vipLevel) || 0,
        spinChances: Number(newUserForm.spinChances) || 0,
        status: newUserForm.status,
        bankDetails: hasBank
          ? {
              accountHolder: newUserForm.bankHolder.trim(),
              bankName: newUserForm.bankName.trim(),
              accountNumber: newUserForm.bankAccount.trim(),
              ifscCode: newUserForm.bankIfsc.trim().toUpperCase(),
              upiId: '',
            }
          : undefined,
      });

      if (res.success) {
        setShowAddUserModal(false);
        await loadAdminUsers();
      }
    } finally {
      setIsCreatingUser(false);
    }
  };

  // Edit user full details & balances modal
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [isDeletingUser, setIsDeletingUser] = useState(false);
  const [orderToDelete, setOrderToDelete] = useState<any | null>(null);
  const [isDeletingOrder, setIsDeletingOrder] = useState(false);

  const [editNickname, setEditNickname] = useState<string>('');
  const [editAvatar, setEditAvatar] = useState<string>('HD');
  const [isUpdatingUserAvatar, setIsUpdatingUserAvatar] = useState<boolean>(false);
  const [previewUserAvatar, setPreviewUserAvatar] = useState<User | null>(null);
  const adminAvatarInputRef = useRef<HTMLInputElement | null>(null);
  const [editPhone, setEditPhone] = useState<string>('');
  const [editPassword, setEditPassword] = useState<string>('');
  const [editInvitedBy, setEditInvitedBy] = useState<string>('');
  const [editCharged, setEditCharged] = useState<number>(0);
  const [editWithdrawal, setEditWithdrawal] = useState<number>(0);
  const [editProductRevenue, setEditProductRevenue] = useState<number>(0);
  const [editTotalInvested, setEditTotalInvested] = useState<number>(0);
  const [editSpinChances, setEditSpinChances] = useState<number>(0);
  const [editVipLevel, setEditVipLevel] = useState<number>(0);
  const [editStatus, setEditStatus] = useState<'active' | 'frozen'>('active');
  const [editBankHolder, setEditBankHolder] = useState<string>('');
  const [editBankName, setEditBankName] = useState<string>('');
  const [editBankAccount, setEditBankAccount] = useState<string>('');
  const [editBankIfsc, setEditBankIfsc] = useState<string>('');
  const [editBankUpi, setEditBankUpi] = useState<string>('');
  const [manualAdjWallet, setManualAdjWallet] = useState<'rechargeBalance' | 'withdrawalBalance' | 'productRevenue'>('rechargeBalance');
  const [manualAdjAmount, setManualAdjAmount] = useState<string>('');
  const [manualAdjType, setManualAdjType] = useState<'add' | 'deduct'>('add');
  const [manualAdjNote, setManualAdjNote] = useState<string>('Admin manual adjustment');

  // Anti-double-click synchronously locked refs and states
  const isAdjustingBalanceRef = useRef<boolean>(false);
  const [isAdjustingBalance, setIsAdjustingBalance] = useState<boolean>(false);
  const isSavingBalancesRef = useRef<boolean>(false);
  const [isSavingBalances, setIsSavingBalances] = useState<boolean>(false);
  const isProcessingTxRef = useRef<boolean>(false);
  const [isProcessingTx, setIsProcessingTx] = useState<boolean>(false);
  const isCancellingOrderRef = useRef<boolean>(false);
  const [isCancellingOrder, setIsCancellingOrder] = useState<boolean>(false);

  // Recharge / Withdrawal filter
  const [txFilterStatus, setTxFilterStatus] = useState<'all' | 'processing' | 'completed' | 'rejected'>('all');
  const [rejectReason, setRejectReason] = useState<string>('');
  const [approvalUtr, setApprovalUtr] = useState<string>('');
  const [selectedTxForAction, setSelectedTxForAction] = useState<Transaction | null>(null);
  const [actionType, setActionType] = useState<'approve' | 'reject' | null>(null);

  // Product Create / Edit modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodForm, setProdForm] = useState<Partial<InvestmentProduct>>({
    name: '',
    category: 'steady',
    vipRequirement: 0,
    price: 500,
    dailyPercent: 50,
    dailyEarnings: 250,
    cycleDays: 45,
    totalUnits: 5000,
    soldCount: 0,
    image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=800&q=80',
    description: 'Clean energy high-capacity generation project unit.',
    highlightBadge: 'New',
    maxPurchasePerUser: 0,
    blockIfHasAnyOrder: false,
    blocksOneLimitProducts: false,
    isFlashSale: false,
    flashSaleLabel: 'Flash Sale',
    flashSaleStartAt: null,
    flashSaleEndAt: null,
    flashSaleTotalSlots: 0,
  });

  const handleProductImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast('Image file size must be less than 20MB', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const rawData = reader.result;
        const img = new Image();
        img.onload = () => {
          try {
            const maxDim = 1200;
            let width = img.width;
            let height = img.height;
            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0, width, height);
              const compressed = canvas.toDataURL('image/jpeg', 0.85);
              setProdForm((prev) => ({ ...prev, image: compressed }));
              showToast('Photo uploaded & optimized successfully!', 'success');
              return;
            }
          } catch {}
          setProdForm((prev) => ({ ...prev, image: rawData }));
          showToast('Photo uploaded successfully!', 'success');
        };
        img.onerror = () => {
          setProdForm((prev) => ({ ...prev, image: rawData }));
          showToast('Photo uploaded successfully!', 'success');
        };
        img.src = rawData;
      }
    };
    reader.readAsDataURL(file);
  };

  // Notice form modal (with real-time date & photo/video media support)
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [noticeForm, setNoticeForm] = useState({
    title: '',
    content: '',
    tag: 'Official',
    isImportant: false,
  });
  const [noticeAttachments, setNoticeAttachments] = useState<NoticeMediaAttachment[]>([]);
  const [noticeMediaUrlInput, setNoticeMediaUrlInput] = useState('');
  const [isUploadingNoticeMedia, setIsUploadingNoticeMedia] = useState(false);
  const [isPublishingNotice, setIsPublishingNotice] = useState(false);
  const [noticeClockNow, setNoticeClockNow] = useState<number>(() => Date.now());
  const noticePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const noticeVideoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (activeTab !== 'notices' && !showNoticeModal) return;
    setNoticeClockNow(Date.now());
    const timer = window.setInterval(() => setNoticeClockNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [activeTab, showNoticeModal]);

  // Promo code form modal
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [promoForm, setPromoForm] = useState({
    code: '',
    amount: 100,
    maxUses: 100,
  });
  const [copiedPromoCode, setCopiedPromoCode] = useState<string | null>(null);

  // Settings local state
  const [localSettings, setLocalSettings] = useState<PlatformSettings>({ ...platformSettings });
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [newHelpLinkTitle, setNewHelpLinkTitle] = useState('');
  const [newHelpLinkUrl, setNewHelpLinkUrl] = useState('');
  const [newHelpLinkSubtitle, setNewHelpLinkSubtitle] = useState('');

  // 7-Day Check-in Payout Controller States (Admin Access for Day 1 - Day 7)
  const [localCheckInPayouts, setLocalCheckInPayouts] = useState<number[]>(
    platformSettings.checkInPayouts && platformSettings.checkInPayouts.length === 7
      ? platformSettings.checkInPayouts
      : [10, 12, 15, 18, 22, 26, 30]
  );
  const [localDay7Spin, setLocalDay7Spin] = useState<boolean>(
    platformSettings.checkInDay7ExtraSpin !== false
  );
  const [isSavingCheckIn, setIsSavingCheckIn] = useState(false);

  useEffect(() => {
    setLocalSettings((prev) => ({
      ...platformSettings,
      // Do not overwrite templates or help link while Admin is actively editing
      ...(activeTab === 'otp'
        ? {
            registrationOtpTemplate: prev.registrationOtpTemplate || platformSettings.registrationOtpTemplate,
            forgotPasswordOtpTemplate: prev.forgotPasswordOtpTemplate || platformSettings.forgotPasswordOtpTemplate,
          }
        : {}),
      ...(activeTab === 'helpcenter' || activeTab === 'settings'
        ? {
            helpCenterUrl: prev.helpCenterUrl !== undefined ? prev.helpCenterUrl : platformSettings.helpCenterUrl,
          }
        : {}),
    }));
    if (platformSettings.spinPrizes && platformSettings.spinPrizes.length > 0) {
      setLocalSpinPrizes(platformSettings.spinPrizes);
    }
    if (platformSettings.checkInPayouts && platformSettings.checkInPayouts.length === 7) {
      setLocalCheckInPayouts(platformSettings.checkInPayouts);
    }
    if (platformSettings.checkInDay7ExtraSpin !== undefined) {
      setLocalDay7Spin(platformSettings.checkInDay7ExtraSpin);
    }
  }, [platformSettings]);

  // Lucky Spin Management States
  const [localSpinPrizes, setLocalSpinPrizes] = useState<SpinPrizeConfig[]>(
    platformSettings.spinPrizes && platformSettings.spinPrizes.length > 0
      ? platformSettings.spinPrizes
      : []
  );
  const [showPrizeModal, setShowPrizeModal] = useState(false);
  const [editingPrizeId, setEditingPrizeId] = useState<string | null>(null);
  const [prizeForm, setPrizeForm] = useState<Partial<SpinPrizeConfig>>({
    label: '$50 Cash',
    value: 50,
    type: 'cash',
    color: '#10B981',
    probabilityWeight: 20,
    isEnabled: true,
  });

  const [showGrantSpinsModal, setShowGrantSpinsModal] = useState(false);
  const [grantTargetUser, setGrantTargetUser] = useState<User | null>(null);
  const [grantSpinsCount, setGrantSpinsCount] = useState<number>(3);
  const [grantReason, setGrantReason] = useState<string>('Admin Loyalty Gift');
  const [grantSearchQuery, setGrantSearchQuery] = useState<string>('');


  // SQL Inspector states
  const [sqlDbInfo, setSqlDbInfo] = useState<any>(null);
  const [isLoadingSqlDb, setIsLoadingSqlDb] = useState(false);

  const checkSqlDbStatus = async () => {
    setIsLoadingSqlDb(true);
    try {
      const res = await fetch('/api/admin/sql-inspector');
      if (res.ok) {
        const data = await res.json();
        setSqlDbInfo(data);
      }
    } catch (e) {
      console.warn('Could not inspect SQL DB:', e);
    } finally {
      setIsLoadingSqlDb(false);
    }
  };

  // Admin P2P History & Execution States
  const [p2pTransfers, setP2pTransfers] = useState<any[]>([]);
  const [p2pLedger, setP2pLedger] = useState<Transaction[]>([]);
  const [p2pStats, setP2pStats] = useState({
    totalTransfers: 0,
    totalVolume: 0,
    chargedSourceVolume: 0,
    withdrawalSourceVolume: 0,
    chargedSourceCount: 0,
    withdrawalSourceCount: 0,
  });
  const [isLoadingP2P, setIsLoadingP2P] = useState(false);
  const [p2pSearchQuery, setP2pSearchQuery] = useState('');
  const [p2pWalletFilter, setP2pWalletFilter] = useState<'all' | 'rechargeBalance' | 'withdrawalBalance'>('all');
  const [p2pViewMode, setP2pViewMode] = useState<'paired' | 'ledger'>('paired');
  const [isSavingP2PSettings, setIsSavingP2PSettings] = useState(false);

  const [showAdminP2PModal, setShowAdminP2PModal] = useState(false);
  const [adminP2PSenderQuery, setAdminP2PSenderQuery] = useState('');
  const [adminP2PRecipientQuery, setAdminP2PRecipientQuery] = useState('');
  const [adminP2PAmount, setAdminP2PAmount] = useState('10');
  const [adminP2PSourceWallet, setAdminP2PSourceWallet] = useState<'rechargeBalance' | 'withdrawalBalance'>('rechargeBalance');
  const [adminP2PTargetWallet, setAdminP2PTargetWallet] = useState<'rechargeBalance' | 'withdrawalBalance'>('rechargeBalance');
  const [adminP2PNote, setAdminP2PNote] = useState('');
  const [isExecutingAdminP2P, setIsExecutingAdminP2P] = useState(false);

  const loadAdminP2PHistory = async () => {
    setIsLoadingP2P(true);
    try {
      const res = await dbService.getAdminP2PHistory();
      if (res.success) {
        const nextTransfers = res.transfers || [];
        const nextLedger = res.ledger || [];
        setP2pTransfers(nextTransfers);
        setP2pLedger(nextLedger);
        if (res.stats) setP2pStats(res.stats);
        if (nextLedger.length > 0) {
          try {
            localStorage.setItem('nexa_admin_p2p_backup_v1', JSON.stringify(nextLedger.slice(0, 1500)));
          } catch {}
        }
      }
    } catch (err) {
      console.warn('Failed to load Admin P2P history:', err);
    } finally {
      setIsLoadingP2P(false);
    }
  };

  const handleRecoverAndSyncP2PHistory = async () => {
    setIsLoadingP2P(true);
    try {
      const cachedPool: any[] = [...p2pLedger, ...adminTransactions];
      for (const key of ['hd_energy_txs_v2', 'nexa_admin_txs_backup_v1', 'nexa_admin_p2p_backup_v1']) {
        try {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) cachedPool.push(...parsed);
          }
        } catch {}
      }
      const res = await dbService.adminRecoverAndSyncP2PHistory(cachedPool);
      if (res.success) {
        const nextTransfers = res.transfers || [];
        const nextLedger = res.ledger || [];
        setP2pTransfers(nextTransfers);
        setP2pLedger(nextLedger);
        if (res.stats) setP2pStats(res.stats);
        if (nextLedger.length > 0) {
          try {
            localStorage.setItem('nexa_admin_p2p_backup_v1', JSON.stringify(nextLedger.slice(0, 1500)));
          } catch {}
        }
        await Promise.all([loadAdminTransactions(), loadAdminUsers()]);
        const srcNote = res.postgresConnected ? 'PostgreSQL + Archive + SQLite' : 'SQLite + Archive + Cache';
        showToast(
          `Synced ${nextTransfers.length} P2P transfers (${nextLedger.length} ledger rows) from ${srcNote}`,
          'success'
        );
      } else {
        showToast(res.error || 'Could not recover P2P history', 'error');
      }
    } catch {
      showToast('Network error during P2P history recovery sync', 'error');
    } finally {
      setIsLoadingP2P(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'settings') {
      checkSqlDbStatus();
    }
    if (activeTab === 'p2p') {
      loadAdminP2PHistory();
    }
  }, [activeTab]);


  // Instant Auto-Saving Financial & System Toggle Handler
  const handleToggleSetting = async (key: keyof PlatformSettings, label: string) => {
    const currentVal = Boolean(localSettings[key]);
    const newVal = !currentVal;
    const updated = { ...localSettings, [key]: newVal };
    setLocalSettings(updated);

    try {
      await updatePlatformSettings({ [key]: newVal });
      showToast(`${label} is now ${newVal ? 'ACTIVE (ON)' : 'PAUSED (OFF)'}!`, newVal ? 'success' : 'info');
    } catch (err: any) {
      setLocalSettings({ ...localSettings, [key]: currentVal });
      showToast(`Failed to update ${label}: ${err.message}`, 'error');
    }
  };

  // Load initial data ONCE when authenticated and notify AppContext live listeners
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('nexa:admin-auth-state', { detail: { authenticated: isAdminAuthenticated } })
      );
    }
    if (!isAdminAuthenticated) return;

    let cancelled = false;
    const refreshAdminData = () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void Promise.all([loadAdminUsers(), loadAdminTransactions(), loadAdminOrders()]);
    };

    refreshAdminData();
    const interval = setInterval(refreshAdminData, 25000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [isAdminAuthenticated]);

  // Compute platform statistics
  const totalUsersCount = adminUsers.length;
  const totalChargedSum = adminUsers.reduce((acc, u) => acc + (Number(u.rechargeBalance) || 0), 0);
  const totalWithdrawalSum = adminUsers.reduce((acc, u) => acc + (Number(u.withdrawalBalance) || 0), 0);
  const totalCombinedWalletSum = totalChargedSum + totalWithdrawalSum;
  const usersWithChargedBalanceCount = adminUsers.filter((u) => (Number(u.rechargeBalance) || 0) > 0).length;
  const usersWithWithdrawalBalanceCount = adminUsers.filter((u) => (Number(u.withdrawalBalance) || 0) > 0).length;
  
  const uniqueAdminTransactions = React.useMemo(() => {
    return deduplicateTransactions(adminTransactions);
  }, [adminTransactions]);

  const rechargeTxs = uniqueAdminTransactions.filter((tx) => tx.type === 'recharge');
  const withdrawTxs = uniqueAdminTransactions.filter((tx) => tx.type === 'withdraw');
  const p2pAdminTxs = uniqueAdminTransactions.filter(
    (tx) => tx.type === 'p2p_send' || tx.type === 'p2p_receive'
  );

  const pendingRecharges = rechargeTxs.filter((tx) => tx.status === 'processing');
  const pendingWithdrawals = withdrawTxs.filter((tx) => tx.status === 'processing');

  const totalRechargeCompleted = rechargeTxs
    .filter((tx) => tx.status === 'completed')
    .reduce((sum, tx) => sum + tx.amount, 0);

  const totalWithdrawalCompleted = withdrawTxs
    .filter((tx) => tx.status === 'completed')
    .reduce((sum, tx) => sum + tx.amount, 0);

  // Sort all users strictly newest-registration-first (series order: latest joining at top)
  const getUserJoinTimestampMs = (u: User): number => {
    if (!u?.createdAt) return 0;
    const ms = Date.parse(String(u.createdAt));
    return Number.isNaN(ms) ? 0 : ms;
  };

  const sortedAdminUsers = [...adminUsers].sort((a, b) => {
    const tb = getUserJoinTimestampMs(b);
    const ta = getUserJoinTimestampMs(a);
    if (tb !== ta) return tb - ta;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });

  // Map each user to their chronological joining series number (#1 = first user ever, #N = newest registration at top)
  const userJoinSerialMap = new Map<string, number>();
  sortedAdminUsers.forEach((u, idx) => {
    userJoinSerialMap.set(u.id, sortedAdminUsers.length - idx);
  });

  // Filtered users (strictly preserving newest-first joining series order)
  const filteredUsers = sortedAdminUsers.filter((u) => {
    const matchesSearch =
      (u.phone && u.phone.includes(userSearchQuery)) ||
      (u.nickname && u.nickname.toLowerCase().includes(userSearchQuery.toLowerCase())) ||
      (u.id && u.id.includes(userSearchQuery));
    const matchesStatus =
      userStatusFilter === 'all' ||
      (userStatusFilter === 'active' && u.status !== 'frozen') ||
      (userStatusFilter === 'frozen' && u.status === 'frozen');
    return matchesSearch && matchesStatus;
  });

  // Open Edit / Full Details User Modal
  const openEditUser = (user: User) => {
    setSelectedUserForEdit(user);
    setEditNickname(user.nickname || '');
    setEditAvatar(user.avatar || 'HD');
    setEditPhone(user.phone || '');
    setEditPassword(user.password || 'password123');
    setEditInvitedBy(user.invitedBy || '');
    setEditCharged(user.rechargeBalance || 0);
    setEditWithdrawal(user.withdrawalBalance || 0);
    setEditProductRevenue(user.productRevenue || 0);
    setEditTotalInvested(user.totalInvested || 0);
    setEditSpinChances(user.spinChances || 0);
    setEditVipLevel(user.vipLevel || 0);
    setEditStatus(user.status === 'frozen' ? 'frozen' : 'active');
    setEditBankHolder(user.bankDetails?.accountHolder || '');
    setEditBankName(user.bankDetails?.bankName || '');
    setEditBankAccount(user.bankDetails?.accountNumber || '');
    setEditBankIfsc(user.bankDetails?.ifscCode || '');
    setEditBankUpi(user.bankDetails?.upiId || '');
  };

  const handleAdminUpdateUserAvatar = async (targetUser: User, nextAvatar: string) => {
    setIsUpdatingUserAvatar(true);
    try {
      const resp = await fetch(`/api/admin/user/${encodeURIComponent(targetUser.id)}/update`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar: nextAvatar }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        showToast(data.error || 'Failed to update user profile photo.', 'error');
        return;
      }
      await adminUpdateUser(targetUser.id, { avatar: nextAvatar });
      setEditAvatar(nextAvatar);
      setSelectedUserForEdit((prev) => (prev && prev.id === targetUser.id ? { ...prev, avatar: nextAvatar } : prev));
      setPreviewUserAvatar((prev) => (prev && prev.id === targetUser.id ? { ...prev, avatar: nextAvatar } : prev));
      showToast(
        nextAvatar === 'HD'
          ? `Profile photo reset to default for ${targetUser.nickname || targetUser.phone}.`
          : `Profile photo updated permanently for ${targetUser.nickname || targetUser.phone}!`,
        'success'
      );
      await loadAdminUsers();
    } catch {
      showToast('Network error updating user profile photo.', 'error');
    } finally {
      setIsUpdatingUserAvatar(false);
    }
  };

  const handleAdminAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetUser = selectedUserForEdit || previewUserAvatar;
    if (!file || !targetUser) return;
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid JPG, PNG, or WEBP image.', 'error');
      return;
    }
    setIsUpdatingUserAvatar(true);
    try {
      const compressed = await compressAdminAvatarFile(file);
      await handleAdminUpdateUserAvatar(targetUser, compressed);
    } catch (err: any) {
      showToast(err?.message || 'Could not process selected photo.', 'error');
      setIsUpdatingUserAvatar(false);
    }
  };

  const handleSaveUserBalances = async () => {
    if (!selectedUserForEdit) return;
    if (isSavingBalancesRef.current || isSavingBalances) return;
    isSavingBalancesRef.current = true;
    setIsSavingBalances(true);

    try {
      const cleanPass = editPassword.trim() || selectedUserForEdit.password || 'password123';
      const cleanInvitedBy = editInvitedBy.trim().toUpperCase();
      const hasBank =
        editBankAccount.trim() ||
        editBankHolder.trim() ||
        editBankIfsc.trim() ||
        editBankName.trim() ||
        editBankUpi.trim();

      // If upline sponsor changed, trigger server relink endpoint
      if (cleanInvitedBy !== (selectedUserForEdit.invitedBy || '').trim().toUpperCase()) {
        try {
          await fetch('/api/backup/relink-upliner', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: selectedUserForEdit.id,
              userPhone: selectedUserForEdit.phone,
              uplineCode: cleanInvitedBy || '4AB86',
            }),
          });
        } catch (relinkErr) {
          console.warn('Relink on user save warning:', relinkErr);
        }
      }

      const updatedPayload: Partial<User> = {
        nickname: editNickname.trim() || selectedUserForEdit.nickname,
        avatar: editAvatar || 'HD',
        phone: editPhone.replace(/\D/g, '').slice(-10) || selectedUserForEdit.phone,
        password: cleanPass,
        invitedBy: cleanInvitedBy || undefined,
        rechargeBalance: Number(editCharged),
        withdrawalBalance: Number(editWithdrawal),
        productRevenue: Number(editProductRevenue),
        totalInvested: Number(editTotalInvested),
        spinChances: Number(editSpinChances),
        vipLevel: Number(editVipLevel),
        status: editStatus,
        isExplicitZeroReset:
          Number(editCharged) === 0 ||
          Number(editWithdrawal) === 0 ||
          Number(editProductRevenue) === 0 ||
          Number(editTotalInvested) === 0,
        updatedAt: new Date().toISOString(),
        ...(hasBank
          ? {
              bankDetails: {
                accountHolder: editBankHolder.trim(),
                bankName: editBankName.trim() || 'Bank IMPS',
                accountNumber: editBankAccount.trim(),
                ifscCode: editBankIfsc.trim().toUpperCase(),
                upiId: editBankUpi.trim(),
              },
            }
          : {}),
      };

      // Direct HTTP POST to server to immediately write changes into SQLite
      try {
        await fetch(`/api/admin/user/${selectedUserForEdit.id}/update`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedPayload),
        });
      } catch (apiErr) {
        console.warn('Direct server update warning:', apiErr);
      }

      await adminUpdateUser(selectedUserForEdit.id, updatedPayload);
      showToast(`User ${selectedUserForEdit.phone} full details, balance & password saved permanently!`, 'success');
      setSelectedUserForEdit(null);
      await loadAdminUsers();
    } catch (err: any) {
      showToast(err?.message || 'Failed to update user', 'error');
    } finally {
      isSavingBalancesRef.current = false;
      setIsSavingBalances(false);
    }
  };

  const handleManualBalanceAdjust = async () => {
    if (!selectedUserForEdit) return;
    if (isAdjustingBalanceRef.current || isAdjustingBalance) {
      return;
    }
    const amt = parseFloat(manualAdjAmount);
    if (isNaN(amt) || amt <= 0) {
      showToast('Please enter a valid amount', 'error');
      return;
    }

    isAdjustingBalanceRef.current = true;
    setIsAdjustingBalance(true);

    try {
      await adminManualBalanceAdjust(
        selectedUserForEdit.id,
        manualAdjWallet,
        amt,
        manualAdjType,
        manualAdjNote || 'Manual adjustment by admin'
      );
      setManualAdjAmount('');
      setSelectedUserForEdit(null);
    } catch (err: any) {
      showToast(err?.message || 'Adjustment failed', 'error');
    } finally {
      isAdjustingBalanceRef.current = false;
      setIsAdjustingBalance(false);
    }
  };

  const handleToggleFreezeUser = async (user: User) => {
    const nextStatus = user.status === 'frozen' ? 'active' : 'frozen';
    await adminUpdateUser(user.id, { status: nextStatus });
    showToast(`User ${user.phone} account marked as ${nextStatus}!`, 'info');
  };

  const handleResetUserPassword = async (user: User) => {
    const newPass = prompt(`Enter new password for ${user.phone} (min 6 chars):`, '123456');
    if (!newPass || newPass.trim().length < 6) {
      if (newPass) showToast('Password must be at least 6 characters long', 'error');
      return;
    }
    const cleanPass = newPass.trim();
    try {
      await adminUpdateUser(user.id, { password: cleanPass });
      await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: user.phone, newPassword: cleanPass }),
      });
      showToast(`Password for ${user.phone} successfully updated to: ${cleanPass}`, 'success');
    } catch (err: any) {
      showToast(`Failed to reset password: ${err.message}`, 'error');
    }
  };

  // Recharge Action Handlers (with strict synchronous anti-double-click ref lock)
  const handleConfirmRechargeAction = async () => {
    if (!selectedTxForAction) return;
    if (selectedTxForAction.status !== 'processing') {
      showToast(`This deposit is already ${selectedTxForAction.status}.`, 'info');
      setSelectedTxForAction(null);
      setActionType(null);
      return;
    }
    if (isProcessingTxRef.current || isProcessingTx) return;

    isProcessingTxRef.current = true;
    setIsProcessingTx(true);
    try {
      if (actionType === 'approve') {
        await adminApproveRecharge(
          selectedTxForAction.id,
          selectedTxForAction.userId || '',
          selectedTxForAction.amount
        );
      } else if (actionType === 'reject') {
        await adminRejectRecharge(selectedTxForAction.id, rejectReason || 'Deposit reference verification failed');
      }
      setSelectedTxForAction(null);
      setActionType(null);
      setRejectReason('');
      setApprovalUtr('');
      await Promise.all([loadAdminTransactions(), loadAdminUsers()]);
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      isProcessingTxRef.current = false;
      setIsProcessingTx(false);
    }
  };

  // Withdrawal Action Handlers (with strict synchronous anti-double-click ref lock)
  const handleConfirmWithdrawalAction = async () => {
    if (!selectedTxForAction) return;
    if (isProcessingTxRef.current || isProcessingTx) return;

    isProcessingTxRef.current = true;
    setIsProcessingTx(true);
    try {
      if (actionType === 'approve') {
        const utrToUse = approvalUtr.trim() || `UTR${Math.floor(1000000000 + Math.random() * 9000000000)}`;
        await adminApproveWithdrawal(selectedTxForAction.id, utrToUse);
      } else if (actionType === 'reject') {
        await adminRejectWithdrawal(
          selectedTxForAction.id,
          selectedTxForAction.userId || '',
          selectedTxForAction.amount,
          rejectReason.trim() || 'Incorrect Bank/IFSC details. Amount refunded.'
        );
      }
      setSelectedTxForAction(null);
      setActionType(null);
      setRejectReason('');
      setApprovalUtr('');
    } catch (err: any) {
      showToast(err.message || 'Operation failed', 'error');
    } finally {
      isProcessingTxRef.current = false;
      setIsProcessingTx(false);
    }
  };

  // Product Save Handler
  const handleSaveProduct = async () => {
    if (!prodForm.name || prodForm.name.trim() === '') {
      showToast('Product name is required', 'error');
      return;
    }
    const price = Number(prodForm.price);
    if (!price || isNaN(price) || price <= 0) {
      showToast('Please enter a valid product price', 'error');
      return;
    }
    const dailyEarnings = Number(prodForm.dailyEarnings) || 0;
    const dailyPercent = prodForm.dailyPercent !== undefined && prodForm.dailyPercent !== null
      ? Number(prodForm.dailyPercent)
      : price > 0 ? Number(((dailyEarnings / price) * 100).toFixed(1)) : 10;
    const finalEarnings = dailyEarnings > 0 ? dailyEarnings : Number(((price * dailyPercent) / 100).toFixed(2));
    const cycleDays = Number(prodForm.cycleDays || 45);
    const totalRevenue = Number((finalEarnings * cycleDays).toFixed(2));

    const productObj: InvestmentProduct = {
      id: editingProductId || `prod-${Date.now()}`,
      name: prodForm.name.trim(),
      category: (prodForm.category as 'steady' | 'benefits' | 'event') || 'steady',
      vipRequirement: Number(prodForm.vipRequirement || 0),
      price,
      dailyEarnings: finalEarnings,
      dailyPercent,
      cycleDays,
      totalRevenue,
      image: prodForm.image || 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=800&q=80',
      accentColor: prodForm.category === 'benefits' ? 'from-purple-600 to-pink-500' : 'from-emerald-600 to-teal-500',
      soldCount: Number(prodForm.soldCount || 0),
      totalUnits: Number(prodForm.totalUnits || 5000),
      description: prodForm.description || '',
      highlightBadge: prodForm.highlightBadge,
      retailName: prodForm.retailName || prodForm.name.trim(),
      sku: prodForm.sku || `NEXA-${(editingProductId || 'PLAN').toUpperCase().slice(0, 8)}`,
      mrp: prodForm.mrp ? Number(prodForm.mrp) : Math.round(price * 1.25),
      maxPurchasePerUser: Math.max(0, Math.floor(Number(prodForm.maxPurchasePerUser) || 0)),
      blockIfHasAnyOrder: Boolean(prodForm.blockIfHasAnyOrder),
      blocksOneLimitProducts: Boolean(prodForm.blocksOneLimitProducts),
      isFlashSale: Boolean(prodForm.isFlashSale),
      flashSaleLabel: prodForm.isFlashSale
        ? String(prodForm.flashSaleLabel || 'Flash Sale').trim().slice(0, 40)
        : '',
      flashSaleStartAt:
        prodForm.isFlashSale && prodForm.flashSaleStartAt && Number(prodForm.flashSaleStartAt) > 0
          ? Number(prodForm.flashSaleStartAt)
          : null,
      flashSaleEndAt:
        prodForm.isFlashSale && prodForm.flashSaleEndAt && Number(prodForm.flashSaleEndAt) > 0
          ? Number(prodForm.flashSaleEndAt)
          : null,
      flashSaleTotalSlots: prodForm.isFlashSale
        ? Math.max(0, Math.floor(Number(prodForm.flashSaleTotalSlots) || 0))
        : 0,
      updatedAt: Date.now(),
    };

    if (editingProductId) {
      await updateProduct(productObj);
      showToast(`Updated product "${productObj.name}" ($${price}) permanently in SQL!`, 'success');
    } else {
      await addProduct(productObj);
      showToast(`Added new contract "${productObj.name}" ($${price}) with ${dailyPercent}% return permanently in SQL!`, 'success');
    }
    setShowProductModal(false);
    setEditingProductId(null);
  };

  // Notice Photo / Video Upload Handler
  const handleUploadNoticeMedia = async (e: React.ChangeEvent<HTMLInputElement>, expectedType: 'image' | 'video') => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (noticeAttachments.length >= 5) {
      showToast('Maximum 5 photos or videos can be attached to a single notice.', 'error');
      return;
    }

    const maxBytes = expectedType === 'video' ? 25 * 1024 * 1024 : 8 * 1024 * 1024;
    if (file.size > maxBytes) {
      showToast(
        expectedType === 'video'
          ? 'Video is too large. Maximum allowed size is 25MB.'
          : 'Photo is too large. Maximum allowed size is 8MB.',
        'error'
      );
      return;
    }

    setIsUploadingNoticeMedia(true);
    try {
      const dataUrl: string = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read selected file.'));
        reader.readAsDataURL(file);
      });

      const res = await fetch('/api/notices/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mimeType: file.type,
          fileName: file.name,
          dataBase64: dataUrl,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success || !json.attachment) {
        throw new Error(json?.error || 'Failed to upload media file.');
      }

      setNoticeAttachments((prev) => [...prev, json.attachment as NoticeMediaAttachment]);
      showToast(
        `${expectedType === 'video' ? 'Video' : 'Photo'} uploaded and attached!`,
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Could not upload file. Please try again.', 'error');
    } finally {
      setIsUploadingNoticeMedia(false);
    }
  };

  const handleAddNoticeMediaUrl = () => {
    const clean = noticeMediaUrlInput.trim();
    if (!clean) return;
    if (!/^https?:\/\//i.test(clean)) {
      showToast('Please enter a valid http:// or https:// image or video URL.', 'error');
      return;
    }
    if (noticeAttachments.length >= 5) {
      showToast('Maximum 5 attachments allowed per notice.', 'error');
      return;
    }
    const isVid = /\.(mp4|webm|mov)(\?.*)?$/i.test(clean);
    setNoticeAttachments((prev) => [
      ...prev,
      {
        id: `nurl-${Date.now()}`,
        type: isVid ? 'video' : 'image',
        url: clean,
        fileName: clean.split('/').pop()?.slice(0, 60) || (isVid ? 'External Video' : 'External Image'),
      },
    ]);
    setNoticeMediaUrlInput('');
  };

  // Notice Save Handler (Real-Time ISO Timestamp + Photo/Video Attachments)
  const handleSaveNotice = async () => {
    const trimmedTitle = noticeForm.title.trim();
    const trimmedContent = noticeForm.content.trim();
    if (!trimmedTitle) {
      showToast('Please enter a notice title', 'error');
      return;
    }
    if (!trimmedContent && noticeAttachments.length === 0) {
      showToast('Please enter notice content or attach a photo/video', 'error');
      return;
    }

    setIsPublishingNotice(true);
    try {
      const nowIso = new Date().toISOString();
      const firstMedia = noticeAttachments[0];
      const newNotice: NoticeItem = {
        id: `notice-${Date.now()}`,
        title: trimmedTitle,
        content: trimmedContent,
        tag: noticeForm.tag || 'Official',
        date: nowIso,
        createdAt: nowIso,
        isImportant: noticeForm.isImportant,
        ...(firstMedia ? { mediaUrl: firstMedia.url, mediaType: firstMedia.type } : {}),
        ...(noticeAttachments.length > 0 ? { attachments: noticeAttachments } : {}),
      };
      await addNotice(newNotice);
      setShowNoticeModal(false);
      setNoticeForm({ title: '', content: '', tag: 'Official', isImportant: false });
      setNoticeAttachments([]);
      setNoticeMediaUrlInput('');
    } finally {
      setIsPublishingNotice(false);
    }
  };

  const isPromoExpiredHelper = (p: CustomPromoCode): boolean => {
    if (p.isExpired) return true;
    if (p.expiresAt) {
      const expMs = Date.parse(p.expiresAt);
      if (Number.isFinite(expMs) && Date.now() > expMs) return true;
    }
    return false;
  };

  // Promo Code Modal Helpers
  const handleOpenCreatePromo = () => {
    setEditingPromoId(null);
    setPromoForm({ code: '', amount: 100, maxUses: 100 });
    setShowPromoModal(true);
  };

  const handleOpenEditPromo = (promo: CustomPromoCode) => {
    if (isPromoExpiredHelper(promo)) {
      showToast(`Gift code "${promo.code}" has expired. Please create a new gift code.`, 'error');
      return;
    }
    setEditingPromoId(promo.id);
    setPromoForm({
      code: promo.code,
      amount: promo.amount,
      maxUses: promo.maxUses,
    });
    setShowPromoModal(true);
  };

  const handleCreatePresetPromo = async (code: string, amount: number, maxUses: number = 200) => {
    const clean = code.toUpperCase().trim();
    const existing = promoCodes.find((p) => p.code.toUpperCase() === clean);
    if (existing) {
      if (isPromoExpiredHelper(existing)) {
        showToast(`"${clean}" is an expired code — please delete it first or create a new code.`, 'info');
      } else {
        showToast(`Promo code "${clean}" already exists in database!`, 'info');
      }
      return;
    }
    const newPromo: CustomPromoCode = {
      id: `promo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: clean,
      amount,
      maxUses,
      usedCount: 0,
      isActive: true,
    };
    await addPromoCode(newPromo);
  };

  // Promo Code Save Handler
  const handleSavePromo = async () => {
    if (!promoForm.code.trim() || promoForm.amount <= 0) {
      showToast('Please enter code and valid bonus amount', 'error');
      return;
    }
    const clean = promoForm.code.toUpperCase().trim();
    if (editingPromoId) {
      const existing = promoCodes.find((p) => p.id === editingPromoId);
      const updatedPromo: CustomPromoCode = {
        ...existing,
        id: editingPromoId,
        code: clean,
        amount: Number(promoForm.amount),
        maxUses: Number(promoForm.maxUses || 100),
        usedCount: existing?.usedCount || 0,
        isActive: existing?.isActive !== false,
      };
      await addPromoCode(updatedPromo);
    } else {
      const newPromo: CustomPromoCode = {
        id: `promo-${Date.now()}`,
        code: clean,
        amount: Number(promoForm.amount),
        maxUses: Number(promoForm.maxUses || 100),
        usedCount: 0,
        isActive: true,
      };
      await addPromoCode(newPromo);
    }
    setShowPromoModal(false);
    setEditingPromoId(null);
    setPromoForm({ code: '', amount: 100, maxUses: 100 });
  };

  const handleTogglePromoActive = async (promo: CustomPromoCode) => {
    if (isPromoExpiredHelper(promo)) {
      showToast(`Gift code "${promo.code}" has auto-expired (11:59 PM IST limit reached). Please create a new code.`, 'error');
      return;
    }
    const updated: CustomPromoCode = { ...promo, isActive: !promo.isActive };
    await addPromoCode(updated);
    showToast(`Promo code "${promo.code}" is now ${updated.isActive ? 'Active' : 'Paused'}!`, 'info');
  };

  const handleToggleDailyBonusActive = async () => {
    const nextState = platformSettings.isBonusEnabled === false ? true : false;
    await updatePlatformSettings({ isBonusEnabled: nextState });
    showToast(`Daily Check-In feature is now ${nextState ? 'ACTIVE' : 'PAUSED'}!`, 'info');
  };

  const handleSaveCheckInPayouts = async (customPayouts?: number[], customSpin?: boolean) => {
    const payoutsToSave = customPayouts || localCheckInPayouts;
    const spinToSave = customSpin !== undefined ? customSpin : localDay7Spin;
    setIsSavingCheckIn(true);
    try {
      await updatePlatformSettings({
        checkInPayouts: payoutsToSave,
        checkInDay7ExtraSpin: spinToSave,
      });
      showToast('Day 1 to 7 Daily Check-in payouts updated live in Cloud Database!', 'success');
    } catch (err: any) {
      showToast('Failed to save check-in payouts: ' + err.message, 'error');
    } finally {
      setIsSavingCheckIn(false);
    }
  };

  // Lucky Spin Handlers
  const handleSavePrize = async () => {
    if (!prizeForm.label) {
      showToast('Please enter a prize label', 'error');
      return;
    }
    const prizeObj: SpinPrizeConfig = {
      id: editingPrizeId || `prize-${Date.now()}`,
      label: prizeForm.label,
      value: Number(prizeForm.value) || 0,
      type: (prizeForm.type as any) || 'cash',
      color: prizeForm.color || '#10B981',
      probabilityWeight: Number(prizeForm.probabilityWeight) || 10,
      isEnabled: prizeForm.isEnabled !== false,
    };

    let updatedPrizes: SpinPrizeConfig[];
    if (editingPrizeId) {
      updatedPrizes = localSpinPrizes.map((p) => (p.id === editingPrizeId ? prizeObj : p));
    } else {
      updatedPrizes = [...localSpinPrizes, prizeObj];
    }

    setLocalSpinPrizes(updatedPrizes);
    await updateSpinPrizes(updatedPrizes);
    setShowPrizeModal(false);
    setEditingPrizeId(null);
  };

  const handleDeletePrize = async (prizeId: string) => {
    if (localSpinPrizes.length <= 2) {
      showToast('At least 2 prize slices must remain on the wheel', 'error');
      return;
    }
    const updated = localSpinPrizes.filter((p) => p.id !== prizeId);
    setLocalSpinPrizes(updated);
    await updateSpinPrizes(updated);
    showToast('Prize slice removed', 'info');
  };

  const handleGrantSpinsSubmit = async () => {
    if (!grantTargetUser) {
      showToast('Please select a target user', 'error');
      return;
    }
    if (grantSpinsCount <= 0) {
      showToast('Please specify a positive number of spins', 'error');
      return;
    }
    await adminGrantExtraSpins(grantTargetUser.id, grantSpinsCount, grantReason || 'Admin reward');
    setShowGrantSpinsModal(false);
    setGrantTargetUser(null);
  };

  // Save System Settings
  const handleSaveSystemSettings = async () => {
    setIsSavingSettings(true);
    try {
      const normalizedHelp = localSettings.helpCenterUrl
        ? normalizeRedirectUrl(localSettings.helpCenterUrl)
        : '';
      const nextSettings = { ...localSettings, helpCenterUrl: normalizedHelp };
      setLocalSettings(nextSettings);
      await updatePlatformSettings(nextSettings);
      const t1 = nextSettings.tier1Commission ?? 10;
      const t2 = nextSettings.tier2Commission ?? 3;
      const t3 = nextSettings.tier3Commission ?? 1;
      showToast(`Platform & Commission Settings Saved! Live User Rates: Tier 1 (${t1}%), Tier 2 (${t2}%), Tier 3 (${t3}%)`, 'success');
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleSavePrimaryHelpLink = async (rawUrl?: string) => {
    const inputToSave = rawUrl !== undefined ? rawUrl : (localSettings.helpCenterUrl || '');
    const normalized = normalizeRedirectUrl(inputToSave);
    setIsSavingSettings(true);
    try {
      const nextSettings = { ...localSettings, helpCenterUrl: normalized };
      setLocalSettings(nextSettings);
      await updatePlatformSettings({
        helpCenterUrl: normalized,
        helpCenterLinks: localSettings.helpCenterLinks || [],
      });
      if (normalized) {
        showToast(`Help Center link saved! Users will now redirect directly to: ${normalized}`, 'success');
      } else {
        showToast('Help Center redirect link cleared!', 'info');
      }
    } finally {
      setIsSavingSettings(false);
    }
  };

  const handleAddCustomHelpLink = async () => {
    const cleanUrl = normalizeRedirectUrl(newHelpLinkUrl);
    if (!cleanUrl) {
      showToast('Please enter a valid Help Center link / URL', 'error');
      return;
    }
    const newItem: HelpCenterLinkItem = {
      id: `hcl-${Date.now()}`,
      title: newHelpLinkTitle.trim() || 'Official Help Center Support',
      url: cleanUrl,
      subtitle: newHelpLinkSubtitle.trim() || cleanUrl,
      isActive: true,
    };
    const updatedLinks = [newItem, ...(localSettings.helpCenterLinks || [])];
    const nextSettings: PlatformSettings = {
      ...localSettings,
      helpCenterUrl: cleanUrl,
      helpCenterLinks: updatedLinks,
    };
    setLocalSettings(nextSettings);
    setNewHelpLinkTitle('');
    setNewHelpLinkUrl('');
    setNewHelpLinkSubtitle('');
    await updatePlatformSettings({
      helpCenterUrl: cleanUrl,
      helpCenterLinks: updatedLinks,
    });
    showToast(`Help Center link added & set active! Redirects to: ${cleanUrl}`, 'success');
  };

  const handleDeleteCustomHelpLink = async (id: string) => {
    const target = (localSettings.helpCenterLinks || []).find((l) => l.id === id);
    const updatedLinks = (localSettings.helpCenterLinks || []).filter((l) => l.id !== id);
    let nextPrimary = localSettings.helpCenterUrl || '';
    if (target && normalizeRedirectUrl(target.url) === normalizeRedirectUrl(nextPrimary)) {
      nextPrimary = updatedLinks.length > 0 ? normalizeRedirectUrl(updatedLinks[0].url) : '';
    }
    const nextSettings: PlatformSettings = {
      ...localSettings,
      helpCenterUrl: nextPrimary,
      helpCenterLinks: updatedLinks,
    };
    setLocalSettings(nextSettings);
    await updatePlatformSettings({
      helpCenterUrl: nextPrimary,
      helpCenterLinks: updatedLinks,
    });
    showToast('Help Center link removed', 'info');
  };

  const renderHelpCenterManagerCard = () => {
    const currentNormalizedUrl = normalizeRedirectUrl(localSettings.helpCenterUrl);
    const savedLinks = localSettings.helpCenterLinks || [];

    return (
      <div className="p-5 rounded-3xl bg-gradient-to-br from-slate-900 via-pink-950/20 to-slate-900 border border-pink-500/40 shadow-xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-pink-600 to-rose-500 text-white flex items-center justify-center font-black shadow-lg shadow-pink-950/50">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-black text-base text-white">
                  Help Center Link & Direct Redirect Manager
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                    currentNormalizedUrl
                      ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 text-slate-400 border-slate-700'
                  }`}
                >
                  {currentNormalizedUrl ? 'Direct Redirect Active' : 'No Redirect Link Set'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Enter any URL here (Telegram, WhatsApp, Website, etc.) — whenever a user clicks <strong>Help Center</strong>, they will be redirected directly to that link.
              </p>
            </div>
          </div>

          {currentNormalizedUrl && (
            <a
              href={currentNormalizedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-pink-600/20 hover:bg-pink-600/30 border border-pink-500/40 text-pink-300 text-xs font-bold flex items-center gap-1.5 transition-all"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Test Active Link ↗</span>
            </a>
          )}
        </div>

        {/* Section 1: Primary Help Center Redirect Link Input */}
        <div className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
          <label className="block text-xs font-bold text-pink-300">
            1. Direct Help Center Redirect Link (Primary URL — Paste Any Link):
          </label>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex-1 flex items-center rounded-xl bg-slate-900 border border-slate-700 px-3.5 py-2.5 focus-within:border-pink-500">
              <LinkIcon className="w-4 h-4 text-pink-400 mr-2.5 shrink-0" />
              <input
                type="text"
                value={localSettings.helpCenterUrl || ''}
                onChange={(e) => setLocalSettings({ ...localSettings, helpCenterUrl: e.target.value })}
                placeholder="e.g. https://t.me/your_channel or https://wa.me/919876543210 or any website link"
                className="w-full bg-transparent text-xs font-mono text-white outline-none placeholder:text-slate-500"
              />
            </div>

            <button
              type="button"
              disabled={isSavingSettings}
              onClick={() => handleSavePrimaryHelpLink()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink-600 to-rose-600 hover:from-pink-500 hover:to-rose-500 text-white font-black text-xs shadow-lg shadow-pink-950/40 flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSavingSettings ? 'Saving...' : 'Save & Activate Link'}</span>
            </button>

            {localSettings.helpCenterUrl && (
              <button
                type="button"
                onClick={() => handleSavePrimaryHelpLink('')}
                className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 text-slate-300 hover:text-rose-300 border border-slate-700 text-xs font-bold transition-colors shrink-0 cursor-pointer"
                title="Clear Redirect Link"
              >
                Clear
              </button>
            )}
          </div>

          {currentNormalizedUrl && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
              <span className="text-emerald-400 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Active Redirect Destination:</span>
                <strong className="font-mono underline break-all">{currentNormalizedUrl}</strong>
              </span>
              <span className="text-slate-400 text-[10px]">
                Clicking "Help Center" in My Account or Support Icon redirects here immediately
              </span>
            </div>
          )}
        </div>

        {/* Section 2: Add Multiple Custom Help Center Links */}
        <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800/90 space-y-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-emerald-400" />
              <span>2. Add Custom Help Center Link to List (Additional Help Links):</span>
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              {savedLinks.length} Saved Link(s)
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <div className="sm:col-span-4">
              <input
                type="text"
                value={newHelpLinkTitle}
                onChange={(e) => setNewHelpLinkTitle(e.target.value)}
                placeholder="Link Name (e.g. Telegram Help / WhatsApp)"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-pink-500"
              />
            </div>
            <div className="sm:col-span-5">
              <input
                type="text"
                value={newHelpLinkUrl}
                onChange={(e) => setNewHelpLinkUrl(e.target.value)}
                placeholder="Paste Any Link (https://t.me/... or wa.me/...)"
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 font-mono focus:outline-none focus:border-pink-500"
              />
            </div>
            <div className="sm:col-span-3">
              <button
                type="button"
                onClick={handleAddCustomHelpLink}
                className="w-full h-full py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add & Redirect</span>
              </button>
            </div>
          </div>

          {savedLinks.length > 0 && (
            <div className="space-y-2 pt-2">
              {savedLinks.map((item) => {
                const normalizedItemUrl = normalizeRedirectUrl(item.url);
                const isPrimary = normalizedItemUrl === currentNormalizedUrl;
                return (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2.5 text-xs ${
                      isPrimary
                        ? 'bg-pink-950/30 border-pink-500/50'
                        : 'bg-slate-900/90 border-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{item.title || 'Help Center Link'}</span>
                        {isPrimary && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Primary Redirect
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-cyan-300 truncate mt-0.5">
                        {normalizedItemUrl}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!isPrimary && (
                        <button
                          type="button"
                          onClick={() => handleSavePrimaryHelpLink(normalizedItemUrl)}
                          className="px-2.5 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/30 text-pink-300 border border-pink-500/30 text-[10px] font-bold cursor-pointer"
                        >
                          Set Primary Redirect
                        </button>
                      )}
                      <a
                        href={normalizedItemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold flex items-center gap-1"
                      >
                        <span>Open</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomHelpLink(item.id)}
                        className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                        title="Remove Link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  };

  if (!isAdminAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col justify-center items-center p-4 relative overflow-hidden font-sans">
        {/* Ambient lighting effects */}
        <div className="absolute top-1/4 -left-32 w-96 h-96 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 -right-32 w-96 h-96 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="w-full max-w-md relative z-10">
          {/* Logo & Header */}
          <div className="text-center mb-6">
            <div className="inline-block relative mb-3">
              <img
                src="/logo.png"
                alt="Nexa AI Official Logo"
                className="w-24 h-24 object-contain mx-auto drop-shadow-2xl select-none"
              />
              <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-emerald-500 border-2 border-slate-900 flex items-center justify-center">
                <Check className="w-3 h-3 text-white" />
              </span>
            </div>
            <h1
              className={`text-2xl font-black tracking-tight bg-clip-text text-transparent ${
                isAgentPortal
                  ? 'bg-gradient-to-r from-violet-400 via-indigo-200 to-cyan-300'
                  : 'bg-gradient-to-r from-emerald-400 via-teal-200 to-cyan-300'
              }`}
            >
              {isAgentPortal ? 'Nexa AI Agent Portal' : 'Nexa AI Master Admin'}
            </h1>
            <p className="text-xs text-slate-400 mt-1 flex items-center justify-center gap-1.5 font-medium">
              <span
                className={`w-2 h-2 rounded-full animate-pulse ${
                  isAgentPortal ? 'bg-violet-400' : 'bg-emerald-400'
                }`}
              />
              {isAgentPortal
                ? 'Authorized Sub-Admin Staff Login Only'
                : 'Restricted Master Console • Username & Password Required'}
            </p>
          </div>

          {/* Login / First-Run Setup Card */}
          <div className="rounded-3xl bg-slate-900/90 backdrop-blur-xl border border-slate-800 p-6 sm:p-8 shadow-2xl shadow-black/80 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Lock className={`w-4 h-4 ${isAgentPortal ? 'text-violet-400' : 'text-emerald-400'}`} />
                <span className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  {!isAgentPortal && masterAuthStatus.loaded && !masterAuthStatus.initialized && !masterAuthStatus.envManaged
                    ? 'First-Time Master Setup'
                    : isAgentPortal
                    ? 'Agent Staff Gateway'
                    : 'Master Admin Gateway'}
                </span>
              </div>
              <span
                className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-full border ${
                  isAgentPortal
                    ? 'bg-violet-500/10 border-violet-500/30 text-violet-300'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                }`}
              >
                {isAgentPortal ? '/agent' : '/admin'}
              </span>
            </div>

            {adminAuthError && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400" />
                <span>{adminAuthError}</span>
              </div>
            )}

            {isCheckingSession || (!isAgentPortal && !masterAuthStatus.loaded) ? (
              <div className="py-8 text-center text-xs text-slate-400">
                {isCheckingSession
                  ? 'Restoring secure session...'
                  : 'Checking Master Admin gateway...'}
              </div>
            ) : !isAgentPortal && !masterAuthStatus.initialized && !masterAuthStatus.envManaged ? (
              <form onSubmit={handleMasterFirstRunSetup} className="space-y-4" autoComplete="off">
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-[11px] text-emerald-200 leading-relaxed">
                  Set your permanent Master Admin <strong>Username</strong> and <strong>Password</strong> below. This one-time setup locks automatically once saved.
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Create Master Admin Username
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={40}
                      value={adminUsernameInput}
                      onChange={(e) => {
                        setAdminUsernameInput(e.target.value);
                        if (adminAuthError) setAdminAuthError('');
                      }}
                      placeholder="e.g. master_admin"
                      autoComplete="off"
                      autoFocus
                      className="w-full px-4 py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                    />
                    <Users className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Create Master Password (min 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showAdminPin ? 'text' : 'password'}
                      required
                      minLength={6}
                      value={adminPinInput}
                      onChange={(e) => {
                        setAdminPinInput(e.target.value);
                        if (adminAuthError) setAdminAuthError('');
                      }}
                      placeholder="Enter strong password"
                      autoComplete="new-password"
                      className="w-full px-4 py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPin(!showAdminPin)}
                      className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Confirm Master Password
                  </label>
                  <input
                    type={showAdminPin ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={adminConfirmPassInput}
                    onChange={(e) => {
                      setAdminConfirmPassInput(e.target.value);
                      if (adminAuthError) setAdminAuthError('');
                    }}
                    placeholder="Re-enter password"
                    autoComplete="new-password"
                    className="w-full px-4 py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors font-mono"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    isVerifyingAuth ||
                    adminUsernameInput.trim().length < 3 ||
                    adminPinInput.trim().length < 6 ||
                    !adminConfirmPassInput.trim()
                  }
                  className="w-full py-3.5 rounded-xl text-white font-bold text-sm tracking-wide transition-all shadow-lg active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-emerald-950/50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isVerifyingAuth ? 'Creating Account...' : 'Create Master Admin & Sign In'}</span>
                </button>
              </form>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-4" autoComplete="off">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    {isAgentPortal ? 'Agent Username' : 'Admin Username'}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={adminUsernameInput}
                      onChange={(e) => {
                        setAdminUsernameInput(e.target.value);
                        if (adminAuthError) setAdminAuthError('');
                      }}
                      placeholder={isAgentPortal ? 'Enter agent username' : 'Enter admin username'}
                      autoComplete="username"
                      autoFocus
                      className={`w-full px-4 py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors font-mono ${
                        isAgentPortal ? 'focus:border-violet-500' : 'focus:border-emerald-500'
                      }`}
                    />
                    <Users className="w-4 h-4 text-slate-400 absolute right-3.5 top-3.5" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-300">
                      {isAgentPortal ? 'Agent Password' : 'Admin Password'}
                    </label>
                  </div>
                  <div className="relative">
                    <input
                      type={showAdminPin ? 'text' : 'password'}
                      required
                      value={adminPinInput}
                      onChange={(e) => {
                        setAdminPinInput(e.target.value);
                        if (adminAuthError) setAdminAuthError('');
                      }}
                      placeholder={isAgentPortal ? 'Enter agent password' : 'Enter admin password'}
                      autoComplete="current-password"
                      className={`w-full px-4 py-3 rounded-xl bg-slate-800/80 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none transition-colors font-mono tracking-wider ${
                        isAgentPortal ? 'focus:border-violet-500' : 'focus:border-emerald-500'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPin(!showAdminPin)}
                      className="absolute right-3.5 top-3.5 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                    >
                      {showAdminPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isVerifyingAuth || !adminUsernameInput.trim() || !adminPinInput.trim()}
                  className={`w-full py-3.5 rounded-xl text-white font-bold text-sm tracking-wide transition-all shadow-lg active:scale-[0.99] flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                    isAgentPortal
                      ? 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 shadow-violet-950/50'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 shadow-emerald-950/50'
                  }`}
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {isVerifyingAuth
                      ? 'Verifying...'
                      : isAgentPortal
                      ? 'Sign In to Agent Portal'
                      : 'Sign In to Master Admin'}
                  </span>
                </button>
              </form>
            )}

            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') {
                    window.history.pushState({}, '', '/');
                  }
                  setIsAdminView(false);
                }}
                className="text-slate-400 hover:text-white transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>← Back to User App</span>
              </button>
              <span className="text-[10px] text-slate-500 font-mono">
                SSL 256-Bit Encrypted
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-slate-950 text-slate-100 pb-16 font-sans">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img
            src="/logo.png"
            alt="Nexa AI Console"
            className="w-12 h-12 object-contain drop-shadow-md select-none shrink-0"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-black tracking-tight bg-gradient-to-r from-emerald-400 to-teal-200 bg-clip-text text-transparent">
                Nexa AI Console
              </h1>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                  isAgentPortal
                    ? 'bg-violet-500/15 border-violet-500/30 text-violet-300'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400'
                }`}
              >
                {isAgentPortal ? 'Agent Portal' : 'Full Control'}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono font-bold">
                {isAgentPortal ? '/agent' : '/admin'}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Cloud Database: Live Connected • Direct Route:{' '}
              <span className="font-mono text-cyan-400">{isAgentPortal ? '/agent' : '/admin'}</span>
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') {
                const portalPath = isAgentPortal ? '/agent' : '/admin';
                const portalUrl = `${window.location.origin}${portalPath}`;
                navigator.clipboard.writeText(portalUrl);
                showToast(`Copied portal URL: ${portalUrl}`, 'success');
              }
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-cyan-500/30 cursor-pointer"
            title={isAgentPortal ? 'Copy /agent URL link' : 'Copy /admin URL link'}
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAgentPortal ? 'Copy /agent Link' : 'Copy /admin Link'}</span>
            <span className="sm:hidden">{isAgentPortal ? '/agent' : '/admin'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              loadAdminUsers();
              loadAdminTransactions();
              loadAdminOrders();
              showToast('Data refreshed from Firestore & server', 'info');
            }}
            className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold flex items-center gap-1.5 transition-colors border border-slate-700"
            title="Refresh from cloud"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => setIsAdminView(false)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-bold transition-all shadow-md shadow-teal-900/40"
            title="Return to user platform (/)"
          >
            <Smartphone className="w-4 h-4" />
            <span>Switch to User App (/)</span>
          </button>

          {adminSession && (
            <div
              className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-bold ${
                adminSession.isMaster
                  ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  : 'bg-violet-500/15 border-violet-500/35 text-violet-300'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{adminSession.displayName}</span>
              <span className="text-[10px] opacity-80">({adminSession.roleName})</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleAdminLogout}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 hover:text-rose-200 border border-rose-500/30 text-xs font-bold transition-all cursor-pointer"
            title="Lock & Logout Admin Session"
          >
            <LogOut className="w-3.5 h-3.5 text-rose-400" />
            <span className="hidden sm:inline">Lock Admin</span>
          </button>
        </div>
      </header>

      {/* Main KPI Summary Bar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-md">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-400" />
              <span>Total Users</span>
            </div>
            <div className="mt-1 text-xl font-black text-white">{totalUsersCount}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Registered Accounts</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-md">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <ArrowDownToLine className="w-3.5 h-3.5 text-emerald-400" />
              <span>Pending Deposits</span>
            </div>
            <div className="mt-1 text-xl font-black text-amber-400">{pendingRecharges.length}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Need Approval</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-md">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <ArrowUpFromLine className="w-3.5 h-3.5 text-rose-400" />
              <span>Pending Payouts</span>
            </div>
            <div className="mt-1 text-xl font-black text-rose-400">{pendingWithdrawals.length}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Need Payout</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-md">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-teal-400" />
              <span>Total Deposits ($)</span>
            </div>
            <div className="mt-1 text-xl font-black text-emerald-400">${totalRechargeCompleted.toFixed(0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Completed</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-md">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-cyan-400" />
              <span>Total Paid Out ($)</span>
            </div>
            <div className="mt-1 text-xl font-black text-cyan-400">${totalWithdrawalCompleted.toFixed(0)}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Successful Cashouts</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800/80 shadow-md">
            <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-purple-400" />
              <span>Active Plans</span>
            </div>
            <div className="mt-1 text-xl font-black text-purple-400">{products.length}</div>
            <div className="text-[10px] text-slate-500 mt-0.5">Listed Projects</div>
          </div>
        </div>

        {/* All Users Live Wallet Balances Total Strip (Charge Balance & Withdrawal Balance) */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-amber-950/35 border border-amber-500/30 shadow-md flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span>All Users Charge Balance</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-black font-mono text-white">
                  ${totalChargedSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs font-mono font-bold text-amber-300">
                  ₹{Math.round(totalChargedSum * 100).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Total Recharge Wallet across {usersWithChargedBalanceCount} / {totalUsersCount} users
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950/35 border border-emerald-500/30 shadow-md flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 shrink-0" />
                <span>All Users Withdrawal Balance</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-black font-mono text-white">
                  ${totalWithdrawalSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-300">
                  ₹{Math.round(totalWithdrawalSum * 100).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Total Payout Wallet across {usersWithWithdrawalBalanceCount} / {totalUsersCount} users
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-sky-950/35 border border-sky-500/30 shadow-md flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span>Total Combined User Balance</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                <span className="text-2xl font-black font-mono text-white">
                  ${totalCombinedWalletSum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
                <span className="text-xs font-mono font-bold text-sky-300">
                  ₹{Math.round(totalCombinedWalletSum * 100).toLocaleString('en-IN')}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Charge + Withdrawal total across all {totalUsersCount} accounts
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation Pill Bar (Filtered by Role-Based Sub-Admin Permissions) */}
        <div className="mt-6 flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-none border-b border-slate-800">
          {canAccessTab('users') && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('users')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                  activeTab === 'users'
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Users & Balances ({adminUsers.length})</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setActiveTab('users');
                  setTargetRelinkUserId('');
                  setSelectedUplineUserId('');
                  setRelinkCustomCode('');
                  setShowRelinkModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 shadow-sm cursor-pointer"
                title="Re-link Upliner / Change Sponsor for Members"
              >
                <UserCheck className="w-3.5 h-3.5 text-orange-400" />
                <span>Re-link Upliner</span>
              </button>
            </>
          )}

          {canAccessTab('orders') && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('orders');
                loadAdminOrders();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'orders'
                  ? 'bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-md shadow-emerald-900/40 ring-1 ring-white/20'
                  : 'text-teal-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-teal-400" />
              <span>User Orders & Contracts ({adminOrders.length})</span>
              {adminOrders.filter((o) => o.status === 'active').length > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[9px] font-black bg-emerald-400 text-slate-950">
                  {adminOrders.filter((o) => o.status === 'active').length} Active
                </span>
              )}
            </button>
          )}

          {canAccessTab('recharges') && (
            <button
              type="button"
              onClick={() => setActiveTab('recharges')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'recharges'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ArrowDownToLine className="w-3.5 h-3.5" />
              <span>Add Money {pendingRecharges.length > 0 && `(${pendingRecharges.length})`}</span>
            </button>
          )}

          {canAccessTab('withdrawals') && (
            <button
              type="button"
              onClick={() => setActiveTab('withdrawals')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'withdrawals'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ArrowUpFromLine className="w-3.5 h-3.5" />
              <span>Withdrawals {pendingWithdrawals.length > 0 && `(${pendingWithdrawals.length})`}</span>
            </button>
          )}

          {canAccessTab('kyc') && (
            <button
              type="button"
              onClick={() => setActiveTab('kyc')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'kyc'
                  ? 'bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-md shadow-indigo-900/40 ring-1 ring-white/20'
                  : 'text-indigo-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              <span>KYC Verification</span>
            </button>
          )}

          {canAccessTab('antifraud') && (
            <button
              type="button"
              onClick={() => setActiveTab('antifraud')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'antifraud'
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-md shadow-rose-900/40 ring-1 ring-white/20'
                  : 'text-rose-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
              <span>Fake ID / IP Detector</span>
            </button>
          )}

          {canAccessTab('p2p') && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('p2p');
                loadAdminP2PHistory();
              }}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'p2p'
                  ? 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white shadow-md shadow-cyan-900/30 ring-1 ring-white/20'
                  : 'text-cyan-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-300" />
              <span>
                P2P Transfers & History ({p2pStats.totalTransfers || Math.ceil(p2pAdminTxs.length / 2)})
              </span>
            </button>
          )}

          {canAccessTab('products') && (
            <button
              type="button"
              onClick={() => setActiveTab('products')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'products'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Plans & Flash Sales ({products.length})</span>
            </button>
          )}

          {canAccessTab('shop') && (
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'shop'
                  ? 'bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-md shadow-teal-900/40 ring-1 ring-white/20'
                  : 'text-emerald-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
              <span>E-Commerce Shop</span>
            </button>
          )}

          {canAccessTab('banners') && (
            <button
              type="button"
              onClick={() => setActiveTab('banners')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'banners'
                  ? 'bg-gradient-to-r from-teal-500 to-emerald-600 text-white shadow-md shadow-teal-900/40 ring-1 ring-white/20'
                  : 'text-teal-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5 text-teal-400" />
              <span>Home Banners Slider ({platformSettings.homeBanners?.length || 4})</span>
            </button>
          )}

          {canAccessTab('admob') && (
            <button
              type="button"
              onClick={() => setActiveTab('admob')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'admob'
                  ? 'bg-gradient-to-r from-cyan-500 to-emerald-600 text-white shadow-md shadow-cyan-900/40 ring-1 ring-white/20'
                  : 'text-cyan-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <MonitorSmartphone className="w-3.5 h-3.5 text-cyan-400" />
              <span>Google AdSense</span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                  platformSettings.isAdMobEnabled === false
                    ? 'bg-slate-800 text-slate-400'
                    : platformSettings.adMobTestMode === false
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-amber-500/25 text-amber-200'
                }`}
              >
                {platformSettings.isAdMobEnabled === false
                  ? 'OFF'
                  : platformSettings.adMobTestMode === false
                  ? 'LIVE'
                  : 'TEST'}
              </span>
            </button>
          )}

          {canAccessTab('notifications') && (
            <button
              type="button"
              onClick={() => setActiveTab('notifications')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'notifications'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-md shadow-amber-900/40 ring-1 ring-white/20'
                  : 'text-amber-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Send className="w-3.5 h-3.5 text-amber-300" />
              <span>Push Notification Center</span>
            </button>
          )}

          {canAccessTab('subadmins') && (
            <button
              type="button"
              onClick={() => setActiveTab('subadmins')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'subadmins'
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-900/40 ring-1 ring-white/20'
                  : 'text-violet-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-violet-300" />
              <span>Role-Based Sub-Admins</span>
            </button>
          )}

          {canAccessTab('settings') && (
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'settings'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Financial & System Toggles</span>
            </button>
          )}

          {canAccessTab('notices') && (
            <button
              type="button"
              onClick={() => setActiveTab('notices')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'notices'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Official Notices ({notices.length})</span>
            </button>
          )}

          {canAccessTab('promos') && (
            <button
              type="button"
              onClick={() => setActiveTab('promos')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'promos'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black shadow-md shadow-amber-900/40 ring-1 ring-white/20'
                  : 'text-amber-300 hover:text-white hover:bg-slate-900'
              }`}
            >
              <Gift className="w-3.5 h-3.5 text-amber-400" />
              <span>Gift Cards & Promo Vouchers ({promoCodes.length})</span>
            </button>
          )}

          {canAccessTab('otp') && (
            <button
              type="button"
              onClick={() => setActiveTab('otp')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'otp'
                  ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black shadow-md shadow-amber-900/40 ring-1 ring-white/20'
                  : 'text-amber-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>OTP & SMS Settings (Admin Control)</span>
            </button>
          )}

          {canAccessTab('helpcenter') && (
            <button
              type="button"
              onClick={() => setActiveTab('helpcenter')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                activeTab === 'helpcenter'
                  ? 'bg-gradient-to-r from-pink-600 to-rose-600 text-white font-black shadow-md shadow-pink-900/40 ring-1 ring-white/20'
                  : 'text-pink-400 hover:text-white hover:bg-slate-900'
              }`}
            >
              <HelpCircle className="w-3.5 h-3.5 text-pink-300" />
              <span>Help Desk & Tickets</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        {/* ========================================================= */}
        {/* TAB 1: USERS MANAGEMENT & BALANCE CONTROL */}
        {/* ========================================================= */}
        {activeTab === 'users' && (
          <div className="space-y-4">
            {/* Search & Filter Toolbar */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <div className="relative w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={userSearchQuery}
                    onChange={(e) => setUserSearchQuery(e.target.value)}
                    placeholder="Search by Mobile, Nickname, or User ID..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value as any)}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="frozen">Frozen Only</option>
                </select>

                <button
                  type="button"
                  onClick={handleOpenAddUserModal}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-xs font-black text-white transition-all shadow-lg shadow-emerald-900/40 ring-1 ring-emerald-400/30 cursor-pointer"
                  title="Directly create and save a new user account in the database"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Add New User</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadBackup}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 transition-colors shadow-sm"
                  title="Download offline backup of all registered users"
                >
                  <Download className="w-3.5 h-3.5 text-teal-400" />
                  <span>Backup JSON</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (window.confirm('Are you sure you want to reset all user balances (Recharge Balance, Withdrawal Balance, Revenue, Commission) to $0? This will set them to $0 in both the database and server.')) {
                      try {
                        const res = await fetch('/api/admin/users/reset-all-balances', { method: 'POST' });
                        if (res.ok) {
                          await dbService.resetAllUsersBalancesInFirestore();
                          await loadAdminUsers();
                          showToast('All user balances have been reset to $0 successfully!', 'success');
                        } else {
                          showToast('Error resetting user balances', 'error');
                        }
                      } catch {
                        showToast('Network error: Could not reset user balances', 'error');
                      }
                    }
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/40 text-xs font-bold text-rose-300 transition-all shadow-sm cursor-pointer"
                  title="Reset all users balances to 0 in SQL and memory"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-rose-400" />
                  <span>Reset Balances ($0)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTargetRelinkUserId('');
                    setSelectedUplineUserId('');
                    setRelinkCustomCode('');
                    setShowRelinkModal(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-xs font-black text-white transition-all shadow-md shadow-orange-900/40 ring-1 ring-orange-400/40 cursor-pointer"
                  title="Assign or change the upline sponsor for any member"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Re-link Upliner</span>
                </button>

                <div className="text-xs text-slate-400 px-2 font-mono">
                  Showing {filteredUsers.length} of {adminUsers.length} users
                </div>
              </div>
            </div>

            {/* Permanent Storage Info Banner */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/80 via-slate-900 to-teal-950/80 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>Permanent User Database Active</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      Auto-Saved Forever
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Every user's full profile, bank account details, and <strong>Password</strong> are permanently stored here. No user is ever deleted unless an Admin explicitly clicks <strong>Delete</strong>.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleOpenAddUserModal}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-md transition-colors shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add User</span>
              </button>
            </div>

            {/* Users Table */}
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-3 text-center w-14">Series #</th>
                      <th className="py-3 px-4">User Full Profile</th>
                      <th className="py-3 px-3">Live Location Link</th>
                      <th className="py-3 px-3">Password</th>
                      <th className="py-3 px-3">VIP</th>
                      <th className="py-3 px-3">Charged (Deposit)</th>
                      <th className="py-3 px-3">Withdrawal Bal</th>
                      <th className="py-3 px-3">Product Revenue</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="py-12 text-center text-slate-500">
                          No users found matching query
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u, idx) => {
                        const isFrozen = u.status === 'frozen';
                        const displayPassword = u.password || 'password123';
                        const joinSerialNo = userJoinSerialMap.get(u.id) ?? (filteredUsers.length - idx);
                        const joinMs = getUserJoinTimestampMs(u);
                        const isNewJoin = joinMs > 0 && Date.now() - joinMs <= 24 * 60 * 60 * 1000;
                        const cleanUPhone = String(u.phone || '').replace(/\D/g, '').slice(-10);
                        const liveLoc =
                          userLiveLocations[u.id] ||
                          (cleanUPhone.length === 10 ? userLiveLocations[`phone:${cleanUPhone}`] : undefined);
                        const liveTrackFullUrl =
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/admin?trackUser=${encodeURIComponent(u.id)}`
                            : `/admin?trackUser=${encodeURIComponent(u.id)}`;
                        const directMapsUrl =
                          liveLoc?.hasLiveLocation && liveLoc.latitude !== null && liveLoc.longitude !== null
                            ? liveLoc.googleMapsUrl || `https://www.google.com/maps?q=${liveLoc.latitude},${liveLoc.longitude}`
                            : '';
                        return (
                          <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-3 text-center align-top">
                              <div className="inline-flex flex-col items-center gap-0.5 mt-0.5">
                                <span className={`font-mono font-extrabold text-xs tabular-nums ${idx === 0 ? 'text-emerald-400' : 'text-slate-300'}`}>
                                  #{joinSerialNo}
                                </span>
                                {isNewJoin && (
                                  <span className="text-[9px] font-black uppercase tracking-wider text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-1.5 py-0.2 rounded">
                                    NEW
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-start gap-3">
                                <button
                                  type="button"
                                  onClick={() =>
                                    isCustomAvatarImage(u.avatar) ? setPreviewUserAvatar(u) : openEditUser(u)
                                  }
                                  className="relative w-10 h-10 rounded-xl bg-teal-800/40 border border-teal-600/40 hover:border-amber-400 text-teal-300 font-bold flex items-center justify-center text-xs shrink-0 mt-0.5 overflow-hidden group cursor-pointer transition-colors"
                                  title={
                                    isCustomAvatarImage(u.avatar)
                                      ? 'Click to view or change user profile photo'
                                      : 'Click to upload profile photo for this user'
                                  }
                                >
                                  {isCustomAvatarImage(u.avatar) ? (
                                    <img
                                      src={u.avatar}
                                      alt={`${u.nickname || 'User'} Profile`}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <span>{u.avatar || 'HD'}</span>
                                  )}
                                </button>
                                <div className="space-y-0.5">
                                  <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                                    <span>{u.nickname || 'Member'}</span>
                                    {u.role === 'admin' && (
                                      <span className="px-1.5 py-0.2 text-[9px] bg-emerald-500/20 text-emerald-300 rounded font-bold">
                                        ADMIN
                                      </span>
                                    )}
                                    <span className="text-[10px] font-normal text-emerald-400/90 bg-emerald-500/10 px-1.5 py-0.2 rounded border border-emerald-500/20">
                                      Permanent
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-slate-300 font-mono flex items-center gap-2 flex-wrap">
                                    <span className="text-white font-bold">+91 {u.phone}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard?.writeText(u.phone);
                                        showToast(`Copied mobile: ${u.phone}`, 'info');
                                      }}
                                      className="p-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white"
                                      title="Copy Phone"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                    </button>
                                    <span>•</span>
                                    <span>ID: {u.id}</span>
                                    <span>•</span>
                                    <span className="text-amber-400 font-bold bg-amber-500/10 px-1 rounded">
                                      Ref: {u.invitationCode || '—'}
                                    </span>
                                  </div>
                                  {joinMs > 0 && (
                                    <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                                      <Clock className="w-2.5 h-2.5 text-teal-400 shrink-0" />
                                      <span>Joined: {formatISTDateTime(joinMs)}</span>
                                    </div>
                                  )}
                                  <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-mono mt-0.5">
                                    {u.invitedBy ? (
                                      <div className="text-teal-400 flex items-center gap-1">
                                        <span>Invited by:</span>
                                        <strong className="text-emerald-300">{u.inviterName || 'Sponsor'}</strong>
                                        <span>({u.invitedBy})</span>
                                      </div>
                                    ) : (
                                      <span className="text-slate-400">Direct User (No Sponsor)</span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTargetRelinkUserId(u.id);
                                        setSelectedUplineUserId('');
                                        setRelinkCustomCode(u.invitedBy || '');
                                        setShowRelinkModal(true);
                                      }}
                                      className="px-1.5 py-0.5 rounded bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/30 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                      title={`Re-link or change sponsor for ${u.nickname || u.phone}`}
                                    >
                                      <UserCheck className="w-2.5 h-2.5 text-orange-400" />
                                      <span>Re-link</span>
                                    </button>
                                  </div>
                                  {u.bankDetails?.accountNumber && (
                                    <div className="text-[10px] text-cyan-300 font-mono bg-slate-950/70 px-2 py-0.5 rounded border border-slate-800 inline-flex items-center gap-1.5 mt-0.5">
                                      <Building2 className="w-3 h-3 text-teal-400 shrink-0" />
                                      <span>
                                        {u.bankDetails.bankName || 'Bank'}: {u.bankDetails.accountNumber} ({u.bankDetails.ifscCode})
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 max-w-[220px] align-top">
                              {liveLoc?.hasLiveLocation && liveLoc.latitude !== null && liveLoc.longitude !== null ? (
                                <div className="space-y-1.5">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-black">
                                      <MapPin className="w-2.5 h-2.5" />
                                      {liveLoc.isOnline ? 'GPS LIVE' : 'LAST GPS'}
                                    </span>
                                    {liveLoc.locationAccuracy !== null && (
                                      <span className="text-[10px] font-mono text-slate-400">
                                        ±{liveLoc.locationAccuracy}m
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[10px] text-slate-200 leading-snug line-clamp-2">
                                    {liveLoc.locationAddress ||
                                      `${liveLoc.latitude.toFixed(5)}, ${liveLoc.longitude.toFixed(5)}`}
                                  </div>
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <a
                                      href={directMapsUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-teal-600/25 hover:bg-teal-600/40 border border-teal-500/40 text-teal-200 text-[10px] font-bold transition-colors"
                                      title="Open live GPS pin in Google Maps"
                                    >
                                      <ExternalLink className="w-2.5 h-2.5" />
                                      <span>Open Maps</span>
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTrackUserIdForMap(u.id);
                                        setActiveTab('antifraud');
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-[10px] font-bold transition-colors cursor-pointer"
                                      title="Track live on Admin interactive map"
                                    >
                                      <Navigation className="w-2.5 h-2.5" />
                                      <span>Live Map</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard?.writeText(liveTrackFullUrl);
                                        showToast(`Live tracking link copied for ${u.nickname || u.phone}!`, 'info');
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold transition-colors cursor-pointer"
                                      title="Copy direct live location tracking link"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                      <span>Copy Link</span>
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-1.5">
                                  <span
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                      liveLoc?.locationPermission === 'denied'
                                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/35'
                                        : 'bg-slate-800/80 text-slate-400 border-slate-700'
                                    }`}
                                  >
                                    <MapPin className="w-2.5 h-2.5" />
                                    {liveLoc?.locationPermission === 'denied'
                                      ? 'GPS BLOCKED'
                                      : 'WAITING LOGIN GPS'}
                                  </span>
                                  <div className="flex items-center gap-1 flex-wrap">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setTrackUserIdForMap(u.id);
                                        setActiveTab('antifraud');
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold transition-colors cursor-pointer"
                                      title="Open live GPS tracker for this user"
                                    >
                                      <Navigation className="w-2.5 h-2.5 text-teal-400" />
                                      <span>Live Map</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard?.writeText(liveTrackFullUrl);
                                        showToast(`Live tracker link copied for ${u.nickname || u.phone}!`, 'info');
                                      }}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[10px] font-bold transition-colors cursor-pointer"
                                      title="Copy live location link for this user"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                      <span>Copy Link</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30">
                                <KeyRound className="w-3 h-3 text-amber-400 shrink-0" />
                                <span className="font-mono font-black text-amber-300 text-xs tracking-wide select-all">
                                  {displayPassword}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(displayPassword);
                                    showToast(`Copied password for ${u.nickname || u.phone}: ${displayPassword}`, 'success');
                                  }}
                                  className="p-1 rounded hover:bg-amber-500/20 text-amber-300 hover:text-white transition-colors"
                                  title="Copy User Password"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
                                VIP {u.vipLevel || 0}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-emerald-400">
                              ${(u.rechargeBalance || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-cyan-400">
                              ${(u.withdrawalBalance || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-3 font-mono font-bold text-slate-300">
                              ${(u.productRevenue || 0).toFixed(2)}
                            </td>
                            <td className="py-3 px-3">
                              {isFrozen ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                                  <Lock className="w-2.5 h-2.5" /> Frozen
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                                  <Check className="w-2.5 h-2.5" /> Active
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditUser(u)}
                                  className="px-2.5 py-1.5 rounded-lg bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border border-teal-500/30 font-bold text-[11px] flex items-center gap-1 transition-colors"
                                  title="View & Edit Full User Details, Password & Balances"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Full Details</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setP2pSearchQuery(u.id || u.phone || '');
                                    setActiveTab('p2p');
                                    loadAdminP2PHistory();
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 font-bold text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                                  title={`View P2P history for ${u.nickname || u.phone}`}
                                >
                                  <ArrowLeftRight className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>P2P</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTargetRelinkUserId(u.id);
                                    setSelectedUplineUserId('');
                                    setRelinkCustomCode(u.invitedBy || '');
                                    setShowRelinkModal(true);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/40 font-bold text-[11px] flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
                                  title="Re-link Upliner / Change Sponsor"
                                >
                                  <UserCheck className="w-3.5 h-3.5 text-orange-400" />
                                  <span>Re-link</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleFreezeUser(u)}
                                  className={`p-1.5 rounded-lg transition-colors ${
                                    isFrozen
                                      ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                                      : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                                  }`}
                                  title={isFrozen ? 'Unfreeze Account' : 'Freeze Account'}
                                >
                                  {isFrozen ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResetUserPassword(u)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 transition-colors"
                                  title="Quick Change Password"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                                 <button
                                  type="button"
                                  onClick={() => setUserToDelete(u)}
                                  className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors border border-rose-500/20"
                                  title="Admin Only: Permanently Delete User"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: USER ORDERS & CONTRACTS CONTROL CENTER (ADMIN FULL CONTROL) */}
        {/* ========================================================= */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {/* Permanent SQL Storage Status Banner */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/30 flex items-center justify-between gap-3 shadow-lg">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <span>SQLite Relational SQL Storage Active</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-mono border border-emerald-500/30">
                      PERMANENT PERSISTENCE
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Orders are permanently saved in SQLite SQL Database &amp; disk backup. Automatic deletion is completely disabled.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    loadAdminOrders();
                    showToast('Live orders reloaded from SQL database!', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600/30 hover:bg-emerald-600/50 border border-emerald-500/40 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Sync SQL</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    if (window.confirm('Are you sure you want to permanently purge all old/demo orders from the database and server? Only real orders purchased by actual users will be preserved.')) {
                      try {
                        const res = await fetch('/api/admin/orders/purge-all-orders', { method: 'POST' });
                        if (res.ok) {
                          await loadAdminOrders();
                          showToast('All demo orders have been permanently removed from the database and server!', 'success');
                        }
                      } catch {
                        showToast('Error purging demo orders', 'error');
                      }
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/40 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
                  title="Purge all demo orders"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Purge Demo Orders</span>
                </button>
              </div>
            </div>

            {/* Top Metrics Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5 text-teal-400" />
                  <span>Total User Orders</span>
                </div>
                <div className="mt-1 text-xl font-black text-white">{adminOrders.length}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Purchased by Users</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Capital Invested</span>
                </div>
                <div className="mt-1 text-xl font-black text-emerald-400">
                  ${adminOrders.reduce((sum, o) => sum + (Number(o.price) || 0), 0).toFixed(2)}
                </div>
                <div className="text-[10px] text-teal-300 font-mono mt-0.5">
                  ₹{(adminOrders.reduce((sum, o) => sum + (Number(o.price) || 0), 0) * 100).toLocaleString('en-IN')} INR
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Daily Yield Scheduled</span>
                </div>
                <div className="mt-1 text-xl font-black text-cyan-400">
                  ${adminOrders.filter((o) => o.status === 'active').reduce((sum, o) => sum + (Number(o.dailyEarnings) || 0), 0).toFixed(2)}
                  <span className="text-xs font-normal text-slate-400">/day</span>
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">Across Active Contracts</div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-lg">
                <div className="text-[11px] font-medium text-slate-400 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-purple-400" />
                  <span>Contract Statuses</span>
                </div>
                <div className="mt-1 text-xs font-bold text-slate-300 flex items-center gap-2 flex-wrap">
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-mono">
                    {adminOrders.filter((o) => o.status === 'active').length} Active
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono">
                    {adminOrders.filter((o) => o.status === 'paused').length} Paused
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono">
                    {adminOrders.filter((o) => o.status === 'completed').length} Done
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 mt-1">
                  Accrued: ${adminOrders.reduce((sum, o) => sum + (Number(o.totalAccrued) || 0), 0).toFixed(2)}
                </div>
              </div>
            </div>

            {/* Toolbar: Search, Filters & Quick Toggles */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3 shadow-xl">
              <div className="flex items-center gap-2 flex-1 min-w-[260px]">
                <div className="relative w-full">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearchQuery}
                    onChange={(e) => setOrderSearchQuery(e.target.value)}
                    placeholder="Search by User Mobile, Nickname, Order ID (ord-xxxx), or Product..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-800/80 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 font-sans"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value as any)}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none"
                >
                  <option value="all">All Orders ({adminOrders.length})</option>
                  <option value="active">Active ({adminOrders.filter((o) => o.status === 'active').length})</option>
                  <option value="paused">Paused ({adminOrders.filter((o) => o.status === 'paused').length})</option>
                  <option value="pending_approval">Pending Approval ({adminOrders.filter((o) => o.status === 'pending_approval').length})</option>
                  <option value="completed">Completed ({adminOrders.filter((o) => o.status === 'completed').length})</option>
                  <option value="cancelled">Cancelled ({adminOrders.filter((o) => o.status === 'cancelled').length})</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    loadAdminOrders();
                    showToast('Orders refreshed from server!', 'info');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 transition-colors border border-slate-700"
                  title="Reload orders"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    try {
                      const blob = new Blob([JSON.stringify(adminOrders, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `nexa_orders_backup_${new Date().toISOString().split('T')[0]}.json`;
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                      showToast('Orders backup exported successfully!', 'success');
                    } catch {
                      showToast('Failed to export orders', 'error');
                    }
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-bold flex items-center gap-1.5 transition-colors border border-cyan-500/30"
                  title="Download all orders JSON backup"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export JSON</span>
                </button>
              </div>
            </div>

            {/* Orders List / Table */}
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/95 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-4">Order ID & User</th>
                      <th className="py-3 px-3">Product / Asset</th>
                      <th className="py-3 px-3">Financials</th>
                      <th className="py-3 px-3">24h Cooldown Timer (User Claim)</th>
                      <th className="py-3 px-3">Cycle Progress</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Admin Full Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {(() => {
                      const filtered = adminOrders.filter((ord) => {
                        const q = orderSearchQuery.toLowerCase().trim();
                        const matchesSearch =
                          !q ||
                          (ord.id && ord.id.toLowerCase().includes(q)) ||
                          (ord.productName && ord.productName.toLowerCase().includes(q)) ||
                          (ord.userPhone && ord.userPhone.includes(q)) ||
                          (ord.userNickname && ord.userNickname.toLowerCase().includes(q)) ||
                          (ord.userId && ord.userId.toLowerCase().includes(q));
                        const matchesStatus =
                          orderStatusFilter === 'all' || ord.status === orderStatusFilter;
                        return matchesSearch && matchesStatus;
                      });

                      if (filtered.length === 0) {
                        return (
                          <tr>
                            <td colSpan={7} className="py-12 text-center text-slate-500">
                              <ShoppingBag className="w-10 h-10 mx-auto text-slate-600 mb-2 opacity-50" />
                              <p className="font-semibold text-slate-400">No user investment orders match the current filter</p>
                              <p className="text-[11px] text-slate-500 mt-1">
                                {orderSearchQuery ? 'Try clearing your search query.' : 'When users buy products, they appear here instantly with full admin controls.'}
                              </p>
                            </td>
                          </tr>
                        );
                      }

                      return filtered.map((ord) => {
                        const claimStatus = getOrderClaimStatus(ord, orderLiveNow);
                        const progressPercent = ord.cycleDays > 0 ? Math.min(100, Math.round(((ord.daysElapsed || 0) / ord.cycleDays) * 100)) : 0;

                        return (
                          <tr key={ord.id} className="hover:bg-slate-800/40 transition-colors">
                            {/* Order ID & User info */}
                            <td className="py-3.5 px-4">
                              <div className="font-mono font-black text-white text-xs flex items-center gap-1.5">
                                <span>#{ord.id}</span>
                                {ord.approvedAt && (
                                  <span className="px-1.5 py-0.2 rounded text-[9px] bg-emerald-500/20 text-emerald-300 font-sans font-bold">
                                    Approved
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] font-bold text-teal-300 mt-1 flex items-center gap-1">
                                <span>{ord.userNickname || 'Investor'}</span>
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1 mt-0.5">
                                <span>+91 {ord.userPhone || '—'}</span>
                                {ord.userPhone && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(ord.userPhone || '');
                                      showToast(`Phone copied: ${ord.userPhone}`, 'info');
                                    }}
                                    className="hover:text-white"
                                    title="Copy Phone"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                  </button>
                                )}
                              </div>
                              <div className="text-[9px] font-mono text-slate-500 mt-0.5">
                                UID: {ord.userId} • Purchased: {ord.purchaseDate || '—'}
                              </div>
                            </td>

                            {/* Product Info */}
                            <td className="py-3.5 px-3">
                              <div className="font-bold text-white text-xs max-w-[200px] truncate" title={ord.productName}>
                                {ord.productName}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Plan Cycle: <strong className="text-slate-200">{ord.cycleDays} Days</strong>
                              </div>
                              {ord.adminNote && (
                                <div className="text-[9px] text-amber-300/80 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 mt-1 inline-block">
                                  Note: {ord.adminNote}
                                </div>
                              )}
                            </td>

                            {/* Financials */}
                            <td className="py-3.5 px-3 font-mono">
                              <div className="text-xs font-black text-emerald-400">
                                Price: ${Number(ord.price).toFixed(2)}
                              </div>
                              <div className="text-[11px] font-bold text-cyan-300">
                                Yield: +${Number(ord.dailyEarnings).toFixed(2)}/day
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Max Rev: ${Number(ord.totalRevenue).toFixed(2)}
                              </div>
                            </td>

                            {/* 24h Cooldown Timer (Live Claim Status) */}
                            <td className="py-3.5 px-3">
                              {ord.status === 'active' ? (
                                claimStatus.canClaim ? (
                                  <div className="space-y-1">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1 shadow-sm">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                                      <span>24h Elapsed: Ready!</span>
                                    </span>
                                    <div className="text-[10px] text-emerald-400 font-mono">
                                      User can claim on phone
                                    </div>
                                  </div>
                                ) : (
                                  <div className="space-y-1">
                                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 inline-flex items-center gap-1 font-mono">
                                      <Clock className="w-3 h-3 text-cyan-400 animate-spin" />
                                      <span>{formatCountdown(claimStatus.remainingMs)}</span>
                                    </span>
                                    <div className="text-[10px] text-slate-400 font-mono">
                                      Next: {formatCountdownHuman(claimStatus.remainingMs)}
                                    </div>
                                  </div>
                                )
                              ) : ord.status === 'paused' ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 inline-flex items-center gap-1">
                                  <Pause className="w-3 h-3" />
                                  <span>Timer Paused</span>
                                </span>
                              ) : ord.status === 'pending_approval' ? (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30 inline-flex items-center gap-1">
                                  <Clock className="w-3 h-3" />
                                  <span>Awaiting Approval</span>
                                </span>
                              ) : (
                                <span className="text-[10px] text-slate-500 font-mono">
                                  Term Ended
                                </span>
                              )}
                            </td>

                            {/* Cycle Progress */}
                            <td className="py-3.5 px-3">
                              <div className="flex items-center justify-between text-[10px] text-slate-300 mb-1 font-mono">
                                <span>Day {ord.daysElapsed || 0} / {ord.cycleDays}</span>
                                <span className="text-emerald-400 font-bold">{progressPercent}%</span>
                              </div>
                              <div className="w-24 h-1.5 bg-slate-800 rounded-full overflow-hidden border border-slate-700">
                                <div
                                  className="h-full bg-gradient-to-r from-teal-500 to-emerald-400 rounded-full transition-all duration-300"
                                  style={{ width: `${progressPercent}%` }}
                                />
                              </div>
                              <div className="text-[10px] font-mono text-slate-400 mt-1">
                                Earned: <strong className="text-emerald-400 font-bold">${Number(ord.totalAccrued || 0).toFixed(2)}</strong>
                              </div>
                            </td>

                            {/* Status */}
                            <td className="py-3.5 px-3">
                              {ord.status === 'active' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-400 border border-emerald-500/40">
                                  Active
                                </span>
                              )}
                              {ord.status === 'paused' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/40">
                                  Paused
                                </span>
                              )}
                              {ord.status === 'pending_approval' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-blue-500/20 text-blue-300 border border-blue-500/40 animate-pulse">
                                  Pending
                                </span>
                              )}
                              {ord.status === 'completed' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-400 border border-purple-500/40">
                                  Completed
                                </span>
                              )}
                              {ord.status === 'cancelled' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/40">
                                  Cancelled
                                </span>
                              )}
                            </td>

                            {/* ADMIN FULL CONTROLS */}
                            <td className="py-3.5 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                {/* 1. Force Dividend Payout Button */}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminPayoutOrderDividend(ord.id);
                                  }}
                                  className="p-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 transition-colors border border-emerald-500/30"
                                  title="Force Payout 1 Day's Dividend Now"
                                >
                                  <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                                </button>

                                {/* 2. Reset 24-Hour Timer Button */}
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await adminResetOrderTimer(ord.id);
                                  }}
                                  className="p-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-300 transition-colors border border-cyan-500/30"
                                  title="Reset 24h Cooldown (Allow user to claim immediately)"
                                >
                                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                                </button>

                                {/* 3. Pause / Resume Toggle Button */}
                                {ord.status === 'paused' ? (
                                  <button
                                    type="button"
                                    onClick={() => adminResumeOrder(ord.id)}
                                    className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 transition-colors border border-emerald-500/30"
                                    title="Resume Order (Unpause Daily Returns)"
                                  >
                                    <Play className="w-3.5 h-3.5 text-emerald-400" />
                                  </button>
                                ) : ord.status === 'active' ? (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const reason = prompt('Reason for pausing this contract (optional):', 'Paused by Administrator');
                                      if (reason !== null) {
                                        adminPauseOrder(ord.id, reason);
                                      }
                                    }}
                                    className="p-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 transition-colors border border-amber-500/30"
                                    title="Pause Order (Freeze Daily Returns)"
                                  >
                                    <Pause className="w-3.5 h-3.5 text-amber-400" />
                                  </button>
                                ) : null}

                                {/* 4. Approve button if pending approval */}
                                {ord.status === 'pending_approval' && (
                                  <button
                                    type="button"
                                    onClick={() => adminApproveOrder(ord.id)}
                                    className="p-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
                                    title="Approve & Activate Contract"
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                  </button>
                                )}

                                {/* 5. Edit Contract Details Modal trigger */}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedOrderForEdit(ord);
                                    setOrderEditForm({
                                      dailyEarnings: Number(ord.dailyEarnings) || 0,
                                      totalRevenue: Number(ord.totalRevenue) || 0,
                                      cycleDays: Number(ord.cycleDays) || 30,
                                      daysElapsed: Number(ord.daysElapsed) || 0,
                                      status: ord.status,
                                    });
                                  }}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors border border-slate-700"
                                  title="Edit Order / Change Earnings / Days"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>

                                {/* 6. Cancel & Refund Contract Button */}
                                {ord.status !== 'cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedOrderForCancel(ord);
                                      setCancelRefundAmount(Number(ord.price) || 0);
                                      setCancelRefundWallet('rechargeBalance');
                                      setCancelReason('Contract cancelled by administrator & full refund');
                                    }}
                                    className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 transition-colors border border-rose-500/30"
                                    title="Cancel Contract & Refund Money"
                                  >
                                    <XCircle className="w-3.5 h-3.5 text-rose-400" />
                                  </button>
                                )}

                                {/* 7. Delete Order Permanently Button */}
                                <button
                                  type="button"
                                  onClick={() => setOrderToDelete(ord)}
                                  className="p-1.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/40 text-rose-400 hover:text-rose-200 transition-colors border border-rose-600/30"
                                  title="Permanently Delete Order"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: RECHARGE & DEPOSIT APPROVALS */}
        {/* ========================================================= */}
        {activeTab === 'recharges' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Deposit & Add Money Management</h3>
                <p className="text-xs text-slate-400">Review, verify, and 1-click credit deposits to user wallets</p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={txFilterStatus}
                  onChange={(e) => setTxFilterStatus(e.target.value as any)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200"
                >
                  <option value="all">All Deposits</option>
                  <option value="processing">Pending Approval ({pendingRecharges.length})</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-4">User ID / Ref</th>
                      <th className="py-3 px-3">Deposit Method</th>
                      <th className="py-3 px-3">Amount</th>
                      <th className="py-3 px-3">Date & Time</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Approval Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {rechargeTxs
                      .filter((tx) => txFilterStatus === 'all' || tx.status === txFilterStatus)
                      .map((tx, idx) => (
                        <tr key={tx.id ? `${tx.id}-${idx}` : `recharge-${idx}`} className="hover:bg-slate-800/40 transition-colors">
                          <td className="py-3 px-4 font-mono">
                            <div className="font-bold text-white flex items-center gap-1.5">
                              <span>{tx.title}</span>
                              {tx.paymentMethod?.includes('Manual') && (
                                <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded font-sans font-bold">
                                  Manual QR
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-300 flex items-center gap-2 mt-1">
                              <span className="text-slate-400">UTR / Ref:</span>
                              <strong className="text-emerald-400 font-mono tracking-wider">{tx.utrNumber || tx.referenceNo}</strong>
                              {(tx.utrNumber || tx.referenceNo) && (
                                <button
                                  type="button"
                                  title="Copy UTR"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard?.writeText(tx.utrNumber || tx.referenceNo);
                                    showToast(`Copied UTR: ${tx.utrNumber || tx.referenceNo}`, 'success');
                                  }}
                                  className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {tx.userId && `User ID: ${tx.userId}`} {tx.payeeUpi && `• Paid to VPA: ${tx.payeeUpi}`}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span className="px-2 py-0.5 rounded-lg bg-teal-500/10 text-teal-300 font-mono text-[11px]">
                              {tx.paymentMethod || 'UPI Fast'}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-mono">
                            <div className="font-black text-emerald-400 text-sm">
                              ${tx.amount.toFixed(2)}
                            </div>
                            <div className="text-[10px] text-teal-300 font-bold">
                              ₹{((tx.amountInr || Math.round(tx.amount * 100))).toLocaleString()} INR
                            </div>
                            {tx.balanceAfter !== undefined && tx.balanceAfter !== null && (
                              <div className="text-[10px] text-slate-300 mt-0.5 tabular-nums">
                                Bal: ${Number(tx.balanceAfter).toFixed(2)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-slate-400 text-[11px]">
                            {formatTransactionTimeIST(tx)}
                          </td>
                          <td className="py-3 px-3">
                            {tx.status === 'completed' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                Completed
                              </span>
                            )}
                            {tx.status === 'processing' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                                Pending Action
                              </span>
                            )}
                            {tx.status === 'rejected' && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                                Rejected
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right">
                            {tx.status === 'processing' ? (
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  disabled={isProcessingTx}
                                  onClick={() => {
                                    if (isProcessingTx) return;
                                    setSelectedTxForAction(tx);
                                    setActionType('approve');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                                >
                                  Approve & Credit
                                </button>
                                <button
                                  type="button"
                                  disabled={isProcessingTx}
                                  onClick={() => {
                                    if (isProcessingTx) return;
                                    setSelectedTxForAction(tx);
                                    setActionType('reject');
                                  }}
                                  className="px-2.5 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-300 font-bold text-[11px] transition-colors disabled:opacity-50 cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-slate-500 text-[11px]">Settled</span>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: WITHDRAWAL & CASHOUT APPROVALS */}
        {/* ========================================================= */}
        {activeTab === 'withdrawals' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Withdrawal & Payout Management</h3>
                <p className="text-xs text-slate-400">
                  Verify user bank/UPI info, 1-click Approve or Reject (automatically refunds user balance)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const cachedPool: any[] = [...adminTransactions];
                      for (const key of ['hd_energy_txs_v2', 'nexa_admin_txs_backup_v1']) {
                        try {
                          const raw = localStorage.getItem(key);
                          if (raw) {
                            const parsed = JSON.parse(raw);
                            if (Array.isArray(parsed)) cachedPool.push(...parsed);
                          }
                        } catch {}
                      }
                      const rec = await dbService.adminRecoverAndSyncTransactions(cachedPool);
                      await Promise.all([loadAdminTransactions(), loadAdminUsers()]);
                      if (rec.success) {
                        const pgNote = rec.postgresConnected ? 'PostgreSQL + Archive + SQLite' : 'SQLite + Archive + Cache';
                        showToast(
                          `Synced ${rec.totalWithdrawals ?? 0} withdrawals (${rec.totalTransactions ?? 0} total records) from ${pgNote}`,
                          'success'
                        );
                      } else {
                        showToast(rec.error || 'Could not complete recovery sync', 'error');
                      }
                    } catch {
                      showToast('Network error during history recovery sync', 'error');
                    }
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="Recover & sync withdrawal history from PostgreSQL, Archive, SQLite & Browser Cache"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Recover &amp; Sync History</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    await Promise.all([loadAdminTransactions(), loadAdminUsers()]);
                    showToast('Withdrawal records refreshed from Cloud SQL & DB', 'success');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Refresh</span>
                </button>

                <select
                  value={txFilterStatus}
                  onChange={(e) => setTxFilterStatus(e.target.value as any)}
                  className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200"
                >
                  <option value="all">All Withdrawals</option>
                  <option value="processing">Pending Payouts ({pendingWithdrawals.length})</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected & Refunded</option>
                </select>
              </div>
            </div>

            {/* 24-Hour Withdrawal Limit & Cooldown Control Card */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3.5 shadow-lg">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className={`p-2 rounded-xl border ${
                    localSettings.isDailyWithdrawalLimitEnabled
                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-400'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}>
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs font-bold text-white">24-Hour Withdrawal Limit &amp; Cooldown</h4>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                        localSettings.isDailyWithdrawalLimitEnabled
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border border-slate-700'
                      }`}>
                        {localSettings.isDailyWithdrawalLimitEnabled ? 'Active' : 'OFF (Unlimited)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Restrict how much a user can withdraw in 24 hours; once reached, next withdrawal unlocks after 24 hours.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const nextEnabled = !localSettings.isDailyWithdrawalLimitEnabled;
                    const cleanMax24h = Math.max(0, parseFloat(String(localSettings.maxWithdrawal24h ?? 50)) || 50);
                    const cleanCount24h = Math.max(0, parseInt(String(localSettings.maxWithdrawalsPer24h ?? 0), 10) || 0);
                    const updated = {
                      ...localSettings,
                      isDailyWithdrawalLimitEnabled: nextEnabled,
                      maxWithdrawal24h: cleanMax24h,
                      maxWithdrawalsPer24h: cleanCount24h,
                    };
                    setLocalSettings(updated);
                    await updatePlatformSettings({
                      isDailyWithdrawalLimitEnabled: nextEnabled,
                      maxWithdrawal24h: cleanMax24h,
                      maxWithdrawalsPer24h: cleanCount24h,
                    });
                    showToast(
                      nextEnabled
                        ? `24-Hour Withdrawal Limit ENABLED ($${cleanMax24h.toFixed(2)} / 24h)`
                        : '24-Hour Withdrawal Limit turned OFF (Unlimited)',
                      'success'
                    );
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                    localSettings.isDailyWithdrawalLimitEnabled
                      ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                      : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                  }`}
                >
                  {localSettings.isDailyWithdrawalLimitEnabled ? 'Turn OFF Limit' : 'Enable 24h Limit'}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-800/80">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Max Withdrawal Amount in 24 Hours ($)
                    </label>
                    <span className="text-[10px] font-mono font-bold text-amber-400">
                      ${Number(localSettings.maxWithdrawal24h ?? 50).toFixed(2)} (₹{Math.round(Number(localSettings.maxWithdrawal24h ?? 50) * 100).toLocaleString('en-IN')})
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">$</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={localSettings.maxWithdrawal24h !== undefined ? localSettings.maxWithdrawal24h : 50}
                        onChange={(e) => {
                          const val = parseFloat(e.target.value);
                          setLocalSettings({ ...localSettings, maxWithdrawal24h: isNaN(val) ? 0 : Math.max(0, val) });
                        }}
                        className="w-full pl-7 pr-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500"
                        placeholder="e.g. 50"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const cleanMax = Math.max(0, Number((parseFloat(String(localSettings.maxWithdrawal24h ?? 50)) || 0).toFixed(2)));
                        const cleanCount = Math.max(0, parseInt(String(localSettings.maxWithdrawalsPer24h ?? 0), 10) || 0);
                        const shouldEnable = cleanMax > 0 || cleanCount > 0 ? true : Boolean(localSettings.isDailyWithdrawalLimitEnabled);
                        setLocalSettings({
                          ...localSettings,
                          isDailyWithdrawalLimitEnabled: shouldEnable,
                          maxWithdrawal24h: cleanMax,
                          maxWithdrawalsPer24h: cleanCount,
                        });
                        await updatePlatformSettings({
                          isDailyWithdrawalLimitEnabled: shouldEnable,
                          maxWithdrawal24h: cleanMax,
                          maxWithdrawalsPer24h: cleanCount,
                        });
                        showToast(`24-Hour Withdrawal Limit saved: $${cleanMax.toFixed(2)} / 24h`, 'success');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs transition-colors cursor-pointer shrink-0 flex items-center gap-1"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-500">Quick:</span>
                    {[5, 10, 20, 50, 100, 250, 500].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={async () => {
                          setLocalSettings({
                            ...localSettings,
                            isDailyWithdrawalLimitEnabled: true,
                            maxWithdrawal24h: amt,
                          });
                          await updatePlatformSettings({
                            isDailyWithdrawalLimitEnabled: true,
                            maxWithdrawal24h: amt,
                          });
                          showToast(`24-Hour Withdrawal Limit set to $${amt} (₹${(amt * 100).toLocaleString('en-IN')})`, 'success');
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          localSettings.isDailyWithdrawalLimitEnabled && Number(localSettings.maxWithdrawal24h) === amt
                            ? 'bg-amber-500 text-slate-950 font-black'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-semibold text-slate-300">
                      Max Withdrawals Count in 24 Hours (Optional)
                    </label>
                    <span className="text-[10px] font-mono font-bold text-cyan-400">
                      {Number(localSettings.maxWithdrawalsPer24h || 0) > 0
                        ? `${localSettings.maxWithdrawalsPer24h} / 24h`
                        : 'Amount Cap Only'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { val: 0, label: 'Amount Limit Only' },
                      { val: 1, label: '1 per 24h (Strict)' },
                      { val: 2, label: '2 per 24h' },
                      { val: 3, label: '3 per 24h' },
                    ].map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={async () => {
                          setLocalSettings({
                            ...localSettings,
                            maxWithdrawalsPer24h: opt.val,
                          });
                          await updatePlatformSettings({
                            maxWithdrawalsPer24h: opt.val,
                          });
                          showToast(
                            opt.val === 0
                              ? 'Withdrawal count set to Amount Limit Only'
                              : `Users limited to ${opt.val} withdrawal${opt.val === 1 ? '' : 's'} per 24 hours`,
                            'success'
                          );
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition-colors cursor-pointer border ${
                          Number(localSettings.maxWithdrawalsPer24h || 0) === opt.val
                            ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border-slate-700'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1.5">
                    Rejected withdrawals automatically free the user&apos;s 24h quota back so they are never stuck.
                  </p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-900/80 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-4">User / Ref</th>
                      <th className="py-3 px-3">Bank Account & Payout Details</th>
                      <th className="py-3 px-3">Amount & Net Payout</th>
                      <th className="py-3 px-3">Timestamp</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Payout Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {withdrawTxs
                      .filter((tx) => txFilterStatus === 'all' || tx.status === txFilterStatus)
                      .map((tx, idx) => {
                        const targetUser = adminUsers.find((u) => u.id === tx.userId);
                        const bank = tx.bankDetails || targetUser?.bankDetails;
                        const feePct = localSettings.withdrawalFeePercent !== undefined ? localSettings.withdrawalFeePercent : 5;
                        const feeAmt = tx.feeAmount !== undefined ? tx.feeAmount : Number(((tx.amount * feePct) / 100).toFixed(2));
                        const netAmt = tx.netAmount !== undefined ? tx.netAmount : Number((tx.amount - feeAmt).toFixed(2));

                        return (
                          <tr key={tx.id ? `${tx.id}-${idx}` : `withdraw-${idx}`} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-4">
                              <div className="font-bold text-white font-mono">{tx.title}</div>
                              <div className="text-[11px] text-slate-400 font-mono">
                                Ref: {tx.referenceNo} {targetUser ? `• ${targetUser.phone}` : ''}
                              </div>
                              {tx.utrNumber && (
                                <div className="text-[10px] text-emerald-400 font-mono font-bold mt-0.5">
                                  UTR: {tx.utrNumber}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 min-w-[240px]">
                              {bank && (bank.accountNumber || bank.accountHolder) ? (
                                <div className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5 text-xs">
                                  <div className="flex items-center justify-between gap-1.5">
                                    <span className="font-bold text-white text-[12px] truncate max-w-[150px]">
                                      {bank.accountHolder || targetUser?.nickname || 'Account Holder'}
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.5 rounded bg-teal-500/15 text-teal-300 font-bold border border-teal-500/30">
                                      {bank.bankName || 'Bank IMPS'}
                                    </span>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-800">
                                    <span className="text-[10px] text-slate-400 font-sans">A/C:</span>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-emerald-300 text-[11px] tracking-wider">
                                        {bank.accountNumber || '—'}
                                      </span>
                                      {bank.accountNumber && (
                                        <button
                                          type="button"
                                          title="Copy Account Number"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            navigator.clipboard?.writeText(bank.accountNumber);
                                            showToast(`A/C copied: ${bank.accountNumber}`, 'success');
                                          }}
                                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                                        >
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 bg-slate-900/90 px-2 py-1 rounded-lg border border-slate-800">
                                    <span className="text-[10px] text-slate-400 font-sans">IFSC:</span>
                                    <div className="flex items-center gap-1.5">
                                      <span className="font-mono font-bold text-amber-300 text-[11px] tracking-wider uppercase">
                                        {bank.ifscCode || '—'}
                                      </span>
                                      {bank.ifscCode && (
                                        <button
                                          type="button"
                                          title="Copy IFSC"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            navigator.clipboard?.writeText(bank.ifscCode);
                                            showToast(`IFSC copied: ${bank.ifscCode}`, 'success');
                                          }}
                                          className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
                                        >
                                          <Copy className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              ) : (
                                <div className="text-slate-400 font-mono text-xs">
                                  {tx.paymentMethod || 'No Bank Details Recorded'}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3">
                              <div className="font-mono font-black text-rose-400 text-sm">
                                ${tx.amount.toFixed(2)}
                              </div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                Fee: ${feeAmt.toFixed(2)}
                              </div>
                              <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">
                                Net: ${netAmt.toFixed(2)}
                              </div>
                              <div className="text-[10px] text-teal-300 font-mono">
                                (₹{(netAmt * 100).toFixed(0)} INR)
                              </div>
                              {tx.balanceAfter !== undefined && tx.balanceAfter !== null && (
                                <div className="text-[10px] text-slate-300 font-mono mt-0.5 tabular-nums">
                                  Bal After: ${Number(tx.balanceAfter).toFixed(2)}
                                </div>
                              )}
                            </td>
                            <td className="py-3 px-3 text-slate-400 text-[11px]">
                              {formatTransactionTimeIST(tx)}
                            </td>
                            <td className="py-3 px-3">
                              {tx.status === 'completed' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                                  Paid & Settled
                                </span>
                              )}
                              {tx.status === 'processing' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                                  Pending Cashout
                                </span>
                              )}
                              {tx.status === 'rejected' && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-400 border border-rose-500/30">
                                  Rejected & Refunded
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right">
                              {tx.status === 'processing' ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isProcessingTx}
                                    onClick={() => {
                                      if (isProcessingTx) return;
                                      setSelectedTxForAction(tx);
                                      setActionType('approve');
                                      setApprovalUtr(`UTR${Math.floor(1000000000 + Math.random() * 9000000000)}`);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] transition-colors shadow-sm disabled:opacity-50 cursor-pointer"
                                  >
                                    Approve Payout
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isProcessingTx}
                                    onClick={() => {
                                      if (isProcessingTx) return;
                                      setSelectedTxForAction(tx);
                                      setActionType('reject');
                                      setRejectReason('Bank details mismatch / IFSC incorrect. Full amount refunded.');
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600/30 hover:bg-rose-600/50 text-rose-300 font-bold text-[11px] transition-colors disabled:opacity-50 cursor-pointer"
                                  >
                                    Reject & Refund
                                  </button>
                                </div>
                              ) : (
                                <span className="text-slate-500 text-[11px]">Processed</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3B: P2P TRANSFERS HISTORY, AUDIT & ADMIN CONTROLS */}
        {/* ========================================================= */}
        {activeTab === 'p2p' && (
          <div className="space-y-4">
            {/* Top Action & Feature Control Header */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-white">P2P Fund Transfer History & Controls</h3>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                      localSettings.isP2PEnabled !== false
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                    }`}
                  >
                    {localSettings.isP2PEnabled !== false ? 'P2P Active' : 'P2P Paused'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Full audit trail of all member-to-member and admin P2P wallet transfers (Charged / Withdrawal → Charged Balance)
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAdminP2PSenderQuery('');
                    setAdminP2PRecipientQuery('');
                    setAdminP2PAmount('10');
                    setAdminP2PSourceWallet('rechargeBalance');
                    setAdminP2PTargetWallet('rechargeBalance');
                    setAdminP2PNote('');
                    setShowAdminP2PModal(true);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md transition-all cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>New Admin P2P Transfer</span>
                </button>

                <button
                  type="button"
                  onClick={handleRecoverAndSyncP2PHistory}
                  disabled={isLoadingP2P}
                  className="px-3 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
                  title="Recover & sync all P2P history (including deleted users & archived records) from PostgreSQL, Archive, SQLite & Browser Cache"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingP2P ? 'animate-spin' : ''}`} />
                  <span>Recover &amp; Sync P2P History</span>
                </button>

                <button
                  type="button"
                  onClick={loadAdminP2PHistory}
                  disabled={isLoadingP2P}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingP2P ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (p2pTransfers.length === 0) {
                      showToast('No P2P transfers to export yet.', 'info');
                      return;
                    }
                    const headers = ['Reference', 'Sender Name', 'Sender ID', 'Sender Phone', 'Source Wallet', 'Recipient Name', 'Recipient ID', 'Recipient Phone', 'Target Wallet', 'Amount USD', 'Initiated By', 'Note', 'Timestamp'];
                    const rows = p2pTransfers.map((tr) => [
                      tr.referenceNo || '',
                      tr.senderName || '',
                      tr.senderId || '',
                      tr.senderPhone || '',
                      tr.sourceWallet === 'withdrawalBalance' ? 'Withdrawal Balance' : 'Charged Balance',
                      tr.recipientName || '',
                      tr.recipientId || '',
                      tr.recipientPhone || '',
                      tr.targetWallet === 'withdrawalBalance' ? 'Withdrawal Balance' : 'Charged Balance',
                      Number(tr.amount || 0).toFixed(2),
                      tr.initiatedBy || 'user',
                      (tr.note || '').replace(/,/g, ';'),
                      formatTransactionTimeIST(tr).replace(/,/g, ''),
                    ]);
                    const csv = [headers.join(','), ...rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
                    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `nexa_p2p_history_${new Date().toISOString().split('T')[0]}.csv`;
                    a.click();
                    URL.revokeObjectURL(url);
                    showToast('P2P history exported as CSV!', 'success');
                  }}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* 4-Card P2P Summary KPI Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
                <div className="text-[11px] font-medium text-slate-400">Total P2P Transfers</div>
                <div className="text-2xl font-black text-white mt-1 tabular-nums">{p2pStats.totalTransfers}</div>
                <div className="text-[10px] text-slate-500 mt-0.5">Completed Member Transfers</div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
                <div className="text-[11px] font-medium text-slate-400">Total P2P Volume</div>
                <div className="text-2xl font-black text-cyan-400 mt-1 tabular-nums">
                  ${p2pStats.totalVolume.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                  ₹{Math.round(p2pStats.totalVolume * 100).toLocaleString()} INR Equivalent
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
                <div className="text-[11px] font-medium text-slate-400">From Charged Balance</div>
                <div className="text-2xl font-black text-amber-400 mt-1 tabular-nums">
                  ${p2pStats.chargedSourceVolume.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                  {p2pStats.chargedSourceCount} transfers
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
                <div className="text-[11px] font-medium text-slate-400">From Withdrawal Balance</div>
                <div className="text-2xl font-black text-emerald-400 mt-1 tabular-nums">
                  ${p2pStats.withdrawalSourceVolume.toFixed(2)}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
                  {p2pStats.withdrawalSourceCount} transfers
                </div>
              </div>
            </div>

            {/* Admin P2P Policy & Toggle Control Strip */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Sliders className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-white">P2P Service Access & Transfer Limits</div>
                    <div className="text-[11px] text-slate-400">
                      Control whether users can send P2P funds and set min/max USD per transfer
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const nextEnabled = localSettings.isP2PEnabled === false;
                    setLocalSettings((prev) => ({ ...prev, isP2PEnabled: nextEnabled }));
                    await updatePlatformSettings({ isP2PEnabled: nextEnabled });
                    showToast(
                      nextEnabled ? 'P2P Fund Transfers enabled for all users.' : 'P2P Fund Transfers paused for users.',
                      nextEnabled ? 'success' : 'info'
                    );
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                    localSettings.isP2PEnabled !== false
                      ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-600/30'
                      : 'bg-rose-600/20 text-rose-300 border-rose-500/40 hover:bg-rose-600/30'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{localSettings.isP2PEnabled !== false ? 'P2P Enabled (Click to Pause)' : 'P2P Paused (Click to Enable)'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end pt-2 border-t border-slate-800">
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">Min Transfer (USD)</label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.5"
                    value={localSettings.minP2PAmount ?? 1}
                    onChange={(e) =>
                      setLocalSettings((prev) => ({ ...prev, minP2PAmount: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">Max Transfer (USD)</label>
                  <input
                    type="number"
                    min="1"
                    step="100"
                    value={localSettings.maxP2PAmount ?? 50000}
                    onChange={(e) =>
                      setLocalSettings((prev) => ({ ...prev, maxP2PAmount: Number(e.target.value) || 50000 }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-slate-400 mb-1">Pause / Banner Notice</label>
                  <input
                    type="text"
                    value={localSettings.p2pNotice ?? ''}
                    onChange={(e) =>
                      setLocalSettings((prev) => ({ ...prev, p2pNotice: e.target.value }))
                    }
                    placeholder="Optional notice when P2P is paused"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-cyan-500"
                  />
                </div>
                <button
                  type="button"
                  disabled={isSavingP2PSettings}
                  onClick={async () => {
                    setIsSavingP2PSettings(true);
                    try {
                      await updatePlatformSettings({
                        isP2PEnabled: localSettings.isP2PEnabled !== false,
                        minP2PAmount: Math.max(0.01, Number(localSettings.minP2PAmount) || 1),
                        maxP2PAmount: Math.max(1, Number(localSettings.maxP2PAmount) || 50000),
                        p2pNotice: localSettings.p2pNotice || '',
                      });
                      showToast('P2P limits & rules saved permanently!', 'success');
                    } finally {
                      setIsSavingP2PSettings(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap h-[34px]"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingP2PSettings ? 'Saving...' : 'Save P2P Rules'}</span>
                </button>
              </div>
            </div>

            {/* Search & Filter Toolbar */}
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={p2pSearchQuery}
                  onChange={(e) => setP2pSearchQuery(e.target.value)}
                  placeholder="Search by Reference, Sender/Receiver Name, User ID, Phone, or Note..."
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-500"
                />
                {p2pSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setP2pSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={p2pWalletFilter}
                  onChange={(e) => setP2pWalletFilter(e.target.value as any)}
                  className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 outline-none"
                >
                  <option value="all">All Payment Wallets</option>
                  <option value="rechargeBalance">Paid via Charged Balance</option>
                  <option value="withdrawalBalance">Paid via Withdrawal Balance</option>
                </select>

                <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setP2pViewMode('paired')}
                    className={`px-3 py-1 rounded-lg font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      p2pViewMode === 'paired'
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Paired Transfers
                  </button>
                  <button
                    type="button"
                    onClick={() => setP2pViewMode('ledger')}
                    className={`px-3 py-1 rounded-lg font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      p2pViewMode === 'ledger'
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Full Ledger ({p2pLedger.length})
                  </button>
                </div>
              </div>
            </div>

            {/* P2P History Data Table */}
            <div className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden shadow-xl">
              {isLoadingP2P && p2pTransfers.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-400">
                  Loading P2P transfer history from database...
                </div>
              ) : p2pViewMode === 'paired' ? (
                (() => {
                  const q = p2pSearchQuery.trim().toLowerCase();
                  const filteredPairs = p2pTransfers.filter((tr) => {
                    if (p2pWalletFilter !== 'all' && tr.sourceWallet !== p2pWalletFilter) return false;
                    if (!q) return true;
                    return (
                      String(tr.referenceNo || '').toLowerCase().includes(q) ||
                      String(tr.senderId || '').toLowerCase().includes(q) ||
                      String(tr.senderName || '').toLowerCase().includes(q) ||
                      String(tr.senderPhone || '').toLowerCase().includes(q) ||
                      String(tr.recipientId || '').toLowerCase().includes(q) ||
                      String(tr.recipientName || '').toLowerCase().includes(q) ||
                      String(tr.recipientPhone || '').toLowerCase().includes(q) ||
                      String(tr.note || '').toLowerCase().includes(q)
                    );
                  });

                  if (filteredPairs.length === 0) {
                    return (
                      <div className="p-10 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-800 text-cyan-400 flex items-center justify-center mx-auto">
                          <ArrowLeftRight className="w-6 h-6" />
                        </div>
                        <div className="text-sm font-bold text-white">No P2P Transfers Found</div>
                        <p className="text-xs text-slate-400 max-w-md mx-auto">
                          {p2pSearchQuery
                            ? 'No P2P records match your search query. Try clearing the search filter.'
                            : 'User-to-user and admin P2P wallet transfers will appear here in real time.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => setShowAdminP2PModal(true)}
                          className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Execute First Admin P2P Transfer</span>
                        </button>
                      </div>
                    );
                  }

                  return (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                            <th className="py-3 px-4">Reference & Time</th>
                            <th className="py-3 px-3">Sender (Paid From)</th>
                            <th className="py-3 px-3">Route</th>
                            <th className="py-3 px-3">Receiver (Credited To)</th>
                            <th className="py-3 px-3 text-right">Amount</th>
                            <th className="py-3 px-3">Note / Origin</th>
                            <th className="py-3 px-3 text-right">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {filteredPairs.map((tr, idx) => (
                            <tr key={`${tr.referenceNo}-${idx}`} className="hover:bg-slate-800/40 transition-colors">
                              <td className="py-3 px-4 font-mono">
                                <div className="flex items-center gap-1.5 font-bold text-cyan-300">
                                  <span>{tr.referenceNo}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      navigator.clipboard?.writeText(tr.referenceNo);
                                      showToast(`Copied Ref: ${tr.referenceNo}`, 'info');
                                    }}
                                    className="p-1 rounded hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
                                    title="Copy Reference Number"
                                  >
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5 tabular-nums">
                                  {formatTransactionTimeIST(tr)}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-white">{tr.senderName || 'Member'}</span>
                                  {tr.senderDeleted && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                      Deleted User
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                  ID {tr.senderId || '—'} {tr.senderPhone ? `· ${tr.senderPhone}` : ''}
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold">
                                  <span
                                    className={
                                      tr.sourceWallet === 'withdrawalBalance' ? 'text-emerald-400' : 'text-amber-300'
                                    }
                                  >
                                    {tr.sourceWallet === 'withdrawalBalance' ? 'Withdrawal' : 'Charged'}
                                  </span>
                                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                                  <span className="text-cyan-300">
                                    {tr.targetWallet === 'withdrawalBalance' ? 'Withdrawal' : 'Charged'}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-3">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold text-white">{tr.recipientName || 'Member'}</span>
                                  {tr.recipientDeleted && (
                                    <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                      Deleted User
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                  ID {tr.recipientId || '—'} {tr.recipientPhone ? `· ${tr.recipientPhone}` : ''}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right font-mono tabular-nums">
                                <div className="font-black text-emerald-400 text-sm">
                                  ${Number(tr.amount || 0).toFixed(2)}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  ₹{Math.round(Number(tr.amount || 0) * 100).toLocaleString()} INR
                                </div>
                              </td>
                              <td className="py-3 px-3 max-w-[200px]">
                                <div className="text-[11px] text-slate-300 truncate">
                                  {tr.note || 'P2P Instant Transfer'}
                                </div>
                                <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                                  <span>{tr.initiatedBy === 'admin' ? 'Admin Executed' : 'User P2P'}</span>
                                  {tr.isRecoveredFromArchive && (
                                    <span className="text-amber-300 font-semibold">· Restored</span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3 px-3 text-right">
                                <span className="text-[11px] font-bold text-emerald-400">
                                  Completed
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })()
              ) : (
                (() => {
                  const q = p2pSearchQuery.trim().toLowerCase();
                  const filteredLedger = p2pLedger.filter((tx: any) => {
                    if (p2pWalletFilter !== 'all' && tx.sourceWallet !== p2pWalletFilter) return false;
                    if (!q) return true;
                    return (
                      String(tx.referenceNo || '').toLowerCase().includes(q) ||
                      String(tx.userId || '').toLowerCase().includes(q) ||
                      String(tx.counterpartyId || '').toLowerCase().includes(q) ||
                      String(tx.counterpartyName || '').toLowerCase().includes(q) ||
                      String(tx.title || '').toLowerCase().includes(q) ||
                      String(tx.note || '').toLowerCase().includes(q)
                    );
                  });

                  if (filteredLedger.length === 0) {
                    return (
                      <div className="p-10 text-center text-xs text-slate-400">
                        No P2P ledger entries match the current filter.
                      </div>
                    );
                  }

                  return (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="border-b border-slate-800 bg-slate-950/60 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                            <th className="py-3 px-4">Type</th>
                            <th className="py-3 px-3">Account Holder</th>
                            <th className="py-3 px-3">Description</th>
                            <th className="py-3 px-3">Reference</th>
                            <th className="py-3 px-3">Date & Time</th>
                            <th className="py-3 px-4 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {filteredLedger.map((tx: any, idx: number) => {
                            const isSent = tx.type === 'p2p_send';
                            return (
                              <tr key={`${tx.id}-${idx}`} className="hover:bg-slate-800/40 transition-colors">
                                <td className="py-3 px-4">
                                  <span
                                    className={`inline-flex items-center gap-1 font-bold text-[11px] ${
                                      isSent ? 'text-amber-400' : 'text-emerald-400'
                                    }`}
                                  >
                                    {isSent ? (
                                      <ArrowUpRight className="w-3.5 h-3.5" />
                                    ) : (
                                      <ArrowDownLeft className="w-3.5 h-3.5" />
                                    )}
                                    <span>{isSent ? 'P2P Sent' : 'P2P Received'}</span>
                                  </span>
                                </td>
                                <td className="py-3 px-3 font-mono text-slate-200">
                                  ID {tx.userId}
                                </td>
                                <td className="py-3 px-3 text-slate-300 max-w-[260px] truncate">
                                  {tx.title}
                                </td>
                                <td className="py-3 px-3 font-mono text-cyan-300 text-[11px]">
                                  {tx.referenceNo}
                                </td>
                                <td className="py-3 px-3 text-slate-400 text-[11px] tabular-nums">
                                  {formatTransactionTimeIST(tx)}
                                </td>
                                <td
                                  className={`py-3 px-4 text-right font-mono font-black tabular-nums ${
                                    isSent ? 'text-amber-400' : 'text-emerald-400'
                                  }`}
                                >
                                  <div>{isSent ? '-' : '+'}${Math.abs(Number(tx.amount) || 0).toFixed(2)}</div>
                                  {tx.balanceAfter !== undefined && tx.balanceAfter !== null && (
                                    <div className="text-[10px] font-semibold text-slate-400 mt-0.5">
                                      Bal: ${Number(tx.balanceAfter).toFixed(2)}
                                    </div>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: INVESTMENT PLANS & PRODUCTS */}
        {/* ========================================================= */}
        {activeTab === 'products' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-white">Investment Contract Management</h3>
                <p className="text-xs text-slate-400">Add, edit pricing, daily earnings, cycle duration, and VIP access</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingProductId(null);
                  setProdForm({
                    name: '',
                    category: 'steady',
                    vipRequirement: 0,
                    price: 500,
                    dailyEarnings: 400,
                    cycleDays: 45,
                    totalUnits: 5000,
                    soldCount: 0,
                    image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=800&q=80',
                    description: 'High capacity green hydrogen electrolysis production cell.',
                    highlightBadge: 'New',
                    maxPurchasePerUser: 0,
                    blockIfHasAnyOrder: false,
                    blocksOneLimitProducts: false,
                    isFlashSale: false,
                    flashSaleLabel: 'Flash Sale',
                    flashSaleStartAt: null,
                    flashSaleEndAt: null,
                    flashSaleTotalSlots: 0,
                  });
                  setShowProductModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md"
              >
                <Plus className="w-4 h-4" />
                <span>Add New Investment Plan</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="rounded-2xl bg-slate-900/90 border border-slate-800 overflow-hidden p-4 flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30 uppercase">
                          {p.category}
                        </span>
                        <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                          VIP {p.vipRequirement}+
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProductId(p.id);
                            const percent =
                              p.dailyPercent !== undefined
                                ? p.dailyPercent
                                : p.price > 0
                                ? Number(((p.dailyEarnings / p.price) * 100).toFixed(1))
                                : 50;
                            setProdForm({
                              ...p,
                              dailyPercent: percent,
                              maxPurchasePerUser: Math.max(0, Math.floor(Number(p.maxPurchasePerUser) || 0)),
                              blockIfHasAnyOrder: Boolean(p.blockIfHasAnyOrder),
                              blocksOneLimitProducts: Boolean(p.blocksOneLimitProducts),
                              isFlashSale: Boolean(p.isFlashSale),
                              flashSaleLabel: p.flashSaleLabel || 'Flash Sale',
                              flashSaleStartAt: p.flashSaleStartAt || null,
                              flashSaleEndAt: p.flashSaleEndAt || null,
                              flashSaleTotalSlots: Math.max(0, Math.floor(Number(p.flashSaleTotalSlots) || 0)),
                            });
                            setShowProductModal(true);
                          }}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                          title="Edit Plan"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteProduct(p.id);
                            showToast(`Plan "${p.name}" deleted successfully`, 'info');
                          }}
                          className="p-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 transition-colors"
                          title="Delete Plan"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Product Photo Thumbnail */}
                    {p.image && (
                      <div className="mt-2.5 h-24 rounded-xl overflow-hidden bg-slate-950 relative border border-slate-800">
                        <img src={p.image} alt={p.name} className="w-full h-full object-cover" />
                        <span className="absolute bottom-1.5 right-1.5 bg-black/75 backdrop-blur-sm text-[9px] text-emerald-400 px-2 py-0.5 rounded-md font-mono font-bold">
                          {p.dailyPercent || (p.price > 0 ? Number(((p.dailyEarnings / p.price) * 100).toFixed(1)) : 50)}% / day
                        </span>
                      </div>
                    )}

                    <h4 className="mt-2 font-bold text-sm text-white line-clamp-1">{p.name}</h4>
                    <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{p.description}</p>

                    <div className="mt-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700/50 space-y-1.5 font-mono text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400 font-sans">Price:</span>
                        <span className="font-bold text-white">${p.price.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 font-sans">Daily Earnings:</span>
                        <span className="font-bold text-emerald-400">
                          ${p.dailyEarnings.toFixed(2)}{' '}
                          <span className="text-xs text-emerald-300 font-bold">
                            ({p.dailyPercent || (p.price > 0 ? Number(((p.dailyEarnings / p.price) * 100).toFixed(1)) : 50)}%)
                          </span>
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400 font-sans">Cycle:</span>
                        <span className="font-bold text-cyan-400">{p.cycleDays} Days</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-700/50 pt-1">
                        <span className="text-slate-400 font-sans">Total Revenue:</span>
                        <span className="font-bold text-amber-400">${p.totalRevenue.toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between border-t border-slate-700/50 pt-1">
                        <span className="text-slate-400 font-sans">Buy Limit / User:</span>
                        {Number(p.maxPurchasePerUser) > 0 ? (
                          <span className="font-bold text-rose-300">
                            Max {Math.floor(Number(p.maxPurchasePerUser))}x / User
                          </span>
                        ) : (
                          <span className="font-bold text-emerald-300">Unlimited</span>
                        )}
                      </div>
                      {(p.blocksOneLimitProducts || p.blockIfHasAnyOrder || p.isFlashSale) && (
                        <div className="flex flex-wrap gap-1 pt-1.5 border-t border-slate-700/50 font-sans">
                          {p.isFlashSale && (() => {
                            const fs = evaluateFlashSaleStatus(p, orderLiveNow);
                            return (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border inline-flex items-center gap-1 ${
                                  fs.phase === 'live'
                                    ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
                                    : fs.phase === 'upcoming'
                                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                                    : 'bg-slate-800 text-slate-400 border-slate-700'
                                }`}
                              >
                                <Flame className="w-3 h-3" />
                                {fs.phase === 'live'
                                  ? `${fs.label}: ${fs.endAt ? fs.formattedCountdown : 'LIVE'}`
                                  : fs.phase === 'upcoming'
                                  ? `Starts in ${fs.formattedCountdown}`
                                  : fs.phase === 'sold_out'
                                  ? 'Flash Sold Out'
                                  : 'Flash Ended'}
                                {fs.totalSlots > 0 && ` (${fs.soldSlots}/${fs.totalSlots})`}
                              </span>
                            );
                          })()}
                          {p.blocksOneLimitProducts && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              Blocks 1x-Limit Plans
                            </span>
                          )}
                          {p.blockIfHasAnyOrder && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              First-Order Only
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Sold: {p.soldCount} units</span>
                    <span>Max: {p.totalUnits} units</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: NEXA SHOP PRODUCTS & CUSTOMER ORDERS MANAGER */}
        {/* ========================================================= */}
        {activeTab === 'shop' && (
          <div className="animate-in fade-in duration-200">
            <Suspense fallback={<AdminSubTabFallback />}>
              <AdminShopManager
                adminPin={adminAuthToken || ''}
                showToast={showToast}
              />
            </Suspense>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: USER AADHAAR KYC VERIFICATION MANAGER */}
        {/* ========================================================= */}
        {activeTab === 'kyc' && (
          <div className="animate-in fade-in duration-200">
            <Suspense fallback={<AdminSubTabFallback />}>
              <AdminKycManager
                adminPin={adminAuthToken || ''}
                showToast={showToast}
              />
            </Suspense>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: FAKE ID, SHARED IP & DEVICE FRAUD DETECTOR */}
        {/* ========================================================= */}
        {activeTab === 'antifraud' && (
          <div className="animate-in fade-in duration-200">
            <Suspense fallback={<AdminSubTabFallback />}>
              <AdminFraudDetector
                adminPin={adminAuthToken || ''}
                showToast={showToast}
                onUsersMutated={loadAdminUsers}
                initialTrackUserId={trackUserIdForMap}
              />
            </Suspense>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: HELP DESK TICKETS, USER DATA COLLECTOR & HELP LINKS */}
        {/* ========================================================= */}
        {activeTab === 'helpcenter' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <Suspense fallback={<AdminSubTabFallback />}>
              <AdminHelpDeskManager
                adminPin={adminAuthToken || ''}
                showToast={showToast}
              />
            </Suspense>
            {renderHelpCenterManagerCard()}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 5: FINANCIAL GATEWAYS & SYSTEM TOGGLES */}
        {/* ========================================================= */}
        {activeTab === 'settings' && (
          <div className="space-y-6">
            {/* PostgreSQL Cloud Database Live Status & Inspector */}
            <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950/40 border border-indigo-700/40 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold shadow-md">
                    <Database className="w-5 h-5 text-indigo-400" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-white">Render PostgreSQL Cloud Database</h3>
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        sqlDbInfo?.connected
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      }`}>
                        {sqlDbInfo?.connected ? 'Live & Connected' : 'Local Backup / SQLite Fallback'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Real-time database tables, saved records & persistent storage inspection
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={checkSqlDbStatus}
                    disabled={isLoadingSqlDb}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-200 border border-indigo-500/40 text-xs font-semibold transition cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSqlDb ? 'animate-spin' : ''}`} />
                    {isLoadingSqlDb ? 'Checking...' : 'Refresh Status'}
                  </button>

                  <a
                    href="/api/admin/sql-inspector"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Open Raw JSON
                  </a>
                </div>
              </div>

              {/* Table counts grid */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Users Table</div>
                  <div className="text-lg font-black text-indigo-300 mt-0.5">
                    {sqlDbInfo?.tableCounts?.users ?? adminUsers.length}
                  </div>
                  <div className="text-[9px] text-emerald-400 font-medium">Registered Members</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Orders Table</div>
                  <div className="text-lg font-black text-emerald-400 mt-0.5">
                    {sqlDbInfo?.tableCounts?.investment_orders ?? adminOrders.length}
                  </div>
                  <div className="text-[9px] text-slate-400 font-medium">Active Contracts</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Transactions</div>
                  <div className="text-lg font-black text-amber-300 mt-0.5">
                    {sqlDbInfo?.tableCounts?.transactions ?? adminTransactions.length}
                  </div>
                  <div className="text-[9px] text-slate-400 font-medium">Recharge / Withdraw</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Settings Table</div>
                  <div className="text-lg font-black text-blue-300 mt-0.5">
                    {sqlDbInfo?.tableCounts?.platform_settings ?? 1}
                  </div>
                  <div className="text-[9px] text-blue-400 font-medium">UPI / Config Saved</div>
                </div>

                <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-center col-span-2 sm:col-span-1">
                  <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Products</div>
                  <div className="text-lg font-black text-purple-300 mt-0.5">
                    {sqlDbInfo?.tableCounts?.products ?? products.length}
                  </div>
                  <div className="text-[9px] text-purple-400 font-medium">Plans & Store</div>
                </div>
              </div>

              {sqlDbInfo?.connected && (
                <div className="text-xs text-slate-400 bg-slate-950/40 p-2.5 rounded-lg border border-slate-800/80 flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    All data in these tables is permanent and will NEVER be lost on restart.
                  </span>
                  <span className="text-[10px] text-slate-500 font-mono">
                    PostgreSQL 18 • Render Singapore
                  </span>
                </div>
              )}
            </div>

            {/* Help Center Direct Redirect Link Control */}
            {renderHelpCenterManagerCard()}

            {/* Razorpay E-Commerce Shopping Category & Compliance Settings */}
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <ShoppingBag className="w-5 h-5 text-teal-400" />
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-white">Razorpay E-Commerce Category & KYC Compliance</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        MCC 5732: Shopping & Retail
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Configure corporate identity, GSTIN, registered office, and retail hardware policies for Razorpay gateway approval
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('shop')}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Manage E-Commerce Products</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openModal('policies')}
                    className="px-3 py-1.5 rounded-xl bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 text-xs font-bold transition-colors flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Preview 5 KYC Policies</span>
                  </button>
                </div>
              </div>

              {/* Shopping Mode Toggle & Category Notice */}
              <div className="p-3.5 rounded-xl bg-teal-950/40 border border-teal-800/40 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-bold text-teal-200">E-Commerce Retail Storefront Active</div>
                  <div className="text-[11px] text-teal-400">
                    Orders are transmitted with MCC 5732 & physical delivery descriptors so Razorpay classifies the merchant as a Retail Shopping Store.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleSetting('isShoppingModeActive', 'E-Commerce Retail Storefront Mode')}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    localSettings.isShoppingModeActive !== false ? 'bg-teal-600' : 'bg-slate-700'
                  }`}
                  role="switch"
                  aria-checked={localSettings.isShoppingModeActive !== false}
                  title="Toggle E-Commerce Storefront MCC 5732 Mode"
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      localSettings.isShoppingModeActive !== false ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Store Brand / Front-Facing Name
                  </label>
                  <input
                    type="text"
                    value={localSettings.storeName || 'Nexa AI Retail Store'}
                    onChange={(e) => setLocalSettings({ ...localSettings, storeName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-teal-500"
                    placeholder="Nexa AI Retail Store"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Appears on checkout receipts & storefront header</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Corporate Legal Entity Name
                  </label>
                  <input
                    type="text"
                    value={localSettings.companyLegalName || 'Nexa AI Technologies Inc.'}
                    onChange={(e) => setLocalSettings({ ...localSettings, companyLegalName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-teal-500"
                    placeholder="Nexa AI Technologies Inc."
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Used on official Tax Invoices & storefront footer</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tax / EIN Registration Number
                  </label>
                  <input
                    type="text"
                    value={localSettings.gstNumber || 'EIN-88-4192047'}
                    onChange={(e) => setLocalSettings({ ...localSettings, gstNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
                    placeholder="EIN-88-4192047"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Corporate tax registration displayed in store policies</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Shipping & Courier Dispatch Days
                  </label>
                  <input
                    type="text"
                    value={localSettings.shippingDays || '3-5 Business Days Express Delivery'}
                    onChange={(e) => setLocalSettings({ ...localSettings, shippingDays: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-teal-500"
                    placeholder="3-5 Business Days Express Delivery"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Express fulfillment & shipping SLA</p>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Corporate Registered Office Address (USA)
                  </label>
                  <input
                    type="text"
                    value={localSettings.merchantAddress || '548 Market St, Suite 42810, San Francisco, CA 94104, USA'}
                    onChange={(e) => setLocalSettings({ ...localSettings, merchantAddress: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-teal-500"
                    placeholder="548 Market St, Suite 42810, San Francisco, CA 94104, USA"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Displayed in storefront footer and official store policies</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Customer Support Email
                  </label>
                  <input
                    type="email"
                    value={localSettings.supportEmail || 'care@nexa-ai.shop'}
                    onChange={(e) => setLocalSettings({ ...localSettings, supportEmail: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                    placeholder="care@nexa-ai.shop"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Customer Support Hotline (USA)
                  </label>
                  <input
                    type="text"
                    value={localSettings.supportPhone || '+1 (415) 890-4210'}
                    onChange={(e) => setLocalSettings({ ...localSettings, supportPhone: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                    placeholder="+1 (415) 890-4210"
                  />
                </div>
              </div>

              {/* 1-Click Merchant Compliance Copy */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-950/60 to-teal-950/60 border border-emerald-500/40 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                    <div>
                      <div className="text-xs font-black text-white">Storefront Compliance Package</div>
                      <div className="text-[11px] text-emerald-300">Copy official corporate details and policy URLs</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const domain = typeof window !== 'undefined' ? window.location.origin : 'https://nexatrad.site';
                      const details = `=== E-COMMERCE MERCHANT COMPLIANCE DETAILS ===
Business Category: Consumer Electronics & Smart Hardware (MCC 5732)
Business Model: Direct-to-Consumer (D2C) E-Commerce Retail Store
Website URL: ${domain}
Company Legal Name: ${localSettings.companyLegalName || 'Nexa AI Technologies Inc.'}
Store Trade Name: ${localSettings.storeName || 'Nexa AI Retail Store'}
Tax ID: ${localSettings.gstNumber || 'EIN-88-4192047'}
Office Address: ${localSettings.merchantAddress || '548 Market St, Suite 42810, San Francisco, CA 94104, USA'}
Support Phone: ${localSettings.supportPhone || '+1 (415) 890-4210'}
Support Email: ${localSettings.supportEmail || 'care@nexa-ai.shop'}

--- MANDATORY POLICY URLS ---
Terms of Service: ${domain}/?policy=terms
Shipping & Delivery Policy: ${domain}/?policy=shipping
Cancellation & Refund Policy: ${domain}/?policy=refund
Privacy Policy: ${domain}/?policy=privacy
Contact & Grievance: ${domain}/?policy=contact`;

                      if (typeof navigator !== 'undefined' && navigator.clipboard) {
                        navigator.clipboard.writeText(details);
                        showToast('Razorpay compliance submission package copied to clipboard!', 'success');
                      }
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-[11px] shadow transition-all active:scale-95 flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Copy Submission Info</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] font-mono text-slate-300">
                  <div className="p-2 rounded-lg bg-black/40 border border-slate-800">
                    <span className="text-slate-400 block font-sans">Website URL:</span>
                    <span className="text-teal-300 truncate block">/?mode=store</span>
                  </div>
                  <div className="p-2 rounded-lg bg-black/40 border border-slate-800">
                    <span className="text-slate-400 block font-sans">Shipping Policy:</span>
                    <span className="text-teal-300 truncate block">/?policy=shipping</span>
                  </div>
                  <div className="p-2 rounded-lg bg-black/40 border border-slate-800">
                    <span className="text-slate-400 block font-sans">Refund Policy:</span>
                    <span className="text-teal-300 truncate block">/?policy=refund</span>
                  </div>
                </div>
              </div>

              {/* Recent Retail Dispatches Summary */}
              {ecommerceOrders && ecommerceOrders.length > 0 && (
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-white flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-teal-400" />
                      <span>Recent E-Commerce Hardware Dispatches ({ecommerceOrders.length})</span>
                    </span>
                    <span className="text-[10px] text-slate-400">Delhivery Express Surface</span>
                  </div>

                  <div className="max-h-36 overflow-y-auto space-y-1.5">
                    {ecommerceOrders.slice(0, 5).map((ord) => (
                      <div
                        key={ord.id}
                        className="p-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between text-xs"
                      >
                        <div>
                          <div className="font-bold text-white truncate max-w-xs">{ord.productName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            AWB: {ord.trackingNumber} • {ord.shippingAddress.city}, {ord.shippingAddress.pincode}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-emerald-400 num-tabular">${ord.price.toFixed(2)}</div>
                          <span className="text-[9px] uppercase font-bold text-teal-300 bg-teal-500/10 px-1.5 py-0.5 rounded">
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* JaduPe Instant UPI Payment Gateway Configuration */}
            <Suspense fallback={<AdminSubTabFallback />}>
              <AdminJaduPeManager
                localSettings={localSettings}
                setLocalSettings={setLocalSettings}
                updatePlatformSettings={updatePlatformSettings}
                showToast={showToast}
              />
            </Suspense>

            {/* Admin Access PIN & Financial Limits */}
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-5 shadow-xl">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white">Master Admin Credentials & Financial Limits</h3>
                  <p className="text-xs text-slate-400">
                    Update your Master Admin username &amp; password permanently (encrypted in database), and configure financial limits.
                  </p>
                </div>
              </div>

              {adminSession?.isMaster && (
                <form
                  onSubmit={handleUpdateMasterCredentials}
                  className="p-4 rounded-2xl bg-slate-950/80 border border-emerald-500/30 space-y-3"
                  autoComplete="off"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-extrabold text-emerald-300 uppercase tracking-wider">
                        Change Master Admin Username &amp; Password (/admin)
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">
                      Current Username: <strong className="text-white">{adminSession.username}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Current Password *
                      </label>
                      <input
                        type="password"
                        required
                        value={credCurrentPassword}
                        onChange={(e) => setCredCurrentPassword(e.target.value)}
                        placeholder="Enter current password"
                        autoComplete="current-password"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Admin Username *
                      </label>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={40}
                        value={credNewUsername}
                        onChange={(e) => setCredNewUsername(e.target.value)}
                        placeholder="e.g. master_admin"
                        autoComplete="off"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        New Password (Optional)
                      </label>
                      <input
                        type="password"
                        minLength={6}
                        value={credNewPassword}
                        onChange={(e) => setCredNewPassword(e.target.value)}
                        placeholder="Min 6 chars (leave blank to keep)"
                        autoComplete="new-password"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-amber-300 focus:outline-none focus:border-emerald-500"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                        Confirm New Password
                      </label>
                      <input
                        type="password"
                        value={credConfirmPassword}
                        onChange={(e) => setCredConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        autoComplete="new-password"
                        className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-amber-300 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                    <p className="text-[10px] text-slate-400">
                      Saved permanently in SQLite &amp; PostgreSQL with salted encryption — never resets back to 8888.
                    </p>
                    <button
                      type="submit"
                      disabled={isUpdatingCreds || !credCurrentPassword.trim() || credNewUsername.trim().length < 3}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow disabled:opacity-50 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{isUpdatingCreds ? 'Updating...' : 'Update Admin Credentials'}</span>
                    </button>
                  </div>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-300">
                      Minimum Deposit / Add Money Limit ($)
                    </label>
                    <span className="text-[10px] text-emerald-400 font-mono font-bold">
                      Current: ${typeof localSettings.minRecharge === 'number' ? localSettings.minRecharge : 0.01} (₹{Math.max(1, Math.round((Number(localSettings.minRecharge) || 0.01) * 100))})
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">$</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={localSettings.minRecharge !== undefined ? localSettings.minRecharge : 0.01}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setLocalSettings({ ...localSettings, minRecharge: isNaN(val) ? 0.01 : val });
                      }}
                      onBlur={() => {
                        const val = Math.max(0.01, parseFloat(String(localSettings.minRecharge)) || 0.01);
                        setLocalSettings({ ...localSettings, minRecharge: val });
                        updatePlatformSettings({ minRecharge: val });
                        showToast(`Minimum deposit limit saved: $${val}`, 'success');
                      }}
                      className="w-full pl-7 pr-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-emerald-500"
                      placeholder="e.g. 0.01"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-400">Presets:</span>
                    {[0.01, 0.1, 0.5, 1, 5, 10, 25, 50].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={async () => {
                          setLocalSettings({ ...localSettings, minRecharge: amt });
                          await updatePlatformSettings({ minRecharge: amt });
                          showToast(`Minimum Add Money limit set to $${amt} (₹${Math.round(amt * 100)})`, 'success');
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          localSettings.minRecharge === amt
                            ? 'bg-emerald-500 text-slate-950 font-black'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Set to <strong>$0.01</strong> (₹1) for micro-testing or any custom amount. Users cannot deposit less than this threshold.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-300">
                      Minimum Cashout / Withdrawal Limit ($)
                    </label>
                    <span className="text-[10px] text-emerald-400 font-mono font-bold">
                      Current: ${localSettings.minWithdrawal || 2}
                    </span>
                  </div>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">$</span>
                    <input
                      type="number"
                      min="0.01"
                      step="0.01"
                      value={localSettings.minWithdrawal}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setLocalSettings({ ...localSettings, minWithdrawal: isNaN(val) ? 2 : val });
                      }}
                      onBlur={() => {
                        const val = Math.max(0.01, parseFloat(String(localSettings.minWithdrawal)) || 2);
                        setLocalSettings({ ...localSettings, minWithdrawal: val });
                        updatePlatformSettings({ minWithdrawal: val });
                      }}
                      className="w-full pl-7 pr-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">Minimum wallet balance required for user withdrawal requests</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1 flex items-center justify-between">
                    <span>Withdrawal Fee / Charge (%)</span>
                    <span className="text-amber-400 font-mono text-[11px] font-bold">
                      {localSettings.withdrawalFeePercent !== undefined ? localSettings.withdrawalFeePercent : 5}%
                    </span>
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={localSettings.withdrawalFeePercent !== undefined ? localSettings.withdrawalFeePercent : 5}
                      onChange={(e) =>
                        setLocalSettings({
                          ...localSettings,
                          withdrawalFeePercent: Math.max(0, parseFloat(e.target.value) || 0),
                        })
                      }
                      onBlur={() => {
                        updatePlatformSettings({
                          withdrawalFeePercent: localSettings.withdrawalFeePercent !== undefined ? localSettings.withdrawalFeePercent : 5,
                        });
                      }}
                      className="w-full pl-3.5 pr-8 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500"
                      placeholder="e.g. 5"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-400">%</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span className="text-[10px] text-slate-400">Presets:</span>
                    {[0, 2, 3, 5, 8, 10].map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={async () => {
                          setLocalSettings({ ...localSettings, withdrawalFeePercent: fee });
                          await updatePlatformSettings({ withdrawalFeePercent: fee });
                          showToast(`Withdrawal fee set to ${fee}%`, 'success');
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          (localSettings.withdrawalFeePercent !== undefined ? localSettings.withdrawalFeePercent : 5) === fee
                            ? 'bg-amber-500 text-slate-950 font-black'
                            : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                        }`}
                      >
                        {fee === 0 ? '0% Free' : `${fee}%`}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1">
                    Direct admin access to set withdrawal charge. Deducted automatically on every cashout.
                  </p>
                </div>

                {/* 24-Hour Max Withdrawal Limit ($) */}
                <div className="md:col-span-2 p-4 rounded-xl bg-slate-800/50 border border-amber-500/25 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-400" />
                      <div>
                        <span className="text-xs font-bold text-white">24-Hour Withdrawal Limit (Cooldown Control)</span>
                        <p className="text-[10px] text-slate-400">
                          When ON, users can withdraw up to the configured limit in 24 hours, then must wait 24 hours for the next withdrawal.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextEnabled = !localSettings.isDailyWithdrawalLimitEnabled;
                        setLocalSettings({ ...localSettings, isDailyWithdrawalLimitEnabled: nextEnabled });
                        await updatePlatformSettings({ isDailyWithdrawalLimitEnabled: nextEnabled });
                        showToast(
                          nextEnabled ? '24-Hour Withdrawal Limit Enabled' : '24-Hour Withdrawal Limit Disabled',
                          'success'
                        );
                      }}
                      className={`px-3 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer border ${
                        localSettings.isDailyWithdrawalLimitEnabled
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-900 text-slate-400 border-slate-700'
                      }`}
                    >
                      {localSettings.isDailyWithdrawalLimitEnabled ? 'ON — Limit Active' : 'OFF — Unlimited'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          Max Withdrawal in 24 Hours ($)
                        </label>
                        <span className="text-[10px] text-amber-400 font-mono font-bold">
                          ${Number(localSettings.maxWithdrawal24h ?? 50).toFixed(2)} (₹{Math.round(Number(localSettings.maxWithdrawal24h ?? 50) * 100).toLocaleString('en-IN')})
                        </span>
                      </div>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">$</span>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={localSettings.maxWithdrawal24h !== undefined ? localSettings.maxWithdrawal24h : 50}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            setLocalSettings({ ...localSettings, maxWithdrawal24h: isNaN(val) ? 0 : Math.max(0, val) });
                          }}
                          onBlur={() => {
                            const val = Math.max(0, Number((parseFloat(String(localSettings.maxWithdrawal24h ?? 50)) || 0).toFixed(2)));
                            setLocalSettings({ ...localSettings, maxWithdrawal24h: val });
                            updatePlatformSettings({ maxWithdrawal24h: val });
                          }}
                          className="w-full pl-7 pr-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono font-bold text-amber-300 focus:outline-none focus:border-amber-500"
                          placeholder="e.g. 50"
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-2">
                        <span className="text-[10px] text-slate-400">Presets:</span>
                        {[5, 10, 20, 50, 100, 250, 500].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onClick={async () => {
                              setLocalSettings({
                                ...localSettings,
                                isDailyWithdrawalLimitEnabled: true,
                                maxWithdrawal24h: amt,
                              });
                              await updatePlatformSettings({
                                isDailyWithdrawalLimitEnabled: true,
                                maxWithdrawal24h: amt,
                              });
                              showToast(`24-Hour Withdrawal Limit set to $${amt}`, 'success');
                            }}
                            className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                              localSettings.isDailyWithdrawalLimitEnabled && Number(localSettings.maxWithdrawal24h) === amt
                                ? 'bg-amber-500 text-slate-950 font-black'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                            }`}
                          >
                            ${amt}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-[11px] font-semibold text-slate-300">
                          Max Withdrawals Count / 24h
                        </label>
                        <span className="text-[10px] text-cyan-400 font-mono font-bold">
                          {Number(localSettings.maxWithdrawalsPer24h || 0) > 0
                            ? `${localSettings.maxWithdrawalsPer24h} per 24h`
                            : 'Unlimited Count'}
                        </span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={localSettings.maxWithdrawalsPer24h !== undefined ? localSettings.maxWithdrawalsPer24h : 0}
                        onChange={(e) => {
                          const val = parseInt(e.target.value, 10);
                          setLocalSettings({
                            ...localSettings,
                            maxWithdrawalsPer24h: isNaN(val) ? 0 : Math.max(0, val),
                          });
                        }}
                        onBlur={() => {
                          const val = Math.max(0, parseInt(String(localSettings.maxWithdrawalsPer24h ?? 0), 10) || 0);
                          setLocalSettings({ ...localSettings, maxWithdrawalsPer24h: val });
                          updatePlatformSettings({ maxWithdrawalsPer24h: val });
                        }}
                        className="w-full px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono font-bold text-cyan-300 focus:outline-none focus:border-cyan-500"
                        placeholder="0 = Amount limit only, 1 = 1 per 24h"
                      />
                      <p className="text-[10px] text-slate-500 mt-1">
                        Set <strong>0</strong> for amount-based 24h cap only, or <strong>1</strong> to allow strictly 1 withdrawal every 24 hours.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dedicated Save Button for Financial Limits */}
              <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between">
                <span className="text-[11px] text-slate-400">
                  Settings are auto-saved on change, or click button to save manually:
                </span>
                <button
                  type="button"
                  disabled={isSavingSettings}
                  onClick={async () => {
                    setIsSavingSettings(true);
                    try {
                      const cleanMinRecharge = Math.max(0.01, parseFloat(String(localSettings.minRecharge)) || 0.01);
                      const cleanMinWithdrawal = Math.max(0.01, parseFloat(String(localSettings.minWithdrawal)) || 2);
                      const cleanFee = Math.max(0, parseFloat(String(localSettings.withdrawalFeePercent)) || 0);
                      const cleanMax24h = Math.max(0, Number((parseFloat(String(localSettings.maxWithdrawal24h ?? 50)) || 0).toFixed(2)));
                      const cleanCount24h = Math.max(0, parseInt(String(localSettings.maxWithdrawalsPer24h ?? 0), 10) || 0);
                      const payload = {
                        ...localSettings,
                        minRecharge: cleanMinRecharge,
                        minWithdrawal: cleanMinWithdrawal,
                        withdrawalFeePercent: cleanFee,
                        isDailyWithdrawalLimitEnabled: Boolean(localSettings.isDailyWithdrawalLimitEnabled),
                        maxWithdrawal24h: cleanMax24h,
                        maxWithdrawalsPer24h: cleanCount24h,
                      };
                      setLocalSettings(payload);
                      await updatePlatformSettings(payload);
                      showToast('Financial Limits & 24h Withdrawal Controls saved successfully!', 'success');
                    } finally {
                      setIsSavingSettings(false);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5 shadow-md shadow-emerald-600/30 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingSettings ? 'Saving...' : 'Save Financial Limits'}</span>
                </button>
              </div>
            </div>

            {/* Feature Master Switches */}
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <Power className="w-5 h-5 text-cyan-400" />
                  <div>
                    <h3 className="font-bold text-sm text-white">Platform Financial & System Master Switches</h3>
                    <p className="text-xs text-slate-400">
                      Toggles save immediately to Cloud Firestore and update the entire platform in real time
                    </p>
                  </div>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-lg">
                  Instant Auto-Sync Active
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Add Money Gateway */}
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">Add Money Gateway</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                          localSettings.isRechargeEnabled
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {localSettings.isRechargeEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">Accept user deposits</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('isRechargeEnabled', 'Add Money Gateway')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.isRechargeEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                    role="switch"
                    aria-checked={Boolean(localSettings.isRechargeEnabled)}
                    title={localSettings.isRechargeEnabled ? 'Pause Add Money' : 'Enable Add Money'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.isRechargeEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 2. Withdrawal Cashout */}
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">Withdrawal Cashout</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                          localSettings.isWithdrawalEnabled
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {localSettings.isWithdrawalEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">Allow user cashouts</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('isWithdrawalEnabled', 'Withdrawal Cashout Gateway')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.isWithdrawalEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                    role="switch"
                    aria-checked={Boolean(localSettings.isWithdrawalEnabled)}
                    title={localSettings.isWithdrawalEnabled ? 'Pause Withdrawals' : 'Enable Withdrawals'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.isWithdrawalEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 3. JaduPe Instant UPI Gateway */}
                <div className="p-4 rounded-xl bg-slate-800/60 border border-indigo-500/30 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">JaduPe Gateway</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                          localSettings.isJaduPeEnabled !== false
                            ? 'bg-indigo-500/20 text-indigo-300'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {localSettings.isJaduPeEnabled !== false ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">Instant UPI & Auto Credit</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('isJaduPeEnabled', 'JaduPe Instant UPI Gateway')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.isJaduPeEnabled !== false ? 'bg-indigo-600' : 'bg-slate-700'
                    }`}
                    role="switch"
                    aria-checked={localSettings.isJaduPeEnabled !== false}
                    title={localSettings.isJaduPeEnabled !== false ? 'Pause JaduPe' : 'Enable JaduPe'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.isJaduPeEnabled !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 4. Razorpay Payments */}
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">Razorpay Gateway</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                          localSettings.isRazorpayEnabled
                            ? 'bg-blue-500/20 text-blue-300'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {localSettings.isRazorpayEnabled ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">Cards, UPI & NetBanking</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('isRazorpayEnabled', 'Razorpay Online Gateway')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.isRazorpayEnabled ? 'bg-blue-600' : 'bg-slate-700'
                    }`}
                    role="switch"
                    aria-checked={Boolean(localSettings.isRazorpayEnabled)}
                    title={localSettings.isRazorpayEnabled ? 'Pause Razorpay' : 'Enable Razorpay'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.isRazorpayEnabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 4. SMS Gateway Dispatch */}
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">SMS Gateway</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                          localSettings.smsGatewayActive !== false
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {localSettings.smsGatewayActive !== false ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">apitxt.com OTP dispatch</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('smsGatewayActive', 'SMS OTP Gateway')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.smsGatewayActive !== false ? 'bg-emerald-500' : 'bg-slate-700'
                    }`}
                    role="switch"
                    aria-checked={localSettings.smsGatewayActive !== false}
                    title={localSettings.smsGatewayActive !== false ? 'Disable SMS Gateway' : 'Enable SMS Gateway'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.smsGatewayActive !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>

                {/* 7. E-Commerce Storefront Mode */}
                <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-white">Storefront MCC 5732</span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full uppercase ${
                          localSettings.isShoppingModeActive !== false
                            ? 'bg-teal-500/20 text-teal-300'
                            : 'bg-slate-700 text-slate-400'
                        }`}
                      >
                        {localSettings.isShoppingModeActive !== false ? 'ON' : 'OFF'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400">Retail Shopping Compliance</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('isShoppingModeActive', 'E-Commerce Storefront Mode')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.isShoppingModeActive !== false ? 'bg-teal-600' : 'bg-slate-700'
                    }`}
                    role="switch"
                    aria-checked={localSettings.isShoppingModeActive !== false}
                    title={localSettings.isShoppingModeActive !== false ? 'Disable Shopping Mode' : 'Enable Shopping Mode'}
                  >
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.isShoppingModeActive !== false ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Referral Commission Rates */}
            <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
              <div className="flex items-center gap-2.5 pb-3 border-b border-slate-800">
                <TrendingUp className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-bold text-sm text-white">Multi-Tier Referral Commission Matrix</h3>
                  <p className="text-xs text-slate-400">Percentage rewards distributed to uplines when downline members invest</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tier 1 Direct Invite (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={localSettings.tier1Commission !== undefined ? localSettings.tier1Commission : 10}
                    onChange={(e) => setLocalSettings({ ...localSettings, tier1Commission: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-300"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Directly invited friends (Default 10%)</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tier 2 Second Level (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={localSettings.tier2Commission !== undefined ? localSettings.tier2Commission : 3}
                    onChange={(e) => setLocalSettings({ ...localSettings, tier2Commission: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Invited by Tier 1 members (Default 3%)</p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Tier 3 Third Level (%)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.5"
                    value={localSettings.tier3Commission !== undefined ? localSettings.tier3Commission : 1}
                    onChange={(e) => setLocalSettings({ ...localSettings, tier3Commission: Math.max(0, Number(e.target.value)) })}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-purple-300"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Invited by Tier 2 members (Default 1%)</p>
                </div>
              </div>

              {/* Real-time sync preview for Admin */}
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-slate-300 font-medium">User Panel Live Sync Preview:</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-[11px]">
                  <span className="text-emerald-400 font-bold">Tier 1: {localSettings.tier1Commission ?? 10}%</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-cyan-400 font-bold">Tier 2: {localSettings.tier2Commission ?? 3}%</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-purple-400 font-bold">Tier 3: {localSettings.tier3Commission ?? 1}%</span>
                  <span className="text-slate-500">•</span>
                  <span className="text-amber-300 font-bold">
                    Total: {Number(localSettings.tier1Commission ?? 10) + Number(localSettings.tier2Commission ?? 3) + Number(localSettings.tier3Commission ?? 1)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Save Button Bar */}
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleSaveSystemSettings}
                disabled={isSavingSettings}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/30 transition-all disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingSettings ? 'Saving...' : 'Save All Settings to Cloud'}</span>
              </button>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 6: NOTICES & ANNOUNCEMENTS */}
        {/* ========================================================= */}
        {activeTab === 'notices' && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-bold text-white">Official Notice & Announcement Board</h3>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live: {formatLiveClock(noticeClockNow)}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Post real-time announcements with photos and videos to all user dashboards
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setNoticeAttachments([]);
                  setNoticeMediaUrlInput('');
                  setShowNoticeModal(true);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Post New Notice</span>
              </button>
            </div>

            <div className="space-y-3">
              {notices.map((n) => {
                const timeInfo = formatRealTimeNoticeDate(n, noticeClockNow);
                const mediaList = getNoticeMediaList(n);
                return (
                  <div
                    key={n.id}
                    className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-start justify-between gap-4 shadow-md"
                  >
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/20 text-teal-300 border border-teal-500/30">
                          {n.tag || 'Official'}
                        </span>
                        {n.isImportant && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            Urgent Banner
                          </span>
                        )}
                        {mediaList.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                            {mediaList.length} Media
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400 font-mono flex items-center gap-1">
                          <Clock className="w-3 h-3 text-emerald-400" />
                          {timeInfo.primary}
                        </span>
                      </div>
                      <h4 className="font-bold text-sm text-white">{n.title}</h4>
                      {n.content && (
                        <p className="text-xs text-slate-300 whitespace-pre-line">{n.content}</p>
                      )}

                      {mediaList.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1.5">
                          {mediaList.map((m) => (
                            <div
                              key={m.id}
                              className="rounded-xl overflow-hidden border border-slate-700/80 bg-slate-950"
                            >
                              {m.type === 'video' ? (
                                <video
                                  src={m.url}
                                  controls
                                  playsInline
                                  preload="metadata"
                                  className="w-full max-h-48 object-contain bg-black"
                                />
                              ) : (
                                <img
                                  src={m.url}
                                  alt={m.fileName || n.title}
                                  className="w-full max-h-48 object-cover"
                                  loading="lazy"
                                />
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={async () => {
                        await deleteNotice(n.id);
                        showToast(`Notice deleted successfully`, 'info');
                      }}
                      className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 transition-colors shrink-0 cursor-pointer"
                      title="Delete Notice"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: OFFICIAL GIFT CARDS & PROMOTIONAL VOUCHERS MANAGER */}
        {/* ========================================================= */}
        {activeTab === 'promos' && (
          <div className="space-y-6">
            {/* GIFT PROMO CODES MANAGER */}
            <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Ticket className="w-5 h-5 text-emerald-400" />
                    <h3 className="text-base font-bold text-white">Gift / Promo Redemption Codes</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      {promoCodes.filter((p) => !isPromoExpiredHelper(p) && p.isActive !== false).length} Active
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
                      {promoCodes.filter((p) => isPromoExpiredHelper(p)).length} Expired
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      Auto-Expiry Active: Every gift code automatically expires at 11:59 PM IST on the same day — even if redemption uses remain.
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleOpenCreatePromo}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold transition-all shadow-md shadow-emerald-950/40 cursor-pointer active:scale-95"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create New Gift Code</span>
                </button>
              </div>

              {/* 1-Click Quick Preset Promo Code Generators */}
              <div className="p-3 rounded-2xl bg-slate-950/60 border border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-bold text-slate-300">1-Click Quick Gift Code Generators:</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[
                    { code: 'WELCOME50', amount: 50 },
                    { code: 'NEXA100', amount: 100 },
                    { code: 'FESTIVE200', amount: 200 },
                    { code: 'VIP500', amount: 500 },
                  ].map((preset) => {
                    const isExisting = promoCodes.some((p) => p.code.toUpperCase() === preset.code);
                    return (
                      <button
                        key={preset.code}
                        type="button"
                        onClick={() => handleCreatePresetPromo(preset.code, preset.amount, 200)}
                        className={`px-3 py-1 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                          isExisting
                            ? 'bg-slate-800/80 text-slate-400 border-slate-700 cursor-default'
                            : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30'
                        }`}
                        title={isExisting ? 'Code already exists in database' : `Click to generate ${preset.code} ($${preset.amount})`}
                      >
                        <span>{preset.code}</span>
                        <span className="text-amber-300">(${preset.amount})</span>
                        {isExisting ? <Check className="w-3 h-3 text-slate-500" /> : <Plus className="w-3 h-3 text-emerald-400" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {promoCodes.length === 0 ? (
                <div className="py-10 text-center rounded-2xl bg-slate-950/40 border border-dashed border-slate-800">
                  <Ticket className="w-10 h-10 text-slate-600 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-300">No Custom Gift Codes Created Yet</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    Click "Create New Gift Code" or use quick presets above to generate your first promotion card.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenCreatePromo}
                    className="mt-3 px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    + Create First Gift Code
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {promoCodes.map((p) => {
                    const isCopied = copiedPromoCode === p.code;
                    const used = p.usedCount || 0;
                    const max = p.maxUses || 100;
                    const percentUsed = Math.min(100, Math.round((used / max) * 100));
                    const isExhausted = used >= max;
                    const isExpired = isPromoExpiredHelper(p);

                    return (
                      <div
                        key={p.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col justify-between shadow-md ${
                          isExpired
                            ? 'bg-slate-950/60 border-rose-900/50 opacity-75'
                            : p.isActive === false
                            ? 'bg-slate-950/50 border-slate-800 opacity-60'
                            : isExhausted
                            ? 'bg-slate-950/70 border-rose-900/40'
                            : 'bg-slate-950/80 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="space-y-3">
                          {/* Code Header & Actions */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span
                                className={`font-mono font-black text-sm tracking-wider px-3 py-1 rounded-xl border flex items-center gap-1.5 ${
                                  isExpired
                                    ? 'text-rose-300 bg-rose-950/50 border-rose-800/60 line-through'
                                    : 'text-emerald-400 bg-emerald-950/60 border-emerald-800/60'
                                }`}
                              >
                                <span>{p.code}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(p.code);
                                  setCopiedPromoCode(p.code);
                                  setTimeout(() => setCopiedPromoCode(null), 2000);
                                  showToast(`Copied code "${p.code}"!`, 'success');
                                }}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                                title="Copy Promo Code"
                              >
                                {isCopied ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              {!isExpired && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditPromo(p)}
                                  className="p-1.5 rounded-lg text-amber-400 hover:bg-amber-500/20 transition-colors cursor-pointer"
                                  title="Edit Gift Code"
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={async () => {
                                  await deletePromoCode(p.id, p.code);
                                }}
                                className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20 transition-colors cursor-pointer"
                                title="Delete Gift Code"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          {/* Value & Status */}
                          <div className="flex items-center justify-between pt-1">
                            <div>
                              <div className="text-[10px] text-slate-400">Cash Payout:</div>
                              <div className={`text-base font-black font-mono ${isExpired ? 'text-slate-400' : 'text-emerald-400'}`}>
                                ${p.amount.toFixed(2)}
                              </div>
                            </div>

                            <div className="text-right">
                              {isExpired ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/40">
                                  <Clock className="w-3 h-3" />
                                  Expired (Auto)
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleTogglePromoActive(p)}
                                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors cursor-pointer ${
                                    p.isActive !== false
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25'
                                      : 'bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-750'
                                  }`}
                                >
                                  {p.isActive !== false ? '● Active' : '○ Paused'}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Usage Progress */}
                          <div className="space-y-1 pt-1">
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>Redemptions:</span>
                              <span className="font-mono font-bold text-slate-200">
                                {used} / {max} ({percentUsed}%)
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  isExpired || isExhausted ? 'bg-rose-500' : 'bg-emerald-500'
                                }`}
                                style={{ width: `${percentUsed}%` }}
                              />
                            </div>
                          </div>

                          {/* Expiry Metadata Row */}
                          <div
                            className={`px-2.5 py-1.5 rounded-lg text-[10px] flex items-center justify-between border ${
                              isExpired
                                ? 'bg-rose-950/30 border-rose-900/50 text-rose-300'
                                : 'bg-amber-950/25 border-amber-800/40 text-amber-300'
                            }`}
                          >
                            <span className="flex items-center gap-1 font-semibold">
                              <Clock className="w-3 h-3 shrink-0" />
                              {isExpired
                                ? `Expired (${p.validDateIST || 'Past Day'} 11:59 PM IST)`
                                : `Expires Tonight 11:59 PM IST`}
                            </span>
                            {isExpired && !isExhausted && (
                              <span className="text-[9px] text-rose-400 font-bold">
                                {max - used} left voided
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Status Footer */}
                        <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px]">
                          {isExpired ? (
                            <>
                              <span className="text-rose-400 font-semibold flex items-center gap-1">
                                <XCircle className="w-3 h-3" /> Auto-Expired at Midnight
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await deletePromoCode(p.id, p.code);
                                }}
                                className="text-slate-400 hover:text-rose-300 font-semibold cursor-pointer"
                              >
                                Remove
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenEditPromo(p)}
                                className="text-amber-400 hover:text-amber-300 font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <Edit className="w-3 h-3" />
                                <span>Edit Code / Limit</span>
                              </button>
                              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> {isExhausted ? 'Limit Full' : 'Ready to Redeem'}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB: HOME BANNERS & PHOTO CAROUSEL MANAGER */}
        {/* ========================================================= */}
        {activeTab === 'banners' && (
          <Suspense fallback={<AdminSubTabFallback />}>
            <AdminBannerManager />
          </Suspense>
        )}

        {/* ========================================================= */}
        {/* TAB: GOOGLE ADMOB BANNER ADS MANAGER */}
        {/* ========================================================= */}
        {activeTab === 'admob' && canAccessTab('admob') && (
          <Suspense fallback={<AdminSubTabFallback />}>
            <AdminAdMobManager />
          </Suspense>
        )}

        {/* ========================================================= */}
        {/* TAB: INSTANT IN-APP PUSH NOTIFICATION CENTER */}
        {/* ========================================================= */}
        {activeTab === 'notifications' && canAccessTab('notifications') && (
          <Suspense fallback={<AdminSubTabFallback />}>
            <AdminNotificationCenter
              authToken={adminAuthToken}
              adminPin={adminAuthToken || ''}
              adminUsers={adminUsers}
              showToast={showToast}
            />
          </Suspense>
        )}

        {/* ========================================================= */}
        {/* TAB: ROLE-BASED SUB-ADMINS (MASTER ADMIN ONLY) */}
        {/* ========================================================= */}
        {activeTab === 'subadmins' && canAccessTab('subadmins') && (
          <Suspense fallback={<AdminSubTabFallback />}>
            <AdminSubAdminsManager
              authToken={adminAuthToken}
              adminPin={adminAuthToken || ''}
              showToast={showToast}
            />
          </Suspense>
        )}

        {/* ========================================================= */}
        {/* TAB: OTP & SMS TEMPLATES MANAGER (ADMIN CONTROL) */}
        {/* ========================================================= */}
        {activeTab === 'otp' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Header with Save Button */}
            <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl">
              <div>
                <div className="flex items-center gap-2.5">
                  <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-black text-white">OTP & SMS Gateway Master Control (Admin)</h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border ${
                          localSettings.smsGatewayActive !== false
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                        }`}
                      >
                        {localSettings.smsGatewayActive !== false ? 'OTP Verification ON' : 'OTP Bypassed (OFF)'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Configure SMS Gateway (APITxT / Fast2SMS / Custom), edit OTP templates, set Master OTP, and monitor live user OTP codes.
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={fetchOtpLogs}
                  disabled={isLoadingOtpLogs}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOtpLogs ? 'animate-spin text-amber-400' : ''}`} />
                  <span>Refresh Logs</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSaveOtpSettingsAll()}
                  disabled={isSavingSettings}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg shadow-amber-950/40 transition-all cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingSettings ? 'Saving All Settings...' : 'Save All OTP & SMS Settings'}</span>
                </button>
              </div>
            </div>

            {/* Master OTP Switches & Quick Controls Bar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. Require SMS OTP on Registration & Reset */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex items-center justify-between gap-3 shadow-lg">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white">Require SMS OTP</span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                        localSettings.smsGatewayActive !== false
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {localSettings.smsGatewayActive !== false ? 'ACTIVE (ON)' : 'DISABLED (OFF)'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {localSettings.smsGatewayActive !== false
                      ? 'Users must verify 6-digit SMS OTP to Sign Up or Reset Password.'
                      : 'OTP is bypassed! Users can Sign Up directly without waiting for SMS.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleSetting('smsGatewayActive', 'SMS OTP Verification')}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                    localSettings.smsGatewayActive !== false ? 'bg-emerald-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                      localSettings.smsGatewayActive !== false ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {/* 2. Master Fallback / Emergency OTP */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-300">Master Fallback OTP</span>
                      <span
                        className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                          localSettings.enableMasterOtp
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                            : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {localSettings.enableMasterOtp ? 'ENABLED' : 'OFF'}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">Universal backup OTP if user SMS is delayed</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSetting('enableMasterOtp', 'Master Fallback OTP')}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      localSettings.enableMasterOtp ? 'bg-amber-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                        localSettings.enableMasterOtp ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={localSettings.masterFallbackOtp || '888999'}
                    onChange={(e) =>
                      setLocalSettings({
                        ...localSettings,
                        masterFallbackOtp: e.target.value.replace(/\D/g, '').slice(0, 6),
                      })
                    }
                    placeholder="6-digit Master OTP"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono font-black text-amber-300 tracking-widest focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleSaveOtpSettingsAll()}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/30 text-[11px] font-bold cursor-pointer"
                  >
                    Set Code
                  </button>
                </div>
              </div>

              {/* 3. OTP Validity Duration (Minutes) */}
              <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2.5 shadow-lg">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white block">OTP Expiry Time</span>
                    <span className="text-[10px] text-slate-400">How long each dispatched OTP stays valid</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {localSettings.otpValidityMinutes || 5} Mins
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {[3, 5, 10, 15, 30].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={async () => {
                        const updated = { ...localSettings, otpValidityMinutes: mins };
                        setLocalSettings(updated);
                        await updatePlatformSettings({ otpValidityMinutes: mins });
                        showToast(`OTP validity set to ${mins} minutes!`, 'success');
                      }}
                      className={`flex-1 py-1.5 rounded-xl text-xs font-bold font-mono border transition-all cursor-pointer ${
                        (localSettings.otpValidityMinutes || 5) === mins
                          ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                          : 'bg-slate-950 border-slate-800 text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Template Editors Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Registration SMS Template Card */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
                      <Users className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-white">Registration OTP Message</h3>
                      <p className="text-[11px] text-slate-400">Dispatched when new users click "Send OTP"</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const defTpl =
                          'Dear user, your Nexa AI registration verification code is {OTP}. Valid for 5 minutes. Do not share with anyone.';
                        handleSaveOtpSettingsAll(
                          { registrationOtpTemplate: defTpl },
                          'Reset Registration SMS template to default & saved!'
                        );
                      }}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                    >
                      Reset Default
                    </button>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                      Sign Up
                    </span>
                  </div>
                </div>

                {/* Placeholders chips */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-1.5">Click tag to insert into template:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { tag: '{OTP}', label: '6-digit OTP Code' },
                      { tag: '{APP_NAME}', label: 'App Name (Nexa AI)' },
                      { tag: '{PHONE}', label: 'User Mobile' },
                      { tag: '{VALIDITY}', label: 'Expiry Minutes' },
                    ].map(({ tag, label }) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const current = localSettings.registrationOtpTemplate || '';
                          const nextVal = current + (current.endsWith(' ') || !current ? '' : ' ') + tag;
                          setLocalSettings({
                            ...localSettings,
                            registrationOtpTemplate: nextVal,
                          });
                          updatePlatformSettings({ registrationOtpTemplate: nextVal });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-cyan-300 border border-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
                        title={label}
                      >
                        <Plus className="w-3 h-3 text-cyan-400" />
                        <span>{tag}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Textarea */}
                <div>
                  <textarea
                    rows={4}
                    value={localSettings.registrationOtpTemplate || ''}
                    onChange={(e) =>
                      setLocalSettings({ ...localSettings, registrationOtpTemplate: e.target.value })
                    }
                    onBlur={() => {
                      if (localSettings.registrationOtpTemplate?.trim()) {
                        updatePlatformSettings({
                          registrationOtpTemplate: localSettings.registrationOtpTemplate.trim(),
                        });
                      }
                    }}
                    placeholder="Enter message text for Registration OTP (use {OTP} for 6-digit code)..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500 leading-relaxed font-sans"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                    <span>
                      Length: <strong className="text-slate-300 font-mono">{(localSettings.registrationOtpTemplate || '').length}</strong> characters
                    </span>
                    <span className="text-emerald-400 font-semibold">
                      ✓ Auto-includes {'{OTP}'} in user SMS
                    </span>
                  </div>
                </div>

                {/* Direct Save Button for Registration Template */}
                <button
                  type="button"
                  onClick={() =>
                    handleSaveOtpSettingsAll(
                      { registrationOtpTemplate: localSettings.registrationOtpTemplate },
                      'Registration SMS Template saved! Users will now receive this exact SMS.'
                    )
                  }
                  disabled={isSavingSettings}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingSettings ? 'Saving Template...' : 'Save Registration SMS Template'}</span>
                </button>

                {/* Live Message Bubble Preview */}
                <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                    <span className="flex items-center gap-1">
                      <Smartphone className="w-3 h-3 text-emerald-400" /> Live SMS Preview (User Phone)
                    </span>
                    <span className="font-mono text-slate-500">Sender: AX-{localSettings.smsSenderId || 'NEXAAI'}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-800/90 border border-slate-700/70 text-xs text-slate-100 shadow-inner">
                    <div className="text-[10px] font-bold text-emerald-400 mb-1 flex items-center justify-between">
                      <span>{localSettings.smsSenderId || 'NEXAAI'} VERIFICATION</span>
                      <span className="text-slate-400 font-normal">Now</span>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">
                      {(() => {
                        const raw =
                          localSettings.registrationOtpTemplate ||
                          'Dear user, your Nexa AI registration verification code is {OTP}. Valid for 5 minutes. Do not share with anyone.';
                        let formatted = raw
                          .replace(/\{\{?OTP\}?\}|\[OTP\]|<OTP>|\{CODE\}|\{#var#\}/gi, '489215')
                          .replace(/\{\{?APP_NAME\}?\}|\[APP_NAME\]/gi, 'Nexa AI')
                          .replace(/\{\{?PHONE\}?\}|\{\{?MOBILE\}?\}|\[PHONE\]/gi, '9876543210')
                          .replace(/\{\{?VALIDITY\}?\}|\{\{?MINUTES\}?\}|\{\{?TIME\}?\}/gi, String(localSettings.otpValidityMinutes || 5));
                        if (!formatted.includes('489215')) {
                          formatted = `${formatted.trim()} (OTP: 489215)`;
                        }
                        return formatted;
                      })()}
                    </p>
                  </div>
                </div>
              </div>

              {/* Forgot Password SMS Template Card */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-orange-500/15 text-orange-400">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm text-white">Forgot Password OTP Message</h3>
                      <p className="text-[11px] text-slate-400">Dispatched when user requests password reset</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        const defTpl =
                          'Your Nexa AI password reset code is {OTP}. Valid for 5 minutes. If not requested by you, please ignore this SMS.';
                        handleSaveOtpSettingsAll(
                          { forgotPasswordOtpTemplate: defTpl },
                          'Reset Forgot Password SMS template to default & saved!'
                        );
                      }}
                      className="px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
                    >
                      Reset Default
                    </button>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-orange-500/15 text-orange-400 border border-orange-500/30">
                      Reset Password
                    </span>
                  </div>
                </div>

                {/* Placeholders chips */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-400 mb-1.5">Click tag to insert into template:</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { tag: '{OTP}', label: '6-digit OTP Code' },
                      { tag: '{APP_NAME}', label: 'App Name (Nexa AI)' },
                      { tag: '{PHONE}', label: 'User Mobile' },
                      { tag: '{VALIDITY}', label: 'Expiry Minutes' },
                    ].map(({ tag, label }) => (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => {
                          const current = localSettings.forgotPasswordOtpTemplate || '';
                          const nextVal = current + (current.endsWith(' ') || !current ? '' : ' ') + tag;
                          setLocalSettings({
                            ...localSettings,
                            forgotPasswordOtpTemplate: nextVal,
                          });
                          updatePlatformSettings({ forgotPasswordOtpTemplate: nextVal });
                        }}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-mono text-cyan-300 border border-slate-700 flex items-center gap-1 transition-colors cursor-pointer"
                        title={label}
                      >
                        <Plus className="w-3 h-3 text-cyan-400" />
                        <span>{tag}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Textarea */}
                <div>
                  <textarea
                    rows={4}
                    value={localSettings.forgotPasswordOtpTemplate || ''}
                    onChange={(e) =>
                      setLocalSettings({ ...localSettings, forgotPasswordOtpTemplate: e.target.value })
                    }
                    onBlur={() => {
                      if (localSettings.forgotPasswordOtpTemplate?.trim()) {
                        updatePlatformSettings({
                          forgotPasswordOtpTemplate: localSettings.forgotPasswordOtpTemplate.trim(),
                        });
                      }
                    }}
                    placeholder="Enter message text for Forgot Password OTP (use {OTP} for 6-digit code)..."
                    className="w-full px-3.5 py-2.5 rounded-2xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-amber-500 leading-relaxed font-sans"
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                    <span>
                      Length: <strong className="text-slate-300 font-mono">{(localSettings.forgotPasswordOtpTemplate || '').length}</strong> characters
                    </span>
                    <span className="text-amber-400 font-semibold">
                      ✓ Auto-includes {'{OTP}'} in user SMS
                    </span>
                  </div>
                </div>

                {/* Direct Save Button for Forgot Password Template */}
                <button
                  type="button"
                  onClick={() =>
                    handleSaveOtpSettingsAll(
                      { forgotPasswordOtpTemplate: localSettings.forgotPasswordOtpTemplate },
                      'Forgot Password SMS Template saved! Users will now receive this exact SMS.'
                    )
                  }
                  disabled={isSavingSettings}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Save className="w-4 h-4" />
                  <span>{isSavingSettings ? 'Saving Template...' : 'Save Forgot Password SMS Template'}</span>
                </button>

                {/* Live Message Bubble Preview */}
                <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between text-[10px] text-slate-400 font-medium">
                    <span className="flex items-center gap-1">
                      <Smartphone className="w-3 h-3 text-orange-400" /> Live SMS Preview (User Phone)
                    </span>
                    <span className="font-mono text-slate-500">Sender: AX-{localSettings.smsSenderId || 'NEXAAI'}</span>
                  </div>
                  <div className="p-3 rounded-2xl bg-slate-800/90 border border-slate-700/70 text-xs text-slate-100 shadow-inner">
                    <div className="text-[10px] font-bold text-orange-400 mb-1 flex items-center justify-between">
                      <span>{localSettings.smsSenderId || 'NEXAAI'} SECURITY</span>
                      <span className="text-slate-400 font-normal">Now</span>
                    </div>
                    <p className="leading-relaxed whitespace-pre-wrap">
                      {(() => {
                        const raw =
                          localSettings.forgotPasswordOtpTemplate ||
                          'Your Nexa AI password reset code is {OTP}. Valid for 5 minutes. If not requested by you, please ignore this SMS.';
                        let formatted = raw
                          .replace(/\{\{?OTP\}?\}|\[OTP\]|<OTP>|\{CODE\}|\{#var#\}/gi, '731046')
                          .replace(/\{\{?APP_NAME\}?\}|\[APP_NAME\]/gi, 'Nexa AI')
                          .replace(/\{\{?PHONE\}?\}|\{\{?MOBILE\}?\}|\[PHONE\]/gi, '9876543210')
                          .replace(/\{\{?VALIDITY\}?\}|\{\{?MINUTES\}?\}|\{\{?TIME\}?\}/gi, String(localSettings.otpValidityMinutes || 5));
                        if (!formatted.includes('731046')) {
                          formatted = `${formatted.trim()} (OTP: 731046)`;
                        }
                        return formatted;
                      })()}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Gateway Settings & Test Dispatcher Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Gateway Provider Settings */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Settings className="w-4 h-4 text-cyan-400" />
                      <h3 className="font-bold text-sm text-white">SMS Gateway Configuration</h3>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 uppercase">
                      {localSettings.smsGatewayProvider || 'apitxt'}
                    </span>
                  </div>

                  <div className="space-y-3 text-xs">
                    <div>
                      <label className="block text-slate-400 font-medium mb-1">Gateway Provider</label>
                      <select
                        value={localSettings.smsGatewayProvider || 'apitxt'}
                        onChange={(e) => setLocalSettings({ ...localSettings, smsGatewayProvider: e.target.value as any })}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white font-semibold focus:outline-none focus:border-cyan-500"
                      >
                        <option value="apitxt">APITxT.com SMS Gateway (Default)</option>
                        <option value="fast2sms">Fast2SMS India Bulk V2</option>
                        <option value="custom">Custom HTTP / Webhook SMS API</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-400 font-medium mb-1">Sender ID / Header (6 Letters)</label>
                      <input
                        type="text"
                        maxLength={8}
                        value={localSettings.smsSenderId || 'NEXAAI'}
                        onChange={(e) => setLocalSettings({ ...localSettings, smsSenderId: e.target.value.toUpperCase() })}
                        placeholder="NEXAAI"
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono uppercase font-bold focus:outline-none focus:border-cyan-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-400 font-medium">
                          {localSettings.smsGatewayProvider === 'fast2sms'
                            ? 'Fast2SMS Authorization API Key'
                            : localSettings.smsGatewayProvider === 'custom'
                            ? 'Custom API Bearer Token / Auth Key'
                            : 'APITxT Auth Key (API Key)'}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard?.writeText(localSettings.smsAuthKey || '');
                            showToast('Copied SMS Auth Key!', 'info');
                          }}
                          className="text-[10px] text-cyan-400 hover:underline font-semibold"
                        >
                          Copy Key
                        </button>
                      </div>
                      <input
                        type="text"
                        value={localSettings.smsAuthKey ?? 'wSh_e0TCgFj24rsQv3NxX3FVrqYXFUl42bJb1eVNrss'}
                        onChange={(e) => setLocalSettings({ ...localSettings, smsAuthKey: e.target.value.trim() })}
                        placeholder="Enter SMS Gateway API Auth Key"
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-amber-300 font-mono text-[11px] focus:outline-none focus:border-amber-500"
                      />
                    </div>

                    {localSettings.smsGatewayProvider === 'custom' && (
                      <div>
                        <label className="block text-slate-400 font-medium mb-1">
                          Custom SMS Gateway URL (Supports {'{PHONE}'}, {'{OTP}'}, {'{MESSAGE}'})
                        </label>
                        <input
                          type="text"
                          value={localSettings.customSmsWebhookUrl || ''}
                          onChange={(e) => setLocalSettings({ ...localSettings, customSmsWebhookUrl: e.target.value })}
                          placeholder="https://api.yourdomain.com/send?phone={PHONE}&otp={OTP}&msg={MESSAGE}"
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-cyan-300 font-mono text-[11px] focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => handleSaveOtpSettingsAll()}
                    disabled={isSavingSettings}
                    className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingSettings ? 'Saving Gateway...' : 'Save Gateway Configuration'}</span>
                  </button>
                </div>
              </div>

              {/* Test SMS Dispatcher & Manual User OTP Generator */}
              <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl lg:col-span-2 flex flex-col justify-between">
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Send className="w-4 h-4 text-amber-400" />
                      <div>
                        <h3 className="font-bold text-sm text-white">Live SMS Dispatcher & Direct User OTP Generator</h3>
                        <p className="text-[11px] text-slate-400">
                          Send a live OTP to any user's phone number. The generated OTP also works for user Registration & Password Reset!
                        </p>
                      </div>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                      Live OTP Generator
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <label className="block text-slate-400 font-medium mb-1">Target 10-Digit Mobile Number</label>
                      <div className="flex items-center rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 focus-within:border-amber-500">
                        <span className="text-slate-400 font-bold mr-2 text-xs">+91</span>
                        <input
                          type="tel"
                          maxLength={10}
                          value={testSmsPhone}
                          onChange={(e) => setTestSmsPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                          placeholder="e.g. 9876543210"
                          className="w-full bg-transparent text-white font-mono text-xs outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-slate-400 font-medium mb-1">OTP Purpose / Template</label>
                      <select
                        value={testSmsPurpose}
                        onChange={(e) => setTestSmsPurpose(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs font-semibold focus:outline-none focus:border-amber-500"
                      >
                        <option value="register">Registration OTP (Sign Up)</option>
                        <option value="forgot-password">Forgot Password OTP (Reset)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-400 font-medium mb-1">Custom 6-Digit OTP (Optional)</label>
                      <input
                        type="text"
                        maxLength={6}
                        value={testCustomOtp}
                        onChange={(e) => setTestCustomOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="Auto Random (or type 6 digits)"
                        className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-amber-300 font-mono text-xs font-bold outline-none focus:border-amber-500"
                      />
                    </div>
                  </div>

                  {/* Live Result Box after dispatching */}
                  {lastTestSmsResult && (
                    <div className="p-3.5 rounded-2xl bg-slate-950/90 border border-amber-500/40 space-y-2 animate-in fade-in">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase">
                            Active OTP Generated
                          </span>
                          <span className="text-xs font-mono text-slate-300">
                            Mobile: <strong className="text-white">+91 {lastTestSmsResult.mobile}</strong>
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-slate-400">OTP Code:</span>
                          <span className="font-mono font-black text-sm text-amber-300 bg-amber-500/15 px-2.5 py-0.5 rounded-lg border border-amber-500/40 tracking-widest">
                            {lastTestSmsResult.otp}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(lastTestSmsResult.otp);
                              showToast(`Copied OTP: ${lastTestSmsResult.otp}`, 'success');
                            }}
                            className="px-2.5 py-1 rounded-lg bg-amber-500 text-slate-950 font-black text-[10px] hover:bg-amber-400 transition-colors cursor-pointer"
                          >
                            Copy OTP
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-slate-300 font-mono bg-slate-900/90 p-2.5 rounded-xl border border-slate-800">
                        {lastTestSmsResult.formattedMessage}
                      </p>
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span>Gateway: <strong className="text-cyan-300 uppercase">{lastTestSmsResult.provider}</strong></span>
                        <span>Status: <strong className="text-emerald-400">{lastTestSmsResult.statusText}</strong></span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-800">
                  <span className="text-[11px] text-slate-400">
                    Dispatches SMS via selected gateway and activates this 6-digit OTP for <strong className="text-slate-200">+91 {testSmsPhone || 'User'}</strong>.
                  </span>
                  <button
                    type="button"
                    onClick={() => handleSendTestSms()}
                    disabled={isSendingTestSms}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-xs shadow-lg transition-all disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSendingTestSms ? 'Dispatching SMS...' : 'Send Live OTP SMS Now'}</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Real-Time Dispatched OTP Logs Table (Admin Only) */}
            <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-cyan-500/15 text-cyan-400">
                    <Clock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-sm text-white">Live Dispatched OTP Logs & Match Monitor</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                        {otpLogs.length} Total Logs
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Real-time status of all sent OTPs. Admin can view/copy secret OTP codes or manually verify any user's OTP.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Search */}
                  <div className="flex items-center rounded-xl bg-slate-950 border border-slate-800 px-3 py-1.5 text-xs text-slate-300">
                    <Search className="w-3.5 h-3.5 text-slate-500 mr-2" />
                    <input
                      type="text"
                      value={otpLogSearch}
                      onChange={(e) => setOtpLogSearch(e.target.value)}
                      placeholder="Search mobile or OTP..."
                      className="bg-transparent outline-none w-32 sm:w-40 font-mono text-xs"
                    />
                  </div>

                  {/* Show/Hide OTP Toggle for Admin */}
                  <button
                    type="button"
                    onClick={() => setShowAdminOtpSecret(!showAdminOtpSecret)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors cursor-pointer"
                  >
                    {showAdminOtpSecret ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5 text-slate-400" />}
                    <span>{showAdminOtpSecret ? 'Hide Codes' : 'Show Secret Codes'}</span>
                  </button>

                  {otpLogs.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearOtpLogs}
                      className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold border border-rose-500/30 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Clear Logs</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Logs Table */}
              <div className="overflow-x-auto rounded-2xl border border-slate-800">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 text-[11px] uppercase tracking-wider font-semibold">
                      <th className="py-3 px-3">Mobile Number</th>
                      <th className="py-3 px-3">Purpose</th>
                      <th className="py-3 px-3">Secret OTP Code</th>
                      <th className="py-3 px-3">Dispatched Message & Gateway</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3">Time</th>
                      <th className="py-3 px-3 text-right">Admin Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 bg-slate-950/40">
                    {otpLogs.filter(
                      (log) =>
                        !otpLogSearch ||
                        log.mobile.includes(otpLogSearch) ||
                        (log.otp && log.otp.includes(otpLogSearch))
                    ).length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500 text-xs">
                          No OTPs dispatched yet. Use the Live SMS Dispatcher above or wait for user OTP requests.
                        </td>
                      </tr>
                    ) : (
                      otpLogs
                        .filter(
                          (log) =>
                            !otpLogSearch ||
                            log.mobile.includes(otpLogSearch) ||
                            (log.otp && log.otp.includes(otpLogSearch))
                        )
                        .map((log) => (
                          <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                            <td className="py-3 px-3 font-mono font-bold text-white whitespace-nowrap">
                              +91 {log.mobile}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                                  log.purpose === 'register'
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : log.purpose === 'forgot-password'
                                    ? 'bg-orange-500/15 text-orange-300 border border-orange-500/30'
                                    : log.purpose === 'withdraw'
                                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/30'
                                    : log.purpose === 'p2p'
                                    ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                    : 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                }`}
                              >
                                {log.purpose === 'register'
                                  ? 'Registration'
                                  : log.purpose === 'forgot-password'
                                  ? 'Forgot Pass'
                                  : log.purpose === 'withdraw'
                                  ? 'Withdrawal'
                                  : log.purpose === 'p2p'
                                  ? 'P2P Transfer'
                                  : 'Admin Test'}
                              </span>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                {showAdminOtpSecret ? (
                                  <span className="font-mono font-black text-amber-400 tracking-wider bg-amber-500/15 px-2.5 py-0.5 rounded-md border border-amber-500/30 text-xs">
                                    {log.otp}
                                  </span>
                                ) : (
                                  <span className="font-mono text-slate-500 tracking-widest">
                                    ••••••
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    navigator.clipboard?.writeText(log.otp);
                                    showToast(`Copied OTP ${log.otp} for +91 ${log.mobile}`, 'success');
                                  }}
                                  className="p-1 rounded-md bg-slate-800 hover:bg-slate-700 text-amber-300 border border-slate-700 cursor-pointer"
                                  title="Copy OTP Code"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-[11px] text-slate-300 max-w-xs">
                              <div className="truncate" title={log.message}>{log.message}</div>
                              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                                {log.provider ? `[${log.provider.toUpperCase()}] ` : ''}
                                {log.gatewayStatus || 'Logged in Admin Monitor'}
                              </div>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              {log.status === 'verified' ? (
                                <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                                </span>
                              ) : log.status === 'wrong_otp' ? (
                                <span className="flex items-center gap-1 text-[11px] font-bold text-rose-400">
                                  <XCircle className="w-3.5 h-3.5" /> Wrong OTP ({log.attempts})
                                </span>
                              ) : log.status === 'expired' ? (
                                <span className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                  <Clock className="w-3.5 h-3.5" /> Expired
                                </span>
                              ) : (
                                <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-400">
                                  <RefreshCw className="w-3 h-3 animate-spin" /> Pending
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3 text-[11px] font-mono text-slate-400 whitespace-nowrap">
                              {log.createdAt}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              <div className="flex items-center justify-end gap-1.5">
                                {log.status !== 'verified' && (
                                  <button
                                    type="button"
                                    onClick={() => handleAdminVerifyOtpLog(log)}
                                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold cursor-pointer"
                                    title="Mark OTP Verified & Active"
                                  >
                                    Approve
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleSendTestSms(
                                      log.mobile,
                                      log.purpose === 'forgot-password' ? 'forgot-password' : 'register'
                                    )
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[10px] font-bold cursor-pointer"
                                  title="Resend New OTP to this Mobile"
                                >
                                  Resend
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* MODAL 0: RE-LINK UPLINER / SPONSOR */}
      {/* ========================================================= */}
      {showRelinkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-orange-500/30 p-6 space-y-4 shadow-2xl text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-orange-500/20 text-orange-400 flex items-center justify-center font-bold">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-white">Re-link Upliner / Sponsor</h3>
                  <p className="text-xs text-slate-400">Connect a member to their correct sponsor / upliner</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRelinkModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  1. Select Member to Re-link:
                </label>
                <select
                  value={targetRelinkUserId}
                  onChange={(e) => setTargetRelinkUserId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-medium focus:outline-none focus:border-orange-500"
                >
                  <option value="">-- Choose Member --</option>
                  {adminUsers.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.nickname || 'Member'} (+91 {u.phone}) • ID: {u.id} {u.invitedBy ? `[Current Inviter: ${u.invitedBy}]` : '[Direct]'}
                    </option>
                  ))}
                </select>
              </div>

              {targetRelinkUserId && (() => {
                const sel = adminUsers.find((u) => u.id === targetRelinkUserId);
                return sel ? (
                  <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400">Current Sponsor:</span>
                    <strong className="text-amber-400">
                      {sel.inviterName ? `${sel.inviterName} (${sel.invitedBy || 'Direct'})` : sel.invitedBy || 'Direct (None)'}
                    </strong>
                  </div>
                ) : null;
              })()}

              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  2. Select New Upline Sponsor from Registered Members:
                </label>
                <select
                  value={selectedUplineUserId}
                  onChange={(e) => {
                    setSelectedUplineUserId(e.target.value);
                    if (e.target.value) setRelinkCustomCode('');
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-emerald-300 font-medium focus:outline-none focus:border-emerald-500"
                >
                  <option value="">-- Choose Upline Sponsor --</option>
                  {adminUsers
                    .filter((u) => u.id !== targetRelinkUserId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.nickname || 'Sponsor'} (+91 {u.phone}) • Code: {u.invitationCode || '4AB86'}
                      </option>
                    ))}
                </select>
              </div>

              <div className="relative flex items-center justify-center my-1">
                <span className="h-px bg-slate-800 w-full" />
                <span className="px-2 text-[10px] text-slate-500 uppercase bg-slate-900 font-bold shrink-0">OR ENTER CODE MANUALLY</span>
                <span className="h-px bg-slate-800 w-full" />
              </div>

              <div>
                <label className="block font-bold text-slate-300 mb-1">
                  Or Type Sponsor Code / Mobile Number directly:
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={relinkCustomCode}
                    onChange={(e) => {
                      setRelinkCustomCode(e.target.value.toUpperCase());
                      if (e.target.value) setSelectedUplineUserId('');
                    }}
                    placeholder="e.g. 4AB86 or Sponsor Mobile Number"
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-500"
                  />
                  {['4AB86'].map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => {
                        setRelinkCustomCode(code);
                        setSelectedUplineUserId('');
                      }}
                      className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-300 font-mono text-[10px] font-bold border border-slate-700 shrink-0"
                    >
                      {code}
                    </button>
                  ))}
                </div>
              </div>

              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] space-y-1">
                <div className="font-bold flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Immediate Live Network & SQLite Update</span>
                </div>
                <p className="text-slate-300">
                  This user will immediately appear under the selected sponsor&apos;s <strong>My Team</strong> (Tier 1), and all future commissions will be credited directly to this sponsor.
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRelinkModal(false)}
                  className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isRelinking || !targetRelinkUserId || (!selectedUplineUserId && !relinkCustomCode.trim())}
                  onClick={handleExecuteRelink}
                  className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold transition-colors shadow-lg disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{isRelinking ? 'Linking...' : 'Assign Upliner'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Hidden shared file input for Admin User Profile Photo changes */}
      <input
        ref={adminAvatarInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleAdminAvatarFileChange}
        className="hidden"
      />

      {/* Quick User Profile Photo Preview & Change Lightbox */}
      {previewUserAvatar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-sm animate-in fade-in"
          onClick={() => setPreviewUserAvatar(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl bg-slate-900 border border-teal-500/40 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {previewUserAvatar.nickname || 'Member'} — Profile Photo
                </h3>
                <p className="text-[11px] font-mono text-slate-400">
                  ID: {previewUserAvatar.id} • +91 {previewUserAvatar.phone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewUserAvatar(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
                aria-label="Close photo preview"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="w-full aspect-square max-h-72 mx-auto rounded-2xl overflow-hidden border border-slate-700 bg-slate-950 flex items-center justify-center">
              {isCustomAvatarImage(previewUserAvatar.avatar) ? (
                <img
                  src={previewUserAvatar.avatar}
                  alt={`${previewUserAvatar.nickname || 'User'} Profile`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-3xl font-black text-teal-400">
                  {previewUserAvatar.avatar || 'HD'}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isUpdatingUserAvatar}
                onClick={() => adminAvatarInputRef.current?.click()}
                className="flex-1 py-2.5 px-3 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{isUpdatingUserAvatar ? 'Saving...' : 'Change Photo'}</span>
              </button>
              {isCustomAvatarImage(previewUserAvatar.avatar) && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      triggerDataUrlDownload(
                        previewUserAvatar.avatar!,
                        `Profile_${previewUserAvatar.nickname || 'User'}_${previewUserAvatar.id}`
                      )
                    }
                    className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    title="Download Profile Photo"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    disabled={isUpdatingUserAvatar}
                    onClick={() => handleAdminUpdateUserAvatar(previewUserAvatar, 'HD')}
                    className="py-2.5 px-3 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    title="Reset to Default Avatar"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 1: USER FULL DETAILS, PASSWORD & BALANCES EDITOR */}
      {/* ========================================================= */}
      {selectedUserForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-2xl my-8 rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-5 shadow-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-base text-white">
                    User Full Details & Permanent Record: {selectedUserForEdit.nickname}
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Permanent Saved
                  </span>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-0.5">
                  User ID: {selectedUserForEdit.id} • Invite Code: {selectedUserForEdit.invitationCode || '—'}
                  {selectedUserForEdit.createdAt ? ` • Joined: ${new Date(selectedUserForEdit.createdAt).toLocaleDateString()}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUserForEdit(null)}
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Section 0: User Profile Photo Viewer & Admin Editor */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-teal-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-teal-500/50 bg-slate-900 flex items-center justify-center shrink-0 shadow-md">
                  {isCustomAvatarImage(editAvatar) ? (
                    <img
                      src={editAvatar}
                      alt={`${selectedUserForEdit.nickname || 'User'} Profile`}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="text-sm font-black text-teal-300">{editAvatar || 'HD'}</span>
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                    <Camera className="w-3.5 h-3.5 text-teal-400" />
                    <span>User Profile Photo</span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {isCustomAvatarImage(editAvatar)
                      ? 'Custom profile photo uploaded. Admin can replace, download, or reset it.'
                      : 'No custom photo uploaded yet. Admin can upload a photo for this user.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isUpdatingUserAvatar}
                  onClick={() => adminAvatarInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isUpdatingUserAvatar ? 'Saving...' : isCustomAvatarImage(editAvatar) ? 'Change Photo' : 'Upload Photo'}</span>
                </button>
                {isCustomAvatarImage(editAvatar) && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        triggerDataUrlDownload(
                          editAvatar,
                          `Profile_${selectedUserForEdit.nickname || 'User'}_${selectedUserForEdit.id}`
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      disabled={isUpdatingUserAvatar}
                      onClick={() => handleAdminUpdateUserAvatar(selectedUserForEdit, 'HD')}
                      className="px-3 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Reset</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Section 1: Account Credentials & Visible Password */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>Login Credentials & Password</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(editPassword || selectedUserForEdit.password || 'password123');
                    showToast(`Copied password: ${editPassword || selectedUserForEdit.password || 'password123'}`, 'success');
                  }}
                  className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 text-[11px] font-bold flex items-center gap-1 border border-amber-500/30"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Password</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Full Name / Nickname</label>
                  <input
                    type="text"
                    value={editNickname}
                    onChange={(e) => setEditNickname(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">Mobile Number (+91)</label>
                  <input
                    type="text"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-white focus:outline-none focus:border-teal-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-amber-300 mb-1">User Password</label>
                  <input
                    type="text"
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/50 text-xs font-mono font-black text-amber-300 focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              {/* Referral & Network Summary */}
              <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono">
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block text-[10px] font-sans">Referral Code</span>
                  <strong className="text-amber-400 font-bold">{selectedUserForEdit.invitationCode || '—'}</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-emerald-500/50">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="text-emerald-400 block text-[10px] font-sans font-bold">Upline Code</span>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetRelinkUserId(selectedUserForEdit.id);
                        setSelectedUplineUserId('');
                        setRelinkCustomCode(editInvitedBy || selectedUserForEdit.invitedBy || '');
                        setShowRelinkModal(true);
                      }}
                      className="px-1.5 py-0.5 rounded bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 border border-orange-500/30 text-[9px] font-bold flex items-center gap-0.5 cursor-pointer transition-colors"
                      title="Open Re-link Dialog"
                    >
                      <UserCheck className="w-2.5 h-2.5 text-orange-400" />
                      <span>Re-link Dialog</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={editInvitedBy}
                    onChange={(e) => setEditInvitedBy(e.target.value.toUpperCase())}
                    placeholder="e.g. 4AB86"
                    className="w-full bg-slate-950/80 px-2 py-1 rounded border border-slate-700 font-mono font-bold text-emerald-300 text-xs outline-none uppercase focus:border-emerald-500"
                  />
                  {selectedUserForEdit.inviterName && (
                    <span className="text-[9px] text-slate-400 block truncate font-sans mt-0.5">
                      Current: {selectedUserForEdit.inviterName}
                    </span>
                  )}
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block text-[10px] font-sans">Total Referrals</span>
                  <strong className="text-white">{selectedUserForEdit.totalReferrals || 0} Members</strong>
                </div>
                <div className="p-2 rounded-xl bg-slate-900 border border-slate-800">
                  <span className="text-slate-400 block text-[10px] font-sans">Commission Earned</span>
                  <strong className="text-teal-300">${(selectedUserForEdit.totalCommissionEarned || 0).toFixed(2)}</strong>
                </div>
              </div>
            </div>

            {/* Section 2: Balances, VIP & Account Status */}
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-300">Wallets, Investment & VIP Control:</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Charged Balance (Deposit $)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editCharged}
                    onChange={(e) => setEditCharged(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-emerald-400 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Withdrawal Balance (Payout $)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editWithdrawal}
                    onChange={(e) => setEditWithdrawal(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-cyan-400 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Product Revenue ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editProductRevenue}
                    onChange={(e) => setEditProductRevenue(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-slate-200 focus:outline-none focus:border-slate-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Total Invested ($)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={editTotalInvested}
                    onChange={(e) => setEditTotalInvested(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-purple-300 focus:outline-none focus:border-purple-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">VIP Rank</label>
                  <select
                    value={editVipLevel}
                    onChange={(e) => setEditVipLevel(parseInt(e.target.value, 10))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-amber-400 focus:outline-none"
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((lvl) => (
                      <option key={lvl} value={lvl}>
                        VIP Level {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">Account Status</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-slate-200 focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="frozen">Frozen</option>
                </select>
              </div>
            </div>

            {/* Section 3: Saved Bank Account & UPI Payout Details (View & Edit) */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-teal-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-teal-300 flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-teal-400" />
                  <span>Saved Bank & UPI Payout Details</span>
                </span>
                {editBankAccount && (
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(`${editBankHolder} | A/C: ${editBankAccount} | IFSC: ${editBankIfsc}`);
                      showToast('Copied full bank details!', 'success');
                    }}
                    className="px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 text-[10px] font-bold"
                  >
                    Copy Bank Info
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Account Holder Name</label>
                  <input
                    type="text"
                    value={editBankHolder}
                    onChange={(e) => setEditBankHolder(e.target.value)}
                    placeholder="Account Holder Name"
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Bank Name</label>
                  <input
                    type="text"
                    value={editBankName}
                    onChange={(e) => setEditBankName(e.target.value)}
                    placeholder="e.g. SBI, HDFC, ICICI"
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Bank Account Number</label>
                  <input
                    type="text"
                    value={editBankAccount}
                    onChange={(e) => setEditBankAccount(e.target.value)}
                    placeholder="Account Number"
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-emerald-300"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">IFSC Code</label>
                  <input
                    type="text"
                    value={editBankIfsc}
                    onChange={(e) => setEditBankIfsc(e.target.value.toUpperCase())}
                    placeholder="IFSC Code"
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 font-mono text-amber-300 uppercase"
                  />
                </div>
              </div>
            </div>

            {/* Section 4: Gift Card & Voucher Activity */}
            <div className="p-4 rounded-2xl bg-slate-950/80 border border-amber-500/30 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Gift className="w-4 h-4 text-amber-400" />
                  <span>Gift Card & Promo Vouchers History</span>
                </span>
                <span className="text-[10px] font-mono bg-amber-500/10 text-amber-300 px-2 py-0.5 rounded-full border border-amber-500/20">
                  Gift Vouchers
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 text-[11px]">Redeemed Gift Codes:</span>
                  <span className="text-[11px] font-mono font-bold text-amber-300">
                    {selectedUserForEdit.redeemedCodes && selectedUserForEdit.redeemedCodes.length > 0
                      ? `${selectedUserForEdit.redeemedCodes.length} Codes Redeemed`
                      : '0 Codes'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-300 bg-slate-950/80 px-2.5 py-1.5 rounded-lg border border-slate-800 truncate">
                  {selectedUserForEdit.redeemedCodes && selectedUserForEdit.redeemedCodes.length > 0
                    ? selectedUserForEdit.redeemedCodes.join(', ')
                    : 'No gift codes redeemed yet'}
                </div>
                {selectedUserForEdit.redeemedCodes && selectedUserForEdit.redeemedCodes.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await adminUpdateUser(selectedUserForEdit.id, { redeemedCodes: [] });
                      setSelectedUserForEdit({ ...selectedUserForEdit, redeemedCodes: [] });
                      showToast(`Redeemed promo codes cleared for ${selectedUserForEdit.nickname}!`, 'success');
                    }}
                    className="w-full mt-1 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Clear Redeemed Codes History (Allows Re-using Codes)</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick Adjustment Option */}
            <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 space-y-2">
              <div className="text-[11px] font-bold text-slate-300">Quick Balance Add/Deduct Tool:</div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={manualAdjWallet}
                  onChange={(e) => setManualAdjWallet(e.target.value as any)}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200"
                >
                  <option value="rechargeBalance">Charged Bal</option>
                  <option value="withdrawalBalance">Withdraw Bal</option>
                  <option value="productRevenue">Revenue</option>
                </select>

                <select
                  value={manualAdjType}
                  onChange={(e) => setManualAdjType(e.target.value as any)}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] text-slate-200 font-bold"
                >
                  <option value="add">+ Add</option>
                  <option value="deduct">- Deduct</option>
                </select>

                <input
                  type="number"
                  placeholder="Amount $"
                  value={manualAdjAmount}
                  onChange={(e) => setManualAdjAmount(e.target.value)}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-[11px] font-mono text-white"
                />
              </div>

              <button
                type="button"
                disabled={isAdjustingBalance || isSavingBalances}
                onClick={handleManualBalanceAdjust}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-[11px] font-bold text-white transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed shadow-md cursor-pointer"
              >
                {isAdjustingBalance ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing Adjustment... (Please wait)</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Apply Quick Adjustment & Log Transaction</span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={isAdjustingBalance || isSavingBalances}
                onClick={() => {
                  const target = selectedUserForEdit;
                  setSelectedUserForEdit(null);
                  setUserToDelete(target);
                }}
                className="px-3.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 border border-rose-500/30 text-xs font-bold flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete User Permanently</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isAdjustingBalance || isSavingBalances}
                  onClick={() => setSelectedUserForEdit(null)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSavingBalances || isAdjustingBalance}
                  onClick={handleSaveUserBalances}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  {isSavingBalances ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Saving Details...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Full Details Permanently</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 2: CONFIRM APPROVE / REJECT TRANSACTION */}
      {/* ========================================================= */}
      {selectedTxForAction && actionType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <h3 className="font-bold text-base text-white">
              {actionType === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
            </h3>

            <div className="p-3.5 rounded-xl bg-slate-800 border border-slate-700 space-y-1.5 text-xs font-mono">
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Type:</span>
                <span className="font-bold uppercase text-white">{selectedTxForAction.type}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Amount:</span>
                <span className="font-bold text-emerald-400 text-sm">${selectedTxForAction.amount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400 font-sans">Reference:</span>
                <span className="text-slate-300">{selectedTxForAction.referenceNo}</span>
              </div>
            </div>

            {selectedTxForAction.type === 'recharge' && (
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-emerald-500/30 space-y-2 text-xs">
                <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                  <span className="font-bold text-emerald-400 flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-emerald-400" />
                    <span>User UPI Deposit Details</span>
                  </span>
                  <span className="text-[10px] text-teal-300 font-mono">1$ = ₹100</span>
                </div>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-sans">12-Digit UTR:</span>
                    <div className="flex items-center gap-1.5">
                      <strong className="text-emerald-400 text-xs font-bold">{selectedTxForAction.utrNumber || selectedTxForAction.referenceNo}</strong>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(selectedTxForAction.utrNumber || selectedTxForAction.referenceNo);
                          showToast('Copied UTR', 'success');
                        }}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-slate-400 font-sans">Rupee Amount:</span>
                    <strong className="text-teal-300 font-mono">₹{((selectedTxForAction.amountInr || Math.round(selectedTxForAction.amount * 100))).toLocaleString()} INR</strong>
                  </div>
                  {selectedTxForAction.payeeUpi && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-sans">Payee UPI:</span>
                      <span className="text-slate-200">{selectedTxForAction.payeeUpi}</span>
                    </div>
                  )}
                  {selectedTxForAction.userId && (
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-sans">User ID:</span>
                      <span className="text-slate-200">{selectedTxForAction.userId}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {selectedTxForAction.type === 'withdraw' && (() => {
              const targetU = adminUsers.find((u) => u.id === selectedTxForAction.userId);
              const b = selectedTxForAction.bankDetails || targetU?.bankDetails;
              const feePct = localSettings.withdrawalFeePercent !== undefined ? localSettings.withdrawalFeePercent : 5;
              const fee = selectedTxForAction.feeAmount !== undefined
                ? selectedTxForAction.feeAmount
                : Number(((selectedTxForAction.amount * feePct) / 100).toFixed(2));
              const net = selectedTxForAction.netAmount !== undefined
                ? selectedTxForAction.netAmount
                : Number((selectedTxForAction.amount - fee).toFixed(2));

              return (
                <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-teal-500/30 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
                    <span className="font-bold text-teal-300 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-teal-400" />
                      <span>User Bank Account Details</span>
                    </span>
                    <span className="text-[10px] text-emerald-400 font-mono">IMPS / NEFT</span>
                  </div>

                  <div className="space-y-1.5 font-mono text-[11px]">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-sans">Account Holder:</span>
                      <strong className="text-white text-xs">{b?.accountHolder || targetU?.nickname || '—'}</strong>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400 font-sans">Bank Name:</span>
                      <span className="text-teal-300 font-sans font-semibold">{b?.bankName || 'Bank IMPS'}</span>
                    </div>

                    <div className="flex justify-between items-center bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                      <span className="text-slate-400 font-sans">Account Number:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-emerald-400 font-bold text-xs tracking-wider">{b?.accountNumber || '—'}</span>
                        {b?.accountNumber && (
                          <button
                            type="button"
                            title="Copy Account Number"
                            onClick={() => {
                              navigator.clipboard?.writeText(b.accountNumber);
                              showToast(`Copied A/C: ${b.accountNumber}`, 'success');
                            }}
                            className="px-2 py-0.5 rounded bg-emerald-600/30 text-emerald-300 text-[10px] hover:bg-emerald-600/50 font-sans cursor-pointer"
                          >
                            Copy
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex justify-between items-center bg-slate-900/90 p-2 rounded-xl border border-slate-800">
                      <span className="text-slate-400 font-sans">IFSC Code:</span>
                      <div className="flex items-center gap-2">
                        <span className="text-amber-400 font-bold text-xs uppercase tracking-wider">{b?.ifscCode || '—'}</span>
                        {b?.ifscCode && (
                          <button
                            type="button"
                            title="Copy IFSC"
                            onClick={() => {
                              navigator.clipboard?.writeText(b.ifscCode);
                              showToast(`Copied IFSC: ${b.ifscCode}`, 'success');
                            }}
                            className="px-2 py-0.5 rounded bg-amber-600/30 text-amber-300 text-[10px] hover:bg-amber-600/50 font-sans cursor-pointer"
                          >
                            Copy
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-800 flex justify-between items-center">
                    <div>
                      <span className="text-slate-400 text-[10px] block">Net Payable to User:</span>
                      <strong className="text-emerald-400 font-mono text-sm">${net.toFixed(2)}</strong>
                      <span className="text-[10px] text-slate-500 block font-sans">Fee: ${fee.toFixed(2)}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 text-[10px] block">In INR (1$ = 100₹):</span>
                      <strong className="text-teal-300 font-mono text-base">₹{(net * 100).toFixed(0)} INR</strong>
                    </div>
                  </div>
                </div>
              );
            })()}

            {actionType === 'approve' && selectedTxForAction.type === 'withdraw' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Bank / UPI Settlement UTR Reference (Optional / Editable)
                </label>
                <input
                  type="text"
                  value={approvalUtr}
                  onChange={(e) => setApprovalUtr(e.target.value)}
                  placeholder="e.g. UTR1234567890 or IMPS Reference"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-emerald-400 font-mono font-bold focus:outline-none focus:border-teal-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  This transaction ID will be stored permanently in Cloud SQL and shown in the user's withdrawal receipt.
                </p>
              </div>
            )}

            {actionType === 'reject' && (
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Rejection Reason (will be shown to user & amount refunded)
                </label>
                <input
                  type="text"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Invalid UTR / Incorrect Bank Account details"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-rose-500"
                />
                <p className="text-[10px] text-rose-400 mt-1">
                  The deducted balance (${selectedTxForAction.amount.toFixed(2)}) will be immediately restored to the user's withdrawal wallet.
                </p>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                disabled={isProcessingTx}
                onClick={() => {
                  setSelectedTxForAction(null);
                  setActionType(null);
                  setApprovalUtr('');
                  setRejectReason('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isProcessingTx}
                onClick={
                  selectedTxForAction.type === 'recharge'
                    ? handleConfirmRechargeAction
                    : handleConfirmWithdrawalAction
                }
                className={`px-5 py-2 rounded-xl text-white font-bold text-xs shadow-md transition-colors flex items-center gap-1.5 disabled:opacity-50 cursor-pointer ${
                  actionType === 'approve'
                    ? 'bg-emerald-600 hover:bg-emerald-500'
                    : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                {isProcessingTx ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing... (Lock Active)</span>
                  </>
                ) : actionType === 'approve' ? (
                  'Confirm & Process'
                ) : (
                  'Confirm Rejection'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 3: PRODUCT ADD / EDIT */}
      {/* ========================================================= */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-lg my-8 rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-base text-white">
                  {editingProductId ? 'Edit Investment Contract' : 'Create New Investment Contract'}
                </h3>
                <p className="text-[11px] text-slate-400">Configure photo, pricing, daily percent return, and duration</p>
              </div>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="p-1 rounded-full text-slate-400 hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              {/* 1. Contract Name */}
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Contract / Product Name</label>
                <input
                  type="text"
                  value={prodForm.name || ''}
                  onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                  placeholder="e.g. Upgrade VIP2 - Offshore Wind Matrix"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* 2. Photo Upload & Preview Section */}
              <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-teal-400" />
                    <span>Product Photo / Image Upload</span>
                  </label>
                  <span className="text-[10px] text-slate-400">PNG / JPG / WEBP</span>
                </div>

                {/* Preview and Upload controls */}
                <div className="flex items-start gap-3">
                  {/* Photo Preview Thumbnail */}
                  <div className="w-24 h-24 rounded-xl bg-slate-900 border border-slate-700 overflow-hidden relative shrink-0 flex items-center justify-center">
                    {prodForm.image ? (
                      <img
                        src={prodForm.image}
                        alt="Product Preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src =
                            'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=400&q=80';
                        }}
                      />
                    ) : (
                      <div className="text-center p-2 text-slate-500">
                        <ImageIcon className="w-6 h-6 mx-auto mb-1 text-slate-600" />
                        <span className="text-[9px]">No Photo</span>
                      </div>
                    )}
                    <span className="absolute bottom-1 right-1 bg-black/70 text-white text-[8px] px-1 py-0.2 rounded font-mono">
                      Preview
                    </span>
                  </div>

                  {/* Upload from device & URL input */}
                  <div className="flex-1 space-y-2">
                    <div>
                      <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-teal-600/30 hover:bg-teal-600/50 border border-teal-500/50 text-teal-300 font-bold text-xs cursor-pointer transition-all shadow-sm">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Choose Photo from Device</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleProductImageUpload}
                          className="hidden"
                        />
                      </label>
                      <span className="text-[10px] text-slate-400 block mt-1">Upload directly from gallery or storage</span>
                    </div>

                    <div>
                      <input
                        type="text"
                        value={prodForm.image || ''}
                        onChange={(e) => setProdForm({ ...prodForm, image: e.target.value })}
                        placeholder="Or enter Image URL (https://... or /assets/...)"
                        className="w-full px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-[11px] text-slate-300 font-mono focus:outline-none focus:border-teal-500"
                      />
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 pt-1 overflow-x-auto text-[10px]">
                  <span className="text-slate-500 shrink-0">Presets:</span>
                  <button
                    type="button"
                    onClick={() =>
                      setProdForm({
                        ...prodForm,
                        image: 'https://images.unsplash.com/photo-1513836279014-a89f7a76ae86?auto=format&fit=crop&w=800&q=80',
                      })
                    }
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 whitespace-nowrap"
                  >
                    Solar Inverter
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProdForm({
                        ...prodForm,
                        image: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=800&q=80',
                      })
                    }
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 whitespace-nowrap"
                  >
                    Solar Grid
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProdForm({
                        ...prodForm,
                        image: 'https://images.unsplash.com/photo-1466611653911-95081537e5b7?auto=format&fit=crop&w=800&q=80',
                      })
                    }
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 whitespace-nowrap"
                  >
                    Wind Turbine
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProdForm({
                        ...prodForm,
                        image: 'https://images.unsplash.com/photo-1558441719-8b489c63f7d1?auto=format&fit=crop&w=800&q=80',
                      })
                    }
                    className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 whitespace-nowrap"
                  >
                    Battery Storage
                  </button>
                </div>
              </div>

              {/* 3. Category & VIP Requirement */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Category</label>
                  <select
                    value={prodForm.category || 'steady'}
                    onChange={(e) => setProdForm({ ...prodForm, category: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none"
                  >
                    <option value="steady">Small</option>
                    <option value="benefits">Medium</option>
                    <option value="event">High</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">VIP Requirement</label>
                  <select
                    value={prodForm.vipRequirement || 0}
                    onChange={(e) => setProdForm({ ...prodForm, vipRequirement: parseInt(e.target.value, 10) })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 font-bold focus:outline-none"
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((v) => (
                      <option key={v} value={v}>
                        VIP {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 4. Financial Yield Matrix (Price, Daily Percent %, Daily Earnings $, Cycle Days) */}
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
                <div className="flex items-center justify-between pb-1 border-b border-slate-700/50">
                  <span className="font-bold text-white flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-emerald-400" />
                    <span>Financial Yield & Percentage Return Matrix</span>
                  </span>
                  <span className="text-[10px] text-emerald-400 font-mono font-bold">Auto-Sync % & $</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {/* Price */}
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Price ($)</label>
                    <input
                      type="number"
                      value={prodForm.price !== undefined ? prodForm.price : ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        const newPrice = val === '' ? 0 : parseFloat(val);
                        const pct = prodForm.dailyPercent !== undefined ? prodForm.dailyPercent : (prodForm.price && prodForm.dailyEarnings ? (prodForm.dailyEarnings / prodForm.price) * 100 : 10);
                        const calculatedEarnings = Number(((newPrice * pct) / 100).toFixed(2));
                        setProdForm({ ...prodForm, price: newPrice, dailyEarnings: calculatedEarnings, dailyPercent: pct });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Daily Return Percentage (%) - As requested by user */}
                  <div>
                    <label className="block font-semibold text-emerald-300 mb-1 flex items-center justify-between">
                      <span>Daily %</span>
                      <span className="text-[10px] text-amber-400 font-mono">%</span>
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        value={
                          prodForm.dailyPercent !== undefined
                            ? prodForm.dailyPercent
                            : prodForm.price && prodForm.dailyEarnings
                            ? Number(((prodForm.dailyEarnings / prodForm.price) * 100).toFixed(1))
                            : 50
                        }
                        onChange={(e) => {
                          const pct = parseFloat(e.target.value) || 0;
                          const currentPrice = Number(prodForm.price) || 0;
                          const calculatedEarnings = Number(((currentPrice * pct) / 100).toFixed(2));
                          setProdForm({ ...prodForm, dailyPercent: pct, dailyEarnings: calculatedEarnings });
                        }}
                        className="w-full pl-3 pr-6 py-2 rounded-xl bg-slate-900 border border-emerald-500/60 text-emerald-300 font-mono font-black focus:outline-none focus:border-emerald-400"
                      />
                      <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-emerald-400">%</span>
                    </div>
                  </div>

                  {/* Daily Earnings ($) */}
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Daily $</label>
                    <input
                      type="number"
                      step="1"
                      value={prodForm.dailyEarnings || ''}
                      onChange={(e) => {
                        const earnings = parseFloat(e.target.value) || 0;
                        const currentPrice = Number(prodForm.price) || 0;
                        const calculatedPct = currentPrice > 0 ? Number(((earnings / currentPrice) * 100).toFixed(1)) : 0;
                        setProdForm({ ...prodForm, dailyEarnings: earnings, dailyPercent: calculatedPct });
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-emerald-400 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Cycle Days */}
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">Cycle (Days)</label>
                    <input
                      type="number"
                      value={prodForm.cycleDays || ''}
                      onChange={(e) => setProdForm({ ...prodForm, cycleDays: parseInt(e.target.value, 10) || 1 })}
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 font-mono font-bold focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                {/* Calculation Summary Bar */}
                <div className="p-2 rounded-xl bg-slate-950/60 border border-slate-700/50 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-400">
                    Calculated Daily: <strong className="text-emerald-400">+${Number(prodForm.dailyEarnings || 0).toFixed(2)}/day</strong> ({prodForm.dailyPercent ?? (prodForm.price && prodForm.dailyEarnings ? Number(((prodForm.dailyEarnings / prodForm.price) * 100).toFixed(1)) : 50)}%)
                  </span>
                  <span className="text-amber-300 font-bold">
                    Total: ${Number((Number(prodForm.dailyEarnings || 0) * Number(prodForm.cycleDays || 45)).toFixed(2))}
                  </span>
                </div>
              </div>

              {/* 4b. Per-User Buy Limit Control */}
              <div className="p-3.5 rounded-2xl bg-slate-800/60 border border-amber-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="block font-bold text-amber-300">
                      User Purchase Limit (1 User Max Kitni Baar Buy Kare)
                    </label>
                    <p className="text-[10px] text-slate-400 mt-0.5">
                      0 = Unlimited | 1 = 1 user sirf 1 baar buy kar sakega | 2 = max 2 baar
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                      Number(prodForm.maxPurchasePerUser) > 0
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                        : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    }`}
                  >
                    {Number(prodForm.maxPurchasePerUser) > 0
                      ? `Max ${Math.floor(Number(prodForm.maxPurchasePerUser))}x / User`
                      : 'Unlimited'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={prodForm.maxPurchasePerUser !== undefined ? prodForm.maxPurchasePerUser : 0}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const parsed = raw === '' ? 0 : Math.max(0, Math.floor(Number(raw) || 0));
                      setProdForm({ ...prodForm, maxPurchasePerUser: parsed });
                    }}
                    placeholder="0 (Unlimited)"
                    className="w-28 px-3 py-1.5 rounded-xl bg-slate-900 border border-amber-500/50 text-amber-300 font-mono font-bold focus:outline-none focus:border-amber-400"
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: 'Unlimited', val: 0 },
                      { label: '1x', val: 1 },
                      { label: '2x', val: 2 },
                      { label: '3x', val: 3 },
                      { label: '5x', val: 5 },
                      { label: '10x', val: 10 },
                    ].map((preset) => {
                      const isActive = Math.max(0, Math.floor(Number(prodForm.maxPurchasePerUser) || 0)) === preset.val;
                      return (
                        <button
                          key={preset.val}
                          type="button"
                          onClick={() => setProdForm({ ...prodForm, maxPurchasePerUser: preset.val })}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Cross-Order Lock Rules */}
                <div className="pt-2.5 border-t border-slate-700/60 space-y-2">
                  <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80 cursor-pointer hover:border-rose-500/50 transition-colors">
                    <div className="flex-1">
                      <span className="block font-bold text-rose-300 text-[11px]">
                        If User Buys This Order → Block All 1-Limit Products
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-0.5 leading-snug">
                        Agar user is product ko buy kar le, to jis bhi product par 1x limit lagi hai use buy nahi kar payega.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(prodForm.blocksOneLimitProducts)}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, blocksOneLimitProducts: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 accent-rose-500 rounded cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="flex items-start justify-between gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-700/80 cursor-pointer hover:border-amber-500/50 transition-colors">
                    <div className="flex-1">
                      <span className="block font-bold text-amber-300 text-[11px]">
                        Block This Product if User Already Bought ANY Order
                      </span>
                      <span className="block text-[10px] text-slate-400 mt-0.5 leading-snug">
                        Agar user pehle se koi bhi order buy kar chuka hai, to is product ko buy nahi kar payega (First-Order Only).
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(prodForm.blockIfHasAnyOrder)}
                      onChange={(e) =>
                        setProdForm({ ...prodForm, blockIfHasAnyOrder: e.target.checked })
                      }
                      className="mt-0.5 w-4 h-4 accent-amber-500 rounded cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>

              {/* Scheduled Flash Sale / Countdown Product Controls */}
              <div className="p-3.5 rounded-2xl bg-orange-950/30 border border-orange-500/35 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div className="flex items-center gap-2">
                    <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                    <div>
                      <span className="block font-bold text-orange-300 text-xs">
                        Scheduled Flash Sale / Countdown Product
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        Live countdown timer, scheduled start/end time & limited global slots across all users
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(prodForm.isFlashSale)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setProdForm({
                        ...prodForm,
                        isFlashSale: checked,
                        flashSaleLabel: prodForm.flashSaleLabel || 'Flash Sale',
                        flashSaleEndAt:
                          checked && !prodForm.flashSaleEndAt
                            ? Date.now() + 6 * 60 * 60 * 1000
                            : prodForm.flashSaleEndAt,
                      });
                    }}
                    className="w-4 h-4 accent-orange-500 rounded cursor-pointer shrink-0"
                  />
                </label>

                {prodForm.isFlashSale && (
                  <div className="space-y-3 pt-2 border-t border-orange-500/20">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-semibold text-orange-200 mb-1">
                          Flash Sale Badge Label
                        </label>
                        <input
                          type="text"
                          maxLength={40}
                          value={prodForm.flashSaleLabel || ''}
                          onChange={(e) => setProdForm({ ...prodForm, flashSaleLabel: e.target.value })}
                          placeholder="e.g. Flash Sale / Limited Drop"
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-orange-200 mb-1">
                          Total Global Slots (0 = Unlimited)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={prodForm.flashSaleTotalSlots ?? 0}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              flashSaleTotalSlots: Math.max(0, Math.floor(Number(e.target.value) || 0)),
                            })
                          }
                          placeholder="e.g. 50 slots"
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[10px] font-semibold text-slate-300 mb-1">
                          Start Date & Time (Optional — blank = Live Now)
                        </label>
                        <input
                          type="datetime-local"
                          value={toDateTimeLocalValue(prodForm.flashSaleStartAt)}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              flashSaleStartAt: fromDateTimeLocalValue(e.target.value),
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-slate-300 mb-1">
                          End Date & Time (Countdown Expiry)
                        </label>
                        <input
                          type="datetime-local"
                          value={toDateTimeLocalValue(prodForm.flashSaleEndAt)}
                          onChange={(e) =>
                            setProdForm({
                              ...prodForm,
                              flashSaleEndAt: fromDateTimeLocalValue(e.target.value),
                            })
                          }
                          className="w-full px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-orange-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-slate-400">Quick End Timer:</span>
                      {[
                        { label: '+1 Hour', hrs: 1 },
                        { label: '+6 Hours', hrs: 6 },
                        { label: '+24 Hours', hrs: 24 },
                        { label: '+72 Hours', hrs: 72 },
                      ].map((q) => (
                        <button
                          key={q.hrs}
                          type="button"
                          onClick={() =>
                            setProdForm({
                              ...prodForm,
                              flashSaleStartAt: null,
                              flashSaleEndAt: Date.now() + q.hrs * 60 * 60 * 1000,
                            })
                          }
                          className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-orange-500/20 border border-slate-700 hover:border-orange-500/40 text-[10px] font-bold text-orange-200 cursor-pointer"
                        >
                          {q.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Highlight Badge */}
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Highlight Badge (Optional)</label>
                <input
                  type="text"
                  value={prodForm.highlightBadge || ''}
                  onChange={(e) => setProdForm({ ...prodForm, highlightBadge: e.target.value })}
                  placeholder="e.g. Popular, Hot, High Return"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none"
                />
              </div>

              {/* 6. Description */}
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={prodForm.description || ''}
                  onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                  placeholder="Contract specification and details..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveProduct}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md shadow-emerald-950/40 transition-all cursor-pointer"
              >
                Save Product
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 4: NOTICE ADD */}
      {/* ========================================================= */}
      {showNoticeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-white">Post Official Notice</h3>
                <div className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Real-Time Stamp: {formatLiveClock(noticeClockNow)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNoticeModal(false)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Notice Title *</label>
                  <input
                    type="text"
                    value={noticeForm.title}
                    onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                    placeholder="e.g. Scheduled Settlement Maintenance"
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Category Tag</label>
                  <select
                    value={noticeForm.tag}
                    onChange={(e) => setNoticeForm({ ...noticeForm, tag: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Official">Official</option>
                    <option value="Financial Settlement">Financial Settlement</option>
                    <option value="System Upgrade">System Upgrade</option>
                    <option value="Referral Rewards">Referral Rewards</option>
                    <option value="Security Alert">Security Alert</option>
                    <option value="Event & Promo">Event & Promo</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Notice Content</label>
                <textarea
                  rows={3}
                  value={noticeForm.content}
                  onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })}
                  placeholder="Write your announcement message (optional if sending a photo or video)..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Photo & Video Upload Section */}
              <div className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-200 flex items-center gap-1.5">
                    <ImageIcon className="w-4 h-4 text-emerald-400" />
                    <span>Attach Photos & Videos ({noticeAttachments.length}/5)</span>
                  </span>
                  <span className="text-[10px] text-slate-400">Photo ≤8MB • Video ≤25MB</span>
                </div>

                <input
                  ref={noticePhotoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={(e) => handleUploadNoticeMedia(e, 'image')}
                  className="hidden"
                />
                <input
                  ref={noticeVideoInputRef}
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  onChange={(e) => handleUploadNoticeMedia(e, 'video')}
                  className="hidden"
                />

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isUploadingNoticeMedia || noticeAttachments.length >= 5}
                    onClick={() => noticePhotoInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isUploadingNoticeMedia ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ImageIcon className="w-4 h-4" />
                    )}
                    <span>Upload Photo</span>
                  </button>

                  <button
                    type="button"
                    disabled={isUploadingNoticeMedia || noticeAttachments.length >= 5}
                    onClick={() => noticeVideoInputRef.current?.click()}
                    className="flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-300 font-bold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {isUploadingNoticeMedia ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Video className="w-4 h-4" />
                    )}
                    <span>Upload Video</span>
                  </button>
                </div>

                {/* Optional Direct Media URL Input */}
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={noticeMediaUrlInput}
                    onChange={(e) => setNoticeMediaUrlInput(e.target.value)}
                    placeholder="Or paste direct Photo / Video URL (https://...)"
                    className="flex-1 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-white text-[11px] focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleAddNoticeMediaUrl}
                    disabled={!noticeMediaUrlInput.trim() || noticeAttachments.length >= 5}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-[11px] disabled:opacity-50 cursor-pointer"
                  >
                    Add URL
                  </button>
                </div>

                {/* Attached Media Previews */}
                {noticeAttachments.length > 0 && (
                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    {noticeAttachments.map((att) => (
                      <div
                        key={att.id}
                        className="relative rounded-xl overflow-hidden border border-slate-700 bg-slate-900 group"
                      >
                        {att.type === 'video' ? (
                          <video
                            src={att.url}
                            controls
                            playsInline
                            preload="metadata"
                            className="w-full h-28 object-cover bg-black"
                          />
                        ) : (
                          <img
                            src={att.url}
                            alt={att.fileName || 'Notice Attachment'}
                            className="w-full h-28 object-cover"
                          />
                        )}
                        <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-md bg-black/70 text-[9px] font-bold uppercase text-white">
                          {att.type === 'video' ? 'Video' : 'Photo'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setNoticeAttachments((prev) => prev.filter((item) => item.id !== att.id))
                          }
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-rose-600 hover:bg-rose-500 text-white shadow cursor-pointer"
                          title="Remove attachment"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="urgentNotice"
                  checked={noticeForm.isImportant}
                  onChange={(e) => setNoticeForm({ ...noticeForm, isImportant: e.target.checked })}
                  className="w-4 h-4 rounded text-emerald-500 bg-slate-800 border-slate-700"
                />
                <label htmlFor="urgentNotice" className="text-xs font-semibold text-rose-300">
                  Highlight as Urgent Priority Notice
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowNoticeModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isUploadingNoticeMedia || isPublishingNotice}
                onClick={handleSaveNotice}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-md disabled:opacity-60 flex items-center gap-1.5 cursor-pointer"
              >
                {isPublishingNotice ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Publishing...</span>
                  </>
                ) : (
                  <span>Publish Notice</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 5: PROMO CODE ADD */}
      {/* ========================================================= */}
      {showPromoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white">
                {editingPromoId ? 'Edit Gift Promo Code' : 'Generate Gift Promo Code'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowPromoModal(false);
                  setEditingPromoId(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!editingPromoId && (
              <div className="p-2.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-1.5">
                <span className="text-[10px] font-bold text-slate-400 block uppercase tracking-wider">
                  Quick Name Presets:
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {['WELCOME50', 'NEXA100', 'BONUS200', 'VIP500', 'FESTIVE2026'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        const amt = preset.includes('500') ? 500 : preset.includes('200') ? 200 : preset.includes('100') ? 100 : 50;
                        setPromoForm({ code: preset, amount: amt, maxUses: 200 });
                      }}
                      className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-emerald-400 font-mono text-[10px] font-bold border border-slate-700"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Promo / Voucher Code
                </label>
                <input
                  type="text"
                  value={promoForm.code}
                  onChange={(e) => setPromoForm({ ...promoForm, code: e.target.value.toUpperCase().replace(/\s+/g, '') })}
                  placeholder="e.g. MEGA2026, BONUS500"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 font-mono font-bold uppercase focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Reward Value ($)
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={promoForm.amount}
                  onChange={(e) => setPromoForm({ ...promoForm, amount: Math.max(0, parseFloat(e.target.value) || 0) })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono font-bold focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Max Redemptions (Total Usage Limit)
                </label>
                <input
                  type="number"
                  min="1"
                  value={promoForm.maxUses}
                  onChange={(e) => setPromoForm({ ...promoForm, maxUses: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="p-2.5 rounded-xl bg-amber-950/30 border border-amber-700/40 flex items-start gap-2 text-[11px] text-amber-200">
                <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                <span>
                  This gift code is valid only until <strong>11:59 PM IST</strong> tonight. At 12:00 AM IST, this and all active codes will automatically expire even if redemption uses remain.
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowPromoModal(false);
                  setEditingPromoId(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePromo}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
              >
                {editingPromoId ? 'Save Changes' : 'Create Code'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 5: ADD / EDIT WHEEL PRIZE SLICE */}
      {/* ========================================================= */}
      {showPrizeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-slate-700 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-bold text-base text-white">
                {editingPrizeId ? 'Edit Wheel Prize Slice' : 'Add New Wheel Prize Slice'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPrizeModal(false)}
                className="p-1 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Prize Label (Displayed on Wheel)</label>
                <input
                  type="text"
                  value={prizeForm.label || ''}
                  onChange={(e) => setPrizeForm({ ...prizeForm, label: e.target.value })}
                  placeholder="e.g. $100 Cash, +2 Spins, Better Luck"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Reward Type</label>
                  <select
                    value={prizeForm.type || 'cash'}
                    onChange={(e) => setPrizeForm({ ...prizeForm, type: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none"
                  >
                    <option value="cash">Cash ($ Deposit to Balance)</option>
                    <option value="spins">Extra Free Spins</option>
                    <option value="vip_points">VIP Points</option>
                    <option value="luck">Better Luck (0 Value)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Reward Value</label>
                  <input
                    type="number"
                    min="0"
                    value={prizeForm.value ?? 0}
                    onChange={(e) => setPrizeForm({ ...prizeForm, value: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Win Odds (Weight %)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={prizeForm.probabilityWeight ?? 10}
                    onChange={(e) => setPrizeForm({ ...prizeForm, probabilityWeight: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono font-bold"
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">Higher = lands more often</span>
                </div>

                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Slice Color</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={prizeForm.color || '#10B981'}
                      onChange={(e) => setPrizeForm({ ...prizeForm, color: e.target.value })}
                      className="w-10 h-8 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={prizeForm.color || '#10B981'}
                      onChange={(e) => setPrizeForm({ ...prizeForm, color: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs uppercase"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={prizeForm.isEnabled !== false}
                    onChange={(e) => setPrizeForm({ ...prizeForm, isEnabled: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-500 bg-slate-800 border-slate-700"
                  />
                  <span className="font-semibold text-slate-300">Slice is Active on Wheel</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setShowPrizeModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSavePrize}
                className="px-5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md shadow-purple-950/40"
              >
                {editingPrizeId ? 'Update Prize' : 'Add Prize'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 6: QUICK GRANT EXTRA SPINS MODAL */}
      {/* ========================================================= */}
      {showGrantSpinsModal && grantTargetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-purple-800/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-pink-400" />
                <h3 className="font-bold text-base text-white">Gift Extra Lucky Spins</h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowGrantSpinsModal(false);
                  setGrantTargetUser(null);
                }}
                className="p-1 rounded-full text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* User Details */}
            <div className="p-3.5 rounded-2xl bg-purple-950/40 border border-purple-800/40 flex items-center justify-between">
              <div>
                <div className="font-bold text-white text-sm">{grantTargetUser.nickname}</div>
                <div className="text-[11px] text-slate-400 font-mono">{grantTargetUser.phone}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400">Current Spins</div>
                <div className="text-sm font-bold font-mono text-amber-400">
                  {grantTargetUser.spinChances || 0}
                </div>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1.5">Spins to Add</label>
                <div className="grid grid-cols-4 gap-2 mb-2">
                  {[1, 3, 5, 10].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setGrantSpinsCount(num)}
                      className={`py-1.5 rounded-xl font-bold font-mono text-xs border ${
                        grantSpinsCount === num
                          ? 'bg-pink-600 text-white border-pink-500'
                          : 'bg-slate-800 text-slate-300 border-slate-700'
                      }`}
                    >
                      +{num}
                    </button>
                  ))}
                </div>

                <input
                  type="number"
                  min="1"
                  max="100"
                  value={grantSpinsCount}
                  onChange={(e) => setGrantSpinsCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Reason (Optional)</label>
                <input
                  type="text"
                  value={grantReason}
                  onChange={(e) => setGrantReason(e.target.value)}
                  placeholder="e.g. VIP loyalty reward, recharge gift"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setShowGrantSpinsModal(false);
                  setGrantTargetUser(null);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleGrantSpinsSubmit}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white font-black text-xs shadow-md shadow-purple-950/40"
              >
                Gift +{grantSpinsCount} Spins
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL 7: ADMIN ADD NEW USER MODAL */}
      {/* ========================================================= */}
      {showAddUserModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in overscroll-contain"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowAddUserModal(false);
          }}
        >
          <div className="w-full max-w-xl rounded-3xl bg-slate-900 border border-emerald-500/40 p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col overscroll-contain">
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-base text-white">
                    Add New User
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Directly create a permanent user account with custom password, sponsor, and wallet balance
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAddUserModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <form onSubmit={handleAdminCreateNewUser} className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-1 space-y-4 pt-4 text-xs">
              {/* 1. Core Identity & Password */}
              <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>1. User Identity & Login Credentials</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      Full Name / Nickname *
                    </label>
                    <input
                      type="text"
                      required
                      value={newUserForm.nickname}
                      onChange={(e) => setNewUserForm({ ...newUserForm, nickname: e.target.value })}
                      placeholder="e.g. Rahul Sharma"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-white font-semibold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      10-Digit Mobile Number *
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      value={newUserForm.phone}
                      onChange={(e) =>
                        setNewUserForm({
                          ...newUserForm,
                          phone: e.target.value.replace(/\D/g, '').slice(0, 10),
                        })
                      }
                      placeholder="e.g. 9876543210"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-emerald-300 font-mono font-bold focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-amber-300 mb-1">
                      Login Password *
                    </label>
                    <input
                      type="text"
                      required
                      value={newUserForm.password}
                      onChange={(e) => setNewUserForm({ ...newUserForm, password: e.target.value })}
                      placeholder="Enter password (e.g. 123456)"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-amber-500/50 text-amber-300 font-mono font-black focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-300 mb-1">
                      Upline Sponsor Code / Mobile (Optional)
                    </label>
                    <input
                      type="text"
                      value={newUserForm.invitedBy}
                      onChange={(e) => setNewUserForm({ ...newUserForm, invitedBy: e.target.value })}
                      placeholder="e.g. 4AB86 or sponsor mobile"
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 font-mono font-bold focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Initial Wallets, VIP & Spins */}
              <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="text-xs font-bold text-teal-400 uppercase tracking-wider flex items-center gap-1.5">
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>2. Starting Wallets, VIP Rank & Spins</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Charged / Deposit ($)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newUserForm.rechargeBalance}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, rechargeBalance: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Withdrawal Bal ($)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newUserForm.withdrawalBalance}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, withdrawalBalance: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-emerald-400 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Product Revenue ($)
                    </label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      value={newUserForm.productRevenue}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, productRevenue: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      VIP Level (0 - 6)
                    </label>
                    <select
                      value={newUserForm.vipLevel}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, vipLevel: parseInt(e.target.value, 10) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-amber-300 font-bold"
                    >
                      {[0, 1, 2, 3, 4, 5, 6].map((lvl) => (
                        <option key={lvl} value={lvl}>
                          VIP {lvl}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Free Lucky Spins
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newUserForm.spinChances}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, spinChances: parseInt(e.target.value, 10) || 0 })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-purple-300 font-mono font-bold"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Account Status
                    </label>
                    <select
                      value={newUserForm.status}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, status: e.target.value as 'active' | 'frozen' })
                      }
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-bold"
                    >
                      <option value="active">Active</option>
                      <option value="frozen">Frozen</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* 3. Optional Bank Payout Details */}
              <div className="p-4 rounded-2xl bg-slate-800/60 border border-slate-700/80 space-y-3">
                <div className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                  3. Bank Account Details (Optional)
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Account Holder Name
                    </label>
                    <input
                      type="text"
                      value={newUserForm.bankHolder}
                      onChange={(e) => setNewUserForm({ ...newUserForm, bankHolder: e.target.value })}
                      placeholder="Name as per bank"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Bank Name
                    </label>
                    <input
                      type="text"
                      value={newUserForm.bankName}
                      onChange={(e) => setNewUserForm({ ...newUserForm, bankName: e.target.value })}
                      placeholder="e.g. State Bank of India"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      Account Number
                    </label>
                    <input
                      type="text"
                      value={newUserForm.bankAccount}
                      onChange={(e) => setNewUserForm({ ...newUserForm, bankAccount: e.target.value })}
                      placeholder="Bank A/C Number"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-300 mb-1">
                      IFSC Code
                    </label>
                    <input
                      type="text"
                      maxLength={11}
                      value={newUserForm.bankIfsc}
                      onChange={(e) =>
                        setNewUserForm({ ...newUserForm, bankIfsc: e.target.value.toUpperCase() })
                      }
                      placeholder="e.g. SBIN0001234"
                      className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-teal-300 font-mono uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddUserModal(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingUser}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs shadow-lg shadow-emerald-950/50 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {isCreatingUser
                      ? 'Creating User...'
                      : 'Create & Save User Permanently'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: EDIT USER INVESTMENT ORDER CONTRACT */}
      {/* ========================================================= */}
      {selectedOrderForEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-3xl bg-slate-900 border border-slate-800 p-6 shadow-2xl shadow-black/90 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-teal-500/20 text-teal-400">
                  <Edit className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white">Edit Investment Contract</h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Order #{selectedOrderForEdit.id} • {selectedOrderForEdit.userNickname || 'User'} (+91 {selectedOrderForEdit.userPhone || '—'})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderForEdit(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await adminUpdateOrder(selectedOrderForEdit.id, {
                  dailyEarnings: Number(orderEditForm.dailyEarnings),
                  totalRevenue: Number(orderEditForm.totalRevenue),
                  cycleDays: Number(orderEditForm.cycleDays),
                  daysElapsed: Number(orderEditForm.daysElapsed),
                  status: orderEditForm.status,
                });
                setSelectedOrderForEdit(null);
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block text-slate-400 font-semibold mb-1">Product Name (Reference)</label>
                <input
                  type="text"
                  disabled
                  value={selectedOrderForEdit.productName}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-slate-400 cursor-not-allowed font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Daily Yield ($/day)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={orderEditForm.dailyEarnings}
                    onChange={(e) => setOrderEditForm({ ...orderEditForm, dailyEarnings: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 font-mono font-bold focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Total Max Revenue ($)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={orderEditForm.totalRevenue}
                    onChange={(e) => setOrderEditForm({ ...orderEditForm, totalRevenue: parseFloat(e.target.value) || 0 })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-cyan-300 font-mono font-bold focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Total Cycle Term (Days)</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={orderEditForm.cycleDays}
                    onChange={(e) => setOrderEditForm({ ...orderEditForm, cycleDays: parseInt(e.target.value, 10) || 1 })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-semibold mb-1">Days Elapsed (Progress)</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={orderEditForm.daysElapsed}
                    onChange={(e) => setOrderEditForm({ ...orderEditForm, daysElapsed: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">Contract Status</label>
                <select
                  value={orderEditForm.status}
                  onChange={(e) => setOrderEditForm({ ...orderEditForm, status: e.target.value as any })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-bold focus:border-teal-500 focus:outline-none"
                >
                  <option value="active">Active (Earning Daily Dividends)</option>
                  <option value="paused">Paused (Dividends Frozen)</option>
                  <option value="pending_approval">Pending Approval</option>
                  <option value="completed">Completed (Term Finished)</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setSelectedOrderForEdit(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-teal-500 to-emerald-600 hover:from-teal-400 hover:to-emerald-500 text-white font-bold text-xs shadow-lg shadow-teal-950/50 flex items-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Contract Updates</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: CANCEL ORDER & REFUND USER WALLET */}
      {/* ========================================================= */}
      {selectedOrderForCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/30 p-6 shadow-2xl shadow-rose-950/40 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-rose-500/20 text-rose-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-rose-300">Cancel & Refund Contract</h3>
                  <p className="text-[11px] text-slate-400 font-mono">
                    Order #{selectedOrderForCancel.id} • {selectedOrderForCancel.productName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrderForCancel(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-400">
                <span>Investor:</span>
                <strong className="text-white font-mono">{selectedOrderForCancel.userNickname || 'User'} (+91 {selectedOrderForCancel.userPhone || '—'})</strong>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Purchase Price:</span>
                <strong className="text-emerald-400 font-mono">${Number(selectedOrderForCancel.price).toFixed(2)}</strong>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Accrued so far:</span>
                <strong className="text-cyan-300 font-mono">${Number(selectedOrderForCancel.totalAccrued || 0).toFixed(2)}</strong>
              </div>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (isCancellingOrderRef.current || isCancellingOrder) return;
                isCancellingOrderRef.current = true;
                setIsCancellingOrder(true);
                try {
                  await adminCancelOrder(
                    selectedOrderForCancel.id,
                    cancelRefundAmount,
                    cancelRefundWallet,
                    cancelReason
                  );
                  setSelectedOrderForCancel(null);
                } finally {
                  isCancellingOrderRef.current = false;
                  setIsCancellingOrder(false);
                }
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Refund Amount to Return ($)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={cancelRefundAmount}
                  onChange={(e) => setCancelRefundAmount(parseFloat(e.target.value) || 0)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-emerald-400 font-mono font-bold text-sm focus:border-rose-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400 mt-1 block font-mono">
                  (₹{(cancelRefundAmount * 100).toFixed(0)} INR credited back to investor)
                </span>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Refund Wallet Destination
                </label>
                <select
                  value={cancelRefundWallet}
                  onChange={(e) => setCancelRefundWallet(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white font-bold focus:border-rose-500 focus:outline-none"
                >
                  <option value="rechargeBalance">Add Money Balance (User can buy another contract)</option>
                  <option value="withdrawalBalance">Withdrawal Balance (User can withdraw to bank immediately)</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-semibold mb-1">
                  Reason for Cancellation
                </label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Member requested cancellation / Maintenance"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-800 border border-slate-700 text-white focus:border-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  disabled={isCancellingOrder}
                  onClick={() => setSelectedOrderForCancel(null)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-400 hover:bg-slate-800 disabled:opacity-50 transition-colors cursor-pointer"
                >
                  Go Back
                </button>
                <button
                  type="submit"
                  disabled={isCancellingOrder}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-lg shadow-rose-950/50 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  {isCancellingOrder ? (
                    <>
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Processing Refund...</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      <span>Execute Refund & Cancel</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: PERMANENT USER DELETE CONFIRMATION (RELIABLE IN IFRAME) */}
      {/* ========================================================= */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl shadow-rose-950/40 text-slate-100 space-y-5">
            {/* Header */}
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0 shadow-lg shadow-rose-900/30">
                <Trash2 className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white tracking-wide">
                  Permanently Delete User Account?
                </h3>
                <p className="text-xs text-rose-300 font-semibold uppercase tracking-wider">
                  Permanent Admin Account Deletion
                </p>
              </div>
            </div>

            {/* Target User Details Box */}
            <div className="bg-slate-950/80 rounded-2xl p-4 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Nickname:</span>
                <span className="font-bold text-white">{userToDelete.nickname || 'Unknown'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Mobile Number:</span>
                <span className="font-mono font-bold text-emerald-400">+91 {userToDelete.phone}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">User ID:</span>
                <span className="font-mono text-slate-300">#{userToDelete.id}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-400">Account Balances:</span>
                <span className="font-bold text-amber-300">
                  Recharge: ${Number(userToDelete.rechargeBalance || 0).toFixed(2)} | Payout: ${Number(userToDelete.withdrawalBalance || 0).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Warning Notice */}
            <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs leading-relaxed space-y-1">
              <span className="font-bold block text-rose-300">⚠️ Permanent Action (Irreversible):</span>
              <p>
                Deleting this user will permanently erase their account, all orders, transactions, and remaining balances from Cloud SQL and the server database.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingUser}
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingUser}
                onClick={async () => {
                  try {
                    setIsDeletingUser(true);
                    const target = userToDelete;
                    await adminDeleteUser(target.id, target.phone);
                    await loadAdminUsers();
                    setUserToDelete(null);
                    showToast(`User ${target.nickname || target.phone} (+91 ${target.phone}) has been permanently deleted!`, 'success');
                  } catch (err: any) {
                    showToast(err?.message || 'Error deleting user', 'error');
                  } finally {
                    setIsDeletingUser(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-lg shadow-rose-950/50 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
              >
                {isDeletingUser ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Permanently Delete User</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL: PERMANENT ORDER DELETE CONFIRMATION (RELIABLE IN IFRAME) */}
      {/* ========================================================= */}
      {orderToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-slate-900 border border-rose-500/40 rounded-3xl p-6 shadow-2xl shadow-rose-950/40 text-slate-100 space-y-5">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-400 shrink-0 shadow-lg shadow-rose-900/30">
                <Trash2 className="w-6 h-6 animate-pulse" />
              </div>
              <div className="space-y-1">
                <h3 className="text-lg font-bold text-white tracking-wide">
                  Permanently Delete Order?
                </h3>
                <p className="text-xs text-rose-300 font-semibold uppercase tracking-wider">
                  Permanent Order Deletion
                </p>
              </div>
            </div>

            <div className="bg-slate-950/80 rounded-2xl p-4 border border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Order ID:</span>
                <span className="font-mono font-bold text-white">#{orderToDelete.id}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">Product Name:</span>
                <span className="font-bold text-emerald-400">{orderToDelete.productName}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-800/80">
                <span className="text-slate-400">User Phone:</span>
                <span className="font-mono text-slate-300">{orderToDelete.userPhone || orderToDelete.userId}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-400">Price:</span>
                <span className="font-bold text-amber-300">${orderToDelete.price}</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={() => setOrderToDelete(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingOrder}
                onClick={async () => {
                  try {
                    setIsDeletingOrder(true);
                    await adminDeleteOrder(orderToDelete.id);
                    setOrderToDelete(null);
                  } catch (err: any) {
                    showToast(err?.message || 'Error deleting order', 'error');
                  } finally {
                    setIsDeletingOrder(false);
                  }
                }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs shadow-lg shadow-rose-950/50 flex items-center gap-2 transition-all active:scale-95 disabled:opacity-50"
              >
                {isDeletingOrder ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Deleting...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Yes, Delete Order</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADMIN EXECUTE P2P TRANSFER MODAL */}
      {showAdminP2PModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-cyan-500/30 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-cyan-600 text-white flex items-center justify-center">
                  <ArrowLeftRight className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Execute Admin P2P Transfer</h3>
                  <p className="text-[11px] text-slate-400">
                    Move funds atomically between any two member wallets with full ledger tracking
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminP2PModal(false)}
                className="p-2 rounded-full hover:bg-slate-800 text-slate-400 cursor-pointer"
                aria-label="Close Admin P2P Modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const amt = Number(adminP2PAmount);
                if (!adminP2PSenderQuery.trim() || !adminP2PRecipientQuery.trim()) {
                  showToast('Please select or enter both Sender and Receiver.', 'error');
                  return;
                }
                if (!Number.isFinite(amt) || amt <= 0) {
                  showToast('Please enter a valid positive USD amount.', 'error');
                  return;
                }

                setIsExecutingAdminP2P(true);
                try {
                  const res = await dbService.executeAdminP2PTransfer({
                    senderQuery: adminP2PSenderQuery.trim(),
                    recipientQuery: adminP2PRecipientQuery.trim(),
                    amount: Number(amt.toFixed(2)),
                    sourceWallet: adminP2PSourceWallet,
                    targetWallet: adminP2PTargetWallet,
                    note: adminP2PNote.trim() || 'Admin P2P Transfer',
                  });

                  if (!res.success) {
                    showToast(res.error || 'Admin P2P transfer failed.', 'error');
                    return;
                  }

                  showToast(res.message || 'Admin P2P Transfer completed!', 'success');
                  setShowAdminP2PModal(false);
                  await Promise.all([loadAdminUsers(), loadAdminTransactions(), loadAdminP2PHistory()]);
                } finally {
                  setIsExecutingAdminP2P(false);
                }
              }}
              className="space-y-3.5"
            >
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  1. Sender Account (User ID / Phone / Invite Code)
                </label>
                <select
                  value={adminP2PSenderQuery}
                  onChange={(e) => setAdminP2PSenderQuery(e.target.value)}
                  className="w-full mb-1.5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 outline-none focus:border-cyan-500"
                >
                  <option value="">-- Select Sender from Members --</option>
                  {adminUsers.map((u) => (
                    <option key={`sender-${u.id}`} value={u.id}>
                      {u.nickname || 'User'} · ID {u.id} · {u.phone} (Charged: ${(u.rechargeBalance || 0).toFixed(2)} | Withdrawable: ${(u.withdrawalBalance || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={adminP2PSenderQuery}
                  onChange={(e) => setAdminP2PSenderQuery(e.target.value)}
                  placeholder="Or type Sender ID / 10-digit Mobile / Code"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  2. Receiver Account (User ID / Phone / Invite Code)
                </label>
                <select
                  value={adminP2PRecipientQuery}
                  onChange={(e) => setAdminP2PRecipientQuery(e.target.value)}
                  className="w-full mb-1.5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 outline-none focus:border-cyan-500"
                >
                  <option value="">-- Select Receiver from Members --</option>
                  {adminUsers.map((u) => (
                    <option key={`rcpt-${u.id}`} value={u.id}>
                      {u.nickname || 'User'} · ID {u.id} · {u.phone} (Charged: ${(u.rechargeBalance || 0).toFixed(2)})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={adminP2PRecipientQuery}
                  onChange={(e) => setAdminP2PRecipientQuery(e.target.value)}
                  placeholder="Or type Receiver ID / 10-digit Mobile / Code"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white font-mono outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Debit Sender Wallet</label>
                  <select
                    value={adminP2PSourceWallet}
                    onChange={(e) => setAdminP2PSourceWallet(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-cyan-500"
                  >
                    <option value="rechargeBalance">Charged Balance</option>
                    <option value="withdrawalBalance">Withdrawal Balance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Credit Receiver Wallet</label>
                  <select
                    value={adminP2PTargetWallet}
                    onChange={(e) => setAdminP2PTargetWallet(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-cyan-500"
                  >
                    <option value="rechargeBalance">Charged Balance (Default)</option>
                    <option value="withdrawalBalance">Withdrawal Balance</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Amount (USD)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={adminP2PAmount}
                    onChange={(e) => setAdminP2PAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-sm font-black text-emerald-400 font-mono outline-none focus:border-cyan-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">Admin Note</label>
                  <input
                    type="text"
                    maxLength={80}
                    value={adminP2PNote}
                    onChange={(e) => setAdminP2PNote(e.target.value)}
                    placeholder="Optional audit note"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdminP2PModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isExecutingAdminP2P}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 disabled:opacity-50 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isExecutingAdminP2P ? 'Executing...' : 'Execute P2P Transfer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
