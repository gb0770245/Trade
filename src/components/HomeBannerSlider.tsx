import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { HomeBanner } from '../types';
import { DEFAULT_HOME_BANNERS } from '../data/mockData';

export const HomeBannerSlider: React.FC = () => {
  const { platformSettings, setActiveTab, openModal } = useApp();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Get active banners sorted by order
  const rawBanners = platformSettings.homeBanners && platformSettings.homeBanners.length > 0
    ? platformSettings.homeBanners
    : DEFAULT_HOME_BANNERS;

  const activeBanners: HomeBanner[] = rawBanners
    .filter((b) => b.isActive !== false && b.actionType !== 'spin' && !b.title?.toLowerCase().includes('spin'))
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const banners = activeBanners.length > 0
    ? activeBanners
    : DEFAULT_HOME_BANNERS.filter((b) => b.actionType !== 'spin');
  const autoPlaySeconds = Math.max(2, platformSettings.bannerAutoPlaySpeedSeconds || 4);

  // Safe navigation
  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % banners.length);
  }, [banners.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + banners.length) % banners.length);
  }, [banners.length]);

  const goToSlide = (idx: number) => {
    setCurrentIndex(idx);
  };

  // Auto-play timer
  useEffect(() => {
    if (isPaused || banners.length <= 1) return;
    const timer = setInterval(() => {
      nextSlide();
    }, autoPlaySeconds * 1000);

    return () => clearInterval(timer);
  }, [nextSlide, isPaused, autoPlaySeconds, banners.length]);

  // Touch swipe handling
  const handleTouchStart = (e: React.TouchEvent) => {
    setIsPaused(true);
    touchStartX.current = e.targetTouches[0].clientX;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    touchEndX.current = e.targetTouches[0].clientX;
  };

  const handleTouchEnd = () => {
    setIsPaused(false);
    if (!touchStartX.current || !touchEndX.current) return;
    const distance = touchStartX.current - touchEndX.current;
    const minSwipeDistance = 45;

    if (distance > minSwipeDistance) {
      nextSlide();
    } else if (distance < -minSwipeDistance) {
      prevSlide();
    }

    touchStartX.current = null;
    touchEndX.current = null;
  };

  // Multi-action executor for banners
  const handleBannerAction = (banner: HomeBanner, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }

    switch (banner.actionType) {
      case 'invest':
        setActiveTab('invest');
        break;
      case 'recharge':
        openModal('recharge');
        break;
      case 'spin':
        openModal('spin');
        break;
      case 'team':
        openModal('team');
        break;
      case 'support':
        openModal('support');
        break;
      case 'app_download':
        openModal('download');
        break;
      case 'notice':
        setActiveTab('notice');
        break;
      case 'rewards':
        openModal('rewards');
        break;
      case 'url':
        if (banner.actionUrl) {
          window.open(banner.actionUrl, '_blank', 'noopener,noreferrer');
        }
        break;
      default:
        setActiveTab('invest');
        break;
    }
  };

  const currentBanner = banners[currentIndex] || banners[0];

  return (
    <div
      className="relative w-full aspect-[16/8] min-h-[190px] rounded-2xl overflow-hidden shadow-xl border border-teal-600/30 bg-slate-900 select-none group cursor-pointer"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={() => handleBannerAction(currentBanner)}
    >
      {/* Clean Full-Clarity Banner Images (No Text or Dark Overlay) */}
      {banners.map((banner, index) => {
        const isCurrent = index === currentIndex;
        return (
          <div
            key={banner.id || index}
            className={`absolute inset-0 transition-opacity duration-500 ease-in-out ${
              isCurrent ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
            }`}
          >
            <img
              src={banner.imageUrl}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        );
      })}

      {/* Left/Right Navigation Arrows & Dots */}
      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              prevSlide();
            }}
            className="absolute left-2 top-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full bg-black/35 hover:bg-black/65 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center opacity-75 hover:opacity-100 transition-all shadow-md cursor-pointer"
            aria-label="Previous Slide"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              nextSlide();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 z-30 w-7 h-7 rounded-full bg-black/35 hover:bg-black/65 backdrop-blur-sm border border-white/25 text-white flex items-center justify-center opacity-75 hover:opacity-100 transition-all shadow-md cursor-pointer"
            aria-label="Next Slide"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Navigation Dots */}
          <div className="absolute bottom-2 left-0 right-0 z-30 flex items-center justify-center gap-1.5 pointer-events-none">
            {banners.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  goToSlide(idx);
                }}
                className={`pointer-events-auto h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === currentIndex
                    ? 'w-5 bg-emerald-400 shadow-sm shadow-black/40'
                    : 'w-1.5 bg-white/55 hover:bg-white/80'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
};
