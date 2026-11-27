import { getSqliteDb } from './sqliteOrders.ts';

export interface JaduPeOrderRecord {
  orderId: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  amountUsd: number;
  amountInr: number;
  status: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
  gatewayPaymentId: string;
  utrNumber: string;
  paymentUrl: string;
  intentUrl: string;
  qrString: string;
  qrImageUrl: string;
  txId: string;
  credited: boolean;
  autoCredit: boolean;
  rawResponse?: any;
  createdAt: number;
  updatedAt: string;
}

let jadupeTableInitialized = false;

function mapRowToOrder(row: any): JaduPeOrderRecord | null {
  if (!row) return null;
  let parsedRaw: any = undefined;
  if (row.raw_response_json) {
    try {
      parsedRaw = JSON.parse(row.raw_response_json);
    } catch {
      parsedRaw = undefined;
    }
  }
  return {
    orderId: String(row.order_id || ''),
    userId: String(row.user_id || ''),
    userPhone: String(row.user_phone || ''),
    userNickname: String(row.user_nickname || ''),
    amountUsd: Number(row.amount_usd || 0),
    amountInr: Number(row.amount_inr || 0),
    status: (String(row.status || 'PENDING').toUpperCase() as any) || 'PENDING',
    gatewayPaymentId: String(row.gateway_payment_id || ''),
    utrNumber: String(row.utr_number || ''),
    paymentUrl: String(row.payment_url || ''),
    intentUrl: String(row.intent_url || ''),
    qrString: String(row.qr_string || ''),
    qrImageUrl: String(row.qr_image_url || ''),
    txId: String(row.tx_id || ''),
    credited: Number(row.credited || 0) === 1,
    autoCredit: Number(row.auto_credit ?? 1) === 1,
    rawResponse: parsedRaw,
    createdAt: Number(row.created_at || 0),
    updatedAt: String(row.updated_at || ''),
  };
}

export function initSqliteJaduPeTable(): void {
  const db = getSqliteDb();
  if (jadupeTableInitialized) return;
  db.exec(`
    CREATE TABLE IF NOT EXISTS jadupe_orders (
      order_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      amount_usd REAL NOT NULL DEFAULT 0,
      amount_inr REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'PENDING',
      gateway_payment_id TEXT DEFAULT '',
      utr_number TEXT DEFAULT '',
      payment_url TEXT DEFAULT '',
      intent_url TEXT DEFAULT '',
      qr_string TEXT DEFAULT '',
      qr_image_url TEXT DEFAULT '',
      tx_id TEXT DEFAULT '',
      credited INTEGER NOT NULL DEFAULT 0,
      auto_credit INTEGER NOT NULL DEFAULT 1,
      raw_response_json TEXT DEFAULT '',
      created_at INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_user ON jadupe_orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_status ON jadupe_orders(status);
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_created ON jadupe_orders(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_jadupe_orders_gateway_id ON jadupe_orders(gateway_payment_id);
  `);
  jadupeTableInitialized = true;
}

export function createJaduPeOrderInSql(params: {
  orderId: string;
  userId: string;
  userPhone?: string;
  userNickname?: string;
  amountUsd: number;
  amountInr: number;
  autoCredit?: boolean;
}): JaduPeOrderRecord {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  db.prepare(`
    INSERT INTO jadupe_orders (
      order_id, user_id, user_phone, user_nickname,
      amount_usd, amount_inr, status,
      credited, auto_credit, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, 'PENDING', 0, ?, ?, ?)
  `).run(
    params.orderId,
    params.userId,
    String(params.userPhone || ''),
    String(params.userNickname || ''),
    Number(params.amountUsd),
    Number(params.amountInr),
    params.autoCredit === false ? 0 : 1,
    nowMs,
    nowIso
  );

  return getJaduPeOrderByIdFromSql(params.orderId)!;
}

export function getJaduPeOrderByIdFromSql(orderId: string): JaduPeOrderRecord | null {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const cleanId = String(orderId || '').trim();
  if (!cleanId) return null;
  const row = db.prepare('SELECT * FROM jadupe_orders WHERE order_id = ?').get(cleanId);
  return mapRowToOrder(row);
}

export function getJaduPeOrderByGatewayPaymentIdFromSql(gatewayPaymentId: string): JaduPeOrderRecord | null {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const cleanId = String(gatewayPaymentId || '').trim();
  if (!cleanId) return null;
  const row = db
    .prepare('SELECT * FROM jadupe_orders WHERE gateway_payment_id = ? ORDER BY created_at DESC LIMIT 1')
    .get(cleanId);
  return mapRowToOrder(row);
}

