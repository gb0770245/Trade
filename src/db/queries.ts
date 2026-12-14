import { db, isSqlConfigured, initPostgresSchema, createPool, ensureTransactionsSchemaSafe } from './index.ts';
export { initPostgresSchema, ensureTransactionsSchemaSafe };
import {
  users,
  transactions,
  investmentOrders,
  ecommerceOrders,
  platformSettings,
  products,
  promoCodes,
  notices,
} from './schema.ts';
import { eq, or, desc } from 'drizzle-orm';

export function extractTxEpochMs(rawTxOrVal: any): number {
  const parseStr = (raw: any): number => {
    if (typeof raw === 'number') {
      if (!Number.isNaN(raw) && raw > 1600000000000) return raw;
      if (!Number.isNaN(raw) && raw > 1600000000) return raw * 1000;
      return 0;
    }
    if (typeof raw === 'string') {
      const s = raw.trim();
      if (!s) return 0;
      if (/^\d{13}$/.test(s)) return Number(s);
      if (/\bIST$/i.test(s)) {
        const istParsed = Date.parse(s.replace(/\s*IST$/i, ' +05:30'));
        if (!Number.isNaN(istParsed)) return istParsed;
      }
      if (/(Z|UTC|GMT|[+-]\d{2}:?\d{2})$/i.test(s) || /^\d{4}-\d{2}-\d{2}T/.test(s)) {
        const parsed = Date.parse(s);
        if (!Number.isNaN(parsed)) return parsed;
      }
      const utcParsed = Date.parse(`${s} UTC`);
      if (!Number.isNaN(utcParsed)) return utcParsed;
      const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[,\s]+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?$/i);
      if (dmy) {
        const [, dd, mm, yyyy, hh, min, sec = '00', ampm = ''] = dmy;
        const normalized = `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')} ${hh.padStart(2, '0')}:${min}:${sec}${ampm ? ` ${ampm.toUpperCase()}` : ''} UTC`;
        const dmyParsed = Date.parse(normalized);
        if (!Number.isNaN(dmyParsed)) return dmyParsed;
      }
      const fallback = Date.parse(s);
      if (!Number.isNaN(fallback)) return fallback;
    }
    return 0;
  };

  if (!rawTxOrVal) return 0;
  if (typeof rawTxOrVal !== 'object') return parseStr(rawTxOrVal);

  const createdMs = parseStr(rawTxOrVal.createdAt);
  if (createdMs > 1600000000000) return createdMs;

  for (const field of [rawTxOrVal.id, rawTxOrVal.referenceNo]) {
    if (field) {
      const match = String(field).match(/(1[6-9]\d{11}|20\d{11})/);
      if (match) {
        const num = Number(match[1]);
        if (!Number.isNaN(num) && num > 1600000000000) return num;
      }
    }
  }

  return parseStr(rawTxOrVal.timestamp);
}

export function formatISTTimestamp(dateInput: number | string | Date = Date.now()): string {
  let d: Date;
  if (dateInput instanceof Date) {
    d = dateInput;
  } else {
    const ms = extractTxEpochMs(dateInput);
    d = ms > 0 ? new Date(ms) : new Date();
  }
  if (Number.isNaN(d.getTime())) d = new Date();
  return (
    d
      .toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      })
      .replace(/[\u202f\u00a0]/g, ' ')
      .replace(/\b(am|pm)\b/i, (m) => m.toUpperCase()) + ' IST'
  );
}

export function normalizeTxTimestampIST<T extends Record<string, any>>(tx: T): T {
  if (!tx || typeof tx !== 'object') return tx;
  const epochMs = extractTxEpochMs(tx);
  const nextCreatedAt = (typeof tx.createdAt === 'number' && tx.createdAt > 1600000000000) ? tx.createdAt : (epochMs || undefined);
  const nextTimestamp = epochMs > 0 ? formatISTTimestamp(epochMs) : tx.timestamp;
  return {
    ...tx,
    ...(nextCreatedAt ? { createdAt: nextCreatedAt } : {}),
    ...(nextTimestamp ? { timestamp: nextTimestamp } : {}),
  };
}

// Fetch all users from Cloud SQL
export async function getAllUsers() {
  if (!isSqlConfigured) return [];
  try {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  } catch {
    return [];
  }
}

// Find user by UID or Phone
export async function findUser(identifier: string) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(identifier).trim();
    const result = await db
      .select()
      .from(users)
      .where(or(eq(users.uid, cleanId), eq(users.phone, cleanId)))
      .limit(1);
    return result[0] || null;
  } catch {
    return null;
  }
}

