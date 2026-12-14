import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ShoppingBag,
  ShoppingCart,
  ArrowLeft,
  ArrowRight,
  Search,
  X,
  Plus,
  Minus,
  Trash2,
  Banknote,
  Wallet,
  Zap,
  CheckCircle2,
  Package,
  RefreshCw,
  MapPin,
  Truck,
  ShieldCheck,
  RotateCcw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal,
  User,
  FileText,
  PhoneCall,
  ZoomIn,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ShopProduct, ShopOrder, ShopPaymentMethod } from '../types';
import { formatISTDateTime } from '../services/dbService';

const HERO_BANNER_IMG = '/src/assets/images/ecommerce_shop_hero_1796444917658.jpg';

interface CartEntry {
  productId: string;
  quantity: number;
}

interface CheckoutLineItem {
  product: ShopProduct;
  quantity: number;
}

interface EcommerceShopViewProps {
  mode?: 'overlay' | 'public';
  onClose?: () => void;
  onOpenLogin?: () => void;
}

const isSafeJaduPeRedirectUrl = (raw?: string): boolean => {
  if (!raw) return false;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'jadupe.com' ||
      host.endsWith('.jadupe.com') ||
      host === 'jadupe.in' ||
      host.endsWith('.jadupe.in')
    );
  } catch {
    return false;
  }
};

