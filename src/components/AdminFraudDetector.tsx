import React, { useState, useEffect, useCallback, useMemo, Suspense, lazy } from 'react';
import {
  ShieldAlert,
  RefreshCw,
  Search,
  Globe,
  Smartphone,
  CreditCard,
  Lock,
  Unlock,
  AlertTriangle,
  Activity,
  GitBranch,
  CheckCircle2,
  Loader2,
  Ban,
  Radio,
  ShieldBan,
  ShieldCheck,
  Wifi,
  Clock,
  X,
  MapPin,
  Navigation,
  Copy,
  ExternalLink,
} from 'lucide-react';
import { formatISTDateTime } from '../services/dbService';
const AdminLiveLocationMap = lazy(() =>
  import('./AdminLiveLocationMap').then((m) => ({ default: m.AdminLiveLocationMap }))
);

interface BriefUser {
  id: string;
  phone: string;
  nickname: string;
  status: string;
  role: string;
  rechargeBalance: number;
  withdrawalBalance: number;
  totalInvested: number;
  totalReferrals: number;
  invitedBy: string;
  inviterId: string;
  invitationCode: string;
  kycStatus: string;
  createdAt: string;
}

interface SharedIpCluster {
  ip: string;
  userCount: number;
  eventCount: number;
  latestAt: number;
  hasSelfReferral: boolean;
  hasBonusAbuse: boolean;
  promoRedeemersInCluster: number;
  users: BriefUser[];
}

interface SharedDeviceCluster {
  deviceKey: string;
  kind: 'DEVICE_ID' | 'BROWSER_FINGERPRINT';
  userCount: number;
  eventCount: number;
  latestAt: number;
  hasBonusAbuse: boolean;
  users: BriefUser[];
}

interface DuplicateFinancial {
  kind: 'BANK_ACCOUNT' | 'UPI_ID' | 'AADHAAR';
  identifierMasked: string;
  identifierKey: string;
  userCount: number;
  users: BriefUser[];
}

interface SelfReferralItem {
  id: string;
  inviter: BriefUser;
  invitee: BriefUser;
  matchType: 'SAME_IP' | 'SAME_DEVICE' | 'BOTH';
  sharedIps: string[];
  sharedDevices: string[];
}

interface SuspiciousUser extends BriefUser {
  riskScore: number;
  riskLevel: 'HIGH' | 'MEDIUM' | 'LOW';
  reasons: string[];
  linkedUserCount: number;
  linkedUserIds: string[];
  ips: string[];
  liveIp?: string;
  isOnline?: boolean;
  isProxySuspected?: boolean;
  isIpBlocked?: boolean;
  ipChanges24h?: number;
  deviceIds: string[];
  deviceFingerprints: string[];
  promoRedemptionsCount: number;
  lastSeenAt: number;
}

interface SecurityEventRow {
  id: number;
  userId: string;
  userPhone: string;
  userNickname: string;
  eventType: string;
  ipAddress: string;
  deviceId: string;
  deviceFingerprint: string;
  userAgent: string;
  meta?: Record<string, any>;
  createdAt: number;
}

interface LiveUserIpRow {
  userId: string;
  phone: string;
  nickname: string;
  status: string;
  role: string;
  currentIp: string;
  ipSubnet: string;
  previousIp: string;
  isProxySuspected: boolean;
  ipSource: string;
  deviceId: string;
  deviceFingerprint: string;
  userAgent: string;
  activeScreen: string;
  ipChanges24h: number;
  lastSeenAt: number;
  firstSeenAt: number;
  secondsAgo: number;
  isOnline: boolean;
  isRecent: boolean;
  presenceStatus: 'ONLINE' | 'RECENT' | 'OFFLINE';
  sharedLiveIpCount: number;
  isBlocked: boolean;
  blockReason: string;
  latitude: number | null;
  longitude: number | null;
  locationAccuracy: number | null;
  locationAddress: string;
  locationPermission: string;
  locationUpdatedAt: number;
  hasLiveLocation: boolean;
}

interface BlockedIpItem {
  ipAddress: string;
  reason: string;
  blockedBy: string;
  createdAt: number;
}

interface LiveIpSnapshot {
  serverTime: number;
  adminCurrentIp: string;
  adminIpSubnet: string;
  adminIpSource: string;
  adminProxySuspected: boolean;
  onlineUsersCount: number;
  recentUsersCount: number;
  liveLocationsCount?: number;
  totalTrackedUsers: number;
  blockedIpsCount: number;
  liveUsers: LiveUserIpRow[];
  blockedIps: BlockedIpItem[];
}

interface IpLookupResult {
  serverTime: number;
  query: string;
  normalizedIp: string;
  subnet: string;
  isPrivateIp: boolean;
  isBlocked: boolean;
  blockInfo: BlockedIpItem | null;
  recentRegistrations24h: number;
  liveUsersOnIp: Array<{
    userId: string;
    phone: string;
    nickname: string;
    status: string;
    currentIp: string;
    ipSubnet: string;
    isProxySuspected: boolean;
    activeScreen: string;
    ipChanges24h: number;
    lastSeenAt: number;
    isOnline: boolean;
  }>;
  historicalUsersOnIp: Array<{
    userId: string;
    phone: string;
    nickname: string;
    status: string;
    ipAddress: string;
    eventCount: number;
    lastEventAt: number;
    lastEventType: string;
  }>;
  recentEvents: SecurityEventRow[];
}

interface AntiFraudReport {
  generatedAt: number;
  summary: {
    totalUsers: number;
    trackedEventsCount: number;
    suspiciousUsersCount: number;
    highRiskUsersCount: number;
    sharedIpClusterCount: number;
    sharedDeviceClusterCount: number;
    duplicateBankCount: number;
    duplicateUpiCount: number;
    duplicateAadhaarCount: number;
    selfReferralCount: number;
    frozenUsersCount: number;
    onlineUsersCount?: number;
    blockedIpsCount?: number;
    proxySuspectedCount?: number;
  };
  sharedIpClusters: SharedIpCluster[];
  sharedDeviceClusters: SharedDeviceCluster[];
  duplicateFinancials: DuplicateFinancial[];
  selfReferrals: SelfReferralItem[];
  suspiciousUsers: SuspiciousUser[];
  recentEvents: SecurityEventRow[];
}

interface AdminFraudDetectorProps {
  adminPin: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
  onUsersMutated?: () => void;
  initialTrackUserId?: string | null;
}

type SubTab = 'live' | 'suspicious' | 'ip' | 'device' | 'financial' | 'selfref' | 'logs';
type LiveFilter = 'all' | 'online' | 'gps' | 'proxy' | 'hopping' | 'shared' | 'blocked';

