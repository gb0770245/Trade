import crypto from 'crypto';

export interface JaduPeEnvConfig {
  apiKey: string;
  userToken: string;
  webhookSecret: string;
  baseUrl: string;
  apiMode: 'auto' | 'v1' | 'token';
  createOrderPath: string;
  statusPath: string;
  isConfigured: boolean;
  hasWebhookSecret: boolean;
  hostLabel: string;
}

export interface JaduPeCreateOrderInput {
  orderId: string;
  amountInr: number;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  redirectUrl: string;
  webhookUrl: string;
  remark1?: string;
  remark2?: string;
}

export interface JaduPeCreateOrderResult {
  success: boolean;
  paymentUrl: string;
  intentUrl: string;
  qrString: string;
  qrImageUrl: string;
  gatewayPaymentId: string;
  message: string;
  raw?: any;
  httpStatus?: number;
}

export interface JaduPeStatusCheckResult {
  success: boolean;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  gatewayPaymentId: string;
  utrNumber: string;
  paidAmountInr: number;
  message: string;
  raw?: any;
  httpStatus?: number;
}

const ALLOWED_GATEWAY_HOSTS = ['jadupe.com', 'jadupe.in'];
const SAFE_PAYMENT_SCHEMES = new Set([
  'https:',
  'upi:',
  'phonepe:',
  'tez:',
  'paytmmp:',
  'gpay:',
  'bhim:',
]);

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase().trim();
  if (
    !h ||
    h === 'localhost' ||
    h === '::1' ||
    h === '0.0.0.0' ||
    h.endsWith('.local') ||
    h.endsWith('.internal') ||
    /^127\./.test(h) ||
    /^10\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
    /^\d+\.\d+\.\d+\.\d+$/.test(h)
  ) {
    return true;
  }
  return false;
}

/**
 * Strictly validates JaduPe base URL against SSRF and enforces HTTPS on official JaduPe hosts.
 */
export function validateJaduPeBaseUrl(rawUrl?: string): string {
  const fallback = 'https://jadupe.com';
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return fallback;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return fallback;
    const host = parsed.hostname.toLowerCase();
    if (isPrivateOrLoopbackHost(host)) return fallback;
    const isAllowed = ALLOWED_GATEWAY_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
    if (!isAllowed) return fallback;
    return `${parsed.protocol}//${parsed.host}`;
  } catch {
    return fallback;
  }
}

/**
 * Validates any URL returned by JaduPe before passing it to the client browser.
 */
export function sanitizeGatewayUrl(rawUrl?: unknown): string {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  try {
    const parsed = new URL(s);
    if (!SAFE_PAYMENT_SCHEMES.has(parsed.protocol.toLowerCase())) {
      return '';
    }
    if (parsed.protocol === 'https:' && isPrivateOrLoopbackHost(parsed.hostname)) {
      return '';
    }
    return s;
  } catch {
    return '';
  }
}

function sanitizeSafePath(rawPath?: string): string {
  const s = String(rawPath || '').trim();
  if (!s) return '';
  if (!s.startsWith('/') || s.startsWith('//') || s.includes('..') || s.includes('://')) {
    return '';
  }
  return s;
}

export interface JaduPeRoutingOverrides {
  baseUrl?: string;
  createOrderPath?: string;
  statusPath?: string;
  apiMode?: string;
}

export function getJaduPeEnvConfig(overrides?: JaduPeRoutingOverrides): JaduPeEnvConfig {
  const apiKey = String(process.env.JADUPE_API_KEY || '').trim();
  const userToken = String(process.env.JADUPE_USER_TOKEN || '').trim();
  const webhookSecret = String(process.env.JADUPE_WEBHOOK_SECRET || '').trim();
  const baseUrl = validateJaduPeBaseUrl(
    process.env.JADUPE_BASE_URL || overrides?.baseUrl || 'https://jadupe.com'
  );
  const rawMode = String(
    process.env.JADUPE_API_MODE || overrides?.apiMode || 'auto'
  )
    .trim()
    .toLowerCase();
  const apiMode: 'auto' | 'v1' | 'token' =
    rawMode === 'v1' || rawMode === 'token' ? rawMode : 'auto';
  const createOrderPath = sanitizeSafePath(
    process.env.JADUPE_CREATE_ORDER_PATH || overrides?.createOrderPath
  );
  const statusPath = sanitizeSafePath(
    process.env.JADUPE_STATUS_PATH || overrides?.statusPath
  );

  let hostLabel = 'jadupe.com';
  try {
    hostLabel = new URL(baseUrl).host;
  } catch {}

  return {
    apiKey,
    userToken,
    webhookSecret,
    baseUrl,
    apiMode,
    createOrderPath,
    statusPath,
    isConfigured: Boolean(apiKey || userToken),
    hasWebhookSecret: Boolean(webhookSecret),
    hostLabel,
  };
}