// Upsert user into Cloud SQL
export async function upsertUser(data: {
  uid: string;
  phone?: string;
  password?: string;
  nickname?: string;
  avatar?: string;
  invitationCode?: string;
  invitedBy?: string;
  inviterName?: string;
  inviterId?: string;
  rechargeBalance?: number;
  withdrawalBalance?: number;
  productRevenue?: number;
  vipLevel?: number;
  totalInvested?: number;
  checkInStreak?: number;
  lastCheckInDate?: string | null;
  spinChances?: number;
  status?: string;
  role?: string;
  totalReferrals?: number;
  totalCommissionEarned?: number;
  bankDetails?: any;
  isExplicitZeroReset?: boolean;
  explicitZeroWallets?: string[];
  balanceUpdatedAt?: string;
  updatedAt?: string;
}) {
  if (!isSqlConfigured) return null;
  try {
    const existing = await findUser(data.uid || data.phone || '');
    const nowIso = new Date().toISOString();
    const parseTs = (val: any): number => {
      if (!val) return 0;
      const ms = Date.parse(String(val));
      return Number.isNaN(ms) ? 0 : ms;
    };

    if (existing) {
      const updateData: any = {};
      if (data.phone !== undefined) updateData.phone = data.phone;
      if (data.password !== undefined) updateData.password = data.password;
      if (data.nickname !== undefined) updateData.nickname = data.nickname;
      if (data.avatar !== undefined) updateData.avatar = data.avatar;
      if (data.invitationCode !== undefined) updateData.invitationCode = data.invitationCode;
      if (data.invitedBy !== undefined) updateData.invitedBy = data.invitedBy;
      if (data.inviterName !== undefined) updateData.inviterName = data.inviterName;
      if (data.inviterId !== undefined) updateData.inviterId = data.inviterId;
      if (data.vipLevel !== undefined) updateData.vipLevel = data.vipLevel;
      if (data.checkInStreak !== undefined) updateData.checkInStreak = data.checkInStreak;
      if (data.lastCheckInDate !== undefined) updateData.lastCheckInDate = data.lastCheckInDate;
      if (data.spinChances !== undefined) updateData.spinChances = data.spinChances;
      if (data.status !== undefined) updateData.status = data.status;
      if (data.role !== undefined) updateData.role = data.role;
      if (data.totalReferrals !== undefined) updateData.totalReferrals = data.totalReferrals;
      if (data.bankDetails !== undefined) updateData.bankDetails = data.bankDetails;

      const existingBalTs =
        parseTs((existing as any).balanceUpdatedAt) ||
        ((Number(existing.rechargeBalance) || 0) > 0 ||
        (Number(existing.withdrawalBalance) || 0) > 0 ||
        (Number(existing.productRevenue) || 0) > 0 ||
        (Number(existing.totalInvested) || 0) > 0 ||
        (Number(existing.totalCommissionEarned) || 0) > 0
          ? parseTs((existing as any).updatedAt) || parseTs(existing.createdAt)
          : 0);
      const incomingBalTs = parseTs(data.balanceUpdatedAt);
      const existingStrictlyNewerBal =
        existingBalTs > 0 && incomingBalTs > 0 && existingBalTs > incomingBalTs + 1000;

      const existingZeroArr: string[] = Array.isArray((existing as any).explicitZeroWallets)
        ? ((existing as any).explicitZeroWallets as string[])
        : [];
      const incomingZeroArr: string[] = Array.isArray(data.explicitZeroWallets)
        ? data.explicitZeroWallets
        : [];
      const nextZeroSet = new Set<string>([...existingZeroArr, ...incomingZeroArr]);

      const checkWalletUpdate = (
        field: 'rechargeBalance' | 'withdrawalBalance' | 'productRevenue' | 'totalInvested' | 'totalCommissionEarned',
        incomingVal: number | undefined
      ): boolean => {
        if (incomingVal === undefined || incomingVal === null || Number.isNaN(Number(incomingVal))) return false;
        const incNum = Number(incomingVal);
        const extNum = Number((existing as any)[field]) || 0;
        if (existingStrictlyNewerBal) return false;
        if (extNum > 0 && incNum === 0) {
          const explicitAllowed =
            Boolean(data.isExplicitZeroReset) ||
            incomingZeroArr.includes(field);
          if (!explicitAllowed) return false;
        }
        if (field === 'totalCommissionEarned' && extNum > incNum) {
          const explicitAllowed = Boolean(data.isExplicitZeroReset) || incomingZeroArr.includes(field);
          if (!explicitAllowed) return false;
        }
        updateData[field] = incNum;
        if (incNum > 0) nextZeroSet.delete(field);
        return Math.abs(incNum - extNum) > 0.0001;
      };

      const changedBal =
        checkWalletUpdate('rechargeBalance', data.rechargeBalance) ||
        checkWalletUpdate('withdrawalBalance', data.withdrawalBalance) ||
        checkWalletUpdate('productRevenue', data.productRevenue) ||
        checkWalletUpdate('totalInvested', data.totalInvested) ||
        checkWalletUpdate('totalCommissionEarned', data.totalCommissionEarned);

      if (data.isExplicitZeroReset !== undefined) {
        updateData.isExplicitZeroReset = Boolean(data.isExplicitZeroReset);
        if (data.isExplicitZeroReset === false && nextZeroSet.size === 0) {
          updateData.explicitZeroWallets = [];
        }
      }
      if (data.explicitZeroWallets !== undefined || changedBal) {
        updateData.explicitZeroWallets = Array.from(nextZeroSet);
      }

      if (changedBal) {
        updateData.balanceUpdatedAt =
          incomingBalTs > existingBalTs ? data.balanceUpdatedAt : nowIso;
      } else if (incomingBalTs > existingBalTs) {
        updateData.balanceUpdatedAt = data.balanceUpdatedAt;
      }
      updateData.updatedAt = data.updatedAt || nowIso;

      const updated = await db
        .update(users)
        .set(updateData)
        .where(eq(users.uid, existing.uid))
        .returning();
      return updated[0];
    } else {
      const zeroArr = Array.isArray(data.explicitZeroWallets) ? data.explicitZeroWallets : [];
      const hasNonZero =
        (Number(data.rechargeBalance) || 0) > 0 ||
        (Number(data.withdrawalBalance) || 0) > 0 ||
        (Number(data.productRevenue) || 0) > 0 ||
        (Number(data.totalInvested) || 0) > 0 ||
        (Number(data.totalCommissionEarned) || 0) > 0;
      const inserted = await db
        .insert(users)
        .values({
          uid: data.uid || data.phone || `u_${Date.now()}`,
          phone: data.phone || '',
          password: data.password || 'password123',
          nickname: data.nickname || 'User',
          avatar: data.avatar || 'HD',
          invitationCode: data.invitationCode || '',
          invitedBy: data.invitedBy || null,
          inviterName: data.inviterName || null,
          inviterId: data.inviterId || null,
          rechargeBalance: data.rechargeBalance || 0,
          withdrawalBalance: data.withdrawalBalance || 0,
          productRevenue: data.productRevenue || 0,
          vipLevel: data.vipLevel || 0,
          totalInvested: data.totalInvested || 0,
          checkInStreak: data.checkInStreak || 0,
          lastCheckInDate: data.lastCheckInDate || null,
          spinChances: data.spinChances || 0,
          status: data.status || 'active',
          role: data.role || 'user',
          totalReferrals: data.totalReferrals || 0,
          totalCommissionEarned: data.totalCommissionEarned || 0,
          bankDetails: data.bankDetails || null,
          isExplicitZeroReset: Boolean(data.isExplicitZeroReset),
          explicitZeroWallets: zeroArr,
          balanceUpdatedAt: data.balanceUpdatedAt || (hasNonZero || data.isExplicitZeroReset || zeroArr.length > 0 ? nowIso : null),
          updatedAt: data.updatedAt || nowIso,
        })
        .returning();
      return inserted[0];
    }
  } catch {
    return null;
  }
}

// Relink upline
export async function relinkUpline(userId: string, uplineCode: string) {
  if (!isSqlConfigured) return null;
  try {
    const all = await getAllUsers();
    const target = all.find((u) => u.uid === userId || u.phone === userId);
    const upliner = all.find((u) => u.invitationCode === uplineCode || u.uid === uplineCode || u.phone === uplineCode);

    if (!target || !upliner) return null;

    const updated = await db
      .update(users)
      .set({
        invitedBy: upliner.invitationCode,
        inviterName: upliner.nickname,
        inviterId: upliner.uid,
      })
      .where(eq(users.uid, target.uid))
      .returning();

    return updated[0];
  } catch {
    return null;
  }
}