function formatRelativeAgo(secondsAgo: number): string {
  if (secondsAgo < 10) return 'Just now';
  if (secondsAgo < 60) return `${secondsAgo}s ago`;
  const mins = Math.floor(secondsAgo / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export const AdminFraudDetector: React.FC<AdminFraudDetectorProps> = ({
  adminPin,
  showToast,
  onUsersMutated,
  initialTrackUserId,
}) => {
  const [report, setReport] = useState<AntiFraudReport | null>(null);
  const [liveSnapshot, setLiveSnapshot] = useState<LiveIpSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [liveLoading, setLiveLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subTab, setSubTab] = useState<SubTab>('live');
  const [liveFilter, setLiveFilter] = useState<LiveFilter>('all');
  const [autoRefreshLive, setAutoRefreshLive] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Instant IP Lookup state
  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<IpLookupResult | null>(null);

  // Manual IP Block form state
  const [manualBlockIp, setManualBlockIp] = useState('');
  const [manualBlockReason, setManualBlockReason] = useState('');

  // Live Location Map focus state
  const [focusedMapUserId, setFocusedMapUserId] = useState<string | null>(initialTrackUserId || null);
  const mapContainerRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialTrackUserId) {
      setSubTab('live');
      setFocusedMapUserId(initialTrackUserId);
      window.setTimeout(() => {
        mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 250);
    }
  }, [initialTrackUserId]);

  const handleFocusUserOnMap = useCallback((userId: string) => {
    setFocusedMapUserId(userId);
    mapContainerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const loadLiveIps = useCallback(
    async (silent = false) => {
      if (!silent) setLiveLoading(true);
      try {
        const res = await fetch('/api/admin/antifraud/live-ips', {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            'x-admin-pin': adminPin,
          },
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success) {
          setLiveSnapshot(data as LiveIpSnapshot);
        }
      } catch {
        // Keep existing snapshot on transient poll failure
      } finally {
        if (!silent) setLiveLoading(false);
      }
    },
    [adminPin]
  );

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/admin/antifraud/report', {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        const msg = data?.error || 'Failed to load anti-fraud report.';
        setError(msg);
        return;
      }
      setReport(data as AntiFraudReport);
    } catch {
      setError('Network error while scanning accounts for Fake IDs & IPs.');
    } finally {
      setLoading(false);
    }
  }, [adminPin]);

  useEffect(() => {
    loadReport();
    loadLiveIps();
  }, [loadReport, loadLiveIps]);

  // 5-second real-time auto-polling while on the Live IPs tab
  useEffect(() => {
    if (!autoRefreshLive || subTab !== 'live') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadLiveIps(true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoRefreshLive, subTab, loadLiveIps]);

  const handleBulkStatus = async (
    userIds: string[],
    targetStatus: 'frozen' | 'active',
    actionKey: string
  ) => {
    if (!userIds.length || busyKey) return;
    setBusyKey(actionKey);
    try {
      const res = await fetch('/api/admin/antifraud/freeze-bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({ userIds, status: targetStatus }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Failed to update account status.', 'error');
        return;
      }
      showToast(
        data.message ||
          (targetStatus === 'frozen'
            ? `${data.updatedCount} account(s) frozen.`
            : `${data.updatedCount} account(s) unfrozen.`),
        'success'
      );
      onUsersMutated?.();
      await Promise.all([loadReport(), loadLiveIps(true)]);
    } catch {
      showToast('Network error while updating account status.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleBlockIp = async (ip: string, reason?: string, actionKey?: string) => {
    const cleanIp = ip.trim();
    if (!cleanIp || busyKey) return;
    const key = actionKey || `block-${cleanIp}`;
    setBusyKey(key);
    try {
      const res = await fetch('/api/admin/antifraud/block-ip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({
          ip: cleanIp,
          reason: reason?.trim() || 'Blocked via Real-Time IP Security Monitor',
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Failed to block IP address.', 'error');
        return;
      }
      showToast(data.message || `IP ${cleanIp} blocked.`, 'success');
      setManualBlockIp('');
      setManualBlockReason('');
      await Promise.all([loadLiveIps(true), loadReport()]);
      if (lookupResult && (lookupResult.normalizedIp === cleanIp || lookupResult.query === cleanIp)) {
        runIpLookup(lookupResult.query);
      }
    } catch {
      showToast('Network error while blocking IP address.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const handleUnblockIp = async (ip: string, actionKey?: string) => {
    const cleanIp = ip.trim();
    if (!cleanIp || busyKey) return;
    const key = actionKey || `unblock-${cleanIp}`;
    setBusyKey(key);
    try {
      const res = await fetch('/api/admin/antifraud/unblock-ip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
        body: JSON.stringify({ ip: cleanIp }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Failed to unblock IP address.', 'error');
        return;
      }
      showToast(data.message || `IP ${cleanIp} unblocked.`, 'success');
      await Promise.all([loadLiveIps(true), loadReport()]);
      if (lookupResult && (lookupResult.normalizedIp === cleanIp || lookupResult.query === cleanIp)) {
        runIpLookup(lookupResult.query);
      }
    } catch {
      showToast('Network error while unblocking IP address.', 'error');
    } finally {
      setBusyKey(null);
    }
  };

  const runIpLookup = async (overrideIp?: string) => {
    const query = (overrideIp !== undefined ? overrideIp : lookupInput).trim();
    if (!query || query.length < 3) {
      showToast('Enter a valid IP address or subnet prefix to inspect.', 'error');
      return;
    }
    if (overrideIp !== undefined) {
      setLookupInput(overrideIp);
    }
    setLookupLoading(true);
    try {
      const qs = new URLSearchParams({ ip: query });
      const res = await fetch(`/api/admin/antifraud/ip-lookup?${qs.toString()}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'x-admin-pin': adminPin,
        },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'IP lookup failed.', 'error');
        return;
      }
      setLookupResult(data as IpLookupResult);
    } catch {
      showToast('Network error during IP lookup.', 'error');
    } finally {
      setLookupLoading(false);
    }
  };

  const blockedIpSet = useMemo(() => {
    return new Set((liveSnapshot?.blockedIps || []).map((b) => b.ipAddress));
  }, [liveSnapshot]);

  const q = searchQuery.trim().toLowerCase();

  const matchesUser = (u: BriefUser) => {
    if (!q) return true;
    return (
      u.phone.toLowerCase().includes(q) ||
      u.nickname.toLowerCase().includes(q) ||
      u.id.toLowerCase().includes(q) ||
      u.invitationCode.toLowerCase().includes(q)
    );
  };

  const handleRefreshUserAddress = useCallback(
    async (userId: string) => {
      try {
        const res = await fetch('/api/admin/antifraud/reverse-geocode', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'x-admin-pin': adminPin,
          },
          body: JSON.stringify({ userId }),
        });
        const data = await res.json().catch(() => null);
        if (res.status === 429 || data?.quotaExceeded) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          showToast('Google Maps free demo quota reached while looking up address.', 'error');
          return;
        }
        if (!res.ok || !data?.success) {
          showToast(data?.error || 'Could not refresh street address.', 'error');
          return;
        }
        await loadLiveIps(true);
        showToast(data.locationAddress ? 'Street address updated.' : 'Coordinates verified.', 'success');
      } catch {
        showToast('Network error while refreshing street address.', 'error');
      }
    },
    [adminPin, loadLiveIps, showToast]
  );

  const filteredLiveUsers = useMemo(() => {
    const rows = liveSnapshot?.liveUsers || [];
    return rows.filter((row) => {
      if (liveFilter === 'online' && !row.isOnline) return false;
      if (liveFilter === 'gps' && !row.hasLiveLocation) return false;
      if (liveFilter === 'proxy' && !row.isProxySuspected) return false;
      if (liveFilter === 'hopping' && row.ipChanges24h < 2) return false;
      if (liveFilter === 'shared' && row.sharedLiveIpCount < 2) return false;
      if (liveFilter === 'blocked' && !row.isBlocked) return false;
      if (!q) return true;
      return (
        row.currentIp.toLowerCase().includes(q) ||
        row.ipSubnet.toLowerCase().includes(q) ||
        row.previousIp.toLowerCase().includes(q) ||
        row.phone.toLowerCase().includes(q) ||
        row.nickname.toLowerCase().includes(q) ||
        row.userId.toLowerCase().includes(q) ||
        row.deviceId.toLowerCase().includes(q) ||
        row.activeScreen.toLowerCase().includes(q) ||
        (row.locationAddress || '').toLowerCase().includes(q)
      );
    });
  }, [liveSnapshot, liveFilter, q]);

  const filteredSuspicious = useMemo(() => {
    if (!report) return [];
    return report.suspiciousUsers.filter(
      (u) =>
        matchesUser(u) ||
        u.ips.some((ip) => ip.toLowerCase().includes(q)) ||
        (u.liveIp || '').toLowerCase().includes(q) ||
        u.deviceIds.some((d) => d.toLowerCase().includes(q)) ||
        u.reasons.some((r) => r.toLowerCase().includes(q))
    );
  }, [report, q]);

  const filteredIpClusters = useMemo(() => {
    if (!report) return [];
    return report.sharedIpClusters.filter(
      (c) => c.ip.toLowerCase().includes(q) || c.users.some(matchesUser)
    );
  }, [report, q]);

  const filteredDeviceClusters = useMemo(() => {
    if (!report) return [];
    return report.sharedDeviceClusters.filter(
      (c) => c.deviceKey.toLowerCase().includes(q) || c.users.some(matchesUser)
    );
  }, [report, q]);

  const filteredFinancials = useMemo(() => {
    if (!report) return [];
    return report.duplicateFinancials.filter(
      (d) => d.identifierMasked.toLowerCase().includes(q) || d.users.some(matchesUser)
    );
  }, [report, q]);

  const filteredSelfRefs = useMemo(() => {
    if (!report) return [];
    return report.selfReferrals.filter(
      (sr) =>
        matchesUser(sr.inviter) ||
        matchesUser(sr.invitee) ||
        sr.sharedIps.some((ip) => ip.toLowerCase().includes(q))
    );
  }, [report, q]);

  const filteredLogs = useMemo(() => {
    if (!report) return [];
    return report.recentEvents.filter(
      (ev) =>
        !q ||
        ev.ipAddress.toLowerCase().includes(q) ||
        ev.userPhone.toLowerCase().includes(q) ||
        ev.userNickname.toLowerCase().includes(q) ||
        ev.userId.toLowerCase().includes(q) ||
        ev.deviceId.toLowerCase().includes(q) ||
        ev.deviceFingerprint.toLowerCase().includes(q) ||
        ev.eventType.toLowerCase().includes(q)
    );
  }, [report, q]);

  const renderUserRow = (u: BriefUser, actionPrefix: string) => {
    const isFrozen = u.status === 'frozen' || u.status === 'suspended';
    const isAdmin = u.role === 'admin';
    const rowKey = `${actionPrefix}-${u.id}`;
    return (
      <div
        key={u.id}
        className="flex flex-wrap items-center justify-between gap-2.5 p-2.5 rounded-xl bg-slate-950/70 border border-slate-800/80"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-white">{u.nickname || 'User'}</span>
            <span className="text-[11px] font-mono text-slate-400">{u.phone}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                isFrozen
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                  : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
              }`}
            >
              {isFrozen ? 'FROZEN' : 'ACTIVE'}
            </span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                u.kycStatus === 'APPROVED'
                  ? 'bg-teal-500/15 text-teal-300'
                  : u.kycStatus === 'PENDING'
                  ? 'bg-amber-500/15 text-amber-300'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              KYC: {u.kycStatus === 'NOT_SUBMITTED' ? 'UNVERIFIED' : u.kycStatus}
            </span>
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-3 flex-wrap">
            <span>ID: <span className="font-mono text-slate-300">{u.id}</span></span>
            <span>Recharge: <span className="text-emerald-400 font-semibold">${u.rechargeBalance.toFixed(2)}</span></span>
            <span>Withdraw: <span className="text-amber-300 font-semibold">${u.withdrawalBalance.toFixed(2)}</span></span>
            <span>Invites: <span className="text-sky-300 font-semibold">{u.totalReferrals}</span></span>
          </div>
        </div>

        {!isAdmin && (
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => handleBulkStatus([u.id], isFrozen ? 'active' : 'frozen', rowKey)}
            className={`px-3 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50 ${
              isFrozen
                ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                : 'bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40'
            }`}
          >
            {busyKey === rowKey ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isFrozen ? (
              <Unlock className="w-3.5 h-3.5" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            <span>{isFrozen ? 'Unfreeze' : 'Freeze ID'}</span>
          </button>
        )}
      </div>
    );
  };

  const summary = report?.summary;
  const totalDupFin =
    (summary?.duplicateBankCount || 0) +
    (summary?.duplicateUpiCount || 0) +
    (summary?.duplicateAadhaarCount || 0);
  const onlineCount = liveSnapshot?.onlineUsersCount ?? summary?.onlineUsersCount ?? 0;
  const liveLocationsCount =
    liveSnapshot?.liveLocationsCount ??
    (liveSnapshot?.liveUsers || []).filter((u) => u.hasLiveLocation).length;
  const blockedCount = liveSnapshot?.blockedIpsCount ?? summary?.blockedIpsCount ?? 0;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="p-5 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-rose-950/35 border border-rose-500/30 shadow-xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-white">
                Hardened Real-Time IP, Live GPS & Fraud Security Monitor
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Live user GPS map & phone location tracking, spoof-resistant IP resolution, Proxy/VPN detection, IP blocking & multi-ID tracker
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                loadReport();
                loadLiveIps();
              }}
              disabled={loading || liveLoading}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-rose-950/40 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading || liveLoading ? 'animate-spin' : ''}`} />
              <span>Rescan Now</span>
            </button>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5 mt-4">
          <div className="p-3 rounded-xl bg-slate-950/70 border border-emerald-500/30">
            <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Live Online
            </div>
            <div className="text-xl font-black text-white mt-0.5">{onlineCount}</div>
            <div className="text-[10px] text-emerald-300/80">
              {liveLocationsCount} GPS live · {liveSnapshot?.recentUsersCount || 0} recent
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-rose-500/25">
            <div className="text-[10px] font-bold uppercase tracking-wider text-rose-400">Suspicious IDs</div>
            <div className="text-xl font-black text-white mt-0.5">{summary?.suspiciousUsersCount || 0}</div>
            <div className="text-[10px] text-rose-300/80">{summary?.highRiskUsersCount || 0} High Risk</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-red-500/30">
            <div className="text-[10px] font-bold uppercase tracking-wider text-red-400">Blocked IPs</div>
            <div className="text-xl font-black text-white mt-0.5">{blockedCount}</div>
            <div className="text-[10px] text-slate-400">Hard-enforced</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-amber-500/25">
            <div className="text-[10px] font-bold uppercase tracking-wider text-amber-400">Shared IPs</div>
            <div className="text-xl font-black text-white mt-0.5">{summary?.sharedIpClusterCount || 0}</div>
            <div className="text-[10px] text-slate-400">2+ IDs on 1 IP</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-orange-500/25">
            <div className="text-[10px] font-bold uppercase tracking-wider text-orange-400">Shared Devices</div>
            <div className="text-xl font-black text-white mt-0.5">{summary?.sharedDeviceClusterCount || 0}</div>
            <div className="text-[10px] text-slate-400">Same phone/browser</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-purple-500/25">
            <div className="text-[10px] font-bold uppercase tracking-wider text-purple-400">Dup Financial</div>
            <div className="text-xl font-black text-white mt-0.5">{totalDupFin}</div>
            <div className="text-[10px] text-slate-400">
              B:{summary?.duplicateBankCount || 0} · U:{summary?.duplicateUpiCount || 0} · A:{summary?.duplicateAadhaarCount || 0}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-700">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Frozen IDs</div>
            <div className="text-xl font-black text-white mt-0.5">{summary?.frozenUsersCount || 0}</div>
            <div className="text-[10px] text-slate-400">{summary?.trackedEventsCount || 0} IP logs</div>
          </div>
        </div>
      </div>

      {/* Sub-Tabs & Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'live' as SubTab, label: `Live IPs & GPS Map (${liveLocationsCount} GPS · ${onlineCount} Online)`, icon: Radio },
            { id: 'suspicious' as SubTab, label: `Suspicious (${report?.suspiciousUsers.length || 0})`, icon: AlertTriangle },
            { id: 'ip' as SubTab, label: `Shared IP (${report?.sharedIpClusters.length || 0})`, icon: Globe },
            { id: 'device' as SubTab, label: `Shared Device (${report?.sharedDeviceClusters.length || 0})`, icon: Smartphone },
            { id: 'financial' as SubTab, label: `Dup Bank/UPI/KYC (${report?.duplicateFinancials.length || 0})`, icon: CreditCard },
            { id: 'selfref' as SubTab, label: `Self-Referral (${report?.selfReferrals.length || 0})`, icon: GitBranch },
            { id: 'logs' as SubTab, label: `IP Audit Logs (${report?.recentEvents.length || 0})`, icon: Activity },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? tab.id === 'live'
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950/40'
                      : 'bg-rose-600 text-white shadow-md shadow-rose-950/40'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter phone, IP, subnet, Device ID..."
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Loading / Error */}
      {loading && !report && !liveSnapshot && (
        <div className="p-10 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col items-center justify-center gap-3 text-slate-400">
          <Loader2 className="w-7 h-7 animate-spin text-emerald-400" />
          <p className="text-xs font-semibold">Initializing Real-Time IP Monitor and Fraud Scanner...</p>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={loadReport}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* TAB 0: REAL-TIME LIVE IP MONITOR & INSTANT IP CHECKER */}
      {subTab === 'live' && (
        <div className="space-y-4">
          {/* Admin Live Network Bar + Auto-Refresh Control */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-emerald-500/30 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="text-xs font-extrabold text-emerald-300">REAL-TIME ACTIVE</span>
              </div>
              <div className="text-xs text-slate-300 flex items-center gap-2 flex-wrap">
                <Wifi className="w-4 h-4 text-sky-400 shrink-0" />
                <span>Your Admin IP:</span>
                <span className="font-mono font-bold text-amber-300">
                  {liveSnapshot?.adminCurrentIp || 'Checking...'}
                </span>
                {liveSnapshot?.adminIpSubnet && (
                  <span className="text-[11px] font-mono text-slate-400">
                    ({liveSnapshot.adminIpSubnet})
                  </span>
                )}
                {liveSnapshot?.adminIpSource && (
                  <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                    via {liveSnapshot.adminIpSource}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {liveSnapshot?.serverTime && (
                <span className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  Synced: {formatISTDateTime(liveSnapshot.serverTime)}
                </span>
              )}
              <button
                type="button"
                onClick={() => setAutoRefreshLive((v) => !v)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer ${
                  autoRefreshLive
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {autoRefreshLive ? 'Auto-Refresh: ON (5s)' : 'Auto-Refresh: PAUSED'}
              </button>
              <button
                type="button"
                onClick={() => loadLiveIps(false)}
                disabled={liveLoading}
                className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white text-[11px] font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${liveLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {/* Interactive Live User GPS Map */}
          <div ref={mapContainerRef}>
            <Suspense
              fallback={
                <div className="h-64 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-xs text-slate-400">
                  Loading live GPS map...
                </div>
              }
            >
              <AdminLiveLocationMap
                users={liveSnapshot?.liveUsers || []}
                focusedUserId={focusedMapUserId}
                onSelectUser={setFocusedMapUserId}
                onRefreshAddress={handleRefreshUserAddress}
              />
            </Suspense>
          </div>

          {/* Instant Real-Time IP / Subnet Checker */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-sky-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-400 flex items-center gap-1.5">
                  <Globe className="w-4 h-4" />
                  Instant Admin IP & Subnet Checker
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Check any exact IPv4/IPv6 or /24 subnet prefix in real time to inspect active users, registration count, and block status.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                runIpLookup();
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter IP or subnet prefix (e.g. 49.36.142.88 or 49.36.142)"
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {lookupLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>Check IP Now</span>
              </button>
              {lookupResult && (
                <button
                  type="button"
                  onClick={() => setLookupResult(null)}
                  className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </form>

            {/* Instant Lookup Results */}
            {lookupResult && (
              <div className="p-4 rounded-xl bg-slate-950/90 border border-sky-500/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-black font-mono text-amber-300">
                      {lookupResult.normalizedIp}
                    </span>
                    {lookupResult.subnet && (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-mono text-slate-300">
                        Subnet: {lookupResult.subnet}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        lookupResult.isBlocked
                          ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                          : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {lookupResult.isBlocked ? 'HARD-BLOCKED IP' : 'NOT BLOCKED'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] font-bold text-sky-300">
                      24h Signups: {lookupResult.recentRegistrations24h} / 2 Limit
                    </span>
                  </div>

                  {lookupResult.normalizedIp !== liveSnapshot?.adminCurrentIp && (
                    lookupResult.isBlocked ? (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleUnblockIp(lookupResult.normalizedIp, `lookup-unblock-${lookupResult.normalizedIp}`)}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Unblock IP</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleBlockIp(lookupResult.normalizedIp, 'Blocked via Instant IP Checker', `lookup-block-${lookupResult.normalizedIp}`)}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <ShieldBan className="w-3.5 h-3.5" />
                        <span>Block This IP</span>
                      </button>
                    )
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[11px] font-bold text-emerald-400">
                      Live / Recent Users on IP ({lookupResult.liveUsersOnIp.length})
                    </div>
                    {lookupResult.liveUsersOnIp.length === 0 ? (
                      <div className="text-[11px] text-slate-500">No active live sessions matched this IP/subnet.</div>
                    ) : (
                      lookupResult.liveUsersOnIp.map((lu) => (
                        <div key={lu.userId} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-slate-800/70 last:border-0">
                          <div>
                            <span className="font-bold text-white">{lu.nickname}</span>{' '}
                            <span className="font-mono text-slate-400">{lu.phone}</span>
                            <div className="text-[10px] text-slate-500">
                              IP: {lu.currentIp} · Screen: {lu.activeScreen}
                            </div>
                          </div>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${lu.isOnline ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'}`}>
                            {lu.isOnline ? 'ONLINE' : 'OFFLINE'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                    <div className="text-[11px] font-bold text-amber-400">
                      Historical Accounts Seen ({lookupResult.historicalUsersOnIp.length})
                    </div>
                    {lookupResult.historicalUsersOnIp.length === 0 ? (
                      <div className="text-[11px] text-slate-500">No historical security events recorded for this IP/subnet.</div>
                    ) : (
                      lookupResult.historicalUsersOnIp.map((hu) => (
                        <div key={hu.userId} className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-slate-800/70 last:border-0">
                          <div>
                            <span className="font-bold text-white">{hu.nickname}</span>{' '}
                            <span className="font-mono text-slate-400">{hu.phone}</span>
                            <div className="text-[10px] text-slate-500">
                              {hu.eventCount} events · Last: {hu.lastEventType} ({formatISTDateTime(hu.lastEventAt)})
                            </div>
                          </div>
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${hu.status === 'frozen' ? 'bg-rose-500/20 text-rose-300' : 'bg-slate-800 text-slate-300'}`}>
                            {hu.status.toUpperCase()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Live Filter Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {[
              { id: 'all' as LiveFilter, label: `All Tracked (${liveSnapshot?.liveUsers.length || 0})` },
              { id: 'online' as LiveFilter, label: `Online Now (${onlineCount})` },
              { id: 'gps' as LiveFilter, label: `GPS Live (${liveLocationsCount})` },
              {
                id: 'proxy' as LiveFilter,
                label: `Proxy / VPN (${(liveSnapshot?.liveUsers || []).filter((u) => u.isProxySuspected).length})`,
              },
              {
                id: 'hopping' as LiveFilter,
                label: `IP Hopping (${(liveSnapshot?.liveUsers || []).filter((u) => u.ipChanges24h >= 2).length})`,
              },
              {
                id: 'shared' as LiveFilter,
                label: `Shared Live IP (${(liveSnapshot?.liveUsers || []).filter((u) => u.sharedLiveIpCount >= 2).length})`,
              },
              {
                id: 'blocked' as LiveFilter,
                label: `Blocked IP (${(liveSnapshot?.liveUsers || []).filter((u) => u.isBlocked).length})`,
              },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLiveFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  liveFilter === f.id
                    ? 'bg-emerald-600/25 border border-emerald-500/45 text-emerald-200'
                    : 'bg-slate-900 border border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Live Real-Time User IP & GPS Table */}
          <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950/80 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-3 px-3">Presence</th>
                    <th className="py-3 px-3">User & Screen</th>
                    <th className="py-3 px-3">Live GPS Location</th>
                    <th className="py-3 px-3">Real-Time IP & Subnet</th>
                    <th className="py-3 px-3">Security Signals</th>
                    <th className="py-3 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-xs">
                  {filteredLiveUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-slate-500">
                        No users match this real-time filter yet. Live IP and GPS sessions appear automatically when users log in.
                      </td>
                    </tr>
                  ) : (
                    filteredLiveUsers.map((row) => {
                      const isFrozen = row.status === 'frozen' || row.status === 'suspended';
                      const isAdminIp = row.currentIp === liveSnapshot?.adminCurrentIp;
                      const freezeKey = `live-freeze-${row.userId}`;
                      const ipActKey = `live-ip-${row.userId}-${row.currentIp}`;
                      return (
                        <tr key={row.userId} className="hover:bg-slate-800/35">
                          <td className="py-3 px-3 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`w-2 h-2 rounded-full ${
                                  row.isOnline
                                    ? 'bg-emerald-400 animate-pulse'
                                    : row.isRecent
                                    ? 'bg-amber-400'
                                    : 'bg-slate-600'
                                }`}
                              />
                              <span
                                className={`text-[10px] font-black ${
                                  row.isOnline
                                    ? 'text-emerald-300'
                                    : row.isRecent
                                    ? 'text-amber-300'
                                    : 'text-slate-400'
                                }`}
                              >
                                {row.isOnline ? 'ONLINE NOW' : row.isRecent ? 'RECENT' : 'OFFLINE'}
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {formatRelativeAgo(row.secondsAgo)}
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-bold text-white">{row.nickname}</span>
                              {isFrozen && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[9px] font-bold">
                                  FROZEN
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] font-mono text-slate-400">
                              {row.phone || '—'} · ID: {row.userId}
                            </div>
                            <div className="text-[10px] text-sky-400/90 mt-0.5">
                              Screen: <span className="font-mono">{row.activeScreen}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 max-w-[260px]">
                            {row.hasLiveLocation && row.latitude !== null && row.longitude !== null ? (
                              <div className="space-y-1.5">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 text-[9px] font-black">
                                    <MapPin className="w-2.5 h-2.5" />
                                    GPS LIVE
                                  </span>
                                  {row.locationAccuracy !== null && (
                                    <span className="text-[10px] font-mono text-slate-400">
                                      ±{row.locationAccuracy}m
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-200 font-medium line-clamp-2 leading-snug">
                                  {row.locationAddress || `${row.latitude.toFixed(5)}, ${row.longitude.toFixed(5)}`}
                                </div>
                                <div className="flex items-center gap-1 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => handleFocusUserOnMap(row.userId)}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-600/25 hover:bg-teal-600/40 border border-teal-500/40 text-teal-200 text-[10px] font-bold transition-colors cursor-pointer"
                                  >
                                    <Navigation className="w-2.5 h-2.5" />
                                    <span>View on Map</span>
                                  </button>
                                  <a
                                    href={`https://www.google.com/maps?q=${row.latitude},${row.longitude}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-600/25 hover:bg-sky-600/40 border border-sky-500/40 text-sky-200 text-[10px] font-bold transition-colors"
                                    title="Open live GPS coordinates directly in Google Maps"
                                  >
                                    <ExternalLink className="w-2.5 h-2.5" />
                                    <span>Maps Link</span>
                                  </a>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const liveUrl = `${window.location.origin}/admin?trackUser=${encodeURIComponent(row.userId)}`;
                                      navigator.clipboard?.writeText(liveUrl);
                                      showToast(`Live tracking link copied for ${row.nickname || row.phone}!`, 'info');
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[10px] font-bold transition-colors cursor-pointer"
                                    title="Copy direct live tracking link"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                    <span>Copy Link</span>
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <span
                                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                                    row.locationPermission === 'denied'
                                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/35'
                                      : row.locationPermission === 'revoked'
                                      ? 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                                  }`}
                                >
                                  {row.locationPermission === 'denied'
                                    ? 'GPS DENIED'
                                    : row.locationPermission === 'revoked'
                                    ? 'USER REVOKED'
                                    : row.locationPermission === 'unsupported'
                                    ? 'NO GPS'
                                    : 'WAITING GPS'}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const liveUrl = `${window.location.origin}/admin?trackUser=${encodeURIComponent(row.userId)}`;
                                      navigator.clipboard?.writeText(liveUrl);
                                      showToast(`Live tracking link copied for ${row.nickname || row.phone}!`, 'info');
                                    }}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-[10px] font-bold transition-colors cursor-pointer"
                                  >
                                    <Copy className="w-2.5 h-2.5" />
                                    <span>Copy Link</span>
                                  </button>
                                </div>
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => runIpLookup(row.currentIp)}
                              title="Click to inspect this IP address"
                              className="font-mono font-bold text-amber-300 hover:text-amber-200 underline decoration-dotted cursor-pointer text-xs"
                            >
                              {row.currentIp}
                            </button>
                            <div className="text-[10px] font-mono text-slate-400 mt-0.5">
                              {row.ipSubnet || '—'} {row.ipSource ? `· ${row.ipSource}` : ''}
                            </div>
                            {row.previousIp && row.previousIp !== row.currentIp && (
                              <div className="text-[10px] font-mono text-orange-300/90">
                                Prev IP: {row.previousIp}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap gap-1">
                              {row.isBlocked && (
                                <span className="px-2 py-0.5 rounded bg-red-500/25 border border-red-500/40 text-red-200 text-[10px] font-black">
                                  BLOCKED IP
                                </span>
                              )}
                              {row.isProxySuspected && (
                                <span className="px-2 py-0.5 rounded bg-purple-500/25 border border-purple-500/40 text-purple-200 text-[10px] font-bold">
                                  PROXY / VPN
                                </span>
                              )}
                              {row.ipChanges24h >= 2 && (
                                <span className="px-2 py-0.5 rounded bg-orange-500/25 border border-orange-500/40 text-orange-200 text-[10px] font-bold">
                                  IP HOPPING ({row.ipChanges24h}x/24h)
                                </span>
                              )}
                              {row.sharedLiveIpCount >= 2 && (
                                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-200 text-[10px] font-bold">
                                  SHARED IP ({row.sharedLiveIpCount} IDs)
                                </span>
                              )}
                              {!row.isBlocked &&
                                !row.isProxySuspected &&
                                row.ipChanges24h < 2 &&
                                row.sharedLiveIpCount < 2 && (
                                  <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300/90 text-[10px] font-semibold">
                                    Clean Signal
                                  </span>
                                )}
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!isAdminIp && row.currentIp !== 'unknown' && (
                                row.isBlocked ? (
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() => handleUnblockIp(row.currentIp, ipActKey)}
                                    className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Unblock IP
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyKey !== null}
                                    onClick={() =>
                                      handleBlockIp(
                                        row.currentIp,
                                        `Blocked from live session of ${row.nickname} (${row.phone || row.userId})`,
                                        ipActKey
                                      )
                                    }
                                    className="px-2.5 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/35 border border-red-500/40 text-red-300 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                  >
                                    Block IP
                                  </button>
                                )
                              )}
                              {row.role !== 'admin' && (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() =>
                                    handleBulkStatus([row.userId], isFrozen ? 'active' : 'frozen', freezeKey)
                                  }
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer disabled:opacity-50 ${
                                    isFrozen
                                      ? 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/40'
                                      : 'bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40'
                                  }`}
                                >
                                  {isFrozen ? 'Unfreeze' : 'Freeze ID'}
                                </button>
                              )}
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

          {/* Hard-Blocked IP Manager */}
          <div className="p-4 rounded-2xl bg-slate-900 border border-red-500/30 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-red-400 flex items-center gap-1.5">
                  <ShieldBan className="w-4 h-4" />
                  Hard-Blocked IP Enforcement List ({liveSnapshot?.blockedIps.length || 0})
                </h3>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Blocked IPs are rejected server-side on signup, OTP, login, withdrawal, P2P transfers, add money, and gift code redemptions.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleBlockIp(manualBlockIp, manualBlockReason, 'manual-block-ip');
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2"
            >
              <input
                type="text"
                value={manualBlockIp}
                onChange={(e) => setManualBlockIp(e.target.value)}
                placeholder="IP address to block (e.g. 49.36.142.88)"
                className="sm:col-span-4 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
              />
              <input
                type="text"
                value={manualBlockReason}
                onChange={(e) => setManualBlockReason(e.target.value)}
                placeholder="Reason (e.g. Fake multi-account farm / VPN abuse)"
                className="sm:col-span-5 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-red-500"
              />
              <button
                type="submit"
                disabled={!manualBlockIp.trim() || busyKey !== null}
                className="sm:col-span-3 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <ShieldBan className="w-3.5 h-3.5" />
                <span>Hard-Block IP</span>
              </button>
            </form>

            {(liveSnapshot?.blockedIps || []).length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-center text-xs text-slate-500">
                No IP addresses are currently blocked.
              </div>
            ) : (
              <div className="space-y-2">
                {(liveSnapshot?.blockedIps || []).map((b) => (
                  <div
                    key={b.ipAddress}
                    className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-950/80 border border-red-500/25"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-black text-red-300">{b.ipAddress}</span>
                        <span className="text-[11px] text-slate-300">{b.reason}</span>
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Blocked by {b.blockedBy} · {formatISTDateTime(b.createdAt)}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busyKey !== null}
                      onClick={() => handleUnblockIp(b.ipAddress, `list-unblock-${b.ipAddress}`)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>Unblock</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: SUSPICIOUS USERS RANKED */}
      {report && subTab === 'suspicious' && (
        <div className="space-y-3">
          {filteredSuspicious.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="text-sm font-bold text-white">No Suspicious Fake IDs Found</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                As users log in, register, submit KYC, or redeem gift codes, their IP, proxy headers, and device fingerprints are analyzed automatically and flagged matches appear here.
              </p>
            </div>
          ) : (
            filteredSuspicious.map((u) => {
              const isFrozen = u.status === 'frozen' || u.status === 'suspended';
              const isHigh = u.riskLevel === 'HIGH';
              const rowKey = `susp-${u.id}`;
              return (
                <div
                  key={u.id}
                  className={`p-4 rounded-2xl bg-slate-900 border shadow-lg space-y-3 ${
                    isHigh ? 'border-rose-500/45' : 'border-amber-500/35'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-black ${
                            isHigh
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          RISK {u.riskScore}/100 ({u.riskLevel})
                        </span>
                        <span className="text-sm font-extrabold text-white">{u.nickname}</span>
                        <span className="text-xs font-mono text-slate-300">{u.phone}</span>
                        {u.isOnline && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                            ONLINE NOW
                          </span>
                        )}
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                            isFrozen
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {isFrozen ? 'FROZEN' : 'ACTIVE'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-400 flex items-center gap-3 flex-wrap">
                        <span>ID: <span className="font-mono text-slate-300">{u.id}</span></span>
                        <span>Linked Fake Peers: <span className="text-rose-300 font-bold">{u.linkedUserCount}</span></span>
                        <span>Recharge: <span className="text-emerald-400 font-bold">${u.rechargeBalance.toFixed(2)}</span></span>
                        <span>Withdraw: <span className="text-amber-300 font-bold">${u.withdrawalBalance.toFixed(2)}</span></span>
                        <span>KYC: <span className="text-sky-300 font-bold">{u.kycStatus}</span></span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {u.liveIp && u.liveIp !== liveSnapshot?.adminCurrentIp && u.liveIp !== 'unknown' && (
                        blockedIpSet.has(u.liveIp) ? (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => handleUnblockIp(u.liveIp!, `susp-unblock-${u.id}`)}
                            className="px-3 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Unblock IP
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => handleBlockIp(u.liveIp!, `High-risk user ${u.nickname} (${u.phone})`, `susp-block-${u.id}`)}
                            className="px-3 py-2 rounded-xl bg-red-600/25 hover:bg-red-600/40 border border-red-500/40 text-red-200 text-xs font-bold cursor-pointer disabled:opacity-50"
                          >
                            Block IP
                          </button>
                        )
                      )}
                      {u.role !== 'admin' && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() =>
                            handleBulkStatus([u.id], isFrozen ? 'active' : 'frozen', rowKey)
                          }
                          className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                            isFrozen
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                              : 'bg-rose-600 hover:bg-rose-500 text-white'
                          }`}
                        >
                          {busyKey === rowKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isFrozen ? (
                            <Unlock className="w-3.5 h-3.5" />
                          ) : (
                            <Ban className="w-3.5 h-3.5" />
                          )}
                          <span>{isFrozen ? 'Unfreeze Account' : 'Freeze Fake ID'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Reasons */}
                  <div className="flex flex-wrap gap-1.5">
                    {u.reasons.map((r, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-lg bg-rose-950/60 border border-rose-500/30 text-[11px] font-semibold text-rose-200"
                      >
                        {r}
                      </span>
                    ))}
                  </div>

                  {/* IPs & Devices */}
                  {(u.ips.length > 0 || u.deviceIds.length > 0) && (
                    <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                      {u.ips.length > 0 && (
                        <div>
                          IPs:{' '}
                          <span className="font-mono text-amber-300">{u.ips.join(', ')}</span>
                        </div>
                      )}
                      {u.deviceIds.length > 0 && (
                        <div>
                          Devices:{' '}
                          <span className="font-mono text-sky-300">
                            {u.deviceIds.map((d) => d.slice(0, 14)).join(', ')}
                          </span>
                        </div>
                      )}
                      {u.lastSeenAt > 0 && (
                        <div>Last Active: {formatISTDateTime(u.lastSeenAt)}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: SHARED IP CLUSTERS */}
      {report && subTab === 'ip' && (
        <div className="space-y-3">
          {filteredIpClusters.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              No shared IP clusters (2+ accounts on the same IP) detected yet.
            </div>
          ) : (
            filteredIpClusters.map((cluster) => {
              const activeIds = cluster.users
                .filter((u) => u.role !== 'admin' && u.status !== 'frozen' && u.status !== 'suspended')
                .map((u) => u.id);
              const bulkKey = `ip-freeze-${cluster.ip}`;
              const isIpBlocked = blockedIpSet.has(cluster.ip);
              const isAdminIp = cluster.ip === liveSnapshot?.adminCurrentIp;
              return (
                <div
                  key={cluster.ip}
                  className="p-4 rounded-2xl bg-slate-900 border border-amber-500/35 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="w-8 h-8 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center">
                        <Globe className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-black font-mono text-amber-300">{cluster.ip}</span>
                          <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                            {cluster.userCount} ACCOUNTS ON SAME IP
                          </span>
                          {isIpBlocked && (
                            <span className="px-2 py-0.5 rounded bg-red-500/25 text-red-200 text-[10px] font-bold">
                              HARD-BLOCKED IP
                            </span>
                          )}
                          {cluster.hasSelfReferral && (
                            <span className="px-2 py-0.5 rounded bg-rose-500/25 text-rose-200 text-[10px] font-bold">
                              SELF-REFERRAL RING
                            </span>
                          )}
                          {cluster.hasBonusAbuse && (
                            <span className="px-2 py-0.5 rounded bg-purple-500/25 text-purple-200 text-[10px] font-bold">
                              GIFT CODE ABUSE ({cluster.promoRedeemersInCluster} IDs)
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {cluster.eventCount} tracked events · Last seen {formatISTDateTime(cluster.latestAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      {!isAdminIp && (
                        isIpBlocked ? (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() => handleUnblockIp(cluster.ip, `cluster-unblock-${cluster.ip}`)}
                            className="px-3 py-2 rounded-xl bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Unblock IP</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey !== null}
                            onClick={() =>
                              handleBlockIp(
                                cluster.ip,
                                `Shared IP Cluster (${cluster.userCount} accounts)`,
                                `cluster-block-${cluster.ip}`
                              )
                            }
                            className="px-3 py-2 rounded-xl bg-red-600/25 hover:bg-red-600/40 border border-red-500/40 text-red-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            <ShieldBan className="w-3.5 h-3.5" />
                            <span>Block IP</span>
                          </button>
                        )
                      )}
                      {activeIds.length > 0 && (
                        <button
                          type="button"
                          disabled={busyKey !== null}
                          onClick={() => handleBulkStatus(activeIds, 'frozen', bulkKey)}
                          className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {busyKey === bulkKey ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Ban className="w-3.5 h-3.5" />
                          )}
                          <span>Freeze All {activeIds.length} Active IDs</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {cluster.users.map((u) => renderUserRow(u, `ip-${cluster.ip}`))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 3: SHARED DEVICE CLUSTERS */}
      {report && subTab === 'device' && (
        <div className="space-y-3">
          {filteredDeviceClusters.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              No shared device or browser clusters (2+ accounts on the same device) detected yet.
            </div>
          ) : (
            filteredDeviceClusters.map((cluster) => {
              const activeIds = cluster.users
                .filter((u) => u.role !== 'admin' && u.status !== 'frozen' && u.status !== 'suspended')
                .map((u) => u.id);
              const bulkKey = `dev-freeze-${cluster.kind}-${cluster.deviceKey}`;
              return (
                <div
                  key={`${cluster.kind}-${cluster.deviceKey}`}
                  className="p-4 rounded-2xl bg-slate-900 border border-orange-500/35 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <div className="w-8 h-8 rounded-lg bg-orange-500/15 text-orange-400 flex items-center justify-center">
                        <Smartphone className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-black font-mono text-orange-300">
                            {cluster.deviceKey}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-orange-500/20 text-orange-200 text-[10px] font-bold">
                            {cluster.kind === 'DEVICE_ID' ? 'EXACT SAME DEVICE' : 'SAME BROWSER FINGERPRINT'} ({cluster.userCount} IDs)
                          </span>
                          {cluster.hasBonusAbuse && (
                            <span className="px-2 py-0.5 rounded bg-purple-500/25 text-purple-200 text-[10px] font-bold">
                              GIFT CODE ABUSE
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {cluster.eventCount} events · Last seen {formatISTDateTime(cluster.latestAt)}
                        </div>
                      </div>
                    </div>

                    {activeIds.length > 0 && (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleBulkStatus(activeIds, 'frozen', bulkKey)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {busyKey === bulkKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Ban className="w-3.5 h-3.5" />
                        )}
                        <span>Freeze All {activeIds.length} IDs</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {cluster.users.map((u) => renderUserRow(u, `dev-${cluster.deviceKey}`))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: DUPLICATE BANK / UPI / AADHAAR */}
      {report && subTab === 'financial' && (
        <div className="space-y-3">
          {filteredFinancials.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              No duplicate Bank Accounts, UPI IDs, or Aadhaar numbers found across multiple accounts.
            </div>
          ) : (
            filteredFinancials.map((item) => {
              const activeIds = item.users
                .filter((u) => u.role !== 'admin' && u.status !== 'frozen' && u.status !== 'suspended')
                .map((u) => u.id);
              const bulkKey = `fin-freeze-${item.identifierKey}`;
              return (
                <div
                  key={item.identifierKey}
                  className="p-4 rounded-2xl bg-slate-900 border border-purple-500/35 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-purple-500/15 text-purple-400 flex items-center justify-center">
                        <CreditCard className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 text-[10px] font-bold">
                            DUPLICATE {item.kind.replace('_', ' ')}
                          </span>
                          <span className="text-sm font-black font-mono text-white">
                            {item.identifierMasked}
                          </span>
                          <span className="text-xs text-rose-300 font-bold">
                            ({item.userCount} accounts linked)
                          </span>
                        </div>
                      </div>
                    </div>

                    {activeIds.length > 0 && (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleBulkStatus(activeIds, 'frozen', bulkKey)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {busyKey === bulkKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Ban className="w-3.5 h-3.5" />
                        )}
                        <span>Freeze All {activeIds.length} IDs</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2">
                    {item.users.map((u) => renderUserRow(u, `fin-${item.identifierKey}`))}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 5: SELF-REFERRAL ALERTS */}
      {report && subTab === 'selfref' && (
        <div className="space-y-3">
          {filteredSelfRefs.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
              No self-referrals (inviter and invitee on the same IP/device) detected yet.
            </div>
          ) : (
            filteredSelfRefs.map((sr) => {
              const pairActiveIds = [sr.inviter, sr.invitee]
                .filter((u) => u.role !== 'admin' && u.status !== 'frozen' && u.status !== 'suspended')
                .map((u) => u.id);
              const bulkKey = `sr-freeze-${sr.id}`;
              return (
                <div
                  key={sr.id}
                  className="p-4 rounded-2xl bg-slate-900 border border-cyan-500/35 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <GitBranch className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs font-extrabold text-white">Self-Referral Ring</span>
                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                        MATCH: {sr.matchType}
                      </span>
                      {sr.sharedIps.length > 0 && (
                        <span className="text-[11px] font-mono text-amber-300">
                          IP: {sr.sharedIps.join(', ')}
                        </span>
                      )}
                      {sr.sharedDevices.length > 0 && (
                        <span className="text-[11px] font-mono text-sky-300">
                          Device: {sr.sharedDevices.join(', ')}
                        </span>
                      )}
                    </div>

                    {pairActiveIds.length > 0 && (
                      <button
                        type="button"
                        disabled={busyKey !== null}
                        onClick={() => handleBulkStatus(pairActiveIds, 'frozen', bulkKey)}
                        className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {busyKey === bulkKey ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Ban className="w-3.5 h-3.5" />
                        )}
                        <span>Freeze Pair ({pairActiveIds.length})</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    <div>
                      <div className="text-[10px] font-bold uppercase text-cyan-400 mb-1">Inviter (Upline)</div>
                      {renderUserRow(sr.inviter, `sr-inv-${sr.id}`)}
                    </div>
                    <div>
                      <div className="text-[10px] font-bold uppercase text-rose-400 mb-1">Invitee (Self-Created Downline)</div>
                      {renderUserRow(sr.invitee, `sr-dn-${sr.id}`)}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 6: RECENT IP & DEVICE ACTIVITY LOG */}
      {report && subTab === 'logs' && (
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-[10px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-3">Time (IST)</th>
                  <th className="py-3 px-3">Event</th>
                  <th className="py-3 px-3">User</th>
                  <th className="py-3 px-3">IP Address</th>
                  <th className="py-3 px-3">GPS Location</th>
                  <th className="py-3 px-3">Device ID / Fingerprint</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-xs">
                {filteredLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      No IP/Device activity logs recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredLogs.map((ev) => {
                    const hasEventGps =
                      typeof ev.meta?.latitude === 'number' &&
                      typeof ev.meta?.longitude === 'number';
                    return (
                      <tr key={ev.id} className="hover:bg-slate-800/40">
                        <td className="py-2.5 px-3 text-[11px] text-slate-400 whitespace-nowrap">
                          {formatISTDateTime(ev.createdAt)}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                              ev.eventType === 'blocked_attempt'
                                ? 'bg-red-500/20 border-red-500/40 text-red-300'
                                : ev.eventType === 'register'
                                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                                : 'bg-slate-800 border-slate-700 text-sky-300'
                            }`}
                          >
                            {ev.eventType}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-white text-xs">{ev.userNickname || 'User'}</div>
                          <div className="text-[11px] font-mono text-slate-400">
                            {ev.userPhone} · {ev.userId}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-amber-300 text-[11px] whitespace-nowrap">
                          <div>{ev.ipAddress}</div>
                          {ev.meta?.proxySuspected && (
                            <span className="text-[9px] text-purple-300 font-bold">PROXY/VPN</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 max-w-[230px]">
                          {hasEventGps ? (
                            <div className="space-y-0.5">
                              <div className="text-[11px] text-emerald-300 font-semibold line-clamp-2 leading-snug">
                                {ev.meta?.locationAddress ||
                                  `${Number(ev.meta?.latitude).toFixed(5)}, ${Number(ev.meta?.longitude).toFixed(5)}`}
                              </div>
                              <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                                <span>
                                  {Number(ev.meta?.latitude).toFixed(4)}, {Number(ev.meta?.longitude).toFixed(4)}
                                </span>
                                <a
                                  href={`https://www.google.com/maps?q=${ev.meta?.latitude},${ev.meta?.longitude}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-teal-400 hover:underline font-sans font-bold"
                                >
                                  Maps
                                </a>
                              </div>
                            </div>
                          ) : (
                            <span className="text-[11px] text-slate-500">—</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">
                          <div>{ev.deviceId || '—'}</div>
                          {ev.deviceFingerprint && (
                            <div className="text-[10px] text-slate-500">{ev.deviceFingerprint}</div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
