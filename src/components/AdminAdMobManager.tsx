import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  FlaskConical,
  Globe,
  Image as ImageIcon,
  LayoutTemplate,
  Megaphone,
  MonitorSmartphone,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AdMobPlacementConfig,
  LiveAdActionType,
  LiveAdCampaign,
  LiveAdsAnalyticsSummary,
  PlatformSettings,
} from '../types';
import { AdMobBanner, deriveAdMobPublisherId } from './AdMobBanner';

const PERMANENT_LIVE_APP_ID = 'ca-app-pub-6701253514262817~4453946322';
const PERMANENT_LIVE_BANNER_UNIT_ID = 'ca-app-pub-6701253514262817/2657487227';
const PERMANENT_LIVE_PUB_ID = 'pub-6701253514262817';

const GOOGLE_TEST_APP_ID = 'ca-app-pub-3940256099942544~3347511713';
const GOOGLE_TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';
const GOOGLE_TEST_PUB_ID = 'pub-3940256099942544';

function extractPubIdFromAdMobInput(val: string): string {
  const match = String(val || '').trim().match(/(pub-\d{8,20})/i);
  return match?.[1] ? match[1].toLowerCase() : '';
}

const DEFAULT_PLACEMENTS: AdMobPlacementConfig = {
  home: true,
  invest: true,
  notice: true,
  blog: true,
  account: true,
};

const ACTION_TYPE_OPTIONS: { value: LiveAdActionType; label: string }[] = [
  { value: 'url', label: 'External Website Link (https://...)' },
  { value: 'invest', label: 'In-App: Store / Invest Plans' },
  { value: 'recharge', label: 'In-App: Recharge Wallet' },
  { value: 'p2p', label: 'In-App: P2P Transfer' },
  { value: 'rewards', label: 'In-App: Check-In & Rewards' },
  { value: 'shop', label: 'In-App: Hardware Shop' },
  { value: 'notice', label: 'In-App: Official Notices' },
  { value: 'download', label: 'In-App: Install Mobile App' },
  { value: 'support', label: 'In-App: Help Center' },
];

interface AdFormDraft {
  id: string;
  title: string;
  description: string;
  ctaText: string;
  badgeText: string;
  imageUrl: string;
  actionType: LiveAdActionType;
  actionUrl: string;
  priority: number;
  isActive: boolean;
  placements: AdMobPlacementConfig;
}

const EMPTY_AD_FORM: AdFormDraft = {
  id: '',
  title: '',
  description: '',
  ctaText: 'Open',
  badgeText: 'Ad',
  imageUrl: '',
  actionType: 'url',
  actionUrl: '',
  priority: 10,
  isActive: true,
  placements: { ...DEFAULT_PLACEMENTS },
};

