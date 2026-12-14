import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Globe, ShieldCheck } from 'lucide-react';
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
  }
}

export const VERIFIED_WEB_ADSENSE_PUB_ID = 'pub-1415688772193653';
const LEGACY_ADMOB_PUB_IDS = new Set(['pub-6701253514262817', 'pub-3940256099942544']);

/**
 * Returns the normalized Google AdSense publisher ID (`pub-XXXXXXXXXXXXXXXX`).
 * Ignores legacy AdMob / Google test IDs so only the real Google AdSense publisher runs.
 */
export function deriveAdMobPublisherId(settings?: Partial<PlatformSettings>): string {
  const rawExplicit = String(settings?.adMobPublisherId || '')
    .trim()
    .replace(/^ca-/i, '')
    .toLowerCase();

  if (rawExplicit) {
    const normalized = rawExplicit.startsWith('pub-')
      ? rawExplicit
      : `pub-${rawExplicit.replace(/^pub-/i, '')}`;
    if (/^pub-\d{10,20}$/.test(normalized) && !LEGACY_ADMOB_PUB_IDS.has(normalized)) {
      return normalized;
    }
  }

  return VERIFIED_WEB_ADSENSE_PUB_ID;
}

export function sanitizeAdSenseSlotId(raw?: string | null): string {
  const digits = String(raw || '').replace(/\D/g, '').trim();
  return /^\d{6,16}$/.test(digits) ? digits : '';
}

