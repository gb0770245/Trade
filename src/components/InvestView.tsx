import React, { useState, useEffect } from 'react';
import {
  ChevronLeft,
  Headphones,
  LayoutGrid,
  List,
  Sparkles,
  CheckCircle2,
  TrendingUp,
  AlertCircle,
  Clock,
  ShieldCheck,
  ShoppingBag,
  Star,
  FileText,
  BadgePercent,
  Flame,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { InvestmentProduct } from '../types';
import { AdMobBanner } from './AdMobBanner';
import { evaluateProductPurchaseEligibility } from '../utils/productPurchaseRules';

export const InvestView: React.FC = () => {
  const {
    user,
    orders,
    investInProduct,
    goBack,
    openModal,
    products,
    selectedProductForInvest: selectedProduct,
    setSelectedProductForInvest: setSelectedProduct,
    platformSettings,
  } = useApp();

  const [viewMode, setViewMode] = useState<'store' | 'yield'>('store');
  const [activeCategory, setActiveCategory] = useState<'steady' | 'benefits' | 'event'>('steady');
  const [isGrid, setIsGrid] = useState(false);
  const [isInvesting, setIsInvesting] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const hasAnyFlashSale = products.some((p) => Boolean(p.isFlashSale));
  useEffect(() => {
    if (!hasAnyFlashSale) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasAnyFlashSale]);

  const productList = products;
  const filteredProducts = productList.filter((p) => p.category === activeCategory);

  const handleInvestClick = (product: InvestmentProduct) => {
    setSelectedProduct(product);
  };

  const handleConfirmInvestment = async () => {
    if (!selectedProduct) return;
    setIsInvesting(true);
    try {
      const res = await investInProduct(selectedProduct);
      if (res.success) {
        setSelectedProduct(null);
      }
    } finally {
      setIsInvesting(false);
    }
  };

  return (
    <div className="pb-24 animate-in fade-in duration-300">
      {/* Top Header Bar */}
      <header className="px-4 py-3.5 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70 backdrop-blur-md sticky top-0 z-30">
        <button
          type="button"
          onClick={goBack}
          className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Back to Previous Page"
        >
          <ChevronLeft className="w-6 h-6 text-slate-700 dark:text-slate-200" />
        </button>

        <div className="text-center">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {platformSettings.storeName || 'Nexa AI Hardware Store'}
          </h2>
          <p className="text-[10px] text-teal-600 dark:text-teal-400 font-semibold">
            Certified Clean Power Equipment (MCC 5732)
          </p>
        </div>

        <button
          type="button"
          onClick={() => openModal('support')}
          className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Customer Care"
        >
          <Headphones className="w-5 h-5 text-slate-700 dark:text-slate-200" />
        </button>
      </header>


      {/* View Switcher: Retail Storefront (Shopping) vs Asset Yield */}
      <div className="px-4 mt-3">
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setViewMode('store')}
            className={`py-2 px-3 text-xs rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all ${
              viewMode === 'store'
                ? 'bg-teal-700 text-white shadow-md shadow-teal-700/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Retail Hardware Store</span>
            <span className="text-[9px] bg-amber-400 text-slate-950 px-1 rounded font-black">SHOP</span>
          </button>

          <button
            type="button"
            onClick={() => setViewMode('yield')}
            className={`py-2 px-3 text-xs rounded-xl font-bold flex items-center justify-center gap-1.5 transition-all ${
              viewMode === 'yield'
                ? 'bg-teal-700 text-white shadow-md shadow-teal-700/20'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Asset Performance</span>
          </button>
        </div>
      </div>

      {/* Subtabs Filter: Small | Medium | High [Hot] */}
      <div className="px-4 mt-3">
        <div className="flex items-center p-1 rounded-2xl bg-slate-100 dark:bg-slate-800/80">
          <button
            type="button"
            onClick={() => setActiveCategory('steady')}
            className={`flex-1 py-2 text-xs rounded-xl font-bold transition-all ${
              activeCategory === 'steady'
                ? 'bg-white dark:bg-slate-700 text-teal-800 dark:text-teal-200 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Small
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('benefits')}
            className={`flex-1 py-2 text-xs rounded-xl font-bold transition-all ${
              activeCategory === 'benefits'
                ? 'bg-white dark:bg-slate-700 text-teal-800 dark:text-teal-200 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            Medium
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory('event')}
            className={`flex-1 py-2 text-xs rounded-xl font-bold transition-all relative ${
              activeCategory === 'event'
                ? 'bg-white dark:bg-slate-700 text-teal-800 dark:text-teal-200 shadow-sm'
                : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <span>High</span>
            <span className="absolute -top-1 -right-1 text-[9px] bg-rose-500 text-white px-1.5 py-0.2 rounded-full font-bold shadow-sm">
              HOT
            </span>
          </button>
        </div>

        {/* Section title & layout switch */}
        <div className="flex items-center justify-between mt-3 mb-2">
          <div className="flex items-center gap-1.5">
            <span className="w-1.5 h-3.5 bg-teal-700 rounded-full" />
            <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
              {viewMode === 'store'
                ? 'Verified Clean Tech Hardware & Solar Equipment'
                : activeCategory === 'steady'
                ? 'Small Plans'
                : activeCategory === 'benefits'
                ? 'Medium Plans'
                : 'High Plans'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsGrid(!isGrid)}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors"
          >
            {isGrid ? <List className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Product Cards List / Grid */}
      <div className={`px-4 mt-2 space-y-4 ${isGrid ? 'grid grid-cols-1 sm:grid-cols-2 gap-4 space-y-0' : ''}`}>
        {filteredProducts.map((product) => {
          const retailTitle = product.retailName || product.name;
          const sku = product.sku || `NEXA-${product.id.toUpperCase().slice(0, 10)}`;
          const mrp = product.mrp || Math.round(product.price * 1.25);
          const discountPct = Math.round(((mrp - product.price) / mrp) * 100);
          const soldPercent = Math.min(100, Math.round((product.soldCount / product.totalUnits) * 100));
          const eligibility = evaluateProductPurchaseEligibility(product, products, orders, now);
          const flash = eligibility.flashSale;
          const maxPerUser = eligibility.maxPurchasePerUser;
          const userBoughtCount = eligibility.userBoughtCount;
          const isBlocked = !eligibility.allowed;
          const isFlashBlocked = eligibility.reasonCode.startsWith('FLASH_SALE_');

          return (
            <div
              key={product.id}
              className={`rounded-3xl border bg-white dark:bg-slate-900 shadow-sm overflow-hidden transition-all hover:shadow-md ${
                flash.isFlashSale && flash.phase === 'live'
                  ? 'border-orange-400/70 dark:border-orange-500/50 ring-1 ring-orange-500/20'
                  : 'border-slate-200/80 dark:border-slate-800'
              }`}
            >
              {/* Product Header Image Container */}
              <div className="relative h-48 bg-slate-900 overflow-hidden">
                <img
                  src={product.image}
                  alt={retailTitle}
                  className="w-full h-full object-cover brightness-95 hover:scale-105 transition-transform duration-700"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

                {/* SKU or Flash Sale Badge (Left top) */}
                {flash.isFlashSale ? (
                  <span
                    className={`absolute top-3 left-3 text-white font-black text-[10px] px-2.5 py-1 rounded-lg shadow-md flex items-center gap-1 uppercase tracking-wider ${
                      flash.phase === 'live'
                        ? 'bg-gradient-to-r from-orange-600 to-rose-600'
                        : flash.phase === 'upcoming'
                        ? 'bg-amber-600'
                        : 'bg-slate-800/90'
                    }`}
                  >
                    <Flame className="w-3 h-3" />
                    <span>{flash.label}</span>
                  </span>
                ) : (
                  <span className="absolute top-3 left-3 bg-black/60 backdrop-blur-md border border-white/20 text-white font-mono font-bold text-[10px] px-2.5 py-1 rounded-lg shadow-md">
                    {sku}
                  </span>
                )}

                {/* Warranty Badge (Right top) */}
                <span className="absolute top-3 right-3 bg-gradient-to-r from-emerald-600 to-teal-700 text-white font-bold text-[10px] px-2.5 py-1 rounded-lg shadow-md flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>{product.warranty || '3 Yrs Warranty'}</span>
                </span>

                {/* Overlay details at bottom of image */}
                <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[11px] text-amber-300 font-bold">
                    <Star className="w-3 h-3 fill-amber-300" />
                    <span>{product.rating || 4.9}</span>
                    <span className="text-[10px] text-slate-300 font-normal">
                      ({product.reviewCount || 128} verified reviews)
                    </span>
                  </div>
                  <span className="text-[10px] text-emerald-300 font-bold bg-emerald-950/70 px-2 py-0.5 rounded-full border border-emerald-500/30">
                    In Stock • Ready to Dispatch
                  </span>
                </div>
              </div>

              {/* Card Body */}
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100 line-clamp-2">
                    {retailTitle}
                  </h3>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                  {product.description}
                </p>

                {/* Price & Retail Discount Bar */}
                <div className="flex items-baseline gap-2 mt-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-lg font-black text-teal-700 dark:text-teal-400 num-tabular">
                    ${product.price.toFixed(2)}
                  </span>
                  <span className="text-xs text-slate-400 line-through num-tabular">
                    MRP ${mrp.toFixed(2)}
                  </span>
                  <span className="text-[10px] font-extrabold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                    {discountPct}% OFF
                  </span>
                  <span className="text-[10px] text-slate-400 ml-auto">
                    Tax Included
                  </span>
                </div>

                {/* Daily Return (Yield) */}
                <div className="mt-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 text-xs flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-500 shrink-0" />
                  <div className="flex-1 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 font-medium">Daily Return (Yield):</span>
                    <span className="font-black text-emerald-600 dark:text-emerald-400 num-tabular">
                      +${product.dailyEarnings.toFixed(2)} / Day ({product.dailyPercent || (product.price > 0 ? Number(((product.dailyEarnings / product.price) * 100).toFixed(1)) : 50)}%)
                    </span>
                  </div>
                </div>

                {/* Scheduled Flash Sale Live Countdown & Limited Slots Bar */}
                {flash.isFlashSale && (
                  <div
                    className={`mt-2.5 p-2.5 rounded-2xl border ${
                      flash.phase === 'live'
                        ? 'bg-gradient-to-r from-orange-500/15 via-rose-500/10 to-amber-500/15 border-orange-500/40'
                        : flash.phase === 'upcoming'
                        ? 'bg-amber-500/10 border-amber-500/35'
                        : 'bg-slate-100 dark:bg-slate-800/80 border-slate-300/60 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`font-black flex items-center gap-1 uppercase tracking-wide ${
                          flash.phase === 'live'
                            ? 'text-orange-600 dark:text-orange-400'
                            : flash.phase === 'upcoming'
                            ? 'text-amber-700 dark:text-amber-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <Flame className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {flash.phase === 'live'
                            ? `${flash.label} • LIVE`
                            : flash.phase === 'upcoming'
                            ? `${flash.label} • UPCOMING`
                            : flash.phase === 'sold_out'
                            ? `${flash.label} • SOLD OUT`
                            : `${flash.label} • ENDED`}
                        </span>
                      </span>
                      <span className="font-mono font-black text-slate-900 dark:text-white bg-white/80 dark:bg-slate-900/90 px-2 py-0.5 rounded-lg border border-orange-500/25 num-tabular">
                        {flash.phase === 'upcoming'
                          ? `Starts ${flash.formattedCountdown}`
                          : flash.phase === 'live'
                          ? flash.endAt
                            ? `Ends ${flash.formattedCountdown}`
                            : 'LIVE NOW'
                          : flash.phase === 'sold_out'
                          ? '0 Left'
                          : 'Ended'}
                      </span>
                    </div>
                    {flash.totalSlots > 0 && (
                      <div className="mt-2">
                        <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 dark:text-slate-300 mb-1 num-tabular">
                          <span>
                            Limited Slots: {flash.soldSlots} / {flash.totalSlots} Claimed
                          </span>
                          <span
                            className={
                              (flash.remainingSlots ?? 0) <= 5
                                ? 'text-rose-600 dark:text-rose-400 font-black'
                                : 'text-orange-600 dark:text-orange-400'
                            }
                          >
                            {flash.remainingSlots ?? 0} Left
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              flash.phase === 'sold_out'
                                ? 'bg-rose-500'
                                : 'bg-gradient-to-r from-orange-500 to-rose-500'
                            }`}
                            style={{ width: `${flash.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Per-user purchase limit / eligibility indicator if set by Admin */}
                {(maxPerUser > 0 || product.blockIfHasAnyOrder || (isBlocked && !isFlashBlocked)) && (
                  <div
                    className={`mt-2.5 px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center justify-between border ${
                      isBlocked && !isFlashBlocked
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
                        : 'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    <span>
                      {eligibility.reasonCode === 'BLOCKED_BY_OTHER_ORDER'
                        ? '1-Limit Rule:'
                        : product.blockIfHasAnyOrder && maxPerUser === 0
                        ? 'Eligibility:'
                        : 'Buy Limit per User:'}
                    </span>
                    <span className="num-tabular">
                      {isBlocked && !isFlashBlocked
                        ? eligibility.shortLabel
                        : maxPerUser > 0
                        ? user
                          ? `${userBoughtCount} / ${maxPerUser} Bought`
                          : `Max ${maxPerUser}x / User`
                        : 'First-Order Only'}
                    </span>
                  </div>
                )}

                {/* Invest Now CTA Button */}
                <button
                  type="button"
                  onClick={() => handleInvestClick(product)}
                  disabled={isBlocked}
                  className={`w-full mt-3.5 py-3 rounded-xl font-bold text-xs uppercase tracking-wide transition-all flex items-center justify-center gap-1.5 ${
                    isBlocked
                      ? 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-not-allowed'
                      : 'text-white bg-gradient-to-r from-teal-700 to-emerald-600 hover:from-teal-800 hover:to-emerald-700 shadow-md shadow-teal-700/20 active:scale-[0.99] cursor-pointer'
                  }`}
                >
                  {isBlocked ? (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                      <span>{eligibility.shortLabel || 'Not Eligible'}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Invest Now (${product.price.toFixed(2)})</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Google AdMob Adaptive Banner Slot */}
      <div className="px-4 mt-4">
        <AdMobBanner placement="invest" variant="inline" />
      </div>

    </div>
  );
};

