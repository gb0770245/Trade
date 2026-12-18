import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import confetti from 'canvas-confetti';
import { User, InvestmentProduct, InvestmentOrder, Transaction, TeamMember, ThemeMode, PlatformSettings, NoticeItem, CustomPromoCode, SpinPrizeConfig, ShippingAddress, EcommerceOrder, HomeBanner, ReferrerInfo, OrderSuccessData, P2PRecipientPreview, KycRecord } from '../types';
import { INITIAL_NOTICES, SPIN_PRIZES, DEFAULT_HOME_BANNERS } from '../data/mockData';
import { dbService, getTransactionTime, mergeUserSafe, mergeTxListsSafe, buildUserBalanceSnapshot, formatISTDateTime } from '../services/dbService';
import { getOrderClaimStatus, formatCountdownHuman } from '../utils/dividendUtils';
import { evaluateProductPurchaseEligibility } from '../utils/productPurchaseRules';
import {
  evaluateWithdrawal24hLimit,
  validateWithdrawalAgainst24hLimit,
} from '../utils/withdrawalLimits';
import {
  trackSecurityEvent,
  sendLiveIpHeartbeat,
  checkIpSecurityAccess,
  getDeviceTrackingHeaders,
} from '../utils/deviceFingerprint';
import {
  notifyNewOfficialNotices,
  getNotificationPermissionState,
  isNoticeAlertsEnabled,
  attachGlobalAudioUnlock,
  subscribeToBackgroundWebPush,
  handleIncomingServiceWorkerPushNotice,
} from '../utils/noticeNotifications';
import {
  getLocationPermissionState,
  isLocationExemptPhone,
  requestSingleGpsPosition,
  sendLiveLocationUpdate,
  setLocationRevokedByUser,
  startLiveLocationWatch,
  type AuthGpsLocation,
  type LiveLocationPermissionState,
} from '../utils/liveLocation';

interface SupportMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
}

export interface PaymentFailedInfo {
  reason?: string;
  amountUsd?: number;
  amountInr?: number;
  productName?: string;
  onRetry?: () => void;
}

interface AppContextType {
  user: User | null;
  isAuthenticated: boolean;
  theme: ThemeMode;
  setTheme: (t: ThemeMode) => void;
  deviceMode: 'mobile-frame' | 'expanded-desktop';
  setDeviceMode: (m: 'mobile-frame' | 'expanded-desktop') => void;
  activeTab: 'home' | 'invest' | 'notice' | 'blog' | 'account';
  setActiveTab: (t: 'home' | 'invest' | 'notice' | 'blog' | 'account') => void;
  goBack: () => void;
  
  // Auth
  login: (phone: string, password?: string, location?: AuthGpsLocation | null) => Promise<boolean>;
  register: (phone: string, password: string, nickname: string, inviteCode: string, location?: AuthGpsLocation | null) => Promise<boolean>;
  resetUserPassword: (phone: string, newPass: string) => Promise<boolean>;
  logout: () => void;
  updateNickname: (name: string) => void;
  updateUserAvatar: (avatar: string) => Promise<{ success: boolean; message: string }>;
  changeUserPassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; message: string }>;
  saveBankDetails: (details: NonNullable<User['bankDetails']>, otp?: string) => Promise<{ success: boolean; message: string }>;
  deleteBankDetails: (otp?: string) => Promise<{ success: boolean; message: string }>;

  // Referral Lookup & Details
  lookupReferrer: (code: string) => Promise<ReferrerInfo | null>;
  activeReferrer: ReferrerInfo | null;

  // Financial actions
  recharge: (amount: number, method: string, referenceNo?: string) => Promise<{ success: boolean; message: string }>;
  submitManualRecharge: (amount: number, utrNumber: string, screenshotUrl?: string) => Promise<{ success: boolean; message: string }>;
  applyJaduPePaymentSuccess: (payload: { user?: Partial<User>; transaction?: Transaction }) => void;
  withdraw: (amount: number, details: NonNullable<User['bankDetails']>, otp?: string) => Promise<{ success: boolean; message: string }>;
  lookupP2PRecipient: (query: string) => Promise<{ success: boolean; recipient?: P2PRecipientPreview; error?: string }>;
  transferP2PFunds: (payload: {
    recipientQuery: string;
    amount: number;
    sourceWallet: 'withdrawalBalance' | 'rechargeBalance';
    targetWallet?: 'withdrawalBalance' | 'rechargeBalance';
    note?: string;
    otp?: string;
  }) => Promise<{
    success: boolean;
    message: string;
    referenceNo?: string;
    recipientPreview?: P2PRecipientPreview;
    transaction?: Transaction;
  }>;
  investInProduct: (product: InvestmentProduct) => Promise<{ success: boolean; message: string }>;
  claimDailyDividends: (targetOrderId?: string) => Promise<{ success: boolean; claimedAmount: number }>;
  dailyCheckIn: () => Promise<{ success: boolean; bonus: number; message: string }>;
  spinWheelPrize: (prizeLabel: string, prizeValue: number, type: string) => Promise<{ success: boolean; message: string }>;
  redeemGiftCode: (code: string) => Promise<{ success: boolean; amount: number; message: string }>;
  dailyRedeemStatus: {
    redeemedToday: boolean;
    todayIST: string;
    codeUsedToday: string;
    amountToday: number;
  } | null;
  refreshDailyRedeemStatus: () => Promise<void>;

  // Orders and Transactions
  orders: InvestmentOrder[];
  refreshOrders: () => Promise<InvestmentOrder[]>;
  transactions: Transaction[];
  teamMembers: TeamMember[];
  refreshTeamMembers: () => Promise<TeamMember[]>;
  
  // E-Commerce Orders
  ecommerceOrders: EcommerceOrder[];
  createEcommerceOrder: (product: InvestmentProduct, address: ShippingAddress, paymentId: string) => Promise<{ success: boolean; order: EcommerceOrder }>;
  selectedProductForCheckout: InvestmentProduct | null;
  setSelectedProductForCheckout: (p: InvestmentProduct | null) => void;

  // User Aadhaar KYC Verification State
  userKyc: KycRecord | null;
  refreshUserKyc: () => Promise<KycRecord | null>;

  // Modals
  activeModal: 'recharge' | 'withdraw' | 'p2p' | 'spin' | 'support' | 'orders' | 'team' | 'vip' | 'balance' | 'rewards' | 'auth' | 'download' | 'policies' | 'shop' | 'kyc' | 'bank' | 'profile' | null;
  openModal: (modal: 'recharge' | 'withdraw' | 'p2p' | 'spin' | 'support' | 'orders' | 'team' | 'vip' | 'balance' | 'rewards' | 'auth' | 'download' | 'policies' | 'shop' | 'kyc' | 'bank' | 'profile') => void;
  closeModal: () => void;
  rewardsModalTab: 'checkin' | 'giftcard';
  setRewardsModalTab: (tab: 'checkin' | 'giftcard') => void;
  openRewardsModal: (tab?: 'checkin' | 'giftcard') => void;
  selectedProductForInvest: InvestmentProduct | null;
  setSelectedProductForInvest: (p: InvestmentProduct | null) => void;

  // Dedicated Payment Failed Modal
  paymentFailedData: PaymentFailedInfo | null;
  showPaymentFailedModal: (info: PaymentFailedInfo) => void;
  closePaymentFailedModal: () => void;

  // Dedicated Order Success Celebratory Modal
  orderSuccessData: OrderSuccessData | null;
  showOrderSuccessModal: (data: OrderSuccessData) => void;
  closeOrderSuccessModal: () => void;

  // Support Chat
  supportMessages: SupportMessage[];
  sendSupportMessage: (text: string) => void;
  isSupportTyping: boolean;

  // Database sync state
  isCloudSynced: boolean;

  // Admin & Agent Console View State
  isAdminView: boolean;
  adminPortalMode: 'none' | 'admin' | 'agent';
  setIsAdminView: (val: boolean) => void;

  // Platform & Financial Settings
  platformSettings: PlatformSettings;
  updatePlatformSettings: (settings: Partial<PlatformSettings>) => Promise<void>;

  // Products
  products: InvestmentProduct[];
  addProduct: (product: InvestmentProduct) => Promise<void>;
  updateProduct: (product: InvestmentProduct) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;

  // Notices
  notices: NoticeItem[];
  addNotice: (notice: NoticeItem) => Promise<void>;
  deleteNotice: (noticeId: string) => Promise<void>;

  // Promo Codes
  promoCodes: CustomPromoCode[];
  addPromoCode: (promo: CustomPromoCode) => Promise<void>;
  deletePromoCode: (codeId: string, code?: string) => Promise<void>;

  // Admin Users & Balances
  adminUsers: User[];
  loadAdminUsers: () => Promise<void>;
  adminCreateUser: (newUserData: Partial<User>) => Promise<{ success: boolean; message: string; user?: User }>;
  adminUpdateUser: (userId: string, data: Partial<User>) => Promise<void>;
  adminDeleteUser: (userId: string, userPhone?: string) => Promise<void>;
  adminManualBalanceAdjust: (
    userId: string,
    wallet: 'rechargeBalance' | 'withdrawalBalance' | 'productRevenue',
    amount: number,
    type: 'add' | 'deduct',
    note: string
  ) => Promise<void>;

  // Admin Transactions
  adminTransactions: Transaction[];
  loadAdminTransactions: () => Promise<void>;
  adminApproveRecharge: (txId: string, userId: string, amount: number) => Promise<void>;
  adminRejectRecharge: (txId: string, reason?: string) => Promise<void>;
  adminApproveWithdrawal: (txId: string, referenceNo?: string) => Promise<void>;
  adminRejectWithdrawal: (txId: string, userId: string, amount: number, reason?: string) => Promise<void>;

  // Admin Investment Orders Control Center
  adminOrders: InvestmentOrder[];
  loadAdminOrders: () => Promise<void>;
  adminApproveOrder: (orderId: string) => Promise<void>;
  adminPauseOrder: (orderId: string, reason?: string) => Promise<void>;
  adminResumeOrder: (orderId: string) => Promise<void>;
  adminCancelOrder: (orderId: string, refundAmount?: number, refundWallet?: 'rechargeBalance' | 'withdrawalBalance', reason?: string) => Promise<void>;
  adminPayoutOrderDividend: (orderId: string, customEarnings?: number) => Promise<void>;
  adminResetOrderTimer: (orderId: string) => Promise<void>;
  adminUpdateOrder: (orderId: string, updates: Partial<InvestmentOrder>) => Promise<void>;
  adminDeleteOrder: (orderId: string) => Promise<void>;

  // Lucky Spin Methods
  getAvailableSpins: (user: User) => { total: number; dailyRemaining: number; bonusSpins: number };
  buyExtraSpinWithBalance: () => Promise<{ success: boolean; message: string }>;
  adminGrantExtraSpins: (userId: string, count: number, reason?: string) => Promise<void>;
  updateSpinPrizes: (prizes: SpinPrizeConfig[]) => Promise<void>;

  // Live GPS Location Permission & Sharing
  locationPermission: LiveLocationPermissionState;
  isLocationSharing: boolean;
  showLocationPrompt: boolean;
  openLocationPrompt: () => void;
  dismissLocationPrompt: () => void;
  enableLiveLocation: () => Promise<boolean>;
  disableLiveLocation: () => Promise<void>;

  // Notification Toast
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEY_USER = 'hd_energy_user_v2';
const STORAGE_KEY_LOGGED_OUT = 'hd_energy_logged_out_v1';
const STORAGE_KEY_ORDERS = 'hd_energy_orders_v2';
const STORAGE_KEY_TXS = 'hd_energy_txs_v2';
const STORAGE_KEY_ADMIN_TXS = 'nexa_admin_txs_backup_v1';
const STORAGE_KEY_THEME = 'hd_energy_theme_v2';

function isExplicitlyLoggedOut(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return (
      localStorage.getItem(STORAGE_KEY_LOGGED_OUT) === '1' ||
      sessionStorage.getItem(STORAGE_KEY_LOGGED_OUT) === '1'
    );
  } catch {
    return false;
  }
}

const DEFAULT_USER: User = {
  id: '833863',
  phone: '7307112738',
  password: 'password123',
  nickname: 'gaurav',
  avatar: 'HD',
  invitationCode: '4AB86',
  rechargeBalance: 1100.0,
  withdrawalBalance: 207.0,
  productRevenue: 0.0,
  vipLevel: 1,
  totalInvested: 280.0,
  checkInStreak: 2,
  lastCheckInDate: '2026-10-30',
  spinChances: 4,
  role: 'admin',
  status: 'active',
  totalReferrals: 2,
  totalCommissionEarned: 28,
};

const INITIAL_ORDERS: InvestmentOrder[] = [];
const INITIAL_TXS: Transaction[] = [];
const INITIAL_TEAM: TeamMember[] = [];

const WALLET_ZERO_FIELDS = [
  'rechargeBalance',
  'withdrawalBalance',
  'productRevenue',
  'totalInvested',
  'totalCommissionEarned',
] as const;

const buildZeroWalletFlags = (
  prevWallets: string[] | undefined,
  updates: Partial<User>,
  fullReset?: boolean
): string[] => {
  if (fullReset) return [...WALLET_ZERO_FIELDS];
  const set = new Set<string>([
    ...(Array.isArray(prevWallets) ? prevWallets : []),
    ...(Array.isArray(updates.explicitZeroWallets) ? updates.explicitZeroWallets : []),
  ]);
  for (const w of WALLET_ZERO_FIELDS) {
    const val = (updates as any)[w];
    if (val !== undefined && val !== null && !Number.isNaN(Number(val))) {
      if (Number(val) === 0) set.add(w);
      else set.delete(w);
    }
  }
  return Array.from(set);
};

const mergeIncomingCloudUser = (current: Partial<User> | null | undefined, incoming: User): User => {
  const isRuntimeMutated = Boolean((incoming as any)?.isRuntimeMutated);
  return mergeUserSafe(
    current,
    isRuntimeMutated ? ({ ...incoming, isAuthoritativeServer: true } as any) : incoming
  );
};

export const deduplicateTransactions = (txs: Transaction[]): Transaction[] => {
  return mergeTxListsSafe([txs]);
};

export const deduplicateOrders = (ordersList: InvestmentOrder[]): InvestmentOrder[] => {
  const map = new Map<string, InvestmentOrder>();
  for (const o of ordersList) {
    if (!o || !o.id) continue;
    const id = String(o.id);
    if (!map.has(id)) {
      map.set(id, o);
    } else {
      const existing = map.get(id)!;
      map.set(id, {
        ...existing,
        ...o,
        totalAccrued: Math.max(Number(existing.totalAccrued || 0), Number(o.totalAccrued || 0)),
        daysElapsed: Math.max(Number(existing.daysElapsed || 0), Number(o.daysElapsed || 0)),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) => {
    const timeA = a.purchaseTimestamp || (a.purchaseDate ? new Date(a.purchaseDate).getTime() : 0) || 0;
    const timeB = b.purchaseTimestamp || (b.purchaseDate ? new Date(b.purchaseDate).getTime() : 0) || 0;
    return timeB - timeA;
  });
};

export const prependTxUnique = (prev: Transaction[], newTx: Transaction): Transaction[] => {
  return mergeTxListsSafe([[newTx], prev]);
};

export const normalizeRedirectUrl = (rawUrl?: string): string => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|tg:\/\/|whatsapp:\/\/|mailto:|tel:|\/)/i.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
};

