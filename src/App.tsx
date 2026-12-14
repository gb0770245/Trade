import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { NetworkBackground } from './components/NetworkBackground';
import { Navigation } from './components/Navigation';
import { HomeView } from './components/HomeView';
import { InvestView } from './components/InvestView';
import { NoticeView } from './components/NoticeView';
import { BlogView } from './components/BlogView';
import { AccountView } from './components/AccountView';
import { AuthScreen } from './components/AuthScreen';
import { AuthModal } from './components/AuthModal';
import { RechargeModal } from './components/RechargeModal';
import { WithdrawModal } from './components/WithdrawModal';
import { P2PTransferModal } from './components/P2PTransferModal';
import { SpinWheelModal } from './components/SpinWheelModal';
import { CustomerSupportChat } from './components/CustomerSupportChat';
import { OrdersModal } from './components/OrdersModal';
import { TeamModal } from './components/TeamModal';
import { VipModal } from './components/VipModal';
import { BalanceLedgerModal } from './components/BalanceLedgerModal';
import { RewardsModal } from './components/RewardsModal';
import { AppDownloadModal } from './components/AppDownloadModal';
import { EcommercePoliciesModal } from './components/EcommercePoliciesModal';
import { EcommerceStorefront } from './components/EcommerceStorefront';
import { EcommerceShopView } from './components/EcommerceShopView';
import { KycModal } from './components/KycModal';
import { BankAccountModal } from './components/BankAccountModal';
import { ProfileModal } from './components/ProfileModal';
import { ProductPurchaseModal } from './components/ProductPurchaseModal';
import { PaymentFailedModal } from './components/PaymentFailedModal';
import { OrderSuccessModal } from './components/OrderSuccessModal';
import { AdminPanel } from './components/AdminPanel';
import { AdMobBanner, AdMobScreenPlacement } from './components/AdMobBanner';
import { LocationPermissionModal } from './components/LocationPermissionModal';
import { InAppNotificationCenter } from './components/InAppNotificationCenter';
import { CheckCircle2, AlertCircle, AlertTriangle, Info, BellRing, X } from 'lucide-react';
import {
  subscribeToRingingNotice,
  stopAdminNoticeRing,
  type RingingNoticeState,
} from './utils/noticeNotifications';

