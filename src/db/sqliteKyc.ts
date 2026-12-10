import { getSqliteDb } from './sqliteOrders.ts';
import { createPool, isSqlConfigured } from './index.ts';

export type KycStatus = 'NOT_SUBMITTED' | 'PENDING' | 'APPROVED' | 'REJECTED';

export interface SqliteKycRecord {
  userId: string;
  userPhone: string;
  userNickname: string;
  fullName: string;
  aadhaarNumber: string;
  aadhaarMasked: string;
  dob: string;
  aadhaarFrontImage: string;
  aadhaarBackImage: string;
  liveSelfieImage: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  rejectionReason: string;
  submittedAt: number;
  reviewedAt: number;
  updatedAt: string;
}

let kycTableInitialized = false;

export function maskAadhaarNumber(aadhaar: string): string {
  const digits = String(aadhaar || '').replace(/\D/g, '');
  if (digits.length < 4) return 'XXXX-XXXX-XXXX';
  return `XXXX-XXXX-${digits.slice(-4)}`;
}

export function initSqliteKycTable(): void {
  if (kycTableInitialized) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS user_kyc (
      user_id TEXT PRIMARY KEY,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      full_name TEXT NOT NULL,
      aadhaar_number TEXT NOT NULL,
      dob TEXT NOT NULL,
      aadhaar_front_image TEXT NOT NULL,
      aadhaar_back_image TEXT NOT NULL,
      live_selfie_image TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'PENDING',
      rejection_reason TEXT DEFAULT '',
      submitted_at INTEGER NOT NULL,
      reviewed_at INTEGER DEFAULT 0,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_user_kyc_phone ON user_kyc(user_phone);
    CREATE INDEX IF NOT EXISTS idx_user_kyc_status ON user_kyc(status);
    CREATE INDEX IF NOT EXISTS idx_user_kyc_submitted ON user_kyc(submitted_at DESC);
    CREATE INDEX IF NOT EXISTS idx_user_kyc_aadhaar ON user_kyc(aadhaar_number);
  `);
  // Safe SQLite migration for existing databases lacking live_selfie_image column
  try {
    const cols = db.prepare(`PRAGMA table_info(user_kyc)`).all() as Array<{ name?: string }>;
    const hasLiveSelfieCol = cols.some((c) => String(c.name || '').toLowerCase() === 'live_selfie_image');
    if (!hasLiveSelfieCol) {
      db.exec(`ALTER TABLE user_kyc ADD COLUMN live_selfie_image TEXT DEFAULT ''`);
    }
  } catch (migErr) {
    console.warn('[SQLite KYC] live_selfie_image migration note:', migErr);
  }
  kycTableInitialized = true;
}

function mapRowToKyc(row: any): SqliteKycRecord {
  const aadhaarNumber = String(row.aadhaar_number || '');
  const rawStatus = String(row.status || 'PENDING').toUpperCase();
  const status: 'PENDING' | 'APPROVED' | 'REJECTED' =
    rawStatus === 'APPROVED' ? 'APPROVED' : rawStatus === 'REJECTED' ? 'REJECTED' : 'PENDING';

  return {
    userId: String(row.user_id || ''),
    userPhone: String(row.user_phone || ''),
    userNickname: String(row.user_nickname || ''),
    fullName: String(row.full_name || ''),
    aadhaarNumber,
    aadhaarMasked: maskAadhaarNumber(aadhaarNumber),
    dob: String(row.dob || ''),
    aadhaarFrontImage: String(row.aadhaar_front_image || ''),
    aadhaarBackImage: String(row.aadhaar_back_image || ''),
    liveSelfieImage: String(row.live_selfie_image || ''),
    status,
    rejectionReason: String(row.rejection_reason || ''),
    submittedAt: Number(row.submitted_at) || Date.now(),
    reviewedAt: Number(row.reviewed_at) || 0,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

async function syncKycRecordToPostgres(rec: SqliteKycRecord): Promise<void> {
  if (!isSqlConfigured || !rec.userId) return;
  try {
    const pool = createPool();
    await pool.query(
      `INSERT INTO user_kyc (
        user_id, user_phone, user_nickname, full_name, aadhaar_number, dob,
        aadhaar_front_image, aadhaar_back_image, live_selfie_image, status, rejection_reason,
        submitted_at, reviewed_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      ON CONFLICT (user_id) DO UPDATE SET
        user_phone = CASE WHEN EXCLUDED.user_phone != '' THEN EXCLUDED.user_phone ELSE user_kyc.user_phone END,
        user_nickname = CASE WHEN EXCLUDED.user_nickname != '' THEN EXCLUDED.user_nickname ELSE user_kyc.user_nickname END,
        full_name = EXCLUDED.full_name,
        aadhaar_number = EXCLUDED.aadhaar_number,
        dob = EXCLUDED.dob,
        aadhaar_front_image = EXCLUDED.aadhaar_front_image,
        aadhaar_back_image = EXCLUDED.aadhaar_back_image,
        live_selfie_image = CASE WHEN EXCLUDED.live_selfie_image != '' THEN EXCLUDED.live_selfie_image ELSE user_kyc.live_selfie_image END,
        status = EXCLUDED.status,
        rejection_reason = EXCLUDED.rejection_reason,
        submitted_at = EXCLUDED.submitted_at,
        reviewed_at = EXCLUDED.reviewed_at,
        updated_at = EXCLUDED.updated_at`,
      [
        rec.userId,
        rec.userPhone,
        rec.userNickname,
        rec.fullName,
        rec.aadhaarNumber,
        rec.dob,
        rec.aadhaarFrontImage,
        rec.aadhaarBackImage,
        rec.liveSelfieImage || '',
        rec.status,
        rec.rejectionReason,
        Number(rec.submittedAt) || Date.now(),
        Number(rec.reviewedAt) || 0,
        rec.updatedAt || new Date().toISOString(),
      ]
    );
  } catch (err: any) {
    console.warn('[PostgreSQL KYC] Upsert sync warning:', err?.message || err);
  }
}

async function deleteKycFromPostgres(userId: string): Promise<void> {
  if (!isSqlConfigured || !userId) return;
  try {
    const pool = createPool();
    await pool.query(`DELETE FROM user_kyc WHERE user_id = $1`, [userId]);
  } catch (err: any) {
    console.warn('[PostgreSQL KYC] Delete sync warning:', err?.message || err);
  }
}

/**
 * Bidirectional sync between permanent PostgreSQL (DATABASE_URL) and local SQLite
 * on server boot so every user's KYC details, Aadhaar images, and approval status
 * remain permanently stored across Render redeploys and container restarts.
 */
export async function syncKycWithPostgres(): Promise<{
  total: number;
  pending: number;
  approved: number;
  rejected: number;
}> {
  initSqliteKycTable();
  const db = getSqliteDb();

  if (isSqlConfigured) {
    try {
      const pool = createPool();
      const pgRes = await pool.query(`SELECT * FROM user_kyc ORDER BY submitted_at DESC`);
      const pgUserIds = new Set<string>();

      const upsertLocalStmt = db.prepare(
        `INSERT INTO user_kyc (
          user_id, user_phone, user_nickname, full_name, aadhaar_number, dob,
          aadhaar_front_image, aadhaar_back_image, live_selfie_image, status, rejection_reason,
          submitted_at, reviewed_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(user_id) DO UPDATE SET
          user_phone = CASE WHEN excluded.user_phone != '' THEN excluded.user_phone ELSE user_kyc.user_phone END,
          user_nickname = CASE WHEN excluded.user_nickname != '' THEN excluded.user_nickname ELSE user_kyc.user_nickname END,
          full_name = excluded.full_name,
          aadhaar_number = excluded.aadhaar_number,
          dob = excluded.dob,
          aadhaar_front_image = excluded.aadhaar_front_image,
          aadhaar_back_image = excluded.aadhaar_back_image,
          live_selfie_image = CASE WHEN excluded.live_selfie_image != '' THEN excluded.live_selfie_image ELSE user_kyc.live_selfie_image END,
          status = excluded.status,
          rejection_reason = excluded.rejection_reason,
          submitted_at = excluded.submitted_at,
          reviewed_at = excluded.reviewed_at,
          updated_at = excluded.updated_at`
      );

      for (const row of pgRes.rows) {
        const mapped = mapRowToKyc(row);
        if (!mapped.userId) continue;
        pgUserIds.add(mapped.userId);

        const existingLocal = db
          .prepare('SELECT submitted_at, reviewed_at, updated_at FROM user_kyc WHERE user_id = ? LIMIT 1')
          .get(mapped.userId) as any;

        const pgLatestTs = Math.max(
          mapped.submittedAt || 0,
          mapped.reviewedAt || 0,
          Date.parse(mapped.updatedAt || '') || 0
        );
        const localLatestTs = existingLocal
          ? Math.max(
              Number(existingLocal.submitted_at) || 0,
              Number(existingLocal.reviewed_at) || 0,
              Date.parse(String(existingLocal.updated_at || '')) || 0
            )
          : 0;

        if (!existingLocal || pgLatestTs >= localLatestTs) {
          upsertLocalStmt.run(
            mapped.userId,
            mapped.userPhone,
            mapped.userNickname,
            mapped.fullName,
            mapped.aadhaarNumber,
            mapped.dob,
            mapped.aadhaarFrontImage,
            mapped.aadhaarBackImage,
            mapped.liveSelfieImage || '',
            mapped.status,
            mapped.rejectionReason,
            mapped.submittedAt,
            mapped.reviewedAt,
            mapped.updatedAt
          );
        } else {
          // Local row is strictly newer: push it up to PostgreSQL
          const localFull = getKycByUserIdOrPhoneFromSql(mapped.userId);
          if (localFull) await syncKycRecordToPostgres(localFull);
        }
      }

      // Push any local-only SQLite KYC records up to PostgreSQL
      for (const localRec of listAllKycFromSql()) {
        if (!pgUserIds.has(localRec.userId)) {
          await syncKycRecordToPostgres(localRec);
        }
      }
    } catch (err: any) {
      console.warn('[PostgreSQL KYC] Boot sync note:', err?.message || err);
    }
  }

  const all = listAllKycFromSql();
  return {
    total: all.length,
    pending: all.filter((r) => r.status === 'PENDING').length,
    approved: all.filter((r) => r.status === 'APPROVED').length,
    rejected: all.filter((r) => r.status === 'REJECTED').length,
  };
}

export function getKycByUserIdOrPhoneFromSql(
  userId?: string,
  phone?: string
): SqliteKycRecord | null {
  initSqliteKycTable();
  const db = getSqliteDb();
  const cleanId = String(userId || '').trim();
  const cleanPhoneDigits = String(phone || '').replace(/\D/g, '').slice(-10);

  if (cleanId) {
    const byId = db.prepare('SELECT * FROM user_kyc WHERE user_id = ? LIMIT 1').get(cleanId);
    if (byId) return mapRowToKyc(byId);
  }
  if (cleanPhoneDigits.length === 10) {
    const byPhone = db
      .prepare('SELECT * FROM user_kyc WHERE user_phone = ? ORDER BY submitted_at DESC LIMIT 1')
      .get(cleanPhoneDigits);
    if (byPhone) return mapRowToKyc(byPhone);
  }
  return null;
}

export function getKycStatusSummaryForUser(
  userId?: string,
  phone?: string
): { kycStatus: KycStatus; kycRejectionReason: string } {
  const rec = getKycByUserIdOrPhoneFromSql(userId, phone);
  if (!rec) {
    return { kycStatus: 'NOT_SUBMITTED', kycRejectionReason: '' };
  }
  return {
    kycStatus: rec.status,
    kycRejectionReason: rec.status === 'REJECTED' ? rec.rejectionReason : '',
  };
}

export function submitKycInSql(input: {
  userId: string;
  userPhone: string;
  userNickname: string;
  fullName: string;
  aadhaarNumber: string;
  dob: string;
  aadhaarFrontImage: string;
  aadhaarBackImage: string;
  liveSelfieImage?: string;
}): { ok: true; record: SqliteKycRecord } | { ok: false; error: string } {
  initSqliteKycTable();
  const db = getSqliteDb();

  const cleanUserId = String(input.userId || '').trim();
  const cleanPhone = String(input.userPhone || '').replace(/\D/g, '').slice(-10);
  const existing = getKycByUserIdOrPhoneFromSql(cleanUserId, cleanPhone);

  if (existing && existing.status === 'APPROVED') {
    return { ok: false, error: 'Your KYC is already verified and approved.' };
  }

  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const targetUserId = existing ? existing.userId : cleanUserId;
  const cleanAadhaar = String(input.aadhaarNumber || '').replace(/\D/g, '').slice(0, 12);

  // Anti-fraud check: Prevent 1 Aadhaar card from being used across multiple accounts
  if (cleanAadhaar.length === 12) {
    const duplicateOwner = db
      .prepare(
        `SELECT user_id, user_phone, status FROM user_kyc
         WHERE aadhaar_number = ? AND user_id != ? AND status != 'REJECTED'
         LIMIT 1`
      )
      .get(cleanAadhaar, targetUserId) as any;
    if (duplicateOwner) {
      return {
        ok: false,
        error:
          'This Aadhaar number is already registered with another account. Only one account can be verified per Aadhaar card.',
      };
    }
  }

  db.prepare(
    `INSERT INTO user_kyc (
      user_id, user_phone, user_nickname, full_name, aadhaar_number, dob,
      aadhaar_front_image, aadhaar_back_image, live_selfie_image, status, rejection_reason,
      submitted_at, reviewed_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING', '', ?, 0, ?)
    ON CONFLICT(user_id) DO UPDATE SET
      user_phone = excluded.user_phone,
      user_nickname = excluded.user_nickname,
      full_name = excluded.full_name,
      aadhaar_number = excluded.aadhaar_number,
      dob = excluded.dob,
      aadhaar_front_image = excluded.aadhaar_front_image,
      aadhaar_back_image = excluded.aadhaar_back_image,
      live_selfie_image = excluded.live_selfie_image,
      status = 'PENDING',
      rejection_reason = '',
      submitted_at = excluded.submitted_at,
      reviewed_at = 0,
      updated_at = excluded.updated_at`
  ).run(
    targetUserId,
    cleanPhone,
    String(input.userNickname || '').trim().slice(0, 80),
    String(input.fullName || '').trim().slice(0, 120),
    cleanAadhaar,
    String(input.dob || '').trim().slice(0, 20),
    input.aadhaarFrontImage,
    input.aadhaarBackImage,
    String(input.liveSelfieImage || '').trim(),
    nowMs,
    nowIso
  );

  const saved = getKycByUserIdOrPhoneFromSql(targetUserId, cleanPhone);
  if (!saved) {
    return { ok: false, error: 'Failed to persist KYC submission.' };
  }
  void syncKycRecordToPostgres(saved);
  return { ok: true, record: saved };
}

export function listAllKycFromSql(statusFilter?: string): SqliteKycRecord[] {
  initSqliteKycTable();
  const db = getSqliteDb();
  const cleanFilter = String(statusFilter || '').trim().toUpperCase();

  let rows: any[];
  if (cleanFilter === 'PENDING' || cleanFilter === 'APPROVED' || cleanFilter === 'REJECTED') {
    rows = db
      .prepare('SELECT * FROM user_kyc WHERE status = ? ORDER BY submitted_at DESC')
      .all(cleanFilter);
  } else {
    rows = db
      .prepare(
        `SELECT * FROM user_kyc
         ORDER BY CASE status WHEN 'PENDING' THEN 0 WHEN 'REJECTED' THEN 1 ELSE 2 END, submitted_at DESC`
      )
      .all();
  }
  return rows.map(mapRowToKyc);
}

export function reviewKycInSql(
  userId: string,
  action: 'APPROVE' | 'REJECT',
  rejectionReason = ''
): SqliteKycRecord | null {
  initSqliteKycTable();
  const db = getSqliteDb();
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) return null;

  const existing = db.prepare('SELECT * FROM user_kyc WHERE user_id = ? LIMIT 1').get(cleanUserId);
  if (!existing) return null;

  const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
  const cleanReason =
    action === 'REJECT'
      ? String(rejectionReason || 'Documents unclear or details mismatch. Please re-submit valid Aadhaar details.').trim().slice(0, 300)
      : '';
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();

  db.prepare(
    `UPDATE user_kyc
     SET status = ?, rejection_reason = ?, reviewed_at = ?, updated_at = ?
     WHERE user_id = ?`
  ).run(nextStatus, cleanReason, nowMs, nowIso, cleanUserId);

  const updated = db.prepare('SELECT * FROM user_kyc WHERE user_id = ? LIMIT 1').get(cleanUserId);
  if (!updated) return null;
  const mapped = mapRowToKyc(updated);
  void syncKycRecordToPostgres(mapped);
  return mapped;
}

export function deleteKycInSql(userId: string): boolean {
  initSqliteKycTable();
  const db = getSqliteDb();
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) return false;
  const res = db.prepare('DELETE FROM user_kyc WHERE user_id = ?').run(cleanUserId);
  void deleteKycFromPostgres(cleanUserId);
  return Number(res.changes || 0) > 0;
}

export async function deleteKycPermanently(userId: string): Promise<{
  deleted: boolean;
  deletedLocal: boolean;
  deletedPostgres: boolean;
}> {
  initSqliteKycTable();
  const db = getSqliteDb();
  const cleanUserId = String(userId || '').trim();
  if (!cleanUserId) {
    return { deleted: false, deletedLocal: false, deletedPostgres: false };
  }

  const localRes = db.prepare('DELETE FROM user_kyc WHERE user_id = ?').run(cleanUserId);
  const deletedLocal = Number(localRes.changes || 0) > 0;

  let deletedPostgres = false;
  if (isSqlConfigured) {
    try {
      const pool = createPool();
      const pgRes = await pool.query(`DELETE FROM user_kyc WHERE user_id = $1`, [cleanUserId]);
      deletedPostgres = Number(pgRes.rowCount || 0) > 0;
    } catch (err: any) {
      console.warn('[PostgreSQL KYC] Permanent delete warning:', err?.message || err);
    }
  }

  return {
    deleted: deletedLocal || deletedPostgres,
    deletedLocal,
    deletedPostgres,
  };
}

