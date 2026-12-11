import React, { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
  useApiLoadingStatus,
  APILoadingStatus,
} from '@vis.gl/react-google-maps';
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
const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const MAP_LIBRARIES = ['marker'];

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

interface MapStatusMonitorProps {
  onStatusChange: (status: 'loading' | 'ready' | 'error', errorMessage?: string) => void;
}

const MapStatusMonitor: React.FC<MapStatusMonitorProps> = ({ onStatusChange }) => {
  const apiStatus = useApiLoadingStatus();

  useEffect(() => {
    if (apiStatus === APILoadingStatus.LOADED) {
      onStatusChange('ready');
    } else if (apiStatus === APILoadingStatus.AUTH_FAILURE) {
      onStatusChange(
        'error',
        'Google Maps Platform authentication or quota limit reached. All live GPS coordinates remain available in the table below.'
      );
    } else if (apiStatus === APILoadingStatus.FAILED) {
      onStatusChange(
        'error',
        'Failed to load Google Maps JavaScript API. Check network connectivity and try retrying.'
      );
    } else {
      onStatusChange('loading');
    }
  }, [apiStatus, onStatusChange]);

  return null;
};

interface MapCameraControllerProps {
  usersWithGps: LiveLocationMapUser[];
  focusedUserId: string | null;
  focusedLat: number | null;
  focusedLng: number | null;
  fitTrigger: number;
}

const MapCameraController: React.FC<MapCameraControllerProps> = ({
  usersWithGps,
  focusedUserId,
  focusedLat,
  focusedLng,
  fitTrigger,
}) => {
  const map = useMap();
  const hasAutoFittedRef = useRef(false);
  const usersRef = useRef(usersWithGps);

  useEffect(() => {
    usersRef.current = usersWithGps;
  }, [usersWithGps]);

  const performFitAll = useCallback(() => {
    if (!map) return;
    const list = usersRef.current;
    if (list.length === 0) return;

    try {
      if (list.length === 1) {
        const only = list[0];
        if (only.latitude !== null && only.longitude !== null) {
          map.panTo({ lat: only.latitude, lng: only.longitude });
          map.setZoom(14);
        }
        return;
      }

      let north = -90;
      let south = 90;
      let east = -180;
      let west = 180;
      for (const u of list) {
        if (u.latitude !== null && u.longitude !== null) {
          if (u.latitude > north) north = u.latitude;
          if (u.latitude < south) south = u.latitude;
          if (u.longitude > east) east = u.longitude;
          if (u.longitude < west) west = u.longitude;
        }
      }
      if (north === south && east === west) {
        map.panTo({ lat: north, lng: east });
        map.setZoom(14);
      } else {
        map.fitBounds({ north, south, east, west }, 56);
      }
    } catch (err) {
      console.warn('[AdminLiveLocationMap] fitBounds warning:', err);
    }
  }, [map]);

  // Auto-fit once when pins first load and no user is explicitly selected
  const gpsCount = usersWithGps.length;
  useEffect(() => {
    if (!map || hasAutoFittedRef.current || gpsCount === 0 || focusedUserId) return;
    hasAutoFittedRef.current = true;
    performFitAll();
  }, [map, gpsCount, focusedUserId, performFitAll]);

  // Explicit "Fit All Pins" button trigger
  useEffect(() => {
    if (!map || fitTrigger === 0) return;
    performFitAll();
  }, [map, fitTrigger, performFitAll]);

  // Smoothly focus camera when admin clicks a pin or "View on Map"
  useEffect(() => {
    if (!map || focusedLat === null || focusedLng === null) return;
    try {
      map.panTo({ lat: focusedLat, lng: focusedLng });
      const currentZoom = map.getZoom() ?? 5;
      if (currentZoom < 14) {
        map.setZoom(15);
      }
    } catch (err) {
      console.warn('[AdminLiveLocationMap] panTo warning:', err);
    }
  }, [map, focusedUserId, focusedLat, focusedLng]);

  return null;
};

const AdminLiveLocationMapInner: React.FC<AdminLiveLocationMapProps> = ({
  users,
  focusedUserId,
  onSelectUser,
  onRefreshAddress,
}) => {
  const [mapStatus, setMapStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    GOOGLE_MAPS_API_KEY ? 'loading' : 'idle'
  );
  const [mapErrorText, setMapErrorText] = useState<string>('');
  const [retryNonce, setRetryNonce] = useState(0);
  const [fitTrigger, setFitTrigger] = useState(0);
  const [refreshingAddr, setRefreshingAddr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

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

  const handleStatusChange = useCallback(
    (nextStatus: 'loading' | 'ready' | 'error', errorMessage?: string) => {
      setMapStatus(nextStatus);
      if (errorMessage) {
        setMapErrorText(errorMessage);
      } else if (nextStatus === 'ready') {
        setMapErrorText('');
      }
    },
    []
  );

  // Listen for Google Maps quota / auth failures captured globally without crashing the UI
  useEffect(() => {
    if (!GOOGLE_MAPS_API_KEY) return;

    const handleQuotaExceeded = () => {
      setMapStatus('error');
      setMapErrorText(
        'Google Maps Platform quota or authentication limit reached. Live GPS coordinates remain accessible in the table below.'
      );
    };

    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => {
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    };
  }, []);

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
                <span>
                  {usersWithGps.length} Live Pin{usersWithGps.length === 1 ? '' : 's'}
                </span>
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
                setFitTrigger((n) => n + 1);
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
            Set <code className="font-mono text-amber-300">VITE_GOOGLE_MAPS_API_KEY</code> in your environment
            secrets to display the interactive Google Map. Live GPS coordinates remain visible in the table below.
          </p>
        </div>
      ) : (
        <div className="w-full h-[420px] relative bg-slate-950">
          <APIProvider
            key={retryNonce}
            apiKey={GOOGLE_MAPS_API_KEY}
            version="weekly"
            language="en"
            region="IN"
            libraries={MAP_LIBRARIES}
          >
            <MapStatusMonitor onStatusChange={handleStatusChange} />

            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={DEFAULT_CENTER}
              defaultZoom={5}
              gestureHandling="greedy"
              mapTypeControl={true}
              streetViewControl={false}
              fullscreenControl={true}
              internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
              className="w-full h-full"
            >
              <MapCameraController
                usersWithGps={usersWithGps}
                focusedUserId={focusedUserId}
                focusedLat={focusedUser?.latitude ?? null}
                focusedLng={focusedUser?.longitude ?? null}
                fitTrigger={fitTrigger}
              />

              {usersWithGps.map((user) => {
                if (user.latitude === null || user.longitude === null) return null;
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

                return (
                  <AdvancedMarker
                    key={user.userId}
                    position={{ lat: user.latitude, lng: user.longitude }}
                    title={`${user.nickname || 'User'} (${user.phone || user.userId})`}
                    zIndex={isSelected ? 999 : user.isOnline ? 50 : 10}
                    onClick={() => onSelectUser(user.userId)}
                  >
                    <Pin
                      background={pinBg}
                      borderColor={pinBorder}
                      glyphColor="#ffffff"
                      scale={isSelected ? 1.25 : 1}
                    />
                  </AdvancedMarker>
                );
              })}
            </GoogleMap>
          </APIProvider>

          {mapStatus === 'loading' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-950/85 z-10 gap-2 pointer-events-none">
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
                    setMapStatus('loading');
                    setMapErrorText('');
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

          {/* Selected User Floating Inspector Card */}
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
