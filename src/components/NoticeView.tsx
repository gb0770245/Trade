import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Image as ImageIcon,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INITIAL_NOTICES } from '../data/mockData';
import { AdMobBanner } from './AdMobBanner';
import {
  getNotificationPermissionState,
  isNoticeAlertsEnabled,
  setNoticeAlertsEnabled,
  requestNoticeNotificationPermission,
  seedSeenNoticeIds,
  isBackgroundPushSubscribed,
  subscribeToBackgroundWebPush,
  type BrowserNotificationPermission,
} from '../utils/noticeNotifications';
import {
  formatRealTimeNoticeDate,
  formatLiveClock,
  resolveNoticeTimestampMs,
  getNoticeMediaList,
} from '../utils/noticeTime';

export const NoticeView: React.FC = () => {
  const { goBack, notices, showToast, user } = useApp();
  const rawList = notices && notices.length > 0 ? notices : INITIAL_NOTICES;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [lightboxImage, setLightboxImage] = useState<{ url: string; title: string } | null>(null);

  const [permission, setPermission] = useState<BrowserNotificationPermission>(() =>
    getNotificationPermissionState()
  );
  const [bgPushActive, setBgPushActive] = useState<boolean>(false);
  const [isRequesting, setIsRequesting] = useState(false);

  // Live 1-second ticker so current clock and relative timestamps stay real-time
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Sort notices newest-first using authoritative real-time timestamps
  const noticeList = useMemo(() => {
    return [...rawList].sort((a, b) => {
      const tsA = resolveNoticeTimestampMs(a, nowMs);
      const tsB = resolveNoticeTimestampMs(b, nowMs);
      return tsB - tsA;
    });
  }, [rawList]);

  useEffect(() => {
    const currentPerm = getNotificationPermissionState();
    setPermission(currentPerm);
    seedSeenNoticeIds(noticeList.map((n) => n.id));
    if (currentPerm === 'granted') {
      if (!isNoticeAlertsEnabled()) {
        setNoticeAlertsEnabled(true, { userId: user?.id, userPhone: user?.phone });
      }
      subscribeToBackgroundWebPush({ userId: user?.id, userPhone: user?.phone })
        .then((res) => {
          if (res.ok) setBgPushActive(true);
        })
        .catch(() => {});
    }
    isBackgroundPushSubscribed().then(setBgPushActive).catch(() => {});
  }, [noticeList, user?.id, user?.phone]);

  const handleRequestPermission = async () => {
    setIsRequesting(true);
    try {
      const next = await requestNoticeNotificationPermission({
        userId: user?.id,
        userPhone: user?.phone,
      });
      setPermission(next);
      if (next === 'granted') {
        const subStatus = await isBackgroundPushSubscribed();
        setBgPushActive(subStatus);
        showToast(
          'Notifications enabled! You will receive alerts even when the website is closed.',
          'success'
        );
      } else if (next === 'denied') {
        showToast('Notification permission was blocked. Please allow it from browser settings.', 'error');
      } else if (next === 'unsupported') {
        showToast('Browser notifications are not supported on this device/browser.', 'info');
      } else {
        showToast('Notification permission prompt was dismissed.', 'info');
      }
    } finally {
      setIsRequesting(false);
    }
  };

  const isActive = permission === 'granted';

  return (
    <div className="pb-24 animate-in fade-in duration-300">
      {/* Top Header */}
      <header className="px-4 py-3 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-30">
        <button
          type="button"
          onClick={goBack}
          className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          aria-label="Back to Previous Page"
        >
          <ChevronLeft className="w-6 h-6 text-slate-700 dark:text-slate-200" />
        </button>

        <div className="text-center">
          <h2 className="text-base font-bold text-slate-800 dark:text-slate-100 leading-tight">
            Official Notices
          </h2>
          <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono text-teal-600 dark:text-teal-400 mt-0.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>{formatLiveClock(nowMs)}</span>
          </div>
        </div>

        {isActive ? (
          <span
            className="p-1.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
            aria-label="Notifications Active"
            title="Notifications Active"
          >
            <BellRing className="w-4 h-4" />
          </span>
        ) : (
          <button
            type="button"
            onClick={handleRequestPermission}
            className={`p-1.5 rounded-full transition-colors cursor-pointer ${
              permission === 'denied'
                ? 'bg-rose-500/15 text-rose-500'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-teal-500/15 hover:text-teal-600'
            }`}
            aria-label="Enable Notice Notifications"
            title="Enable Notice Notifications"
          >
            {permission === 'denied' ? (
              <BellOff className="w-4 h-4" />
            ) : (
              <Bell className="w-4 h-4" />
            )}
          </button>
        )}
      </header>

      {/* Notification Permission Banner */}
      <div className="px-4 mt-3">
        {permission === 'default' && (
          <div className="p-3.5 rounded-2xl border border-teal-500/35 bg-gradient-to-r from-teal-500/10 via-emerald-500/10 to-cyan-500/10 dark:from-teal-950/50 dark:to-slate-900 shadow-sm flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                <BellRing className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs font-extrabold text-slate-900 dark:text-white leading-tight">
                  Enable Background Notice Alerts
                </h3>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                  Allow push alerts so you get notified when Admin posts a notice — even when this website is closed.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleRequestPermission}
              disabled={isRequesting}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold whitespace-nowrap shadow-sm transition-colors disabled:opacity-60 cursor-pointer shrink-0"
            >
              {isRequesting ? 'Allowing...' : 'Allow'}
            </button>
          </div>
        )}

        {permission === 'granted' && (
          <div className="p-3.5 rounded-2xl border border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-950/25 shadow-sm flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                {bgPushActive ? 'Background Push Active' : 'Notifications Active'}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {bgPushActive
                  ? 'Delivers Admin notices even when the website is closed'
                  : 'Announces "Nexa AI new notification" when Admin posts a notice'}
              </div>
            </div>
          </div>
        )}

        {permission === 'denied' && (
          <div className="p-3.5 rounded-2xl border border-amber-500/35 bg-amber-50/80 dark:bg-amber-950/30 shadow-sm flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200">
              <div className="font-bold">Notifications Blocked</div>
              <p className="text-amber-800/90 dark:text-amber-300/80 mt-0.5">
                Notification permission is currently blocked in your browser. Open your browser site settings, set <strong>Notifications</strong> to <strong>Allow</strong>, and refresh this page.
              </p>
            </div>
          </div>
        )}

        {permission === 'unsupported' && (
          <div className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 flex items-center gap-2.5 text-[11px] text-slate-500 dark:text-slate-400">
            <BellOff className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Push notifications are not available in this browser view. Open in Chrome or Safari to enable notice alerts.
            </span>
          </div>
        )}
      </div>

      {/* Google AdMob Adaptive Banner Slot */}
      <div className="px-4 mt-3">
        <AdMobBanner placement="notice" variant="inline" />
      </div>

      {/* Notice List */}
      <div className="px-4 mt-3 space-y-3">
        {noticeList.map((notice) => {
          const timeInfo = formatRealTimeNoticeDate(notice, nowMs);
          const mediaList = getNoticeMediaList(notice);

          return (
            <article
              key={notice.id}
              className={`p-4 rounded-2xl border transition-all ${
                notice.isImportant
                  ? 'border-teal-500/50 bg-teal-50/30 dark:bg-teal-950/20 shadow-sm'
                  : 'border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-[10px] px-2.5 py-0.5 rounded-full font-bold ${
                      notice.isImportant
                        ? 'bg-teal-700 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {notice.tag || 'Official'}
                  </span>
                  {mediaList.some((m) => m.type === 'video') && (
                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-indigo-500/15 text-indigo-600 dark:text-indigo-300">
                      <Video className="w-2.5 h-2.5" />
                      Video
                    </span>
                  )}
                  {mediaList.some((m) => m.type === 'image') && !mediaList.some((m) => m.type === 'video') && (
                    <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                      <ImageIcon className="w-2.5 h-2.5" />
                      Photo
                    </span>
                  )}
                </div>

                <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  <Clock className="w-3 h-3 text-teal-600 dark:text-teal-400 shrink-0" />
                  <span>{timeInfo.exact}</span>
                  {timeInfo.relative && (
                    <span className="text-teal-700 dark:text-teal-400 font-semibold">
                      · {timeInfo.relative}
                    </span>
                  )}
                </span>
              </div>

              <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 mb-1 leading-snug">
                {notice.title}
              </h3>

              {notice.content && (
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed whitespace-pre-line">
                  {notice.content}
                </p>
              )}

              {/* Attached Photos & Videos */}
              {mediaList.length > 0 && (
                <div
                  className={`mt-3 grid gap-2 ${
                    mediaList.length === 1 ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                  }`}
                >
                  {mediaList.map((media) => (
                    <div
                      key={media.id}
                      className="relative rounded-xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-100 dark:bg-slate-950"
                    >
                      {media.type === 'video' ? (
                        <video
                          src={media.url}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full max-h-72 object-contain bg-black"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              url: media.url,
                              title: media.fileName || notice.title,
                            })
                          }
                          className="block w-full text-left relative group cursor-pointer"
                          aria-label={`View full photo for ${notice.title}`}
                        >
                          <img
                            src={media.url}
                            alt={media.fileName || notice.title}
                            loading="lazy"
                            className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.01] ${
                              mediaList.length === 1 ? 'max-h-72' : 'h-44'
                            }`}
                          />
                          <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-black/60 text-white text-[10px] font-semibold flex items-center gap-1 backdrop-blur-sm">
                            <ZoomIn className="w-3 h-3" />
                            View
                          </span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Fullscreen Photo Lightbox Modal */}
      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            aria-label="Close photo preview"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-3xl w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              className="max-h-[82vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
            <p className="text-xs text-slate-300 text-center truncate max-w-full">
              {lightboxImage.title}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
