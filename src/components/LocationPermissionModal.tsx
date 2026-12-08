import React, { useState } from 'react';
import { MapPin, ShieldCheck, Navigation, LogOut, Loader2, AlertTriangle } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { isLocationExemptPhone } from '../utils/liveLocation';

export const LocationPermissionModal: React.FC = () => {
  const {
    user,
    showLocationPrompt,
    enableLiveLocation,
    logout,
    locationPermission,
  } = useApp();
  const [requesting, setRequesting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!showLocationPrompt || isLocationExemptPhone(user?.phone)) return null;

  const handleAllow = async () => {
    setErrorMsg('');
    setRequesting(true);
    try {
      const ok = await enableLiveLocation();
      if (!ok) {
        setErrorMsg(
          'Location access was blocked by your browser or phone settings. Please enable Location permission for this site in your browser settings and tap Allow Live Location again.'
        );
      }
    } finally {
      setRequesting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-3 sm:p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in slide-in-from-bottom-4 duration-300">
        {/* Top Accent Banner */}
        <div className="relative bg-gradient-to-br from-teal-600 via-emerald-600 to-cyan-700 px-5 pt-5 pb-6 text-white">
          <div className="flex items-center justify-between mb-3">
            <div className="w-12 h-12 rounded-2xl bg-white/20 border border-white/30 flex items-center justify-center shadow-lg">
              <Navigation className="w-6 h-6 text-white" />
            </div>
            <span className="px-2.5 py-1 rounded-full bg-white/20 border border-white/30 text-[10px] font-black uppercase tracking-wider">
              Mandatory
            </span>
          </div>
          <h3 className="text-lg font-extrabold tracking-tight leading-snug">
            Live Location Access Required
          </h3>
          <p className="text-xs text-teal-100 mt-1 leading-relaxed">
            Phone GPS location permission is mandatory to continue using your account.
          </p>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          <div className="space-y-2.5">
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <MapPin className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                <span className="font-bold text-slate-800 dark:text-slate-100 block">
                  Required Login & Security Verification
                </span>
                Your live GPS location is shared securely with the platform administrator while you are signed in.
              </div>
            </div>

            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div className="text-xs text-slate-600 dark:text-slate-300 leading-snug">
                <span className="font-bold text-slate-800 dark:text-slate-100 block">
                  Session Control
                </span>
                Location tracking stops immediately when you log out. Location services integrate Google Maps.
              </div>
            </div>
          </div>

          {(errorMsg || locationPermission === 'denied') && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-rose-700 dark:text-rose-300 text-[11px] leading-snug">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                {errorMsg ||
                  'Location permission is currently blocked in your browser. Tap the lock icon in your browser address bar to allow Location, then tap Allow Live Location again.'}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2 pt-1">
            <button
              type="button"
              onClick={handleAllow}
              disabled={requesting}
              className="w-full py-3 rounded-2xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-extrabold shadow-lg shadow-teal-600/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {requesting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Requesting Phone GPS Permission...</span>
                </>
              ) : (
                <>
                  <Navigation className="w-4 h-4" />
                  <span>Allow Live Location</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={logout}
              disabled={requesting}
              className="w-full py-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout Instead</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
