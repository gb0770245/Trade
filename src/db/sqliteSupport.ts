import { getSqliteDb } from './sqliteOrders.ts';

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
  return mapRowToTicket(row);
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

  return getSupportTicketByIdFromSql(existing.id);
}

export function deleteSupportTicketInSql(id: string): SupportTicketRecord | null {
  initSqliteSupportTable();
  const db = getSqliteDb();
  const existing = getSupportTicketByIdFromSql(id);
  if (!existing) return null;
  db.prepare('DELETE FROM support_tickets WHERE id = ?').run(existing.id);
  return existing;
}