function parseBankDetailsSafe(raw: any): any {
  if (!raw) return undefined;
  if (typeof raw === 'object') return raw;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function normalizePgTransactionRow(row: any): any {
  if (!row || typeof row !== 'object') return null;
  const rawSqlId = row.id !== undefined && row.id !== null && /^\d+$/.test(String(row.id)) ? Number(row.id) : undefined;
  const txUid = row.tx_uid || row.txUid || row.original_id;
  const canonicalId = txUid ? String(txUid).trim() : row.id !== undefined && row.id !== null ? String(row.id) : '';
  const createdRaw = row.created_at ?? row.createdAt;
  const createdAt = extractTxEpochMs({
    createdAt: createdRaw !== undefined && createdRaw !== null ? Number(createdRaw) : undefined,
    timestamp: row.timestamp,
    id: canonicalId,
    referenceNo: row.reference_no ?? row.referenceNo,
  });

  const normalized: any = {
    id: canonicalId || `tx-${createdAt || Date.now()}`,
    ...(rawSqlId ? { sqlId: rawSqlId } : {}),
    userId: String(row.user_id ?? row.userId ?? '').trim(),
    type: String(row.type ?? 'recharge').trim(),
    amount: Number(row.amount ?? 0),
    title: String(row.title ?? '').trim() || (row.type === 'withdraw' ? 'Bank Withdrawal' : 'Transaction'),
    timestamp: String(row.timestamp ?? '').trim() || formatISTTimestamp(createdAt || Date.now()),
    createdAt: createdAt || Date.now(),
    status: String(row.status ?? 'completed').trim(),
    referenceNo: String(row.reference_no ?? row.referenceNo ?? '').trim(),
  };

  const pm = row.payment_method ?? row.paymentMethod;
  if (pm) normalized.paymentMethod = String(pm);
  const fee = row.fee_amount ?? row.feeAmount;
  if (fee !== undefined && fee !== null) normalized.feeAmount = Number(fee) || 0;
  const net = row.net_amount ?? row.netAmount;
  if (net !== undefined && net !== null) normalized.netAmount = Number(net) || 0;
  const bank = parseBankDetailsSafe(row.bank_details ?? row.bankDetails);
  if (bank) normalized.bankDetails = bank;
  const balAfter = row.balance_after ?? row.balanceAfter;
  if (balAfter !== undefined && balAfter !== null) normalized.balanceAfter = Number(balAfter);
  const rechAfter = row.recharge_balance_after ?? row.rechargeBalanceAfter;
  if (rechAfter !== undefined && rechAfter !== null) normalized.rechargeBalanceAfter = Number(rechAfter);
  const wthAfter = row.withdrawal_balance_after ?? row.withdrawalBalanceAfter;
  if (wthAfter !== undefined && wthAfter !== null) normalized.withdrawalBalanceAfter = Number(wthAfter);
  const utr = row.utr_number ?? row.utrNumber;
  if (utr) normalized.utrNumber = String(utr);
  const rej = row.reject_reason ?? row.rejectReason;
  if (rej) normalized.rejectReason = String(rej);
  const phone = row.phone;
  if (phone) normalized.phone = String(phone);
  const upd = row.updated_at ?? row.updatedAt;
  if (upd) normalized.updatedAt = String(upd);

  // Restore any persisted extra metadata (e.g. P2P sender/recipient/wallet/note fields)
  const metaObj = parseBankDetailsSafe(row.meta_json ?? row.metaJson);
  if (metaObj && typeof metaObj === 'object') {
    for (const key of [
      'counterpartyId',
      'counterpartyName',
      'counterpartyPhone',
      'senderId',
      'senderName',
      'senderPhone',
      'recipientId',
      'recipientName',
      'recipientPhone',
      'sourceWallet',
      'targetWallet',
      'initiatedBy',
      'note',
    ]) {
      if (metaObj[key] !== undefined && metaObj[key] !== null && metaObj[key] !== '' && normalized[key] === undefined) {
        normalized[key] = metaObj[key];
      }
    }
  }

  return normalized;
}

// Fetch all transactions (for Admin) with resilient raw-SQL fallback so schema drift NEVER hides rows
export async function getAllTransactionsFromDb() {
  if (!isSqlConfigured) return [];
  try {
    const pool = createPool();
    const res = await pool.query(`SELECT * FROM transactions ORDER BY COALESCE(created_at, 0) DESC, id DESC`);
    return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
  } catch (err: any) {
    console.warn('[PostgreSQL] Primary SELECT * FROM transactions failed, retrying after schema check:', err?.message || err);
    try {
      await ensureTransactionsSchemaSafe();
      const pool = createPool();
      const res = await pool.query(`SELECT * FROM transactions ORDER BY id DESC`);
      return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
    } catch (retryErr: any) {
      console.warn('[PostgreSQL] Fallback getAllTransactionsFromDb error:', retryErr?.message || retryErr);
      try {
        return await db.select().from(transactions).orderBy(desc(transactions.createdAt));
      } catch {
        return [];
      }
    }
  }
}

// Fetch archived transactions (for Admin History Recovery)
export async function getArchivedTransactionsFromDb() {
  if (!isSqlConfigured) return [];
  try {
    const pool = createPool();
    const res = await pool.query(`SELECT * FROM transactions_archive ORDER BY COALESCE(created_at, 0) DESC, archive_id DESC`);
    const out: any[] = [];
    for (const row of res.rows || []) {
      if (row.raw_json && typeof row.raw_json === 'object') {
        out.push(normalizePgTransactionRow({ ...row, ...row.raw_json }));
      } else {
        out.push(normalizePgTransactionRow(row));
      }
    }
    return out.filter(Boolean);
  } catch {
    return [];
  }
}

// Fetch transactions for a user (with resilient raw-SQL fallback)
export async function getUserTransactions(userId: string) {
  if (!isSqlConfigured) return [];
  const cleanId = String(userId).trim();
  if (!cleanId) return [];
  try {
    const pool = createPool();
    const res = await pool.query(
      `SELECT * FROM transactions WHERE user_id = $1 OR phone = $1 ORDER BY COALESCE(created_at, 0) DESC, id DESC`,
      [cleanId]
    );
    return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
  } catch {
    try {
      const pool = createPool();
      const res = await pool.query(
        `SELECT * FROM transactions WHERE user_id = $1 ORDER BY id DESC`,
        [cleanId]
      );
      return (res.rows || []).map((r) => normalizePgTransactionRow(r)).filter(Boolean);
    } catch {
      try {
        return await db
          .select()
          .from(transactions)
          .where(eq(transactions.userId, cleanId))
          .orderBy(desc(transactions.createdAt));
      } catch {
        return [];
      }
    }
  }
}

// Insert transaction (with schema self-heal & raw-SQL fallback so withdrawals are NEVER silently dropped)
export async function createTransaction(tx: {
  id?: string;
  userId: string;
  phone?: string;
  type: string;
  amount: number;
  title: string;
  timestamp: string;
  createdAt?: number;
  status?: string;
  referenceNo?: string;
  utrNumber?: string;
  rejectReason?: string;
  paymentMethod?: string;
  feeAmount?: number;
  netAmount?: number;
  bankDetails?: any;
  balanceAfter?: number;
  rechargeBalanceAfter?: number;
  withdrawalBalanceAfter?: number;
  updatedAt?: string;
  counterpartyId?: string;
  counterpartyName?: string;
  counterpartyPhone?: string;
  senderId?: string;
  senderName?: string;
  senderPhone?: string;
  recipientId?: string;
  recipientName?: string;
  recipientPhone?: string;
  sourceWallet?: string;
  targetWallet?: string;
  initiatedBy?: string;
  note?: string;
  [key: string]: any;
}) {
  if (!isSqlConfigured) return null;
  const refNo = String(tx.referenceNo || `TX${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`).trim();
  const resolvedCreatedAt = extractTxEpochMs(tx) || Date.now();
  const resolvedTimestamp = /\bIST$/i.test(String(tx.timestamp || '').trim())
    ? String(tx.timestamp).trim()
    : formatISTTimestamp(resolvedCreatedAt);
  const txUid = tx.id && !/^\d+$/.test(String(tx.id).trim()) ? String(tx.id).trim() : null;

  const extraMeta: Record<string, any> = {};
  for (const key of [
    'counterpartyId',
    'counterpartyName',
    'counterpartyPhone',
    'senderId',
    'senderName',
    'senderPhone',
    'recipientId',
    'recipientName',
    'recipientPhone',
    'sourceWallet',
    'targetWallet',
    'initiatedBy',
    'note',
  ]) {
    if (tx[key] !== undefined && tx[key] !== null && tx[key] !== '') {
      extraMeta[key] = tx[key];
    }
  }
  const metaJsonPayload = Object.keys(extraMeta).length > 0 ? JSON.stringify(extraMeta) : null;

  const attemptInsert = async () => {
    const pool = createPool();
    if (tx.referenceNo) {
      const existingRes = await pool.query(
        `SELECT * FROM transactions WHERE reference_no = $1 LIMIT 1`,
        [refNo]
      );
      if (existingRes.rows && existingRes.rows.length > 0) {
        return normalizePgTransactionRow(existingRes.rows[0]);
      }
    }

    const insertRes = await pool.query(
      `INSERT INTO transactions (
        user_id, type, amount, title, timestamp, created_at, status, reference_no,
        payment_method, fee_amount, net_amount, bank_details,
        balance_after, recharge_balance_after, withdrawal_balance_after,
        utr_number, reject_reason, updated_at, phone, tx_uid, meta_json
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13, $14, $15,
        $16, $17, $18, $19, $20, $21
      ) RETURNING *`,
      [
        String(tx.userId).trim(),
        String(tx.type || 'recharge').trim(),
        Number(tx.amount) || 0,
        String(tx.title || 'Transaction'),
        resolvedTimestamp,
        resolvedCreatedAt,
        String(tx.status || 'completed').trim(),
        refNo,
        tx.paymentMethod || null,
        Number(tx.feeAmount) || 0,
        Number(tx.netAmount) || Number(tx.amount) || 0,
        tx.bankDetails ? JSON.stringify(tx.bankDetails) : null,
        tx.balanceAfter !== undefined && tx.balanceAfter !== null ? Number(tx.balanceAfter) : null,
        tx.rechargeBalanceAfter !== undefined && tx.rechargeBalanceAfter !== null
          ? Number(tx.rechargeBalanceAfter)
          : null,
        tx.withdrawalBalanceAfter !== undefined && tx.withdrawalBalanceAfter !== null
          ? Number(tx.withdrawalBalanceAfter)
          : null,
        tx.utrNumber ? String(tx.utrNumber).trim() : null,
        tx.rejectReason ? String(tx.rejectReason).trim() : null,
        tx.updatedAt || new Date().toISOString(),
        tx.phone ? String(tx.phone).trim() : null,
        txUid,
        metaJsonPayload,
      ]
    );
    return insertRes.rows?.[0] ? normalizePgTransactionRow(insertRes.rows[0]) : null;
  };

  try {
    return await attemptInsert();
  } catch (err: any) {
    console.warn('[PostgreSQL] createTransaction failed, healing schema & retrying:', err?.message || err);
    try {
      await ensureTransactionsSchemaSafe();
      return await attemptInsert();
    } catch (retryErr: any) {
      console.error('[PostgreSQL] createTransaction retry failed, trying Drizzle fallback:', retryErr?.message || retryErr);
      try {
        const result = await db
          .insert(transactions)
          .values({
            userId: String(tx.userId).trim(),
            type: tx.type,
            amount: Number(tx.amount) || 0,
            title: tx.title,
            timestamp: resolvedTimestamp,
            createdAt: resolvedCreatedAt,
            status: tx.status || 'completed',
            referenceNo: refNo,
            paymentMethod: tx.paymentMethod || null,
            feeAmount: Number(tx.feeAmount) || 0,
            netAmount: Number(tx.netAmount) || Number(tx.amount) || 0,
            bankDetails: tx.bankDetails || null,
            balanceAfter: tx.balanceAfter !== undefined && tx.balanceAfter !== null ? Number(tx.balanceAfter) : null,
            rechargeBalanceAfter:
              tx.rechargeBalanceAfter !== undefined && tx.rechargeBalanceAfter !== null
                ? Number(tx.rechargeBalanceAfter)
                : null,
            withdrawalBalanceAfter:
              tx.withdrawalBalanceAfter !== undefined && tx.withdrawalBalanceAfter !== null
                ? Number(tx.withdrawalBalanceAfter)
                : null,
          })
          .returning();
        return result[0] || null;
      } catch (finalErr) {
        console.error('[PostgreSQL] Fatal createTransaction failure:', finalErr);
        return null;
      }
    }
  }
}

// Find transactions in DB matching any of the provided identifiers (numeric id or referenceNo)
export async function findTransactionsInDbByIdentifiers(identifiers: string[]) {
  if (!isSqlConfigured) return [];
  try {
    const cleanList = Array.from(
      new Set(
        identifiers
          .map((x) => (x !== undefined && x !== null ? String(x).trim() : ''))
          .filter(Boolean)
      )
    );
    if (cleanList.length === 0) return [];

    const conditions: any[] = [];
    for (const clean of cleanList) {
      conditions.push(eq(transactions.referenceNo, clean));
      if (/^\d+$/.test(clean)) {
        const numId = Number(clean);
        if (Number.isSafeInteger(numId) && numId > 0) {
          conditions.push(eq(transactions.id, numId));
        }
      }
    }
    if (conditions.length === 0) return [];

    return await db
      .select()
      .from(transactions)
      .where(conditions.length === 1 ? conditions[0] : or(...conditions));
  } catch (err) {
    console.warn('Error finding transactions in DB:', err);
    return [];
  }
}

// Update transaction status in DB (by referenceNo, id, or candidate identifiers)
export async function updateTransactionStatusInDb(
  identifier: string,
  status: string,
  extra?: {
    referenceNo?: string;
    originalReferenceNo?: string;
    paymentMethod?: string;
    reason?: string;
    identifiers?: string[];
    balanceAfter?: number;
    rechargeBalanceAfter?: number;
    withdrawalBalanceAfter?: number;
  }
) {
  if (!isSqlConfigured) return null;
  try {
    const candidateSet = new Set<string>();
    if (identifier) candidateSet.add(String(identifier).trim());
    if (extra?.originalReferenceNo) candidateSet.add(String(extra.originalReferenceNo).trim());
    if (Array.isArray(extra?.identifiers)) {
      for (const idItem of extra.identifiers) {
        if (idItem !== undefined && idItem !== null && String(idItem).trim()) {
          candidateSet.add(String(idItem).trim());
        }
      }
    }

    const conditions: any[] = [];
    for (const clean of candidateSet) {
      if (!clean) continue;
      conditions.push(eq(transactions.referenceNo, clean));
      if (/^\d+$/.test(clean)) {
        const numId = Number(clean);
        if (Number.isSafeInteger(numId) && numId > 0) {
          conditions.push(eq(transactions.id, numId));
        }
      }
    }
    if (conditions.length === 0) return null;

    const updatePayload: any = { status };
    if (extra?.referenceNo) updatePayload.referenceNo = extra.referenceNo;
    if (extra?.paymentMethod) updatePayload.paymentMethod = extra.paymentMethod;
    if (extra?.balanceAfter !== undefined && extra?.balanceAfter !== null) {
      updatePayload.balanceAfter = Number(extra.balanceAfter);
    }
    if (extra?.rechargeBalanceAfter !== undefined && extra?.rechargeBalanceAfter !== null) {
      updatePayload.rechargeBalanceAfter = Number(extra.rechargeBalanceAfter);
    }
    if (extra?.withdrawalBalanceAfter !== undefined && extra?.withdrawalBalanceAfter !== null) {
      updatePayload.withdrawalBalanceAfter = Number(extra.withdrawalBalanceAfter);
    }

    const result = await db
      .update(transactions)
      .set(updatePayload)
      .where(conditions.length === 1 ? conditions[0] : or(...conditions))
      .returning();

    return result && result.length > 0 ? result[0] : null;
  } catch (err) {
    console.warn('Error updating transaction status in DB:', err);
    return null;
  }
}

// Refund withdrawal to user's withdrawalBalance in Cloud SQL
export async function refundUserWithdrawalInDb(userId: string, amount: number) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(userId).trim();
    const allUsers = await getAllUsers();
    const target = allUsers.find((u) => u.uid === cleanId || u.phone === cleanId);
    if (!target) return null;

    const currentBal = Number(target.withdrawalBalance) || 0;
    const newBal = Number((currentBal + amount).toFixed(2));
    const nowIso = new Date().toISOString();
    const existingZeros = Array.isArray((target as any).explicitZeroWallets)
      ? ((target as any).explicitZeroWallets as string[]).filter((w) => w !== 'withdrawalBalance')
      : [];

    const updated = await db
      .update(users)
      .set({
        withdrawalBalance: newBal,
        isExplicitZeroReset: false,
        explicitZeroWallets: existingZeros,
        balanceUpdatedAt: nowIso,
        updatedAt: nowIso,
      })
      .where(eq(users.uid, target.uid))
      .returning();

    return updated && updated.length > 0 ? updated[0] : null;
  } catch (err) {
    console.warn('Error refunding user in DB:', err);
    return null;
  }
}

