import { getSqliteDb } from './sqliteOrders.ts';
import { createPool, isSqlConfigured } from './index.ts';

export type SupportTicketStatus = 'OPEN' | 'IN_REVIEW' | 'RESOLVED' | 'CLOSED';

export interface SupportAttachment {
  id: string;
  type: 'image' | 'video';
  url: string;
  mimeType: string;
  fileName: string;
  sizeBytes: number;
}

export interface SupportTicketRecord {
  id: string;
  ticketNo: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  category: string;
  subject: string;
  message: string;
  referenceNo: string;
  attachments: SupportAttachment[];
  status: SupportTicketStatus;
  adminReply: string;
  adminInternalNote: string;
  collectedDataJson: string;
  createdAt: number;
  updatedAt: number;
  resolvedAt: number;
}

let supportTableReady = false;

export function initSqliteSupportTable(): void {
  if (supportTableReady) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      ticket_no TEXT UNIQUE NOT NULL,
      user_id TEXT NOT NULL,
      user_phone TEXT DEFAULT '',
      user_nickname TEXT DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      reference_no TEXT DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]',
      status TEXT NOT NULL DEFAULT 'OPEN',
      admin_reply TEXT DEFAULT '',
      admin_internal_note TEXT DEFAULT '',
      collected_data_json TEXT DEFAULT '',
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      resolved_at INTEGER DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_support_tickets_user_id ON support_tickets(user_id);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_user_phone ON support_tickets(user_phone);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_status ON support_tickets(status);
    CREATE INDEX IF NOT EXISTS idx_support_tickets_created ON support_tickets(created_at DESC);
  `);
  supportTableReady = true;
}

function normalizeStatus(raw: string): SupportTicketStatus {
  const up = String(raw || 'OPEN').trim().toUpperCase();
  if (up === 'IN_REVIEW' || up === 'RESOLVED' || up === 'CLOSED') return up;
  return 'OPEN';
}

function parseAttachments(raw: string): SupportAttachment[] {
  try {
    const parsed = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.url === 'string' && item.url.startsWith('/api/support/media/'))
      .map((item) => ({
        id: String(item.id || ''),
        type: item.type === 'video' ? 'video' : 'image',
        url: String(item.url),
        mimeType: String(item.mimeType || ''),
        fileName: String(item.fileName || 'attachment'),
        sizeBytes: Number(item.sizeBytes) || 0,
      }));
  } catch {
    return [];
  }
}

function mapRowToTicket(row: any): SupportTicketRecord {
  return {
    id: String(row.id || ''),
    ticketNo: String(row.ticket_no || ''),
    userId: String(row.user_id || ''),
    userPhone: String(row.user_phone || ''),
    userNickname: String(row.user_nickname || ''),
    category: String(row.category || 'General'),
    subject: String(row.subject || ''),
    message: String(row.message || ''),
    referenceNo: String(row.reference_no || ''),
    attachments: parseAttachments(String(row.attachments_json || '[]')),
    status: normalizeStatus(String(row.status || 'OPEN')),
    adminReply: String(row.admin_reply || ''),
    adminInternalNote: String(row.admin_internal_note || ''),
    collectedDataJson: String(row.collected_data_json || ''),
    createdAt: Number(row.created_at) || Date.now(),
    updatedAt: Number(row.updated_at) || Date.now(),
    resolvedAt: Number(row.resolved_at) || 0,
  };
}

async function syncSupportTicketToPostgres(ticket: SupportTicketRecord): Promise<void> {
  if (!isSqlConfigured || !ticket.id) return;
  try {
    const pool = createPool();
    await pool.query(
      `INSERT INTO support_tickets (
        id, ticket_no, user_id, user_phone, user_nickname,
        category, subject, message, reference_no, attachments_json,
        status, admin_reply, admin_internal_note, collected_data_json,
        created_at, updated_at, resolved_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
      ON CONFLICT (id) DO UPDATE SET
        ticket_no = EXCLUDED.ticket_no,
        user_phone = CASE WHEN EXCLUDED.user_phone != '' THEN EXCLUDED.user_phone ELSE support_tickets.user_phone END,
        user_nickname = CASE WHEN EXCLUDED.user_nickname != '' THEN EXCLUDED.user_nickname ELSE support_tickets.user_nickname END,
        category = EXCLUDED.category,
        subject = EXCLUDED.subject,
        message = EXCLUDED.message,
        reference_no = EXCLUDED.reference_no,
        attachments_json = EXCLUDED.attachments_json,
        status = EXCLUDED.status,
        admin_reply = EXCLUDED.admin_reply,
        admin_internal_note = EXCLUDED.admin_internal_note,
        collected_data_json = CASE WHEN EXCLUDED.collected_data_json != '' THEN EXCLUDED.collected_data_json ELSE support_tickets.collected_data_json END,
        updated_at = EXCLUDED.updated_at,
        resolved_at = EXCLUDED.resolved_at`,
      [
        ticket.id,
        ticket.ticketNo,
        ticket.userId,
        ticket.userPhone,
        ticket.userNickname,
        ticket.category,
        ticket.subject,
        ticket.message,
        ticket.referenceNo || '',
        JSON.stringify(ticket.attachments || []),
        ticket.status,
        ticket.adminReply || '',
        ticket.adminInternalNote || '',
        ticket.collectedDataJson || '',
        Number(ticket.createdAt) || Date.now(),
        Number(ticket.updatedAt) || Date.now(),
        Number(ticket.resolvedAt) || 0,
      ]
    );
  } catch (err: any) {
    console.warn('[PostgreSQL Support] Ticket sync warning:', err?.message || err);
  }
}

async function deleteSupportTicketFromPostgres(id: string): Promise<void> {
  if (!isSqlConfigured || !id) return;
  try {
    const pool = createPool();
    await pool.query(`DELETE FROM support_tickets WHERE id = $1`, [id]);
  } catch (err: any) {
    console.warn('[PostgreSQL Support] Ticket delete warning:', err?.message || err);
  }
}

export async function saveSupportMediaToPostgres(
  filename: string,
  mimeType: string,
  buf: Buffer
): Promise<void> {
  if (!isSqlConfigured || !filename || !buf.length) return;
  try {
    const pool = createPool();
    await pool.query(
      `INSERT INTO support_media_files (filename, mime_type, data_base64, size_bytes, created_at)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (filename) DO UPDATE SET
         mime_type = EXCLUDED.mime_type,
         data_base64 = EXCLUDED.data_base64,
         size_bytes = EXCLUDED.size_bytes`,
      [filename, mimeType, buf.toString('base64'), buf.length, Date.now()]
    );
  } catch (err: any) {
    console.warn('[PostgreSQL Support] Media save warning:', err?.message || err);
  }
}

export async function getSupportMediaFromPostgres(
  filename: string
): Promise<{ mimeType: string; buffer: Buffer } | null> {
  if (!isSqlConfigured || !filename) return null;
  try {
    const pool = createPool();
    const res = await pool.query(
      `SELECT mime_type, data_base64 FROM support_media_files WHERE filename = $1 LIMIT 1`,
      [filename]
    );
    if (!res.rows || res.rows.length === 0) return null;
    const row = res.rows[0];
    const dataStr = String(row.data_base64 || '');
    if (!dataStr) return null;
    return {
      mimeType: String(row.mime_type || 'application/octet-stream'),
      buffer: Buffer.from(dataStr, 'base64'),
    };
  } catch (err: any) {
    console.warn('[PostgreSQL Support] Media fetch warning:', err?.message || err);
    return null;
  }
}

export async function deleteSupportMediaFromPostgres(filename: string): Promise<void> {
  if (!isSqlConfigured || !filename) return;
  try {
    const pool = createPool();
    await pool.query(`DELETE FROM support_media_files WHERE filename = $1`, [filename]);
  } catch (err: any) {
    console.warn('[PostgreSQL Support] Media delete warning:', err?.message || err);
  }
}

/**
 * Bidirectional sync between permanent PostgreSQL (DATABASE_URL) and local SQLite
 * on server boot so all Help Support tickets, admin replies, internal notes, and
 * user data snapshots survive Render redeploys permanently.
 */
export async function syncSupportTicketsWithPostgres(): Promise<{
  total: number;
  open: number;
  inReview: number;
  resolved: number;
  closed: number;
}> {
  initSqliteSupportTable();
  const db = getSqliteDb();

  if (isSqlConfigured) {
    try {
      const pool = createPool();
      const pgRes = await pool.query(`SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 1000`);
      const pgIds = new Set<string>();

      const upsertLocalStmt = db.prepare(`
        INSERT INTO support_tickets (
          id, ticket_no, user_id, user_phone, user_nickname,
          category, subject, message, reference_no, attachments_json,
          status, admin_reply, admin_internal_note, collected_data_json,
          created_at, updated_at, resolved_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          ticket_no = excluded.ticket_no,
          user_phone = CASE WHEN excluded.user_phone != '' THEN excluded.user_phone ELSE support_tickets.user_phone END,
          user_nickname = CASE WHEN excluded.user_nickname != '' THEN excluded.user_nickname ELSE support_tickets.user_nickname END,
          category = excluded.category,
          subject = excluded.subject,
          message = excluded.message,
          reference_no = excluded.reference_no,
          attachments_json = excluded.attachments_json,
          status = excluded.status,
          admin_reply = excluded.admin_reply,
          admin_internal_note = excluded.admin_internal_note,
          collected_data_json = CASE WHEN excluded.collected_data_json != '' THEN excluded.collected_data_json ELSE support_tickets.collected_data_json END,
          updated_at = excluded.updated_at,
          resolved_at = excluded.resolved_at
      `);

      for (const row of pgRes.rows) {
        const mapped = mapRowToTicket(row);
        if (!mapped.id) continue;
        pgIds.add(mapped.id);

        const existingLocal = db
          .prepare('SELECT updated_at FROM support_tickets WHERE id = ? LIMIT 1')
          .get(mapped.id) as any;

        const pgUpdated = Number(mapped.updatedAt) || Number(mapped.createdAt) || 0;
        const localUpdated = existingLocal ? Number(existingLocal.updated_at) || 0 : 0;

        if (!existingLocal || pgUpdated >= localUpdated) {
          upsertLocalStmt.run(
            mapped.id,
            mapped.ticketNo,
            mapped.userId,
            mapped.userPhone,
            mapped.userNickname,
            mapped.category,
            mapped.subject,
            mapped.message,
            mapped.referenceNo,
            JSON.stringify(mapped.attachments || []),
            mapped.status,
            mapped.adminReply,
            mapped.adminInternalNote,
            mapped.collectedDataJson,
            mapped.createdAt,
            mapped.updatedAt,
            mapped.resolvedAt
          );
        } else {
          const localFull = getSupportTicketByIdFromSql(mapped.id);
          if (localFull) await syncSupportTicketToPostgres(localFull);
        }
      }

      // Push any local-only SQLite tickets up to PostgreSQL
      for (const localT of listAllSupportTicketsFromSql()) {
        if (!pgIds.has(localT.id)) {
          await syncSupportTicketToPostgres(localT);
        }
      }
    } catch (err: any) {
      console.warn('[PostgreSQL Support] Boot sync note:', err?.message || err);
    }
  }

  const all = listAllSupportTicketsFromSql();
  return {
    total: all.length,
    open: all.filter((t) => t.status === 'OPEN').length,
    inReview: all.filter((t) => t.status === 'IN_REVIEW').length,
    resolved: all.filter((t) => t.status === 'RESOLVED').length,
    closed: all.filter((t) => t.status === 'CLOSED').length,
  };
}

export function createSupportTicketInSql(input: {
  id: string;
  ticketNo: string;
  userId: string;
  userPhone: string;
  userNickname: string;
  category: string;
  subject: string;
  message: string;
  referenceNo?: string;
  attachments: SupportAttachment[];
  collectedDataJson?: string;
}): SupportTicketRecord {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const now = Date.now();
  db.prepare(`
    INSERT INTO support_tickets (
      id, ticket_no, user_id, user_phone, user_nickname,
      category, subject, message, reference_no, attachments_json,
      status, admin_reply, admin_internal_note, collected_data_json,
      created_at, updated_at, resolved_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'OPEN', '', '', ?, ?, ?, 0)
  `).run(
    input.id,
    input.ticketNo,
    input.userId,
    input.userPhone,
    input.userNickname,
    input.category,
    input.subject,
    input.message,
    input.referenceNo || '',
    JSON.stringify(input.attachments || []),
    input.collectedDataJson || '',
    now,
    now
  );
  const row = db.prepare('SELECT * FROM support_tickets WHERE id = ? LIMIT 1').get(input.id);
  const ticket = mapRowToTicket(row);
  void syncSupportTicketToPostgres(ticket);
  return ticket;
}

export function listSupportTicketsForUserFromSql(
  userId?: string,
  phone?: string
): SupportTicketRecord[] {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const cleanId = String(userId || '').trim();
  const cleanPhone = String(phone || '').replace(/\D/g, '').slice(-10);

  let rows: any[] = [];
  if (cleanId && cleanPhone.length === 10) {
    rows = db
      .prepare(
        'SELECT * FROM support_tickets WHERE user_id = ? OR user_phone = ? ORDER BY created_at DESC LIMIT 50'
      )
      .all(cleanId, cleanPhone) as any[];
  } else if (cleanId) {
    rows = db
      .prepare('SELECT * FROM support_tickets WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
      .all(cleanId) as any[];
  } else if (cleanPhone.length === 10) {
    rows = db
      .prepare('SELECT * FROM support_tickets WHERE user_phone = ? ORDER BY created_at DESC LIMIT 50')
      .all(cleanPhone) as any[];
  }
  return rows.map(mapRowToTicket);
}

export function listAllSupportTicketsFromSql(): SupportTicketRecord[] {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const rows = db
    .prepare('SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 300')
    .all() as any[];
  return rows.map(mapRowToTicket);
}

export function getSupportTicketByIdFromSql(id: string): SupportTicketRecord | null {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const cleanId = String(id || '').trim();
  if (!cleanId) return null;
  const row = db
    .prepare('SELECT * FROM support_tickets WHERE id = ? OR ticket_no = ? LIMIT 1')
    .get(cleanId, cleanId);
  return row ? mapRowToTicket(row) : null;
}

export function updateSupportTicketInSql(
  id: string,
  patch: {
    status?: SupportTicketStatus;
    adminReply?: string;
    adminInternalNote?: string;
    collectedDataJson?: string;
  }
): SupportTicketRecord | null {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const existing = getSupportTicketByIdFromSql(id);
  if (!existing) return null;

  const nextStatus = patch.status ? normalizeStatus(patch.status) : existing.status;
  const nextReply = patch.adminReply !== undefined ? String(patch.adminReply).trim() : existing.adminReply;
  const nextInternal =
    patch.adminInternalNote !== undefined
      ? String(patch.adminInternalNote).trim()
      : existing.adminInternalNote;
  const nextCollected =
    patch.collectedDataJson !== undefined ? patch.collectedDataJson : existing.collectedDataJson;
  const now = Date.now();
  const nextResolvedAt =
    nextStatus === 'RESOLVED' || nextStatus === 'CLOSED'
      ? existing.resolvedAt || now
      : 0;

  db.prepare(`
    UPDATE support_tickets
    SET status = ?, admin_reply = ?, admin_internal_note = ?, collected_data_json = ?,
        updated_at = ?, resolved_at = ?
    WHERE id = ?
  `).run(nextStatus, nextReply, nextInternal, nextCollected, now, nextResolvedAt, existing.id);

  const updated = getSupportTicketByIdFromSql(existing.id);
  if (updated) {
    void syncSupportTicketToPostgres(updated);
  }
  return updated;
}

export function deleteSupportTicketInSql(id: string): SupportTicketRecord | null {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const existing = getSupportTicketByIdFromSql(id);
  if (!existing) return null;
  db.prepare('DELETE FROM support_tickets WHERE id = ?').run(existing.id);
  void deleteSupportTicketFromPostgres(existing.id);
  return existing;
}