async function compressAdImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Failed to read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 256;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || ''));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.82);
        resolve(compressed);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export const AdminAdMobManager: React.FC = () => {
  const { platformSettings, updatePlatformSettings, showToast } = useApp();

  const [isAdMobEnabled, setIsAdMobEnabled] = useState<boolean>(
    platformSettings.isAdMobEnabled !== false
  );
  const [adMobTestMode, setAdMobTestMode] = useState<boolean>(
    platformSettings.adMobTestMode === true
  );
  const [adMobAppId, setAdMobAppId] = useState<string>(
    platformSettings.adMobAppId || PERMANENT_LIVE_APP_ID
  );
  const [adMobBannerUnitId, setAdMobBannerUnitId] = useState<string>(
    platformSettings.adMobBannerUnitId || PERMANENT_LIVE_BANNER_UNIT_ID
  );
  const [adMobPublisherId, setAdMobPublisherId] = useState<string>(
    platformSettings.adMobPublisherId || PERMANENT_LIVE_PUB_ID
  );
  const [adSenseBannerSlot, setAdSenseBannerSlot] = useState<string>(
    platformSettings.adSenseBannerSlot || ''
  );
  const [adMobBannerSize, setAdMobBannerSize] = useState<
    'BANNER_320x50' | 'ADAPTIVE_BANNER' | 'LARGE_BANNER_320x100'
  >(platformSettings.adMobBannerSize || 'ADAPTIVE_BANNER');
  const [adMobPosition, setAdMobPosition] = useState<'inline' | 'top' | 'bottom'>(
    platformSettings.adMobPosition || 'inline'
  );
  const [adMobRefreshSeconds, setAdMobRefreshSeconds] = useState<number>(
    Number(platformSettings.adMobRefreshSeconds || 60)
  );
  const [adMobPlacements, setAdMobPlacements] = useState<AdMobPlacementConfig>({
    home: platformSettings.adMobPlacements?.home !== false,
    invest: platformSettings.adMobPlacements?.invest !== false,
    notice: platformSettings.adMobPlacements?.notice !== false,
    blog: platformSettings.adMobPlacements?.blog !== false,
    account: platformSettings.adMobPlacements?.account !== false,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [liveAppAdsCheck, setLiveAppAdsCheck] = useState<string | null>(null);
  const [isCheckingAppAds, setIsCheckingAppAds] = useState(false);

  // Real-time Live Ads Campaigns & SSE Analytics State
  const [campaigns, setCampaigns] = useState<LiveAdCampaign[]>([]);
  const [stats, setStats] = useState<LiveAdsAnalyticsSummary>({
    activeViewers: 0,
    activeCampaignsCount: 0,
    totalImpressions: 0,
    totalClicks: 0,
    ctrPercent: 0,
    todayImpressions: 0,
    todayClicks: 0,
    todayCtrPercent: 0,
    byPlacement: {},
    bySource: {},
    updatedAt: 0,
  });
  const [sseConnected, setSseConnected] = useState(false);
  const [isLoadingAds, setIsLoadingAds] = useState(true);
  const [showAdForm, setShowAdForm] = useState(false);
  const [adForm, setAdForm] = useState<AdFormDraft>(EMPTY_AD_FORM);
  const [isSavingAd, setIsSavingAd] = useState(false);
  const [togglingAdId, setTogglingAdId] = useState<string | null>(null);
  const [deletingAdId, setDeletingAdId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchAdminAdsSnapshot = async () => {
    try {
      const res = await fetch(`/api/admin/ads?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success) {
        setCampaigns(Array.isArray(data.ads) ? data.ads : []);
        if (data.stats) setStats(data.stats);
      }
    } catch {
      // keep existing state
    } finally {
      setIsLoadingAds(false);
    }
  };

  // Subscribe to real-time Admin SSE stream (/api/ads/stream?role=admin)
  useEffect(() => {
    fetchAdminAdsSnapshot();
    if (typeof EventSource === 'undefined') return;

    let es: EventSource | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      es = new EventSource('/api/ads/stream?role=admin');
      es.onopen = () => {
        if (!unmounted) setSseConnected(true);
      };
      es.addEventListener('ads_update', (ev: MessageEvent) => {
        if (unmounted) return;
        try {
          const parsed = JSON.parse(ev.data);
          if (Array.isArray(parsed.allAds)) {
            setCampaigns(parsed.allAds);
          }
          if (parsed.stats) {
            setStats(parsed.stats);
          }
          setSseConnected(true);
          setIsLoadingAds(false);
        } catch {}
      });
      es.addEventListener('ping', (ev: MessageEvent) => {
        if (unmounted) return;
        try {
          const parsed = JSON.parse(ev.data);
          if (typeof parsed.activeViewers === 'number') {
            setStats((prev) => ({ ...prev, activeViewers: parsed.activeViewers }));
          }
        } catch {}
        setSseConnected(true);
      });
      es.onerror = () => {
        if (unmounted) return;
        setSseConnected(false);
        try {
          es?.close();
        } catch {}
        reconnectTimeout = setTimeout(() => {
          fetchAdminAdsSnapshot();
          connect();
        }, 3000);
      };
    };

    connect();

    return () => {
      unmounted = true;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      try {
        es?.close();
      } catch {}
    };
  }, []);

  useEffect(() => {
    setIsAdMobEnabled(platformSettings.isAdMobEnabled !== false);
    setAdMobTestMode(platformSettings.adMobTestMode === true);
    if (platformSettings.adMobAppId !== undefined) setAdMobAppId(platformSettings.adMobAppId);
    if (platformSettings.adMobBannerUnitId !== undefined)
      setAdMobBannerUnitId(platformSettings.adMobBannerUnitId);
    if (platformSettings.adMobPublisherId !== undefined)
      setAdMobPublisherId(platformSettings.adMobPublisherId);
    if (platformSettings.adSenseBannerSlot !== undefined)
      setAdSenseBannerSlot(platformSettings.adSenseBannerSlot);
    if (platformSettings.adMobBannerSize) setAdMobBannerSize(platformSettings.adMobBannerSize);
    if (platformSettings.adMobPosition) setAdMobPosition(platformSettings.adMobPosition);
    if (platformSettings.adMobRefreshSeconds)
      setAdMobRefreshSeconds(Number(platformSettings.adMobRefreshSeconds));
    if (platformSettings.adMobPlacements) {
      setAdMobPlacements({
        home: platformSettings.adMobPlacements.home !== false,
        invest: platformSettings.adMobPlacements.invest !== false,
        notice: platformSettings.adMobPlacements.notice !== false,
        blog: platformSettings.adMobPlacements.blog !== false,
        account: platformSettings.adMobPlacements.account !== false,
      });
    }
  }, [platformSettings]);

  const draftPreviewSettings: Partial<PlatformSettings> = {
    isAdMobEnabled,
    adMobTestMode,
    adMobAppId: adMobAppId.trim() || PERMANENT_LIVE_APP_ID,
    adMobBannerUnitId: adMobBannerUnitId.trim() || PERMANENT_LIVE_BANNER_UNIT_ID,
    adMobPublisherId: adMobPublisherId.trim(),
    adSenseBannerSlot: adSenseBannerSlot.trim(),
    adMobBannerSize,
    adMobPosition,
    adMobPlacements,
    adMobRefreshSeconds,
  };

  const derivedPubId = deriveAdMobPublisherId(draftPreviewSettings);
  const appAdsTxtLine = `google.com, ${derivedPubId}, DIRECT, f08c47fec0942fa0`;

  const trimmedAppId = adMobAppId.trim();
  const trimmedUnitId = adMobBannerUnitId.trim();
  const isAppIdFormatValid = /^ca-app-pub-\d{10,20}~\d{6,14}$/i.test(trimmedAppId);
  const isUnitIdFormatValid = /^ca-app-pub-\d{10,20}\/\d{6,14}$/i.test(trimmedUnitId);
  const hasRealNonTestIds =
    (Boolean(trimmedAppId) && trimmedAppId !== GOOGLE_TEST_APP_ID && isAppIdFormatValid) ||
    (Boolean(trimmedUnitId) && trimmedUnitId !== GOOGLE_TEST_BANNER_UNIT_ID && isUnitIdFormatValid) ||
    (Boolean(derivedPubId) && derivedPubId !== GOOGLE_TEST_PUB_ID);

  const handleAppIdChange = (val: string) => {
    setAdMobAppId(val);
    const extracted = extractPubIdFromAdMobInput(val);
    if (extracted) {
      setAdMobPublisherId(extracted);
    }
  };

  const handleBannerUnitChange = (val: string) => {
    setAdMobBannerUnitId(val);
    const extracted = extractPubIdFromAdMobInput(val);
    if (extracted && (!adMobPublisherId.trim() || adMobPublisherId.trim() === GOOGLE_TEST_PUB_ID)) {
      setAdMobPublisherId(extracted);
    }
  };

  const handleVerifyAppAdsEndpoint = async () => {
    setIsCheckingAppAds(true);
    try {
      const res = await fetch(`/app-ads.txt?t=${Date.now()}`);
      const text = await res.text();
      setLiveAppAdsCheck(text.trim());
      showToast('Verified live /app-ads.txt response from server!', 'success');
    } catch {
      showToast('Could not reach /app-ads.txt endpoint', 'error');
    } finally {
      setIsCheckingAppAds(false);
    }
  };

  const handleLoadGoogleTestIds = () => {
    setAdMobTestMode(true);
    setAdMobAppId(GOOGLE_TEST_APP_ID);
    setAdMobBannerUnitId(GOOGLE_TEST_BANNER_UNIT_ID);
    setAdMobPublisherId(GOOGLE_TEST_PUB_ID);
    showToast('Google Official AdMob Test IDs loaded! Save to apply.', 'info');
  };

  const handleSaveAdMobSettings = async (override?: Partial<PlatformSettings>) => {
    setIsSaving(true);
    try {
      const payload: Partial<PlatformSettings> = {
        isAdMobEnabled,
        adMobTestMode,
        adMobAppId: trimmedAppId || PERMANENT_LIVE_APP_ID,
        adMobBannerUnitId: trimmedUnitId || PERMANENT_LIVE_BANNER_UNIT_ID,
        adMobPublisherId: derivedPubId,
        adSenseBannerSlot: adSenseBannerSlot.trim(),
        adMobBannerSize,
        adMobPosition,
        adMobPlacements,
        adMobRefreshSeconds: Math.max(15, Number(adMobRefreshSeconds) || 60),
        ...override,
      };
      await updatePlatformSettings(payload);
      setLiveAppAdsCheck(null);
      showToast('Ads settings saved and pushed live to all open user devices!', 'success');
    } catch (err: any) {
      showToast(`Failed to save AdMob settings: ${err?.message || 'Error'}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleScreen = (key: keyof AdMobPlacementConfig) => {
    setAdMobPlacements((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  // Live Campaign CRUD handlers
  const handleOpenNewCampaign = () => {
    setAdForm({ ...EMPTY_AD_FORM, placements: { ...DEFAULT_PLACEMENTS } });
    setShowAdForm(true);
  };

  const handleEditCampaign = (ad: LiveAdCampaign) => {
    setAdForm({
      id: ad.id,
      title: ad.title,
      description: ad.description,
      ctaText: ad.ctaText || 'Open',
      badgeText: ad.badgeText || 'Ad',
      imageUrl: ad.imageUrl || '',
      actionType: ad.actionType || 'invest',
      actionUrl: ad.actionUrl || '',
      priority: ad.priority || 10,
      isActive: ad.isActive,
      placements: { ...DEFAULT_PLACEMENTS, ...(ad.placements || {}) },
    });
    setShowAdForm(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressAdImageFile(file);
      setAdForm((prev) => ({ ...prev, imageUrl: dataUrl }));
      showToast('Ad thumbnail uploaded & optimized!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to upload image', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSaveCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adForm.title.trim()) {
      showToast('Please enter an Ad Headline', 'error');
      return;
    }
    if (adForm.actionType === 'url' && !/^https?:\/\//i.test(adForm.actionUrl.trim())) {
      showToast('Enter a valid destination URL starting with https://', 'error');
      return;
    }
    setIsSavingAd(true);
    try {
      const res = await fetch('/api/admin/ads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(adForm),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not save live ad');
      }
      if (Array.isArray(data.ads)) setCampaigns(data.ads);
      setShowAdForm(false);
      setAdForm(EMPTY_AD_FORM);
      showToast('Live Ad pushed in real time to all connected users!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to save Live Ad', 'error');
    } finally {
      setIsSavingAd(false);
    }
  };

  const handleToggleCampaign = async (ad: LiveAdCampaign) => {
    setTogglingAdId(ad.id);
    try {
      const res = await fetch(`/api/admin/ads/${encodeURIComponent(ad.id)}/toggle`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isActive: !ad.isActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to toggle ad');
      }
      if (Array.isArray(data.ads)) setCampaigns(data.ads);
      showToast(
        !ad.isActive ? 'Ad resumed live across all users!' : 'Ad paused live across all users!',
        'success'
      );
    } catch (err: any) {
      showToast(err?.message || 'Toggle failed', 'error');
    } finally {
      setTogglingAdId(null);
    }
  };

  const handleDeleteCampaign = async (ad: LiveAdCampaign) => {
    setDeletingAdId(ad.id);
    try {
      const res = await fetch(`/api/admin/ads/${encodeURIComponent(ad.id)}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to delete ad');
      }
      if (Array.isArray(data.ads)) setCampaigns(data.ads);
      showToast('Ad deleted and removed in real time!', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Delete failed', 'error');
    } finally {
      setDeletingAdId(null);
    }
  };

  const screenList: { key: keyof AdMobPlacementConfig; label: string; desc: string }[] = [
    { key: 'home', label: 'Home Screen', desc: 'Main dashboard & wallets view' },
    { key: 'invest', label: 'Store / Invest', desc: 'Hardware products & yield plans' },
    { key: 'notice', label: 'Official Notices', desc: 'Platform updates & announcements' },
    { key: 'blog', label: 'Blog & News', desc: 'Clean energy articles feed' },
    { key: 'account', label: 'Account & Wallet', desc: 'User profile, VIP & menu screen' },
  ];

  const previewDraftCampaign: LiveAdCampaign | null = showAdForm && adForm.title.trim()
    ? {
        id: adForm.id || 'preview',
        title: adForm.title,
        description: adForm.description,
        ctaText: adForm.ctaText || 'Open',
        badgeText: adForm.badgeText || 'Ad',
        imageUrl: adForm.imageUrl,
        actionType: adForm.actionType,
        actionUrl: adForm.actionUrl,
        placements: adForm.placements,
        priority: adForm.priority,
        isActive: true,
        impressions: 0,
        clicks: 0,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      }
    : campaigns.find((c) => c.isActive) || null;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <MonitorSmartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base font-black text-white">
                  Real-Time Ads & Google AdMob Control Center
                </h2>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                    sseConnected
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}
                >
                  <Radio className={`w-3 h-3 ${sseConnected ? 'animate-pulse' : ''}`} />
                  {sseConnected ? 'LIVE STREAM CONNECTED' : 'RECONNECTING...'}
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Push Live Sponsored Banner Ads, AdMob/AdSense config & track impressions/clicks in real time across App & Chrome
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={handleOpenNewCampaign}
            className="px-4 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-lg shadow-cyan-900/30 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Live Ad</span>
          </button>

          <button
            type="button"
            onClick={handleLoadGoogleTestIds}
            className="px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Load Test IDs</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSaveAdMobSettings()}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-emerald-900/30 disabled:opacity-50 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Pushing Live...' : 'Save & Push Live'}</span>
          </button>
        </div>
      </div>

      {/* Real-Time Live Telemetry Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Live Viewers Now</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {stats.activeViewers}
            </span>
            <span className="text-[10px] font-bold text-emerald-400">Online</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Today Impressions</span>
            <Eye className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {stats.todayImpressions.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400">
              All: {stats.totalImpressions.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Today Clicks</span>
            <MousePointerClick className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {stats.todayClicks.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400">
              All: {stats.totalClicks.toLocaleString()}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Real-Time CTR</span>
            <BarChart3 className="w-4 h-4 text-violet-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {stats.todayCtrPercent}%
            </span>
            <span className="text-[10px] text-slate-400">
              Avg: {stats.ctrPercent}%
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Active Campaigns</span>
            <Activity className="w-4 h-4 text-teal-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {campaigns.filter((c) => c.isActive).length}
            </span>
            <span className="text-[10px] text-slate-400">
              / {campaigns.length} Total
            </span>
          </div>
        </div>
      </div>

      {/* Live Sponsored / Custom Banner Ads Manager */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-400">
              <Megaphone className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white">
                Live Sponsored & Custom Banner Campaigns (Instant Push)
              </h3>
              <p className="text-[11px] text-slate-400">
                Create real ads with photo, headline, CTA & link — instantly displayed to all App & Chrome users with live impression/click tracking
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchAdminAdsSnapshot}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync</span>
            </button>
            <button
              type="button"
              onClick={handleOpenNewCampaign}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Live Ad</span>
            </button>
          </div>
        </div>

        {/* Create / Edit Campaign Form */}
        {showAdForm && (
          <form
            onSubmit={handleSaveCampaign}
            className="p-4 rounded-2xl bg-slate-950/90 border border-cyan-500/30 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-black text-cyan-300 uppercase tracking-wider">
                {adForm.id ? 'Edit Live Ad Campaign' : 'Create New Live Ad Campaign'}
              </h4>
              <button
                type="button"
                onClick={() => {
                  setShowAdForm(false);
                  setAdForm(EMPTY_AD_FORM);
                }}
                className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Ad Headline *
                </label>
                <input
                  type="text"
                  required
                  maxLength={120}
                  value={adForm.title}
                  onChange={(e) => setAdForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g. Mega Diwali Bonus — Earn 15% Extra Today"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Short Description
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={adForm.description}
                  onChange={(e) => setAdForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="e.g. Limited time offer on solar hardware plans"
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Badge
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={adForm.badgeText}
                    onChange={(e) => setAdForm((p) => ({ ...p, badgeText: e.target.value }))}
                    placeholder="Ad / Offer"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    CTA Button
                  </label>
                  <input
                    type="text"
                    maxLength={24}
                    value={adForm.ctaText}
                    onChange={(e) => setAdForm((p) => ({ ...p, ctaText: e.target.value }))}
                    placeholder="Open / Buy"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    Priority
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={adForm.priority}
                    onChange={(e) =>
                      setAdForm((p) => ({ ...p, priority: Math.max(1, Number(e.target.value) || 10) }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Click Destination
                </label>
                <select
                  value={adForm.actionType}
                  onChange={(e) =>
                    setAdForm((p) => ({ ...p, actionType: e.target.value as LiveAdActionType }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                >
                  {ACTION_TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {adForm.actionType === 'url' && (
                <div className="md:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                    External Destination URL (https://...) *
                  </label>
                  <input
                    type="url"
                    required
                    value={adForm.actionUrl}
                    onChange={(e) => setAdForm((p) => ({ ...p, actionUrl: e.target.value }))}
                    placeholder="https://example.com/offer"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              )}

              {/* Image Upload or URL */}
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                  Ad Thumbnail / Icon Image (Optional)
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {adForm.imageUrl && (
                    <img
                      src={adForm.imageUrl}
                      alt="Preview"
                      className="w-10 h-10 rounded-lg object-cover border border-slate-700"
                    />
                  )}
                  <input
                    type="text"
                    value={adForm.imageUrl}
                    onChange={(e) => setAdForm((p) => ({ ...p, imageUrl: e.target.value }))}
                    placeholder="Paste https:// image URL or upload photo"
                    className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Photo</span>
                  </button>
                  {adForm.imageUrl && (
                    <button
                      type="button"
                      onClick={() => setAdForm((p) => ({ ...p, imageUrl: '' }))}
                      className="px-2.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              {/* Target Screens */}
              <div className="md:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-300 mb-1.5">
                  Show On Screens
                </label>
                <div className="flex flex-wrap gap-2">
                  {screenList.map((s) => {
                    const checked = adForm.placements[s.key] !== false;
                    return (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() =>
                          setAdForm((p) => ({
                            ...p,
                            placements: { ...p.placements, [s.key]: !checked },
                          }))
                        }
                        className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer ${
                          checked
                            ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-500'
                        }`}
                      >
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={adForm.isActive}
                  onChange={(e) => setAdForm((p) => ({ ...p, isActive: e.target.checked }))}
                  className="rounded border-slate-600 accent-emerald-500"
                />
                <span>Publish Immediately (Live Real-Time Push)</span>
              </label>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowAdForm(false);
                    setAdForm(EMPTY_AD_FORM);
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAd}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white text-xs font-extrabold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSavingAd ? 'Publishing...' : adForm.id ? 'Update Live Ad' : 'Publish Live Ad'}</span>
                </button>
              </div>
            </div>
          </form>
        )}

        {/* Campaigns List */}
        {isLoadingAds ? (
          <div className="py-8 text-center text-xs text-slate-400">
            Loading live ad campaigns...
          </div>
        ) : campaigns.length === 0 ? (
          <div className="p-6 rounded-2xl bg-slate-950/70 border border-dashed border-slate-800 text-center space-y-2">
            <ImageIcon className="w-7 h-7 text-slate-600 mx-auto" />
            <div className="text-xs font-bold text-slate-300">
              No Custom Live Ads Created Yet
            </div>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              Create your first Live Banner Ad above to push real promotions, external sponsor links, or in-app offers immediately to every user screen with real-time impression & click stats.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {campaigns.map((ad) => {
              const ctr =
                ad.impressions > 0
                  ? ((ad.clicks / ad.impressions) * 100).toFixed(1)
                  : '0.0';
              const activeScreens = Object.entries(ad.placements || {})
                .filter(([, v]) => v !== false)
                .map(([k]) => k);

              return (
                <div
                  key={ad.id}
                  className={`p-3.5 rounded-2xl border transition-colors ${
                    ad.isActive
                      ? 'bg-slate-950/85 border-emerald-500/30'
                      : 'bg-slate-950/50 border-slate-800 opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {ad.imageUrl ? (
                      <img
                        src={ad.imageUrl}
                        alt={ad.title}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-700"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-600/30 to-cyan-600/30 border border-emerald-500/30 flex items-center justify-center shrink-0 text-emerald-300">
                        <Megaphone className="w-5 h-5" />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-black uppercase shrink-0">
                            {ad.badgeText || 'Ad'}
                          </span>
                          <span className="text-xs font-bold text-white truncate">
                            {ad.title}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[9px] font-black uppercase shrink-0 ${
                            ad.isActive
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {ad.isActive ? 'LIVE' : 'PAUSED'}
                        </span>
                      </div>

                      {ad.description && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {ad.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px]">
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-cyan-300 font-mono">
                          Views: {ad.impressions.toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-amber-300 font-mono">
                          Clicks: {ad.clicks.toLocaleString()}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-emerald-300 font-mono">
                          CTR: {ctr}%
                        </span>
                        <span className="text-slate-500">
                          CTA: <strong className="text-slate-300">{ad.ctaText}</strong>
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                        <div className="text-[10px] text-slate-500 truncate">
                          {ad.actionType === 'url'
                            ? ad.actionUrl
                            : `In-App: ${ad.actionType}`}{' '}
                          • {activeScreens.join(', ')}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={togglingAdId === ad.id}
                            onClick={() => handleToggleCampaign(ad)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                              ad.isActive
                                ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300'
                                : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300'
                            }`}
                          >
                            {ad.isActive ? (
                              <>
                                <Pause className="w-3 h-3" />
                                <span>Pause</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3 h-3" />
                                <span>Resume</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleEditCampaign(ad)}
                            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                            title="Edit Ad"
                          >
                            <Edit3 className="w-3 h-3" />
                          </button>

                          <button
                            type="button"
                            disabled={deletingAdId === ad.id}
                            onClick={() => handleDeleteCampaign(ad)}
                            className="p-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 cursor-pointer"
                            title="Delete Ad"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Master Toggles & Credentials Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: SDK Credentials & Mode */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Google AdMob & AdSense Credentials</h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                isAdMobEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              {isAdMobEnabled ? (adMobTestMode ? 'TEST MODE' : 'LIVE MODE') : 'DISABLED'}
            </span>
          </div>

          {/* Toggle switches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">Enable Banner Ads</div>
                <div className="text-[10px] text-slate-400">Instant real-time master switch</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isAdMobEnabled}
                onClick={() => {
                  const next = !isAdMobEnabled;
                  setIsAdMobEnabled(next);
                  handleSaveAdMobSettings({ isAdMobEnabled: next });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  isAdMobEnabled ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    isAdMobEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">Google Test Mode</div>
                <div className="text-[10px] text-slate-400">Safe test ads while developing</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={adMobTestMode}
                onClick={() => {
                  const next = !adMobTestMode;
                  setAdMobTestMode(next);
                  handleSaveAdMobSettings({ adMobTestMode: next });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  adMobTestMode ? 'bg-amber-500' : 'bg-cyan-600'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    adMobTestMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          {hasRealNonTestIds && adMobTestMode && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-2">
              <div className="text-[11px] text-amber-200">
                Real AdMob ID detected while <strong className="text-amber-300">Test Mode</strong> is active.
              </div>
              <button
                type="button"
                onClick={() => {
                  setAdMobTestMode(false);
                  handleSaveAdMobSettings({ adMobTestMode: false });
                }}
                className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-black shrink-0 cursor-pointer"
              >
                Go Live Now
              </button>
            </div>
          )}

          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  Google AdMob App ID
                </label>
                <span
                  className={`text-[10px] font-mono ${
                    isAppIdFormatValid ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {isAppIdFormatValid ? 'Valid format (~)' : 'Format: ca-app-pub-XXXX~YYYY'}
                </span>
              </div>
              <input
                type="text"
                value={adMobAppId}
                onChange={(e) => handleAppIdChange(e.target.value)}
                placeholder="ca-app-pub-xxxxxxxxxxxxxxxx~yyyyyyyyyy"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  Banner Ad Unit ID
                </label>
                <span
                  className={`text-[10px] font-mono ${
                    isUnitIdFormatValid ? 'text-cyan-400' : 'text-amber-400'
                  }`}
                >
                  {isUnitIdFormatValid ? 'Valid format (/)' : 'Format: ca-app-pub-XXXX/ZZZZ'}
                </span>
              </div>
              <input
                type="text"
                value={adMobBannerUnitId}
                onChange={(e) => handleBannerUnitChange(e.target.value)}
                placeholder="ca-app-pub-xxxxxxxxxxxxxxxx/zzzzzzzzzz"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  AdMob Publisher ID (app-ads.txt)
                </label>
                <input
                  type="text"
                  value={adMobPublisherId}
                  onChange={(e) => setAdMobPublisherId(e.target.value)}
                  placeholder="pub-xxxxxxxxxxxxxxxx"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Web AdSense Display Slot ID
                </label>
                <input
                  type="text"
                  value={adSenseBannerSlot}
                  onChange={(e) => setAdSenseBannerSlot(e.target.value)}
                  placeholder="10-digit AdSense slot e.g. 1234567890"
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-1.5 text-[11px]">
              <div className="font-bold text-slate-200 flex items-center justify-between gap-2">
                <span>Real-Time Delivery Priority</span>
                <span className="text-[10px] font-mono text-emerald-400">{derivedPubId}</span>
              </div>
              <p className="text-slate-400">
                <strong className="text-emerald-300">1. Android APK / WebView:</strong> Native Google AdMob SDK renders live unit <span className="font-mono text-slate-200">{adMobBannerUnitId || PERMANENT_LIVE_BANNER_UNIT_ID}</span>.
              </p>
              <p className="text-slate-400">
                <strong className="text-amber-300">2. Web Browser (Chrome/PWA):</strong> Renders your Google AdSense Display Slot when filled, and seamlessly serves your <strong className="text-white">Live Sponsored Banner Campaigns</strong> above in real time whenever AdSense is not configured or unfilled.
              </p>
            </div>
          </div>
        </div>

        {/* Right: Banner Size, Docking Position & Screen Visibility */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <LayoutTemplate className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Banner Size, Position & Screen Placements</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Banner Format
              </label>
              <select
                value={adMobBannerSize}
                onChange={(e) => setAdMobBannerSize(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ADAPTIVE_BANNER">Adaptive Banner</option>
                <option value="BANNER_320x50">Standard 320×50</option>
                <option value="LARGE_BANNER_320x100">Large 320×100</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Layout Position
              </label>
              <select
                value={adMobPosition}
                onChange={(e) => setAdMobPosition(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="inline">Inline (Inside Screens)</option>
                <option value="top">Docked Top</option>
                <option value="bottom">Docked Above Nav</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Rotate Interval (sec)
              </label>
              <div className="relative">
                <RefreshCw className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="number"
                  min={15}
                  max={300}
                  value={adMobRefreshSeconds}
                  onChange={(e) => setAdMobRefreshSeconds(Math.max(15, Number(e.target.value) || 60))}
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-300">Active Screens (24h Live Stats)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {screenList.map((item) => {
                const active = adMobPlacements[item.key];
                const screenMetric = stats.byPlacement?.[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleToggleScreen(item.key)}
                    className={`p-3 rounded-2xl border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                        : 'bg-slate-950/60 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.label}</div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {screenMetric
                          ? `${screenMetric.impressions} views • ${screenMetric.clicks} clicks`
                          : item.desc}
                      </div>
                    </div>
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-emerald-400' : 'text-slate-600'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live Preview & /app-ads.txt Verification */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live Mobile Banner Preview */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Live User App Banner Preview</h3>
            </div>
            <span className="text-[11px] font-mono text-slate-400">{adMobBannerSize}</span>
          </div>

          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 max-w-md mx-auto">
            {isAdMobEnabled ? (
              <AdMobBanner
                placement="home"
                forceVisible={true}
                previewSettings={draftPreviewSettings}
                previewAd={previewDraftCampaign}
              />
            ) : (
              <div className="py-4 text-center text-xs text-slate-500">
                Banner Ads are currently disabled
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Changes you save here or in Live Sponsored Campaigns appear automatically on every open User App & Chrome browser without refreshing the page.
          </p>
        </div>

        {/* app-ads.txt Verification Card */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">Dynamic /app-ads.txt & /ads.txt</h3>
            </div>
            <a
              href="/app-ads.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center gap-1"
            >
              <span>Open /app-ads.txt</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
            <code className="text-xs font-mono text-emerald-300 break-all">
              {appAdsTxtLine}
            </code>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isCheckingAppAds}
                onClick={handleVerifyAppAdsEndpoint}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingAppAds ? 'animate-spin' : ''}`} />
                <span>Test</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(appAdsTxtLine);
                  showToast('Copied /app-ads.txt line!', 'success');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
          </div>

          {liveAppAdsCheck && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300">
              Live Server /app-ads.txt: {liveAppAdsCheck}
            </div>
          )}

          <div className="flex items-start gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Your Express server automatically serves this exact line at both{' '}
              <span className="font-mono text-slate-200">/app-ads.txt</span> and{' '}
              <span className="font-mono text-slate-200">/ads.txt</span> whenever you save your AdMob App ID or Publisher ID.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
