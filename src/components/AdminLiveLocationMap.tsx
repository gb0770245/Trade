import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin,
  Navigation,
  ExternalLink,
  RefreshCw,
  Radio,
  ShieldAlert,
  Globe,
  Clock,
  Crosshair,
  Copy,
  Check,
  X,
  Loader2,
} from 'lucide-react';

export interface LiveLocationMapUser {
  userId: string;
  phone: string;
  nickname: string;
  status: string;
  currentIp: string;
  activeScreen: string;
  presenceStatus: 'ONLINE' | 'RECENT' | 'OFFLINE';
  isOnline: boolean;
  isRecent: boolean;
  isBlocked: boolean;
  latitude: number | null;
  longitude: number | null;
  locationAccuracy: number | null;
  locationAddress: string;
  locationPermission: string;
  locationUpdatedAt: number;
  hasLiveLocation: boolean;
}

interface AdminLiveLocationMapProps {
  users: LiveLocationMapUser[];
  focusedUserId: string | null;
  onSelectUser: (userId: string | null) => void;
  onRefreshAddress?: (userId: string) => Promise<void>;
}

const DEFAULT_CENTER = { lat: 22.5937, lng: 78.9629 };
const GOOGLE_MAPS_API_KEY = String(import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();

let googleMapsScriptPromise: Promise<any> | null = null;

function loadGoogleMapsApi(apiKey: string): Promise<any> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window is not available.'));
  }

  const win = window as any;
  if (win.google?.maps?.Map) {
    return Promise.resolve(win.google.maps);
  }

  if (googleMapsScriptPromise) {
    return googleMapsScriptPromise;
  }

  googleMapsScriptPromise = new Promise((resolve, reject) => {
    const callbackName = '__nexaGoogleMapsInitCallback';
    let settled = false;

    const cleanup = () => {
      try {
        delete win[callbackName];
      } catch {
        win[callbackName] = undefined;
      }
    };

    const fail = (err: Error) => {
      if (settled) return;
      settled = true;
      cleanup();
      googleMapsScriptPromise = null;
      reject(err);
    };

    const succeed = () => {
      if (settled) return;
      if (win.google?.maps?.Map) {
        settled = true;
        cleanup();
        resolve(win.google.maps);
      } else {
        fail(new Error('Google Maps loaded without Map constructor.'));
      }
    };

    const timeoutId = window.setTimeout(() => {
      fail(new Error('Google Maps timed out while loading. Please verify network access and API key.'));
    }, 15000);

    win[callbackName] = () => {
      window.clearTimeout(timeoutId);
      succeed();
    };

    const existingScript = document.querySelector('script[data-nexa-google-maps="true"]') as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.remove();
    }

    const script = document.createElement('script');
    script.setAttribute('data-nexa-google-maps', 'true');
    script.async = true;
    script.defer = true;
    const params = new URLSearchParams({
      key: apiKey,
      v: 'weekly',
      language: 'en',
      region: 'IN',
      callback: callbackName,
    });
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`;
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      fail(new Error('Failed to load Google Maps script. Check your API key or internet connection.'));
    };

    document.head.appendChild(script);
  });

  return googleMapsScriptPromise;
}

function formatRelativeTime(ts: number): string {
  if (!ts) return 'Never';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 15) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildMarkerSvgIcon(fill: string, stroke: string, isSelected: boolean): string {
  const size = isSelected ? 38 : 30;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 36 36">
    <path d="M18 3C11.9 3 7 7.9 7 14c0 8.2 11 19 11 19s11-10.8 11-19c0-6.1-4.9-11-11-11z" fill="${fill}" stroke="${stroke}" stroke-width="2.4"/>
    <circle cx="18" cy="14" r="4.5" fill="#ffffff"/>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

class MapErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error while rendering Google Map.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[AdminLiveLocationMap] Caught map error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-[360px] flex flex-col items-center justify-center p-6 text-center bg-slate-950/80">
          <ShieldAlert className="w-9 h-9 text-rose-400 mb-2" />
          <p className="text-sm font-bold text-white">Interactive Map Temporarily Unavailable</p>
          <p className="text-xs text-slate-400 mt-1 max-w-md">{this.state.message}</p>
          <p className="text-[11px] text-slate-500 mt-2">
            All live GPS coordinates and user locations remain available in the table below.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-3 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 cursor-pointer"
          >
            Retry Map
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const AdminLiveLocationMapInner: React.FC<AdminLiveLocationMapProps> = ({
  users,
  focusedUserId,
  onSelectUser,
  onRefreshAddress,
}) => {
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<Map<string, any>>(new Map());
  const onSelectUserRef = useRef(onSelectUser);
  const hasAutoFittedRef = useRef(false);

  const [mapStatus, setMapStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    GOOGLE_MAPS_API_KEY ? 'loading' : 'idle'
  );
  const [mapErrorText, setMapErrorText] = useState<string>('');
  const [retryNonce, setRetryNonce] = useState(0);
  const [refreshingAddr, setRefreshingAddr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    onSelectUserRef.current = onSelectUser;
  }, [onSelectUser]);

  const usersWithGps = useMemo(
    () =>
      (Array.isArray(users) ? users : []).filter(
        (u) =>
          u &&
          u.hasLiveLocation &&
          typeof u.latitude === 'number' &&
          typeof u.longitude === 'number' &&
          Number.isFinite(u.latitude) &&
          Number.isFinite(u.longitude)
      ),
    [users]
  );

  const focusedUser = useMemo(
    () => usersWithGps.find((u) => u.userId === focusedUserId) || null,
    [usersWithGps, focusedUserId]
  );

  const fitAllPins = useCallback(() => {
    const map = mapInstanceRef.current;
    const gMaps = (window as any).google?.maps;
    if (!map || !gMaps || usersWithGps.length === 0) return;
    try {
      if (usersWithGps.length === 1) {
        const only = usersWithGps[0];
        if (only.latitude !== null && only.longitude !== null) {
          map.panTo({ lat: only.latitude, lng: only.longitude });
          map.setZoom(14);
        }
        return;
      }
      if (gMaps.LatLngBounds) {
        const bounds = new gMaps.LatLngBounds();
        for (const u of usersWithGps) {
          if (u.latitude !== null && u.longitude !== null) {
            bounds.extend({ lat: u.latitude, lng: u.longitude });
          }
        }
        map.fitBounds(bounds, 56);
      }
    } catch (err) {
      console.warn('[AdminLiveLocationMap] fitAllPins warning:', err);
    }
  }, [usersWithGps]);

  // Listen for Google Maps auth / referrer / billing failures without crashing the UI
  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) return;

    const handleAuthFailure = () => {
      setMapStatus('error');
      setMapErrorText(
        'Google Maps rejected this API key (Authentication / Billing / Website Restriction error). Verify Maps JavaScript API is enabled, billing is active, and your domain is allowed in Google Cloud Console.'
      );
    };

    window.addEventListener('gmp-quota-exceeded', handleAuthFailure);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleAuthFailure);
    };
  }, []);

  // Initialize Google Maps instance once
  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY || !mapDivRef.current) return;

    let cancelled = false;
    setMapStatus('loading');
    setMapErrorText('');

    loadGoogleMapsApi(GOOGLE_MAPS_API_KEY)
      .then((gMaps) => {
        if (cancelled || !mapDivRef.current) return;
        try {
          const initialTarget =
            usersWithGps.length > 0 && usersWithGps[0].latitude !== null && usersWithGps[0].longitude !== null
              ? { lat: usersWithGps[0].latitude, lng: usersWithGps[0].longitude }
              : DEFAULT_CENTER;

          const map = new gMaps.Map(mapDivRef.current, {
            center: initialTarget,
            zoom: usersWithGps.length > 0 ? 6 : 5,
            gestureHandling: 'greedy',
            mapTypeControl: true,
            streetViewControl: false,
            fullscreenControl: true,
          });

          mapInstanceRef.current = map;
          setMapStatus('ready');
        } catch (err: any) {
          if (!cancelled) {
            setMapStatus('error');
            setMapErrorText(err?.message || 'Unable to initialize Google Map canvas.');
          }
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setMapStatus('error');
          setMapErrorText(err?.message || 'Failed to load Google Maps API.');
        }
      });

    return () => {
      cancelled = true;
      for (const marker of markersRef.current.values()) {
        try {
          marker.setMap(null);
        } catch {}
      }
      markersRef.current.clear();
      mapInstanceRef.current = null;
      hasAutoFittedRef.current = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retryNonce]);

  // Synchronize live GPS pins smoothly without recreating the map on 5s refresh
  useEffect(() => {
    const map = mapInstanceRef.current;
    const gMaps = (window as any).google?.maps;
    if (mapStatus !== 'ready' || !map || !gMaps?.Marker) return;

    const activeIds = new Set<string>();

    for (const user of usersWithGps) {
      if (user.latitude === null || user.longitude === null) continue;
      activeIds.add(user.userId);

      const isFlagged = user.status === 'frozen' || user.isBlocked;
      const isSelected = focusedUserId === user.userId;
      const pinBg = isFlagged
        ? '#e11d48'
        : user.isOnline
        ? '#10b981'
        : user.isRecent
        ? '#f59e0b'
        : '#64748b';
      const pinBorder = isFlagged
        ? '#9f1239'
        : user.isOnline
        ? '#047857'
        : user.isRecent
        ? '#b45309'
        : '#334155';

      const size = isSelected ? 38 : 30;
      const iconConfig = {
        url: buildMarkerSvgIcon(pinBg, pinBorder, isSelected),
        scaledSize: gMaps.Size ? new gMaps.Size(size, size) : undefined,
        anchor: gMaps.Point ? new gMaps.Point(size / 2, size) : undefined,
      };

      const existing = markersRef.current.get(user.userId);
      if (existing) {
        try {
          existing.setPosition({ lat: user.latitude, lng: user.longitude });
          existing.setTitle(`${user.nickname || 'User'} (${user.phone || user.userId})`);
          existing.setIcon(iconConfig);
          existing.setZIndex(isSelected ? 999 : user.isOnline ? 50 : 10);
        } catch {}
      } else {
        try {
          const marker = new gMaps.Marker({
            position: { lat: user.latitude, lng: user.longitude },
            map,
            title: `${user.nickname || 'User'} (${user.phone || user.userId})`,
            icon: iconConfig,
            zIndex: isSelected ? 999 : user.isOnline ? 50 : 10,
          });
          marker.addListener('click', () => {
            onSelectUserRef.current(user.userId);
          });
          markersRef.current.set(user.userId, marker);
        } catch (err) {
          console.warn('[AdminLiveLocationMap] Marker creation warning:', err);
        }
      }
    }

    // Remove markers for users no longer in GPS list
    for (const [uid, marker] of markersRef.current.entries()) {
      if (!activeIds.has(uid)) {
        try {
          marker.setMap(null);
        } catch {}
        markersRef.current.delete(uid);
      }
    }

    // Auto-fit once when pins first load if no specific user is focused
    if (!hasAutoFittedRef.current && usersWithGps.length > 0 && !focusedUserId) {
      hasAutoFittedRef.current = true;
      fitAllPins();
    }
  }, [mapStatus, usersWithGps, focusedUserId, fitAllPins]);

  // Smoothly focus camera when admin clicks a pin or "View on Map"
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (
      mapStatus !== 'ready' ||
      !map ||
      !focusedUser ||
      focusedUser.latitude === null ||
      focusedUser.longitude === null
    ) {
      return;
    }
    try {
      map.panTo({ lat: focusedUser.latitude, lng: focusedUser.longitude });
      const currentZoom = map.getZoom?.() ?? 5;
      if (currentZoom < 14) {
        map.setZoom(15);
      }
    } catch {}
  }, [mapStatus, focusedUser]);

  const handleRefreshAddress = async (userId: string) => {
    if (!onRefreshAddress) return;
    setRefreshingAddr(true);
    try {
      await onRefreshAddress(userId);
    } finally {
      setRefreshingAddr(false);
    }
  };

  const selectedIsFlagged = focusedUser ? focusedUser.status === 'frozen' || focusedUser.isBlocked : false;

  return (
    <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden shadow-lg">
      {/* Header Bar */}
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/90">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
            <Navigation className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-extrabold text-white truncate">
                Live User GPS Location Map
              </h4>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-black">
                <Radio className="w-3 h-3 animate-pulse" />
                <span>{usersWithGps.length} Live Pin{usersWithGps.length === 1 ? '' : 's'}</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              Click any pin on the map or click &ldquo;View on Map&rdquo; in the table to inspect live user location.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 mr-1">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Online
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Recent
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Flagged
            </span>
          </div>

          {usersWithGps.length > 0 && mapStatus === 'ready' && (
            <button
              type="button"
              onClick={() => {
                onSelectUser(null);
                fitAllPins();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 transition-colors cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-teal-400" />
              <span>Fit All Pins</span>
            </button>
          )}
        </div>
      </div>

      {/* Map Viewport */}
      {!GOOGLE_MAPS_API_KEY ? (
        <div className="w-full h-[360px] flex flex-col items-center justify-center p-6 text-center bg-slate-950/70">
          <ShieldAlert className="w-9 h-9 text-amber-400 mb-2" />
          <p className="text-sm font-bold text-white">Google Maps API Key Not Configured</p>
          <p className="text-xs text-slate-400 mt-1 max-w-md">
            Set <code className="font-mono text-amber-300">VITE_GOOGLE_MAPS_API_KEY</code> in the environment to
            display the interactive Google Map. Live GPS coordinates are still visible in the user table below.
          </p>
        </div>
      ) : (
        <div className="w-full h-[420px] relative bg-slate-950">
          <div ref={mapDivRef} className="w-full h-full" />

          {mapStatus === 'loading' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 z-10 gap-2">
              <Loader2 className="w-7 h-7 text-teal-400 animate-spin" />
              <p className="text-xs font-semibold text-slate-300">Loading Live Google Map...</p>
            </div>
          )}

          {mapStatus === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-slate-950/95 z-20">
              <ShieldAlert className="w-9 h-9 text-amber-400 mb-2" />
              <p className="text-sm font-bold text-white">Google Map Could Not Load</p>
              <p className="text-xs text-slate-300 mt-1 max-w-lg leading-relaxed">
                {mapErrorText || 'Unable to load Google Maps with the current API key.'}
              </p>
              <div className="mt-3 flex items-center gap-2 flex-wrap justify-center">
                <button
                  type="button"
                  onClick={() => {
                    googleMapsScriptPromise = null;
                    setRetryNonce((n) => n + 1);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Retry Map</span>
                </button>
                {focusedUser && focusedUser.latitude !== null && focusedUser.longitude !== null && (
                  <a
                    href={`https://www.google.com/maps?q=${focusedUser.latitude},${focusedUser.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700"
                  >
                    <span>Open Selected User in Google Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
              <p className="text-[11px] text-slate-500 mt-3">
                All {usersWithGps.length} live GPS coordinates remain fully accessible in the user table below.
              </p>
            </div>
          )}

          {/* Selected User Floating Inspector Card (React-native overlay — zero Google InfoWindow portal conflicts) */}
          {focusedUser && focusedUser.latitude !== null && focusedUser.longitude !== null && mapStatus === 'ready' && (
            <div className="absolute left-3 bottom-3 right-3 sm:right-auto sm:w-[320px] z-10 rounded-2xl bg-slate-900/95 border border-slate-700/90 shadow-2xl backdrop-blur-md p-3.5 text-slate-100">
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-800">
                <div className="min-w-0">
                  <div className="font-extrabold text-sm text-white truncate">
                    {focusedUser.nickname || 'User'}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {focusedUser.phone || 'No Phone'} · ID {focusedUser.userId}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase ${
                      selectedIsFlagged
                        ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                        : focusedUser.isOnline
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : focusedUser.isRecent
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {selectedIsFlagged ? 'Flagged' : focusedUser.presenceStatus}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectUser(null)}
                    className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                    title="Close details"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2.5 space-y-1.5 text-[11px]">
                <div className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-400 shrink-0 mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-slate-100 leading-snug">
                      {focusedUser.locationAddress || 'Address lookup pending'}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400 mt-0.5">
                      {focusedUser.latitude.toFixed(6)}, {focusedUser.longitude.toFixed(6)}
                      {focusedUser.locationAccuracy !== null ? ` (±${focusedUser.locationAccuracy}m)` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-slate-300">
                  <Globe className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-mono text-[10px]">IP: {focusedUser.currentIp}</span>
                  <span className="text-slate-600">·</span>
                  <span className="truncate text-slate-400">{focusedUser.activeScreen || 'home'}</span>
                </div>

                <div className="flex items-center gap-1.5 text-slate-400">
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span>GPS updated: {formatRelativeTime(focusedUser.locationUpdatedAt)}</span>
                </div>
              </div>

              <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between gap-1.5 flex-wrap">
                {onRefreshAddress && (
                  <button
                    type="button"
                    onClick={() => void handleRefreshAddress(focusedUser.userId)}
                    disabled={refreshingAddr}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200 text-[10px] font-bold disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-3 h-3 ${refreshingAddr ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const liveUrl = `${window.location.origin}/admin?trackUser=${encodeURIComponent(focusedUser.userId)}`;
                    navigator.clipboard?.writeText(liveUrl);
                    setCopiedLink(true);
                    window.setTimeout(() => setCopiedLink(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 text-[10px] font-bold cursor-pointer border border-sky-500/30"
                  title="Copy direct live tracking link for this user"
                >
                  {copiedLink ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedLink ? 'Copied!' : 'Live Link'}</span>
                </button>

                <a
                  href={`https://www.google.com/maps?q=${focusedUser.latitude},${focusedUser.longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-teal-600 hover:bg-teal-500 text-white text-[10px] font-bold ml-auto"
                >
                  <span>Open Maps</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}

          {usersWithGps.length === 0 && mapStatus === 'ready' && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center z-10">
              <div className="px-3.5 py-2 rounded-xl bg-slate-950/90 border border-slate-700/80 text-slate-200 text-xs font-semibold shadow-xl flex items-center gap-2 backdrop-blur-sm">
                <MapPin className="w-4 h-4 text-teal-400 shrink-0" />
                <span>Waiting for logged-in users to grant phone GPS location permission...</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const AdminLiveLocationMap: React.FC<AdminLiveLocationMapProps> = (props) => {
  return (
    <MapErrorBoundary>
      <AdminLiveLocationMapInner {...props} />
    </MapErrorBoundary>
  );
};
