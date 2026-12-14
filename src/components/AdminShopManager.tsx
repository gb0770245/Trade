import React, { useState, useEffect, useCallback } from 'react';
import {
  ShoppingBag,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Upload,
  CheckCircle2,
  Package,
  Truck,
  Wallet,
  Zap,
  Banknote,
  Save,
  X,
  Eye,
  EyeOff,
  Images,
  Star,
} from 'lucide-react';
import { ShopProduct, ShopOrder, ShopOrderStatus, ShopPaymentStatus } from '../types';
import { formatISTDateTime } from '../services/dbService';

interface AdminShopManagerProps {
  adminPin: string;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const MAX_PRODUCT_IMAGES = 8;

const EMPTY_FORM = {
  name: '',
  description: '',
  category: 'Electronics',
  priceInr: '',
  mrpInr: '',
  stock: '50',
  images: [] as string[],
  imageUrlInput: '',
  badge: '',
  codEnabled: true,
  isActive: true,
};

const isSafeImageInput = (val: string): boolean => {
  const s = val.trim();
  if (!s) return false;
  if (/^https?:\/\//i.test(s)) return true;
  if (s.startsWith('/') && !s.startsWith('//')) return true;
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(s)) return true;
  return false;
};

const compressImageFile = (file: File): Promise<string | null> =>
  new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (!rawUrl) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const maxDim = 720;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });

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