export function normalizeJaduPeStatus(rawStatus: unknown): 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED' {
  const s = String(rawStatus || '').trim().toUpperCase();
  if (!s) return 'PENDING';
  if (
    s === 'FAILED' ||
    s === 'FAILURE' ||
    s === 'UNSUCCESSFUL' ||
    s === 'CANCELLED' ||
    s === 'CANCELED' ||
    s === 'DECLINED' ||
    s === 'REJECTED' ||
    s === 'TXN_FAILURE'
  ) {
    return 'FAILED';
  }
  if (s === 'EXPIRED' || s === 'TIMEOUT') {
    return 'EXPIRED';
  }
  if (
    s === 'SUCCESS' ||
    s === 'SUCCESSFUL' ||
    s === 'COMPLETED' ||
    s === 'COMPLETE' ||
    s === 'APPROVED' ||
    s === 'VERIFIED' ||
    s === 'ACCEPTED' ||
    s === 'PAID' ||
    s === 'DONE' ||
    s === 'CREDITED' ||
    s === 'TXN_SUCCESS' ||
    s === 'PAYMENT_SUCCESS' ||
    s === 'CAPTURED' ||
    s === 'SETTLED' ||
    s === 'TRUE' ||
    s === '1'
  ) {
    return 'COMPLETED';
  }
  return 'PENDING';
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = 15000
): Promise<{ status: number; ok: boolean; json: any; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }
    return { status: res.status, ok: res.ok, json, text };
  } finally {
    clearTimeout(timer);
  }
}

function extractCreateOrderFields(payload: any): {
  paymentUrl: string;
  intentUrl: string;
  qrString: string;
  qrImageUrl: string;
  gatewayPaymentId: string;
  message: string;
  isOk: boolean;
} {
  const root = payload || {};
  const data = root.result || root.data || root;

  const paymentUrl = sanitizeGatewayUrl(
    data.payment_url ||
      data.paymentUrl ||
      data.checkout_url ||
      data.checkoutUrl ||
      data.payment_link ||
      data.paymentLink ||
      data.url ||
      root.payment_url ||
      root.url
  );
  const intentUrl = sanitizeGatewayUrl(
    data.intent_url ||
      data.intentUrl ||
      data.queryUrl ||
      data.qyeryUrl ||
      data.upi_intent ||
      data.upiIntent ||
      data.upi_link ||
      data.upiLink ||
      data.deep_link ||
      root.intent_url
  );
  const rawQr = String(
    data.qr_code_string ||
      data.qrString ||
      data.qr_string ||
      data.upi_string ||
      data.qr_code ||
      intentUrl ||
      ''
  ).trim();
  const qrString = rawQr.toLowerCase().startsWith('upi://') ? sanitizeGatewayUrl(rawQr) : '';
  const qrImageUrl = sanitizeGatewayUrl(
    data.qr_image || data.qrImage || data.qr_url || data.qrUrl || root.qr_image
  );
  let gatewayPaymentId = String(
    data.txn_id ||
      data.txnId ||
      data.transaction_id ||
      data.transactionId ||
      data.payment_id ||
      data.paymentId ||
      data.orderId ||
      data.order_id ||
      data.id ||
      root.txn_id ||
      root.payment_id ||
      ''
  ).trim();
  if (!gatewayPaymentId && paymentUrl) {
    try {
      const parsedLink = new URL(paymentUrl);
      const qTxn =
        parsedLink.searchParams.get('txn_id') ||
        parsedLink.searchParams.get('transaction_id') ||
        parsedLink.searchParams.get('order_id') ||
        parsedLink.searchParams.get('id');
      if (qTxn) {
        gatewayPaymentId = qTxn.trim();
      } else {
        const lastSeg = parsedLink.pathname.split('/').filter(Boolean).pop() || '';
        if (/^[a-zA-Z0-9_-]{6,64}$/.test(lastSeg)) {
          gatewayPaymentId = lastSeg;
        }
      }
    } catch {}
  }

  const validationMessage =
    root && root.errors && typeof root.errors === 'object'
      ? String(Object.values(root.errors).flat()[0] || '').trim()
      : '';
  const message = String(
    validationMessage || root.message || root.msg || data.message || data.msg || ''
  ).trim();

  const statusVal = root.success !== undefined ? root.success : root.status;
  const statusBool =
    statusVal === true ||
    String(statusVal || '').toLowerCase() === 'success' ||
    String(statusVal || '').toLowerCase() === 'true' ||
    String(statusVal || '').toLowerCase() === 'ok' ||
    Number(statusVal) === 1;

  const hasCheckoutArtifact = Boolean(paymentUrl || intentUrl || qrString || qrImageUrl);
  return {
    paymentUrl,
    intentUrl,
    qrString,
    qrImageUrl,
    gatewayPaymentId,
    message,
    isOk: Boolean(statusBool && hasCheckoutArtifact) || hasCheckoutArtifact,
  };
}