async function safeJson(res: Response): Promise<any> {
  const txt = await res.text();
  const trimmed = txt.trim();
  if (!trimmed || /^<!doctype\s+html|^<html/i.test(trimmed)) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

const ORDER_STEPS: Array<{ key: string; label: string }> = [
  { key: 'PLACED', label: 'Placed' },
  { key: 'CONFIRMED', label: 'Confirmed' },
  { key: 'SHIPPED', label: 'Shipped' },
  { key: 'DELIVERED', label: 'Delivered' },
];

function getOrderStepIndex(status: string): number {
  switch (status) {
    case 'DELIVERED':
      return 3;
    case 'SHIPPED':
      return 2;
    case 'CONFIRMED':
      return 1;
    case 'PLACED':
      return 0;
    default:
      return -1;
  }
}

function getProductGallery(prod?: ShopProduct | null): string[] {
  if (!prod) return [];
  const list: string[] = [];
  if (Array.isArray(prod.images)) {
    for (const img of prod.images) {
      const s = typeof img === 'string' ? img.trim() : '';
      if (s && !list.includes(s)) list.push(s);
    }
  }
  const primary = typeof prod.imageUrl === 'string' ? prod.imageUrl.trim() : '';
  if (primary && !list.includes(primary)) {
    list.unshift(primary);
  }
  return list;
}

const ProductImageFrame: React.FC<{
  src?: string;
  alt: string;
  className?: string;
  iconClassName?: string;
}> = ({ src, alt, className = 'w-full h-full object-cover', iconClassName = 'w-10 h-10' }) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/80 dark:from-slate-800 dark:to-slate-900 text-slate-400 dark:text-slate-500 p-4 text-center">
        <ShoppingBag className={`${iconClassName} opacity-50 mb-1.5`} />
        <span className="text-[11px] font-medium line-clamp-2 max-w-[140px] opacity-75">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const EcommerceShopView: React.FC<EcommerceShopViewProps> = ({
  mode = 'overlay',
  onClose,
  onOpenLogin,
}) => {
  const {
    user,
    closeModal,
    openModal,
    showToast,
    platformSettings,
    applyJaduPePaymentSuccess,
  } = useApp();

  const catalogRef = useRef<HTMLElement | null>(null);

  const [activeSection, setActiveSection] = useState<'store' | 'product' | 'checkout' | 'orders'>('store');
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');

  // Selected product for PDP + multi-photo gallery state
  const [selectedProduct, setSelectedProduct] = useState<ShopProduct | null>(null);
  const [pdpQuantity, setPdpQuantity] = useState(1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [cardImageIdx, setCardImageIdx] = useState<Record<string, number>>({});

  // Shopping Cart persisted per user
  const cartStorageKey = `nexa_ecom_cart_${user?.id || 'guest'}`;
  const [cart, setCart] = useState<CartEntry[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const saved = localStorage.getItem(cartStorageKey);
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed)
        ? parsed.filter((x) => x && typeof x.productId === 'string' && Number(x.quantity) > 0)
        : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Checkout items (either from Cart or single direct Buy Now)
  const [checkoutSource, setCheckoutSource] = useState<'cart' | 'direct'>('cart');
  const [directCheckoutItem, setDirectCheckoutItem] = useState<{ productId: string; quantity: number } | null>(null);

  // Saved delivery address
  const addrStorageKey = `nexa_ecom_addr_${user?.id || 'guest'}`;
  const savedAddr = useMemo(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(addrStorageKey);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [addrStorageKey]);

  const [shippingName, setShippingName] = useState<string>(savedAddr?.name || user?.nickname || '');
  const [shippingPhone, setShippingPhone] = useState<string>(savedAddr?.phone || user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState<string>(savedAddr?.address || '');
  const [shippingCity, setShippingCity] = useState<string>(savedAddr?.city || '');
  const [shippingPincode, setShippingPincode] = useState<string>(savedAddr?.pincode || '');

  const [paymentMethod, setPaymentMethod] = useState<ShopPaymentMethod>('COD');
  const [preferredWallet, setPreferredWallet] = useState<'auto' | 'rechargeBalance' | 'withdrawalBalance'>('auto');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [placedOrderSuccess, setPlacedOrderSuccess] = useState<ShopOrder | null>(null);
  const [verifyingJpId, setVerifyingJpId] = useState('');

  const storeBrandName = platformSettings?.storeName || 'Nexa AI Store';
  const companyName = platformSettings?.companyLegalName || 'Nexa AI Technologies Inc.';
  const supportEmail = platformSettings?.supportEmail || 'care@nexa-ai.shop';
  const supportPhone = platformSettings?.supportPhone || '+1 (415) 890-4210';
  const merchantAddress =
    platformSettings?.merchantAddress ||
    '548 Market St, Suite 42810, San Francisco, CA 94104, USA';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    } catch {}
  }, [cart, cartStorageKey]);

  useEffect(() => {
    if (user?.nickname && !shippingName) setShippingName(user.nickname);
    if (user?.phone && !shippingPhone) setShippingPhone(user.phone);
  }, [user?.nickname, user?.phone, shippingName, shippingPhone]);

  const loadProducts = useCallback(async () => {
    setIsLoadingProducts(true);
    try {
      const res = await fetch(`/api/shop/products?_ts=${Date.now()}`, {
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
        },
      });
      const data = await safeJson(res);
      if (data?.success && Array.isArray(data.products)) {
        setProducts(data.products);
      }
    } catch {
      // ignore transient network error
    } finally {
      setIsLoadingProducts(false);
    }
  }, []);

  const loadUserOrders = useCallback(async () => {
    if (!user?.id) return;
    setIsLoadingOrders(true);
    try {
      const res = await fetch(`/api/shop/orders?userId=${encodeURIComponent(user.id)}`, {
        headers: { Accept: 'application/json' },
      });
      const data = await safeJson(res);
      if (data?.success && Array.isArray(data.orders)) {
        setOrders(data.orders);
      }
    } catch {
      // ignore
    } finally {
      setIsLoadingOrders(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadProducts();
    loadUserOrders();
    const refreshOnFocus = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        loadProducts();
      }
    };
    window.addEventListener('focus', refreshOnFocus);
    document.addEventListener('visibilitychange', refreshOnFocus);
    return () => {
      window.removeEventListener('focus', refreshOnFocus);
      document.removeEventListener('visibilitychange', refreshOnFocus);
    };
  }, [loadProducts, loadUserOrders]);

  const productById = useMemo(() => {
    const map = new Map<string, ShopProduct>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const cartLines: CheckoutLineItem[] = useMemo(() => {
    const list: CheckoutLineItem[] = [];
    for (const entry of cart) {
      const prod = productById.get(entry.productId);
      if (prod && prod.isActive && prod.stock > 0) {
        list.push({
          product: prod,
          quantity: Math.min(entry.quantity, Math.min(20, prod.stock)),
        });
      }
    }
    return list;
  }, [cart, productById]);

  const cartItemCount = useMemo(
    () => cartLines.reduce((sum, line) => sum + line.quantity, 0),
    [cartLines]
  );

  const cartSubtotalInr = useMemo(
    () => Number(cartLines.reduce((sum, l) => sum + l.product.priceInr * l.quantity, 0).toFixed(2)),
    [cartLines]
  );

  const checkoutLines: CheckoutLineItem[] = useMemo(() => {
    if (checkoutSource === 'direct' && directCheckoutItem) {
      const prod = productById.get(directCheckoutItem.productId);
      if (prod && prod.isActive && prod.stock > 0) {
        return [
          {
            product: prod,
            quantity: Math.min(directCheckoutItem.quantity, Math.min(20, prod.stock)),
          },
        ];
      }
      return [];
    }
    return cartLines;
  }, [checkoutSource, directCheckoutItem, productById, cartLines]);

  const checkoutTotalInr = useMemo(
    () => Number(checkoutLines.reduce((sum, l) => sum + l.product.priceInr * l.quantity, 0).toFixed(2)),
    [checkoutLines]
  );
  const checkoutTotalUsd = Number((checkoutTotalInr / 100).toFixed(2));
  const checkoutMrpTotalInr = useMemo(
    () =>
      Number(
        checkoutLines
          .reduce((sum, l) => sum + Math.max(l.product.mrpInr || 0, l.product.priceInr) * l.quantity, 0)
          .toFixed(2)
      ),
    [checkoutLines]
  );
  const checkoutSavingsInr = Math.max(0, Number((checkoutMrpTotalInr - checkoutTotalInr).toFixed(2)));
  const allCheckoutItemsSupportCod = useMemo(
    () => checkoutLines.length > 0 && checkoutLines.every((l) => l.product.codEnabled),
    [checkoutLines]
  );

  useEffect(() => {
    if (activeSection === 'checkout' && paymentMethod === 'COD' && !allCheckoutItemsSupportCod) {
      setPaymentMethod('NEXA_BALANCE');
    }
  }, [activeSection, paymentMethod, allCheckoutItemsSupportCod]);

  const categories = useMemo(() => {
    const uniq = Array.from(new Set(products.map((p) => (p.category || 'General').trim()).filter(Boolean)));
    return ['All', ...uniq];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && (p.category || 'General').trim() !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q) ||
        (p.badge || '').toLowerCase().includes(q)
      );
    });
    if (sortBy === 'price-asc') return [...list].sort((a, b) => a.priceInr - b.priceInr);
    if (sortBy === 'price-desc') return [...list].sort((a, b) => b.priceInr - a.priceInr);
    return list;
  }, [products, searchQuery, selectedCategory, sortBy]);

  const addToCart = (prod: ShopProduct, qty = 1) => {
    if (prod.stock <= 0) {
      showToast('This product is currently out of stock.', 'error');
      return;
    }
    setCart((prev) => {
      const existing = prev.find((x) => x.productId === prod.id);
      const maxAllowed = Math.min(20, prod.stock);
      if (existing) {
        const nextQty = Math.min(maxAllowed, existing.quantity + qty);
        return prev.map((x) => (x.productId === prod.id ? { ...x, quantity: nextQty } : x));
      }
      return [...prev, { productId: prod.id, quantity: Math.min(maxAllowed, qty) }];
    });
    showToast(`Added "${prod.name}" to your shopping bag.`, 'success');
  };

  const updateCartQty = (productId: string, delta: number) => {
    const prod = productById.get(productId);
    const maxAllowed = Math.min(20, prod?.stock || 20);
    setCart((prev) =>
      prev
        .map((x) => {
          if (x.productId !== productId) return x;
          const next = x.quantity + delta;
          if (next <= 0) return null;
          return { ...x, quantity: Math.min(maxAllowed, next) };
        })
        .filter(Boolean) as CartEntry[]
    );
  };

  const removeFromCart = (productId: string) => {
    setCart((prev) => prev.filter((x) => x.productId !== productId));
  };

  const openProductDetail = (prod: ShopProduct, initialPhotoIdx = 0) => {
    const galleryLen = getProductGallery(prod).length;
    setSelectedProduct(prod);
    setPdpQuantity(1);
    setActiveImageIndex(galleryLen > 0 ? Math.min(Math.max(0, initialPhotoIdx), galleryLen - 1) : 0);
    setIsLightboxOpen(false);
    setActiveSection('product');
  };

  const selectedProductGallery = useMemo(() => getProductGallery(selectedProduct), [selectedProduct]);
  const safePdpImageIdx = Math.min(activeImageIndex, Math.max(0, selectedProductGallery.length - 1));
  const activePdpImageSrc = selectedProductGallery[safePdpImageIdx] || selectedProduct?.imageUrl || '';

  useEffect(() => {
    if (!isLightboxOpen) return;
    const handleKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        setIsLightboxOpen(false);
      } else if (ev.key === 'ArrowRight' && selectedProductGallery.length > 1) {
        setActiveImageIndex((prev) => (prev + 1) % selectedProductGallery.length);
      } else if (ev.key === 'ArrowLeft' && selectedProductGallery.length > 1) {
        setActiveImageIndex((prev) => (prev - 1 + selectedProductGallery.length) % selectedProductGallery.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isLightboxOpen, selectedProductGallery.length]);

  const requireAuthOrProceed = (action: () => void) => {
    if (!user?.id) {
      showToast('Please sign in first to complete your order.', 'info');
      if (onOpenLogin) onOpenLogin();
      else openModal('auth');
      return;
    }
    action();
  };

  const startDirectCheckout = (prod: ShopProduct, qty = 1) => {
    if (prod.stock <= 0) {
      showToast('This product is currently out of stock.', 'error');
      return;
    }
    requireAuthOrProceed(() => {
      setCheckoutSource('direct');
      setDirectCheckoutItem({ productId: prod.id, quantity: Math.min(qty, Math.min(20, prod.stock)) });
      setPaymentMethod(prod.codEnabled ? 'COD' : 'NEXA_BALANCE');
      setCheckoutError('');
      setPlacedOrderSuccess(null);
      setIsCartOpen(false);
      setActiveSection('checkout');
    });
  };

  const startCartCheckout = () => {
    if (cartLines.length === 0) {
      showToast('Your shopping bag is empty.', 'info');
      return;
    }
    requireAuthOrProceed(() => {
      setCheckoutSource('cart');
      setDirectCheckoutItem(null);
      const codOk = cartLines.every((l) => l.product.codEnabled);
      setPaymentMethod(codOk ? 'COD' : 'NEXA_BALANCE');
      setCheckoutError('');
      setPlacedOrderSuccess(null);
      setIsCartOpen(false);
      setActiveSection('checkout');
    });
  };

  const userRechargeBal = Number(user?.rechargeBalance || 0);
  const userWithdrawBal = Number(user?.withdrawalBalance || 0);
  const combinedNexaBalance = Number((userRechargeBal + userWithdrawBal).toFixed(2));
  const availableSelectedBalance =
    preferredWallet === 'rechargeBalance'
      ? userRechargeBal
      : preferredWallet === 'withdrawalBalance'
      ? userWithdrawBal
      : combinedNexaBalance;
  const hasEnoughBalance = availableSelectedBalance + 0.0001 >= checkoutTotalUsd;

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id || checkoutLines.length === 0) return;
    setCheckoutError('');

    const cleanPhone = shippingPhone.replace(/\D/g, '').slice(-10);
    if (!shippingName.trim() || shippingName.trim().length < 2) {
      setCheckoutError('Please enter receiver full name.');
      return;
    }
    if (cleanPhone.length < 10) {
      setCheckoutError('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!shippingAddress.trim() || shippingAddress.trim().length < 5) {
      setCheckoutError('Please enter complete delivery address.');
      return;
    }
    if (paymentMethod === 'COD' && !allCheckoutItemsSupportCod) {
      setCheckoutError('Cash on Delivery is unavailable for one or more items in this order.');
      return;
    }
    if (paymentMethod === 'NEXA_BALANCE' && !hasEnoughBalance) {
      setCheckoutError(
        `Insufficient Nexa AI Balance ($${availableSelectedBalance.toFixed(2)} available, $${checkoutTotalUsd.toFixed(2)} required).`
      );
      return;
    }
    if (paymentMethod === 'JADUPE' && checkoutTotalInr < 10) {
      setCheckoutError('JaduPe minimum payment is ₹10. Choose COD or Nexa AI Balance for orders under ₹10.');
      return;
    }

    // Persist delivery address for future checkouts
    try {
      localStorage.setItem(
        addrStorageKey,
        JSON.stringify({
          name: shippingName.trim(),
          phone: cleanPhone,
          address: shippingAddress.trim(),
          city: shippingCity.trim(),
          pincode: shippingPincode.replace(/\D/g, '').slice(0, 6),
        })
      );
    } catch {}

    setIsSubmitting(true);
    try {
      const payloadItems = checkoutLines.map((l) => ({
        productId: l.product.id,
        quantity: l.quantity,
      }));
      const res = await fetch('/api/shop/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          items: payloadItems,
          productId: payloadItems[0].productId,
          quantity: payloadItems[0].quantity,
          paymentMethod,
          preferredWallet,
          shippingName: shippingName.trim(),
          shippingPhone: cleanPhone,
          shippingAddress: shippingAddress.trim(),
          shippingCity: shippingCity.trim(),
          shippingPincode: shippingPincode.replace(/\D/g, '').slice(0, 6),
        }),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.success) {
        const msg = data?.error || 'Order could not be placed. Please try again.';
        setCheckoutError(msg);
        showToast(msg, 'error');
        return;
      }

      if (paymentMethod === 'JADUPE') {
        const paymentUrl = String(data.paymentUrl || '').trim();
        const jpId = String(data.jadupeOrderId || '').trim();
        if (!paymentUrl || !isSafeJaduPeRedirectUrl(paymentUrl)) {
          setCheckoutError('JaduPe payment link could not be generated. Please try again.');
          return;
        }
        try {
          if (jpId) {
            sessionStorage.setItem('nexa_pending_jadupe_shop_order_id', jpId);
            localStorage.setItem('nexa_pending_jadupe_shop_order_id', jpId);
          }
        } catch {}
        if (checkoutSource === 'cart') setCart([]);
        window.location.assign(paymentUrl);
        return;
      }

      if (paymentMethod === 'NEXA_BALANCE' && (data.user || data.transaction)) {
        applyJaduPePaymentSuccess({
          user: data.user,
          transaction: data.transaction,
        });
      }

      if (checkoutSource === 'cart') setCart([]);
      setPlacedOrderSuccess(data.order);
      showToast(
        paymentMethod === 'COD'
          ? `Order #${data.order?.id} placed with Cash on Delivery!`
          : `Order #${data.order?.id} confirmed & paid via Nexa AI Balance!`,
        'success'
      );
      loadProducts();
      loadUserOrders();
    } catch (err: any) {
      const msg = err?.message || 'Network error while placing order.';
      setCheckoutError(msg);
      showToast(msg, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyJaduPeShopOrder = async (jadupeOrderId: string) => {
    if (!jadupeOrderId) return;
    setVerifyingJpId(jadupeOrderId);
    try {
      const res = await fetch('/api/shop/orders/verify-jadupe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ jadupeOrderId }),
      });
      const data = await safeJson(res);
      if (data?.status === 'COMPLETED') {
        showToast('JaduPe payment verified! Your order is confirmed.', 'success');
        if (data.transaction) {
          applyJaduPePaymentSuccess({ transaction: data.transaction });
        }
      } else if (data?.status === 'FAILED' || data?.status === 'EXPIRED') {
        showToast(data?.message || 'Payment failed or expired.', 'error');
      } else {
        showToast(data?.message || 'Waiting for JaduPe payment confirmation...', 'info');
      }
      await loadUserOrders();
    } catch {
      showToast('Could not verify payment status right now.', 'error');
    } finally {
      setVerifyingJpId('');
    }
  };

  const handleExitStore = () => {
    if (onClose) onClose();
    else closeModal();
  };

  const containerClasses =
    mode === 'overlay'
      ? 'fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col overflow-y-auto overscroll-contain'
      : 'min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col';

  const isShoppingPortalComingSoon = true;

  if (isShoppingPortalComingSoon) {
    return (
      <div className={containerClasses}>
        {/* Minimal Header */}
        <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
          <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleExitStore}
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                aria-label="Back to Home"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <span className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                {storeBrandName}
              </span>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
              <Clock className="w-3.5 h-3.5" />
              Coming Soon
            </span>
          </div>
        </header>

        {/* Centered Coming Soon Showcase */}
        <main className="flex-1 flex items-center justify-center px-4 py-10 sm:py-16">
          <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-2xl p-6 sm:p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center mx-auto shadow-lg shadow-teal-600/25">
              <ShoppingBag className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                <Clock className="w-3.5 h-3.5" />
                <span>Shopping Portal · Coming Soon</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-slate-900 dark:text-white">
                Nexa AI Shopping Portal
              </h1>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed max-w-md mx-auto">
                Our official E-Commerce Shopping Portal is launching soon. Verified products, fast delivery, and instant checkout will go live here very soon.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <Wallet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                <div className="text-xs font-bold text-slate-900 dark:text-white">Easy Checkout</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">COD, Nexa Balance & JaduPe UPI</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <Truck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <div className="text-xs font-bold text-slate-900 dark:text-white">Express Delivery</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Tracked doorstep shipping</div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 space-y-1">
                <ShieldCheck className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <div className="text-xs font-bold text-slate-900 dark:text-white">Verified Products</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">Quality-checked catalog</div>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleExitStore}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white text-xs font-black shadow-md transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>{mode === 'public' ? 'Go to Login' : 'Back to Home'}</span>
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={containerClasses}>
      {/* Sticky E-Commerce Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-6">
          {/* Zone 1: Back & Store Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            {mode === 'overlay' && (
              <button
                type="button"
                onClick={() => {
                  if (activeSection !== 'store') {
                    setActiveSection('store');
                    setPlacedOrderSuccess(null);
                  } else {
                    handleExitStore();
                  }
                }}
                className="w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                aria-label={activeSection !== 'store' ? 'Back to Store' : 'Back to Home'}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setActiveSection('store');
                setPlacedOrderSuccess(null);
              }}
              className="text-base sm:text-lg font-extrabold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {storeBrandName}
            </button>
          </div>

          {/* Zone 2: Live Store Search (Desktop inline) */}
          <div className="hidden md:flex items-center flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (activeSection !== 'store') setActiveSection('store');
              }}
              placeholder="Search products, categories..."
              className="w-full pl-10 pr-9 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-600/40 focus:border-teal-600 transition-all"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Zone 3: Orders, Cart Bag & Account/Close */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {user?.id ? (
              <button
                type="button"
                onClick={() => {
                  setActiveSection('orders');
                  loadUserOrders();
                }}
                className={`px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSection === 'orders'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span className="hidden sm:inline">My Orders</span>
                {orders.length > 0 && (
                  <span className="tabular-nums opacity-80">({orders.length})</span>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => (onOpenLogin ? onOpenLogin() : openModal('auth'))}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="relative px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              aria-label="Open Shopping Bag"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Cart</span>
              <span className="tabular-nums font-bold">({cartItemCount})</span>
            </button>

            {mode === 'overlay' && (
              <button
                type="button"
                onClick={handleExitStore}
                className="hidden sm:flex w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 items-center justify-center text-slate-500 dark:text-slate-400 cursor-pointer"
                aria-label="Close Shop"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="flex-1 w-full">
        {/* ======================== 1. STOREFRONT CATALOG VIEW ======================== */}
        {activeSection === 'store' && (
          <div>
            {/* Mobile Search Row */}
            <div className="md:hidden px-4 pt-3 pb-1 max-w-7xl mx-auto">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products, categories..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Editorial Storefront Hero Banner */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 sm:pt-6">
              <div className="relative rounded-2xl overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-slate-900 min-h-[200px] sm:min-h-[260px] flex items-end">
                <img
                  src={HERO_BANNER_IMG}
                  alt="Nexa E-Commerce Storefront Showcase"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/20" />
                <div className="relative z-10 p-5 sm:p-8 max-w-2xl space-y-3">
                  <div className="text-xs font-medium text-teal-300 tracking-wide">
                    Official Online Store · Free Pan-India Shipping · 7-Day Returns
                  </div>
                  <h1 className="text-2xl sm:text-4xl font-bold text-white tracking-tight leading-tight [text-wrap:balance]">
                    Shop Curated Products Directly From {storeBrandName}
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-200/90 leading-relaxed max-w-xl">
                    Pay your way with Cash on Delivery, instant Nexa AI Balance, or JaduPe UPI checkout.
                  </p>
                  <div className="pt-1 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => catalogRef.current?.scrollIntoView({ behavior: 'smooth' })}
                      className="px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-semibold transition-colors inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>Browse Products</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    {user?.id && (
                      <div className="text-xs text-slate-200/90 tabular-nums">
                        Nexa Balance:{' '}
                        <strong className="text-emerald-300">${combinedNexaBalance.toFixed(2)}</strong>{' '}
                        <span className="opacity-75">(₹{Math.round(combinedNexaBalance * 100).toLocaleString()})</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Filter Toolbar + Product Catalog Grid */}
            <section ref={catalogRef} className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    Featured Catalog
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'} available
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  {/* Category Filter Controls */}
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80 overflow-x-auto max-w-full">
                    {categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                          selectedCategory === cat
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>

                  {/* Sort Select */}
                  <div className="flex items-center gap-1.5 text-xs">
                    <SlidersHorizontal className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as any)}
                      className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 focus:outline-none focus:border-teal-600"
                      aria-label="Sort products"
                    >
                      <option value="newest">Newest First</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Loading / Empty / Product Grid */}
              {isLoadingProducts ? (
                <div className="py-16 text-center text-sm text-slate-500 flex flex-col items-center gap-2.5">
                  <RefreshCw className="w-6 h-6 animate-spin text-teal-600" />
                  <span>Loading store catalog...</span>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 max-w-xl mx-auto space-y-2.5">
                  <Package className="w-10 h-10 text-slate-400 mx-auto" />
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {products.length === 0
                      ? 'No products added to the store yet'
                      : 'No products match your search'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {products.length === 0
                      ? 'Products added from the Admin Panel "E-Commerce Shop" section will appear here immediately for users to shop.'
                      : 'Try clearing your search or selecting another category.'}
                  </p>
                  {products.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedCategory('All');
                      }}
                      className="mt-2 px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-6">
                  {filteredProducts.map((prod) => {
                    const hasDiscount = prod.mrpInr > prod.priceInr;
                    const discountPct = hasDiscount
                      ? Math.round(((prod.mrpInr - prod.priceInr) / prod.mrpInr) * 100)
                      : 0;
                    const outOfStock = prod.stock <= 0;
                    const qtyInCart = cart.find((c) => c.productId === prod.id)?.quantity || 0;
                    const gallery = getProductGallery(prod);
                    const activeIdx = Math.min(cardImageIdx[prod.id] || 0, Math.max(0, gallery.length - 1));
                    const activeCardSrc = gallery[activeIdx] || prod.imageUrl;

                    return (
                      <article
                        key={prod.id}
                        className="group rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                      >
                        {/* Uniform 4:3 Product Media with Multi-Photo Switcher */}
                        <div className="relative aspect-[4/3] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <button
                            type="button"
                            onClick={() => openProductDetail(prod, activeIdx)}
                            className="w-full h-full text-left cursor-pointer block"
                            aria-label={`View ${prod.name}`}
                          >
                            <ProductImageFrame
                              src={activeCardSrc}
                              alt={prod.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </button>
                          {prod.badge && (
                            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-slate-900/85 text-white text-[10px] font-semibold tracking-wide pointer-events-none">
                              {prod.badge}
                            </span>
                          )}
                          {gallery.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCardImageIdx((prev) => ({
                                    ...prev,
                                    [prod.id]: (activeIdx - 1 + gallery.length) % gallery.length,
                                  }));
                                }}
                                className="absolute left-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-950/65 hover:bg-slate-950/85 text-white flex items-center justify-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                                aria-label="Previous photo"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setCardImageIdx((prev) => ({
                                    ...prev,
                                    [prod.id]: (activeIdx + 1) % gallery.length,
                                  }));
                                }}
                                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-slate-950/65 hover:bg-slate-950/85 text-white flex items-center justify-center transition-opacity sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 cursor-pointer"
                                aria-label="Next photo"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                              <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-slate-950/75 text-white text-[10px] font-semibold tabular-nums pointer-events-none">
                                {activeIdx + 1}/{gallery.length}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Product Info Body */}
                        <div className="p-3.5 sm:p-4 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <span className="truncate">{prod.category || 'General'}</span>
                              <span aria-hidden="true">·</span>
                              <span className={outOfStock ? 'text-rose-500 font-medium' : 'text-emerald-600 dark:text-emerald-400 font-medium'}>
                                {outOfStock ? 'Out of stock' : 'In stock'}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() => openProductDetail(prod)}
                              className="text-left w-full cursor-pointer"
                            >
                              <h3 className="text-sm sm:text-[15px] font-semibold text-slate-900 dark:text-white line-clamp-2 leading-snug group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors">
                                {prod.name}
                              </h3>
                            </button>

                            <div className="pt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                              <span className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                                ₹{prod.priceInr.toLocaleString()}
                              </span>
                              {hasDiscount && (
                                <>
                                  <span className="text-xs text-slate-400 line-through">
                                    ₹{prod.mrpInr.toLocaleString()}
                                  </span>
                                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                                    {discountPct}% off
                                  </span>
                                </>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              ${prod.priceUsd.toFixed(2)} Nexa Bal
                              {prod.codEnabled ? ' · COD' : ''}
                            </div>
                          </div>

                          {/* Card Actions */}
                          <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => addToCart(prod, 1)}
                              className="py-2 px-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                            >
                              {qtyInCart > 0 ? `In Cart (${qtyInCart})` : '+ Cart'}
                            </button>
                            <button
                              type="button"
                              disabled={outOfStock}
                              onClick={() => startDirectCheckout(prod, 1)}
                              className="py-2 px-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                            >
                              Buy Now
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Store Guarantees Strip */}
              <div className="pt-6 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                <div className="flex items-start gap-3">
                  <Truck className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">Free Express Shipping</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Dispatched within 24–48 hours across India with doorstep delivery.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">3 Flexible Payment Options</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Pay via Cash on Delivery, Nexa AI Wallet Balance, or JaduPe UPI.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <RotateCcw className="w-5 h-5 text-teal-600 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-sm font-semibold text-slate-900 dark:text-white">7-Day Easy Replacement</div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Quality-checked items backed by dedicated customer care support.
                    </p>
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* ======================== 2. PRODUCT DETAIL PAGE (PDP) ======================== */}
        {activeSection === 'product' && selectedProduct && (
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6 pb-24 sm:pb-10">
            {/* Breadcrumb */}
            <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={() => setActiveSection('store')}
                className="hover:text-teal-700 dark:hover:text-teal-400 cursor-pointer"
              >
                Shop
              </button>
              <ChevronRight className="w-3.5 h-3.5" />
              <span>{selectedProduct.category || 'General'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
              <span className="text-slate-900 dark:text-white font-medium truncate">{selectedProduct.name}</span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-start">
              {/* Left: Multi-Photo Interactive Product Gallery */}
              <div className="lg:col-span-6 space-y-3">
                <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 aspect-[4/3] group">
                  <button
                    type="button"
                    onClick={() => {
                      if (activePdpImageSrc) setIsLightboxOpen(true);
                    }}
                    className={`w-full h-full block ${activePdpImageSrc ? 'cursor-zoom-in' : 'cursor-default'}`}
                    aria-label="Zoom product photo"
                  >
                    <ProductImageFrame
                      src={activePdpImageSrc}
                      alt={`${selectedProduct.name} photo ${safePdpImageIdx + 1}`}
                      className="w-full h-full object-cover"
                      iconClassName="w-16 h-16"
                    />
                  </button>

                  {selectedProductGallery.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveImageIndex(
                            (prev) => (prev - 1 + selectedProductGallery.length) % selectedProductGallery.length
                          )
                        }
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/70 hover:bg-slate-950/90 text-white flex items-center justify-center transition-colors cursor-pointer"
                        aria-label="Previous product photo"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveImageIndex((prev) => (prev + 1) % selectedProductGallery.length)
                        }
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-slate-950/70 hover:bg-slate-950/90 text-white flex items-center justify-center transition-colors cursor-pointer"
                        aria-label="Next product photo"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                      <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/75 text-white text-xs font-semibold tabular-nums pointer-events-none">
                        {safePdpImageIdx + 1} / {selectedProductGallery.length}
                      </span>
                    </>
                  )}

                  {activePdpImageSrc && (
                    <button
                      type="button"
                      onClick={() => setIsLightboxOpen(true)}
                      className="absolute bottom-3 right-3 px-2.5 py-1.5 rounded-lg bg-slate-950/75 hover:bg-slate-950/90 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                      <span>Zoom</span>
                    </button>
                  )}
                </div>

                {/* Clickable Multi-Photo Thumbnail Strip */}
                {selectedProductGallery.length > 1 && (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {selectedProductGallery.map((imgUrl, idx) => {
                      const isSelected = idx === safePdpImageIdx;
                      return (
                        <button
                          key={`${idx}-${imgUrl.slice(0, 28)}`}
                          type="button"
                          onClick={() => setActiveImageIndex(idx)}
                          className={`relative aspect-square rounded-lg overflow-hidden border-2 transition-all bg-slate-100 dark:bg-slate-800 cursor-pointer ${
                            isSelected
                              ? 'border-teal-600 ring-2 ring-teal-600/30 opacity-100'
                              : 'border-slate-200 dark:border-slate-800 opacity-75 hover:opacity-100'
                          }`}
                          aria-label={`View photo ${idx + 1} of ${selectedProductGallery.length}`}
                          aria-pressed={isSelected}
                        >
                          <img
                            src={imgUrl}
                            alt={`${selectedProduct.name} thumbnail ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Right: Contiguous Purchase Module */}
              <div className="lg:col-span-6 space-y-5">
                <div className="space-y-2">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedProduct.category || 'General'}
                    {selectedProduct.badge ? ` · ${selectedProduct.badge}` : ''}
                    {' · '}
                    <span className={selectedProduct.stock > 0 ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-rose-500 font-medium'}>
                      {selectedProduct.stock > 0 ? `In Stock (${selectedProduct.stock} left)` : 'Out of Stock'}
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white leading-tight [text-wrap:balance]">
                    {selectedProduct.name}
                  </h1>

                  <div className="pt-2 flex flex-wrap items-baseline gap-3 tabular-nums">
                    <span className="text-3xl font-extrabold text-slate-900 dark:text-white">
                      ₹{selectedProduct.priceInr.toLocaleString()}
                    </span>
                    {selectedProduct.mrpInr > selectedProduct.priceInr && (
                      <>
                        <span className="text-base text-slate-400 line-through">
                          ₹{selectedProduct.mrpInr.toLocaleString()}
                        </span>
                        <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                          Save ₹{(selectedProduct.mrpInr - selectedProduct.priceInr).toLocaleString()} (
                          {Math.round(((selectedProduct.mrpInr - selectedProduct.priceInr) / selectedProduct.mrpInr) * 100)}% off)
                        </span>
                      </>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Nexa AI Balance equivalent: <strong className="text-slate-800 dark:text-slate-200">${selectedProduct.priceUsd.toFixed(2)} USD</strong> · Inclusive of all taxes
                  </div>
                </div>

                {/* Quantity Selector */}
                <div className="flex items-center gap-4 py-3 border-y border-slate-200 dark:border-slate-800">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Quantity</span>
                  <div className="inline-flex items-center rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900">
                    <button
                      type="button"
                      onClick={() => setPdpQuantity((q) => Math.max(1, q - 1))}
                      className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="px-4 text-sm font-bold tabular-nums">{pdpQuantity}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setPdpQuantity((q) => Math.min(Math.min(20, Math.max(1, selectedProduct.stock)), q + 1))
                      }
                      className="p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <span className="text-xs text-slate-500 dark:text-slate-400 ml-auto tabular-nums">
                    Subtotal: <strong className="text-slate-900 dark:text-white">₹{(selectedProduct.priceInr * pdpQuantity).toLocaleString()}</strong>
                  </span>
                </div>

                {/* Primary Purchase Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={selectedProduct.stock <= 0}
                    onClick={() => {
                      addToCart(selectedProduct, pdpQuantity);
                      setIsCartOpen(true);
                    }}
                    className="py-3 px-5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer"
                  >
                    <ShoppingCart className="w-4 h-4" />
                    <span>Add to Cart</span>
                  </button>
                  <button
                    type="button"
                    disabled={selectedProduct.stock <= 0}
                    onClick={() => startDirectCheckout(selectedProduct, pdpQuantity)}
                    className="py-3 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-45 cursor-pointer"
                  >
                    <span>Buy Now</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Supported Payment Options & Shipping Info */}
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-white">Payment & Delivery Options</div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <Banknote className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{selectedProduct.codEnabled ? 'Cash on Delivery' : 'Prepaid Only'}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Wallet className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Nexa AI Balance</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Zap className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>JaduPe Instant UPI</span>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
                    Free Pan-India delivery in {platformSettings?.shippingDays || '3–5 business days'} · 7-day easy replacement.
                  </div>
                </div>

                {/* Product Description */}
                {selectedProduct.description && (
                  <div className="space-y-1.5">
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Product Details</h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                      {selectedProduct.description}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* ======================== 3. E-COMMERCE CHECKOUT VIEW ======================== */}
        {activeSection === 'checkout' && (
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            {placedOrderSuccess ? (
              /* Order Confirmed Receipt */
              <div className="max-w-lg mx-auto p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-5">
                <div className="w-16 h-16 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-9 h-9" />
                </div>
                <div className="space-y-1">
                  <h1 className="text-xl font-bold text-slate-900 dark:text-white">
                    Order #{placedOrderSuccess.id} Confirmed
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {placedOrderSuccess.paymentMethod === 'COD'
                      ? 'Your Cash on Delivery order has been received. Please pay at the time of delivery.'
                      : 'Payment has been completed via Nexa AI Balance and your order is ready to be packed.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-left text-xs space-y-2.5">
                  {(placedOrderSuccess.items && placedOrderSuccess.items.length > 0
                    ? placedOrderSuccess.items
                    : [
                        {
                          productId: placedOrderSuccess.productId,
                          productName: placedOrderSuccess.productName,
                          quantity: placedOrderSuccess.quantity,
                          lineTotalInr: placedOrderSuccess.totalInr,
                        },
                      ]
                  ).map((it, idx) => (
                    <div key={`${it.productId}-${idx}`} className="flex justify-between gap-2">
                      <span className="text-slate-700 dark:text-slate-200 font-medium">
                        {it.productName} × {it.quantity}
                      </span>
                      <span className="font-semibold tabular-nums">₹{it.lineTotalInr.toLocaleString()}</span>
                    </div>
                  ))}
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex justify-between">
                    <span className="text-slate-500">Payment Mode</span>
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {placedOrderSuccess.paymentMethod === 'COD'
                        ? 'Cash on Delivery (COD)'
                        : placedOrderSuccess.paymentMethod === 'NEXA_BALANCE'
                        ? 'Nexa AI Balance'
                        : 'JaduPe Instant UPI'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Total Payable</span>
                    <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      ₹{placedOrderSuccess.totalInr.toLocaleString()} (${placedOrderSuccess.totalUsd.toFixed(2)})
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                    <strong className="text-slate-800 dark:text-slate-200">Delivering to:</strong>{' '}
                    {placedOrderSuccess.shippingName} ({placedOrderSuccess.shippingPhone}),{' '}
                    {placedOrderSuccess.shippingAddress}
                    {placedOrderSuccess.shippingCity ? `, ${placedOrderSuccess.shippingCity}` : ''}
                    {placedOrderSuccess.shippingPincode ? ` - ${placedOrderSuccess.shippingPincode}` : ''}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedOrderSuccess(null);
                      setActiveSection('orders');
                      loadUserOrders();
                    }}
                    className="py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    Track My Orders
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPlacedOrderSuccess(null);
                      setActiveSection('store');
                    }}
                    className="py-2.5 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              </div>
            ) : checkoutLines.length === 0 ? (
              <div className="max-w-md mx-auto py-14 text-center space-y-3">
                <ShoppingBag className="w-10 h-10 text-slate-400 mx-auto" />
                <h2 className="text-base font-bold">No items selected for checkout</h2>
                <button
                  type="button"
                  onClick={() => setActiveSection('store')}
                  className="px-4 py-2 rounded-lg bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Back to Store
                </button>
              </div>
            ) : (
              <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
                {/* Left Column: Address + Payment Method */}
                <div className="lg:col-span-7 space-y-6">
                  <div>
                    <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
                      Checkout
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Confirm delivery address and choose your payment method
                    </p>
                  </div>

                  {/* Delivery Address Section */}
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <MapPin className="w-4 h-4 text-teal-600" />
                      <span>1. Delivery Address</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={shippingName}
                          onChange={(e) => setShippingName(e.target.value)}
                          placeholder="Receiver full name"
                          className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Mobile Number *
                        </label>
                        <input
                          type="tel"
                          required
                          maxLength={12}
                          value={shippingPhone}
                          onChange={(e) => setShippingPhone(e.target.value)}
                          placeholder="10-digit mobile number"
                          className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono focus:outline-none focus:border-teal-600"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                        Complete Address (House / Street / Village / Landmark) *
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="House no., street name, area, landmark..."
                        className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          City / District
                        </label>
                        <input
                          type="text"
                          value={shippingCity}
                          onChange={(e) => setShippingCity(e.target.value)}
                          placeholder="City"
                          className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm focus:outline-none focus:border-teal-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                          Pincode
                        </label>
                        <input
                          type="text"
                          maxLength={6}
                          value={shippingPincode}
                          onChange={(e) => setShippingPincode(e.target.value.replace(/\D/g, ''))}
                          placeholder="6-digit PIN"
                          className="w-full px-3 py-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-mono focus:outline-none focus:border-teal-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* 3 Payment Options */}
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <ShieldCheck className="w-4 h-4 text-teal-600" />
                      <span>2. Payment Method</span>
                    </div>

                    {/* Option 1: COD */}
                    <button
                      type="button"
                      disabled={!allCheckoutItemsSupportCod}
                      onClick={() => {
                        setPaymentMethod('COD');
                        setCheckoutError('');
                      }}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                        paymentMethod === 'COD'
                          ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/25 ring-1 ring-amber-500'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                          <Banknote className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            Cash on Delivery (COD)
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {allCheckoutItemsSupportCod
                              ? `Pay ₹${checkoutTotalInr.toLocaleString()} in cash/UPI at your doorstep`
                              : 'Not enabled for one or more items in this order'}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          paymentMethod === 'COD' ? 'border-amber-500 bg-amber-500' : 'border-slate-400'
                        }`}
                      >
                        {paymentMethod === 'COD' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>

                    {/* Option 2: Nexa AI Balance */}
                    <div
                      onClick={() => {
                        setPaymentMethod('NEXA_BALANCE');
                        setCheckoutError('');
                      }}
                      className={`w-full p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                        paymentMethod === 'NEXA_BALANCE'
                          ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/25 ring-1 ring-emerald-600'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                            <Wallet className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-slate-900 dark:text-white">
                              Nexa AI Balance
                            </div>
                            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              Available:{' '}
                              <strong className="text-emerald-600 dark:text-emerald-400">
                                ${combinedNexaBalance.toFixed(2)}
                              </strong>{' '}
                              (₹{Math.round(combinedNexaBalance * 100).toLocaleString()})
                            </div>
                          </div>
                        </div>
                        <span
                          className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            paymentMethod === 'NEXA_BALANCE'
                              ? 'border-emerald-600 bg-emerald-600'
                              : 'border-slate-400'
                          }`}
                        >
                          {paymentMethod === 'NEXA_BALANCE' && (
                            <span className="w-1.5 h-1.5 rounded-full bg-white" />
                          )}
                        </span>
                      </div>

                      {paymentMethod === 'NEXA_BALANCE' && (
                        <div className="mt-3 pt-3 border-t border-emerald-500/20 space-y-2.5">
                          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreferredWallet('auto');
                              }}
                              className={`py-1.5 px-2 rounded-lg font-semibold tabular-nums cursor-pointer ${
                                preferredWallet === 'auto'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Auto (${combinedNexaBalance.toFixed(2)})
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreferredWallet('rechargeBalance');
                              }}
                              className={`py-1.5 px-2 rounded-lg font-semibold tabular-nums cursor-pointer ${
                                preferredWallet === 'rechargeBalance'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Charged (${userRechargeBal.toFixed(2)})
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setPreferredWallet('withdrawalBalance');
                              }}
                              className={`py-1.5 px-2 rounded-lg font-semibold tabular-nums cursor-pointer ${
                                preferredWallet === 'withdrawalBalance'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                              }`}
                            >
                              Withdraw (${userWithdrawBal.toFixed(2)})
                            </button>
                          </div>

                          {!hasEnoughBalance && (
                            <div className="flex items-center justify-between text-xs text-rose-600 dark:text-rose-400 font-medium">
                              <span className="tabular-nums">
                                Required ${checkoutTotalUsd.toFixed(2)} — Low Balance
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openModal('recharge');
                                }}
                                className="underline font-semibold text-teal-700 dark:text-teal-400 cursor-pointer"
                              >
                                Add Money
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Option 3: JaduPe Instant UPI */}
                    <button
                      type="button"
                      onClick={() => {
                        setPaymentMethod('JADUPE');
                        setCheckoutError('');
                      }}
                      className={`w-full p-3.5 rounded-xl border text-left flex items-center justify-between transition-all cursor-pointer ${
                        paymentMethod === 'JADUPE'
                          ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/25 ring-1 ring-indigo-600'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                          <Zap className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-slate-900 dark:text-white">
                            JaduPe Instant UPI
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Pay ₹{checkoutTotalInr.toLocaleString()} instantly via PhonePe, GPay, Paytm, or UPI
                          </div>
                        </div>
                      </div>
                      <span
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          paymentMethod === 'JADUPE' ? 'border-indigo-600 bg-indigo-600' : 'border-slate-400'
                        }`}
                      >
                        {paymentMethod === 'JADUPE' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Right Column: Order Summary & Submit CTA */}
                <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 lg:sticky lg:top-20">
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Order Summary ({checkoutLines.reduce((s, l) => s + l.quantity, 0)} item
                      {checkoutLines.reduce((s, l) => s + l.quantity, 0) === 1 ? '' : 's'})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveSection('store')}
                      className="text-xs text-teal-700 dark:text-teal-400 font-medium hover:underline cursor-pointer"
                    >
                      Edit
                    </button>
                  </div>

                  {/* Line Items */}
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {checkoutLines.map((line) => (
                      <div key={line.product.id} className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                          <ProductImageFrame
                            src={line.product.imageUrl}
                            alt={line.product.name}
                            iconClassName="w-5 h-5"
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-1">
                            {line.product.name}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                            ₹{line.product.priceInr.toLocaleString()} × {line.quantity}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                          ₹{(line.product.priceInr * line.quantity).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Price Breakdown */}
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2 text-xs tabular-nums">
                    <div className="flex justify-between text-slate-500 dark:text-slate-400">
                      <span>Subtotal</span>
                      <span>₹{checkoutTotalInr.toLocaleString()}</span>
                    </div>
                    {checkoutSavingsInr > 0 && (
                      <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                        <span>Total Discount Savings</span>
                        <span>-₹{checkoutSavingsInr.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>Pan-India Shipping</span>
                      <span className="font-semibold">FREE</span>
                    </div>
                    <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 flex justify-between items-baseline">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">Total Payable</span>
                      <div className="text-right">
                        <div className="text-lg font-extrabold text-teal-700 dark:text-teal-400">
                          ₹{checkoutTotalInr.toLocaleString()}
                        </div>
                        <div className="text-[11px] text-slate-400">${checkoutTotalUsd.toFixed(2)} USD</div>
                      </div>
                    </div>
                  </div>

                  {checkoutError && (
                    <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{checkoutError}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting || (paymentMethod === 'NEXA_BALANCE' && !hasEnoughBalance)}
                    className={`w-full py-3.5 px-4 rounded-xl font-semibold text-white text-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                      paymentMethod === 'JADUPE'
                        ? 'bg-indigo-600 hover:bg-indigo-700'
                        : paymentMethod === 'NEXA_BALANCE'
                        ? 'bg-emerald-600 hover:bg-emerald-700'
                        : 'bg-teal-700 hover:bg-teal-800'
                    }`}
                  >
                    {isSubmitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>{paymentMethod === 'JADUPE' ? 'Opening JaduPe...' : 'Placing Order...'}</span>
                      </>
                    ) : (
                      <>
                        <span>
                          {paymentMethod === 'COD'
                            ? `Place COD Order · ₹${checkoutTotalInr.toLocaleString()}`
                            : paymentMethod === 'NEXA_BALANCE'
                            ? `Pay $${checkoutTotalUsd.toFixed(2)} via Nexa Balance`
                            : `Pay ₹${checkoutTotalInr.toLocaleString()} via JaduPe`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </section>
        )}

        {/* ======================== 4. MY ORDERS & TRACKING VIEW ======================== */}
        {activeSection === 'orders' && (
          <section className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900 dark:text-white">My E-Commerce Orders</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Track delivery status and payment confirmation for your purchases
                </p>
              </div>
              <button
                type="button"
                onClick={loadUserOrders}
                disabled={isLoadingOrders}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {isLoadingOrders ? (
              <div className="py-16 text-center text-xs text-slate-500">
                <RefreshCw className="w-6 h-6 animate-spin text-teal-600 mx-auto mb-2" />
                Loading your orders...
              </div>
            ) : orders.length === 0 ? (
              <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 space-y-3">
                <Truck className="w-10 h-10 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                  You have not placed any E-Commerce orders yet
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('store')}
                  className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Start Shopping
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {orders.map((ord) => {
                  const stepIdx = getOrderStepIndex(ord.orderStatus);
                  const lineItems =
                    ord.items && ord.items.length > 0
                      ? ord.items
                      : [
                          {
                            productId: ord.productId,
                            productName: ord.productName,
                            productImage: ord.productImage,
                            quantity: ord.quantity,
                            unitPriceInr: ord.unitPriceInr,
                            lineTotalInr: ord.totalInr,
                          },
                        ];

                  return (
                    <div
                      key={ord.id}
                      className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
                    >
                      {/* Top Order Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800 text-xs">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-teal-700 dark:text-teal-400">
                            Order #{ord.id}
                          </span>
                          <span className="text-slate-400">·</span>
                          <span className="text-slate-500 dark:text-slate-400">
                            {formatISTDateTime(ord.createdAt)}
                          </span>
                        </div>
                        <div className="font-semibold text-slate-700 dark:text-slate-200">
                          {ord.orderStatus === 'CANCELLED' ? (
                            <span className="text-rose-600 dark:text-rose-400">Cancelled</span>
                          ) : ord.orderStatus === 'PENDING_PAYMENT' ? (
                            <span className="text-amber-600 dark:text-amber-400">Awaiting Payment</span>
                          ) : (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {ord.orderStatus.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Ordered Items List */}
                      <div className="space-y-2.5">
                        {lineItems.map((it, idx) => (
                          <div key={`${it.productId}-${idx}`} className="flex items-center gap-3">
                            <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                              <ProductImageFrame
                                src={it.productImage}
                                alt={it.productName}
                                iconClassName="w-5 h-5"
                              />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                                {it.productName}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                                Qty: {it.quantity} · ₹{it.unitPriceInr.toLocaleString()} each
                              </div>
                            </div>
                            <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white tabular-nums shrink-0">
                              ₹{it.lineTotalInr.toLocaleString()}
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* 4-Step Visual Progress Tracker */}
                      {stepIdx >= 0 && (
                        <div className="pt-2">
                          <div className="grid grid-cols-4 gap-2">
                            {ORDER_STEPS.map((step, i) => {
                              const done = i <= stepIdx;
                              return (
                                <div key={step.key} className="space-y-1.5">
                                  <div
                                    className={`h-1.5 rounded-full transition-colors ${
                                      done ? 'bg-teal-600' : 'bg-slate-200 dark:bg-slate-800'
                                    }`}
                                  />
                                  <div
                                    className={`text-[11px] font-medium ${
                                      done
                                        ? 'text-teal-700 dark:text-teal-400'
                                        : 'text-slate-400 dark:text-slate-500'
                                    }`}
                                  >
                                    {step.label}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Footer Payment & Shipping Summary */}
                      <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="text-slate-500 dark:text-slate-400">
                          <span>
                            {ord.paymentMethod === 'COD'
                              ? 'Cash on Delivery'
                              : ord.paymentMethod === 'NEXA_BALANCE'
                              ? 'Nexa AI Balance'
                              : 'JaduPe UPI'}
                          </span>
                          {' · '}
                          <strong className="text-slate-800 dark:text-slate-200">{ord.paymentStatus}</strong>
                          {' · '}
                          <span>
                            {ord.shippingName}, {ord.shippingAddress}
                            {ord.shippingCity ? `, ${ord.shippingCity}` : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-bold text-teal-700 dark:text-teal-400 tabular-nums">
                            Total: ₹{ord.totalInr.toLocaleString()}
                          </span>
                          {ord.paymentMethod === 'JADUPE' &&
                            ord.paymentStatus === 'PENDING' &&
                            ord.jadupeOrderId && (
                              <button
                                type="button"
                                disabled={verifyingJpId === ord.jadupeOrderId}
                                onClick={() => handleVerifyJaduPeShopOrder(ord.jadupeOrderId)}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                              >
                                {verifyingJpId === ord.jadupeOrderId ? 'Checking...' : 'Verify Payment'}
                              </button>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Storefront Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <div className="space-y-1">
            <div className="font-bold text-slate-900 dark:text-white">{storeBrandName}</div>
            <div>{companyName} · {merchantAddress}</div>
            <div>Support: {supportEmail} · {supportPhone}</div>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => openModal('policies')}
              className="hover:text-teal-700 dark:hover:text-teal-400 flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Store Policies</span>
            </button>
            <button
              type="button"
              onClick={() => openModal('support')}
              className="hover:text-teal-700 dark:hover:text-teal-400 flex items-center gap-1 cursor-pointer"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Help Desk</span>
            </button>
          </div>
        </div>
      </footer>

      {/* ======================== SLIDE-OVER SHOPPING CART DRAWER ======================== */}
      {isCartOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsCartOpen(false);
          }}
        >
          <aside className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col">
            {/* Drawer Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-teal-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Shopping Bag ({cartItemCount})
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                aria-label="Close cart"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {cartLines.length === 0 ? (
                <div className="py-16 text-center space-y-3">
                  <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                  <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Your shopping bag is empty
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Add products from the catalog to check out together with COD, Nexa Balance, or JaduPe.
                  </p>
                </div>
              ) : (
                cartLines.map((line) => (
                  <div
                    key={line.product.id}
                    className="flex gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800 last:border-0"
                  >
                    <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
                      <ProductImageFrame
                        src={line.product.imageUrl}
                        alt={line.product.name}
                        iconClassName="w-6 h-6"
                      />
                    </div>
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white line-clamp-2">
                            {line.product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(line.product.id)}
                            className="text-slate-400 hover:text-rose-500 p-0.5 cursor-pointer shrink-0"
                            aria-label={`Remove ${line.product.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                          ₹{line.product.priceInr.toLocaleString()} each
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2">
                        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.product.id, -1)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="px-3 text-xs font-bold tabular-nums">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(line.product.id, 1)}
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            aria-label="Increase quantity"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                          ₹{(line.product.priceInr * line.quantity).toLocaleString()}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Cart Footer */}
            {cartLines.length > 0 && (
              <div className="p-5 border-t border-slate-200 dark:border-slate-800 space-y-3 bg-slate-50/70 dark:bg-slate-900">
                <div className="flex items-baseline justify-between tabular-nums">
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
                    Subtotal (Free Delivery)
                  </span>
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-slate-900 dark:text-white">
                      ₹{cartSubtotalInr.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ${(cartSubtotalInr / 100).toFixed(2)} Nexa Balance
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={startCartCheckout}
                  className="w-full py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>Proceed to Checkout</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Full-Screen Multi-Photo Lightbox Viewer */}
      {isLightboxOpen && selectedProduct && activePdpImageSrc && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setIsLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Product photo gallery"
        >
          <div
            className="flex items-center justify-between gap-4 text-white max-w-5xl w-full mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">{selectedProduct.name}</div>
              {selectedProductGallery.length > 1 && (
                <div className="text-xs text-slate-400 tabular-nums">
                  Photo {safePdpImageIdx + 1} of {selectedProductGallery.length}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              className="w-9 h-9 rounded-lg bg-slate-800 hover:bg-slate-700 text-white flex items-center justify-center shrink-0 cursor-pointer"
              aria-label="Close gallery"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-4 max-w-5xl w-full mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {selectedProductGallery.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveImageIndex(
                    (prev) => (prev - 1 + selectedProductGallery.length) % selectedProductGallery.length
                  )
                }
                className="absolute left-0 sm:left-2 z-10 w-10 h-10 rounded-full bg-slate-800/90 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                aria-label="Previous photo"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
            )}

            <img
              src={activePdpImageSrc}
              alt={`${selectedProduct.name} zoomed ${safePdpImageIdx + 1}`}
              referrerPolicy="no-referrer"
              className="max-h-[74vh] max-w-full object-contain rounded-xl select-none"
            />

            {selectedProductGallery.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setActiveImageIndex((prev) => (prev + 1) % selectedProductGallery.length)
                }
                className="absolute right-0 sm:right-2 z-10 w-10 h-10 rounded-full bg-slate-800/90 hover:bg-slate-700 text-white flex items-center justify-center cursor-pointer"
                aria-label="Next photo"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            )}
          </div>

          {selectedProductGallery.length > 1 && (
            <div
              className="flex items-center justify-center gap-2 overflow-x-auto max-w-3xl w-full mx-auto py-1"
              onClick={(e) => e.stopPropagation()}
            >
              {selectedProductGallery.map((imgUrl, idx) => (
                <button
                  key={`lb-${idx}-${imgUrl.slice(0, 24)}`}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-opacity ${
                    idx === safePdpImageIdx
                      ? 'border-teal-500 opacity-100'
                      : 'border-slate-700 opacity-60 hover:opacity-100'
                  }`}
                  aria-label={`Select photo ${idx + 1}`}
                >
                  <img
                    src={imgUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