export function updateJaduPeOrderGatewayDataInSql(
  orderId: string,
  patch: {
    status?: 'PENDING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';
    gatewayPaymentId?: string;
    utrNumber?: string;
    paymentUrl?: string;
    intentUrl?: string;
    qrString?: string;
    qrImageUrl?: string;
    txId?: string;
    rawResponse?: any;
  }
): JaduPeOrderRecord | null {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const existing = getJaduPeOrderByIdFromSql(orderId);
  if (!existing) return null;

  const nowIso = new Date().toISOString();
  // Never downgrade a COMPLETED order back to PENDING/FAILED
  const nextStatus =
    existing.status === 'COMPLETED'
      ? 'COMPLETED'
      : patch.status || existing.status;

  db.prepare(`
    UPDATE jadupe_orders SET
      status = ?,
      gateway_payment_id = ?,
      utr_number = ?,
      payment_url = ?,
      intent_url = ?,
      qr_string = ?,
      qr_image_url = ?,
      tx_id = ?,
      raw_response_json = ?,
      updated_at = ?
    WHERE order_id = ?
  `).run(
    nextStatus,
    patch.gatewayPaymentId !== undefined ? String(patch.gatewayPaymentId || '') : existing.gatewayPaymentId,
    patch.utrNumber !== undefined ? String(patch.utrNumber || '') : existing.utrNumber,
    patch.paymentUrl !== undefined ? String(patch.paymentUrl || '') : existing.paymentUrl,
    patch.intentUrl !== undefined ? String(patch.intentUrl || '') : existing.intentUrl,
    patch.qrString !== undefined ? String(patch.qrString || '') : existing.qrString,
    patch.qrImageUrl !== undefined ? String(patch.qrImageUrl || '') : existing.qrImageUrl,
    patch.txId !== undefined ? String(patch.txId || '') : existing.txId,
    patch.rawResponse !== undefined
      ? JSON.stringify(patch.rawResponse).slice(0, 8000)
      : existing.rawResponse
      ? JSON.stringify(existing.rawResponse).slice(0, 8000)
      : '',
    nowIso,
    existing.orderId
  );

  return getJaduPeOrderByIdFromSql(existing.orderId);
}

/**
 * Atomically claims settlement for a verified JaduPe order inside BEGIN IMMEDIATE.
 * Guarantees that simultaneous webhook + polling requests can NEVER double-credit.
 */
export function claimJaduPeOrderSettlementAtomicInSql(
  orderId: string,
  details: {
    gatewayPaymentId?: string;
    utrNumber?: string;
    txId: string;
    creditWallet: boolean;
    rawResponse?: any;
  }
): { newlySettled: boolean; order: JaduPeOrderRecord | null } {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const cleanId = String(orderId || '').trim();
  const nowIso = new Date().toISOString();

  db.exec('BEGIN IMMEDIATE');
  try {
    const row = db.prepare('SELECT * FROM jadupe_orders WHERE order_id = ?').get(cleanId) as any;
    if (!row) {
      db.exec('ROLLBACK');
      return { newlySettled: false, order: null };
    }
    if (Number(row.credited || 0) === 1 || String(row.status || '').toUpperCase() === 'COMPLETED') {
      db.exec('COMMIT');
      return { newlySettled: false, order: mapRowToOrder(row) };
    }

    db.prepare(`
      UPDATE jadupe_orders SET
        status = 'COMPLETED',
        credited = ?,
        gateway_payment_id = COALESCE(NULLIF(?, ''), gateway_payment_id),
        utr_number = COALESCE(NULLIF(?, ''), utr_number),
        tx_id = COALESCE(NULLIF(?, ''), tx_id),
        raw_response_json = COALESCE(NULLIF(?, ''), raw_response_json),
        updated_at = ?
      WHERE order_id = ?
    `).run(
      details.creditWallet ? 1 : 0,
      String(details.gatewayPaymentId || ''),
      String(details.utrNumber || ''),
      String(details.txId || ''),
      details.rawResponse ? JSON.stringify(details.rawResponse).slice(0, 8000) : '',
      nowIso,
      cleanId
    );

    const updatedRow = db.prepare('SELECT * FROM jadupe_orders WHERE order_id = ?').get(cleanId);
    db.exec('COMMIT');
    return { newlySettled: true, order: mapRowToOrder(updatedRow) };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {}
    throw err;
  }
}

export function listRecentJaduPeOrdersFromSql(limit = 50): JaduPeOrderRecord[] {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const safeLimit = Math.max(1, Math.min(200, Math.floor(Number(limit) || 50)));
  const rows = db
    .prepare('SELECT * FROM jadupe_orders ORDER BY created_at DESC LIMIT ?')
    .all(safeLimit) as any[];
  return rows.map((r) => mapRowToOrder(r)!).filter(Boolean);
}

export function listPendingJaduPeOrdersFromSql(options?: {
  userId?: string;
  maxAgeMs?: number;
  limit?: number;
}): JaduPeOrderRecord[] {
  initSqliteJaduPeTable();
  const db = getSqliteDb();
  const cleanUserId = String(options?.userId || '').trim();
  const maxAgeMs = Math.max(60_000, Number(options?.maxAgeMs || 48 * 60 * 60 * 1000));
  const cutoffMs = Date.now() - maxAgeMs;
  const safeLimit = Math.max(1, Math.min(50, Math.floor(Number(options?.limit) || 15)));

  if (cleanUserId) {
    const rows = db
      .prepare(
        `SELECT * FROM jadupe_orders
         WHERE status = 'PENDING' AND credited = 0 AND user_id = ? AND created_at >= ?
         ORDER BY created_at DESC LIMIT ?`
      )
      .all(cleanUserId, cutoffMs, safeLimit) as any[];
    return rows.map((r) => mapRowToOrder(r)!).filter(Boolean);
  }

  const rows = db
    .prepare(
      `SELECT * FROM jadupe_orders
       WHERE status = 'PENDING' AND credited = 0 AND created_at >= ?
       ORDER BY created_at DESC LIMIT ?`
    )
    .all(cutoffMs, safeLimit) as any[];
  return rows.map((r) => mapRowToOrder(r)!).filter(Boolean);
}