/**
 * Calls JaduPe upstream API to create a live payment order.
 * Supports both v1 Bearer JSON and token-based create-order conventions.
 */
export async function createJaduPeGatewayOrder(
  input: JaduPeCreateOrderInput,
  overrides?: JaduPeRoutingOverrides
): Promise<JaduPeCreateOrderResult> {
  const cfg = getJaduPeEnvConfig(overrides);
  if (!cfg.isConfigured) {
    return {
      success: false,
      paymentUrl: '',
      intentUrl: '',
      qrString: '',
      qrImageUrl: '',
      gatewayPaymentId: '',
      message: 'JaduPe API credentials are not configured on the server.',
      httpStatus: 503,
    };
  }

  const token = cfg.userToken || cfg.apiKey;
  const bearerKey = cfg.apiKey || cfg.userToken;
  const attempts: Array<{ label: string; run: () => Promise<{ status: number; ok: boolean; json: any; text: string }> }> = [];

  const runV1 = () => {
    const endpoint = `${cfg.baseUrl}${cfg.createOrderPath || '/api/transactions/create'}`;
    return fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${bearerKey}`,
      },
      body: JSON.stringify({
        type: 'any',
        user_name: input.customerName,
        user_email: input.customerEmail || `${input.customerPhone}@nexatrad.site`,
        user_mobile: input.customerPhone,
        amount: Math.max(1, Math.round(input.amountInr)),
        redirect_url: input.redirectUrl,
      }),
    });
  };

  const runTokenForm = () => {
    const endpoint = `${cfg.baseUrl}${cfg.createOrderPath || '/api/create-order'}`;
    const form = new URLSearchParams();
    form.set('customer_mobile', input.customerPhone);
    form.set('user_token', token);
    form.set('amount', String(Math.round(input.amountInr)));
    form.set('order_id', input.orderId);
    form.set('redirect_url', input.redirectUrl);
    form.set('remark1', input.remark1 || 'Nexa AI Wallet');
    form.set('remark2', input.remark2 || input.customerName);
    return fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form.toString(),
    });
  };

  if (cfg.apiMode === 'token' || (cfg.userToken && !cfg.apiKey && cfg.apiMode === 'auto')) {
    attempts.push({ label: 'token', run: runTokenForm });
    if (cfg.apiMode === 'auto') attempts.push({ label: 'v1', run: runV1 });
  } else if (cfg.apiMode === 'v1') {
    attempts.push({ label: 'v1', run: runV1 });
  } else {
    attempts.push({ label: 'v1', run: runV1 });
    if (cfg.userToken) attempts.push({ label: 'token', run: runTokenForm });
  }

  let lastError = 'JaduPe gateway did not return a payment link or QR code.';
  let lastStatus = 502;
  let lastRaw: any = null;

  for (const attempt of attempts) {
    try {
      const resp = await attempt.run();
      lastStatus = resp.status;
      lastRaw = resp.json || { rawText: resp.text.slice(0, 400) };
      if (resp.json) {
        const extracted = extractCreateOrderFields(resp.json);
        if (extracted.isOk) {
          return {
            success: true,
            paymentUrl: extracted.paymentUrl,
            intentUrl: extracted.intentUrl,
            qrString: extracted.qrString,
            qrImageUrl: extracted.qrImageUrl,
            gatewayPaymentId: extracted.gatewayPaymentId,
            message: extracted.message || 'JaduPe order created successfully.',
            raw: resp.json,
            httpStatus: resp.status,
          };
        }
        if (resp.status === 404) {
          lastError = `JaduPe API endpoint route not found (${cfg.hostLabel}${cfg.createOrderPath || '/api/transactions/create'}). Enter the exact Create Order Path from your JaduPe Merchant Dashboard → API Docs in Admin Panel → JaduPe Settings.`;
        } else if (extracted.message) {
          lastError = extracted.message;
        }
      } else if (!resp.ok) {
        lastError =
          resp.status === 404
            ? `JaduPe API endpoint route not found (${cfg.hostLabel}). Set the exact Create Order Path from your JaduPe Dashboard → API Docs in the Admin Panel.`
            : `JaduPe gateway returned HTTP ${resp.status}`;
      }
    } catch (err: any) {
      lastError =
        err?.name === 'AbortError'
          ? 'JaduPe gateway request timed out. Please try again.'
          : err?.message || 'Unable to reach JaduPe gateway.';
    }
  }

  return {
    success: false,
    paymentUrl: '',
    intentUrl: '',
    qrString: '',
    qrImageUrl: '',
    gatewayPaymentId: '',
    message: lastError,
    raw: lastRaw,
    httpStatus: lastStatus,
  };
}

function extractStatusFields(payload: any): {
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  gatewayPaymentId: string;
  utrNumber: string;
  paidAmountInr: number;
  message: string;
  parsed: boolean;
} {
  const root = payload || {};
  const outerData = root.result || root.data || root;
  const data =
    outerData?.transaction ||
    outerData?.payment ||
    outerData?.order ||
    outerData ||
    {};

  const rawStatus =
    data.txnStatus ||
    data.transaction_status ||
    data.order_status ||
    data.payment_status ||
    data.status ||
    outerData.txnStatus ||
    outerData.transaction_status ||
    outerData.payment_status ||
    outerData.status ||
    root.txnStatus ||
    root.transaction_status ||
    root.payment_status ||
    root.status ||
    '';

  const gatewayPaymentId = String(
    data.txn_id ||
      data.txnId ||
      data.transaction_id ||
      data.payment_id ||
      data.paymentId ||
      data.gateway_txn_id ||
      outerData.txn_id ||
      outerData.txnId ||
      ''
  ).trim();

  const utrNumber = String(
    data.utr ||
      data.utr_number ||
      data.upi_txn_id ||
      data.upi_transaction_id ||
      data.bank_reference ||
      data.rrn ||
      outerData.utr ||
      outerData.utr_number ||
      ''
  ).trim();

  const paidAmountInr =
    Number(
      data.amount ||
        data.txn_amount ||
        data.paid_amount ||
        outerData.amount ||
        root.amount ||
        0
    ) || 0;
  const message = String(root.message || outerData.message || data.message || '').trim();

  const normalized = normalizeJaduPeStatus(rawStatus);
  const parsed = Boolean(
    rawStatus !== '' ||
      gatewayPaymentId ||
      utrNumber ||
      data.order_id ||
      data.orderId ||
      data.id
  );

  return {
    status: normalized,
    gatewayPaymentId,
    utrNumber,
    paidAmountInr,
    message,
    parsed,
  };
}

/**
 * Verifies an order's live payment status directly with JaduPe server-to-server.
 */
export async function checkJaduPeGatewayOrderStatus(
  orderId: string,
  overrides?: JaduPeRoutingOverrides
): Promise<JaduPeStatusCheckResult> {
  const cfg = getJaduPeEnvConfig(overrides);
  if (!cfg.isConfigured) {
    return {
      success: false,
      status: 'PENDING',
      gatewayPaymentId: '',
      utrNumber: '',
      paidAmountInr: 0,
      message: 'JaduPe API credentials are not configured on the server.',
      httpStatus: 503,
    };
  }

  const rawOrderId = String(orderId || '').trim();
  const cleanOrderId = encodeURIComponent(rawOrderId);
  const token = cfg.userToken || cfg.apiKey;
  const bearerKey = cfg.apiKey || cfg.userToken;

  const runOfficialStatusPost = () => {
    const statusRoute =
      cfg.statusPath && !cfg.statusPath.includes('{order_id}')
        ? cfg.statusPath
        : '/api/check-payment-status';
    return fetchWithTimeout(`${cfg.baseUrl}${statusRoute}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${bearerKey}`,
      },
      body: JSON.stringify({
        txn_id: rawOrderId,
        txnId: rawOrderId,
        transaction_id: rawOrderId,
        transactionId: rawOrderId,
        order_id: rawOrderId,
      }),
    });
  };

  const runV1Get = () => {
    const pathTemplate = cfg.statusPath || '/api/v1/order/status/{order_id}';
    const resolvedPath = pathTemplate.includes('{order_id}')
      ? pathTemplate.replace('{order_id}', cleanOrderId)
      : `${pathTemplate.replace(/\/+$/, '')}/${cleanOrderId}`;
    return fetchWithTimeout(`${cfg.baseUrl}${resolvedPath}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${bearerKey}`,
      },
    });
  };

  const runTokenStatus = () => {
    const endpoint = `${cfg.baseUrl}${
      cfg.statusPath && !cfg.statusPath.includes('{order_id}')
        ? cfg.statusPath
        : '/api/check-order-status'
    }`;
    const form = new URLSearchParams();
    form.set('user_token', token);
    form.set('order_id', rawOrderId);
    form.set('txn_id', rawOrderId);
    return fetchWithTimeout(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: form.toString(),
    });
  };

  const attempts =
    cfg.apiMode === 'token' || (cfg.userToken && !cfg.apiKey && cfg.apiMode === 'auto')
      ? cfg.apiMode === 'auto'
        ? [runTokenStatus, runOfficialStatusPost]
        : [runTokenStatus]
      : cfg.statusPath && cfg.statusPath.includes('{order_id}')
      ? [runV1Get, runOfficialStatusPost]
      : [runOfficialStatusPost];

  let lastMsg = 'Unable to verify status with JaduPe right now.';
  let lastStatus = 502;
  let lastRaw: any = null;
  let bestPendingResult: JaduPeStatusCheckResult | null = null;

  for (const run of attempts) {
    try {
      const resp = await run();
      lastStatus = resp.status;
      lastRaw = resp.json || { rawText: resp.text.slice(0, 400) };
      if (resp.ok && resp.json) {
        const extracted = extractStatusFields(resp.json);
        if (extracted.parsed) {
          const result: JaduPeStatusCheckResult = {
            success: true,
            status: extracted.status,
            gatewayPaymentId: extracted.gatewayPaymentId || rawOrderId,
            utrNumber: extracted.utrNumber,
            paidAmountInr: extracted.paidAmountInr,
            message: extracted.message || `Status: ${extracted.status}`,
            raw: resp.json,
            httpStatus: resp.status,
          };
          if (result.status === 'COMPLETED' || result.status === 'FAILED' || result.status === 'EXPIRED') {
            return result;
          }
          bestPendingResult = result;
        }
      }
      if (resp.json?.message) lastMsg = String(resp.json.message);
    } catch (err: any) {
      lastMsg = err?.message || lastMsg;
    }
  }

  // Secondary cross-verification using JaduPe's live checkout status endpoint
  // (/check-payment-status/{txn_id} returns { success: true } strictly when paid)
  if (/^[a-zA-Z0-9_-]{6,64}$/.test(rawOrderId)) {
    try {
      const pollResp = await fetchWithTimeout(
        `${cfg.baseUrl}/check-payment-status/${cleanOrderId}`,
        {
          method: 'GET',
          headers: {
            Accept: 'application/json',
            Authorization: `Bearer ${bearerKey}`,
          },
        },
        10000
      );
      if (pollResp.ok && pollResp.json && pollResp.json.success === true) {
        const extra = extractStatusFields(pollResp.json);
        return {
          success: true,
          status: 'COMPLETED',
          gatewayPaymentId: extra.gatewayPaymentId || bestPendingResult?.gatewayPaymentId || rawOrderId,
          utrNumber: extra.utrNumber || bestPendingResult?.utrNumber || '',
          paidAmountInr: extra.paidAmountInr || bestPendingResult?.paidAmountInr || 0,
          message: 'Payment confirmed via JaduPe live verification.',
          raw: { apiStatus: lastRaw, liveCheck: pollResp.json },
          httpStatus: pollResp.status,
        };
      }
    } catch {}
  }

  if (bestPendingResult) {
    return bestPendingResult;
  }

  return {
    success: false,
    status: 'PENDING',
    gatewayPaymentId: '',
    utrNumber: '',
    paidAmountInr: 0,
    message: lastMsg,
    raw: lastRaw,
    httpStatus: lastStatus,
  };
}

/**
 * Verifies an incoming JaduPe webhook signature using constant-time HMAC-SHA256 comparison.
 */
export function verifyJaduPeWebhookSignature(
  rawBody: Buffer | string | undefined,
  signatureHeader: string | undefined,
  webhookSecret: string
): boolean {
  if (!webhookSecret) return false;
  const sig = String(signatureHeader || '')
    .trim()
    .replace(/^sha256=/i, '');
  if (!sig || !rawBody) return false;

  const expectedHex = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  try {
    const a = Buffer.from(sig.toLowerCase(), 'utf8');
    const b = Buffer.from(expectedHex.toLowerCase(), 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
