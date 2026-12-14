import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Globe,
  Info,
  LayoutTemplate,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  AdMobPlacementConfig,
  LiveAdsAnalyticsSummary,
  PlatformSettings,
} from '../types';
import {
  AdMobBanner,
  VERIFIED_WEB_ADSENSE_PUB_ID,
  deriveAdMobPublisherId,
  sanitizeAdSenseSlotId,
} from './AdMobBanner';

const DEFAULT_ADSENSE_CLIENT = `ca-${VERIFIED_WEB_ADSENSE_PUB_ID}`;

export const AdminAdMobManager: React.FC = () => {
  const { platformSettings, updatePlatformSettings, showToast } = useApp();

  const [isAdSenseEnabled, setIsAdSenseEnabled] = useState<boolean>(
    platformSettings.isAdMobEnabled !== false
  );
  const [adSenseTestMode, setAdSenseTestMode] = useState<boolean>(
    platformSettings.adMobTestMode === true
  );
  const [adSensePublisherInput, setAdSensePublisherInput] = useState<string>(
    `ca-${deriveAdMobPublisherId(platformSettings)}`
  );
  const [adSenseBannerSlot, setAdSenseBannerSlot] = useState<string>(
    platformSettings.adSenseBannerSlot || ''
  );
  const [adSenseBannerSize, setAdSenseBannerSize] = useState<
    'BANNER_320x50' | 'ADAPTIVE_BANNER' | 'LARGE_BANNER_320x100'
  >(platformSettings.adMobBannerSize || 'ADAPTIVE_BANNER');
  const [adSensePosition, setAdSensePosition] = useState<'inline' | 'top' | 'bottom'>(
    platformSettings.adMobPosition || 'inline'
  );
  const [adSensePlacements, setAdSensePlacements] = useState<AdMobPlacementConfig>({
    home: platformSettings.adMobPlacements?.home !== false,
    invest: platformSettings.adMobPlacements?.invest !== false,
    notice: platformSettings.adMobPlacements?.notice !== false,
    blog: platformSettings.adMobPlacements?.blog !== false,
    account: platformSettings.adMobPlacements?.account !== false,
  });

  const [isSaving, setIsSaving] = useState(false);
  const [liveAdsTxtCheck, setLiveAdsTxtCheck] = useState<string | null>(null);
  const [isCheckingAdsTxt, setIsCheckingAdsTxt] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);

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

  const fetchAdminAdsSnapshot = async () => {
    try {
      const res = await fetch(`/api/admin/ads?t=${Date.now()}`, { cache: 'no-store' });
      const data = await res.json();
      if (data && data.success && data.stats) {
        setStats(data.stats);
      }
    } catch {
      // keep existing metrics
    }
  };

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
          if (parsed.stats) setStats(parsed.stats);
          setSseConnected(true);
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
    setIsAdSenseEnabled(platformSettings.isAdMobEnabled !== false);
    setAdSenseTestMode(platformSettings.adMobTestMode === true);
    setAdSensePublisherInput(`ca-${deriveAdMobPublisherId(platformSettings)}`);
    if (platformSettings.adSenseBannerSlot !== undefined) {
      setAdSenseBannerSlot(platformSettings.adSenseBannerSlot);
    }
    if (platformSettings.adMobBannerSize) setAdSenseBannerSize(platformSettings.adMobBannerSize);
    if (platformSettings.adMobPosition) setAdSensePosition(platformSettings.adMobPosition);
    if (platformSettings.adMobPlacements) {
      setAdSensePlacements({
        home: platformSettings.adMobPlacements.home !== false,
        invest: platformSettings.adMobPlacements.invest !== false,
        notice: platformSettings.adMobPlacements.notice !== false,
        blog: platformSettings.adMobPlacements.blog !== false,
        account: platformSettings.adMobPlacements.account !== false,
      });
    }
  }, [platformSettings]);

  const normalizedPubId = deriveAdMobPublisherId({ adMobPublisherId: adSensePublisherInput });
  const normalizedClientId = `ca-${normalizedPubId}`;
  const cleanSlotId = sanitizeAdSenseSlotId(adSenseBannerSlot);
  const isPubIdValid = /^(?:ca-)?pub-\d{10,20}$/i.test(adSensePublisherInput.trim());
  const isSlotValid = adSenseBannerSlot.trim() === '' || Boolean(cleanSlotId);
  const adsTxtLine = `google.com, ${normalizedPubId}, DIRECT, f08c47fec0942fa0`;

  const draftPreviewSettings: Partial<PlatformSettings> = {
    isAdMobEnabled: isAdSenseEnabled,
    adMobTestMode: adSenseTestMode,
    adMobPublisherId: normalizedPubId,
    adSenseBannerSlot: cleanSlotId,
    adMobBannerSize: adSenseBannerSize,
    adMobPosition: adSensePosition,
    adMobPlacements: adSensePlacements,
  };

  const handleSaveAdSenseSettings = async (override?: Partial<PlatformSettings>) => {
    if (adSensePublisherInput.trim() && !isPubIdValid) {
      showToast('Enter a valid AdSense Publisher ID like ca-pub-1415688772193653', 'error');
      return;
    }
    if (!isSlotValid) {
      showToast('Display Ad Slot ID must be a 6 to 16 digit number from Google AdSense', 'error');
      return;
    }

    setIsSaving(true);
    try {
      const payload: Partial<PlatformSettings> = {
        isAdMobEnabled: isAdSenseEnabled,
        adMobTestMode: adSenseTestMode,
        adMobPublisherId: normalizedPubId,
        adSenseBannerSlot: cleanSlotId,
        adMobBannerSize: adSenseBannerSize,
        adMobPosition: adSensePosition,
        adMobPlacements: adSensePlacements,
        ...override,
      };
      await updatePlatformSettings(payload);
      setLiveAdsTxtCheck(null);
      showToast('Google AdSense settings saved and pushed live to all users!', 'success');
    } catch (err: any) {
      showToast(`Failed to save AdSense settings: ${err?.message || 'Error'}`, 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyAdsTxt = async () => {
    setIsCheckingAdsTxt(true);
    try {
      const res = await fetch(`/ads.txt?t=${Date.now()}`);
      const text = await res.text();
      setLiveAdsTxtCheck(text.trim());
      showToast('Verified live /ads.txt response from server!', 'success');
    } catch {
      showToast('Could not reach /ads.txt endpoint', 'error');
    } finally {
      setIsCheckingAdsTxt(false);
    }
  };

  const handleToggleScreen = (key: keyof AdMobPlacementConfig) => {
    setAdSensePlacements((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const screenList: { key: keyof AdMobPlacementConfig; label: string; desc: string }[] = [
    { key: 'home', label: 'Home Screen', desc: 'Main dashboard & wallets view' },
    { key: 'invest', label: 'Store / Invest', desc: 'Hardware products & yield plans' },
    { key: 'notice', label: 'Official Notices', desc: 'Platform updates & announcements' },
    { key: 'blog', label: 'Blog & News', desc: 'Clean energy articles feed' },
    { key: 'account', label: 'Account & Wallet', desc: 'User profile, VIP & menu screen' },
  ];

  const adsenseViews24h = stats.bySource?.adsense?.impressions ?? 0;
  const activeScreensCount = Object.values(adSensePlacements).filter(Boolean).length;

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Header Banner */}
      <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-black text-white">
                Google AdSense Control Center (AdSense Only)
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                  sseConnected
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                }`}
              >
                <Radio className={`w-3 h-3 ${sseConnected ? 'animate-pulse' : ''}`} />
                {sseConnected ? 'REAL-TIME SYNC ACTIVE' : 'RECONNECTING...'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              100% pure Google AdSense delivery — custom/fallback ads disabled. Real Google AdSense ads serve automatically once approved.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={isSaving}
          onClick={() => handleSaveAdSenseSettings()}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold flex items-center gap-2 shadow-lg shadow-emerald-900/30 disabled:opacity-50 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ? 'Saving Live...' : 'Save AdSense Settings'}</span>
        </button>
      </div>

      {/* Real-Time AdSense Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Live Users Online</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {stats.activeViewers}
            </span>
            <span className="text-[10px] font-bold text-emerald-400">Connected</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>AdSense Filled (24h)</span>
            <Eye className="w-4 h-4 text-cyan-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {adsenseViews24h.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400">Real AdSense</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Delivery Mode</span>
            <Activity className="w-4 h-4 text-amber-400" />
          </div>
          <div className="mt-2">
            <span className="text-sm font-black text-white">
              {cleanSlotId ? 'Display Slot + Auto Ads' : 'Auto Ads Only'}
            </span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold">
            <span>Enabled Screens</span>
            <LayoutTemplate className="w-4 h-4 text-teal-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-white tabular-nums">
              {activeScreensCount}
            </span>
            <span className="text-[10px] text-slate-400">/ {screenList.length} Screens</span>
          </div>
        </div>
      </div>

      {/* Main Credentials & Placements Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Left: Google AdSense Account & Slot Configuration */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-white">Google AdSense Credentials</h3>
            </div>
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                isAdSenseEnabled
                  ? adSenseTestMode
                    ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-800 text-slate-400 border border-slate-700'
              }`}
            >
              {isAdSenseEnabled ? (adSenseTestMode ? 'ADSENSE TEST' : 'ADSENSE LIVE') : 'PAUSED'}
            </span>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">Enable Google AdSense</div>
                <div className="text-[10px] text-slate-400">Master real-time switch</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isAdSenseEnabled}
                onClick={() => {
                  const next = !isAdSenseEnabled;
                  setIsAdSenseEnabled(next);
                  handleSaveAdSenseSettings({ isAdMobEnabled: next });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  isAdSenseEnabled ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    isAdSenseEnabled ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-950/70 border border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-white">AdSense Test Flag</div>
                <div className="text-[10px] text-slate-400">Keep OFF for real ads</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={adSenseTestMode}
                onClick={() => {
                  const next = !adSenseTestMode;
                  setAdSenseTestMode(next);
                  handleSaveAdSenseSettings({ adMobTestMode: next });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                  adSenseTestMode ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                    adSenseTestMode ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  Google AdSense Publisher ID (data-ad-client)
                </label>
                <span
                  className={`text-[10px] font-mono ${
                    isPubIdValid ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isPubIdValid ? 'Verified Format' : 'Use ca-pub-XXXXXXXXXXXXXXXX'}
                </span>
              </div>
              <input
                type="text"
                value={adSensePublisherInput}
                onChange={(e) => setAdSensePublisherInput(e.target.value)}
                placeholder={DEFAULT_ADSENSE_CLIENT}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-300">
                  AdSense Display Ad Unit Slot ID (data-ad-slot)
                </label>
                <span
                  className={`text-[10px] font-mono ${
                    cleanSlotId
                      ? 'text-cyan-400'
                      : isSlotValid
                      ? 'text-amber-300'
                      : 'text-rose-400'
                  }`}
                >
                  {cleanSlotId
                    ? `Active Slot: ${cleanSlotId}`
                    : isSlotValid
                    ? 'Optional (Auto Ads Active)'
                    : 'Digits only (6–16 digits)'}
                </span>
              </div>
              <input
                type="text"
                inputMode="numeric"
                value={adSenseBannerSlot}
                onChange={(e) => setAdSenseBannerSlot(e.target.value.replace(/[^\d]/g, ''))}
                placeholder="Paste 10-digit Slot ID e.g. 4829103847"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs font-mono text-amber-300 focus:outline-none focus:border-amber-500"
              />
              <p className="text-[11px] text-slate-400 mt-1.5 leading-relaxed">
                Google AdSense Dashboard → <strong className="text-slate-200">Ads → By ad unit → Display ads</strong> me ek banner create karein aur uska <span className="font-mono text-amber-300">data-ad-slot</span> number yahan paste karke Save karein.
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-1.5 text-[11px]">
            <div className="font-bold text-emerald-300 flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>Strict AdSense-Only Policy Active</span>
            </div>
            <p className="text-slate-300 leading-relaxed">
              User App par koi bhi fake, house, ya custom promo banner nahi dikhega. Jab Google AdSense real ad fill karega tabhi ad show hoga; review pending ya unfilled hone par slot cleanly hidden rahega.
            </p>
          </div>
        </div>

        {/* Right: Format, Position & Screen Toggles */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
            <LayoutTemplate className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-white">Display Slot Format & Screen Placements</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                AdSense Unit Size
              </label>
              <select
                value={adSenseBannerSize}
                onChange={(e) => setAdSenseBannerSize(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="ADAPTIVE_BANNER">Responsive Auto (Recommended)</option>
                <option value="BANNER_320x50">Fixed Banner 320×50</option>
                <option value="LARGE_BANNER_320x100">Fixed Large 320×100</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                Slot Position
              </label>
              <select
                value={adSensePosition}
                onChange={(e) => setAdSensePosition(e.target.value as any)}
                className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
              >
                <option value="inline">Inline (Inside Screens)</option>
                <option value="top">Docked Top</option>
                <option value="bottom">Docked Above Nav</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-300">Show AdSense Display Unit On:</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {screenList.map((item) => {
                const active = adSensePlacements[item.key];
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
                        {screenMetric ? `${screenMetric.impressions} filled views (24h)` : item.desc}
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

      {/* Bottom Row: Config Preview + /ads.txt + Approval Checklist */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Live AdSense Tag Preview & Verification */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-white">Live /ads.txt & Slot Status</h3>
            </div>
            <a
              href="/ads.txt"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30 text-[11px] font-bold flex items-center gap-1"
            >
              <span>Open /ads.txt</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <AdMobBanner
            placement="home"
            forceVisible={true}
            previewSettings={draftPreviewSettings}
          />

          <div className="p-3.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
            <code className="text-xs font-mono text-emerald-300 break-all">{adsTxtLine}</code>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={isCheckingAdsTxt}
                onClick={handleVerifyAdsTxt}
                className="px-2.5 py-1.5 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/30 text-cyan-300 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingAdsTxt ? 'animate-spin' : ''}`} />
                <span>Test</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(adsTxtLine);
                  showToast('Copied /ads.txt line!', 'success');
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy</span>
              </button>
            </div>
          </div>

          {liveAdsTxtCheck && (
            <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-[11px] font-mono text-emerald-300 whitespace-pre-wrap">
              Live Server /ads.txt:{'\n'}
              {liveAdsTxtCheck}
            </div>
          )}
        </div>

        {/* Checklist to Start Serving Real Google AdSense Ads */}
        <div className="p-5 rounded-3xl bg-slate-900/90 border border-slate-800 space-y-3">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-white">Real AdSense Ads Run Checklist</h3>
          </div>

          <ol className="space-y-2.5 text-xs text-slate-300">
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                1
              </span>
              <span>
                <strong className="text-white">Code &amp; ads.txt Already Live:</strong> Head script (<span className="font-mono text-emerald-300">{normalizedClientId}</span>) aur <span className="font-mono text-cyan-300">/ads.txt</span> already saved hain.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                2
              </span>
              <span>
                <strong className="text-white">Site Approval in AdSense:</strong> Google AdSense → <em>Sites</em> par apna custom domain (<span className="font-mono text-slate-200">nexatrad.site</span>) par <strong>Verify</strong> click karein aur <strong>Request Review</strong> submit karein (approval ke baad hi real ads aate hain).
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                3
              </span>
              <span>
                <strong className="text-white">Create Display Ad Unit:</strong> AdSense → <em>Ads → By ad unit → Display ads</em> me ek Responsive Display Ad banayein aur uska 10-digit <span className="font-mono text-amber-300">data-ad-slot</span> number upar paste karke <strong>Save AdSense Settings</strong> dabaye.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-5 h-5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/40 text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                4
              </span>
              <span>
                <strong className="text-white">Turn ON Auto Ads (Optional):</strong> AdSense → <em>Ads → By site</em> me <strong>Auto ads</strong> ON karein taaki extra placements automatically fill hon.
              </span>
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
