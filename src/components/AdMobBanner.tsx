import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AdMobPlacementConfig, LiveAdCampaign, PlatformSettings } from '../types';
import { trackLiveAdEvent, useLiveAdsFeed } from '../utils/liveAdsClient';

export type AdMobScreenPlacement = keyof AdMobPlacementConfig;

interface AdMobBannerProps {
  placement: AdMobScreenPlacement;
  variant?: 'inline' | 'docked-top' | 'docked-bottom';
  previewSettings?: Partial<PlatformSettings>;
  previewAd?: LiveAdCampaign | null;
  forceVisible?: boolean;
  className?: string;
}

declare global {
  interface Window {
    adsbygoogle?: any[];
    Capacitor?: {
      Plugins?: {
        AdMob?: {
          initialize?: (opts?: Record<string, any>) => Promise<void>;
          showBanner?: (opts: Record<string, any>) => Promise<void>;
          hideBanner?: () => Promise<void>;
          removeBanner?: () => Promise<void>;
        };
      };
    };
    AndroidAdMob?: {
      showBanner?: (unitId: string, size: string, position: string, isTest: boolean) => void;
      hideBanner?: () => void;
    };
    ReactNativeWebView?: {
      postMessage: (msg: string) => void;
    };
    __NEXA_ADMOB_CONFIG__?: {
      enabled: boolean;
      isTestMode: boolean;
      appId: string;
      bannerUnitId: string;
      publisherId: string;
      adSenseSlot: string;
      bannerSize: string;
      position: string;
    };
  }
}

const LIVE_DEFAULT_APP_ID = 'ca-app-pub-6701253514262817~4453946322';
const LIVE_DEFAULT_BANNER_UNIT_ID = 'ca-app-pub-6701253514262817/2657487227';
const VERIFIED_WEB_ADSENSE_PUB_ID = 'pub-1415688772193653';
const TEST_BANNER_UNIT_ID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_PUB_ID = 'pub-3940256099942544';

export function deriveAdMobPublisherId(settings?: Partial<PlatformSettings>): string {
  const rawExplicit = String(settings?.adMobPublisherId || '').trim().replace(/^ca-/, '');
  const normalizedExplicit = rawExplicit
    ? rawExplicit.startsWith('pub-')
      ? rawExplicit.toLowerCase()
      : `pub-${rawExplicit.replace(/^pub-/i, '').toLowerCase()}`
    : '';
  const source = String(settings?.adMobAppId || settings?.adMobBannerUnitId || '').trim();
  const match = source.match(/ca-app-(pub-\d+)/i) || source.match(/(pub-\d+)/i);
  const derivedFromIds = match?.[1] ? match[1].toLowerCase() : '';

  if (normalizedExplicit && normalizedExplicit !== TEST_PUB_ID) {
    return normalizedExplicit;
  }
  if (derivedFromIds && derivedFromIds !== TEST_PUB_ID) {
    return derivedFromIds;
  }
  if (normalizedExplicit) {
    return normalizedExplicit;
  }
  if (derivedFromIds) {
    return derivedFromIds;
  }
  return TEST_PUB_ID;
}

const FALLBACK_HOUSE_CREATIVES: LiveAdCampaign[] = [
  {
    id: 'house-clean-grid',
    title: 'Clean Grid Cloud Analytics',
    description: 'Track solar & hydrogen hardware output in real time on Android & iOS.',
    ctaText: 'Explore',
    badgeText: 'Ad',
    imageUrl: '',
    actionType: 'invest',
    actionUrl: '',
    placements: { home: true, invest: true, notice: true, blog: true, account: true },
    priority: 1,
    isActive: true,
    impressions: 0,
    clicks: 0,
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'house-p2p-wallet',
    title: 'Instant P2P & Wallet Protection',
    description: 'Zero-fee internal wallet transfers with instant verification.',
    ctaText: 'Open P2P',
    badgeText: 'Ad',
    imageUrl: '',
    actionType: 'p2p',
    actionUrl: '',
    placements: { home: true, invest: true, notice: true, blog: true, account: true },
    priority: 1,
    isActive: true,
    impressions: 0,
    clicks: 0,
    createdAt: 0,
    updatedAt: 0,
  },
  {
    id: 'house-official-app',
    title: 'Official Mobile App',
    description: 'Install Nexa AI PWA on your home screen for one-tap access.',
    ctaText: 'Install',
    badgeText: 'Ad',
    imageUrl: '',
    actionType: 'download',
    actionUrl: '',
    placements: { home: true, invest: true, notice: true, blog: true, account: true },
    priority: 1,
    isActive: true,
    impressions: 0,
    clicks: 0,
    createdAt: 0,
    updatedAt: 0,
  },
];

