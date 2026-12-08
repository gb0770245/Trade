import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  InfoWindow,
  useAdvancedMarkerRef,
  useMap,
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

const MapCameraController: React.FC<{
  focusedUser: LiveLocationMapUser | null;
  usersWithGps: LiveLocationMapUser[];
  fitRequestNonce: number;
}> = ({ focusedUser, usersWithGps, fitRequestNonce }) => {
  const map = useMap();

  const focusedUserId = focusedUser?.userId || '';
  const focusedLat = focusedUser?.latitude ?? null;
  const focusedLng = focusedUser?.longitude ?? null;

  useEffect(() => {
    if (!map || !focusedUserId || focusedLat === null || focusedLng === null) return;
    map.panTo({ lat: focusedLat, lng: focusedLng });
    const currentZoom = map.getZoom() ?? 5;
    if (currentZoom < 14) {
      map.setZoom(15);
    }
  }, [map, focusedUserId, focusedLat, focusedLng]);

  useEffect(() => {
    if (!map || fitRequestNonce === 0 || usersWithGps.length === 0) return;
    if (usersWithGps.length === 1) {
      const only = usersWithGps[0];
      if (only.latitude !== null && only.longitude !== null) {
        map.panTo({ lat: only.latitude, lng: only.longitude });
        map.setZoom(14);
      }
      return;
    }
    const gMaps = (window as any).google?.maps;
    if (gMaps?.LatLngBounds) {
      const bounds = new gMaps.LatLngBounds();
      for (const u of usersWithGps) {
        if (u.latitude !== null && u.longitude !== null) {
          bounds.extend({ lat: u.latitude, lng: u.longitude });
        }
      }
      map.fitBounds(bounds, 56);
    }
  }, [map, fitRequestNonce, usersWithGps]);

  return null;
};

const UserLocationMarker: React.FC<{
  user: LiveLocationMapUser;
  isSelected: boolean;
  onSelect: (userId: string | null) => void;
  onRefreshAddress?: (userId: string) => Promise<void>;
}> = ({ user, isSelected, onSelect, onRefreshAddress }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [refreshingAddr, setRefreshingAddr] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  if (user.latitude === null || user.longitude === null) return null;

  const isFlagged = user.status === 'frozen' || user.isBlocked;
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

  const handleRefreshAddress = async () => {
    if (!onRefreshAddress) return;
    setRefreshingAddr(true);
    try {
      await onRefreshAddress(user.userId);
    } finally {
      setRefreshingAddr(false);
    }
  };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: user.latitude, lng: user.longitude }}
        title={`${user.nickname || 'User'} (${user.phone || user.userId})`}
        onClick={() => onSelect(user.userId)}
      >
        <Pin background={pinBg} borderColor={pinBorder} glyphColor="#ffffff" scale={isSelected ? 1.25 : 1.05} />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} onCloseClick={() => onSelect(null)}>
          <div className="min-w-[230px] max-w-[280px] p-1 text-slate-800">
            <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200">
              <div className="min-w-0">
                <div className="font-extrabold text-sm text-slate-900 truncate">
                  {user.nickname || 'User'}
                </div>
                <div className="text-[11px] font-mono text-slate-500">
                  {user.phone || 'No Phone'} · ID {user.userId}
                </div>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] font-black uppercase shrink-0 ${
                  isFlagged
                    ? 'bg-rose-100 text-rose-700'
                    : user.isOnline
                    ? 'bg-emerald-100 text-emerald-700'
                    : user.isRecent
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {isFlagged ? 'Flagged' : user.presenceStatus}
              </span>
            </div>

            <div className="mt-2 space-y-1.5 text-[11px]">
              <div className="flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-slate-800 leading-snug">
                    {user.locationAddress || 'Address lookup pending'}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                    {user.latitude.toFixed(6)}, {user.longitude.toFixed(6)}
                    {user.locationAccuracy !== null ? ` (±${user.locationAccuracy}m)` : ''}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-slate-600">
                <Globe className="w-3.5 h-3.5 text-cyan-600 shrink-0" />
                <span className="font-mono text-[10px]">IP: {user.currentIp}</span>
                <span className="text-slate-400">·</span>
                <span className="truncate">{user.activeScreen || 'home'}</span>
              </div>

              <div className="flex items-center gap-1.5 text-slate-500">
                <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>GPS updated: {formatRelativeTime(user.locationUpdatedAt)}</span>
              </div>
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-200 flex items-center justify-between gap-1.5 flex-wrap">
              {onRefreshAddress && (
                <button
                  type="button"
                  onClick={() => void handleRefreshAddress()}
                  disabled={refreshingAddr}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold disabled:opacity-60 cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${refreshingAddr ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const liveUrl = `${window.location.origin}/admin?trackUser=${encodeURIComponent(user.userId)}`;
                  navigator.clipboard?.writeText(liveUrl);
                  setCopiedLink(true);
                  window.setTimeout(() => setCopiedLink(false), 1800);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-sky-100 hover:bg-sky-200 text-sky-800 text-[10px] font-bold cursor-pointer"
                title="Copy direct live tracking link for this user"
              >
                {copiedLink ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                <span>{copiedLink ? 'Copied!' : 'Live Link'}</span>
              </button>

              <a
                href={`https://www.google.com/maps?q=${user.latitude},${user.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-bold ml-auto"
              >
                <span>Open Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const AdminLiveLocationMap: React.FC<AdminLiveLocationMapProps> = ({
  users,
  focusedUserId,
  onSelectUser,
  onRefreshAddress,
}) => {
  const [fitRequestNonce, setFitRequestNonce] = useState(0);

  const usersWithGps = useMemo(
    () =>
      users.filter(
        (u) =>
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

  const initialCenter = useMemo(() => {
    if (focusedUser && focusedUser.latitude !== null && focusedUser.longitude !== null) {
      return { lat: focusedUser.latitude, lng: focusedUser.longitude };
    }
    if (usersWithGps.length > 0 && usersWithGps[0].latitude !== null && usersWithGps[0].longitude !== null) {
      return { lat: usersWithGps[0].latitude, lng: usersWithGps[0].longitude };
    }
    return DEFAULT_CENTER;
  }, [focusedUser, usersWithGps]);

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

          {usersWithGps.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSelectUser(null);
                setFitRequestNonce((n) => n + 1);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold border border-slate-700 transition-colors cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-teal-400" />
              <span>Fit All Pins</span>
            </button>
          )}
        </div>
      </div>

      {/* Map Viewport (Explicit height prevents zero-height collapse) */}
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
          <APIProvider
            apiKey={GOOGLE_MAPS_API_KEY}
            libraries={['marker']}
            language="en"
            region="IN"
          >
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={initialCenter}
              defaultZoom={usersWithGps.length > 0 ? 6 : 5}
              gestureHandling="greedy"
              mapTypeControl={true}
              streetViewControl={false}
              fullscreenControl={true}
              style={{ width: '100%', height: '100%' }}
            >
              <MapCameraController
                focusedUser={focusedUser}
                usersWithGps={usersWithGps}
                fitRequestNonce={fitRequestNonce}
              />

              {usersWithGps.map((user) => (
                <UserLocationMarker
                  key={user.userId}
                  user={user}
                  isSelected={focusedUserId === user.userId}
                  onSelect={onSelectUser}
                  onRefreshAddress={onRefreshAddress}
                />
              ))}
            </GoogleMap>
          </APIProvider>

          {usersWithGps.length === 0 && (
            <div className="pointer-events-none absolute inset-x-4 bottom-4 flex justify-center">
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