// Delete user permanently from Cloud SQL (cascading transactions, orders, and user record)
export async function deleteUserFromDb(userId: string, explicitPhone?: string) {
  if (!isSqlConfigured) return [];
  try {
    const cleanId = String(userId).trim();
    const cleanPhone = explicitPhone ? String(explicitPhone).replace(/\D/g, '').slice(-10) : '';

    // Find any existing record to ensure we have all associated identifiers
    const userMatch = await findUser(cleanId);
    const targetPhone = cleanPhone || (userMatch?.phone ? String(userMatch.phone).replace(/\D/g, '').slice(-10) : '');
    const targetUid = userMatch?.uid || cleanId;

    // 1. Delete user transactions from Cloud SQL
    await db.delete(transactions).where(or(
      eq(transactions.userId, cleanId),
      eq(transactions.userId, targetUid),
      ...(targetPhone ? [eq(transactions.userId, targetPhone)] : [])
    ));

    // 2. Delete investment orders from Cloud SQL
    await db.delete(investmentOrders).where(or(
      eq(investmentOrders.userId, cleanId),
      eq(investmentOrders.userId, targetUid),
      ...(targetPhone ? [eq(investmentOrders.userId, targetPhone)] : [])
    ));

    // 3. Delete ecommerce orders from Cloud SQL
    await db.delete(ecommerceOrders).where(or(
      eq(ecommerceOrders.userId, cleanId),
      eq(ecommerceOrders.userId, targetUid),
      ...(targetPhone ? [eq(ecommerceOrders.userId, targetPhone)] : [])
    ));

    // 4. Delete user record permanently from Cloud SQL
    const result = await db
      .delete(users)
      .where(or(
        eq(users.uid, cleanId),
        eq(users.uid, targetUid),
        eq(users.phone, cleanId),
        ...(targetPhone ? [eq(users.phone, targetPhone)] : [])
      ))
      .returning();
    return result;
  } catch (err) {
    console.warn('Error deleting user from Cloud SQL:', err);
    return [];
  }
}