export const AdMobBanner: React.FC<AdMobBannerProps> = ({
  placement,
  variant = 'inline',
  previewSettings,
  forceVisible = false,
  className = '',
}) => {
  const { platformSettings, user } = useApp();
  const liveFeed = useLiveAdsFeed();
  const [adStatus, setAdStatus] = useState<'loading' | 'filled' | 'unfilled'>('loading');
  const insRef = useRef<HTMLModElement | null>(null);
  const trackedSlotKeyRef = useRef<string>('');

  // Merge real-time SSE config over AppContext settings so Admin updates apply immediately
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
  const publisherId = deriveAdMobPublisherId(effective);
  const adSenseClient = `ca-${publisherId}`;
  const adSenseSlot = sanitizeAdSenseSlotId(effective.adSenseBannerSlot);
  const bannerSize = effective.adMobBannerSize || 'ADAPTIVE_BANNER';

  // Ensure the official Google AdSense script + account meta tag are present in <head>.
  // Note: Do NOT push duplicate `enable_page_level_ads: true` because adsbygoogle.js?client=ca-pub-...
  // automatically enables Auto Ads and duplicate pushes break manual <ins> Display slots.
  useEffect(() => {
    if (forceVisible || !isEnabled) return;
    if (typeof document === 'undefined') return;

    let meta = document.querySelector<HTMLMetaElement>('meta[name="google-adsense-account"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'google-adsense-account';
      document.head.appendChild(meta);
    }
    if (meta.content !== adSenseClient) {
      meta.content = adSenseClient;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        adSenseClient
      )}`;
      document.head.appendChild(script);
    }
  }, [forceVisible, isEnabled, adSenseClient]);

  const shouldRenderRealAdSenseSlot =
    !forceVisible &&
    isEnabled &&
    isPlacementAllowed &&
    matchesVariant &&
    Boolean(adSenseSlot);

  // Trigger real Google AdSense rendering for the configured Display Slot ID
  useEffect(() => {
    if (!shouldRenderRealAdSenseSlot) return;
    if (typeof document === 'undefined' || !insRef.current) return;

    setAdStatus('loading');
    const el = insRef.current;
    const slotKey = `${adSenseClient}:${adSenseSlot}:${placement}:${variant}:${bannerSize}`;
    let settled = false;

    const markFilled = () => {
      if (settled) return;
      settled = true;
      setAdStatus('filled');
      if (trackedSlotKeyRef.current !== slotKey) {
        trackedSlotKeyRef.current = slotKey;
        trackLiveAdEvent({
          adId: `adsense-${adSenseSlot}`,
          eventType: 'impression',
          placement,
          source: 'adsense',
          userId: user?.id,
        });
      }
    };

    const observer = new MutationObserver(() => {
      const status = el.getAttribute('data-ad-status');
      if (status === 'filled') {
        markFilled();
      } else if (status === 'unfilled') {
        settled = true;
        setAdStatus('unfilled');
      }
    });
    observer.observe(el, { attributes: true, attributeFilter: ['data-ad-status', 'style'] });

    // Push ad request once per fresh <ins> element
    if (!el.getAttribute('data-adsbygoogle-status')) {
      try {
        window.adsbygoogle = window.adsbygoogle || [];
        window.adsbygoogle.push({});
      } catch {
        // Ignore if script not ready yet; AdSense auto-scans uninitialized slots on load
      }
    }

    // Check status after AdSense has time to respond — collapse cleanly if unfilled (no fake fallback ads!)
    const settleTimer = window.setTimeout(() => {
      if (settled) return;
      const status = el.getAttribute('data-ad-status');
      const hasRenderedIframe = Boolean(el.querySelector('iframe'));
      if (status === 'filled' || (hasRenderedIframe && el.offsetHeight >= 40)) {
        markFilled();
      } else {
        settled = true;
        setAdStatus('unfilled');
      }
    }, 6500);

    return () => {
      window.clearTimeout(settleTimer);
      observer.disconnect();
    };
  }, [
    shouldRenderRealAdSenseSlot,
    adSenseClient,
    adSenseSlot,
    placement,
    variant,
    bannerSize,
    isTestMode,
    user?.id,
  ]);

  // Admin Panel Preview (shows exact AdSense tag configuration, never fake sponsor cards)
  if (forceVisible) {
    if (!isEnabled) return null;
    return (
      <div
        className={`w-full rounded-xl border border-emerald-500/35 bg-slate-900/95 text-slate-100 px-3.5 py-3 flex items-center justify-between gap-3 ${className}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shrink-0">
            <Globe className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                Google AdSense Only
              </span>
              <span className="text-[11px] font-bold text-white truncate">
                {adSenseSlot ? `Display Slot #${adSenseSlot}` : 'Auto Ads Mode Active'}
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-mono truncate mt-0.5">
              {adSenseClient} • {bannerSize} • {isTestMode ? 'Test Attribute ON' : 'Live Production'}
            </p>
          </div>
        </div>
        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
      </div>
    );
  }

  // On User App: strictly render real Google AdSense Display Unit ONLY when enabled + valid Slot ID is configured.
  // If no manual slot is configured, return null so Google AdSense Auto Ads (loaded in <head>) manage placements cleanly.
  if (!shouldRenderRealAdSenseSlot) {
    return null;
  }

  // If Google AdSense did not fill the slot (e.g., site review pending or adblocker), collapse cleanly with zero fake fallback ads
  if (adStatus === 'unfilled') {
    return null;
  }

  const effectiveSize =
    variant === 'docked-bottom' || variant === 'docked-top'
      ? bannerSize === 'LARGE_BANNER_320x100'
        ? 'ADAPTIVE_BANNER'
        : bannerSize
      : bannerSize;

  const insStyle: React.CSSProperties =
    effectiveSize === 'BANNER_320x50'
      ? { display: 'inline-block', width: '320px', height: '50px' }
      : effectiveSize === 'LARGE_BANNER_320x100'
      ? { display: 'inline-block', width: '320px', height: '100px' }
      : { display: 'block', width: '100%' };

  const isResponsive = effectiveSize === 'ADAPTIVE_BANNER';

  const adSenseNode = (
    <div
      data-adsense-client={adSenseClient}
      data-adsense-slot={adSenseSlot}
      data-adsense-placement={placement}
      className={`w-full flex justify-center overflow-hidden transition-all ${
        adStatus === 'loading' ? 'min-h-[1px]' : 'my-1'
      }`}
    >
      <ins
        ref={insRef}
        key={`${adSenseClient}:${adSenseSlot}:${placement}:${variant}:${effectiveSize}:${isTestMode ? 'test' : 'live'}`}
        className="adsbygoogle"
        style={insStyle}
        data-ad-client={adSenseClient}
        data-ad-slot={adSenseSlot}
        {...(isResponsive
          ? { 'data-ad-format': 'auto', 'data-full-width-responsive': 'true' }
          : {})}
        {...(isTestMode ? { 'data-adtest': 'on' } : {})}
      />
    </div>
  );

  if (variant === 'docked-top') {
    return <div className={`w-full px-2 pt-1.5 z-20 ${className}`}>{adSenseNode}</div>;
  }

  if (variant === 'docked-bottom') {
    return (
      <div
        className={`fixed bottom-[76px] left-0 right-0 z-30 flex justify-center pointer-events-none px-2 pb-1 ${className}`}
      >
        <div className="w-full max-w-md pointer-events-auto">{adSenseNode}</div>
      </div>
    );
  }

  return <div className={`w-full ${className}`}>{adSenseNode}</div>;
};
