import React, { useState, useEffect, useCallback } from 'react';
import {
  Zap,
  Power,
  ShieldCheck,
  Copy,
  Check,
  RefreshCw,
  Save,
  CheckCircle2,
  AlertTriangle,
  Link as LinkIcon,
  Clock,
  Activity,
} from 'lucide-react';
import { PlatformSettings } from '../types';
import { formatISTDateTime } from '../services/dbService';

interface AdminJaduPeManagerProps {
  localSettings: PlatformSettings;
  setLocalSettings: React.Dispatch<React.SetStateAction<PlatformSettings>>;
  updatePlatformSettings: (settings: Partial<PlatformSettings>) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

interface JaduPeServerInfo {
  isJaduPeEnabled: boolean;
  isConfigured: boolean;
  hasWebhookSecret: boolean;
  baseUrl?: string;
  createOrderPath?: string;
  statusPath?: string;
  hostLabel: string;
  apiMode: string;
  webhookUrl: string;
  redirectUrlTemplate: string;
}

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

interface JaduPeAdminOrder {
  orderId: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  amountUsd: number;
  amountInr: number;
  status: string;
  credited: boolean;
  gatewayPaymentId?: string;
  utrNumber?: string;
  createdAt: number;
  updatedAt: string;
}

export const AdminJaduPeManager: React.FC<AdminJaduPeManagerProps> = ({
  localSettings,
  setLocalSettings,
  updatePlatformSettings,
  showToast,
}) => {
  const [serverInfo, setServerInfo] = useState<JaduPeServerInfo | null>(null);
  const [orders, setOrders] = useState<JaduPeAdminOrder[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [verifyingOrderId, setVerifyingOrderId] = useState<string>('');
  const [copiedField, setCopiedField] = useState<string>('');

  const loadGatewayData = useCallback(async () => {
    setIsLoadingOrders(true);
    try {
      const [cfgRes, ordRes] = await Promise.all([
        fetch('/api/jadupe/config', { headers: { Accept: 'application/json' } }),
        fetch('/api/admin/jadupe/orders?limit=25', { headers: { Accept: 'application/json' } }),
      ]);
      const cfgData = await safeJson(cfgRes);
      const ordData = await safeJson(ordRes);
      if (cfgData?.success && cfgData?.config) {
        setServerInfo(cfgData.config);
      }
      if (ordData?.success && Array.isArray(ordData?.orders)) {
        setOrders(ordData.orders);
      }
    } catch {
      // ignore transient poll failures
    } finally {
      setIsLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    loadGatewayData();
  }, [loadGatewayData]);

  const handleCopy = (label: string, value: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedField(label);
    showToast(`${label} copied to clipboard!`, 'success');
    setTimeout(() => setCopiedField(''), 2500);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      const res = await fetch('/api/admin/jadupe/test-connection', {
        method: 'POST',
        headers: { Accept: 'application/json' },
      });
      const data = await safeJson(res);
      if (!data) {
        showToast('Server abhi restart ho raha hai — 5 second baad dobara Test karein.', 'error');
        return;
      }
      if (data?.success) {
        showToast(data.message || 'JaduPe gateway connection verified!', 'success');
      } else {
        showToast(data?.message || 'JaduPe credentials not configured on server yet.', 'info');
      }
      await loadGatewayData();
    } catch (err: any) {
      showToast(err?.message || 'Connection test failed.', 'error');
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveSettings = async () => {
    setIsSaving(true);
    try {
      await updatePlatformSettings({
        isJaduPeEnabled: localSettings.isJaduPeEnabled !== false,
        jadupeDisplayName: String(localSettings.jadupeDisplayName || 'JaduPe Instant UPI').trim(),
        jadupeAutoCredit: localSettings.jadupeAutoCredit !== false,
        jadupeDefaultMethod: 'jadupe',
        isManualUpiEnabled: false,
        jadupeBaseUrl: String(localSettings.jadupeBaseUrl || 'https://jadupe.com').trim(),
        jadupeCreateOrderPath: String(
          localSettings.jadupeCreateOrderPath || '/api/transactions/create'
        ).trim(),
        jadupeStatusPath: String(
          localSettings.jadupeStatusPath || '/api/check-payment-status'
        ).trim(),
        jadupeApiMode:
          localSettings.jadupeApiMode === 'token' || localSettings.jadupeApiMode === 'auto'
            ? localSettings.jadupeApiMode
            : 'v1',
      });
      showToast('JaduPe Payment Gateway settings saved!', 'success');
      await loadGatewayData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to save JaduPe settings.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleVerifyOrder = async (orderId: string) => {
    setVerifyingOrderId(orderId);
    try {
      const res = await fetch('/api/jadupe/check-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ orderId }),
      });
      const data = await safeJson(res);
      if (!data) {
        showToast('Server response pending — please retry in a moment.', 'info');
        return;
      }
      if (data?.status === 'COMPLETED') {
        showToast(`Order ${orderId} verified & settled!`, 'success');
      } else if (data?.status === 'FAILED' || data?.status === 'EXPIRED') {
        showToast(`Order ${orderId} status: ${data.status}`, 'error');
      } else {
        showToast(data?.message || `Order ${orderId} is still pending in JaduPe.`, 'info');
      }
      await loadGatewayData();
    } catch (err: any) {
      showToast(err?.message || 'Failed to verify order status.', 'error');
    } finally {
      setVerifyingOrderId('');
    }
  };

  const fallbackOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://nexatrad.site';
  const webhookUrl = serverInfo?.webhookUrl || `${fallbackOrigin}/api/jadupe/webhook`;
  const redirectUrl = serverInfo?.redirectUrlTemplate || `${fallbackOrigin}/?jadupe_order_id={order_id}`;

  return (
    <div className="p-5 rounded-2xl bg-slate-900/90 border border-indigo-500/30 shadow-xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500/20 border border-indigo-500/40 flex items-center justify-center shrink-0">
            <Zap className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-black text-white">JaduPe Payment Gateway (Instant UPI)</h3>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  serverInfo?.isConfigured
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {serverInfo?.isConfigured ? '● Live Gateway Connected' : '● Add JADUPE_API_KEY in Secrets'}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Automated UPI checkout, webhook callback verification, aur instant wallet credit via JaduPe.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            setLocalSettings({
              ...localSettings,
              isJaduPeEnabled: localSettings.isJaduPeEnabled === false ? true : false,
            })
          }
          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
            localSettings.isJaduPeEnabled !== false
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
              : 'bg-slate-800 text-slate-400 border border-slate-700'
          }`}
        >
          <Power className="w-3.5 h-3.5" />
          <span>JaduPe Gateway: {localSettings.isJaduPeEnabled !== false ? 'ON' : 'OFF'}</span>
        </button>
      </div>

      {/* Server-Side Secret Protection Notice */}
      <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="text-xs font-bold text-white flex items-center gap-1.5">
            {serverInfo?.isConfigured ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            <span>
              {serverInfo?.isConfigured
                ? `Connected to ${serverInfo.hostLabel} (Mode: ${serverInfo.apiMode})`
                : 'Add JADUPE_API_KEY in Server Secrets to Go Live'}
            </span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Security ke liye JaduPe API key source code ya browser me store nahi hoti. Apne hosting / AI Studio{' '}
            <strong className="text-indigo-300">Settings → Secrets</strong> me{' '}
            <code className="px-1 py-0.5 rounded bg-slate-800 text-emerald-300">JADUPE_API_KEY</code> (App Login Key) add karein aur neeche ka Webhook URL JaduPe dashboard me save karein.
          </p>
        </div>

        <button
          type="button"
          disabled={isTesting}
          onClick={handleTestConnection}
          className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-indigo-500/30 text-indigo-300 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-50"
        >
          <Activity className={`w-3.5 h-3.5 ${isTesting ? 'animate-spin' : ''}`} />
          <span>{isTesting ? 'Testing...' : 'Test Connection'}</span>
        </button>
      </div>

      {/* Gateway Display & Settlement Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            Gateway Display Label
          </label>
          <input
            type="text"
            value={localSettings.jadupeDisplayName || 'JaduPe Instant UPI'}
            onChange={(e) =>
              setLocalSettings({ ...localSettings, jadupeDisplayName: e.target.value })
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-white focus:outline-none focus:border-indigo-500"
            placeholder="JaduPe Instant UPI"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-300 mb-1">
            On Verified JaduPe Payment
          </label>
          <select
            value={localSettings.jadupeAutoCredit === false ? 'manual' : 'auto'}
            onChange={(e) =>
              setLocalSettings({
                ...localSettings,
                jadupeAutoCredit: e.target.value === 'auto',
              })
            }
            className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
          >
            <option value="auto">Auto-Credit User Wallet Instantly</option>
            <option value="manual">Require Admin Manual Approval</option>
          </select>
        </div>
      </div>

      {/* Non-Secret JaduPe API Endpoint Paths (from your JaduPe Merchant Dashboard → API Docs) */}
      <div className="p-3.5 rounded-xl bg-slate-950/60 border border-slate-800 space-y-3">
        <div className="text-[11px] font-bold text-indigo-300">
          JaduPe API Endpoint Routes (Optional — Copy from JaduPe Merchant Dashboard → API Docs)
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              JaduPe Base URL
            </label>
            <input
              type="text"
              value={localSettings.jadupeBaseUrl || 'https://jadupe.com'}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, jadupeBaseUrl: e.target.value.trim() })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 focus:outline-none focus:border-indigo-500"
              placeholder="https://jadupe.com"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Create Order Path
            </label>
            <input
              type="text"
              value={localSettings.jadupeCreateOrderPath || '/api/transactions/create'}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, jadupeCreateOrderPath: e.target.value.trim() })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-300 focus:outline-none focus:border-indigo-500"
              placeholder="/api/transactions/create"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Check Status Path
            </label>
            <input
              type="text"
              value={localSettings.jadupeStatusPath || '/api/check-payment-status'}
              onChange={(e) =>
                setLocalSettings({ ...localSettings, jadupeStatusPath: e.target.value.trim() })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300 focus:outline-none focus:border-indigo-500"
              placeholder="/api/check-payment-status"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              API Auth Format
            </label>
            <select
              value={localSettings.jadupeApiMode || 'v1'}
              onChange={(e) =>
                setLocalSettings({
                  ...localSettings,
                  jadupeApiMode:
                    e.target.value === 'v1' || e.target.value === 'token'
                      ? e.target.value
                      : 'auto',
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-indigo-500"
            >
              <option value="v1">Bearer JSON (Official JaduPe REST)</option>
              <option value="auto">Auto (Bearer JSON + Token Form)</option>
              <option value="token">Token Form (user_token)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Webhook & Redirect Callback URLs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-indigo-300 flex items-center gap-1">
              <LinkIcon className="w-3 h-3" />
              JaduPe Webhook URL (Paste in Dashboard)
            </span>
            <button
              type="button"
              onClick={() => handleCopy('Webhook URL', webhookUrl)}
              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {copiedField === 'Webhook URL' ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 text-indigo-400" />
              )}
              <span>Copy</span>
            </button>
          </div>
          <div className="text-[11px] font-mono text-slate-300 break-all bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
            {webhookUrl}
          </div>
        </div>

        <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-300 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              Return Redirect URL
            </span>
            <button
              type="button"
              onClick={() => handleCopy('Redirect URL', redirectUrl)}
              className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[10px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
            >
              {copiedField === 'Redirect URL' ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 text-emerald-400" />
              )}
              <span>Copy</span>
            </button>
          </div>
          <div className="text-[11px] font-mono text-slate-300 break-all bg-slate-900 px-2.5 py-1.5 rounded-lg border border-slate-800">
            {redirectUrl}
          </div>
        </div>
      </div>

      {/* Save Button */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          disabled={isSaving}
          onClick={handleSaveSettings}
          className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs transition-colors flex items-center gap-1.5 shadow-md shadow-indigo-600/30 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{isSaving ? 'Saving...' : 'Save JaduPe Gateway Settings'}</span>
        </button>

        <button
          type="button"
          onClick={loadGatewayData}
          disabled={isLoadingOrders}
          className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingOrders ? 'animate-spin' : ''}`} />
          <span>Refresh JaduPe Orders ({orders.length})</span>
        </button>
      </div>

      {/* Recent JaduPe Gateway Orders */}
      {orders.length > 0 && (
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-indigo-400" />
            <span>Recent JaduPe Gateway Orders</span>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-950/90 text-slate-400 uppercase text-[10px]">
                <tr>
                  <th className="px-3 py-2">Order ID</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">UTR / Ref</th>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-slate-900/50">
                {orders.slice(0, 10).map((ord) => (
                  <tr key={ord.orderId} className="hover:bg-slate-800/40">
                    <td className="px-3 py-2 font-mono font-bold text-indigo-300">{ord.orderId}</td>
                    <td className="px-3 py-2 text-slate-200">
                      <div className="font-semibold">{ord.userNickname || ord.userId}</div>
                      <div className="text-[10px] text-slate-400">{ord.userPhone}</div>
                    </td>
                    <td className="px-3 py-2 font-mono">
                      <span className="font-bold text-emerald-400">${ord.amountUsd.toFixed(2)}</span>
                      <span className="text-slate-400 ml-1">(₹{ord.amountInr.toLocaleString()})</span>
                    </td>
                    <td className="px-3 py-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          ord.status === 'COMPLETED'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : ord.status === 'FAILED' || ord.status === 'EXPIRED'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {ord.status}
                        {ord.credited ? ' • Credited' : ''}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-300">
                      {ord.utrNumber || ord.gatewayPaymentId || '—'}
                    </td>
                    <td className="px-3 py-2 text-slate-400 whitespace-nowrap">
                      {formatISTDateTime(ord.createdAt)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {ord.status !== 'COMPLETED' ? (
                        <button
                          type="button"
                          disabled={verifyingOrderId === ord.orderId}
                          onClick={() => handleVerifyOrder(ord.orderId)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold cursor-pointer disabled:opacity-50"
                        >
                          {verifyingOrderId === ord.orderId ? 'Checking...' : 'Verify'}
                        </button>
                      ) : (
                        <span className="text-[10px] text-emerald-400 font-bold">Done</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