// Delete single transaction from Cloud SQL
export async function deleteTransactionFromDb(txId: string | number) {
  if (!isSqlConfigured) return false;
  try {
    const clean = String(txId).trim();
    const numId = !isNaN(Number(clean)) ? Number(clean) : null;
    if (numId !== null) {
      await db.delete(transactions).where(or(eq(transactions.id, numId), eq(transactions.referenceNo, clean)));
    } else {
      await db.delete(transactions).where(eq(transactions.referenceNo, clean));
    }
    return true;
  } catch (err) {
    console.warn('Error deleting transaction from DB:', err);
    return false;
  }
}

// Delete single order from Cloud SQL
export async function deleteOrderFromDb(orderId: string | number) {
  if (!isSqlConfigured) return false;
  try {
    const cleanId = String(orderId).trim();
    await db.delete(investmentOrders).where(eq(investmentOrders.id, cleanId));
    await db.delete(ecommerceOrders).where(eq(ecommerceOrders.orderNumber, cleanId));
    const numId = !isNaN(Number(cleanId)) ? Number(cleanId) : null;
    if (numId !== null) {
      await db.delete(ecommerceOrders).where(eq(ecommerceOrders.id, numId));
    }
    return true;
  } catch (err) {
    console.warn('Error deleting order from DB:', err);
    return false;
  }
}

// Purge all orders from Cloud SQL PostgreSQL
export async function purgeAllOrdersFromDb(): Promise<void> {
  if (!isSqlConfigured) return;
  try {
    await db.delete(investmentOrders);
  } catch (err) {
    console.warn('Error purging orders from DB:', err);
  }
}

// Archive all transactions into transactions_archive before any purge (safety net so history can always be recovered)
export async function archiveAllTransactionsInDb(): Promise<number> {
  if (!isSqlConfigured) return 0;
  try {
    await ensureTransactionsSchemaSafe();
    const pool = createPool();
    const rows = await getAllTransactionsFromDb();
    let archived = 0;
    for (const tx of rows) {
      try {
        await pool.query(
          `INSERT INTO transactions_archive (
            original_id, user_id, type, amount, title, timestamp, created_at, status,
            reference_no, payment_method, fee_amount, net_amount, bank_details,
            balance_after, recharge_balance_after, withdrawal_balance_after,
            utr_number, reject_reason, phone, raw_json
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13,
            $14, $15, $16,
            $17, $18, $19, $20
          )`,
          [
            String(tx.id || ''),
            String(tx.userId || ''),
            String(tx.type || 'recharge'),
            Number(tx.amount) || 0,
            String(tx.title || ''),
            String(tx.timestamp || ''),
            Number(tx.createdAt) || Date.now(),
            String(tx.status || 'completed'),
            String(tx.referenceNo || ''),
            tx.paymentMethod || null,
            Number(tx.feeAmount) || 0,
            Number(tx.netAmount) || 0,
            tx.bankDetails ? JSON.stringify(tx.bankDetails) : null,
            tx.balanceAfter !== undefined && tx.balanceAfter !== null ? Number(tx.balanceAfter) : null,
            tx.rechargeBalanceAfter !== undefined && tx.rechargeBalanceAfter !== null ? Number(tx.rechargeBalanceAfter) : null,
            tx.withdrawalBalanceAfter !== undefined && tx.withdrawalBalanceAfter !== null ? Number(tx.withdrawalBalanceAfter) : null,
            tx.utrNumber || null,
            tx.rejectReason || null,
            tx.phone || null,
            JSON.stringify(tx),
          ]
        );
        archived++;
      } catch {}
    }
    return archived;
  } catch (err) {
    console.warn('[PostgreSQL] archiveAllTransactionsInDb note:', err);
    return 0;
  }
}

// Purge all transactions from Cloud SQL PostgreSQL (automatically archives first for recovery safety)
export async function purgeAllTransactionsFromDb(): Promise<void> {
  if (!isSqlConfigured) return;
  try {
    await archiveAllTransactionsInDb();
    await db.delete(transactions);
    console.log('[PostgreSQL] Archived and purged transactions from main table.');
  } catch (err) {
    console.warn('Error purging transactions from DB:', err);
  }
}

// Reset all users balances to 0 in Cloud SQL PostgreSQL
export async function resetAllUsersBalancesInDb(resetIso?: string): Promise<void> {
  if (!isSqlConfigured) return;
  try {
    const nowIso = resetIso || new Date().toISOString();
    await db.update(users).set({
      rechargeBalance: 0,
      withdrawalBalance: 0,
      productRevenue: 0,
      totalInvested: 0,
      totalCommissionEarned: 0,
      isExplicitZeroReset: true,
      explicitZeroWallets: ['rechargeBalance', 'withdrawalBalance', 'productRevenue', 'totalInvested', 'totalCommissionEarned'],
      balanceUpdatedAt: nowIso,
      updatedAt: nowIso,
    });
    console.log('[PostgreSQL] Successfully reset all user balances to 0');
  } catch (err) {
    console.warn('Error resetting user balances in DB:', err);
  }
}