let capacitorAdMobInitialized = false;
let webAutoAdsInitializedForClient = '';

export const AdMobBanner: React.FC<AdMobBannerProps> = ({
  placement,
  variant = 'inline',
  previewSettings,
  previewAd = null,
  forceVisible = false,
  className = '',
}) => {
  const { platformSettings, user, theme, setActiveTab, openModal, showToast } = useApp();
  const liveFeed = useLiveAdsFeed();
  const [dismissed, setDismissed] = useState(false);
  const [creativeIndex, setCreativeIndex] = useState(0);
  const [showAdInfo, setShowAdInfo] = useState(false);
  const [adSenseStatus, setAdSenseStatus] = useState<'loading' | 'filled' | 'unfilled'>('loading');
  const adContainerRef = useRef<HTMLDivElement | null>(null);
  const insRef = useRef<HTMLModElement | null>(null);
  const trackedImpressionKeyRef = useRef<string>('');

  // Merge real-time SSE config over AppContext settings so Admin updates take effect in < 1 second
  const effective = useMemo(() => {
    const liveCfg = !forceVisible && liveFeed.config ? liveFeed.config : null;
    return {
      ...platformSettings,
      ...(liveCfg || {}),
      ...(previewSettings || {}),
      adMobPlacements: {
        home: true,
        invest: true,
        notice: true,
        blog: true,
        account: true,
        ...(platformSettings.adMobPlacements || {}),
        ...(liveCfg?.adMobPlacements || {}),
        ...(previewSettings?.adMobPlacements || {}),
      },
    };
  }, [platformSettings, liveFeed.config, previewSettings, forceVisible]);

  // If Admin re-enables ads or pushes a brand new campaign, un-dismiss so real-time changes show immediately
  const lastUpdatedAt = liveFeed.lastUpdatedAt;
  const prevUpdatedRef = useRef<number>(lastUpdatedAt);
  useEffect(() => {
    if (lastUpdatedAt > 0 && prevUpdatedRef.current > 0 && lastUpdatedAt !== prevUpdatedRef.current) {
      setDismissed(false);
    }
    prevUpdatedRef.current = lastUpdatedAt;
  }, [lastUpdatedAt]);

  const isEnabled = effective.isAdMobEnabled !== false;
  const isPlacementAllowed = effective.adMobPlacements?.[placement] !== false;
  const configuredPosition = effective.adMobPosition || 'inline';

  const matchesVariant = useMemo(() => {
    if (forceVisible) return true;
    if (variant === 'inline') return configuredPosition === 'inline';
    if (variant === 'docked-top') return configuredPosition === 'top';
    if (variant === 'docked-bottom') return configuredPosition === 'bottom';
    return false;
  }, [forceVisible, variant, configuredPosition]);

  const isTestMode = effective.adMobTestMode === true;
  const appId = effective.adMobAppId?.trim() || LIVE_DEFAULT_APP_ID;
  const bannerUnitId = effective.adMobBannerUnitId?.trim() || LIVE_DEFAULT_BANNER_UNIT_ID;
  const publisherId = deriveAdMobPublisherId(effective);
  const adSenseSlot = effective.adSenseBannerSlot?.trim() || '';
  const bannerSize = effective.adMobBannerSize || 'ADAPTIVE_BANNER';
  const refreshSeconds = Math.max(15, Number(effective.adMobRefreshSeconds || 60));

  const isNativeAdMobAvailable =
    typeof window !== 'undefined' &&
    Boolean(
      window.Capacitor?.Plugins?.AdMob ||
        window.AndroidAdMob ||
        window.ReactNativeWebView
    );

  // Active Admin-created Live Sponsored Ads matching this screen placement
  const eligibleSponsoredAds = useMemo(() => {
    if (previewAd) return [previewAd];
    return liveFeed.ads.filter(
      (ad) => ad.isActive && ad.placements?.[placement] !== false
    );
  }, [liveFeed.ads, placement, previewAd]);

  const hasSponsoredAds = eligibleSponsoredAds.length > 0;
  const activePool = hasSponsoredAds ? eligibleSponsoredAds : FALLBACK_HOUSE_CREATIVES;

  const shouldRenderWebAdSense =
    !forceVisible &&
    !isNativeAdMobAvailable &&
    !isTestMode &&
    Boolean(adSenseSlot) &&
    publisherId !== TEST_PUB_ID;

  // Keep creativeIndex within bounds when Admin adds/deletes campaigns in real time
  useEffect(() => {
    if (activePool.length > 0 && creativeIndex >= activePool.length) {
      setCreativeIndex(0);
    }
  }, [activePool.length, creativeIndex]);

  // Auto-rotate through active live campaigns based on Admin refresh interval
  useEffect(() => {
    if (!isEnabled || !isPlacementAllowed || !matchesVariant || dismissed) {
      return;
    }
    if (shouldRenderWebAdSense && adSenseStatus === 'filled') {
      return;
    }
    if (activePool.length <= 1) {
      return;
    }
    const timer = setInterval(() => {
      setCreativeIndex((prev) => (prev + 1) % activePool.length);
    }, refreshSeconds * 1000);
    return () => clearInterval(timer);
  }, [
    isEnabled,
    isPlacementAllowed,
    matchesVariant,
    dismissed,
    shouldRenderWebAdSense,
    adSenseStatus,
    activePool.length,
    refreshSeconds,
  ]);

  const currentCreative = activePool[creativeIndex % activePool.length] || FALLBACK_HOUSE_CREATIVES[0];

  // Native Hybrid AdMob Bridge (Capacitor / Android WebView / React Native WebView)
  useEffect(() => {
    if (forceVisible || !isEnabled || !isPlacementAllowed || !matchesVariant || dismissed) {
      return;
    }
    if (typeof window === 'undefined') return;

    const nativePos = configuredPosition === 'top' ? 'TOP_CENTER' : 'BOTTOM_CENTER';

    if (window.Capacitor?.Plugins?.AdMob) {
      const admobPlugin = window.Capacitor.Plugins.AdMob;
      const runCapacitorBanner = async () => {
        try {
          if (!capacitorAdMobInitialized && admobPlugin.initialize) {
            await admobPlugin.initialize({
              requestTrackingAuthorization: true,
              initializeForTesting: isTestMode,
            });
            capacitorAdMobInitialized = true;
          }
          if (admobPlugin.showBanner) {
            await admobPlugin.showBanner({
              adId: isTestMode ? TEST_BANNER_UNIT_ID : bannerUnitId,
              adSize:
                bannerSize === 'LARGE_BANNER_320x100'
                  ? 'LARGE_BANNER'
                  : bannerSize === 'BANNER_320x50'
                  ? 'BANNER'
                  : 'ADAPTIVE_BANNER',
              position: nativePos,
              margin: configuredPosition === 'bottom' ? 68 : 0,
              isTesting: isTestMode,
            });
            trackLiveAdEvent({
              adId: bannerUnitId,
              eventType: 'impression',
              placement,
              source: 'admob',
              userId: user?.id,
            });
          }
        } catch (err) {
          console.warn('Capacitor AdMob showBanner notice:', err);
        }
      };
      runCapacitorBanner();
      return () => {
        admobPlugin.hideBanner?.().catch(() => {});
      };
    }

    if (window.AndroidAdMob?.showBanner) {
      try {
        window.AndroidAdMob.showBanner(
          isTestMode ? TEST_BANNER_UNIT_ID : bannerUnitId,
          bannerSize,
          nativePos,
          isTestMode
        );
        trackLiveAdEvent({
          adId: bannerUnitId,
          eventType: 'impression',
          placement,
          source: 'admob',
          userId: user?.id,
        });
      } catch {}
      return () => {
        try {
          window.AndroidAdMob?.hideBanner?.();
        } catch {}
      };
    }

    if (window.ReactNativeWebView?.postMessage) {
      try {
        window.ReactNativeWebView.postMessage(
          JSON.stringify({
            type: 'ADMOB_SHOW_BANNER',
            appId,
            adUnitId: isTestMode ? TEST_BANNER_UNIT_ID : bannerUnitId,
            size: bannerSize,
            position: nativePos,
            isTesting: isTestMode,
          })
        );
        trackLiveAdEvent({
          adId: bannerUnitId,
          eventType: 'impression',
          placement,
          source: 'admob',
          userId: user?.id,
        });
      } catch {}
      return () => {
        try {
          window.ReactNativeWebView?.postMessage(JSON.stringify({ type: 'ADMOB_HIDE_BANNER' }));
        } catch {}
      };
    }
  }, [
    forceVisible,
    isEnabled,
    isPlacementAllowed,
    matchesVariant,
    dismissed,
    isTestMode,
    appId,
    bannerUnitId,
    bannerSize,
    configuredPosition,
    placement,
    user?.id,
  ]);

  // Expose live AdMob config globally for hybrid Android/iOS WebView wrappers
  useEffect(() => {
    if (forceVisible || typeof window === 'undefined') return;
    window.__NEXA_ADMOB_CONFIG__ = {
      enabled: isEnabled,
      isTestMode,
      appId,
      bannerUnitId,
      publisherId,
      adSenseSlot,
      bannerSize,
      position: configuredPosition,
    };
  }, [forceVisible, isEnabled, isTestMode, appId, bannerUnitId, publisherId, adSenseSlot, bannerSize, configuredPosition]);

  // Dynamic Google AdSense account meta & Auto Ads / slot script injection when Live Mode
  const webAdSenseClient = `ca-${VERIFIED_WEB_ADSENSE_PUB_ID}`;
  useEffect(() => {
    if (forceVisible || !isEnabled || isTestMode) {
      return;
    }
    if (typeof document === 'undefined') return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="google-adsense-account"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'google-adsense-account';
      meta.content = webAdSenseClient;
      document.head.appendChild(meta);
    }

    if (!isNativeAdMobAvailable) {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
      );
      if (!existingScript) {
        const script = document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.dataset.nexaAdsense = 'true';
        script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
          webAdSenseClient
        )}`;
        document.head.appendChild(script);
      }

      if (webAutoAdsInitializedForClient !== webAdSenseClient) {
        webAutoAdsInitializedForClient = webAdSenseClient;
        try {
          window.adsbygoogle = window.adsbygoogle || [];
          window.adsbygoogle.push({
            google_ad_client: webAdSenseClient,
            enable_page_level_ads: true,
          });
        } catch {}
      }
    }
  }, [forceVisible, isEnabled, isTestMode, webAdSenseClient, isNativeAdMobAvailable]);

  // Web AdSense slot rendering + auto-fallback to Live Sponsored Ads if AdSense doesn't fill within 4s
  useEffect(() => {
    if (!shouldRenderWebAdSense || !isEnabled || !isPlacementAllowed || !matchesVariant || dismissed) {
      return;
    }
    if (typeof document === 'undefined' || !insRef.current) return;

    setAdSenseStatus('loading');
    const el = insRef.current;
    let settled = false;

    const observer = new MutationObserver(() => {
      const status = el.getAttribute('data-ad-status');
      if (status === 'filled') {
        settled = true;
        setAdSenseStatus('filled');
        trackLiveAdEvent({
          adId: `adsense-${adSenseSlot}`,
          eventType: 'impression',
          placement,
          source: 'adsense',
          userId: user?.id,
        });
      } else if (status === 'unfilled') {
        settled = true;
        setAdSenseStatus('unfilled');
      }
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status'] });

    if (!el.getAttribute('data-adsbygoogle-status')) {
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {}
    }

    // If Google AdSense takes too long or is blocked by adblocker/domain approval, fall back seamlessly to Live Sponsored Ads
    const fallbackTimer = setTimeout(() => {
      if (!settled && el.getAttribute('data-ad-status') !== 'filled') {
        setAdSenseStatus('unfilled');
      }
    }, 4500);

    return () => {
      clearTimeout(fallbackTimer);
      observer.disconnect();
    };
  }, [
    shouldRenderWebAdSense,
    isEnabled,
    isPlacementAllowed,
    matchesVariant,
    dismissed,
    publisherId,
    adSenseSlot,
    placement,
    variant,
    user?.id,
  ]);

  // Real-time impression tracking when Sponsored/House Banner is visibly displayed
  const showingCustomBanner =
    !forceVisible &&
    isEnabled &&
    isPlacementAllowed &&
    matchesVariant &&
    !dismissed &&
    !isNativeAdMobAvailable &&
    (!shouldRenderWebAdSense || adSenseStatus === 'unfilled');

  useEffect(() => {
    if (!showingCustomBanner || !currentCreative) return;
    const key = `${placement}:${variant}:${currentCreative.id}:${creativeIndex}`;
    if (trackedImpressionKeyRef.current === key) return;

    const fireImpression = () => {
      if (trackedImpressionKeyRef.current === key) return;
      trackedImpressionKeyRef.current = key;
      trackLiveAdEvent({
        adId: currentCreative.id,
        eventType: 'impression',
        placement,
        source: hasSponsoredAds ? 'sponsored' : 'fallback',
        userId: user?.id,
      });
    };

    const el = adContainerRef.current;
    if (el && typeof IntersectionObserver !== 'undefined') {
      const io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            fireImpression();
            io.disconnect();
          }
        },
        { threshold: 0.25 }
      );
      io.observe(el);
      return () => io.disconnect();
    }

    fireImpression();
  }, [
    showingCustomBanner,
    currentCreative,
    creativeIndex,
    placement,
    variant,
    hasSponsoredAds,
    user?.id,
  ]);

  if (!isEnabled || !isPlacementAllowed || !matchesVariant || dismissed) {
    return null;
  }

  // If native Android/Capacitor AdMob SDK owns the overlay, reserve compact spacing when docked
  if (isNativeAdMobAvailable && !forceVisible) {
    return (
      <div
        className={`w-full ${
          bannerSize === 'LARGE_BANNER_320x100' && variant === 'inline' ? 'h-[100px]' : 'h-[54px]'
        }`}
        aria-hidden="true"
      />
    );
  }

  const effectiveSize =
    variant === 'docked-bottom' || variant === 'docked-top'
      ? bannerSize === 'LARGE_BANNER_320x100'
        ? 'ADAPTIVE_BANNER'
        : bannerSize
      : bannerSize;

  const heightClass =
    effectiveSize === 'LARGE_BANNER_320x100'
      ? 'min-h-[96px]'
      : effectiveSize === 'BANNER_320x50'
      ? 'min-h-[50px]'
      : 'min-h-[58px]';

  const getThemeCardClasses = () => {
    if (theme === 'obsidian-gold') {
      return {
        shell:
          'bg-slate-900/95 border-amber-500/30 text-slate-100 shadow-lg shadow-black/40',
        badge: 'bg-amber-500/20 text-amber-300 border border-amber-500/35',
        subtext: 'text-slate-400',
        cta: 'bg-amber-500 text-slate-950 hover:bg-amber-400',
      };
    }
    if (theme === 'cyber-hydrogen') {
      return {
        shell:
          'bg-slate-900/95 border-cyan-500/30 text-slate-100 shadow-lg shadow-black/40',
        badge: 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/35',
        subtext: 'text-slate-400',
        cta: 'bg-cyan-500 text-slate-950 hover:bg-cyan-400',
      };
    }
    return {
      shell:
        'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-100 shadow-sm',
      badge:
        'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-500/30',
      subtext: 'text-slate-500 dark:text-slate-400',
      cta: 'bg-teal-700 text-white hover:bg-teal-800',
    };
  };

  const styles = getThemeCardClasses();

  const handleCreativeClick = () => {
    if (forceVisible) {
      showToast('Preview banner clicked — opens configured destination in User App', 'info');
      return;
    }

    trackLiveAdEvent({
      adId: currentCreative.id,
      eventType: 'click',
      placement,
      source: hasSponsoredAds ? 'sponsored' : 'fallback',
      userId: user?.id,
    });

    if (currentCreative.actionType === 'url' && currentCreative.actionUrl) {
      try {
        const parsed = new URL(currentCreative.actionUrl);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
          const anchor = document.createElement('a');
          anchor.href = parsed.toString();
          anchor.target = '_blank';
          anchor.rel = 'noopener noreferrer';
          document.body.appendChild(anchor);
          anchor.click();
          document.body.removeChild(anchor);
          return;
        }
      } catch {}
    }

    switch (currentCreative.actionType) {
      case 'invest':
        setActiveTab('invest');
        break;
      case 'notice':
        setActiveTab('notice');
        break;
      case 'recharge':
        openModal('recharge');
        break;
      case 'p2p':
        openModal('p2p');
        break;
      case 'rewards':
        openModal('rewards');
        break;
      case 'support':
        openModal('support');
        break;
      case 'shop':
        openModal('shop');
        break;
      case 'download':
      default:
        openModal('download');
        break;
    }
  };

  const isLargeBanner = effectiveSize === 'LARGE_BANNER_320x100';

  const bannerContent = (
    <div
      ref={adContainerRef}
      data-admob-app-id={appId}
      data-admob-unit={bannerUnitId}
      data-admob-publisher={publisherId}
      data-admob-mode={isTestMode ? 'test' : 'live'}
      data-admob-placement={placement}
      data-live-ad-id={currentCreative.id}
      className={`w-full rounded-xl border ${styles.shell} ${heightClass} px-3 py-2 flex items-center justify-between gap-2.5 relative overflow-hidden transition-colors`}
    >
      {shouldRenderWebAdSense && adSenseStatus !== 'unfilled' ? (
        <div className="w-full flex flex-col">
          <div className="flex items-center justify-between mb-1">
            <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${styles.badge}`}>
              Ad
            </span>
            <button
              type="button"
              onClick={() => setDismissed(true)}
              className="p-0.5 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Close ad"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <ins
            ref={insRef}
            key={`${webAdSenseClient}:${adSenseSlot}:${placement}:${variant}`}
            className="adsbygoogle block w-full overflow-hidden"
            style={{ display: 'block', minHeight: effectiveSize === 'BANNER_320x50' ? 50 : 60 }}
            data-ad-client={webAdSenseClient}
            data-ad-slot={adSenseSlot}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        </div>
      ) : (
        <>
          <div
            onClick={handleCreativeClick}
            className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
          >
            {currentCreative.imageUrl ? (
              <img
                src={currentCreative.imageUrl}
                alt={currentCreative.title}
                className={`${
                  isLargeBanner ? 'w-14 h-14' : 'w-10 h-10'
                } rounded-lg object-cover shrink-0 border border-slate-200/40 dark:border-slate-700 shadow-sm`}
              />
            ) : (
              <div
                className={`${
                  isLargeBanner ? 'w-12 h-12' : 'w-9 h-9'
                } rounded-lg bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-sm`}
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
              </div>
            )}

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded shrink-0 ${styles.badge}`}>
                  {currentCreative.badgeText || 'Ad'}
                </span>
                <span className="text-[11px] font-bold truncate">
                  {isTestMode && !hasSponsoredAds
                    ? `AdMob Test · ${currentCreative.title}`
                    : currentCreative.title}
                </span>
              </div>
              <p className={`text-[10px] ${isLargeBanner ? 'line-clamp-2' : 'truncate'} mt-0.5 ${styles.subtext}`}>
                {currentCreative.description ||
                  (isTestMode
                    ? `Unit: ${bannerUnitId.slice(-14)} • Adaptive Banner`
                    : 'Tap to learn more')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleCreativeClick}
              className={`px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold flex items-center gap-1 transition-colors cursor-pointer ${styles.cta}`}
            >
              <span>{currentCreative.ctaText || 'Open'}</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowAdInfo((prev) => !prev)}
              className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              title="Ad choices & verification"
              aria-label="Ad information"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
            </button>

            {!forceVisible && (
              <button
                type="button"
                onClick={() => setDismissed(true)}
                className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title="Hide banner"
                aria-label="Hide banner"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </>
      )}

      {showAdInfo && (
        <div
          onClick={() => setShowAdInfo(false)}
          className="absolute inset-0 bg-slate-950/92 text-white px-3 py-1.5 flex items-center justify-between gap-2 text-[10px] z-10 cursor-pointer"
        >
          <span className="truncate font-mono text-emerald-300">
            {hasSponsoredAds ? 'Sponsored Live Ad' : `AdMob ${isTestMode ? 'Test' : 'Live'}`} • {publisherId}
          </span>
          <span className="text-slate-300 font-bold shrink-0">Tap to close</span>
        </div>
      )}
    </div>
  );

  if (variant === 'docked-top') {
    return (
      <div className={`w-full px-3 pt-2 pb-1 z-20 ${className}`}>
        {bannerContent}
      </div>
    );
  }

  if (variant === 'docked-bottom') {
    return (
      <div
        className={`fixed bottom-[76px] left-0 right-0 z-30 flex justify-center pointer-events-none px-2 pb-1.5 ${className}`}
      >
        <div className="w-full max-w-md pointer-events-auto">{bannerContent}</div>
      </div>
    );
  }

  return <div className={`w-full ${className}`}>{bannerContent}</div>;
};