export const triggerExternalRedirect = (rawUrl?: string): boolean => {
  const finalUrl = normalizeRedirectUrl(rawUrl);
  if (!finalUrl || typeof document === 'undefined') return false;
  const anchor = document.createElement('a');
  anchor.href = finalUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  return true;
};

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    if (typeof window !== 'undefined') {
      // Cleanse any legacy R34VZ / EYAYY dummy reference in localStorage
      try {
        const rawBackup = localStorage.getItem('nexa_users_backup_v2');
        if (rawBackup && (rawBackup.includes('R34VZ') || rawBackup.includes('852539') || rawBackup.includes('EYAYY'))) {
          const cleansed = rawBackup
            .replace(/"invitedBy":\s*"R34VZ"/g, '"invitedBy":"J9Y79"')
            .replace(/"inviterId":\s*"852539"/g, '"inviterId":"325697"')
            .replace(/"inviterName":\s*"RaviSahu"/g, '"inviterName":"Ravi Sahu"')
            .replace(/"invitedBy":\s*"EYAYY"/g, '"invitedBy":"AAWFK"')
            .replace(/"inviterName":\s*"Anshusahu"/g, '"inviterName":"Anshusahu"')
            .replace(/"inviterId":\s*"EYAYY"/g, '"inviterId":"406332"');
          localStorage.setItem('nexa_users_backup_v2', cleansed);
        }
      } catch {}

      // 0. If user explicitly logged out, guarantee session stays cleared on refresh
      if (isExplicitlyLoggedOut()) {
        try {
          localStorage.removeItem(STORAGE_KEY_USER);
        } catch {}
        return null;
      }

      // 1. Check if an authenticated user session is already saved in localStorage
      const saved = localStorage.getItem(STORAGE_KEY_USER);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed && (parsed.id || parsed.phone)) {
            let modified = false;
            if (
              parsed.invitedBy === 'R34VZ' ||
              parsed.inviterId === '852539' ||
              (parsed.inviterName && String(parsed.inviterName).trim().toLowerCase() === 'ravisahu')
            ) {
              parsed.invitedBy = 'J9Y79';
              parsed.inviterName = 'Ravi Sahu';
              parsed.inviterId = '325697';
              modified = true;
            }
            if (
              parsed.invitedBy === 'EYAYY' ||
              (parsed.inviterName && String(parsed.inviterName).trim().toLowerCase().includes('anshu') && (parsed.inviterId === '406332' || !parsed.inviterId))
            ) {
              parsed.invitedBy = 'AAWFK';
              parsed.inviterName = 'Anshusahu';
              parsed.inviterId = '406332';
              modified = true;
            }
            if (modified) {
              try {
                localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(parsed));
              } catch {}
            }
            return parsed;
          }
        } catch {}
      }

      // 2. If no existing user session, capture any referral code in the URL for registration
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = window.location.hash.includes('?')
        ? new URLSearchParams(window.location.hash.split('?')[1])
        : null;
      const refCode =
        searchParams.get('ref') ||
        searchParams.get('invite') ||
        searchParams.get('code') ||
        searchParams.get('invitationCode') ||
        searchParams.get('referral') ||
        hashParams?.get('ref') ||
        hashParams?.get('invite') ||
        hashParams?.get('code') ||
        hashParams?.get('invitationCode') ||
        hashParams?.get('referral');

      if (refCode && refCode.trim()) {
        try {
          localStorage.setItem('hd_referral_code', refCode.trim().toUpperCase());
        } catch {}
      }
    }
    return null;
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    return (saved as ThemeMode) || 'teal-clean';
  });

  const [deviceMode, setDeviceMode] = useState<'mobile-frame' | 'expanded-desktop'>('mobile-frame');
  const [activeTab, setActiveTabState] = useState<'home' | 'invest' | 'notice' | 'blog' | 'account'>(() => {
    try {
      const qs = new URLSearchParams(window.location.search);
      if (qs.get('tab') === 'notice' || qs.get('openNotice') === '1') {
        return 'notice';
      }
    } catch {}
    return 'home';
  });
  const [activeModal, setActiveModalState] = useState<AppContextType['activeModal']>(null);
  const [userKyc, setUserKyc] = useState<KycRecord | null>(null);

  const refreshUserKyc = useCallback(async (): Promise<KycRecord | null> => {
    if (!user?.id && !user?.phone) {
      setUserKyc(null);
      return null;
    }
    try {
      const qs = new URLSearchParams();
      if (user?.id) qs.set('userId', user.id);
      if (user?.phone) qs.set('phone', user.phone);
      const res = await fetch(`/api/kyc/status?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.success && data.kyc) {
        setUserKyc(data.kyc as KycRecord);
        return data.kyc as KycRecord;
      }
      return null;
    } catch {
      return null;
    }
  }, [user?.id, user?.phone]);

  useEffect(() => {
    if (!user?.id && !user?.phone) {
      setUserKyc(null);
      return;
    }
    refreshUserKyc();
  }, [user?.id, user?.phone, refreshUserKyc]);

  useEffect(() => {
    if (activeModal === 'kyc' || activeModal === 'withdraw' || activeModal === 'p2p' || activeModal === 'profile') {
      refreshUserKyc();
    }
  }, [activeModal, refreshUserKyc]);

  const [dailyRedeemStatus, setDailyRedeemStatus] = useState<{
    redeemedToday: boolean;
    todayIST: string;
    codeUsedToday: string;
    amountToday: number;
  } | null>(null);

  const refreshDailyRedeemStatus = useCallback(async (): Promise<void> => {
    if (!user?.id && !user?.phone) {
      setDailyRedeemStatus(null);
      return;
    }
    try {
      const qs = new URLSearchParams();
      if (user?.id) qs.set('userId', user.id);
      if (user?.phone) qs.set('phone', user.phone);
      const res = await fetch(`/api/promos/daily-status?${qs.toString()}`, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.success) {
        setDailyRedeemStatus({
          redeemedToday: Boolean(data.redeemedToday),
          todayIST: String(data.todayIST || ''),
          codeUsedToday: String(data.codeUsedToday || ''),
          amountToday: Number(data.amountToday) || 0,
        });
      }
    } catch {}
  }, [user?.id, user?.phone]);

  useEffect(() => {
    if (!user?.id && !user?.phone) {
      setDailyRedeemStatus(null);
      return;
    }
    refreshDailyRedeemStatus();
    trackSecurityEvent({
      userId: user.id,
      phone: user.phone,
      nickname: user.nickname,
      eventType: 'session',
      activeScreen: activeModal || activeTab || 'home',
    });
  }, [user?.id, user?.phone, refreshDailyRedeemStatus]);

  // Real-Time Live IP Presence Heartbeat (updates Admin Live IP Monitor every 30s & on screen change)
  useEffect(() => {
    if (!user?.id && !user?.phone) return;
    let cancelled = false;
    const currentScreen = activeModal ? `modal:${activeModal}` : activeTab || 'home';

    const pingLiveIp = async () => {
      if (cancelled) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const res = await sendLiveIpHeartbeat({
        userId: user.id,
        phone: user.phone,
        nickname: user.nickname,
        activeScreen: currentScreen,
      });
      if (!cancelled && res?.ipBlocked && user.role !== 'admin') {
        showToast(
          `Security Alert: Your network IP is currently restricted (${res.blockReason || 'Blocked by Admin'}).`,
          'error'
        );
      }
    };

    pingLiveIp();
    const intervalId = window.setInterval(pingLiveIp, 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') pingLiveIp();
    };
    const onFocus = () => pingLiveIp();

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
    };
  }, [user?.id, user?.phone, user?.nickname, user?.role, activeTab, activeModal]);

  // Live GPS Location Permission & Continuous Tracking for Logged-In Users
  const [locationPermission, setLocationPermission] = useState<LiveLocationPermissionState>('unknown');
  const [isLocationSharing, setIsLocationSharing] = useState<boolean>(false);
  const [showLocationPrompt, setShowLocationPrompt] = useState<boolean>(false);
  const stopLocationWatchRef = useRef<(() => void) | null>(null);
  const locationDismissedSessionRef = useRef<boolean>(false);
  const activeScreenRef = useRef<string>('home');

  useEffect(() => {
    activeScreenRef.current = activeModal ? `modal:${activeModal}` : activeTab || 'home';
  }, [activeTab, activeModal]);

  const stopLocationWatcher = useCallback(() => {
    if (stopLocationWatchRef.current) {
      try {
        stopLocationWatchRef.current();
      } catch {}
      stopLocationWatchRef.current = null;
    }
    setIsLocationSharing(false);
  }, []);

  const beginLocationWatch = useCallback(() => {
    stopLocationWatcher();
    const stop = startLiveLocationWatch({
      getIdentity: () => {
        const u = userRef.current;
        if (!u || u.role === 'admin' || isLocationExemptPhone(u.phone)) return null;
        return {
          userId: u.id,
          phone: u.phone,
          nickname: u.nickname,
          activeScreen: activeScreenRef.current,
        };
      },
      onStatusChange: (status) => {
        setLocationPermission(status);
        setIsLocationSharing(status === 'granted');
      },
    });
    stopLocationWatchRef.current = stop;
    setIsLocationSharing(true);
  }, [stopLocationWatcher]);

  const openLocationPrompt = useCallback(() => {
    locationDismissedSessionRef.current = false;
    setShowLocationPrompt(true);
  }, []);

  const dismissLocationPrompt = useCallback(() => {
    locationDismissedSessionRef.current = true;
    setShowLocationPrompt(false);
  }, []);

  const enableLiveLocation = useCallback(async (): Promise<boolean> => {
    const u = userRef.current;
    if (!u) return false;
    setLocationRevokedByUser(false);
    try {
      const pos = await requestSingleGpsPosition();
      setLocationPermission('granted');
      setIsLocationSharing(true);
      setShowLocationPrompt(false);
      await sendLiveLocationUpdate({
        userId: u.id,
        phone: u.phone,
        nickname: u.nickname,
        activeScreen: activeScreenRef.current,
        permissionStatus: 'granted',
        latitude: pos.latitude,
        longitude: pos.longitude,
        accuracy: pos.accuracy,
      });
      beginLocationWatch();
      showToast('Live location sharing enabled.', 'success');
      return true;
    } catch (err: any) {
      const denied = err && (err.code === 1 || String(err.message || '').toLowerCase().includes('denied'));
      const nextStatus: LiveLocationPermissionState = denied ? 'denied' : 'prompt';
      setLocationPermission(nextStatus);
      setIsLocationSharing(false);
      await sendLiveLocationUpdate({
        userId: u.id,
        phone: u.phone,
        nickname: u.nickname,
        activeScreen: activeScreenRef.current,
        permissionStatus: nextStatus,
      });
      if (!denied) {
        showToast('Could not read GPS position yet. Please ensure phone GPS is turned on and try again.', 'error');
      }
      return false;
    }
  }, [beginLocationWatch]);

  const disableLiveLocation = useCallback(async (): Promise<void> => {
    stopLocationWatcher();
    setLocationRevokedByUser(true);
    setLocationPermission('revoked');
    setShowLocationPrompt(false);
    const u = userRef.current;
    if (u) {
      await sendLiveLocationUpdate({
        userId: u.id,
        phone: u.phone,
        nickname: u.nickname,
        activeScreen: activeScreenRef.current,
        permissionStatus: 'revoked',
      });
    }
    showToast('Live location sharing turned off.', 'info');
  }, [stopLocationWatcher]);

  useEffect(() => {
    if (activeModal === 'rewards') {
      refreshDailyRedeemStatus();
    }
  }, [activeModal, refreshDailyRedeemStatus]);
  const [paymentFailedData, setPaymentFailedData] = useState<PaymentFailedInfo | null>(null);
  const [orderSuccessData, setOrderSuccessData] = useState<OrderSuccessData | null>(null);
  const [rewardsModalTab, setRewardsModalTab] = useState<'checkin' | 'giftcard'>('checkin');
  const [selectedProductForInvest, setSelectedProductForInvestState] = useState<InvestmentProduct | null>(null);
  const [selectedProductForCheckout, setSelectedProductForCheckout] = useState<InvestmentProduct | null>(null);
  const [ecommerceOrders, setEcommerceOrders] = useState<EcommerceOrder[]>(() => {
    const saved = localStorage.getItem('hd_ecommerce_orders_v1');
    if (saved) {
      try { return JSON.parse(saved); } catch { return []; }
    }
    return [];
  });
  const [isCloudSynced, setIsCloudSynced] = useState<boolean>(false);

  const [orders, setOrders] = useState<InvestmentOrder[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_ORDERS);
    if (saved) {
      try { return JSON.parse(saved); } catch { return []; }
    }
    return [];
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEY_TXS);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return [...parsed].sort((a, b) => getTransactionTime(b) - getTransactionTime(a));
        }
      } catch { return []; }
    }
    return [];
  });

  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [activeReferrer, setActiveReferrer] = useState<ReferrerInfo | null>(null);
  const [toast, setToast] = useState<AppContextType['toast']>(null);

  const lookupReferrer = useCallback(async (code: string): Promise<ReferrerInfo | null> => {
    if (!code || !code.trim()) return null;
    try {
      const info = await dbService.getReferrerInfo(code.trim().toUpperCase());
      if (info && info.valid) {
        setActiveReferrer(info);
      }
      return info;
    } catch (e) {
      console.warn('Error looking up referrer:', e);
      return null;
    }
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(null);
    }, 3500);
  }, []);

  const [supportMessages, setSupportMessages] = useState<SupportMessage[]>([
    {
      id: 'msg-1',
      sender: 'agent',
      text: 'Hello! Welcome to Nexa AI Official Support. How can we assist you with Add Money, Withdrawal, or VIP Investments today?',
      timestamp: 'Just now',
    },
  ]);
  const [isSupportTyping, setIsSupportTyping] = useState(false);

  const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
    merchantUpiId: 'nexaai.pay@icici',
    merchantPayeeName: 'Nexa AI Technologies',
    merchantQrUrl: '',
    isManualUpiEnabled: false,
    autoDynamicQrEnabled: true,
    manualDepositInstructions: '1. Scan this Dynamic QR using PhonePe, Google Pay, Paytm or any UPI App.\n2. Pay the EXACT amount shown on screen.\n3. Enter the 12-digit UPI UTR / Reference number below and tap Submit.\n4. Admin will verify and credit your wallet within 1-5 minutes.',
    requireAdminRechargeApproval: true, // strict admin verification before fund is added to wallet
    showUpiVpaDetails: true, // enables 1-tap UPI app launch & Copy UPI ID to avoid ₹2,000 gallery QR screenshot limits
    minRecharge: 0.01,
    minWithdrawal: 2,
    isDailyWithdrawalLimitEnabled: false,
    maxWithdrawal24h: 50,
    maxWithdrawalsPer24h: 0,
    withdrawalFeePercent: 5, // Configurable admin fee % (default 5%)
    isWithdrawalEnabled: true,
    isRechargeEnabled: true,
    isSpinEnabled: true,
    isBonusEnabled: true,
    tier1Commission: 10,
    tier2Commission: 3,
    tier3Commission: 1,
    dailyBonusBase: 50,
    smsGatewayActive: true,
    withdrawalNotice: 'Normal withdrawal service is operating 24/7 (Arrival time: 5-30 minutes).',
    rechargeNotice: 'Please copy UPI ID and transfer exact amount to add money with UTR reference.',
    systemAnnouncement: 'Welcome to Nexa AI. 100% verified clean power investment dividend platform.',

    // 7-Day Daily Check-in Streak Payouts (Day 1 to Day 7 in INR)
    checkInPayouts: [10, 12, 15, 18, 22, 26, 30],
    checkInDay7ExtraSpin: true,

    // Lucky Spin Controls & Price
    dailyFreeSpins: 1,
    spinPrice: 50,
    isSpinPurchaseEnabled: true,
    dailyPrizeDistributionCap: 5000,
    totalPrizeDistributedToday: 0,
    lastDistributionResetDate: new Date().toISOString().split('T')[0],

    // Extra Lucky Spin Automation Triggers
    extraSpinOnRecharge: true,
    rechargeThresholdForSpin: 5, // +1 spin per $5 recharged
    extraSpinOnInvite: true,
    spinsPerInvite: 1, // +1 spin per active invite
    extraSpinOnInvestment: true,
    spinsPerInvestment: 1, // +1 spin per product
    extraSpinOnCheckIn: true,
    spinsPerCheckIn: 1, // +1 spin per checkin

    // Wheel Prizes
    spinPrizes: SPIN_PRIZES,

    // Dynamic Home Banners Carousel
    homeBanners: DEFAULT_HOME_BANNERS,
    bannerAutoPlaySpeedSeconds: 4,

    // Razorpay Gateway Settings (Legacy / Backward Compatibility)
    isRazorpayEnabled: false,
    razorpayKeyId: 'rzp_live_TsxVeW7tusSgjp',
    razorpayKeySecret: 'SvNqYN6H09fU4mNSGqJeTG0V',
    razorpayWebhookSecret: 'nexa_ai_rzp_webhook_2026',
    razorpayMerchantName: 'Nexa AI',
    razorpayLogoUrl: '/logo.png',
    razorpayThemeColor: '#0f766e',

    // JaduPe Payment Gateway Settings (Non-Secret UI Controls)
    isJaduPeEnabled: true,
    jadupeDisplayName: 'JaduPe Instant UPI',
    jadupeAutoCredit: true,
    jadupeDefaultMethod: 'jadupe',
    jadupeBaseUrl: 'https://jadupe.com',
    jadupeCreateOrderPath: '/api/transactions/create',
    jadupeStatusPath: '/api/check-payment-status',
    jadupeApiMode: 'v1',

    // E-Commerce Shopping & Compliance Settings
    isShoppingModeActive: true,
    storeName: 'Nexa AI Retail Store',
    companyLegalName: 'Nexa AI Technologies Inc.',
    merchantAddress: '548 Market St, Suite 42810, San Francisco, CA 94104, USA',
    supportEmail: 'care@nexa-ai.shop',
    supportPhone: '+1 (415) 890-4210',
    gstNumber: 'EIN-88-4192047',
    shippingDays: '3-5 Business Days Express Delivery',

    // OTP & SMS Message Templates (Admin Configurable)
    registrationOtpTemplate: 'Dear user, your Nexa AI registration verification code is {OTP}. Valid for 5 minutes. Do not share with anyone.',
    forgotPasswordOtpTemplate: 'Your Nexa AI password reset code is {OTP}. Valid for 5 minutes. If not requested by you, please ignore this SMS.',
    withdrawalOtpTemplate: 'Your Nexa AI withdrawal verification OTP is {OTP}. Valid for {VALIDITY} minutes. Do not share with anyone.',
    p2pOtpTemplate: 'Your Nexa AI P2P transfer verification OTP is {OTP}. Valid for {VALIDITY} minutes. Do not share with anyone.',
    smsGatewayProvider: 'apitxt',
    smsSenderId: 'NEXAAI',
    smsAuthKey: 'wSh_e0TCgFj24rsQv3NxX3FVrqYXFUl42bJb1eVNrss',
    customSmsWebhookUrl: '',
    otpValidityMinutes: 5,
    enableMasterOtp: false,
    requireAdminOrderApproval: false,
    isInvestmentEnabled: true,
    investmentDisabledNotice: 'Product investment contracts are currently under scheduled maintenance. Please check back shortly.',
    allowUserDividendClaims: true,
    helpCenterUrl: '',
    helpCenterLinks: [],
    isP2PEnabled: true,
    minP2PAmount: 1,
    maxP2PAmount: 50000,
    p2pNotice: '',

    // Google AdMob Banner Ads Defaults (Permanent Live Config)
    isAdMobEnabled: true,
    adMobTestMode: false,
    adMobAppId: 'ca-app-pub-6701253514262817~4453946322',
    adMobBannerUnitId: 'ca-app-pub-6701253514262817/2657487227',
    adMobPublisherId: 'pub-1415688772193653',
    adSenseBannerSlot: '',
    adMobBannerSize: 'ADAPTIVE_BANNER',
    adMobPosition: 'inline',
    adMobPlacements: {
      home: true,
      invest: true,
      notice: true,
      blog: true,
      account: true,
    },
    adMobRefreshSeconds: 60,
  };

  const sanitizeLegacyCorporateContact = <T extends Record<string, any>>(obj: T): T => {
    if (!obj || typeof obj !== 'object') return obj;
    const out: any = { ...obj };
    const addrStr = String(out.merchantAddress || '');
    if (/cyber green park|udyog vihar|gurugram|122016/i.test(addrStr)) {
      out.merchantAddress = '548 Market St, Suite 42810, San Francisco, CA 94104, USA';
    }
    const phoneStr = String(out.supportPhone || '');
    if (/7307112738/.test(phoneStr)) {
      out.supportPhone = '+1 (415) 890-4210';
    }
    const compStr = String(out.companyLegalName || '');
    if (/india pvt ltd/i.test(compStr)) {
      out.companyLegalName = 'Nexa AI Technologies Inc.';
    }
    if (String(out.gstNumber || '') === '07AABCH8821K1Z3') {
      out.gstNumber = 'EIN-88-4192047';
    }
    return out;
  };

  const [platformSettings, setPlatformSettings] = useState<PlatformSettings>(() => {
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('nexa_platform_settings');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && typeof parsed === 'object') {
            delete parsed.isPayUEnabled;
            delete parsed.payuMerchantKey;
            delete parsed.payuMerchantSalt;
            delete parsed.payuMode;
            delete parsed.payuMerchantName;
            delete parsed.payuLogoUrl;
            delete parsed.payuThemeColor;
            // Auto-upgrade legacy sample/AdMob-only publisher IDs to verified AdSense publisher ID
            if (
              !parsed.adMobLiveMigratedV1 ||
              !parsed.adMobPublisherId ||
              parsed.adMobPublisherId === 'pub-3940256099942544' ||
              parsed.adMobPublisherId === 'pub-6701253514262817'
            ) {
              parsed.isAdMobEnabled = true;
              parsed.adMobTestMode = false;
              parsed.adMobAppId = 'ca-app-pub-6701253514262817~4453946322';
              parsed.adMobBannerUnitId = 'ca-app-pub-6701253514262817/2657487227';
              parsed.adMobPublisherId = 'pub-1415688772193653';
              parsed.adMobLiveMigratedV1 = true;
            }
            const nextInit = sanitizeLegacyCorporateContact({ ...DEFAULT_PLATFORM_SETTINGS, ...parsed });
            localStorage.setItem('nexa_platform_settings', JSON.stringify(nextInit));
            return nextInit;
          }
        }
      }
    } catch {}
    return DEFAULT_PLATFORM_SETTINGS;
  });

  interface HistoryState {
    applet: 'hd-energy';
    entryIndex: number;
    tab: 'home' | 'invest' | 'notice' | 'blog' | 'account';
    modal: AppContextType['activeModal'];
    isAdmin: boolean;
    portalMode?: 'none' | 'admin' | 'agent';
    productModalId?: string | null;
  }

  const entryIndexRef = useRef<number>(1);
  const isPoppingStateRef = useRef<boolean>(false);
  const lastExitPressRef = useRef<number>(0);
  const isWithdrawalLockRef = useRef<boolean>(false);
  const isP2PTransferLockRef = useRef<boolean>(false);
  const isClaimingDividendRef = useRef<boolean>(false);
  const isPurchasingRef = useRef<boolean>(false);
  const isCheckInLockRef = useRef<boolean>(false);
  const isSpinLockRef = useRef<boolean>(false);
  const isRedeemLockRef = useRef<boolean>(false);
  const isRechargeLockRef = useRef<boolean>(false);
  const userRef = useRef<User | null>(user);
  const authSessionVersionRef = useRef<number>(1);
  const ordersRef = useRef<InvestmentOrder[]>(orders);
  const lastUserActionTimestampRef = useRef<number>(0);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  const checkPortalModeFromPath = (): 'none' | 'admin' | 'agent' => {
    if (typeof window === 'undefined') return 'none';
    const path = window.location.pathname.toLowerCase();
    if (path === '/agent' || path.startsWith('/agent/')) return 'agent';
    if (path === '/admin' || path.startsWith('/admin/')) return 'admin';
    return 'none';
  };

  const [adminPortalMode, setAdminPortalModeState] = useState<'none' | 'admin' | 'agent'>(() =>
    checkPortalModeFromPath()
  );
  const isAdminView = adminPortalMode !== 'none';
  const setIsAdminViewState = useCallback((val: boolean) => {
    setAdminPortalModeState(val ? 'admin' : 'none');
  }, []);

  useEffect(() => {
    if (!user?.id || user.role === 'admin' || isAdminView || isLocationExemptPhone(user.phone)) {
      stopLocationWatcher();
      setShowLocationPrompt(false);
      return;
    }

    let cancelled = false;
    let promptTimer: number | null = null;

    (async () => {
      const perm = await getLocationPermissionState();
      if (cancelled) return;
      setLocationPermission(perm);

      if (perm === 'granted') {
        setShowLocationPrompt(false);
        beginLocationWatch();
      } else if (perm === 'unsupported') {
        stopLocationWatcher();
        setShowLocationPrompt(true);
        await sendLiveLocationUpdate({
          userId: user.id,
          phone: user.phone,
          nickname: user.nickname,
          activeScreen: activeScreenRef.current,
          permissionStatus: 'unsupported',
        });
      } else {
        stopLocationWatcher();
        promptTimer = window.setTimeout(() => {
          if (!cancelled) {
            setShowLocationPrompt(true);
          }
        }, 250);
        await sendLiveLocationUpdate({
          userId: user.id,
          phone: user.phone,
          nickname: user.nickname,
          activeScreen: activeScreenRef.current,
          permissionStatus: perm,
        });
      }
    })();

    return () => {
      cancelled = true;
      if (promptTimer !== null) {
        window.clearTimeout(promptTimer);
      }
      stopLocationWatcher();
    };
  }, [user?.id, user?.phone, user?.nickname, user?.role, isAdminView, beginLocationWatch, stopLocationWatcher]);

  const setActiveTab = useCallback((newTab: 'home' | 'invest' | 'notice' | 'blog' | 'account') => {
    setActiveTabState(newTab);

    if (isPoppingStateRef.current) return;
    if (newTab === activeTab && activeModal === null && !isAdminView) return;

    const nextIndex = entryIndexRef.current + 1;
    entryIndexRef.current = nextIndex;

    if (typeof window !== 'undefined') {
      window.history.pushState(
        {
          applet: 'hd-energy',
          entryIndex: nextIndex,
          tab: newTab,
          modal: null,
          isAdmin: false,
        },
        '',
        '/'
      );
    }

    if (isAdminView) setIsAdminViewState(false);
    if (activeModal) setActiveModalState(null);
    if (selectedProductForInvest) setSelectedProductForInvestState(null);
    if (typeof document !== 'undefined') {
      document.title = 'Nexa AI - Premium Earning Platform';
    }
  }, [activeTab, activeModal, isAdminView, selectedProductForInvest]);

  const openModal = useCallback((modal: NonNullable<AppContextType['activeModal']>) => {
    setActiveModalState(modal);

    if (isPoppingStateRef.current) return;

    const nextIndex = entryIndexRef.current + 1;
    entryIndexRef.current = nextIndex;

    if (typeof window !== 'undefined') {
      window.history.pushState(
        {
          applet: 'hd-energy',
          entryIndex: nextIndex,
          tab: activeTab,
          modal: modal,
          isAdmin: false,
        },
        ''
      );
    }
  }, [activeTab, platformSettings.helpCenterUrl, platformSettings.helpCenterLinks]);

  const openRewardsModal = useCallback((tab: 'checkin' | 'giftcard' = 'checkin') => {
    setRewardsModalTab(tab);
    openModal('rewards');
  }, [openModal]);

  const closeModal = useCallback(() => {
    if (!activeModal) return;

    if (
      typeof window !== 'undefined' &&
      window.history.state?.applet === 'hd-energy' &&
      window.history.state?.modal
    ) {
      window.history.back();
    } else {
      setActiveModalState(null);
    }
  }, [activeModal]);

  const showPaymentFailedModal = useCallback((info: PaymentFailedInfo) => {
    setPaymentFailedData(info);
  }, []);

  const closePaymentFailedModal = useCallback(() => {
    setPaymentFailedData(null);
  }, []);

  const showOrderSuccessModal = useCallback((data: OrderSuccessData) => {
    setOrderSuccessData(data);
  }, []);

  const closeOrderSuccessModal = useCallback(() => {
    setOrderSuccessData(null);
  }, []);

  const setIsAdminView = useCallback((val: boolean) => {
    const nextMode: 'none' | 'admin' | 'agent' = val ? 'admin' : 'none';
    setAdminPortalModeState(nextMode);

    if (typeof window !== 'undefined') {
      const targetPath = val ? '/admin' : '/';
      if (typeof document !== 'undefined') {
        document.title = val
          ? 'Nexa AI — Master Admin Console (/admin)'
          : 'Nexa AI - Premium Earning Platform';
      }

      if (isPoppingStateRef.current) return;

      if (!val && window.history.state?.isAdmin) {
        window.history.back();
      } else {
        const nextIndex = entryIndexRef.current + 1;
        entryIndexRef.current = nextIndex;

        window.history.pushState(
          {
            applet: 'hd-energy',
            entryIndex: nextIndex,
            tab: activeTab,
            modal: null,
            isAdmin: val,
            portalMode: nextMode,
          },
          '',
          targetPath
        );
      }
    }
  }, [activeTab]);

  const setSelectedProductForInvest = useCallback((product: InvestmentProduct | null) => {
    setSelectedProductForInvestState(product);

    if (isPoppingStateRef.current) return;

    if (typeof window !== 'undefined') {
      if (product) {
        const nextIndex = entryIndexRef.current + 1;
        entryIndexRef.current = nextIndex;

        window.history.pushState(
          {
            applet: 'hd-energy',
            entryIndex: nextIndex,
            tab: activeTab,
            modal: null,
            productModalId: product.id,
            isAdmin: false,
          },
          ''
        );
      } else if (window.history.state?.productModalId) {
        window.history.back();
      }
    }
  }, [activeTab]);

  const goBack = useCallback(() => {
    if (typeof window === 'undefined') return;

    if (activeModal) {
      closeModal();
      return;
    }

    if (selectedProductForInvest) {
      setSelectedProductForInvest(null);
      return;
    }

    if (isAdminView) {
      setIsAdminView(false);
      return;
    }

    if (entryIndexRef.current > 1) {
      window.history.back();
    } else if (activeTab !== 'home') {
      setActiveTab('home');
    }
  }, [activeModal, closeModal, selectedProductForInvest, setSelectedProductForInvest, isAdminView, setIsAdminView, activeTab, setActiveTab]);

  // Synchronize browser history and popstate (handles back/forward navigation)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const initialPortalMode = checkPortalModeFromPath();
    const initialIsAdmin = initialPortalMode !== 'none';

    if (initialPortalMode === 'agent') {
      setAdminPortalModeState('agent');
      document.title = 'Nexa AI — Agent Portal (/agent)';
    } else if (initialPortalMode === 'admin') {
      setAdminPortalModeState('admin');
      document.title = 'Nexa AI — Master Admin Console (/admin)';
    }

    const currentState = window.history.state as HistoryState | null;
    if (!currentState || currentState.applet !== 'hd-energy') {
      // Step 0: Base root exit guard
      window.history.replaceState(
        {
          applet: 'hd-energy',
          entryIndex: 0,
          tab: 'home',
          modal: null,
          isAdmin: false,
          portalMode: 'none',
        },
        ''
      );

      // Step 1: Active application state
      window.history.pushState(
        {
          applet: 'hd-energy',
          entryIndex: 1,
          tab: activeTab,
          modal: null,
          isAdmin: initialIsAdmin,
          portalMode: initialPortalMode,
        },
        '',
        initialPortalMode === 'agent'
          ? '/agent'
          : initialPortalMode === 'admin'
          ? '/admin'
          : (window.location.pathname + (window.location.search || ''))
      );
      entryIndexRef.current = 1;
    } else {
      entryIndexRef.current = currentState.entryIndex || 1;
      if (currentState.tab) setActiveTabState(currentState.tab);
      if (currentState.modal) setActiveModalState(currentState.modal);
      if (initialPortalMode !== 'none') {
        setAdminPortalModeState(initialPortalMode);
      } else if (currentState.portalMode) {
        setAdminPortalModeState(currentState.portalMode);
      } else if (currentState.isAdmin !== undefined) {
        setAdminPortalModeState(currentState.isAdmin ? 'admin' : 'none');
      }
    }

    const handlePopState = (event: PopStateEvent) => {
      isPoppingStateRef.current = true;
      const state = event.state as HistoryState | null;

      if (state && state.applet === 'hd-energy') {
        // User reached base root (entryIndex: 0)
        if (state.entryIndex === 0) {
          const now = Date.now();
          if (now - lastExitPressRef.current < 2000) {
            // Double tap within 2 seconds: exit app
            isPoppingStateRef.current = false;
            window.history.back();
            return;
          } else {
            lastExitPressRef.current = now;
            showToast('Press back again to exit', 'info');

            // Restore entry 1 so user remains in app safely
            window.history.pushState(
              {
                applet: 'hd-energy',
                entryIndex: 1,
                tab: 'home',
                modal: null,
                isAdmin: false,
                portalMode: 'none',
              },
              '',
              '/'
            );
            entryIndexRef.current = 1;
            setActiveTabState('home');
            setActiveModalState(null);
            setAdminPortalModeState('none');
            setSelectedProductForInvestState(null);
            document.title = 'Nexa AI - Premium Earning Platform';

            setTimeout(() => {
              isPoppingStateRef.current = false;
            }, 50);
            return;
          }
        }

        entryIndexRef.current = state.entryIndex;

        // Sync Admin / Agent Portal view
        const pathMode = checkPortalModeFromPath();
        const targetMode: 'none' | 'admin' | 'agent' =
          pathMode !== 'none'
            ? pathMode
            : state.portalMode
            ? state.portalMode
            : state.isAdmin
            ? 'admin'
            : 'none';
        setAdminPortalModeState(targetMode);
        document.title =
          targetMode === 'agent'
            ? 'Nexa AI — Agent Portal (/agent)'
            : targetMode === 'admin'
            ? 'Nexa AI — Master Admin Console (/admin)'
            : 'Nexa AI - Premium Earning Platform';

        // Sync Modal
        setActiveModalState(state.modal || null);

        // Sync Product Modal
        if (!state.productModalId) {
          setSelectedProductForInvestState(null);
        }

        // Sync Tab
        if (state.tab) {
          setActiveTabState(state.tab);
        }
      } else {
        const mode = checkPortalModeFromPath();
        setAdminPortalModeState(mode);
        setActiveModalState(null);
        setSelectedProductForInvestState(null);
      }

      setTimeout(() => {
        isPoppingStateRef.current = false;
      }, 50);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);
  const [products, setProducts] = useState<InvestmentProduct[]>(() => {
    try {
      if (typeof window !== 'undefined') {
        const cached = localStorage.getItem('nexa_platform_products');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) return parsed;
        }
      }
    } catch (e) {
      console.warn('Error reading cached products:', e);
    }
    return [];
  });
  const [notices, setNotices] = useState<NoticeItem[]>(INITIAL_NOTICES);

  // Trigger 10+ second voice alert & browser notification ONLY in user panel when a new Admin notice arrives
  useEffect(() => {
    attachGlobalAudioUnlock();
  }, []);

  // Automatically enroll device for Background Web Push (works even when website is closed)
  useEffect(() => {
    if (isAdminView) return;
    if (getNotificationPermissionState() === 'granted' && isNoticeAlertsEnabled()) {
      subscribeToBackgroundWebPush({ userId: user?.id, userPhone: user?.phone }).catch(() => {});
    }
  }, [isAdminView, user?.id, user?.phone]);

  // Listen for Service Worker background push events & notification click routing
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'PUSH_NOTICE_RECEIVED' && !isAdminView) {
        if (data.notice) {
          handleIncomingServiceWorkerPushNotice(data.notice);
        }
        dbService
          .getAllNotices()
          .then((latestNotices) => {
            if (Array.isArray(latestNotices) && latestNotices.length > 0) {
              setNotices(latestNotices);
            }
          })
          .catch(() => {});
      } else if (data.type === 'OPEN_NOTICE_FROM_PUSH') {
        setActiveTabState('notice');
        dbService
          .getAllNotices()
          .then((latestNotices) => {
            if (Array.isArray(latestNotices) && latestNotices.length > 0) {
              setNotices(latestNotices);
            }
          })
          .catch(() => {});
      }
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', handleSwMessage);
    };
  }, [isAdminView]);

  useEffect(() => {
    if (!isAdminView && notices && notices.length > 0) {
      notifyNewOfficialNotices(notices);
    }
  }, [notices, isAdminView]);

  // Fast 10-second background check for new Admin notices when user enabled notification alerts
  useEffect(() => {
    let active = true;
    const pollNotices = async () => {
      if (!active || isAdminView) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      if (getNotificationPermissionState() !== 'granted' || !isNoticeAlertsEnabled()) return;
      try {
        const latestNotices = await dbService.getAllNotices();
        if (active && Array.isArray(latestNotices) && latestNotices.length > 0) {
          setNotices(latestNotices);
        }
      } catch {}
    };
    const timer = window.setInterval(pollNotices, 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isAdminView]);

  // Immediately refresh notices whenever user opens the Notice tab
  useEffect(() => {
    if (activeTab !== 'notice') return;
    let active = true;
    dbService
      .getAllNotices()
      .then((latestNotices) => {
        if (active && Array.isArray(latestNotices) && latestNotices.length > 0) {
          setNotices(latestNotices);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeTab]);
  const [promoCodes, setPromoCodes] = useState<CustomPromoCode[]>([
    {
      id: 'promo-1',
      code: 'MEGA2026',
      amount: 100,
      maxUses: 1000,
      usedCount: 42,
      isActive: true,
    },
    {
      id: 'promo-2',
      code: 'HDVIP50',
      amount: 50,
      maxUses: 500,
      usedCount: 88,
      isActive: true,
    },
  ]);
  const [adminUsers, setAdminUsers] = useState<User[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<Transaction[]>([]);
  const [adminOrders, setAdminOrders] = useState<InvestmentOrder[]>([]);

  // Load platform settings, products, notices from Cloud on mount concurrently
  useEffect(() => {
    let isMounted = true;
    const loadPlatformData = async () => {
      try {
        const [cloudSettings, serverPlatformRes, cloudProducts, cloudNotices, cloudPromos, serverOtpRes] = await Promise.all([
          dbService.getPlatformSettings(),
          fetch('/api/platform-settings')
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
          dbService.getAllProducts(),
          dbService.getAllNotices(),
          dbService.getAllPromoCodes(),
          fetch('/api/admin/otp-settings')
            .then((r) => (r.ok ? r.json() : null))
            .catch(() => null),
        ]);

        if (!isMounted) return;

        const serverPlatform = serverPlatformRes?.settings || {};
        const serverOtp = serverOtpRes?.settings || {};

        if (cloudSettings || serverPlatformRes?.settings || serverOtpRes?.settings) {
          setPlatformSettings((prev) => {
            const serverTs =
              Number((serverPlatform as any)?.updatedAtMs) ||
              ((serverPlatform as any)?.updatedAt ? Date.parse((serverPlatform as any).updatedAt) || 0 : 0);
            const cloudTs =
              Number((cloudSettings as any)?.updatedAtMs) ||
              ((cloudSettings as any)?.updatedAt ? Date.parse((cloudSettings as any).updatedAt) || 0 : 0);
            const orderedSettings =
              serverTs >= cloudTs
                ? { ...(cloudSettings || {}), ...serverPlatform }
                : { ...serverPlatform, ...(cloudSettings || {}) };
            const combined: PlatformSettings = sanitizeLegacyCorporateContact({
              ...prev,
              ...orderedSettings,
              ...serverOtp,
              adMobPlacements: {
                home: true,
                invest: true,
                notice: true,
                blog: true,
                account: true,
                ...(prev.adMobPlacements || {}),
                ...((orderedSettings as any)?.adMobPlacements || {}),
              },
              spinPrizes:
                (orderedSettings as any)?.spinPrizes && (orderedSettings as any).spinPrizes.length > 0
                  ? (orderedSettings as any).spinPrizes
                  : prev.spinPrizes,
            });
            try {
              localStorage.setItem('nexa_platform_settings', JSON.stringify(combined));
            } catch (e) {}
            return combined;
          });
        }

        if (Array.isArray(cloudProducts)) {
          setProducts(cloudProducts);
          try {
            localStorage.setItem('nexa_platform_products', JSON.stringify(cloudProducts));
          } catch (e) {}
        }

        if (cloudNotices && cloudNotices.length > 0) {
          setNotices(cloudNotices);
        }

        if (cloudPromos && cloudPromos.length > 0) {
          setPromoCodes(cloudPromos);
        }
      } catch (e) {
        console.warn('Initial platform data load notice:', e);
      }
    };

    loadPlatformData();

    const unsubscribeProducts = dbService.subscribeToProducts((cloudProducts) => {
      if (Array.isArray(cloudProducts) && isMounted) {
        setProducts(cloudProducts);
        try {
          localStorage.setItem('nexa_platform_products', JSON.stringify(cloudProducts));
        } catch (e) {}
      }
    });

    const unsubscribeSettings = dbService.subscribeToPlatformSettings(async (cloudSettings) => {
      if (cloudSettings && isMounted) {
        let latestServerOtp: any = {};
        try {
          const r = await fetch('/api/admin/otp-settings');
          if (r.ok) {
            const j = await r.json();
            if (j?.settings) latestServerOtp = j.settings;
          }
        } catch {}

        if (!isMounted) return;
        setPlatformSettings((prev) =>
          sanitizeLegacyCorporateContact({
            ...prev,
            ...cloudSettings,
            ...latestServerOtp,
            adMobPlacements: {
              home: true,
              invest: true,
              notice: true,
              blog: true,
              account: true,
              ...(prev.adMobPlacements || {}),
              ...(cloudSettings.adMobPlacements || {}),
            },
            spinPrizes:
              cloudSettings.spinPrizes && cloudSettings.spinPrizes.length > 0
                ? cloudSettings.spinPrizes
                : prev.spinPrizes,
            checkInPayouts:
              cloudSettings.checkInPayouts && cloudSettings.checkInPayouts.length === 7
              ? cloudSettings.checkInPayouts
              : (prev.checkInPayouts || [10, 12, 15, 18, 22, 26, 30]),
        }));
      }
    });

    const unsubscribePromos = dbService.subscribeToPromoCodes((cloudPromos) => {
      if (cloudPromos && isMounted) {
        setPromoCodes(cloudPromos);
      }
    });

    return () => {
      isMounted = false;
      unsubscribeProducts();
      unsubscribeSettings();
      unsubscribePromos();
    };
  }, []);

  // Sync to Cloud Firestore on boot or user change in parallel
  useEffect(() => {
    if (!user || !user.id) {
      return;
    }

    let isMounted = true;
    const sessionVer = authSessionVersionRef.current;
    const initCloud = async () => {
      try {
        const [cloudUser, cloudOrders, cloudTxs, cloudTeam] = await Promise.all([
          dbService.getUser(user.id),
          dbService.getOrders(user.id),
          dbService.getTransactions(user.id),
          dbService.getTeamMembersForUser(user.id),
        ]);

        if (!isMounted || authSessionVersionRef.current !== sessionVer || !userRef.current || isExplicitlyLoggedOut()) {
          return;
        }

        if (cloudUser) {
          let needsUpdate = false;
          // Guarantee that every single user has their own unique referral code
          if (!cloudUser.invitationCode || cloudUser.invitationCode.trim() === '') {
            cloudUser.invitationCode = dbService.generateReferralCode();
            needsUpdate = true;
          }
          // If user was invited but inviter's name wasn't stored, backfill it
          if (cloudUser.invitedBy && !cloudUser.inviterName) {
            try {
              const upline = await dbService.findUserByInviteCode(cloudUser.invitedBy);
              if (upline?.nickname) {
                cloudUser.inviterName = upline.nickname;
                needsUpdate = true;
              }
            } catch (e) {}
          }
          if (needsUpdate) {
            await dbService.saveUser(cloudUser);
          }
          if (!isMounted || authSessionVersionRef.current !== sessionVer || !userRef.current || isExplicitlyLoggedOut()) {
            return;
          }
          const merged = mergeIncomingCloudUser(userRef.current, cloudUser);
          const isRecentAction = userRef.current && (Date.now() - lastUserActionTimestampRef.current < 30000 || lastUserActionTimestampRef.current > Date.now());
          if (isRecentAction && userRef.current) {
            merged.rechargeBalance = userRef.current.rechargeBalance;
            merged.withdrawalBalance = userRef.current.withdrawalBalance;
            merged.productRevenue = Math.max(Number(userRef.current.productRevenue) || 0, Number(cloudUser.productRevenue) || 0);
            merged.totalInvested = Math.max(userRef.current.totalInvested || 0, cloudUser.totalInvested || 0);
          }
          userRef.current = merged;
          setUser(merged);
          try {
            localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));
          } catch (e) {}
          setIsCloudSynced(true);
        } else {
          // Guarantee demo/new user has a personal referral code
          const initialUser = { ...user };
          if (!initialUser.invitationCode) {
            initialUser.invitationCode = dbService.generateReferralCode();
          }
          dbService.saveUser(initialUser).catch(() => {});
          userRef.current = initialUser;
          setUser(initialUser);
          try {
            localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(initialUser));
          } catch (e) {}
          setIsCloudSynced(true);
        }

        // Server-authoritative orders: strictly respect deleted orders and never auto-resurrect from localStorage
        const incomingOrders = Array.isArray(cloudOrders) ? cloudOrders : [];
        const deletedBlacklist = dbService.getDeletedOrderBlacklist();
        const cleanOrders = incomingOrders.filter((o) => {
          const strId = String(o?.id || '').trim().toLowerCase();
          return o && o.id && !deletedBlacklist.has(strId);
        });
        setOrders(cleanOrders);
        try {
          localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(cleanOrders));
        } catch (e) {}

        // Permanent SQL + Cloud transactions merging: never wipe existing transactions
        const incomingTxs = Array.isArray(cloudTxs) ? cloudTxs : [];
        setTransactions((prev) => {
          if (incomingTxs.length > 0) {
            const combined = deduplicateTransactions([...incomingTxs, ...prev]);
            try {
              localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(combined));
            } catch (e) {}
            return combined;
          }
          if (prev.length > 0) {
            return prev;
          }
          return [];
        });
        setTeamMembers(cloudTeam || []);
      } catch (err) {
        console.warn('Cloud sync error:', err);
      }
    };

    initCloud();

    // Subscribe to real-time user changes
    const unsubUser = dbService.subscribeToUser(user.id, (updated) => {
      if (
        isMounted &&
        updated &&
        authSessionVersionRef.current === sessionVer &&
        Boolean(userRef.current) &&
        !isExplicitlyLoggedOut()
      ) {
        const merged: User = mergeIncomingCloudUser(userRef.current, updated);
        // If a local balance change happened recently, protect local balance from stale network reversion
        const isRecentAction = userRef.current && (Date.now() - lastUserActionTimestampRef.current < 30000 || lastUserActionTimestampRef.current > Date.now());
        if (isRecentAction && userRef.current) {
          merged.rechargeBalance = userRef.current.rechargeBalance;
          merged.withdrawalBalance = userRef.current.withdrawalBalance;
          merged.productRevenue = Math.max(Number(userRef.current.productRevenue) || 0, Number(updated.productRevenue) || 0);
          merged.totalInvested = Math.max(userRef.current.totalInvested || 0, updated.totalInvested || 0);
        }
        userRef.current = merged;
        setUser(merged);
        try {
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));
        } catch (e) {}
        setIsCloudSynced(true);
      }
    });

    // Subscribe to real-time transaction updates (deposits, payouts, commissions, bonuses)
    const unsubTxs = dbService.subscribeToUserTransactions(user.id, (updatedTxs) => {
      if (isMounted && updatedTxs) {
        setTransactions((prev) => {
          const combined = deduplicateTransactions([...updatedTxs, ...prev]);
          try {
            localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(combined));
          } catch (e) {}
          return combined;
        });
      }
    });

    // Subscribe to real-time order updates (investment yield contracts)
    const unsubOrders = dbService.subscribeToUserOrders(
      user.id,
      (updatedOrders) => {
        if (isMounted && Array.isArray(updatedOrders)) {
          setOrders(updatedOrders);
          try {
            localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updatedOrders));
          } catch (e) {}
        }
      },
      user.phone
    );

    return () => {
      isMounted = false;
      unsubUser();
      unsubTxs();
      unsubOrders();
    };
  }, [user?.id, user?.phone]);

  const refreshOrders = useCallback(async (): Promise<InvestmentOrder[]> => {
    if (!user?.id) return [];
    try {
      const freshOrders = await dbService.getOrders(user.id, user.phone);
      if (freshOrders && Array.isArray(freshOrders)) {
        setOrders(freshOrders);
        try {
          localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(freshOrders));
        } catch {}
        return freshOrders;
      }
      return [];
    } catch (err) {
      console.warn('Error refreshing user orders:', err);
      return [];
    }
  }, [user?.id, user?.phone]);

  const refreshTeamMembers = useCallback(async (): Promise<TeamMember[]> => {
    if (!user?.id) return [];
    const sessionVer = authSessionVersionRef.current;
    try {
      // 1. Trigger server-side referral reconciliation & credit check
      await dbService.syncReferralStats(user.id);

      // 2. Fetch fresh team downlines and updated user wallet simultaneously
      const [freshTeam, freshUser] = await Promise.all([
        dbService.getTeamMembersForUser(user.id),
        dbService.getUser(user.id),
      ]);

      if (authSessionVersionRef.current !== sessionVer || !userRef.current || isExplicitlyLoggedOut()) {
        return [];
      }

      setTeamMembers(freshTeam);

      if (freshUser) {
        const merged = mergeIncomingCloudUser(userRef.current, freshUser);
        userRef.current = merged;
        setUser(merged);
        try {
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));
        } catch {}
      }

      return freshTeam;
    } catch (err) {
      console.warn('Error refreshing team members:', err);
      return [];
    }
  }, [user?.id]);

  // Listen for referral codes from URL query parameters (?ref=CODE, ?invite=CODE, ?code=CODE, ?invitationCode=CODE)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        let refCode =
          params.get('ref') ||
          params.get('invite') ||
          params.get('code') ||
          params.get('invitationCode') ||
          params.get('referral');

        if (!refCode && window.location.hash.includes('?')) {
          const hashParams = new URLSearchParams(window.location.hash.split('?')[1]);
          refCode =
            hashParams.get('ref') ||
            hashParams.get('invite') ||
            hashParams.get('code') ||
            hashParams.get('invitationCode') ||
            hashParams.get('referral');
        }

        if (refCode && refCode.trim()) {
          const cleanRef = refCode.trim().toUpperCase();
          localStorage.setItem('hd_referral_code', cleanRef);
          sessionStorage.setItem('hd_referral_code', cleanRef);
          console.log('[Referral Auto-Capture] Detected & Saved Invite Code:', cleanRef);

          // Clean URL so subsequent page reloads won't stay dirty with query params
          try {
            window.history.replaceState({}, document.title, window.location.pathname);
          } catch {}

          // If no active session, look up inviter's name for registration preview
          const savedSession = localStorage.getItem(STORAGE_KEY_USER);
          if (!savedSession && !userRef.current) {
            dbService.getReferrerInfo(cleanRef).then((info) => {
              if (info && info.valid) {
                setActiveReferrer(info);
                sessionStorage.setItem('hd_referral_inviter_name', info.name);
              }
            });
          }
        }
      } catch (err) {
        console.error('Error capturing referral code:', err);
      }
    }
  }, []);

  // Sync state to LocalStorage reliably (and guarantee removal when logged out)
  useEffect(() => {
    if (user && (user.id || user.phone) && !isExplicitlyLoggedOut()) {
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
      } catch (e) {}
    } else if (!user) {
      try {
        localStorage.removeItem(STORAGE_KEY_USER);
      } catch (e) {}
    }
  }, [user]);

  // Cross-tab logout synchronization: if another tab logs out, immediately clear this tab's session too
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorageChange = (e: StorageEvent) => {
      if (
        (e.key === STORAGE_KEY_LOGGED_OUT && e.newValue === '1') ||
        (e.key === STORAGE_KEY_USER && !e.newValue)
      ) {
        authSessionVersionRef.current += 1;
        userRef.current = null;
        setUser(null);
        setOrders([]);
        setTransactions([]);
        setTeamMembers([]);
        setEcommerceOrders([]);
      }
    };
    window.addEventListener('storage', onStorageChange);
    return () => window.removeEventListener('storage', onStorageChange);
  }, []);

  // Load & refresh permanent user profile and balance from Cloud SQL on initial load ONLY if user is already authenticated
  useEffect(() => {
    let isMounted = true;
    const sessionVer = authSessionVersionRef.current;
    const restorePermanentUserData = async () => {
      try {
        // Respect explicit logout — never auto-restore a logged-out user
        if (isExplicitlyLoggedOut()) {
          try {
            localStorage.removeItem(STORAGE_KEY_USER);
          } catch {}
          if (adminPortalMode !== 'none') loadAdminUsers();
          return;
        }

        // Only restore if user actually has an active session in state or localStorage!
        const savedRaw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY_USER) : null;
        let savedId: string | null = null;
        if (savedRaw) {
          try {
            const p = JSON.parse(savedRaw);
            savedId = p?.id || p?.phone || null;
          } catch {}
        }

        const targetId = user?.id || user?.phone || savedId;
        if (!targetId) {
          // No user session active; do NOT auto-login as admin or load full admin directory on public/user routes!
          if (adminPortalMode !== 'none') loadAdminUsers();
          return;
        }

        const fresh =
          (await dbService.getUser(targetId)) ||
          (user?.phone ? await dbService.findUserByPhone(user.phone) : null);

        // Critical race-condition guard: if user clicked Logout while this fetch was in flight, DO NOT resurrect session!
        if (
          !isMounted ||
          authSessionVersionRef.current !== sessionVer ||
          !userRef.current ||
          isExplicitlyLoggedOut()
        ) {
          return;
        }

        if (fresh && isMounted) {
          userRef.current = fresh;
          setUser(fresh);
          if (typeof window !== 'undefined') {
            localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(fresh));
            localStorage.setItem('hd_last_phone', fresh.phone || '');
          }
          try {
            const [uOrders, uTxs, uTeam] = await Promise.all([
              dbService.getOrders(fresh.id),
              dbService.getTransactions(fresh.id),
              dbService.getTeamMembersForUser(fresh.id),
            ]);
            if (
              !isMounted ||
              authSessionVersionRef.current !== sessionVer ||
              !userRef.current ||
              isExplicitlyLoggedOut()
            ) {
              return;
            }
            if (isMounted) {
              if (uOrders) {
                const delBlacklist = dbService.getDeletedOrderBlacklist();
                const cleanUOrders = uOrders.filter((o) => {
                  const strId = String(o?.id || '').trim().toLowerCase();
                  return o && o.id && !delBlacklist.has(strId);
                });
                setOrders(cleanUOrders);
                try {
                  localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(cleanUOrders));
                } catch (e) {}
              }
              if (uTxs && uTxs.length > 0) {
                setTransactions((prev) => deduplicateTransactions([...uTxs, ...prev]));
              }
              if (uTeam && uTeam.length > 0) {
                setTeamMembers(uTeam);
              }
            }
          } catch (loadErr) {
            console.warn('Silent data load error:', loadErr);
          }
        }
        // Only pre-populate admin directory when user is actually on /admin or /agent portal
        if (adminPortalMode !== 'none') {
          loadAdminUsers();
        }
      } catch (err) {
        console.warn('Permanent profile sync error:', err);
      }
    };
    restorePermanentUserData();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (orders.length > 0 || !user) {
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(orders));
      } catch (e) {}
    }
  }, [orders, user]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(transactions));
  }, [transactions]);

  // Real-time Wallet Sync Effect: Poll server every 8s and on visibilitychange
  // This guarantees that when a downline claims dividend or invests, the senior's wallet updates instantly on screen!
  useEffect(() => {
    if (!user?.id) return;

    let isMounted = true;
    const sessionVer = authSessionVersionRef.current;
    const syncUserWallet = async () => {
      if (typeof document !== 'undefined' && document.hidden) return;
      if (authSessionVersionRef.current !== sessionVer || !userRef.current || isExplicitlyLoggedOut()) return;
      try {
        const fresh = await dbService.getUser(user.id);
        if (
          !fresh ||
          !isMounted ||
          authSessionVersionRef.current !== sessionVer ||
          !userRef.current ||
          isExplicitlyLoggedOut()
        ) {
          return;
        }
        const current = userRef.current;
        if (!current) return;

        const isRecentAction =
          Date.now() - lastUserActionTimestampRef.current < 30000 ||
          lastUserActionTimestampRef.current > Date.now();
        if (isRecentAction) return;

        const prevW = Number(current.withdrawalBalance) || 0;
        const newW = Number(fresh.withdrawalBalance) || 0;
        const prevR = Number(current.rechargeBalance) || 0;
        const newR = Number(fresh.rechargeBalance) || 0;

        // If balances changed or new commission/P2P transfer was added (including admin zero/deduction resets)
        if (newW !== prevW || newR !== prevR) {
          const merged = mergeIncomingCloudUser(current, fresh);
          userRef.current = merged;
          setUser(merged);
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));

          const addedW = Math.max(0, Number(merged.withdrawalBalance || 0) - prevW);
          const addedR = Math.max(0, Number(merged.rechargeBalance || 0) - prevR);
          const totalAdded = addedW + addedR;
          if (totalAdded > 0) {
            showToast(`Wallet Balance Updated! +$${totalAdded.toFixed(2)} added to your account`, 'success');
            dbService
              .getTransactions(user.id)
              .then((freshTxs) => {
                if (Array.isArray(freshTxs) && freshTxs.length > 0 && isMounted) {
                  setTransactions((prev) => deduplicateTransactions([...prev, ...freshTxs]));
                }
              })
              .catch(() => {});
          }
        }
      } catch {}
    };

    const interval = setInterval(syncUserWallet, 15000);
    const handleVisibility = () => {
      if (typeof document !== 'undefined' && !document.hidden) syncUserWallet();
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleVisibility);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [user?.id]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
    localStorage.setItem(STORAGE_KEY_THEME, newTheme);
  };

  // Auth Functions
  const isValidGpsCoords = (loc?: AuthGpsLocation | null): loc is AuthGpsLocation => {
    return Boolean(
      loc &&
        typeof loc.latitude === 'number' &&
        typeof loc.longitude === 'number' &&
        Number.isFinite(loc.latitude) &&
        Number.isFinite(loc.longitude) &&
        loc.latitude >= -90 &&
        loc.latitude <= 90 &&
        loc.longitude >= -180 &&
        loc.longitude <= 180
    );
  };

  const login = async (
    phone: string,
    password?: string,
    location?: AuthGpsLocation | null
  ): Promise<boolean> => {
    const cleaned = phone.replace(/\D/g, '').slice(-10);
    if (!cleaned || cleaned.length !== 10) {
      showToast('Please enter a valid 10-digit mobile number', 'error');
      return false;
    }
    if (!password || password.trim().length === 0) {
      showToast('Password is mandatory. Please enter your password', 'error');
      return false;
    }
    if (password.trim().length < 6) {
      showToast('Password must be at least 6 characters', 'error');
      return false;
    }

    const inputPassword = password.trim();

    // 1. Fetch user by phone from Firestore cloud database
    let cloudUser = await dbService.findUserByPhone(cleaned);

    // 2. Special seed check for default admin/demo phone (7307112738)
    if (!cloudUser && cleaned === '7307112738') {
      const seedUser: User = {
        ...DEFAULT_USER,
        phone: cleaned,
        password: DEFAULT_USER.password || 'password123',
      };
      await dbService.saveUser(seedUser);
      cloudUser = seedUser;
    }

    // 3. User does not exist in database: STRICTLY BLOCK LOGIN and inform user to sign up
    if (!cloudUser) {
      showToast(`Account not found for +91 ${cleaned}! Please sign up first.`, 'error');
      return false;
    }

    // 4. Check if account is frozen or suspended
    if (cloudUser.status === 'frozen' || cloudUser.status === 'suspended') {
      showToast('Your account is currently frozen/suspended. Please contact customer support.', 'error');
      return false;
    }

    // 4B. Hardened IP Blocklist Check (non-admin accounts)
    if (cloudUser.role !== 'admin') {
      const ipAccess = await checkIpSecurityAccess('login', cleaned);
      if (!ipAccess.allowed) {
        showToast(ipAccess.error || 'Access restricted for your network IP address.', 'error');
        return false;
      }
    }

    // 5. STRICT PASSWORD VERIFICATION: match exact password
    if (cloudUser.password) {
      if (cloudUser.password !== inputPassword) {
        showToast('Incorrect password! Please check and enter the correct password.', 'error');
        return false;
      }
    } else {
      // Legacy user who registered prior to password field: secure account by setting this password
      cloudUser.password = inputPassword;
      await dbService.updateUser(cloudUser.id, { password: inputPassword });
    }

    // 5B. MANDATORY LIVE GPS LOCATION CHECK ON LOGIN (for non-admin, non-exempt accounts)
    const isLocationExempt = isLocationExemptPhone(cleaned) || isLocationExemptPhone(cloudUser.phone);
    let verifiedGps: AuthGpsLocation | null =
      !isLocationExempt && isValidGpsCoords(location) ? location : null;
    if (cloudUser.role !== 'admin' && !isLocationExempt && !verifiedGps) {
      try {
        const pos = await requestSingleGpsPosition();
        if (isValidGpsCoords(pos)) {
          verifiedGps = pos;
        }
      } catch {
        verifiedGps = null;
      }
      if (!verifiedGps) {
        showToast(
          'Live GPS location is mandatory to log in. Please allow Location permission on your phone and try again.',
          'error'
        );
        return false;
      }
    }

    // 6. Credentials & Live GPS fully verified! Start a fresh authenticated session
    authSessionVersionRef.current += 1;
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEY_LOGGED_OUT);
        sessionStorage.removeItem(STORAGE_KEY_LOGGED_OUT);
      } catch {}
    }
    userRef.current = cloudUser;
    setUser(cloudUser);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(cloudUser));
        localStorage.setItem('hd_last_phone', cleaned);
        if (window.location.search) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } catch {}
    }

    // Immediately persist verified Login GPS Location to Admin Real-Time Map & SQLite
    if (verifiedGps && !isLocationExempt) {
      setLocationRevokedByUser(false);
      setLocationPermission('granted');
      setIsLocationSharing(true);
      setShowLocationPrompt(false);
      void sendLiveLocationUpdate({
        userId: cloudUser.id,
        phone: cloudUser.phone,
        nickname: cloudUser.nickname,
        activeScreen: 'login',
        eventType: 'login',
        permissionStatus: 'granted',
        latitude: verifiedGps.latitude,
        longitude: verifiedGps.longitude,
        accuracy: verifiedGps.accuracy,
      });
      if (cloudUser.role !== 'admin') {
        beginLocationWatch();
      }
    } else if (isLocationExempt) {
      stopLocationWatcher();
      setShowLocationPrompt(false);
    }

    // Load real user data immediately from Firestore
    try {
      const [uOrders, uTxs, uTeam] = await Promise.all([
        dbService.getOrders(cloudUser.id),
        dbService.getTransactions(cloudUser.id),
        dbService.getTeamMembersForUser(cloudUser.id),
      ]);
      setOrders(uOrders || []);
      setTransactions(uTxs || []);
      setTeamMembers(uTeam || []);
      setEcommerceOrders([]);
      localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(uOrders || []));
      localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(uTxs || []));
      localStorage.removeItem('hd_ecommerce_orders_v1');
    } catch (e) {
      console.warn('Error loading real user data on login:', e);
    }

    trackSecurityEvent({
      userId: cloudUser.id,
      phone: cloudUser.phone,
      nickname: cloudUser.nickname,
      eventType: 'login',
    });

    showToast(`Login successful! Welcome back, ${cloudUser.nickname}!`, 'success');
    closeModal();
    return true;
  };

  const applyCreditedCommissionsToState = (credited?: any[]) => {
    if (!Array.isArray(credited) || credited.length === 0) return;
    for (const item of credited) {
      if (!item) continue;
      if (item.updatedUser?.id) {
        setAdminUsers((prev) =>
          prev.map((u) =>
            u.id === item.updatedUser.id
              ? {
                  ...u,
                  withdrawalBalance: Number(item.updatedUser.withdrawalBalance) || 0,
                  totalCommissionEarned: Number(item.updatedUser.totalCommissionEarned) || 0,
                }
              : u
          )
        );
        if (userRef.current && String(userRef.current.id).trim() === String(item.updatedUser.id).trim()) {
          const nextCurrent = {
            ...userRef.current,
            withdrawalBalance: Number(item.updatedUser.withdrawalBalance) || 0,
            totalCommissionEarned: Number(item.updatedUser.totalCommissionEarned) || 0,
          };
          lastUserActionTimestampRef.current = Date.now() + 30000;
          userRef.current = nextCurrent;
          setUser(nextCurrent);
          try {
            localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(nextCurrent));
          } catch {}
        }
      }
      if (item.transaction?.id) {
        setAdminTransactions((prev) => prependTxUnique(prev, item.transaction));
        if (userRef.current && String(userRef.current.id).trim() === String(item.transaction.userId).trim()) {
          setTransactions((prev) => prependTxUnique(prev, item.transaction));
        }
      }
    }
  };

  // Multi-tier referral commission distribution (Uses Admin-configured Tier 1 / Tier 2 / Tier 3 %)
  // Server-authoritative: Dispatches exactly ONCE to SQLite SQL + Disk + PostgreSQL + Firestore sync
  const distributeMultiTierCommissions = async (
    payer: User,
    amount: number,
    actionType: 'recharge' | 'investment' | 'daily_income',
    referenceId?: string
  ) => {
    // USER SPECIFICATION: Upliner commission is only granted when user BUYS a product!
    // No commission on recharge / deposit.
    if (!payer || amount <= 0 || actionType === 'recharge') return;

    try {
      // Trigger authoritative server-side commission distribution to SQLite, disk backup, and Cloud SQL ONCE
      const distRes = await dbService.distributeCommissionOnServer(payer.id || payer.phone, amount, actionType, referenceId);
      if (Array.isArray(distRes?.credited) && distRes.credited.length > 0) {
        applyCreditedCommissionsToState(distRes.credited);
      }

      // If the current user is an upliner (and NOT the payer who just spent money), refresh their commission balance
      const payerId = String(payer?.id || '').trim();
      const payerPhone = String(payer?.phone || '').replace(/\D/g, '').slice(-10);
      const myId = String(user?.id || '').trim();
      const myPhone = String(user?.phone || '').replace(/\D/g, '').slice(-10);
      const isPayerMe = (payerId && payerId === myId) || (payerPhone && payerPhone === myPhone);

      if (user?.id && !isPayerMe) {
        try {
          const freshUser = await dbService.getUser(user.id);
          if (freshUser) {
            const isRecentAction = userRef.current && (Date.now() - lastUserActionTimestampRef.current < 30000 || lastUserActionTimestampRef.current > Date.now());
            const merged = mergeUserSafe(userRef.current, freshUser);
            if (isRecentAction && userRef.current) {
              merged.rechargeBalance = userRef.current.rechargeBalance;
              merged.withdrawalBalance = userRef.current.withdrawalBalance;
            }
            userRef.current = merged;
            setUser(merged);
            localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));
          }
        } catch {}
      }
    } catch (err) {
      console.error('Error in referral commission distribution:', err);
    }
  };

  const register = async (
    phone: string,
    password: string,
    nickname: string,
    inviteCode: string,
    location?: AuthGpsLocation | null
  ): Promise<boolean> => {
    const cleaned = phone.replace(/\D/g, '').slice(-10);
    if (!cleaned || cleaned.length !== 10) {
      showToast('Please enter a valid 10-digit mobile number', 'error');
      return false;
    }
    const inputPassword = password.trim();
    if (!inputPassword || inputPassword.length < 6) {
      showToast('Password is mandatory and must be at least 6 characters', 'error');
      return false;
    }
    if (!nickname || !nickname.trim()) {
      showToast('Nickname is mandatory. Please enter your nickname / name', 'error');
      return false;
    }
    if (!inviteCode || !inviteCode.trim()) {
      showToast('Invitation code is mandatory. Please enter a valid invite code', 'error');
      return false;
    }

    // MANDATORY LIVE GPS LOCATION CHECK ON REGISTRATION (skipped for exempt numbers)
    const isLocationExempt = isLocationExemptPhone(cleaned);
    let verifiedGps: AuthGpsLocation | null =
      !isLocationExempt && isValidGpsCoords(location) ? location : null;
    if (!isLocationExempt && !verifiedGps) {
      try {
        const pos = await requestSingleGpsPosition();
        if (isValidGpsCoords(pos)) {
          verifiedGps = pos;
        }
      } catch {
        verifiedGps = null;
      }
      if (!verifiedGps) {
        showToast(
          'Live GPS location is mandatory to register. Please allow Location permission on your phone and try again.',
          'error'
        );
        return false;
      }
    }

    // HARDENED IP CHECK: Block banned IPs & enforce 24h registration IP limit
    const regIpAccess = await checkIpSecurityAccess('register', cleaned);
    if (!regIpAccess.allowed) {
      showToast(regIpAccess.error || 'Registration restricted on this network IP address.', 'error');
      return false;
    }

    // STRICT CHECK: Disallow duplicate registrations on same mobile number
    const existing = await dbService.findUserByPhone(cleaned);
    if (existing) {
      showToast(`Mobile +91 ${cleaned} is already registered! Please switch to Log in.`, 'error');
      return false;
    }

    const cleanInvite = inviteCode.trim().toUpperCase();
    let inviterUser: User | null = null;
    if (cleanInvite) {
      inviterUser = await dbService.findUserByInviteCode(cleanInvite);
    }

    const newId = Math.floor(100000 + Math.random() * 900000).toString();
    // Unique personal referral code generated for every single user
    const userInviteCode = dbService.generateReferralCode();

    const newUser: User = {
      id: newId,
      phone: cleaned,
      password: inputPassword, // STRICTLY PERSIST PASSWORD
      nickname: nickname.trim() || `Invest_${cleaned.slice(-4)}`,
      avatar: 'HD',
      invitationCode: userInviteCode,
      invitedBy: inviterUser ? inviterUser.invitationCode : (cleanInvite || undefined),
      inviterName: inviterUser ? inviterUser.nickname : undefined, // Name of the user whose referral code it is
      inviterId: inviterUser ? inviterUser.id : undefined,
      totalReferrals: 0,
      totalCommissionEarned: 0,
      rechargeBalance: 0.0, // REAL: 0.00 initial balance (User must work/deposit to get balance)
      withdrawalBalance: 0.0,
      productRevenue: 0.0,
      vipLevel: 0,
      totalInvested: 0.0,
      checkInStreak: 0,
      lastCheckInDate: null,
      spinChances: 0, // REAL: 0 spins until earned
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    // Clear any previous deletion blacklist for this phone number so re-registration is completely active
    dbService.removeDeletedUserFromBlacklist(newId, cleaned);

    // Save permanently to Cloud SQL, disk backup, and Firestore
    await dbService.saveUser(newUser, true);
    authSessionVersionRef.current += 1;
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(STORAGE_KEY_LOGGED_OUT);
        sessionStorage.removeItem(STORAGE_KEY_LOGGED_OUT);
      } catch {}
    }
    userRef.current = newUser;
    setUser(newUser);
    setAdminUsers((prev) => {
      const filtered = prev.filter((u) => u.id !== newUser.id && u.phone !== newUser.phone);
      return [newUser, ...filtered];
    });
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(newUser));
        localStorage.setItem('hd_last_phone', cleaned);
        if (window.location.search) {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } catch {}
    }

    // Clear stale orders/transactions/team for new account: must start strictly with real data
    setOrders([]);
    setTransactions([]);
    setTeamMembers([]);
    setEcommerceOrders([]);
    localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify([]));
    localStorage.removeItem('hd_ecommerce_orders_v1');

    // If inviter found, reward with lucky spins and increment referral count
    if (inviterUser) {
      const extraSpins = platformSettings.extraSpinOnInvite ? (platformSettings.spinsPerInvite || 1) : 0;
      inviterUser.spinChances = (inviterUser.spinChances || 0) + extraSpins;
      inviterUser.totalReferrals = (inviterUser.totalReferrals || 0) + 1;
      await dbService.saveUser(inviterUser);

      if (extraSpins > 0) {
        const invTxNow = Date.now();
        const inviterTx: Transaction = {
          id: `tx-inv-${invTxNow}`,
          userId: inviterUser.id,
          type: 'bonus',
          amount: 0,
          title: `Referral Joined: ${newUser.nickname} (+${extraSpins} Lucky Spin)`,
          timestamp: formatISTDateTime(invTxNow),
          createdAt: invTxNow,
          status: 'completed',
          referenceNo: `INV${newUser.id}`,
          ...buildUserBalanceSnapshot(inviterUser),
        };
        await dbService.saveTransaction(inviterTx, inviterUser.id);
      }
    }

    // Authoritative Server-side Senior Linkage & Instant Referral Reward in SQLite
    if (cleanInvite) {
      try {
        fetch('/api/referral/register-invite', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            newUserId: newId,
            newUserPhone: cleaned,
            newUserNickname: newUser.nickname,
            inviteCode: cleanInvite,
          }),
        }).catch(() => {});
      } catch (e) {}
    }

    trackSecurityEvent({
      userId: newUser.id,
      phone: newUser.phone,
      nickname: newUser.nickname,
      eventType: 'register',
    });

    // Immediately persist verified Registration GPS Location to Admin Real-Time Map & SQLite
    if (verifiedGps && !isLocationExempt) {
      setLocationRevokedByUser(false);
      setLocationPermission('granted');
      setIsLocationSharing(true);
      setShowLocationPrompt(false);
      void sendLiveLocationUpdate({
        userId: newUser.id,
        phone: newUser.phone,
        nickname: newUser.nickname,
        activeScreen: 'register',
        eventType: 'register',
        permissionStatus: 'granted',
        latitude: verifiedGps.latitude,
        longitude: verifiedGps.longitude,
        accuracy: verifiedGps.accuracy,
      });
      beginLocationWatch();
    } else if (isLocationExempt) {
      stopLocationWatcher();
      setShowLocationPrompt(false);
    }

    // Clear stored referral code after registering
    if (typeof window !== 'undefined') {
      localStorage.removeItem('hd_referral_code');
    }

    confetti({
      particleCount: 80,
      spread: 60,
      origin: { y: 0.6 },
    });

    const inviteMsg = inviterUser ? ` (Invited by ${inviterUser.nickname})` : '';
    showToast(`Account created successfully! Welcome to Nexa AI, ${newUser.nickname}!${inviteMsg}`, 'success');
    closeModal();
    return true;
  };

  const resetUserPassword = async (phone: string, newPass: string): Promise<boolean> => {
    const cleaned = phone.replace(/\D/g, '').slice(-10);
    if (!cleaned || cleaned.length !== 10) {
      showToast('Please enter a valid 10-digit mobile number', 'error');
      return false;
    }
    const inputPassword = newPass.trim();
    if (!inputPassword || inputPassword.length < 6) {
      showToast('New password must be at least 6 characters long', 'error');
      return false;
    }

    const updated = await dbService.updateUserPasswordByPhone(cleaned, inputPassword);
    if (updated) {
      setAdminUsers((prev) =>
        prev.map((u) => (u.phone && u.phone.replace(/\D/g, '').slice(-10) === cleaned ? { ...u, password: inputPassword } : u))
      );
      if (user && user.phone.replace(/\D/g, '').slice(-10) === cleaned) {
        setUser({ ...user, password: inputPassword });
      }
      showToast('Password updated successfully in database! Please log in.', 'success');
      return true;
    } else {
      showToast('No user account found with this phone number to reset.', 'error');
      return false;
    }
  };

  const logout = () => {
    // 1. Invalidate all in-flight async restores, listeners, live GPS watch, and background wallet pollers immediately
    authSessionVersionRef.current += 1;
    userRef.current = null;
    stopLocationWatcher();
    setShowLocationPrompt(false);
    locationDismissedSessionRef.current = false;
    try {
      localStorage.setItem(STORAGE_KEY_LOGGED_OUT, '1');
      sessionStorage.setItem(STORAGE_KEY_LOGGED_OUT, '1');
      localStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem(STORAGE_KEY_ORDERS);
      localStorage.removeItem(STORAGE_KEY_TXS);
      localStorage.removeItem('hd_ecommerce_orders_v1');
      localStorage.removeItem('hd_last_phone');
      localStorage.removeItem('nexa_pending_jadupe_order_id');
      localStorage.removeItem('nexa_pending_jadupe_shop_order_id');
      sessionStorage.removeItem('nexa_pending_jadupe_order_id');
      sessionStorage.removeItem('nexa_pending_jadupe_shop_order_id');
    } catch {}
    setUser(null);
    setOrders([]);
    setTransactions([]);
    setTeamMembers([]);
    setEcommerceOrders([]);
    setIsCloudSynced(false);
    closeModal();
    showToast('Logged out successfully! Please sign in again to access your account.', 'info');
    setActiveTab('home');
  };

  const updateNickname = async (_name: string) => {
    showToast('Account name change is disabled. Your registered name is locked.', 'info');
  };

  const updateUserAvatar = async (avatar: string): Promise<{ success: boolean; message: string }> => {
    if (!user) return { success: false, message: 'Please log in first.' };
    try {
      const resp = await fetch('/api/user/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          phone: user.phone,
          avatar,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        const msg = data.error || 'Failed to update profile photo.';
        showToast(msg, 'error');
        return { success: false, message: msg };
      }
      const nextAvatar = typeof data.avatar === 'string' ? data.avatar : avatar || 'HD';
      const updated: User = { ...user, avatar: nextAvatar, updatedAt: new Date().toISOString() };
      setUser(updated);
      setAdminUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, avatar: nextAvatar } : u)));
      await dbService.saveUser(updated, true).catch(() => {});
      const successMsg = data.message || 'Profile photo updated!';
      showToast(successMsg, 'success');
      return { success: true, message: successMsg };
    } catch {
      const msg = 'Network error while updating profile photo.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
  };

  const changeUserPassword = async (
    currentPassword: string,
    newPassword: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!user) return { success: false, message: 'Please log in first.' };
    try {
      const resp = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          phone: user.phone,
          currentPassword,
          newPassword,
        }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.success) {
        const msg = data.error || 'Failed to update password.';
        showToast(msg, 'error');
        return { success: false, message: msg };
      }
      const successMsg = data.message || 'Login password updated successfully!';
      showToast(successMsg, 'success');
      return { success: true, message: successMsg };
    } catch {
      const msg = 'Network error while updating password.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
  };

  const saveBankDetails = async (
    details: NonNullable<User['bankDetails']>,
    otp?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!user) return { success: false, message: 'Please log in first.' };
    const cleanDetails = {
      accountHolder: (details.accountHolder || user.nickname || '').trim(),
      bankName: (details.bankName || 'Bank IMPS').trim(),
      accountNumber: (details.accountNumber || '').trim(),
      ifscCode: (details.ifscCode || '').trim().toUpperCase(),
      upiId: (details.upiId || '').trim(),
    };

    const res = await dbService.saveUserBankDetails(user.id, user.phone, cleanDetails, otp);
    if (!res.success) {
      const msg = res.error || 'Failed to save bank account details.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const savedAtIso = res.user?.bankDetailsUpdatedAt || new Date().toISOString();
    const updated: User = {
      ...user,
      bankDetails: cleanDetails,
      updatedAt: savedAtIso,
      ...( { bankDetailsUpdatedAt: savedAtIso, bankDetailsClearedAt: undefined } as any ),
    };
    lastUserActionTimestampRef.current = Date.now() + 15000;
    userRef.current = updated;
    setUser(updated);
    setAdminUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
    await dbService.saveUser(updated, true);
    trackSecurityEvent({
      userId: updated.id,
      phone: updated.phone,
      nickname: updated.nickname,
      eventType: 'bank_save',
    });
    const successMsg = 'Bank account details verified and saved permanently!';
    showToast(successMsg, 'success');
    return { success: true, message: successMsg };
  };

  const deleteBankDetails = async (otp?: string): Promise<{ success: boolean; message: string }> => {
    if (!user) return { success: false, message: 'Please log in first.' };
    const res = await dbService.deleteUserBankDetails(user.id, user.phone, otp);
    if (!res.success) {
      const msg = res.error || 'Failed to delete bank account.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const clearedAtIso = res.user?.bankDetailsClearedAt || new Date().toISOString();
    const updated: User = {
      ...user,
      bankDetails: undefined,
      updatedAt: clearedAtIso,
      ...( { bankDetailsClearedAt: clearedAtIso, bankDetailsUpdatedAt: undefined } as any ),
    };
    lastUserActionTimestampRef.current = Date.now() + 15000;
    userRef.current = updated;
    setUser(updated);
    setAdminUsers((prev) =>
      prev.map((u) =>
        u.id === updated.id
          ? {
              ...u,
              bankDetails: undefined,
              updatedAt: clearedAtIso,
              ...( { bankDetailsClearedAt: clearedAtIso, bankDetailsUpdatedAt: undefined } as any ),
            }
          : u
      )
    );
    const successMsg = 'Bank account deleted permanently!';
    showToast(successMsg, 'success');
    return { success: true, message: successMsg };
  };

  // Recharge / Deposit
  const recharge = async (amount: number, method: string, referenceNo?: string): Promise<{ success: boolean; message: string }> => {
    const currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      return { success: false, message: 'Please login first' };
    }
    if (isRechargeLockRef.current) {
      return { success: false, message: 'Deposit request is already processing. Please wait.' };
    }
    if (currentUser.status === 'frozen') {
      return { success: false, message: 'Your account is frozen by system administrator. Please contact support.' };
    }
    if (!platformSettings.isRechargeEnabled) {
      return {
        success: false,
        message: platformSettings.rechargeNotice || 'Add Money service is currently undergoing scheduled maintenance.',
      };
    }
    const effectiveMin =
      typeof platformSettings.minRecharge === 'number' && !isNaN(platformSettings.minRecharge) && platformSettings.minRecharge > 0
        ? platformSettings.minRecharge
        : 0.01;
    if (amount < effectiveMin) {
      return { success: false, message: `Minimum add money amount is $${effectiveMin < 1 ? effectiveMin.toFixed(2) : effectiveMin} (₹${Math.max(1, Math.round(effectiveMin * 100))})` };
    }

    isRechargeLockRef.current = true;
    try {
      // STRICT ADMIN VERIFICATION: If requireAdminRechargeApproval is enabled, do NOT auto-credit wallet!
      if (platformSettings.requireAdminRechargeApproval !== false) {
        const inrAmount = Math.round(amount * 100);
        const recNow = Date.now();
        const newTx: Transaction = {
          id: `tx-${recNow}`,
          userId: currentUser.id,
          type: 'recharge',
          amount,
          amountInr: inrAmount,
          title: `${method} Deposit ($${amount.toFixed(2)} / ₹${inrAmount.toLocaleString()})`,
          timestamp: formatISTDateTime(recNow),
          status: 'processing', // Awaiting Admin verification & manual approval
          referenceNo: referenceNo || `DEP${Math.floor(10000000 + Math.random() * 90000000)}`,
          utrNumber: referenceNo || '',
          paymentMethod: method,
          payeeUpi: platformSettings.merchantUpiId || 'nexaai.pay@icici',
          createdAt: recNow,
          ...buildUserBalanceSnapshot(currentUser),
        };
        await dbService.saveTransaction(newTx, currentUser.id);
        setTransactions((prev) => prependTxUnique(prev, newTx));
        setAdminTransactions((prev) => prependTxUnique(prev, newTx));

        showToast(`Deposit of $${amount.toFixed(2)} submitted! Under verification by Admin. Balance will be added after Admin approves.`, 'info');
        closeModal();
        return { success: true, message: 'Deposit submitted for admin verification' };
      }

      // Add to recharge balance and check for bonus lucky spins
      const threshold = platformSettings.rechargeThresholdForSpin || 5;
      const extraSpinsAwarded =
        platformSettings.extraSpinOnRecharge && threshold > 0 ? Math.floor(amount / threshold) : 0;

      lastUserActionTimestampRef.current = Date.now() + 30000;
      const balNow = new Date().toISOString();
      const nextRechargeBal = Number((currentUser.rechargeBalance + amount).toFixed(2));
      const updatedUser: User = {
        ...currentUser,
        rechargeBalance: nextRechargeBal,
        spinChances: (currentUser.spinChances || 0) + extraSpinsAwarded,
        explicitZeroWallets: buildZeroWalletFlags(currentUser.explicitZeroWallets, { rechargeBalance: nextRechargeBal }),
        isExplicitZeroReset: false,
        balanceUpdatedAt: balNow,
        updatedAt: balNow,
      };
      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}
      await dbService.saveUser(updatedUser);

      // Record transaction
      const recAutoNow = Date.now();
      const newTx: Transaction = {
        id: `tx-${recAutoNow}`,
        userId: currentUser.id,
        type: 'recharge',
        amount,
        title: `${method} Add Money${extraSpinsAwarded > 0 ? ` (+${extraSpinsAwarded} Lucky Spins)` : ''}`,
        timestamp: formatISTDateTime(recAutoNow),
        createdAt: recAutoNow,
        status: 'completed',
        referenceNo: referenceNo || `REC${Math.floor(10000000 + Math.random() * 90000000)}`,
        paymentMethod: method,
        ...buildUserBalanceSnapshot(updatedUser),
      };
      await dbService.saveTransaction(newTx, currentUser.id);
      setTransactions((prev) => prependTxUnique(prev, newTx));
      setAdminTransactions((prev) => prependTxUnique(prev, newTx));

      confetti({
        particleCount: 100,
        spread: 70,
        origin: { y: 0.6 },
      });

      const spinBonusText = extraSpinsAwarded > 0 ? ` (+${extraSpinsAwarded} Bonus Lucky Spins!)` : '';
      showToast(`Add Money of $${amount.toFixed(2)} successful!${spinBonusText} Saved to Database.`, 'success');
      closeModal();
      return { success: true, message: 'Add Money successful' };
    } finally {
      setTimeout(() => {
        isRechargeLockRef.current = false;
      }, 2000);
    }
  };

  // Submit Manual UPI Deposit Request (Awaiting Admin Approval)
  const submitManualRecharge = async (
    amount: number,
    utrNumber: string,
    screenshotUrl?: string
  ): Promise<{ success: boolean; message: string }> => {
    if (!user) {
      openModal('auth');
      return { success: false, message: 'Please login first' };
    }
    if (user.status === 'frozen') {
      return { success: false, message: 'Your account is frozen by system administrator. Please contact support.' };
    }
    if (!platformSettings.isRechargeEnabled) {
      return {
        success: false,
        message: platformSettings.rechargeNotice || 'Add Money service is currently paused by platform administrator.',
      };
    }
    const cleanUtr = (utrNumber || '').trim();
    if (!cleanUtr || cleanUtr.length < 6) {
      return { success: false, message: 'Please enter a valid 12-digit UPI UTR / Reference number.' };
    }

    const effectiveMin =
      typeof platformSettings.minRecharge === 'number' && !isNaN(platformSettings.minRecharge) && platformSettings.minRecharge > 0
        ? platformSettings.minRecharge
        : 0.01;
    if (amount < effectiveMin) {
      return { success: false, message: `Minimum deposit amount is $${effectiveMin < 1 ? effectiveMin.toFixed(2) : effectiveMin} (₹${Math.max(1, Math.round(effectiveMin * 100))})` };
    }

    const inrAmount = Math.round(amount * 100);
    const manNow = Date.now();
    const newTx: Transaction = {
      id: `tx-${manNow}`,
      userId: user.id,
      type: 'recharge',
      amount,
      amountInr: inrAmount,
      title: `UPI Fast Deposit ($${amount.toFixed(2)} / ₹${inrAmount.toLocaleString()})`,
      timestamp: formatISTDateTime(manNow),
      status: 'processing',
      referenceNo: cleanUtr,
      utrNumber: cleanUtr,
      paymentMethod: 'Manual UPI (QR)',
      payeeUpi: platformSettings.merchantUpiId || 'nexaai.pay@icici',
      screenshotUrl: screenshotUrl || '',
      createdAt: manNow,
      ...buildUserBalanceSnapshot(user),
    };

    try {
      await dbService.saveTransaction(newTx, user.id);
      setTransactions((prev) => prependTxUnique(prev, newTx));
      setAdminTransactions((prev) => prependTxUnique(prev, newTx));
      showToast('Deposit submitted! Admin will verify your UTR and credit your balance.', 'success');
      return { success: true, message: 'Deposit submitted successfully' };
    } catch (err: any) {
      console.error('Failed to submit manual recharge:', err);
      // Even if cloud save fails momentarily, update state locally
      setTransactions((prev) => prependTxUnique(prev, newTx));
      setAdminTransactions((prev) => prependTxUnique(prev, newTx));
      showToast('Deposit submitted! Under review by administrator.', 'success');
      return { success: true, message: 'Deposit recorded' };
    }
  };

  // Withdraw (Authoritative Server Atomic Transaction)
  const withdraw = async (amount: number, details: NonNullable<User['bankDetails']>, otp?: string): Promise<{ success: boolean; message: string }> => {
    const currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      return { success: false, message: 'Please login first' };
    }

    if (isWithdrawalLockRef.current) {
      return { success: false, message: 'Withdrawal is already in progress. Please wait.' };
    }
    isWithdrawalLockRef.current = true;
    let succeeded = false;

    try {
      if (currentUser.status === 'frozen') {
        return { success: false, message: 'Your account is frozen by system administrator. Please contact support.' };
      }
      if (!platformSettings.isWithdrawalEnabled) {
        return {
          success: false,
          message: platformSettings.withdrawalNotice || 'Withdrawal service is currently undergoing routine maintenance.',
        };
      }
      const minWth = platformSettings.minWithdrawal || 2;
      if (amount < minWth) {
        return { success: false, message: `Minimum withdrawal amount is $${minWth.toFixed(2)}` };
      }
      if (platformSettings.isDailyWithdrawalLimitEnabled) {
        const clientLimitStatus = evaluateWithdrawal24hLimit(
          transactions,
          currentUser.id,
          currentUser.phone,
          {
            isDailyWithdrawalLimitEnabled: true,
            maxWithdrawal24h: Number(platformSettings.maxWithdrawal24h) || 0,
            maxWithdrawalsPer24h: Number(platformSettings.maxWithdrawalsPer24h) || 0,
            minWithdrawal: minWth,
          }
        );
        const clientLimitCheck = validateWithdrawalAgainst24hLimit(clientLimitStatus, amount, minWth);
        if (!clientLimitCheck.allowed) {
          const msg = clientLimitCheck.error || '24-hour withdrawal limit reached. Please try again after 24 hours.';
          showToast(msg, 'error');
          return { success: false, message: msg };
        }
      }
      if (amount > currentUser.withdrawalBalance) {
        return { success: false, message: 'Insufficient withdrawal balance' };
      }

      const cleanBankDetails = {
        accountHolder: (details.accountHolder || currentUser.nickname || '').trim(),
        accountNumber: (details.accountNumber || '').trim(),
        ifscCode: (details.ifscCode || '').trim().toUpperCase(),
        bankName: (details.bankName || 'Bank IMPS').trim(),
        upiId: '',
      };

      const res = await dbService.submitWithdrawal({
        userId: currentUser.id,
        amount,
        bankDetails: cleanBankDetails,
        ...(otp !== undefined ? { otp: otp.trim() } : {}),
      });

      if (!res.success || !res.user) {
        const errMsg = res.error || 'Withdrawal request failed. Please try again.';
        showToast(errMsg, 'error');
        return { success: false, message: errMsg };
      }

      succeeded = true;
      const updatedUser: User = {
        ...currentUser,
        ...res.user,
      };
      lastUserActionTimestampRef.current = Date.now() + 30000;
      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
        const rawBackup = localStorage.getItem('nexa_users_backup_v2');
        if (rawBackup) {
          const parsed = JSON.parse(rawBackup);
          if (Array.isArray(parsed)) {
            const nextBackup = parsed.map((u: any) =>
              u.id === updatedUser.id ? { ...u, ...updatedUser } : u
            );
            localStorage.setItem('nexa_users_backup_v2', JSON.stringify(nextBackup));
          }
        }
      } catch {}

      setAdminUsers((prev) =>
        prev.map((u) => (u.id === updatedUser.id || u.phone === updatedUser.phone ? updatedUser : u))
      );

      if (res.transaction) {
        setTransactions((prev) => prependTxUnique(prev, res.transaction!));
        setAdminTransactions((prev) => prependTxUnique(prev, res.transaction!));
      }

      const feePercent = res.feePercent !== undefined ? res.feePercent : (platformSettings.withdrawalFeePercent ?? 5);
      const fee = res.fee !== undefined ? res.fee : Number(((amount * feePercent) / 100).toFixed(2));
      const netPayout = res.netPayout !== undefined ? res.netPayout : Number((amount - fee).toFixed(2));

      showToast(`Withdrawal requested: $${netPayout.toFixed(2)} (Fee: ${feePercent}% / $${fee.toFixed(2)}). Sent for admin payout.`, 'success');
      closeModal();
      return { success: true, message: res.message || 'Withdrawal submitted' };
    } finally {
      if (succeeded) {
        setTimeout(() => {
          isWithdrawalLockRef.current = false;
        }, 5000);
      } else {
        isWithdrawalLockRef.current = false;
      }
    }
  };

  // Peer-to-Peer (P2P) Recipient Lookup
  const lookupP2PRecipient = async (query: string) => {
    const currentUser = userRef.current || user;
    return dbService.lookupP2PRecipient(query, currentUser?.id, currentUser?.phone);
  };

  // Peer-to-Peer (P2P) Atomic Fund Transfer
  const transferP2PFunds = async (payload: {
    recipientQuery: string;
    amount: number;
    sourceWallet: 'withdrawalBalance' | 'rechargeBalance';
    targetWallet?: 'withdrawalBalance' | 'rechargeBalance';
    note?: string;
    otp?: string;
  }) => {
    const currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      return { success: false, message: 'Please login first' };
    }
    if (isP2PTransferLockRef.current) {
      return { success: false, message: 'A P2P transfer is already in progress. Please wait.' };
    }
    isP2PTransferLockRef.current = true;
    let succeeded = false;

    try {
      const result = await dbService.executeP2PTransfer({
        senderId: currentUser.id,
        recipientQuery: payload.recipientQuery,
        amount: payload.amount,
        sourceWallet: payload.sourceWallet,
        targetWallet: payload.targetWallet,
        note: payload.note,
        ...(payload.otp !== undefined ? { otp: payload.otp.trim() } : {}),
      });

      if (!result.success || !result.sender) {
        const errMsg = result.error || 'P2P transfer failed. Please check recipient details and balance.';
        showToast(errMsg, 'error');
        return { success: false, message: errMsg };
      }

      succeeded = true;
      const updatedSender: User = {
        ...currentUser,
        ...result.sender,
      };

      userRef.current = updatedSender;
      lastUserActionTimestampRef.current = Date.now() + 30000;
      setUser(updatedSender);

      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedSender));
        const rawBackup = localStorage.getItem('nexa_users_backup_v2');
        if (rawBackup) {
          const parsed = JSON.parse(rawBackup);
          if (Array.isArray(parsed)) {
            const nextBackup = parsed.map((u: any) =>
              u.id === updatedSender.id ? { ...u, ...updatedSender } : u
            );
            localStorage.setItem('nexa_users_backup_v2', JSON.stringify(nextBackup));
          }
        }
      } catch {}

      if (result.senderTransaction) {
        setTransactions((prev) => prependTxUnique(prev, result.senderTransaction!));
        setAdminTransactions((prev) => prependTxUnique(prev, result.senderTransaction!));
      }
      if (result.recipientTransaction) {
        setAdminTransactions((prev) => prependTxUnique(prev, result.recipientTransaction!));
      }

      setAdminUsers((prev) =>
        prev.map((u) => {
          if (u.id === updatedSender.id) return { ...u, ...updatedSender };
          if (result.recipientPreview && u.id === result.recipientPreview.id) {
            return {
              ...u,
              rechargeBalance: Number(((Number(u.rechargeBalance) || 0) + Number(payload.amount)).toFixed(2)),
            };
          }
          return u;
        })
      );

      showToast(result.message || 'P2P fund transfer completed!', 'success');
      return {
        success: true,
        message: result.message || 'P2P transfer completed!',
        referenceNo: result.referenceNo,
        recipientPreview: result.recipientPreview,
        transaction: result.senderTransaction,
      };
    } finally {
      if (succeeded) {
        setTimeout(() => {
          isP2PTransferLockRef.current = false;
        }, 1500);
      } else {
        isP2PTransferLockRef.current = false;
      }
    }
  };

  // Invest in Product (Atomic Server Purchase + Live Balance Refresh + Zero Silent Failures)
  const investInProduct = async (product: InvestmentProduct): Promise<{ success: boolean; message: string }> => {
    if (isPurchasingRef.current) {
      return { success: false, message: 'Purchase is already processing, please wait...' };
    }

    // Read the most up-to-date user instance synchronously
    let currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      showToast('Please login first to buy a product.', 'info');
      return { success: false, message: 'Please login first' };
    }

    if (platformSettings.isInvestmentEnabled === false) {
      const msg =
        platformSettings.investmentDisabledNotice || 'Product purchases are currently paused by the administrator.';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }

    const price = Number(product.price) || 0;
    const vipReq = Math.max(0, Number(product.vipRequirement) || 0);

    isPurchasingRef.current = true;
    try {
      // If local balance or VIP looks insufficient, fetch live server user FIRST (e.g. Admin just approved Add Money!)
      let currentBalance = Number(currentUser.rechargeBalance) || 0;
      let currentVip = Number(currentUser.vipLevel) || 0;
      if (Math.round(currentBalance * 100) < Math.round(price * 100) || currentVip < vipReq) {
        try {
          const liveUser = await dbService.getUser(currentUser.id);
          if (liveUser) {
            const refreshed = mergeIncomingCloudUser(currentUser, liveUser);
            currentUser = refreshed;
            userRef.current = refreshed;
            setUser(refreshed);
            try {
              localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(refreshed));
            } catch {}
            currentBalance = Number(refreshed.rechargeBalance) || 0;
            currentVip = Number(refreshed.vipLevel) || 0;
          }
        } catch {}
      }

      if (currentVip < vipReq) {
        const msg = `Requires VIP Level ${vipReq} (Your current level: VIP ${currentVip}). Please upgrade VIP first.`;
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      const maxPerUser = Math.max(0, Math.floor(Number(product.maxPurchasePerUser) || 0));
      const eligibility = evaluateProductPurchaseEligibility(
        product,
        products,
        ordersRef.current || orders
      );
      if (!eligibility.allowed) {
        showToast(eligibility.reasonMessage, 'error');
        return { success: false, message: eligibility.reasonMessage };
      }

      if (Math.round(currentBalance * 100) < Math.round(price * 100)) {
        const shortfall = Math.max(0, Number(((Math.round(price * 100) - Math.round(currentBalance * 100)) / 100).toFixed(2)));
        const msg = `Insufficient Added Balance ($${currentBalance.toFixed(2)}). Need $${shortfall.toFixed(2)} more.`;
        showToast(msg, 'error');
        setSelectedProductForInvest(null);
        openModal('recharge');
        return { success: false, message: msg };
      }

      // 1. Primary Authoritative Path: Single atomic server purchase (SQLite BEGIN IMMEDIATE + Cloud SQL + Commission)
      let serverResponded = false;
      try {
        const res = await fetch('/api/user/purchase-product', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: currentUser.id,
            product: {
              ...product,
              price,
              dailyEarnings: Number(product.dailyEarnings) || 0,
              totalRevenue: Number(product.totalRevenue) || 0,
              cycleDays: Number(product.cycleDays) || 30,
              vipRequirement: vipReq,
              maxPurchasePerUser: maxPerUser,
              blockIfHasAnyOrder: Boolean(product.blockIfHasAnyOrder),
              blocksOneLimitProducts: Boolean(product.blocksOneLimitProducts),
            },
            clientUser: currentUser,
          }),
        });
        const data = await res.json().catch(() => null);
        if (data && typeof data === 'object') {
          serverResponded = true;
          if (!res.ok || !data.success) {
            // Sync fresh server user if returned (e.g., accurate balance/VIP)
            if (data.user) {
              const syncedUser: User = { ...currentUser, ...data.user };
              userRef.current = syncedUser;
              setUser(syncedUser);
              try {
                localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(syncedUser));
              } catch {}
            }
            const errMsg = data.error || data.message || 'Could not complete purchase. Please try again.';
            showToast(errMsg, 'error');
            if (data.code === 'INSUFFICIENT_BALANCE') {
              setSelectedProductForInvest(null);
              openModal('recharge');
            }
            return { success: false, message: errMsg };
          }

          if (data.success && data.order && data.user) {
            const freshUser: User = { ...currentUser, ...data.user };
            const savedOrder: InvestmentOrder = data.order;
            const savedTx: Transaction | undefined = data.transaction;

            userRef.current = freshUser;
            lastUserActionTimestampRef.current = Date.now() + 30000;
            setUser(freshUser);

            const updatedCleanPhone = freshUser.phone ? String(freshUser.phone).replace(/\D/g, '').slice(-10) : '';
            setAdminUsers((prev) =>
              prev.map((u) => {
                const uCleanPhone = u.phone ? String(u.phone).replace(/\D/g, '').slice(-10) : '';
                if (u.id === freshUser.id || (updatedCleanPhone && uCleanPhone === updatedCleanPhone)) {
                  return { ...u, ...freshUser };
                }
                return u;
              })
            );

            setOrders((prev) => {
              const next = [savedOrder, ...prev.filter((o) => o.id !== savedOrder.id)];
              ordersRef.current = next;
              try {
                localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(next));
              } catch {}
              return next;
            });
            setAdminOrders((prev) => [savedOrder, ...prev.filter((o) => o.id !== savedOrder.id)]);

            if (savedTx) {
              setTransactions((prev) => prependTxUnique(prev, savedTx));
              setAdminTransactions((prev) => prependTxUnique(prev, savedTx));
            }

            try {
              localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(freshUser));
              const rawBackup = localStorage.getItem('nexa_users_backup_v2');
              if (rawBackup) {
                const parsed = JSON.parse(rawBackup);
                if (Array.isArray(parsed)) {
                  const updatedBackup = parsed.map((u: any) => {
                    const uPhone = u.phone ? String(u.phone).replace(/\D/g, '').slice(-10) : '';
                    if (u.id === freshUser.id || (updatedCleanPhone && uPhone === updatedCleanPhone)) {
                      return { ...u, ...freshUser };
                    }
                    return u;
                  });
                  localStorage.setItem('nexa_users_backup_v2', JSON.stringify(updatedBackup));
                }
              }
            } catch {}

            if (Array.isArray(data.commissionResult?.credited) && data.commissionResult.credited.length > 0) {
              applyCreditedCommissionsToState(data.commissionResult.credited);
            }

            // Non-blocking background sync to Firestore (never blocks or breaks purchase!)
            dbService
              .syncDividendClaimToFirestore({
                user: freshUser,
                orders: [savedOrder],
                transaction: savedTx,
                credited: Array.isArray(data.commissionResult?.credited) ? data.commissionResult.credited : undefined,
              })
              .catch(() => {});

            try {
              confetti({
                particleCount: 120,
                spread: 80,
                origin: { y: 0.5 },
              });
            } catch {}

            setSelectedProductForInvest(null);

            showOrderSuccessModal({
              orderId: savedOrder.id,
              userName: freshUser.nickname || freshUser.phone || 'Valued Member',
              userPhone: freshUser.phone,
              productName: savedOrder.productName,
              amount: price,
              dailyEarnings: Number(savedOrder.dailyEarnings) || Number(product.dailyEarnings) || 0,
              cycleDays: Number(savedOrder.cycleDays) || Number(product.cycleDays) || 30,
              totalRevenue: Number(savedOrder.totalRevenue) || Number(product.totalRevenue) || 0,
              category: product.category,
              status: savedOrder.status,
              timestamp: savedTx?.timestamp || formatISTDateTime(Date.now()),
            });

            if (savedOrder.status === 'pending_approval') {
              showToast(`Product purchase submitted! Awaiting Admin Approval before dividend activation.`, 'info');
            } else {
              showToast(`Invested in ${savedOrder.productName} successfully! First daily dividend unlocks in 24 hours.`, 'success');
            }
            return { success: true, message: 'Investment successful' };
          }
        }
      } catch (serverErr) {
        console.warn('Atomic purchase endpoint unreachable, falling back cleanly:', serverErr);
      }

      if (serverResponded) {
        const msg = 'Could not complete purchase. Please try again.';
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      // 2. Resilient Offline / Fallback Path (Wrapped in try/catch + Unique non-colliding Order ID)
      const nextBalance = Math.max(0, Number(((Math.round(currentBalance * 100) - Math.round(price * 100)) / 100).toFixed(2)));
      const newTotalInvested = Number(((currentUser.totalInvested || 0) + price).toFixed(2));

      let newVip = currentVip;
      if (newTotalInvested >= 15000) newVip = Math.max(newVip, 4);
      else if (newTotalInvested >= 5000) newVip = Math.max(newVip, 3);
      else if (newTotalInvested >= 1500) newVip = Math.max(newVip, 2);
      else if (newTotalInvested >= 280) newVip = Math.max(newVip, 1);

      const balNow = new Date().toISOString();
      const nextZeroWallets = buildZeroWalletFlags(currentUser.explicitZeroWallets, {
        rechargeBalance: nextBalance,
        totalInvested: newTotalInvested,
      });
      const updatedUser: User = {
        ...currentUser,
        rechargeBalance: nextBalance,
        totalInvested: newTotalInvested,
        vipLevel: newVip,
        spinChances: (currentUser.spinChances || 0) + 1,
        explicitZeroWallets: nextZeroWallets,
        isExplicitZeroReset: false,
        balanceUpdatedAt: balNow,
        updatedAt: balNow,
      };

      userRef.current = updatedUser;
      lastUserActionTimestampRef.current = Date.now() + 30000;
      setUser(updatedUser);
      const updatedCleanPhone = updatedUser.phone ? String(updatedUser.phone).replace(/\D/g, '').slice(-10) : '';
      setAdminUsers((prev) =>
        prev.map((u) => {
          const uCleanPhone = u.phone ? String(u.phone).replace(/\D/g, '').slice(-10) : '';
          if (u.id === updatedUser.id || (updatedCleanPhone && uCleanPhone === updatedCleanPhone)) {
            return { ...u, ...updatedUser };
          }
          return u;
        })
      );
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}

      try {
        await dbService.saveUser(updatedUser);
      } catch (e) {
        console.warn('Fallback saveUser warning:', e);
      }

      const requiresApproval = Boolean(platformSettings.requireAdminOrderApproval);
      const purchaseNow = Date.now();
      const nextClaimTime = purchaseNow + 24 * 60 * 60 * 1000;

      const newOrder: InvestmentOrder = {
        id: `ord-${purchaseNow.toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
        productId: product.id,
        productName: product.name,
        price,
        dailyEarnings: Number(product.dailyEarnings) || 0,
        totalRevenue: Number(product.totalRevenue) || 0,
        cycleDays: Number(product.cycleDays) || 30,
        daysElapsed: 0,
        totalAccrued: 0,
        purchaseDate: new Date(purchaseNow).toISOString().split('T')[0],
        lastClaimDate: new Date(purchaseNow).toISOString().split('T')[0],
        purchaseTimestamp: purchaseNow,
        lastClaimTimestamp: purchaseNow,
        nextClaimTimestamp: nextClaimTime,
        status: requiresApproval ? 'pending_approval' : 'active',
        userId: currentUser.id,
        userPhone: currentUser.phone,
        userNickname: currentUser.nickname,
        adminNote: requiresApproval ? 'Submitted for Admin Approval' : 'Direct Auto-Activation',
      };
      let saveOrderRes: any = null;
      try {
        saveOrderRes = await dbService.saveOrder(newOrder, currentUser.id);
      } catch (e) {
        console.warn('Fallback saveOrder warning:', e);
      }
      setOrders((prev) => {
        const next = [newOrder, ...prev.filter((o) => o.id !== newOrder.id)];
        ordersRef.current = next;
        return next;
      });
      setAdminOrders((prev) => [newOrder, ...prev.filter((o) => o.id !== newOrder.id)]);

      const invTxNow = Date.now();
      const investTx: Transaction = {
        id: `tx-inv-${invTxNow}-${Math.floor(100 + Math.random() * 900)}`,
        userId: currentUser.id,
        type: 'recharge',
        amount: -price,
        title: `Contract Purchased: ${product.name}${requiresApproval ? ' (Pending Admin Approval)' : ''}`,
        timestamp: formatISTDateTime(invTxNow),
        createdAt: invTxNow,
        status: 'completed',
        referenceNo: `INV${Math.floor(10000000 + Math.random() * 90000000)}`,
        ...buildUserBalanceSnapshot(updatedUser),
      };
      try {
        await dbService.saveTransaction(investTx, currentUser.id);
      } catch (e) {
        console.warn('Fallback saveTransaction warning:', e);
      }
      setTransactions((prev) => prependTxUnique(prev, investTx));
      setAdminTransactions((prev) => prependTxUnique(prev, investTx));

      if (Array.isArray(saveOrderRes?.commissionResult?.credited) && saveOrderRes.commissionResult.credited.length > 0) {
        applyCreditedCommissionsToState(saveOrderRes.commissionResult.credited);
      } else if (!saveOrderRes?.commissionResult?.skipped) {
        distributeMultiTierCommissions(updatedUser, price, 'investment', newOrder.id);
      }

      try {
        confetti({
          particleCount: 120,
          spread: 80,
          origin: { y: 0.5 },
        });
      } catch {}

      setSelectedProductForInvest(null);

      showOrderSuccessModal({
        orderId: newOrder.id,
        userName: currentUser.nickname || currentUser.phone || 'Valued Member',
        userPhone: currentUser.phone,
        productName: product.name,
        amount: price,
        dailyEarnings: Number(product.dailyEarnings) || 0,
        cycleDays: Number(product.cycleDays) || 30,
        totalRevenue: Number(product.totalRevenue) || 0,
        category: product.category,
        status: newOrder.status,
        timestamp: formatISTDateTime(invTxNow),
      });

      if (requiresApproval) {
        showToast(`Product purchase submitted! Awaiting Admin Approval before dividend activation.`, 'info');
      } else {
        showToast(`Invested in ${product.name} successfully! First daily dividend unlocks in 24 hours.`, 'success');
      }
      return { success: true, message: 'Investment successful' };
    } finally {
      isPurchasingRef.current = false;
    }
  };

  // E-Commerce Shopping Order Creation (Razorpay Shopping Category Compliant)
  const createEcommerceOrder = async (
    product: InvestmentProduct,
    address: ShippingAddress,
    paymentId: string
  ): Promise<{ success: boolean; order: EcommerceOrder }> => {
    const orderNumber = `HD-SHOP-${Date.now().toString().slice(-4)}-${Math.floor(1000 + Math.random() * 9000)}`;
    const invoiceNumber = `INV-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    const trackingNumber = `DELHIVERY-${Math.floor(10000000 + Math.random() * 90000000)}`;

    const newOrder: EcommerceOrder = {
      id: `eord-${Date.now()}`,
      orderNumber,
      productId: product.id,
      productName: product.retailName || product.name,
      price: product.price,
      quantity: 1,
      shippingAddress: address,
      paymentMethod: 'Razorpay Instant',
      paymentId,
      status: 'confirmed',
      trackingNumber,
      courierPartner: 'Delhivery Surface Express',
      createdAt: formatISTDateTime(Date.now()),
      estimatedDelivery: new Date(Date.now() + 4 * 24 * 60 * 60 * 1000).toLocaleDateString(),
      invoiceNumber,
    };

    setEcommerceOrders((prev) => {
      const updated = [newOrder, ...prev];
      localStorage.setItem('hd_ecommerce_orders_v1', JSON.stringify(updated));
      return updated;
    });

    // Also activate investment order in background so user receives daily returns after 24h
    if (user) {
      const purchaseNow = Date.now();
      const nextClaimTime = purchaseNow + 24 * 60 * 60 * 1000;

      const newInvOrder: InvestmentOrder = {
        id: `ord-${purchaseNow.toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`,
        productId: product.id,
        productName: product.retailName || product.name,
        price: product.price,
        dailyEarnings: product.dailyEarnings,
        totalRevenue: product.totalRevenue,
        cycleDays: product.cycleDays,
        daysElapsed: 0,
        totalAccrued: 0,
        purchaseDate: new Date(purchaseNow).toISOString().split('T')[0],
        lastClaimDate: new Date(purchaseNow).toISOString().split('T')[0],
        purchaseTimestamp: purchaseNow,
        lastClaimTimestamp: purchaseNow,
        nextClaimTimestamp: nextClaimTime,
        status: 'active',
        userId: user.id,
        userPhone: user.phone,
        userNickname: user.nickname,
      };
      const saveEcomOrdRes = await dbService.saveOrder(newInvOrder, user.id);
      setOrders((prev) => [newInvOrder, ...prev]);

      // Add spin chance and investment tracking
      const updatedUser: User = {
        ...user,
        totalInvested: Number((user.totalInvested + product.price).toFixed(2)),
        spinChances: (user.spinChances || 0) + 1,
      };
      setUser(updatedUser);
      await dbService.saveUser(updatedUser);

      // Distribute or sync multi-tier referral commissions to uplines (first purchase only; server enforces rule)
      if (Array.isArray(saveEcomOrdRes?.commissionResult?.credited) && saveEcomOrdRes.commissionResult.credited.length > 0) {
        applyCreditedCommissionsToState(saveEcomOrdRes.commissionResult.credited);
      } else if (!saveEcomOrdRes?.commissionResult?.skipped) {
        distributeMultiTierCommissions(updatedUser, product.price, 'investment', newInvOrder.id);
      }
    }

    // Save transaction
    const ecomTxNow = Date.now();
    const tx: Transaction = {
      id: `tx-${ecomTxNow}`,
      userId: user?.id,
      type: 'recharge',
      amount: product.price,
      title: `E-Commerce Store Order #${orderNumber} (${product.sku || 'HD-HW'})`,
      timestamp: formatISTDateTime(ecomTxNow),
      createdAt: ecomTxNow,
      status: 'completed',
      referenceNo: paymentId,
      paymentMethod: 'Razorpay E-Commerce',
      ...buildUserBalanceSnapshot(user),
    };
    await dbService.saveTransaction(tx, user?.id || '833863');
    setTransactions((prev) => [tx, ...prev]);

    confetti({
      particleCount: 140,
      spread: 90,
      origin: { y: 0.5 },
    });

    showToast(`Order #${orderNumber} Confirmed! Shipping to ${address.city}.`, 'success');
    return { success: true, order: newOrder };
  };

  // Claim Daily Dividends (Strict 24-Hour Cycle from Purchase & Last Claim)
  const claimDailyDividends = async (targetOrderId?: string): Promise<{ success: boolean; claimedAmount: number }> => {
    const activeUser = userRef.current || user;
    const activeOrders = ordersRef.current.length > 0 ? ordersRef.current : orders;

    if (!activeUser || activeOrders.length === 0) {
      showToast('No active investment contracts found', 'info');
      return { success: false, claimedAmount: 0 };
    }

    if (platformSettings.allowUserDividendClaims === false) {
      showToast('Daily dividend claims are temporarily paused by administrator for scheduled maintenance.', 'info');
      return { success: false, claimedAmount: 0 };
    }

    if (isClaimingDividendRef.current) {
      return { success: false, claimedAmount: 0 };
    }
    isClaimingDividendRef.current = true;
    lastUserActionTimestampRef.current = Date.now() + 30000;

    try {
      // 1. Authoritative Server Claim: Atomic SQLite balance update, order settlement & instant senior commissions
      try {
        const res = await fetch('/api/user/claim-dividend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: activeUser.id,
            targetOrderId,
            clientUser: activeUser,
            clientOrders: activeOrders.filter((o) => o.status === 'active'),
          }),
        });
        const data = await res.json();
        if (data.success && data.user) {
          const claimedVal = Number(data.claimedAmount || 0);
          const freshUser: User = {
            ...activeUser,
            ...data.user,
            withdrawalBalance: Number(
              data.user.withdrawalBalance ?? Number(((Number(activeUser.withdrawalBalance) || 0) + claimedVal).toFixed(2))
            ),
            productRevenue: Number(
              data.user.productRevenue ?? Number(((Number(activeUser.productRevenue) || 0) + claimedVal).toFixed(2))
            ),
          };
          lastUserActionTimestampRef.current = Date.now() + 30000;
          userRef.current = freshUser;
          setUser(freshUser);
          setAdminUsers((prev) => prev.map((u) => (u.id === freshUser.id ? { ...u, ...freshUser } : u)));
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(freshUser));

          if (Array.isArray(data.orders)) {
            ordersRef.current = data.orders;
            setOrders(data.orders);
            setAdminOrders((prev) =>
              prev.map((o) => {
                const updatedOrd = data.orders.find((uOrd: InvestmentOrder) => uOrd.id === o.id);
                return updatedOrd || o;
              })
            );
            localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(data.orders));
          }
          if (data.transaction) {
            setTransactions((prev) => prependTxUnique(prev, data.transaction));
            setAdminTransactions((prev) => prependTxUnique(prev, data.transaction));
          }

          // Keep Firestore and Admin state aligned with SQLite so real-time listeners never overwrite credited wallet or tx
          if (Array.isArray(data.commissionResult?.credited) && data.commissionResult.credited.length > 0) {
            applyCreditedCommissionsToState(data.commissionResult.credited);
          }
          await dbService.syncDividendClaimToFirestore({
            user: freshUser,
            orders: Array.isArray(data.orders) ? data.orders : undefined,
            transaction: data.transaction,
            credited: Array.isArray(data.commissionResult?.credited) ? data.commissionResult.credited : undefined,
          }).catch(() => {});

          confetti({
            particleCount: 110,
            spread: 80,
            origin: { y: 0.6 },
          });

          showToast(
            `Instant Claim! +$${claimedVal.toFixed(2)} added directly to your withdrawable wallet, and commissions sent to your seniors!`,
            'success'
          );
          return { success: true, claimedAmount: claimedVal };
        } else if (!data.success && data.error) {
          showToast(data.error, 'info');
          return { success: false, claimedAmount: 0 };
        }
      } catch (apiErr) {
        console.warn('[claimDailyDividends] Server API call note, using local fallback:', apiErr);
      }

      // 2. Resilient Local Fallback (in case server is temporarily unreachable)
      const now = Date.now();
      const activeContracts = activeOrders.filter(
        (o) => o.status === 'active' && (!targetOrderId || o.id === targetOrderId)
      );

      if (activeContracts.length === 0) {
        showToast('All investment contracts have reached their full cycle term', 'info');
        return { success: false, claimedAmount: 0 };
      }

      // Filter only contracts where 24 hours have elapsed
      const eligibleOrders: InvestmentOrder[] = [];
      let minWaitMs = Infinity;

      for (const ord of activeContracts) {
        const status = getOrderClaimStatus(ord, now);
        if (status.canClaim) {
          eligibleOrders.push(ord);
        } else if (status.remainingMs < minWaitMs) {
          minWaitMs = status.remainingMs;
        }
      }

      if (eligibleOrders.length === 0) {
        const waitTimeText = formatCountdownHuman(minWaitMs);
        showToast(
          `Daily dividend requires a 24-hour cooldown! Next claim available in: ${waitTimeText}`,
          'info'
        );
        return { success: false, claimedAmount: 0 };
      }

      let totalClaim = 0;
      const nextClaimTime = now + 24 * 60 * 60 * 1000;

      const updatedOrders = activeOrders.map((o) => {
        const isEligible = eligibleOrders.some((el) => el.id === o.id);
        if (isEligible) {
          const dividend = o.dailyEarnings;
          totalClaim += dividend;
          const newElapsed = o.daysElapsed + 1;
          const isFinished = newElapsed >= o.cycleDays;
          return {
            ...o,
            daysElapsed: newElapsed,
            totalAccrued: Number((o.totalAccrued + dividend).toFixed(2)),
            lastClaimDate: new Date(now).toISOString().split('T')[0],
            lastClaimTimestamp: now,
            nextClaimTimestamp: nextClaimTime,
            status: isFinished ? ('completed' as const) : ('active' as const),
          };
        }
        return o;
      });

      ordersRef.current = updatedOrders;
      setOrders(updatedOrders);
      try {
        localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(updatedOrders));
      } catch {}

      for (const ord of updatedOrders) {
        if (eligibleOrders.some((el) => el.id === ord.id)) {
          await dbService.saveOrder(ord, activeUser.id);
        }
      }

      const updatedUser: User = {
        ...activeUser,
        withdrawalBalance: Number(((Number(activeUser.withdrawalBalance) || 0) + totalClaim).toFixed(2)),
        productRevenue: Number(((Number(activeUser.productRevenue) || 0) + totalClaim).toFixed(2)),
      };
      lastUserActionTimestampRef.current = Date.now() + 30000;
      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}
      await dbService.saveUser(updatedUser);

      const divTxNow = Date.now();
      const divTx: Transaction = {
        id: `tx-${divTxNow}`,
        userId: activeUser.id,
        type: 'earnings',
        amount: totalClaim,
        title: `Daily 24-Hour Dividend Settled (${eligibleOrders.length} contracts)`,
        timestamp: formatISTDateTime(divTxNow),
        createdAt: divTxNow,
        status: 'completed',
        referenceNo: `DIV${divTxNow}`,
        ...buildUserBalanceSnapshot(updatedUser),
      };
      await dbService.saveTransaction(divTx, activeUser.id);
      setTransactions((prev) => prependTxUnique(prev, divTx));
      setAdminTransactions((prev) => prependTxUnique(prev, divTx));

      // Distribute multi-tier referral commissions to upliners on daily returns (Tier 1: 10%, Tier 2: 3%, Tier 3: 1%)
      await distributeMultiTierCommissions(updatedUser, totalClaim, 'daily_income', divTx.referenceNo);

      confetti({
        particleCount: 90,
        spread: 70,
        origin: { y: 0.6 },
      });

      showToast(`Claimed $${totalClaim.toFixed(2)} dividends! Wallet and senior commissions updated.`, 'success');
      return { success: true, claimedAmount: totalClaim };
    } finally {
      setTimeout(() => {
        isClaimingDividendRef.current = false;
      }, 1200);
    }
  };

  // Daily Check-In
  const dailyCheckIn = async (): Promise<{ success: boolean; bonus: number; message: string }> => {
    const currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      return { success: false, bonus: 0, message: 'Please login first' };
    }
    if (isCheckInLockRef.current) {
      return { success: false, bonus: 0, message: 'Check-in already in progress' };
    }

    if (platformSettings.isBonusEnabled === false) {
      showToast('Daily check-in is currently disabled by administrator.', 'error');
      return { success: false, bonus: 0, message: 'Check-in disabled' };
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (currentUser.lastCheckInDate === todayStr) {
      showToast('You have already checked in today! Come back tomorrow.', 'info');
      return { success: false, bonus: 0, message: 'Already checked in' };
    }

    isCheckInLockRef.current = true;
    try {
      const newStreak = (currentUser.checkInStreak || 0) + 1;
      const dayIndex = ((newStreak - 1) % 7);
      const dayNumber = dayIndex + 1;

      const payouts =
        platformSettings.checkInPayouts && platformSettings.checkInPayouts.length === 7
          ? platformSettings.checkInPayouts
          : [10, 12, 15, 18, 22, 26, 30];

      const bonus = Number((payouts[dayIndex] ?? 10).toFixed(2));
      const isDay7 = dayNumber === 7;
      const extraSpinsToAdd = isDay7
        ? (platformSettings.checkInDay7ExtraSpin !== false ? 1 : 0)
        : platformSettings.extraSpinOnCheckIn
        ? (platformSettings.spinsPerCheckIn || 1)
        : 0;

      lastUserActionTimestampRef.current = Date.now() + 30000;
      const balNow = new Date().toISOString();
      const nextW = Number((currentUser.withdrawalBalance + bonus).toFixed(2));
      const updatedUser: User = {
        ...currentUser,
        withdrawalBalance: nextW,
        checkInStreak: newStreak,
        lastCheckInDate: todayStr,
        spinChances: (currentUser.spinChances || 0) + extraSpinsToAdd,
        explicitZeroWallets: buildZeroWalletFlags(currentUser.explicitZeroWallets, { withdrawalBalance: nextW }),
        isExplicitZeroReset: false,
        balanceUpdatedAt: balNow,
        updatedAt: balNow,
      };
      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}
      await dbService.saveUser(updatedUser);

      const chkTxNow = Date.now();
      const checkInTx: Transaction = {
        id: `tx-${chkTxNow}`,
        userId: currentUser.id,
        type: 'bonus',
        amount: bonus,
        title: `Daily Check-In Dividend (Day ${dayNumber} Streak) + ${extraSpinsToAdd} Free Spin`,
        timestamp: formatISTDateTime(chkTxNow),
        createdAt: chkTxNow,
        status: 'completed',
        referenceNo: `CHK${chkTxNow}`,
        ...buildUserBalanceSnapshot(updatedUser),
      };
      await dbService.saveTransaction(checkInTx, currentUser.id);
      setTransactions((prev) => prependTxUnique(prev, checkInTx));
      setAdminTransactions((prev) => prependTxUnique(prev, checkInTx));

      confetti({
        particleCount: 70,
        spread: 60,
        origin: { y: 0.6 },
      });

      showToast(`Check-in successful! $${bonus.toFixed(2)} credited to Withdrawal Balance + ${extraSpinsToAdd} Free Spin!`, 'success');
      return { success: true, bonus, message: 'Checked in successfully' };
    } finally {
      setTimeout(() => {
        isCheckInLockRef.current = false;
      }, 2000);
    }
  };

  // Helper: Calculate daily available free spins and bonus spins for user
  const getAvailableSpins = (targetUser: User): { total: number; dailyRemaining: number; bonusSpins: number } => {
    const today = new Date().toISOString().split('T')[0];
    const dailyLimit = platformSettings.dailyFreeSpins ?? 1;
    const usedToday = targetUser.lastSpinDate === today ? (targetUser.dailySpinsUsedToday || 0) : 0;
    const dailyRemaining = Math.max(0, dailyLimit - usedToday);
    const bonus = targetUser.spinChances || 0;
    return {
      total: dailyRemaining + bonus,
      dailyRemaining,
      bonusSpins: bonus,
    };
  };

  // Buy Extra Spin with balance
  const buyExtraSpinWithBalance = async (): Promise<{ success: boolean; message: string }> => {
    const currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      return { success: false, message: 'Please login first' };
    }
    if (isSpinLockRef.current) {
      return { success: false, message: 'Spin request already processing. Please wait.' };
    }
    if (!platformSettings.isSpinEnabled) {
      return { success: false, message: 'Lucky spin is currently paused' };
    }
    if (!platformSettings.isSpinPurchaseEnabled || (platformSettings.spinPrice || 0) <= 0) {
      return { success: false, message: 'Purchasing extra spins with balance is disabled' };
    }
    const cost = platformSettings.spinPrice || 50;
    if (currentUser.rechargeBalance < cost) {
      return {
        success: false,
        message: `Insufficient added balance. Spin ticket cost is $${cost.toFixed(2)}`,
      };
    }

    isSpinLockRef.current = true;
    try {
      const nextRecharge = Math.max(0, Number((currentUser.rechargeBalance - cost).toFixed(2)));
      lastUserActionTimestampRef.current = Date.now() + 30000;
      const balNow = new Date().toISOString();
      const updatedUser: User = {
        ...currentUser,
        rechargeBalance: nextRecharge,
        spinChances: (currentUser.spinChances || 0) + 1,
        explicitZeroWallets: buildZeroWalletFlags(currentUser.explicitZeroWallets, { rechargeBalance: nextRecharge }),
        isExplicitZeroReset: false,
        balanceUpdatedAt: balNow,
        updatedAt: balNow,
      };
      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}
      await dbService.saveUser(updatedUser);

      const spnTktNow = Date.now();
      const spinPurchaseTx: Transaction = {
        id: `tx-${spnTktNow}`,
        userId: currentUser.id,
        type: 'recharge',
        amount: -cost,
        title: 'Purchased +1 Lucky Spin Ticket',
        timestamp: formatISTDateTime(spnTktNow),
        createdAt: spnTktNow,
        status: 'completed',
        referenceNo: `SPNTKT${spnTktNow}`,
        ...buildUserBalanceSnapshot(updatedUser),
      };
      await dbService.saveTransaction(spinPurchaseTx, currentUser.id);
      setTransactions((prev) => [spinPurchaseTx, ...prev]);

      showToast(`Purchased +1 Lucky Spin for $${cost.toFixed(2)}!`, 'success');
      return { success: true, message: 'Extra spin purchased' };
    } finally {
      setTimeout(() => {
        isSpinLockRef.current = false;
      }, 1500);
    }
  };

  // Admin: Grant Extra Lucky Spins to any user
  const adminGrantExtraSpins = async (userId: string, count: number, reason: string = 'Admin bonus reward'): Promise<void> => {
    try {
      const targetUser = adminUsers.find((u) => u.id === userId) || (user?.id === userId ? user : null);
      if (!targetUser) {
        showToast('Target user not found', 'error');
        return;
      }
      const newSpins = Math.max(0, (targetUser.spinChances || 0) + count);
      await dbService.updateUser(userId, { spinChances: newSpins });

      if (user && user.id === userId) {
        setUser({ ...user, spinChances: newSpins });
      }

      setAdminUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, spinChances: newSpins } : u))
      );

      const grantTxNow = Date.now();
      const grantTx: Transaction = {
        id: `tx-${grantTxNow}`,
        userId,
        type: 'bonus',
        amount: 0,
        title: `Admin Granted +${count} Extra Lucky Spins (${reason})`,
        timestamp: formatISTDateTime(grantTxNow),
        createdAt: grantTxNow,
        status: 'completed',
        referenceNo: `ADM-SPN-${grantTxNow}`,
        ...buildUserBalanceSnapshot(targetUser),
      };
      await dbService.saveTransaction(grantTx, userId);
      setAdminTransactions((prev) => [grantTx, ...prev]);

      showToast(`Granted +${count} Lucky Spins to ${targetUser.nickname || targetUser.phone}!`, 'success');
    } catch (err: any) {
      console.error('Failed to grant extra spins:', err);
      showToast('Failed to grant spins', 'error');
    }
  };

  // Update wheel prize slices configuration in Platform Settings
  const updateSpinPrizes = async (prizes: SpinPrizeConfig[]): Promise<void> => {
    const updated = {
      ...platformSettings,
      spinPrizes: prizes,
    };
    setPlatformSettings(updated);
    await dbService.savePlatformSettings(updated);
    showToast('Lucky spin prizes & probability distribution saved!', 'success');
  };

  // Spin Wheel Prize Execution
  const spinWheelPrize = async (
    prizeLabel: string,
    prizeValue: number,
    type: string
  ): Promise<{ success: boolean; message: string }> => {
    const currentUser = userRef.current || user;
    if (!currentUser) return { success: false, message: 'Login required' };
    if (isSpinLockRef.current) {
      return { success: false, message: 'Spin is already processing. Please wait.' };
    }
    if (!platformSettings.isSpinEnabled) {
      showToast('Lucky spin is currently paused by administrator.', 'error');
      return { success: false, message: 'Lucky spin disabled' };
    }

    isSpinLockRef.current = true;
    try {
      const today = new Date().toISOString().split('T')[0];
      const dailyLimit = platformSettings.dailyFreeSpins ?? 1;
      const usedToday = currentUser.lastSpinDate === today ? (currentUser.dailySpinsUsedToday || 0) : 0;
      const dailyRemaining = Math.max(0, dailyLimit - usedToday);
      const bonus = currentUser.spinChances || 0;

      let updatedUsedToday = usedToday;
      let updatedBonus = bonus;
      let deductedFromBalance = false;

      if (dailyRemaining > 0) {
        updatedUsedToday += 1;
      } else if (bonus > 0) {
        updatedBonus -= 1;
      } else if (platformSettings.isSpinPurchaseEnabled && (platformSettings.spinPrice || 0) > 0) {
        const cost = platformSettings.spinPrice || 50;
        if (currentUser.rechargeBalance < cost) {
          showToast(`No spins remaining! Recharging balance needed for $${cost.toFixed(2)} ticket.`, 'error');
          return { success: false, message: 'Insufficient balance' };
        }
        deductedFromBalance = true;
      } else {
        showToast('No free or bonus spins remaining for today!', 'info');
        return { success: false, message: 'No chances left' };
      }

      let newRechargeBalance = currentUser.rechargeBalance;
      if (deductedFromBalance) {
        const cost = platformSettings.spinPrice || 50;
        newRechargeBalance = Math.max(0, Number((currentUser.rechargeBalance - cost).toFixed(2)));
      }

      let newWithdrawalBalance = currentUser.withdrawalBalance;
      if (prizeValue > 0 && (type === 'cash' || type === 'vip_points')) {
        newWithdrawalBalance = Number((currentUser.withdrawalBalance + prizeValue).toFixed(2));
      } else if (type === 'spins' && prizeValue > 0) {
        updatedBonus += prizeValue;
      }

      lastUserActionTimestampRef.current = Date.now() + 30000;
      const balNow = new Date().toISOString();
      const updatedUser: User = {
        ...currentUser,
        rechargeBalance: newRechargeBalance,
        withdrawalBalance: newWithdrawalBalance,
        spinChances: updatedBonus,
        lastSpinDate: today,
        dailySpinsUsedToday: updatedUsedToday,
        explicitZeroWallets: buildZeroWalletFlags(currentUser.explicitZeroWallets, {
          rechargeBalance: newRechargeBalance,
          withdrawalBalance: newWithdrawalBalance,
        }),
        isExplicitZeroReset: false,
        balanceUpdatedAt: balNow,
        updatedAt: balNow,
      };

      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}
      await dbService.saveUser(updatedUser);

      if (prizeValue > 0 && (type === 'cash' || type === 'vip_points')) {
        const spinTxNow = Date.now();
        const spinTx: Transaction = {
          id: `tx-${spinTxNow}`,
          userId: currentUser.id,
          type: 'spin_win',
          amount: prizeValue,
          title: `Lucky Wheel Prize: ${prizeLabel}`,
          timestamp: formatISTDateTime(spinTxNow),
          createdAt: spinTxNow,
          status: 'completed',
          referenceNo: `SPN${spinTxNow}`,
          ...buildUserBalanceSnapshot(updatedUser),
        };
        await dbService.saveTransaction(spinTx, currentUser.id);
        setTransactions((prev) => prependTxUnique(prev, spinTx));
        setAdminTransactions((prev) => prependTxUnique(prev, spinTx));

        const currentResetDate = platformSettings.lastDistributionResetDate || today;
        const todayDistributed = currentResetDate === today ? (platformSettings.totalPrizeDistributedToday || 0) : 0;
        const updatedTotalPrize = Number((todayDistributed + prizeValue).toFixed(2));

        const newSettings: PlatformSettings = {
          ...platformSettings,
          totalPrizeDistributedToday: updatedTotalPrize,
          lastDistributionResetDate: today,
        };
        setPlatformSettings(newSettings);
        await dbService.savePlatformSettings(newSettings);

        confetti({
          particleCount: 150,
          spread: 90,
          origin: { y: 0.5 },
        });

        showToast(`Congratulations! You won ${prizeLabel}!`, 'success');
      } else if (type === 'spins' && prizeValue > 0) {
        showToast(`Congratulations! You won +${prizeValue} Extra Lucky Spins!`, 'success');
      } else {
        showToast('Better luck next time! Try again.', 'info');
      }

      return { success: true, message: 'Spin processed' };
    } finally {
      setTimeout(() => {
        isSpinLockRef.current = false;
      }, 1500);
    }
  };

  // Redeem Gift Code (Server-Authoritative: Strict 1 Code Per User Per IST Day)
  const redeemGiftCode = async (code: string): Promise<{ success: boolean; amount: number; message: string }> => {
    const currentUser = userRef.current || user;
    if (!currentUser) {
      openModal('auth');
      return { success: false, amount: 0, message: 'Please login' };
    }
    if (isRedeemLockRef.current) {
      return { success: false, amount: 0, message: 'Redemption already in progress' };
    }

    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      showToast('Please enter a valid promo or gift code', 'error');
      return { success: false, amount: 0, message: 'Empty code' };
    }

    isRedeemLockRef.current = true;
    try {
      const res = await fetch('/api/promos/redeem', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...getDeviceTrackingHeaders(),
        },
        body: JSON.stringify({
          userId: currentUser.id,
          phone: currentUser.phone,
          code: cleanCode,
        }),
      });
      const data = await res.json().catch(() => null);

      if (!res.ok || !data?.success) {
        const errMsg =
          data?.error ||
          `Unable to redeem gift code "${cleanCode}". Please check the code and try again.`;
        showToast(errMsg, 'error');
        return { success: false, amount: 0, message: errMsg };
      }

      const giftValue = Number(data.amount) || 0;
      const latestUser = userRef.current || currentUser;
      lastUserActionTimestampRef.current = Date.now() + 30000;

      const updatedUser: User = data.user
        ? {
            ...latestUser,
            ...data.user,
          }
        : {
            ...latestUser,
            withdrawalBalance: Number((latestUser.withdrawalBalance + giftValue).toFixed(2)),
            redeemedCodes: Array.from(new Set([...(latestUser.redeemedCodes || []), cleanCode])),
          };

      userRef.current = updatedUser;
      setUser(updatedUser);
      try {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(updatedUser));
      } catch {}

      if (data.promoCode) {
        setPromoCodes((prev) =>
          prev.some((p) => p.id === data.promoCode.id)
            ? prev.map((p) => (p.id === data.promoCode.id ? data.promoCode : p))
            : prev
        );
      }

      if (data.transaction) {
        const giftTx = data.transaction as Transaction;
        setTransactions((prev) => prependTxUnique(prev, giftTx));
        setAdminTransactions((prev) => prependTxUnique(prev, giftTx));
      }

      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });

      const successMsg =
        data.message ||
        `Gift code "${cleanCode}" redeemed! $${giftValue.toFixed(2)} added to Withdrawal Balance!`;
      showToast(successMsg, 'success');
      return { success: true, amount: giftValue, message: successMsg };
    } catch {
      const netErr = 'Network error while redeeming gift code. Please try again.';
      showToast(netErr, 'error');
      return { success: false, amount: 0, message: netErr };
    } finally {
      setTimeout(() => {
        isRedeemLockRef.current = false;
      }, 1500);
    }
  };

  // Support Chat
  const sendSupportMessage = (text: string) => {
    if (!text.trim()) return;

    const userMsg: SupportMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text: text.trim(),
      timestamp: 'Just now',
    };
    setSupportMessages((prev) => [...prev, userMsg]);
    setIsSupportTyping(true);

    setTimeout(() => {
      let reply = 'Thank you for contacting Nexa AI Support. Our automated financial gateway processes all verified deposits in real-time. All data is saved permanently in your Cloud Database.';
      const lower = text.toLowerCase();
      if (lower.includes('recharge') || lower.includes('deposit') || lower.includes('add money') || lower.includes('upi')) {
        reply = 'To add money: Click on the "Add Money" icon on the Home screen, select an amount (e.g. $10 or $20), and complete payment via Razorpay. It updates your Added Balance in the database automatically!';
      } else if (lower.includes('withdraw') || lower.includes('bank') || lower.includes('payout')) {
        reply = 'To withdraw: Go to "Withdraw", enter your withdrawal amount (min $2.00), fill in your Bank A/C or UPI VPA, and click submit. Funds are processed 24/7.';
      } else if (lower.includes('vip') || lower.includes('invest') || lower.includes('plan')) {
        reply = 'Our Steady and Benefit investment contracts start from $280 (VIP1 Hydrogen Unit) with $240.80 daily returns for 47 days. You can collect daily earnings anytime under "My Orders"!';
      } else if (lower.includes('refer') || lower.includes('team') || lower.includes('invite')) {
        const t1 = platformSettings?.tier1Commission ?? 10;
        const t2 = platformSettings?.tier2Commission ?? 3;
        const t3 = platformSettings?.tier3Commission ?? 1;
        reply = `You earn ${t1}% direct commission from Level 1 referrals, ${t2}% from Level 2, and ${t3}% from Level 3 whenever they invest! Share your invite code: ${user?.invitationCode || '4AB86'}`;
      }

      const agentMsg: SupportMessage = {
        id: `agent-${Date.now()}`,
        sender: 'agent',
        text: reply,
        timestamp: 'Just now',
      };
      setSupportMessages((prev) => [...prev, agentMsg]);
      setIsSupportTyping(false);
    }, 1000);
  };

  const [isAdminConsoleAuthed, setIsAdminConsoleAuthed] = useState(false);

  useEffect(() => {
    if (!isAdminView) {
      setIsAdminConsoleAuthed(false);
      return;
    }
    const handleAuthEvent = (evt: Event) => {
      const customEvt = evt as CustomEvent<{ authenticated?: boolean }>;
      setIsAdminConsoleAuthed(Boolean(customEvt?.detail?.authenticated));
    };
    window.addEventListener('nexa:admin-auth-state', handleAuthEvent);
    return () => window.removeEventListener('nexa:admin-auth-state', handleAuthEvent);
  }, [isAdminView]);

  // Real-time subscription for Admin Console users & transactions (only after Admin/Agent authenticates)
  useEffect(() => {
    if (!isAdminView || !isAdminConsoleAuthed) return;
    let isMounted = true;
    const unsubUsers = dbService.subscribeToAllUsers((liveUsers) => {
      if (isMounted && liveUsers.length > 0) {
        setAdminUsers(liveUsers);
      }
    });
    const unsubTxs = dbService.subscribeToAllTransactions((liveTxs) => {
      if (isMounted && liveTxs.length > 0) {
        setAdminTransactions((prev) => deduplicateTransactions([...prev, ...liveTxs]));
      }
    });
    return () => {
      isMounted = false;
      unsubUsers();
      unsubTxs();
    };
  }, [isAdminView, isAdminConsoleAuthed]);

  // Admin actions implementation
  const loadAdminUsers = async () => {
    try {
      const list = await dbService.getAllUsers();
      if (list.length > 0) {
        setAdminUsers(list);
      } else if (user) {
        setAdminUsers([user]);
      }
    } catch (err) {
      console.warn('Failed to load admin users:', err);
    }
  };

  const adminCreateUser = async (newUserData: Partial<User>): Promise<{ success: boolean; message: string; user?: User }> => {
    try {
      const cleanedPhone = String(newUserData.phone || '').replace(/\D/g, '').slice(-10);
      if (!cleanedPhone || cleanedPhone.length !== 10) {
        const msg = 'Please enter a valid 10-digit mobile number';
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      const inputPassword = String(newUserData.password || '').trim();
      if (!inputPassword) {
        const msg = 'Please enter a login password for the user';
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      const nickname = String(newUserData.nickname || '').trim() || `Member_${cleanedPhone.slice(-4)}`;

      // Check if phone number is already registered
      const existing = await dbService.findUserByPhone(cleanedPhone);
      if (existing) {
        const msg = `Mobile +91 ${cleanedPhone} is already registered (ID: #${existing.id})`;
        showToast(msg, 'error');
        return { success: false, message: msg };
      }

      // Resolve optional upline sponsor
      const cleanInvite = String(newUserData.invitedBy || '').trim().toUpperCase();
      let inviterUser: User | null = null;
      if (cleanInvite) {
        inviterUser = await dbService.findUserByInviteCode(cleanInvite);
      }

      const newId = newUserData.id?.trim() || Math.floor(100000 + Math.random() * 900000).toString();
      const userInviteCode = newUserData.invitationCode?.trim().toUpperCase() || dbService.generateReferralCode();

      const rechargeBal = Number(newUserData.rechargeBalance) || 0;
      const withdrawBal = Number(newUserData.withdrawalBalance) || 0;
      const prodRev = Number(newUserData.productRevenue) || 0;
      const totalInv = Number(newUserData.totalInvested) || 0;

      const createdUser: User = {
        id: newId,
        phone: cleanedPhone,
        password: inputPassword,
        nickname,
        avatar: 'HD',
        invitationCode: userInviteCode,
        invitedBy: inviterUser ? inviterUser.invitationCode : (cleanInvite || undefined),
        inviterName: inviterUser ? inviterUser.nickname : (newUserData.inviterName || undefined),
        inviterId: inviterUser ? inviterUser.id : (newUserData.inviterId || undefined),
        totalReferrals: 0,
        totalCommissionEarned: 0,
        rechargeBalance: rechargeBal,
        withdrawalBalance: withdrawBal,
        productRevenue: prodRev,
        vipLevel: Number(newUserData.vipLevel) || 0,
        totalInvested: totalInv,
        checkInStreak: 0,
        lastCheckInDate: null,
        spinChances: Number(newUserData.spinChances) || 0,
        status: newUserData.status === 'frozen' ? 'frozen' : 'active',
        bankDetails: newUserData.bankDetails,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Save permanently across Cloud SQL, disk backup, localStorage, and Firestore
      await dbService.saveUser(createdUser, true);
      setAdminUsers((prev) => {
        const filtered = prev.filter((u) => u.id !== createdUser.id && u.phone !== createdUser.phone);
        return [createdUser, ...filtered];
      });

      // Update upline referral count if linked
      if (inviterUser) {
        inviterUser.totalReferrals = (inviterUser.totalReferrals || 0) + 1;
        await dbService.saveUser(inviterUser, true);
        setAdminUsers((prev) => prev.map((u) => (u.id === inviterUser!.id ? { ...inviterUser! } : u)));
      }

      // Record initial balance ledger entry if Admin gave starting balance
      if (rechargeBal > 0) {
        const admInitNow = Date.now();
        const initTx: Transaction = {
          id: `tx-adm-init-${admInitNow}`,
          userId: createdUser.id,
          type: 'recharge',
          amount: rechargeBal,
          title: 'Initial Deposit Balance Added by Admin',
          timestamp: formatISTDateTime(admInitNow),
          createdAt: admInitNow,
          status: 'completed',
          referenceNo: `ADM-INIT-${createdUser.id}`,
          paymentMethod: 'Admin Direct Setup',
          ...buildUserBalanceSnapshot(createdUser),
        };
        await dbService.saveTransaction(initTx, createdUser.id);
        setAdminTransactions((prev) => [initTx, ...prev]);
      }

      showToast(`New user ${createdUser.nickname} (+91 ${createdUser.phone}) created & saved permanently!`, 'success');
      return { success: true, message: 'User created successfully', user: createdUser };
    } catch (err: any) {
      const msg = err?.message || 'Failed to create user';
      showToast(msg, 'error');
      return { success: false, message: msg };
    }
  };

  const adminUpdateUser = async (userId: string, data: Partial<User>) => {
    try {
      const nowIso = new Date().toISOString();
      const existingTarget = adminUsers.find((u) => u.id === userId) || (userRef.current?.id === userId ? userRef.current : null);
      const touchedFinancial =
        WALLET_ZERO_FIELDS.some((k) => (data as any)[k] !== undefined) || data.isExplicitZeroReset === true;
      const explicitZeroWallets = buildZeroWalletFlags(
        existingTarget?.explicitZeroWallets,
        data,
        data.isExplicitZeroReset === true
      );
      const payload: Partial<User> = {
        ...data,
        explicitZeroWallets,
        isExplicitZeroReset: Boolean(data.isExplicitZeroReset),
        ...(touchedFinancial ? { balanceUpdatedAt: data.balanceUpdatedAt || nowIso } : {}),
        updatedAt: nowIso,
      };
      await dbService.updateUser(userId, payload);
      setAdminUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...payload } : u)));
      const curUser = userRef.current || user;
      if (curUser && curUser.id === userId) {
        lastUserActionTimestampRef.current = Date.now() + 30000;
        const nextUser = { ...curUser, ...payload };
        userRef.current = nextUser;
        setUser(nextUser);
        try {
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(nextUser));
        } catch {}
      }
      showToast('User full details saved permanently in database', 'success');
    } catch {
      showToast('Failed to update user', 'error');
    }
  };

  const adminDeleteUser = async (userId: string, userPhone?: string) => {
    try {
      const cleanTargetPhone = userPhone ? String(userPhone).replace(/\D/g, '').slice(-10) : '';
      await dbService.deleteUser(userId, cleanTargetPhone);
      setAdminUsers((prev) =>
        prev.filter((u) => {
          const uPhone = String(u.phone || '').replace(/\D/g, '').slice(-10);
          if (u.id === userId || u.phone === userId) return false;
          if (cleanTargetPhone && uPhone === cleanTargetPhone) return false;
          return true;
        })
      );
      // Also filter admin orders for this deleted user
      setAdminOrders((prev) =>
        prev.filter((o) => {
          const oPhone = String(o.userPhone || '').replace(/\D/g, '').slice(-10);
          if (o.userId === userId) return false;
          if (cleanTargetPhone && oPhone === cleanTargetPhone) return false;
          return true;
        })
      );
      // If the deleted user is currently logged in, clear session
      const curPhone = user?.phone ? String(user.phone).replace(/\D/g, '').slice(-10) : '';
      if (
        user &&
        (user.id === userId ||
          user.phone === userId ||
          (cleanTargetPhone && curPhone === cleanTargetPhone))
      ) {
        setUser(null);
        localStorage.removeItem(STORAGE_KEY_USER);
        localStorage.removeItem(STORAGE_KEY_ORDERS);
        localStorage.removeItem(STORAGE_KEY_TXS);
        showToast('Your account was permanently removed by administrator.', 'info');
      } else {
        showToast('User permanently deleted from Cloud SQL and database.', 'info');
      }
    } catch {
      showToast('Failed to delete user', 'error');
    }
  };

  // Anti-double-click concurrency set for admin fund actions
  const activeFundOps = new Set<string>();

  const adminManualBalanceAdjust = async (
    userId: string,
    wallet: 'rechargeBalance' | 'withdrawalBalance' | 'productRevenue',
    amount: number,
    type: 'add' | 'deduct',
    note: string
  ) => {
    const lockKey = `adjust-${userId}`;
    if (activeFundOps.has(lockKey)) {
      showToast('Adjustment is already processing for this user. Please wait.', 'info');
      return;
    }
    activeFundOps.add(lockKey);

    try {
      const target = adminUsers.find((u) => u.id === userId) || (user?.id === userId ? user : null);
      if (!target) return;

      const idempotencyKey = `${userId}-${wallet}-${type}-${amount.toFixed(2)}-${Math.floor(Date.now() / 4000)}`;

      // 1. Backend atomic adjustment with anti-double-click deduplication
      const res = await dbService.adminAdjustBalance({
        userId,
        wallet,
        amount,
        type,
        note,
        idempotencyKey,
      });

      if (res.alreadyProcessed) {
        showToast('Balance was already adjusted (duplicate click prevented)', 'info');
        return;
      }

      const nextVal = res.user && res.user[wallet] !== undefined
        ? Number(res.user[wallet])
        : Math.max(0, Number(((target[wallet] || 0) + (type === 'add' ? amount : -amount)).toFixed(2)));

      // 2. Sync per-wallet explicit zero flags & balanceUpdatedAt cleanly (without blanket reset leaking across wallets)
      const nowIso = new Date().toISOString();
      const nextZeroWallets =
        res.user?.explicitZeroWallets ||
        buildZeroWalletFlags(target.explicitZeroWallets, { [wallet]: nextVal });
      await dbService.updateUser(userId, {
        [wallet]: nextVal,
        explicitZeroWallets: nextZeroWallets,
        isExplicitZeroReset: false,
        balanceUpdatedAt: res.user?.balanceUpdatedAt || nowIso,
      });

      const adjTxNow = Date.now();
      const adjTx: Transaction = res.transaction || {
        id: `tx-adj-${adjTxNow}`,
        userId,
        type: type === 'add' ? 'bonus' : 'earnings',
        amount,
        title: `Admin ${type === 'add' ? 'Credit' : 'Debit'}: ${note}`,
        timestamp: formatISTDateTime(adjTxNow),
        createdAt: adjTxNow,
        status: 'completed',
        referenceNo: `ADM${Math.floor(100000 + Math.random() * 900000)}`,
        ...buildUserBalanceSnapshot(
          res.user ||
            (() => {
              const target = adminUsers.find((u) => u.id === userId) || (user?.id === userId ? user : null);
              if (!target) return null;
              return { ...target, [wallet]: nextVal };
            })()
        ),
      };

      await dbService.saveTransaction(adjTx, userId);

      setAdminUsers((prev) =>
        prev.map((u) =>
          u.id === userId
            ? {
                ...u,
                [wallet]: nextVal,
                explicitZeroWallets: nextZeroWallets,
                isExplicitZeroReset: false,
                balanceUpdatedAt: res.user?.balanceUpdatedAt || nowIso,
                updatedAt: nowIso,
              }
            : u
        )
      );
      const curUser = userRef.current || user;
      if (curUser && curUser.id === userId) {
        lastUserActionTimestampRef.current = Date.now() + 30000;
        const nextUser = {
          ...curUser,
          [wallet]: nextVal,
          explicitZeroWallets: nextZeroWallets,
          isExplicitZeroReset: false,
          balanceUpdatedAt: res.user?.balanceUpdatedAt || nowIso,
          updatedAt: nowIso,
        };
        userRef.current = nextUser;
        setUser(nextUser);
        try {
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(nextUser));
        } catch {}
      }

      setAdminTransactions((prev) => prependTxUnique(prev, adjTx));
      if (curUser && curUser.id === userId) {
        setTransactions((prev) => prependTxUnique(prev, adjTx));
      }
      showToast(`Adjusted ${wallet} for User ${userId}`, 'success');
    } finally {
      activeFundOps.delete(lockKey);
    }
  };

  const hasAutoRecoveredCacheRef = React.useRef(false);

  // Auto-sync any genuine browser-cached transactions (e.g. user withdrawals) back to server if missing
  useEffect(() => {
    if (hasAutoRecoveredCacheRef.current || typeof window === 'undefined') return;
    hasAutoRecoveredCacheRef.current = true;
    try {
      const localPool: Transaction[] = [];
      for (const key of [STORAGE_KEY_TXS, STORAGE_KEY_ADMIN_TXS]) {
        const raw = localStorage.getItem(key);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            for (const item of parsed) {
              if (item && item.userId && item.type && (item.id || item.referenceNo)) {
                localPool.push(item);
              }
            }
          }
        }
      }
      if (localPool.length > 0) {
        const uniqueLocal = deduplicateTransactions(localPool);
        dbService.recoverBatchTransactions(uniqueLocal).catch(() => {});
      }
    } catch {}
  }, []);

  const loadAdminTransactions = async () => {
    try {
      const list = await dbService.getAllTransactions();
      if (list.length > 0) {
        setAdminTransactions((prev) => {
          const merged = deduplicateTransactions([...prev, ...list]);
          try {
            localStorage.setItem(STORAGE_KEY_ADMIN_TXS, JSON.stringify(merged.slice(0, 1000)));
          } catch {}
          return merged;
        });
      } else {
        setAdminTransactions((prev) => (prev.length > 0 ? prev : transactions));
      }
    } catch (err) {
      console.warn('Failed to load admin transactions:', err);
    }
  };

  const adminApproveRecharge = async (txId: string, userId: string, amount: number) => {
    const lockKey = `recharge-approve-${txId}`;
    if (activeFundOps.has(lockKey)) {
      showToast('Deposit approval is already in progress. Please wait.', 'info');
      return;
    }

    // Check if already completed or rejected in state
    const existing =
      adminTransactions.find(
        (t) =>
          t.id === txId ||
          String((t as any).sqlId || '') === txId ||
          t.referenceNo === txId ||
          t.utrNumber === txId
      ) ||
      transactions.find(
        (t) =>
          t.id === txId ||
          String((t as any).sqlId || '') === txId ||
          t.referenceNo === txId ||
          t.utrNumber === txId
      );
    if (existing && (existing.status === 'completed' || existing.status === 'rejected')) {
      showToast(`This deposit is already ${existing.status}!`, 'info');
      return;
    }
    const originalRef = existing?.referenceNo;
    const existingUtr = existing?.utrNumber;
    const sqlId = (existing as any)?.sqlId;

    activeFundOps.add(lockKey);
    try {
      // 1. Backend atomic approval & wallet credit with SQLite + Cloud SQL + backup idempotency
      const apiRes = await dbService.adminRechargeAction({
        action: 'approve',
        txId,
        originalReferenceNo: originalRef,
        referenceNo: originalRef,
        utrNumber: existingUtr,
        sqlId,
        userId,
        amount,
      });

      if (!apiRes || !apiRes.success) {
        showToast(apiRes?.message || 'Failed to approve deposit. Please try again.', 'error');
        return;
      }

      const settledStatus =
        apiRes.transaction?.status === 'rejected' ? 'rejected' : 'completed';

      const txBalUpdate: Partial<Transaction> =
        apiRes.transaction?.balanceAfter !== undefined
          ? {
              balanceAfter: apiRes.transaction.balanceAfter,
              rechargeBalanceAfter: apiRes.transaction.rechargeBalanceAfter,
              withdrawalBalanceAfter: apiRes.transaction.withdrawalBalanceAfter,
            }
          : apiRes.user
          ? buildUserBalanceSnapshot(apiRes.user) || {}
          : {};

      // 2. Sync to Firestore (across all matching copies by id, referenceNo, and utrNumber)
      try {
        await dbService.updateTransaction(
          txId,
          { status: settledStatus, ...txBalUpdate },
          originalRef,
          existingUtr
        );
      } catch (fsErr) {
        console.warn('Firestore recharge status sync warning:', fsErr);
      }

      const matchesTx = (t: Transaction) =>
        t.id === txId ||
        t.referenceNo === txId ||
        t.utrNumber === txId ||
        (Boolean(sqlId) && (String((t as any).sqlId || '') === String(sqlId) || t.id === String(sqlId))) ||
        (Boolean(originalRef) && (t.referenceNo === originalRef || t.utrNumber === originalRef)) ||
        (Boolean(existingUtr) && (t.utrNumber === existingUtr || t.referenceNo === existingUtr));

      setAdminTransactions((prev) =>
        deduplicateTransactions(
          prev.map((t) => (matchesTx(t) ? { ...t, status: settledStatus, ...txBalUpdate } : t))
        )
      );
      setTransactions((prev) => {
        const next = deduplicateTransactions(
          prev.map((t) => (matchesTx(t) ? { ...t, status: settledStatus, ...txBalUpdate } : t))
        );
        try {
          localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(next));
        } catch {}
        return next;
      });

      if (apiRes.alreadyProcessed) {
        showToast('This deposit was already approved previously (stale row synced).', 'info');
        return;
      }

      if (userId) {
        const targetUser = apiRes.user || (await dbService.getUser(userId));
        const newBal = targetUser && targetUser.rechargeBalance !== undefined
          ? Number(targetUser.rechargeBalance)
          : Number((((adminUsers.find(u => u.id === userId)?.rechargeBalance || 0) + amount)).toFixed(2));
        const nowIso = new Date().toISOString();

        try {
          await dbService.updateUser(userId, { rechargeBalance: newBal });
        } catch {}
        setAdminUsers((prev) =>
          prev.map((u) => (u.id === userId ? { ...u, rechargeBalance: newBal, updatedAt: nowIso } : u))
        );
        const curUser = userRef.current || user;
        if (curUser && curUser.id === userId) {
          lastUserActionTimestampRef.current = Date.now() + 30000;
          const nextUser = { ...curUser, rechargeBalance: newBal, updatedAt: nowIso };
          userRef.current = nextUser;
          setUser(nextUser);
          try {
            localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(nextUser));
          } catch {}
        }
      }
      showToast(`Add Money of $${amount} approved & credited to wallet!`, 'success');
    } finally {
      activeFundOps.delete(lockKey);
    }
  };

  const adminRejectRecharge = async (txId: string, reason?: string) => {
    const lockKey = `recharge-reject-${txId}`;
    if (activeFundOps.has(lockKey)) return;

    const existing =
      adminTransactions.find(
        (t) =>
          t.id === txId ||
          String((t as any).sqlId || '') === txId ||
          t.referenceNo === txId ||
          t.utrNumber === txId
      ) ||
      transactions.find(
        (t) =>
          t.id === txId ||
          String((t as any).sqlId || '') === txId ||
          t.referenceNo === txId ||
          t.utrNumber === txId
      );
    if (existing && (existing.status === 'rejected' || existing.status === 'completed')) {
      showToast(`Deposit is already ${existing.status}!`, 'info');
      return;
    }
    const originalRef = existing?.referenceNo;
    const existingUtr = existing?.utrNumber;
    const sqlId = (existing as any)?.sqlId;

    activeFundOps.add(lockKey);
    try {
      const apiRes = await dbService.adminRechargeAction({
        action: 'reject',
        txId,
        originalReferenceNo: originalRef,
        referenceNo: originalRef,
        utrNumber: existingUtr,
        sqlId,
        userId: existing?.userId,
        amount: existing?.amount,
        reason,
      });
      if (!apiRes || !apiRes.success) {
        showToast(apiRes?.message || 'Failed to reject deposit.', 'error');
        return;
      }
      try {
        await dbService.updateTransaction(txId, { status: 'rejected' }, originalRef, existingUtr);
      } catch {}
      const matchesTx = (t: Transaction) =>
        t.id === txId ||
        t.referenceNo === txId ||
        t.utrNumber === txId ||
        (Boolean(sqlId) && (String((t as any).sqlId || '') === String(sqlId) || t.id === String(sqlId))) ||
        (Boolean(originalRef) && (t.referenceNo === originalRef || t.utrNumber === originalRef)) ||
        (Boolean(existingUtr) && (t.utrNumber === existingUtr || t.referenceNo === existingUtr));
      setAdminTransactions((prev) =>
        deduplicateTransactions(
          prev.map((t) => (matchesTx(t) ? { ...t, status: 'rejected' } : t))
        )
      );
      setTransactions((prev) => {
        const next = deduplicateTransactions(
          prev.map((t) => (matchesTx(t) ? { ...t, status: 'rejected' } : t))
        );
        try {
          localStorage.setItem(STORAGE_KEY_TXS, JSON.stringify(next));
        } catch {}
        return next;
      });
      showToast(`Add Money rejected (${reason || 'Verification failed'})`, 'info');
    } finally {
      activeFundOps.delete(lockKey);
    }
  };

  const adminApproveWithdrawal = async (txId: string, utrInput?: string) => {
    const lockKey = `withdraw-approve-${txId}`;
    if (activeFundOps.has(lockKey)) {
      showToast('Withdrawal approval is already in progress.', 'info');
      return;
    }

    const existing =
      adminTransactions.find((t) => t.id === txId || t.referenceNo === txId) ||
      transactions.find((t) => t.id === txId || t.referenceNo === txId);
    if (existing && existing.status === 'completed') {
      showToast('This withdrawal is already approved and completed!', 'info');
      return;
    }

    const originalRef = existing?.referenceNo;
    const sqlId = (existing as any)?.sqlId;
    const cleanUtr = utrInput ? String(utrInput).trim() : '';

    activeFundOps.add(lockKey);
    try {
      // Keep referenceNo immutable (e.g. WTH...) and store UTR cleanly in utrNumber so keys NEVER split across DB/Firestore!
      const update: Partial<Transaction> = {
        status: 'completed',
        ...(cleanUtr ? { utrNumber: cleanUtr } : {}),
      };

      // 1. Sync to backend API & Cloud SQL with anti-double-click lock
      const apiRes = await dbService.adminWithdrawalAction({
        action: 'approve',
        txId,
        originalReferenceNo: originalRef,
        utrNumber: cleanUtr || undefined,
        sqlId,
        userId: existing?.userId,
        amount: existing?.amount,
      });

      // 2. Sync to ALL matching Firestore documents (using both txId and originalReferenceNo)
      await dbService.updateTransaction(txId, update, originalRef);

      // 3. Update in-memory admin & user transactions state immediately
      const matchesTx = (t: Transaction) =>
        t.id === txId ||
        t.referenceNo === txId ||
        (Boolean(originalRef) && t.referenceNo === originalRef) ||
        (sqlId !== undefined && (t as any).sqlId === sqlId);

      setAdminTransactions((prev) =>
        prev.map((t) => (matchesTx(t) ? { ...t, ...update } : t))
      );
      setTransactions((prev) =>
        prev.map((t) => (matchesTx(t) ? { ...t, ...update } : t))
      );

      if (apiRes.alreadyProcessed) {
        showToast('This withdrawal was already approved previously.', 'info');
        return;
      }

      showToast(`Withdrawal marked as Paid & Completed!${cleanUtr ? ` (UTR: ${cleanUtr})` : ''}`, 'success');
    } finally {
      activeFundOps.delete(lockKey);
    }
  };

  const adminRejectWithdrawal = async (txId: string, userId: string, amount: number, reason?: string) => {
    const lockKey = `withdraw-reject-${txId}`;
    if (activeFundOps.has(lockKey)) {
      showToast('Withdrawal rejection is already in progress.', 'info');
      return;
    }

    const existing =
      adminTransactions.find((t) => t.id === txId || t.referenceNo === txId) ||
      transactions.find((t) => t.id === txId || t.referenceNo === txId);
    if (existing && (existing.status === 'rejected' || existing.status === 'completed')) {
      showToast(`This withdrawal is already ${existing.status}! Duplicate refund cannot be applied.`, 'info');
      return;
    }

    const originalRef = existing?.referenceNo;
    const sqlId = (existing as any)?.sqlId;

    activeFundOps.add(lockKey);
    try {
      const update: Partial<Transaction> = { status: 'rejected' };
      const numAmount = Number(amount) || 0;

      // 1. Sync to backend API & Cloud SQL (which checks idempotency and refunds exactly once)
      const apiRes = await dbService.adminWithdrawalAction({
        action: 'reject',
        txId,
        originalReferenceNo: originalRef,
        sqlId,
        userId,
        amount: numAmount,
        reason,
      });

      const rejectBalUpdate: Partial<Transaction> =
        apiRes.transaction?.balanceAfter !== undefined
          ? {
              balanceAfter: apiRes.transaction.balanceAfter,
              rechargeBalanceAfter: apiRes.transaction.rechargeBalanceAfter,
              withdrawalBalanceAfter: apiRes.transaction.withdrawalBalanceAfter,
            }
          : apiRes.user
          ? buildUserBalanceSnapshot(apiRes.user) || {}
          : {};
      const fullRejectUpdate: Partial<Transaction> = { ...update, ...rejectBalUpdate };

      // 2. Sync to ALL matching Firestore documents
      await dbService.updateTransaction(txId, fullRejectUpdate, originalRef);

      // 3. Update admin transactions and user transactions state
      const matchesTx = (t: Transaction) =>
        t.id === txId ||
        t.referenceNo === txId ||
        (Boolean(originalRef) && t.referenceNo === originalRef) ||
        (sqlId !== undefined && (t as any).sqlId === sqlId);

      setAdminTransactions((prev) =>
        prev.map((t) => (matchesTx(t) ? { ...t, ...fullRejectUpdate } : t))
      );
      setTransactions((prev) =>
        prev.map((t) => (matchesTx(t) ? { ...t, ...fullRejectUpdate } : t))
      );

      if (apiRes.alreadyProcessed) {
        showToast('This withdrawal was already rejected previously. Duplicate refund prevented.', 'info');
        return;
      }

      // 4. Refund money back to user withdrawal balance in React state ONLY if not already processed
      if (userId && numAmount > 0) {
        let targetUser = adminUsers.find((u) => u.id === userId || u.phone === userId) || null;
        if (!targetUser) {
          targetUser = await dbService.getUser(userId);
        }

        if (targetUser) {
          const newBal = apiRes?.user && apiRes.user.withdrawalBalance !== undefined
            ? Number(apiRes.user.withdrawalBalance)
            : Number(((targetUser.withdrawalBalance || 0) + numAmount).toFixed(2));
          const nowIso = new Date().toISOString();

          await dbService.updateUser(targetUser.id, { withdrawalBalance: newBal });
          setAdminUsers((prev) =>
            prev.map((u) => (u.id === targetUser!.id || u.phone === targetUser!.phone ? { ...u, withdrawalBalance: newBal, updatedAt: nowIso } : u))
          );
          const curUser = userRef.current || user;
          if (curUser && (curUser.id === targetUser.id || curUser.phone === targetUser.phone)) {
            lastUserActionTimestampRef.current = Date.now() + 30000;
            const nextUser = { ...curUser, withdrawalBalance: newBal, updatedAt: nowIso };
            userRef.current = nextUser;
            setUser(nextUser);
            try {
              localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(nextUser));
            } catch {}
          }
        } else if (apiRes?.user) {
          setAdminUsers((prev) =>
            prev.map((u) => (u.id === apiRes.user.id || u.phone === apiRes.user.phone ? { ...u, ...apiRes.user } : u))
          );
          const curUser = userRef.current || user;
          if (curUser && (curUser.id === apiRes.user.id || curUser.phone === apiRes.user.phone)) {
            lastUserActionTimestampRef.current = Date.now() + 30000;
            const nextUser = { ...curUser, ...apiRes.user };
            userRef.current = nextUser;
            setUser(nextUser);
            try {
              localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(nextUser));
            } catch {}
          }
        }
      }
      showToast(`Withdrawal rejected & $${numAmount.toFixed(2)} refunded to user balance!`, 'info');
    } finally {
      activeFundOps.delete(lockKey);
    }
  };

  // Admin Investment Orders Control Center
  const loadAdminOrders = async () => {
    try {
      const list = await dbService.getAllOrders();
      if (Array.isArray(list)) {
        const delBlacklist = dbService.getDeletedOrderBlacklist();
        const cleanList = list.filter((o) => {
          const strId = String(o?.id || '').trim().toLowerCase();
          return o && o.id && !delBlacklist.has(strId);
        });
        setAdminOrders(cleanList);
      }
    } catch (err) {
      console.warn('Failed to load admin orders:', err);
    }
  };

  const adminApproveOrder = async (orderId: string) => {
    const res = await dbService.triggerOrderAction(orderId, { action: 'approve' });
    if (res.success && res.order) {
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      if (Array.isArray(res.commissionResult?.credited) && res.commissionResult.credited.length > 0) {
        applyCreditedCommissionsToState(res.commissionResult.credited);
      }
      showToast(`Order #${orderId} approved and activated! 24h cycle initiated.`, 'success');
    } else {
      showToast(res.message || 'Failed to approve order', 'error');
    }
  };

  const adminPauseOrder = async (orderId: string, reason?: string) => {
    const res = await dbService.triggerOrderAction(orderId, { action: 'pause', reason });
    if (res.success && res.order) {
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      showToast(`Order #${orderId} paused. Dividends stopped.`, 'info');
    } else {
      showToast(res.message || 'Failed to pause order', 'error');
    }
  };

  const adminResumeOrder = async (orderId: string) => {
    const res = await dbService.triggerOrderAction(orderId, { action: 'resume' });
    if (res.success && res.order) {
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      showToast(`Order #${orderId} resumed and active.`, 'success');
    } else {
      showToast(res.message || 'Failed to resume order', 'error');
    }
  };

  const adminCancelOrder = async (
    orderId: string,
    refundAmount?: number,
    refundWallet: 'rechargeBalance' | 'withdrawalBalance' = 'rechargeBalance',
    reason?: string
  ) => {
    const res = await dbService.triggerOrderAction(orderId, {
      action: 'cancel',
      refundAmount,
      refundWallet,
      reason,
    });
    if (res.success) {
      if (res.order) {
        setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      }
      if (res.transaction) {
        setAdminTransactions((prev) => prependTxUnique(prev, res.transaction!));
        if (user && res.transaction.userId === user.id) {
          setTransactions((prev) => prependTxUnique(prev, res.transaction!));
        }
      }
      if (res.user) {
        setAdminUsers((prev) => prev.map((u) => (u.id === res.user!.id ? { ...u, ...res.user! } : u)));
        if (user && res.user.id === user.id) {
          lastUserActionTimestampRef.current = Date.now() + 30000;
          const merged = { ...user, ...res.user };
          userRef.current = merged;
          setUser(merged);
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));
        }
      }
      await loadAdminUsers();
      showToast(res.message || `Order #${orderId} cancelled & refunded!`, 'success');
    } else {
      showToast(res.message || 'Failed to cancel order', 'error');
    }
  };

  const adminPayoutOrderDividend = async (orderId: string, customEarnings?: number) => {
    const res = await dbService.triggerOrderAction(orderId, { action: 'payout_dividend', customEarnings });
    if (res.success && res.order) {
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      if (res.transaction) {
        setAdminTransactions((prev) => prependTxUnique(prev, res.transaction!));
        if (user && res.transaction.userId === user.id) {
          setTransactions((prev) => prependTxUnique(prev, res.transaction!));
        }
      }
      if (res.user) {
        setAdminUsers((prev) => prev.map((u) => (u.id === res.user!.id ? { ...u, ...res.user! } : u)));
        if (user && res.user.id === user.id) {
          lastUserActionTimestampRef.current = Date.now() + 30000;
          const merged = { ...user, ...res.user };
          userRef.current = merged;
          setUser(merged);
          localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(merged));
        }
      }
      if (Array.isArray(res.commissionResult?.credited) && res.commissionResult.credited.length > 0) {
        applyCreditedCommissionsToState(res.commissionResult.credited);
      }
      await loadAdminUsers();
      showToast(res.message || `Dividend paid for Order #${orderId}!`, 'success');
    } else {
      showToast(res.message || 'Failed to payout dividend', 'error');
    }
  };

  const adminResetOrderTimer = async (orderId: string) => {
    const res = await dbService.triggerOrderAction(orderId, { action: 'reset_timer' });
    if (res.success && res.order) {
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order! : o)));
      showToast(`24-hour countdown reset! User can claim dividend right now.`, 'success');
    } else {
      showToast(res.message || 'Failed to reset cooldown', 'error');
    }
  };

  const adminUpdateOrder = async (orderId: string, updates: Partial<InvestmentOrder>) => {
    try {
      await dbService.updateOrder(orderId, updates);
      setAdminOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o)));
      showToast(`Order #${orderId} updated successfully!`, 'success');
    } catch {
      showToast('Failed to update order', 'error');
    }
  };

  const adminDeleteOrder = async (orderId: string) => {
    try {
      const cleanId = String(orderId).trim();
      await dbService.deleteOrder(cleanId);
      setAdminOrders((prev) => prev.filter((o) => String(o.id).trim().toLowerCase() !== cleanId.toLowerCase()));
      setOrders((prev) => {
        const remaining = prev.filter((o) => String(o.id).trim().toLowerCase() !== cleanId.toLowerCase());
        try {
          localStorage.setItem(STORAGE_KEY_ORDERS, JSON.stringify(remaining));
        } catch (e) {}
        return remaining;
      });
      showToast(`Order #${cleanId} deleted permanently from all databases!`, 'info');
    } catch {
      showToast('Failed to delete order', 'error');
    }
  };

  const updatePlatformSettings = async (newSettings: Partial<PlatformSettings>) => {
    const merged = { ...platformSettings, ...newSettings, updatedAtMs: Date.now() } as PlatformSettings;
    setPlatformSettings(merged);
    try {
      localStorage.setItem('nexa_platform_settings', JSON.stringify(merged));
    } catch (e) {}
    await Promise.all([
      dbService.savePlatformSettings(merged).catch(() => {}),
      fetch('/api/admin/otp-settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          smsGatewayActive: merged.smsGatewayActive !== false,
          smsGatewayProvider: merged.smsGatewayProvider || 'apitxt',
          smsSenderId: merged.smsSenderId || 'NEXAAI',
          smsAuthKey: merged.smsAuthKey || '',
          customSmsWebhookUrl: merged.customSmsWebhookUrl || '',
          otpValidityMinutes: merged.otpValidityMinutes || 5,
          enableMasterOtp: Boolean(merged.enableMasterOtp),
          masterFallbackOtp: merged.masterFallbackOtp || '888999',
          registrationOtpTemplate: merged.registrationOtpTemplate || '',
          forgotPasswordOtpTemplate: merged.forgotPasswordOtpTemplate || '',
          withdrawalOtpTemplate: merged.withdrawalOtpTemplate || '',
          p2pOtpTemplate: merged.p2pOtpTemplate || '',
          helpCenterUrl: merged.helpCenterUrl ?? '',
          helpCenterLinks: Array.isArray(merged.helpCenterLinks) ? merged.helpCenterLinks : [],
        }),
      }).catch(() => {}),
    ]);
  };

  const addProduct = async (product: InvestmentProduct) => {
    try {
      const updated = await dbService.saveProduct(product);
      setProducts(updated);
      showToast(`Investment product "${product.name}" saved in database!`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save product to database.', 'error');
    }
  };

  const updateProduct = async (product: InvestmentProduct) => {
    try {
      const updated = await dbService.saveProduct(product);
      setProducts(updated);
      showToast(`Investment product "${product.name}" updated in database!`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to update product in database.', 'error');
    }
  };

  const deleteProduct = async (productId: string) => {
    try {
      const updated = await dbService.deleteProduct(productId);
      setProducts(updated);
      showToast('Product permanently deleted from database', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete product from database.', 'error');
    }
  };

  const addNotice = async (notice: NoticeItem) => {
    await dbService.saveNotice(notice);
    setNotices((prev) => [notice, ...prev]);
    showToast('Official notice published!', 'success');
  };

  const deleteNotice = async (noticeId: string) => {
    await dbService.deleteNotice(noticeId);
    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
    showToast('Notice removed', 'info');
  };

  const addPromoCode = async (promo: CustomPromoCode) => {
    const res = await dbService.savePromoCode(promo);
    if (!res.success) {
      showToast(res.error || `Failed to save promo code ${promo.code}`, 'error');
      return;
    }
    const finalPromo = res.promoCode || promo;
    setPromoCodes((prev) => {
      const exists = prev.some((p) => p.id === finalPromo.id || p.code.toUpperCase() === finalPromo.code.toUpperCase());
      if (exists) {
        return prev.map((p) =>
          p.id === finalPromo.id || p.code.toUpperCase() === finalPromo.code.toUpperCase() ? finalPromo : p
        );
      }
      return [finalPromo, ...prev];
    });
    showToast(`Promo code ${finalPromo.code} saved (valid till tonight 11:59 PM IST)!`, 'success');
  };

  const deletePromoCode = async (promoId: string, promoCode?: string) => {
    const target = promoCodes.find(
      (p) => p.id === promoId || (promoCode && p.code.toUpperCase() === promoCode.toUpperCase())
    );
    const code = promoCode || target?.code;
    await dbService.deletePromoCode(promoId, code);
    setPromoCodes((prev) =>
      prev.filter((p) => p.id !== promoId && (!code || p.code.toUpperCase() !== code.toUpperCase()))
    );
    showToast(`Gift code "${code || promoId}" permanently deleted`, 'info');
  };

  // Sync verified JaduPe gateway credit into live client state + Firestore non-blockingly
  const applyJaduPePaymentSuccess = useCallback(
    (payload: { user?: Partial<User>; transaction?: Transaction }) => {
      if (payload.user) {
        const incomingUser = payload.user;
        setUser((prev) => {
          if (!prev) return prev;
          const nextUser: User = {
            ...prev,
            ...incomingUser,
            rechargeBalance:
              incomingUser.rechargeBalance !== undefined
                ? Number(incomingUser.rechargeBalance)
                : prev.rechargeBalance,
            withdrawalBalance:
              incomingUser.withdrawalBalance !== undefined
                ? Number(incomingUser.withdrawalBalance)
                : prev.withdrawalBalance,
            spinChances:
              incomingUser.spinChances !== undefined
                ? Number(incomingUser.spinChances)
                : prev.spinChances,
          };
          dbService.saveUser(nextUser).catch(() => {});
          return nextUser;
        });
      }

      if (payload.transaction) {
        const tx = payload.transaction;
        setTransactions((prev) => mergeTxListsSafe([prev, [tx]]));
        const targetUid = String(payload.user?.id || tx.userId || '').trim();
        if (targetUid) {
          dbService.saveTransaction(tx, targetUid).catch(() => {});
        }
      }
    },
    []
  );

  // Auto-verify returning JaduPe redirect (?jadupe_order_id=JP..., localStorage/sessionStorage)
  // AND automatically reconcile any pending JaduPe orders on login & tab focus
  const verifiedReturnJaduPeRef = useRef<string>('');
  const lastJaduPeReconcileRef = useRef<number>(0);

  const seenJaduPeTxIdsRef = useRef<Set<string>>(new Set());

  const runUserJaduPeReconcile = useCallback(
    async (uid: string, force = false) => {
      if (!uid) return;
      const now = Date.now();
      if (!force && now - lastJaduPeReconcileRef.current < 8000) return;
      lastJaduPeReconcileRef.current = now;
      try {
        const res = await fetch('/api/jadupe/reconcile-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ userId: uid }),
        });
        const rawText = await res.text();
        if (!rawText.trim() || /^<!doctype\s+html|^<html/i.test(rawText.trim())) return;
        const data = JSON.parse(rawText);
        if (!data?.success) return;

        const txs: Transaction[] = Array.isArray(data.transactions) ? data.transactions : [];
        const hasFreshCredit = Number(data.creditedCount || 0) > 0;

        // Check if server has a newer balance or unseen completed JaduPe transaction (e.g. settled by webhook/bg sweeper)
        if (hasFreshCredit) {
          if (txs.length > 0) {
            txs.forEach((tx, idx) => {
              seenJaduPeTxIdsRef.current.add(tx.id);
              applyJaduPePaymentSuccess({
                user: idx === 0 ? data.user : undefined,
                transaction: tx,
              });
            });
          } else if (data.user) {
            applyJaduPePaymentSuccess({ user: data.user });
          }
          try {
            sessionStorage.removeItem('nexa_pending_jadupe_order_id');
            localStorage.removeItem('nexa_pending_jadupe_order_id');
          } catch {}
          showToast(
            `JaduPe Payment Verified! $${Number(data.totalCreditedUsd || 0).toFixed(2)} credited to your wallet.`,
            'success'
          );
          try {
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
          } catch {}
        } else if (data.user || txs.length > 0) {
          if (data.user) {
            const incomingUser = data.user as Partial<User>;
            setUser((prev) => {
              if (!prev) return prev;
              const serverTs = Number(incomingUser.balanceUpdatedAt || 0);
              const localTs = Number(prev.balanceUpdatedAt || 0);
              const serverBal = Number(incomingUser.rechargeBalance ?? prev.rechargeBalance);
              const localBal = Number(prev.rechargeBalance || 0);
              if (serverTs > localTs || serverBal > localBal + 0.0001) {
                const nextUser: User = {
                  ...prev,
                  ...incomingUser,
                  rechargeBalance: serverBal,
                  spinChances:
                    incomingUser.spinChances !== undefined
                      ? Number(incomingUser.spinChances)
                      : prev.spinChances,
                };
                dbService.saveUser(nextUser).catch(() => {});
                return nextUser;
              }
              return prev;
            });
          }
          if (txs.length > 0) {
            setTransactions((prev) => mergeTxListsSafe([prev, txs]));
            txs.forEach((tx) => {
              if (!seenJaduPeTxIdsRef.current.has(tx.id)) {
                seenJaduPeTxIdsRef.current.add(tx.id);
                dbService.saveTransaction(tx, uid).catch(() => {});
              }
            });
          }
        }

        if (Array.isArray(data.settledShopOrders) && data.settledShopOrders.length > 0) {
          try {
            sessionStorage.removeItem('nexa_pending_jadupe_shop_order_id');
            localStorage.removeItem('nexa_pending_jadupe_shop_order_id');
          } catch {}
          showToast(
            `Shop Order Confirmed! Payment verified via JaduPe.`,
            'success'
          );
          try {
            confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
          } catch {}
        }
      } catch {}
    },
    [applyJaduPePaymentSuccess, showToast]
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !user?.id) return;
    const uid = user.id;

    // 1. Always reconcile any recent pending JaduPe orders for this user on load & on tab return
    runUserJaduPeReconcile(uid, true);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        runUserJaduPeReconcile(uid, false);
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    // 2. Also explicitly poll any direct return order ID (?jadupe_order_id=... or local/session storage)
    const params = new URLSearchParams(window.location.search);
    let storedShopJpId = '';
    try {
      storedShopJpId = String(
        sessionStorage.getItem('nexa_pending_jadupe_shop_order_id') ||
          localStorage.getItem('nexa_pending_jadupe_shop_order_id') ||
          ''
      ).trim();
    } catch {}
    const returnShopJpId = (params.get('jadupe_shop_order_id') || storedShopJpId).trim();
    if (returnShopJpId) {
      (async () => {
        try {
          const res = await fetch('/api/shop/orders/verify-jadupe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ jadupeOrderId: returnShopJpId }),
          });
          const txt = await res.text();
          if (txt.trim() && !/^<!doctype\s+html|^<html/i.test(txt.trim())) {
            const d = JSON.parse(txt);
            if (d?.status === 'COMPLETED') {
              try {
                sessionStorage.removeItem('nexa_pending_jadupe_shop_order_id');
                localStorage.removeItem('nexa_pending_jadupe_shop_order_id');
              } catch {}
              if (d.transaction) {
                applyJaduPePaymentSuccess({ transaction: d.transaction });
              }
              showToast('Shop Order Confirmed! Payment verified via JaduPe.', 'success');
              try {
                confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
              } catch {}
            } else if (d?.status === 'FAILED' || d?.status === 'EXPIRED') {
              try {
                sessionStorage.removeItem('nexa_pending_jadupe_shop_order_id');
                localStorage.removeItem('nexa_pending_jadupe_shop_order_id');
              } catch {}
            }
          }
          if (params.has('jadupe_shop_order_id')) {
            const cleaned = new URLSearchParams(window.location.search);
            cleaned.delete('jadupe_shop_order_id');
            const qs = cleaned.toString();
            window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
          }
        } catch {}
      })();
    }

    let storedOrderId = '';
    try {
      storedOrderId = String(
        sessionStorage.getItem('nexa_pending_jadupe_order_id') ||
          localStorage.getItem('nexa_pending_jadupe_order_id') ||
          ''
      ).trim();
    } catch {}
    const returnOrderId = (
      params.get('jadupe_order_id') ||
      (params.get('gateway') === 'jadupe' ? params.get('order_id') : '') ||
      storedOrderId
    ).trim();

    let cancelled = false;
    const clearPending = () => {
      try {
        sessionStorage.removeItem('nexa_pending_jadupe_order_id');
        localStorage.removeItem('nexa_pending_jadupe_order_id');
      } catch {}
      try {
        if (params.has('jadupe_order_id') || params.has('gateway')) {
          params.delete('jadupe_order_id');
          params.delete('gateway');
          const nextSearch = params.toString();
          const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
          window.history.replaceState({}, '', cleanUrl);
        }
      } catch {}
    };

    if (returnOrderId && verifiedReturnJaduPeRef.current !== returnOrderId) {
      verifiedReturnJaduPeRef.current = returnOrderId;
      (async () => {
        const maxAttempts = 6;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
          if (cancelled) return;
          try {
            const res = await fetch('/api/jadupe/check-status', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
              body: JSON.stringify({ orderId: returnOrderId, userId: uid }),
            });
            const rawText = await res.text();
            if (!rawText.trim() || /^<!doctype\s+html|^<html/i.test(rawText.trim())) {
              if (attempt === maxAttempts) {
                clearPending();
              }
            } else {
              const data = JSON.parse(rawText);
              if (data?.success && data?.status === 'COMPLETED') {
                clearPending();
                applyJaduPePaymentSuccess({
                  user: data.user,
                  transaction: data.transaction,
                });
                if (!data.alreadyProcessed) {
                  showToast(
                    data.credited
                      ? `JaduPe Payment Verified! $${Number(data.order?.amountUsd || 0).toFixed(2)} credited to your wallet.`
                      : 'JaduPe Payment Verified! Sent for Admin approval.',
                    'success'
                  );
                  try {
                    confetti({ particleCount: 70, spread: 60, origin: { y: 0.65 } });
                  } catch {}
                }
                return;
              }
              if (data?.status === 'FAILED' || data?.status === 'EXPIRED') {
                clearPending();
                showToast(data?.message || 'JaduPe payment was not completed.', 'error');
                return;
              }
              if (attempt === maxAttempts) {
                clearPending();
                if (params.has('jadupe_order_id')) {
                  showToast(
                    'Your JaduPe payment is being confirmed. Your wallet balance will update automatically once verified.',
                    'info'
                  );
                }
                return;
              }
            }
          } catch {
            if (attempt === maxAttempts) {
              clearPending();
              return;
            }
          }
          await new Promise((r) => setTimeout(r, 4000));
        }
      })();
    }

    return () => {
      cancelled = true;
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [user?.id, applyJaduPePaymentSuccess, showToast, runUserJaduPeReconcile]);

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        theme,
        setTheme,
        deviceMode,
        setDeviceMode,
        activeTab,
        setActiveTab,
        goBack,
        login,
        register,
        resetUserPassword,
        logout,
        updateNickname,
        updateUserAvatar,
        changeUserPassword,
        saveBankDetails,
        deleteBankDetails,
        lookupReferrer,
        activeReferrer,
        recharge,
        submitManualRecharge,
        applyJaduPePaymentSuccess,
        withdraw,
        lookupP2PRecipient,
        transferP2PFunds,
        investInProduct,
        claimDailyDividends,
        dailyCheckIn,
        spinWheelPrize,
        redeemGiftCode,
        dailyRedeemStatus,
        refreshDailyRedeemStatus,
        orders,
        refreshOrders,
        transactions,
        teamMembers,
        refreshTeamMembers,
        userKyc,
        refreshUserKyc,
        activeModal,
        openModal,
        closeModal,
        paymentFailedData,
        showPaymentFailedModal,
        closePaymentFailedModal,
        orderSuccessData,
        showOrderSuccessModal,
        closeOrderSuccessModal,
        rewardsModalTab,
        setRewardsModalTab,
        openRewardsModal,
        selectedProductForInvest,
        setSelectedProductForInvest,
        ecommerceOrders,
        createEcommerceOrder,
        selectedProductForCheckout,
        setSelectedProductForCheckout,
        supportMessages,
        sendSupportMessage,
        isSupportTyping,
        isCloudSynced,
        isAdminView,
        adminPortalMode,
        setIsAdminView,
        platformSettings,
        updatePlatformSettings,
        products,
        addProduct,
        updateProduct,
        deleteProduct,
        notices,
        addNotice,
        deleteNotice,
        promoCodes,
        addPromoCode,
        deletePromoCode,
        adminUsers,
        loadAdminUsers,
        adminCreateUser,
        adminUpdateUser,
        adminDeleteUser,
        adminManualBalanceAdjust,
        adminTransactions,
        loadAdminTransactions,
        adminApproveRecharge,
        adminRejectRecharge,
        adminApproveWithdrawal,
        adminRejectWithdrawal,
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
        getAvailableSpins,
        buyExtraSpinWithBalance,
        adminGrantExtraSpins,
        updateSpinPrizes,
        locationPermission,
        isLocationSharing,
        showLocationPrompt,
        openLocationPrompt,
        dismissLocationPrompt,
        enableLiveLocation,
        disableLiveLocation,
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used within an AppProvider');
  return context;
};