// Fetch all investment orders from Cloud SQL
export async function getAllDbOrders() {
  if (!isSqlConfigured) return [];
  try {
    return await db.select().from(investmentOrders).orderBy(desc(investmentOrders.purchaseTimestamp));
  } catch {
    return [];
  }
}

// Fetch investment orders by user
export async function getDbOrdersByUser(userId: string, userPhone?: string) {
  if (!isSqlConfigured) return [];
  try {
    const cleanId = String(userId).trim();
    const cleanPhone = userPhone ? String(userPhone).replace(/\D/g, '').slice(-10) : '';
    if (cleanPhone) {
      return await db.select().from(investmentOrders).where(
        or(
          eq(investmentOrders.userId, cleanId),
          eq(investmentOrders.userId, cleanPhone),
          eq(investmentOrders.userPhone, cleanPhone)
        )
      );
    }
    return await db.select().from(investmentOrders).where(eq(investmentOrders.userId, cleanId));
  } catch {
    return [];
  }
}

// Upsert investment order into Cloud SQL
export async function upsertDbOrder(order: any) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(order.id || `ord-${Date.now()}`).trim();
    const existing = await db
      .select()
      .from(investmentOrders)
      .where(eq(investmentOrders.id, cleanId))
      .limit(1);

    if (existing && existing.length > 0) {
      const updated = await db
        .update(investmentOrders)
        .set({
          status: order.status || existing[0].status,
          daysElapsed: order.daysElapsed ?? existing[0].daysElapsed,
          totalAccrued: order.totalAccrued ?? existing[0].totalAccrued,
          dailyEarnings: order.dailyEarnings ?? existing[0].dailyEarnings,
          cycleDays: order.cycleDays ?? existing[0].cycleDays,
          lastClaimDate: order.lastClaimDate || existing[0].lastClaimDate,
          lastClaimTimestamp: order.lastClaimTimestamp || existing[0].lastClaimTimestamp,
          nextClaimTimestamp: order.nextClaimTimestamp || existing[0].nextClaimTimestamp,
          userPhone: order.userPhone || existing[0].userPhone,
          userNickname: order.userNickname || existing[0].userNickname,
          adminNote: order.adminNote || existing[0].adminNote,
          pauseReason: order.pauseReason ?? existing[0].pauseReason,
          approvedAt: order.approvedAt || existing[0].approvedAt,
          cancelledAt: order.cancelledAt || existing[0].cancelledAt,
          refundAmount: order.refundAmount ?? existing[0].refundAmount,
        })
        .where(eq(investmentOrders.id, cleanId))
        .returning();
      return updated[0];
    } else {
      const inserted = await db
        .insert(investmentOrders)
        .values({
          id: cleanId,
          userId: order.userId || 'unknown',
          productId: order.productId || 'p-default',
          productName: order.productName || 'Investment Asset',
          price: Number(order.price) || 0,
          dailyEarnings: Number(order.dailyEarnings) || 0,
          totalRevenue: Number(order.totalRevenue) || 0,
          cycleDays: Number(order.cycleDays) || 30,
          daysElapsed: Number(order.daysElapsed) || 0,
          totalAccrued: Number(order.totalAccrued) || 0,
          purchaseDate: order.purchaseDate || new Date().toISOString().split('T')[0],
          lastClaimDate: order.lastClaimDate || new Date().toISOString().split('T')[0],
          purchaseTimestamp: order.purchaseTimestamp || Date.now(),
          lastClaimTimestamp: order.lastClaimTimestamp || Date.now(),
          nextClaimTimestamp: order.nextClaimTimestamp || (Date.now() + 24 * 60 * 60 * 1000),
          status: order.status || 'active',
          userPhone: order.userPhone || null,
          userNickname: order.userNickname || null,
          adminNote: order.adminNote || null,
          pauseReason: order.pauseReason || null,
          approvedAt: order.approvedAt || null,
          cancelledAt: order.cancelledAt || null,
          refundAmount: Number(order.refundAmount) || 0,
        })
        .returning();
      return inserted[0];
    }
  } catch (err) {
    console.warn('Error in upsertDbOrder:', err);
    return null;
  }
}

// Platform Settings in Cloud SQL
export async function getPlatformSettingFromDb(key: string) {
  if (!isSqlConfigured) return null;
  try {
    const res = await db.select().from(platformSettings).where(eq(platformSettings.key, key)).limit(1);
    return res[0]?.value || null;
  } catch (error) {
    console.error(`Error fetching platform setting ${key}:`, error);
    return null;
  }
}

export async function setPlatformSettingInDb(key: string, value: any) {
  if (!isSqlConfigured) return null;
  try {
    const res = await db
      .insert(platformSettings)
      .values({ key, value, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: platformSettings.key,
        set: { value, updatedAt: new Date() },
      })
      .returning();
    return res[0];
  } catch (error) {
    console.error(`Error saving platform setting ${key}:`, error);
    return null;
  }
}

// -------------------------------------------------------------
// Products in Cloud SQL (Add, Update, Fetch, Delete)
// -------------------------------------------------------------
export async function getAllDbProducts(): Promise<any[] | null> {
  if (!isSqlConfigured) return null;
  try {
    const list = await db.select().from(products).orderBy(products.price, products.createdAt);
    return list
      .map((p) => {
        const specsObj = p.specs && typeof p.specs === 'object' ? (p.specs as any) : {};
        const priceNum = Number(p.price ?? 0);
        const dailyNum = Number(p.dailyEarnings ?? 0);
        const calculatedDailyPercent =
          priceNum > 0 ? Number(((dailyNum / priceNum) * 100).toFixed(1)) : 0;
        return {
          ...specsObj,
          id: p.id,
          name: p.name,
          category: p.category || 'steady',
          vipRequirement: Number(p.minVip ?? specsObj.vipRequirement ?? 0),
          price: priceNum,
          dailyEarnings: dailyNum,
          dailyPercent:
            specsObj.dailyPercent !== undefined && specsObj.dailyPercent !== null
              ? Number(specsObj.dailyPercent)
              : calculatedDailyPercent,
          cycleDays: Number(p.cycleDays ?? 30),
          totalRevenue: Number(p.totalRevenue ?? 0),
          image:
            p.image ||
            'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=800&q=80',
          accentColor: specsObj.accentColor || '#0f766e',
          soldCount: Number(p.soldCount ?? 0),
          totalUnits: Number(p.stock ?? 5000),
          description: p.description || '',
          highlightBadge: specsObj.highlightBadge || '',
          retailName: specsObj.retailName || p.name || '',
          sku: specsObj.sku || `NEXA-${String(p.id).toUpperCase().slice(0, 8)}`,
          mrp: specsObj.mrp !== undefined ? Number(specsObj.mrp) : undefined,
          warranty: specsObj.warranty || '25 Years Performance Guarantee',
          inStock: specsObj.inStock !== false,
          maxPurchasePerUser: Math.max(0, Math.floor(Number(specsObj.maxPurchasePerUser ?? 0) || 0)),
          blockIfHasAnyOrder: Boolean(specsObj.blockIfHasAnyOrder),
          blocksOneLimitProducts: Boolean(specsObj.blocksOneLimitProducts),
          isFlashSale: Boolean(specsObj.isFlashSale),
          flashSaleLabel: specsObj.flashSaleLabel ? String(specsObj.flashSaleLabel) : '',
          flashSaleStartAt:
            specsObj.flashSaleStartAt !== undefined && specsObj.flashSaleStartAt !== null && Number(specsObj.flashSaleStartAt) > 0
              ? Number(specsObj.flashSaleStartAt)
              : null,
          flashSaleEndAt:
            specsObj.flashSaleEndAt !== undefined && specsObj.flashSaleEndAt !== null && Number(specsObj.flashSaleEndAt) > 0
              ? Number(specsObj.flashSaleEndAt)
              : null,
          flashSaleTotalSlots: Math.max(0, Math.floor(Number(specsObj.flashSaleTotalSlots ?? 0) || 0)),
          isHot: Boolean(p.isHot),
          isPopular: Boolean(p.isPopular),
          updatedAt: Number(specsObj.updatedAt || (p.createdAt ? new Date(p.createdAt).getTime() : Date.now())),
        };
      })
      .sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0) || String(a.id).localeCompare(String(b.id)));
  } catch (err) {
    console.warn('Error fetching products from Cloud SQL:', err);
    return null;
  }
}