export const AdminShopManager: React.FC<AdminShopManagerProps> = ({ adminPin, showToast }) => {
  const [subTab, setSubTab] = useState<'products' | 'orders'>('products');
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [orders, setOrders] = useState<ShopOrder[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [updatingOrderId, setUpdatingOrderId] = useState<string>('');

  const pinHeader = adminPin || '8888';

  const loadShopData = useCallback(async () => {
    setIsLoading(true);
    try {
      const [prodRes, ordRes] = await Promise.all([
        fetch(`/api/shop/products?includeInactive=1&_ts=${Date.now()}`, {
          cache: 'no-store',
          headers: {
            Accept: 'application/json',
            'x-admin-pin': pinHeader,
            'Cache-Control': 'no-cache',
          },
        }),
        fetch(`/api/admin/shop/orders?_ts=${Date.now()}`, {
          cache: 'no-store',
          headers: { Accept: 'application/json', 'x-admin-pin': pinHeader },
        }),
      ]);
      const prodData = await safeJson(prodRes);
      const ordData = await safeJson(ordRes);
      if (prodData?.success && Array.isArray(prodData.products)) {
        setProducts(prodData.products);
      }
      if (ordData?.success && Array.isArray(ordData.orders)) {
        setOrders(ordData.orders);
      }
    } catch {
      showToast('Failed to load shop data. Please refresh.', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [pinHeader, showToast]);

  useEffect(() => {
    loadShopData();
  }, [loadShopData]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_PRODUCT_IMAGES - form.images.length;
    if (remainingSlots <= 0) {
      showToast(`Maximum ${MAX_PRODUCT_IMAGES} photos per product allowed.`, 'error');
      return;
    }

    const validFiles = files.filter((f) => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      showToast('Please select valid image files (PNG/JPG/WEBP).', 'error');
      return;
    }

    const batch = validFiles.slice(0, remainingSlots);
    const compressed = (await Promise.all(batch.map((f) => compressImageFile(f)))).filter(
      (x): x is string => Boolean(x)
    );

    if (compressed.length === 0) {
      showToast('Could not process images. Please try another image.', 'error');
      return;
    }

    setForm((prev) => {
      const next = [...prev.images];
      for (const imgData of compressed) {
        if (next.length >= MAX_PRODUCT_IMAGES) break;
        if (!next.includes(imgData)) next.push(imgData);
      }
      return { ...prev, images: next };
    });

    if (validFiles.length > remainingSlots) {
      showToast(`${compressed.length} photos added (max ${MAX_PRODUCT_IMAGES} photos limit).`, 'info');
    } else {
      showToast(
        compressed.length === 1 ? '1 product photo uploaded!' : `${compressed.length} product photos uploaded!`,
        'success'
      );
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = form.imageUrlInput.trim();
    if (!trimmed) return;
    if (!isSafeImageInput(trimmed)) {
      showToast('Please enter a valid image URL (https://...).', 'error');
      return;
    }
    if (form.images.length >= MAX_PRODUCT_IMAGES) {
      showToast(`Maximum ${MAX_PRODUCT_IMAGES} photos allowed.`, 'error');
      return;
    }
    if (form.images.includes(trimmed)) {
      setForm((prev) => ({ ...prev, imageUrlInput: '' }));
      showToast('This photo is already added.', 'info');
      return;
    }
    setForm((prev) => ({
      ...prev,
      images: [...prev.images, trimmed],
      imageUrlInput: '',
    }));
    showToast('Photo URL added!', 'success');
  };

  const handleSetCoverImage = (idx: number) => {
    setForm((prev) => {
      if (idx <= 0 || idx >= prev.images.length) return prev;
      const copy = [...prev.images];
      const [picked] = copy.splice(idx, 1);
      copy.unshift(picked);
      return { ...prev, images: copy };
    });
  };

  const handleRemoveImage = (idx: number) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.filter((_, i) => i !== idx),
    }));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceInr = parseFloat(form.priceInr);
    if (!form.name.trim()) {
      showToast('Product name is required.', 'error');
      return;
    }
    if (!Number.isFinite(priceInr) || priceInr < 1) {
      showToast('Please enter a valid price (minimum ₹1).', 'error');
      return;
    }

    const finalImages = [...form.images];
    const pendingUrl = form.imageUrlInput.trim();
    if (pendingUrl && isSafeImageInput(pendingUrl) && finalImages.length < MAX_PRODUCT_IMAGES && !finalImages.includes(pendingUrl)) {
      finalImages.push(pendingUrl);
    }

    setIsSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        category: form.category.trim() || 'General',
        priceInr,
        mrpInr: parseFloat(form.mrpInr) || 0,
        stock: Math.max(0, parseInt(form.stock, 10) || 0),
        images: finalImages,
        imageUrl: finalImages[0] || '',
        badge: form.badge.trim(),
        codEnabled: form.codEnabled,
        isActive: form.isActive,
      };

      const url = editingId ? `/api/admin/shop/products/${encodeURIComponent(editingId)}` : '/api/admin/shop/products';
      const method = editingId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': pinHeader,
        },
        body: JSON.stringify(payload),
      });
      const data = await safeJson(res);
      if (!res.ok || !data?.success) {
        showToast(data?.error || 'Could not save product.', 'error');
        return;
      }

      showToast(editingId ? 'Shop product updated!' : 'New Shop product added!', 'success');
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadShopData();
    } catch (err: any) {
      showToast(err?.message || 'Error saving shop product.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditClick = (prod: ShopProduct) => {
    const existingImages =
      Array.isArray(prod.images) && prod.images.length > 0
        ? [...prod.images]
        : prod.imageUrl
        ? [prod.imageUrl]
        : [];
    setEditingId(prod.id);
    setForm({
      name: prod.name,
      description: prod.description || '',
      category: prod.category || 'General',
      priceInr: String(prod.priceInr),
      mrpInr: prod.mrpInr ? String(prod.mrpInr) : '',
      stock: String(prod.stock),
      images: existingImages,
      imageUrlInput: '',
      badge: prod.badge || '',
      codEnabled: prod.codEnabled,
      isActive: prod.isActive,
    });
    setSubTab('products');
  };

  const handleToggleActive = async (prod: ShopProduct) => {
    try {
      const res = await fetch(`/api/admin/shop/products/${encodeURIComponent(prod.id)}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': pinHeader,
        },
        body: JSON.stringify({ isActive: !prod.isActive }),
      });
      const data = await safeJson(res);
      if (res.ok && data?.success) {
        showToast(prod.isActive ? 'Product hidden from Shop' : 'Product published in Shop', 'info');
        await loadShopData();
      }
    } catch {}
  };

  const handleDeleteProduct = async (prod: ShopProduct) => {
    try {
      const res = await fetch(`/api/admin/shop/products/${encodeURIComponent(prod.id)}`, {
        method: 'DELETE',
        headers: { Accept: 'application/json', 'x-admin-pin': pinHeader },
      });
      const data = await safeJson(res);
      if (res.ok && data?.success) {
        showToast(`"${prod.name}" deleted from Shop.`, 'success');
        if (editingId === prod.id) {
          setEditingId(null);
          setForm(EMPTY_FORM);
        }
        await loadShopData();
      } else {
        showToast(data?.error || 'Could not delete product.', 'error');
      }
    } catch {
      showToast('Failed to delete product.', 'error');
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    orderStatus: ShopOrderStatus,
    paymentStatus: ShopPaymentStatus
  ) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await fetch(`/api/admin/shop/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-admin-pin': pinHeader,
        },
        body: JSON.stringify({ orderStatus, paymentStatus }),
      });
      const data = await safeJson(res);
      if (res.ok && data?.success) {
        showToast(`Order #${orderId} updated to ${orderStatus}`, 'success');
        await loadShopData();
      } else {
        showToast(data?.error || 'Failed to update order status.', 'error');
      }
    } catch {
      showToast('Network error updating order.', 'error');
    } finally {
      setUpdatingOrderId('');
    }
  };

  const previewPriceInr = parseFloat(form.priceInr) || 0;
  const previewPriceUsd = (previewPriceInr / 100).toFixed(2);

  return (
    <div className="space-y-5">
      {/* Header & Sub-Tabs */}
      <div className="p-5 rounded-2xl bg-slate-900/90 border border-teal-500/30 shadow-xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-teal-400">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-black text-white">E-Commerce Shop Manager (Products & Orders)</h2>
            <p className="text-xs text-slate-400">
              Products added here appear immediately in the Home page <strong>Shop</strong> E-Commerce store (with Cart, Product Details, COD, Nexa AI Balance, and JaduPe UPI).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('products')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              subTab === 'products'
                ? 'bg-teal-600 text-white shadow-md shadow-teal-600/30'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Products ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('orders')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              subTab === 'orders'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Customer Orders ({orders.length})
          </button>
          <button
            type="button"
            onClick={loadShopData}
            disabled={isLoading}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {subTab === 'products' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Add / Edit Shop Product Form */}
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3.5 h-fit"
          >
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
              <div className="text-sm font-black text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-teal-400" />
                <span>{editingId ? 'Edit Shop Product' : 'Add New Shop Product'}</span>
              </div>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Cancel
                </button>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Product Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Smart Watch Pro / Wireless Earbuds"
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-teal-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Selling Price (₹ INR) *
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={form.priceInr}
                  onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
                  placeholder="e.g. 499"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono font-bold text-emerald-300 focus:outline-none focus:border-teal-500"
                />
                {previewPriceInr > 0 && (
                  <p className="text-[10px] text-teal-400 mt-1 font-mono">
                    Nexa Balance: ${previewPriceUsd} USD
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  MRP (₹ Optional)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={form.mrpInr}
                  onChange={(e) => setForm({ ...form, mrpInr: e.target.value })}
                  placeholder="e.g. 999"
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                <input
                  type="text"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Electronics"
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Stock Qty</label>
                <input
                  type="number"
                  min="0"
                  value={form.stock}
                  onChange={(e) => setForm({ ...form, stock: e.target.value })}
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-white focus:outline-none focus:border-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Badge</label>
                <input
                  type="text"
                  value={form.badge}
                  onChange={(e) => setForm({ ...form, badge: e.target.value })}
                  placeholder="HOT / NEW"
                  className="w-full px-2.5 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-amber-300 focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-300">
                  Product Photos (Multiple Upload or URL)
                </label>
                <span className="text-[11px] font-mono text-teal-400">
                  {form.images.length}/{MAX_PRODUCT_IMAGES}
                </span>
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={form.imageUrlInput}
                  onChange={(e) => setForm({ ...form, imageUrlInput: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddImageUrl();
                    }
                  }}
                  placeholder="Paste image URL (https://...)"
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-teal-500"
                />
                <button
                  type="button"
                  onClick={handleAddImageUrl}
                  disabled={!form.imageUrlInput.trim() || form.images.length >= MAX_PRODUCT_IMAGES}
                  className="px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-45"
                >
                  Add
                </button>
                <label
                  className={`px-3 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 shrink-0 ${
                    form.images.length >= MAX_PRODUCT_IMAGES ? 'opacity-45 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    disabled={form.images.length >= MAX_PRODUCT_IMAGES}
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </label>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Select and upload multiple photos at once (up to {MAX_PRODUCT_IMAGES}). The first photo is used as the cover.
              </p>

              {form.images.length > 0 && (
                <div className="mt-2.5 grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                  {form.images.map((imgSrc, idx) => (
                    <div
                      key={`${idx}-${imgSrc.slice(0, 32)}`}
                      className={`relative group rounded-lg overflow-hidden aspect-square bg-slate-900 border ${
                        idx === 0 ? 'border-teal-500' : 'border-slate-800'
                      }`}
                    >
                      <img
                        src={imgSrc}
                        alt={`Product photo ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-md bg-slate-950/85 hover:bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                        title="Remove photo"
                        aria-label={`Remove photo ${idx + 1}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                      {idx === 0 ? (
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-teal-600/95 text-white text-[9px] font-bold flex items-center gap-0.5">
                          <Star className="w-2.5 h-2.5 fill-current" />
                          Cover
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSetCoverImage(idx)}
                          className="absolute bottom-1 left-1 right-1 py-0.5 rounded bg-slate-950/80 hover:bg-teal-600 text-white text-[9px] font-semibold cursor-pointer transition-colors"
                        >
                          Set Cover
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Description</label>
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Product specs, warranty, delivery info..."
                className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-teal-500"
              />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.codEnabled}
                  onChange={(e) => setForm({ ...form, codEnabled: e.target.checked })}
                  className="rounded accent-teal-500"
                />
                <span>Allow Cash on Delivery (COD)</span>
              </label>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded accent-teal-500"
                />
                <span>Show in Shop</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={isSaving}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-teal-600/25 cursor-pointer disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSaving ? 'Saving...' : editingId ? 'Update Shop Product' : 'Add Product to Shop'}
              </span>
            </button>
          </form>

          {/* Listed Shop Products */}
          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs font-bold text-slate-300 flex items-center justify-between">
              <span>Live Shop Catalog ({products.length} products)</span>
              <span className="text-[11px] text-slate-500">1 USD = ₹100 INR</span>
            </div>

            {products.length === 0 ? (
              <div className="p-8 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 text-center space-y-2">
                <Package className="w-10 h-10 text-slate-600 mx-auto" />
                <div className="text-sm font-bold text-slate-300">No products in Shop yet</div>
                <p className="text-xs text-slate-500">
                  Add your first product using the form on the left — it will appear immediately in the Home page <strong>Shop</strong> section.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {products.map((prod) => (
                  <div
                    key={prod.id}
                    className={`rounded-2xl bg-slate-900/90 border overflow-hidden flex flex-col ${
                      prod.isActive ? 'border-slate-800' : 'border-rose-500/30 opacity-75'
                    }`}
                  >
                    <div className="relative h-36 bg-slate-950 flex items-center justify-center overflow-hidden">
                      {prod.imageUrl ? (
                        <img
                          src={prod.imageUrl}
                          alt={prod.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBag className="w-10 h-10 text-slate-700" />
                      )}
                      {prod.badge && (
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-black uppercase">
                          {prod.badge}
                        </span>
                      )}
                      {Array.isArray(prod.images) && prod.images.length > 1 && (
                        <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-slate-950/85 text-white text-[10px] font-bold flex items-center gap-1">
                          <Images className="w-3 h-3 text-teal-400" />
                          <span>{prod.images.length} photos</span>
                        </span>
                      )}
                      <span
                        className={`absolute top-2 right-2 px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          prod.isActive
                            ? 'bg-emerald-500/90 text-slate-950'
                            : 'bg-rose-500/90 text-white'
                        }`}
                      >
                        {prod.isActive ? 'Live' : 'Hidden'}
                      </span>
                    </div>

                    <div className="p-3.5 flex-1 flex flex-col justify-between space-y-2.5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h4 className="text-xs font-extrabold text-white line-clamp-1">{prod.name}</h4>
                          <span className="text-[10px] text-slate-400 shrink-0">{prod.category}</span>
                        </div>
                        {prod.description && (
                          <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{prod.description}</p>
                        )}
                        <div className="flex items-baseline gap-2 mt-2">
                          <span className="text-sm font-black text-emerald-400">
                            ₹{prod.priceInr.toLocaleString()}
                          </span>
                          <span className="text-[11px] text-cyan-400 font-mono">
                            (${prod.priceUsd.toFixed(2)})
                          </span>
                          {prod.mrpInr > prod.priceInr && (
                            <span className="text-[10px] text-slate-500 line-through">
                              ₹{prod.mrpInr.toLocaleString()}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 mt-1.5 text-[10px] text-slate-400">
                          <span>Stock: <strong className="text-white">{prod.stock}</strong></span>
                          <span>•</span>
                          <span>{prod.codEnabled ? 'COD + Balance + JaduPe' : 'Balance + JaduPe'}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 pt-2 border-t border-slate-800">
                        <button
                          type="button"
                          onClick={() => handleEditClick(prod)}
                          className="flex-1 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Edit2 className="w-3 h-3 text-teal-400" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleActive(prod)}
                          className="py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300 cursor-pointer"
                          title={prod.isActive ? 'Hide product' : 'Show product'}
                        >
                          {prod.isActive ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5 text-emerald-400" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteProduct(prod)}
                          className="py-1.5 px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 cursor-pointer"
                          title="Delete product"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Customer Shop Orders Management */
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="p-8 rounded-2xl bg-slate-900/70 border border-dashed border-slate-700 text-center space-y-2">
              <Truck className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-bold text-slate-300">No Shop orders yet</div>
              <p className="text-xs text-slate-500">
                Orders placed by users from the Shop (COD, Nexa AI Balance, or JaduPe) will appear here.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-14 h-14 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {ord.productImage ? (
                        <img src={ord.productImage} alt={ord.productName} className="w-full h-full object-cover" />
                      ) : (
                        <ShoppingBag className="w-6 h-6 text-slate-600" />
                      )}
                    </div>
                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold text-teal-400">#{ord.id}</span>
                        <span className="font-extrabold text-white">
                          {ord.productName} × {ord.quantity}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-800 text-slate-200 flex items-center gap-1">
                          {ord.paymentMethod === 'COD' && <Banknote className="w-3 h-3 text-amber-400" />}
                          {ord.paymentMethod === 'NEXA_BALANCE' && <Wallet className="w-3 h-3 text-emerald-400" />}
                          {ord.paymentMethod === 'JADUPE' && <Zap className="w-3 h-3 text-indigo-400" />}
                          {ord.paymentMethod === 'COD'
                            ? 'COD'
                            : ord.paymentMethod === 'NEXA_BALANCE'
                            ? 'Nexa AI Balance'
                            : 'JaduPe UPI'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            ord.paymentStatus === 'PAID'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : ord.paymentStatus === 'COD_PENDING'
                              ? 'bg-amber-500/20 text-amber-300'
                              : ord.paymentStatus === 'FAILED'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-slate-700 text-slate-300'
                          }`}
                        >
                          {ord.paymentStatus}
                        </span>
                      </div>

                      <div className="text-emerald-400 font-bold font-mono">
                        Total: ₹{ord.totalInr.toLocaleString()} (${ord.totalUsd.toFixed(2)})
                        {ord.utrNumber && (
                          <span className="ml-2 text-indigo-300 font-normal">UTR: {ord.utrNumber}</span>
                        )}
                      </div>

                      {ord.items && ord.items.length > 1 && (
                        <div className="p-2 rounded-lg bg-slate-950/70 border border-slate-800 space-y-1 text-[11px] text-slate-300">
                          {ord.items.map((it, idx) => (
                            <div key={`${it.productId}-${idx}`} className="flex items-center justify-between gap-3">
                              <span>
                                • {it.productName} × {it.quantity}
                              </span>
                              <span className="font-mono text-slate-400">₹{it.lineTotalInr.toLocaleString()}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="text-[11px] text-slate-300">
                        <strong>Delivery:</strong> {ord.shippingName} ({ord.shippingPhone}) — {ord.shippingAddress}
                        {ord.shippingCity ? `, ${ord.shippingCity}` : ''}
                        {ord.shippingPincode ? ` - ${ord.shippingPincode}` : ''}
                      </div>
                      <div className="text-[10px] text-slate-500">
                        User ID: {ord.userId} • {formatISTDateTime(ord.createdAt)}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={ord.orderStatus}
                      disabled={updatingOrderId === ord.id}
                      onChange={(e) => {
                        const nextOrderStatus = e.target.value as ShopOrderStatus;
                        const nextPaymentStatus: ShopPaymentStatus =
                          nextOrderStatus === 'DELIVERED' && ord.paymentMethod === 'COD'
                            ? 'PAID'
                            : ord.paymentStatus;
                        handleUpdateOrder(ord.id, nextOrderStatus, nextPaymentStatus);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-xs font-bold text-white focus:outline-none focus:border-teal-500"
                    >
                      <option value="PENDING_PAYMENT">PENDING PAYMENT</option>
                      <option value="PLACED">PLACED</option>
                      <option value="CONFIRMED">CONFIRMED</option>
                      <option value="SHIPPED">SHIPPED</option>
                      <option value="DELIVERED">DELIVERED</option>
                      <option value="CANCELLED">CANCELLED</option>
                    </select>

                    {ord.paymentStatus !== 'PAID' && ord.orderStatus !== 'CANCELLED' && (
                      <button
                        type="button"
                        disabled={updatingOrderId === ord.id}
                        onClick={() => handleUpdateOrder(ord.id, 'CONFIRMED', 'PAID')}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Paid</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