const MainContent: React.FC = () => {
  const {
    isAuthenticated,
    openModal,
    theme,
    activeTab,
    setActiveTab,
    activeModal,
    selectedProductForInvest,
    toast,
    showToast,
    isAdminView,
    adminPortalMode,
    paymentFailedData,
    platformSettings,
  } = useApp();

  const [ringingNotice, setRingingNotice] = React.useState<RingingNoticeState | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = React.useState(false);
  const [showPublicStore, setShowPublicStore] = React.useState(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search);
      // Auto-detect Razorpay reviewers, compliance crawlers, or direct store parameters
      return (
        p.get('view') === 'store' ||
        p.get('mode') === 'store' ||
        p.get('store') === '1' ||
        p.get('source') === 'razorpay' ||
        p.get('audit') === 'true' ||
        p.get('compliance') === 'true' ||
        window.location.pathname.startsWith('/store') ||
        window.location.pathname.startsWith('/shop')
      );
    }
    return false;
  });

  React.useEffect(() => {
    return subscribeToRingingNotice(setRingingNotice);
  }, []);

  React.useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  const gmpQuotaBanner = gmpQuotaExceeded ? (
    <div
      role="alert"
      className="sticky top-0 z-[100] w-full bg-amber-50 border-b border-amber-300 text-amber-900 px-4 py-2.5 text-xs flex items-center justify-between gap-3 shadow-sm"
    >
      <div className="flex items-center gap-2 min-w-0">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
        <p className="leading-snug">
          <strong className="font-bold">Google Maps Platform quota reached.</strong> If you are the app owner, visit{' '}
          <a
            href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
            target="_blank"
            rel="noopener noreferrer"
            className="underline font-bold text-amber-950 hover:text-amber-800"
          >
            maps developer site
          </a>{' '}
          for instructions to update your account.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setGmpQuotaExceeded(false)}
        className="p-1 rounded-lg hover:bg-amber-200/70 text-amber-800 shrink-0 cursor-pointer"
        aria-label="Dismiss Google Maps quota notice"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  ) : null;

  const isAnyModalOpen = Boolean(activeModal || selectedProductForInvest || paymentFailedData);

  // Lock background page scroll whenever any modal is open so only the active modal scrolls
  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    const html = document.documentElement;
    const body = document.body;

    if (isAnyModalOpen) {
      const scrollY = window.scrollY;
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      return () => {
        body.style.overflow = '';
        body.style.overscrollBehavior = '';
        html.style.overflow = '';
        html.style.overscrollBehavior = '';
        window.scrollTo(0, scrollY);
      };
    } else {
      body.style.overflow = '';
      body.style.overscrollBehavior = '';
      html.style.overflow = '';
      html.style.overscrollBehavior = '';
    }
  }, [isAnyModalOpen]);

  // Reset scroll to top when switching main navigation tabs
  React.useEffect(() => {
    if (!isAnyModalOpen && typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [activeTab, isAdminView]);

  const getRootThemeClasses = () => {
    switch (theme) {
      case 'obsidian-gold':
        return 'bg-slate-950 text-slate-100 dark';
      case 'cyber-hydrogen':
        return 'bg-slate-950 text-slate-100 dark';
      case 'teal-clean':
      default:
        return 'bg-[#e7f7f6] text-slate-800';
    }
  };

  const renderActiveView = () => {
    switch (activeTab) {
      case 'invest':
        return <InvestView />;
      case 'notice':
        return <NoticeView />;
      case 'blog':
        return <BlogView />;
      case 'account':
        return <AccountView />;
      case 'home':
      default:
        return <HomeView />;
    }
  };

  if (isAdminView) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100">
        {gmpQuotaBanner}
        <AdminPanel portalMode={adminPortalMode === 'agent' ? 'agent' : 'admin'} />
        {toast && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-xs font-semibold animate-in fade-in slide-in-from-top-2">
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-teal-400 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    );
  }

  // STRICT ACCESS CONTROL: When unauthenticated, show ONLY the Login / Sign Up page by default!
  // Outside visitors see the secure Login/Registration portal.
  // Razorpay compliance bots and reviewers can auto-access the store via link or query parameters.
  if (!isAuthenticated) {
    if (showPublicStore) {
      return (
        <div className="min-h-screen relative flex flex-col bg-slate-50 dark:bg-slate-950">
          <EcommerceStorefront onOpenLogin={() => setShowPublicStore(false)} />

          {/* Guest Modals */}
          {activeModal === 'auth' && <AuthModal />}
          {activeModal === 'support' && <CustomerSupportChat />}
          {activeModal === 'policies' && <EcommercePoliciesModal />}
          <PaymentFailedModal />
          <OrderSuccessModal />
        </div>
      );
    }

    return (
      <div className={`min-h-screen relative flex flex-col items-center justify-start overflow-x-hidden transition-colors duration-500 ${getRootThemeClasses()}`}>
        <NetworkBackground theme={theme} />
        <div className="w-full max-w-xl md:max-w-2xl min-h-screen bg-white dark:bg-slate-900 shadow-2xl relative flex flex-col mx-auto overflow-x-hidden border-x border-slate-200/40 dark:border-slate-800/60 z-10 py-2">
          <main className="flex-1 w-full relative flex flex-col">
            <AuthScreen onOpenStore={() => setShowPublicStore(true)} />
          </main>
        </div>

        {/* Essential Modals accessible for guests (Support Chat & Legal Policies) */}
        {activeModal === 'support' && <CustomerSupportChat />}
        {activeModal === 'policies' && <EcommercePoliciesModal />}
        <PaymentFailedModal />
        <OrderSuccessModal />

        {/* Global Toast Feedback */}
        {toast && (
          <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-xs font-semibold animate-in fade-in slide-in-from-top-2">
            {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
            {toast.type === 'info' && <Info className="w-4 h-4 text-teal-400 shrink-0" />}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`min-h-screen relative flex flex-col items-center justify-start overflow-x-hidden transition-colors duration-500 ${getRootThemeClasses()}`}>
      {/* Animated Constellation Network Background */}
      <NetworkBackground theme={theme} />

      {/* Unified Mobile App Container (Same sleek mobile presentation for everyone, outer clutter removed) */}
      <div className="w-full max-w-md min-h-screen bg-white dark:bg-slate-900 shadow-2xl relative flex flex-col mx-auto overflow-x-hidden border-x border-slate-200/40 dark:border-slate-800/60 z-10">
        {/* Docked Top AdMob Banner (when configured as Top) */}
        <AdMobBanner placement={activeTab as AdMobScreenPlacement} variant="docked-top" />

        {/* Main Content Stage */}
        <main
          className={`flex-1 w-full relative flex flex-col ${
            platformSettings?.isAdMobEnabled !== false &&
            platformSettings?.adMobPosition === 'bottom' &&
            Boolean(platformSettings?.adSenseBannerSlot?.trim()) &&
            platformSettings?.adMobPlacements?.[activeTab as AdMobScreenPlacement] !== false
              ? 'pb-16'
              : ''
          }`}
        >
          {renderActiveView()}
        </main>

        {/* Docked Bottom AdMob Banner above Navigation Bar (when configured as Bottom) */}
        <AdMobBanner placement={activeTab as AdMobScreenPlacement} variant="docked-bottom" />

        {/* Bottom App Navigation Bar (Home, Store, Notice, Blog, Account) */}
        <Navigation />
      </div>

      {/* Dynamic Modals */}
      {activeModal === 'auth' && <AuthModal />}
      {activeModal === 'recharge' && <RechargeModal />}
      {activeModal === 'withdraw' && <WithdrawModal />}
      {activeModal === 'p2p' && <P2PTransferModal />}
      {activeModal === 'support' && <CustomerSupportChat />}
      {activeModal === 'orders' && <OrdersModal />}
      {activeModal === 'team' && <TeamModal />}
      {activeModal === 'vip' && <VipModal />}
      {activeModal === 'balance' && <BalanceLedgerModal />}
      {activeModal === 'rewards' && <RewardsModal />}
      {activeModal === 'download' && <AppDownloadModal />}
      {activeModal === 'policies' && <EcommercePoliciesModal />}
      {activeModal === 'shop' && <EcommerceShopView mode="overlay" />}
      {activeModal === 'kyc' && <KycModal />}
      {activeModal === 'bank' && <BankAccountModal />}
      {activeModal === 'profile' && <ProfileModal />}
      <ProductPurchaseModal />
      <PaymentFailedModal />
      <OrderSuccessModal />
      <LocationPermissionModal />
      <InAppNotificationCenter />

      {/* Ringing Official Admin Notice Alert (Rings 10+ seconds ONLY when Admin posts a new notice) */}
      {ringingNotice && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-24px)] max-w-md rounded-2xl bg-slate-950 text-white border border-teal-400/60 shadow-2xl shadow-teal-950/60 p-3.5 animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 text-teal-300 flex items-center justify-center shrink-0 animate-bounce">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-teal-300">
                  New Official Notice · Ringing ({ringingNotice.secondsLeft}s)
                </span>
              </div>
              <h4 className="text-xs font-extrabold text-white mt-0.5 line-clamp-1">
                {ringingNotice.title}
              </h4>
              <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2 leading-snug">
                {ringingNotice.content}
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopAdminNoticeRing();
                    setActiveTab('notice');
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-bold cursor-pointer"
                >
                  View Notice
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Global Toast Feedback */}
      {toast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-slate-900 text-white shadow-2xl border border-slate-700 text-xs font-semibold animate-in fade-in slide-in-from-top-2">
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-teal-400 shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('[AppErrorBoundary] Uncaught render error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-slate-900 border border-slate-800 p-6 text-center shadow-2xl">
            <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto mb-3" />
            <h2 className="text-base font-extrabold text-white">Something went wrong</h2>
            <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
              {this.state.errorMessage}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <MainContent />
      </AppProvider>
    </AppErrorBoundary>
  );
}