const numOr = (val: any, fallback: number): number => {
  if (val === undefined || val === null || val === '') return fallback;
  const n = Number(val);
  return isNaN(n) ? fallback : n;
};

export async function upsertDbProduct(prod: any) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(prod.id || `prod_${Date.now()}`).trim();
    const cleanPrice = numOr(prod.price, 0);
    const cleanEarnings = numOr(prod.dailyEarnings, 0);
    const cleanCycleDays = numOr(prod.cycleDays, 30);
    const cleanTotalRevenue = numOr(prod.totalRevenue, Number((cleanEarnings * cleanCycleDays).toFixed(2)));
    const cleanPercent =
      prod.dailyPercent !== undefined && prod.dailyPercent !== null && prod.dailyPercent !== ''
        ? numOr(prod.dailyPercent, 0)
        : cleanPrice > 0
        ? Number(((cleanEarnings / cleanPrice) * 100).toFixed(1))
        : 0;
    const updatedAtMs = typeof prod.updatedAt === 'number' && Number.isFinite(prod.updatedAt) ? prod.updatedAt : Date.now();

    const { specs: rawSpecs, ...restProd } = prod || {};
    const specsObj = {
      ...(rawSpecs && typeof rawSpecs === 'object' ? rawSpecs : {}),
      ...restProd,
      id: cleanId,
      accentColor: prod.accentColor || '#0f766e',
      highlightBadge: prod.highlightBadge || '',
      dailyPercent: cleanPercent,
      retailName: prod.retailName || prod.name || '',
      sku: prod.sku || `NEXA-${cleanId.toUpperCase().slice(0, 8)}`,
      mrp: prod.mrp ? Number(prod.mrp) : undefined,
      warranty: prod.warranty || '25 Years Performance Guarantee',
      inStock: prod.inStock !== false,
      vipRequirement: numOr(prod.vipRequirement ?? prod.minVip, 0),
      totalUnits: numOr(prod.totalUnits ?? prod.stock, 5000),
      maxPurchasePerUser: Math.max(0, Math.floor(numOr(prod.maxPurchasePerUser, 0))),
      blockIfHasAnyOrder: Boolean(prod.blockIfHasAnyOrder),
      blocksOneLimitProducts: Boolean(prod.blocksOneLimitProducts),
      isFlashSale: Boolean(prod.isFlashSale),
      flashSaleLabel: prod.flashSaleLabel ? String(prod.flashSaleLabel).trim().slice(0, 40) : '',
      flashSaleStartAt:
        prod.flashSaleStartAt !== undefined && prod.flashSaleStartAt !== null && Number(prod.flashSaleStartAt) > 0
          ? Number(prod.flashSaleStartAt)
          : null,
      flashSaleEndAt:
        prod.flashSaleEndAt !== undefined && prod.flashSaleEndAt !== null && Number(prod.flashSaleEndAt) > 0
          ? Number(prod.flashSaleEndAt)
          : null,
      flashSaleTotalSlots: Math.max(0, Math.floor(numOr(prod.flashSaleTotalSlots, 0))),
      updatedAt: updatedAtMs,
    };

    const payload = {
      id: cleanId,
      name: prod.name || prod.title || 'Product',
      title: prod.title || prod.name || '',
      price: cleanPrice,
      dailyEarnings: cleanEarnings,
      totalRevenue: cleanTotalRevenue,
      cycleDays: cleanCycleDays,
      category: prod.category || 'steady',
      image: prod.image || 'https://images.unsplash.com/photo-1509391365360-2e959784a276?auto=format&fit=crop&w=800&q=80',
      minVip: numOr(prod.vipRequirement ?? prod.minVip, 0),
      stock: numOr(prod.totalUnits ?? prod.stock, 5000),
      isHot: Boolean(prod.isHot),
      isPopular: Boolean(prod.isPopular),
      soldCount: numOr(prod.soldCount, 0),
      description: prod.description || '',
      specs: specsObj,
    };

    const res = await db
      .insert(products)
      .values(payload)
      .onConflictDoUpdate({
        target: products.id,
        set: payload,
      })
      .returning();
    return res[0] ? { ...specsObj, id: cleanId, name: payload.name, price: cleanPrice, dailyEarnings: cleanEarnings, totalRevenue: cleanTotalRevenue, cycleDays: cleanCycleDays, category: payload.category, image: payload.image, vipRequirement: payload.minVip, totalUnits: payload.stock, soldCount: payload.soldCount, description: payload.description, updatedAt: updatedAtMs } : null;
  } catch (err) {
    console.warn('Error upserting product in Cloud SQL:', err);
    return null;
  }
}

export async function deleteDbProduct(productId: string) {
  if (!isSqlConfigured) return false;
  try {
    const cleanId = String(productId).trim();
    await db.delete(products).where(eq(products.id, cleanId));
    return true;
  } catch (err) {
    console.warn('Error deleting product from Cloud SQL:', err);
    return false;
  }
}

// -------------------------------------------------------------
// Shop Products in Cloud SQL (Persistent across App & Chrome)
// -------------------------------------------------------------
export async function getAllDbShopProducts(options?: { includeInactive?: boolean }): Promise<any[] | null> {
  if (!isSqlConfigured) return null;
  try {
    const pool = createPool();
    const queryText = options?.includeInactive
      ? `SELECT * FROM shop_products ORDER BY created_at DESC`
      : `SELECT * FROM shop_products WHERE is_active = TRUE ORDER BY created_at DESC`;
    const result = await pool.query(queryText);
    return (result.rows || []).map((r: any) => {
      let images: string[] = [];
      try {
        const parsed = JSON.parse(String(r.images_json || '[]'));
        if (Array.isArray(parsed)) images = parsed.map((u: any) => String(u || '').trim()).filter(Boolean);
      } catch {}
      const primaryImg = String(r.image_url || images[0] || '').trim();
      if (images.length === 0 && primaryImg) images = [primaryImg];
      return {
        id: String(r.id),
        name: String(r.name || ''),
        description: String(r.description || ''),
        category: String(r.category || 'General'),
        priceInr: Number(r.price_inr) || 0,
        priceUsd: Number(r.price_usd) || 0,
        mrpInr: Number(r.mrp_inr) || 0,
        imageUrl: primaryImg,
        images,
        stock: Number(r.stock) || 0,
        isActive: Boolean(r.is_active),
        codEnabled: Boolean(r.cod_enabled),
        badge: String(r.badge || ''),
        createdAt: Number(r.created_at) || Date.now(),
        updatedAt: String(r.updated_at || new Date().toISOString()),
      };
    });
  } catch (err) {
    console.warn('Error fetching shop products from Cloud SQL:', err);
    return null;
  }
}

export async function upsertDbShopProduct(prod: any): Promise<any | null> {
  if (!isSqlConfigured) return null;
  try {
    const pool = createPool();
    const imagesArr = Array.isArray(prod.images)
      ? prod.images.map((u: any) => String(u || '').trim()).filter(Boolean).slice(0, 8)
      : prod.imageUrl
      ? [String(prod.imageUrl).trim()]
      : [];
    const primaryImg = imagesArr[0] || String(prod.imageUrl || '').trim();
    const priceInr = Math.max(1, Number(Number(prod.priceInr || 0).toFixed(2)));
    const priceUsd = Number((priceInr / 100).toFixed(2));
    const mrpInr = Math.max(0, Number(Number(prod.mrpInr || 0).toFixed(2)));
    const createdAt = Number(prod.createdAt) || Date.now();
    const updatedAt = String(prod.updatedAt || new Date().toISOString());

    await pool.query(
      `INSERT INTO shop_products (
        id, name, description, category, price_inr, price_usd, mrp_inr,
        image_url, images_json, stock, is_active, cod_enabled, badge, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
      ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        description = EXCLUDED.description,
        category = EXCLUDED.category,
        price_inr = EXCLUDED.price_inr,
        price_usd = EXCLUDED.price_usd,
        mrp_inr = EXCLUDED.mrp_inr,
        image_url = EXCLUDED.image_url,
        images_json = EXCLUDED.images_json,
        stock = EXCLUDED.stock,
        is_active = EXCLUDED.is_active,
        cod_enabled = EXCLUDED.cod_enabled,
        badge = EXCLUDED.badge,
        updated_at = EXCLUDED.updated_at`,
      [
        String(prod.id).trim(),
        String(prod.name || '').trim().slice(0, 140),
        String(prod.description || '').trim().slice(0, 1200),
        String(prod.category || 'General').trim().slice(0, 60),
        priceInr,
        priceUsd,
        mrpInr,
        primaryImg,
        JSON.stringify(imagesArr),
        Math.max(0, Math.floor(Number(prod.stock ?? 100))),
        prod.isActive !== false,
        prod.codEnabled !== false,
        String(prod.badge || '').trim().slice(0, 40),
        createdAt,
        updatedAt,
      ]
    );
    return {
      ...prod,
      priceInr,
      priceUsd,
      mrpInr,
      imageUrl: primaryImg,
      images: imagesArr,
      createdAt,
      updatedAt,
    };
  } catch (err) {
    console.warn('Error upserting shop product in Cloud SQL:', err);
    return null;
  }
}

export async function deleteDbShopProduct(productId: string): Promise<boolean> {
  if (!isSqlConfigured) return false;
  try {
    const pool = createPool();
    await pool.query(`DELETE FROM shop_products WHERE id = $1`, [String(productId).trim()]);
    return true;
  } catch (err) {
    console.warn('Error deleting shop product from Cloud SQL:', err);
    return false;
  }
}

// -------------------------------------------------------------
// Promo Codes in Cloud SQL (Add, Fetch, Delete)
// -------------------------------------------------------------
export async function getAllDbPromoCodes() {
  if (!isSqlConfigured) return [];
  try {
    return await db.select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
  } catch (err) {
    console.warn('Error fetching promo codes from Cloud SQL:', err);
    return [];
  }
}

export async function upsertDbPromoCode(promo: any) {
  if (!isSqlConfigured) return null;
  try {
    const cleanCode = String(promo.code).trim().toUpperCase();
    const cleanId = String(promo.id || `promo_${cleanCode}`).trim();
    const payload = {
      id: cleanId,
      code: cleanCode,
      amount: numOr(promo.amount, 0),
      maxUses: numOr(promo.maxUses, 1),
      usedCount: numOr(promo.usedCount, 0),
      usedBy: Array.isArray(promo.usedBy) ? promo.usedBy : [],
      expiresAt: promo.expiresAt || null,
      isActive: promo.isActive !== false,
    };

    const res = await db
      .insert(promoCodes)
      .values(payload)
      .onConflictDoUpdate({
        target: promoCodes.code,
        set: payload,
      })
      .returning();
    return res[0];
  } catch (err) {
    console.warn('Error upserting promo code in Cloud SQL:', err);
    return null;
  }
}

export async function deleteDbPromoCode(promoIdOrCode: string) {
  if (!isSqlConfigured) return false;
  try {
    const clean = String(promoIdOrCode).trim();
    await db
      .delete(promoCodes)
      .where(or(eq(promoCodes.id, clean), eq(promoCodes.code, clean.toUpperCase())));
    return true;
  } catch (err) {
    console.warn('Error deleting promo code from Cloud SQL:', err);
    return false;
  }
}

// -------------------------------------------------------------
// Notices in Cloud SQL (Add, Fetch, Delete)
// -------------------------------------------------------------
export async function getAllDbNotices() {
  if (!isSqlConfigured) return [];
  try {
    const rows = await db.select().from(notices).orderBy(desc(notices.createdAt));
    return rows.map((row: any) => {
      let attachments: any[] = [];
      try {
        const parsed = JSON.parse(row.attachmentsJson || '[]');
        if (Array.isArray(parsed)) attachments = parsed;
      } catch {}
      const createdAtIso =
        row.createdAt instanceof Date
          ? row.createdAt.toISOString()
          : typeof row.createdAt === 'string' && row.createdAt
          ? row.createdAt
          : row.date || new Date().toISOString();
      return {
        id: row.id,
        title: row.title,
        content: row.content,
        tag: row.tag || (row.type && row.type !== 'info' ? row.type : 'Official'),
        date: row.date || createdAtIso,
        createdAt: createdAtIso,
        isImportant: Boolean(row.isImportant || (row.priority && row.priority > 0)),
        ...(attachments[0]?.url ? { mediaUrl: attachments[0].url, mediaType: attachments[0].type } : {}),
        attachments,
      };
    });
  } catch (err) {
    console.warn('Error fetching notices from Cloud SQL:', err);
    return [];
  }
}

export async function upsertDbNotice(notice: any) {
  if (!isSqlConfigured) return null;
  try {
    const cleanId = String(notice.id || `notice_${Date.now()}`).trim();
    const createdAtDate = notice.createdAt ? new Date(notice.createdAt) : new Date();
    const validCreatedAt = Number.isNaN(createdAtDate.getTime()) ? new Date() : createdAtDate;
    const attachments = Array.isArray(notice.attachments) ? notice.attachments : [];
    const payload = {
      id: cleanId,
      title: notice.title || '',
      content: notice.content || '',
      type: notice.type || 'info',
      tag: notice.tag || 'Official',
      date: notice.date || validCreatedAt.toISOString(),
      isImportant: Boolean(notice.isImportant),
      attachmentsJson: JSON.stringify(attachments),
      isActive: notice.isActive !== false,
      priority: numOr(notice.priority, notice.isImportant ? 1 : 0),
      createdAt: validCreatedAt,
    };

    const res = await db
      .insert(notices)
      .values(payload)
      .onConflictDoUpdate({
        target: notices.id,
        set: payload,
      })
      .returning();
    return res[0];
  } catch (err) {
    console.warn('Error upserting notice in Cloud SQL:', err);
    return null;
  }
}

export async function deleteDbNotice(noticeId: string) {
  if (!isSqlConfigured) return false;
  try {
    const cleanId = String(noticeId).trim();
    await db.delete(notices).where(eq(notices.id, cleanId));
    return true;
  } catch (err) {
    console.warn('Error deleting notice from Cloud SQL:', err);
    return false;
  }
}

