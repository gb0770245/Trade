import { getSqliteDb } from './sqliteOrders.ts';

export interface NoticeAttachmentRecord {
  id: string;
  type: 'image' | 'video';
  url: string;
  mimeType?: string;
  fileName?: string;
  sizeBytes?: number;
}

export interface SqliteNoticeRecord {
  id: string;
  title: string;
  content: string;
  tag: string;
  date: string;
  createdAt: string;
  isImportant: boolean;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  attachments: NoticeAttachmentRecord[];
}

let noticesTableReady = false;

export function initSqliteNoticesTable(): void {
  if (noticesTableReady) return;
  const db = getSqliteDb();
  db.exec(`
    CREATE TABLE IF NOT EXISTS platform_notices (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      content TEXT NOT NULL DEFAULT '',
      tag TEXT NOT NULL DEFAULT 'Official',
      date TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      created_at_ms INTEGER NOT NULL DEFAULT 0,
      is_important INTEGER NOT NULL DEFAULT 0,
      media_url TEXT DEFAULT '',
      media_type TEXT DEFAULT '',
      attachments_json TEXT NOT NULL DEFAULT '[]'
    );
    CREATE INDEX IF NOT EXISTS idx_platform_notices_created ON platform_notices(created_at_ms DESC);
  `);
  noticesTableReady = true;
}

function sanitizeAttachments(raw: unknown): NoticeAttachmentRecord[] {
  if (!Array.isArray(raw)) return [];
  const out: NoticeAttachmentRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const url = String(obj.url || '').trim();
    if (!url) continue;
    // Allow local uploaded notice media URLs or http(s) URLs only (never javascript: or data:)
    if (!url.startsWith('/api/notices/media/') && !/^https?:\/\//i.test(url)) continue;
    const type: 'image' | 'video' =
      obj.type === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(url) ? 'video' : 'image';
    out.push({
      id: String(obj.id || `nm-${out.length + 1}`).slice(0, 64),
      type,
      url: url.slice(0, 1000),
      mimeType: obj.mimeType ? String(obj.mimeType).slice(0, 80) : undefined,
      fileName: obj.fileName ? String(obj.fileName).slice(0, 120) : undefined,
      sizeBytes: Number.isFinite(Number(obj.sizeBytes)) ? Number(obj.sizeBytes) : undefined,
    });
    if (out.length >= 5) break;
  }
  return out;
}

function parseAttachmentsJson(raw: string): NoticeAttachmentRecord[] {
  try {
    return sanitizeAttachments(JSON.parse(raw || '[]'));
  } catch {
    return [];
  }
}

function rowToRecord(row: any): SqliteNoticeRecord {
  const attachments = parseAttachmentsJson(row.attachments_json);
  const mediaUrl = String(row.media_url || '').trim() || attachments[0]?.url || undefined;
  const mediaType =
    row.media_type === 'video' || row.media_type === 'image'
      ? row.media_type
      : attachments[0]?.type;

  return {
    id: String(row.id),
    title: String(row.title || ''),
    content: String(row.content || ''),
    tag: String(row.tag || 'Official'),
    date: String(row.date || row.created_at || ''),
    createdAt: String(row.created_at || ''),
    isImportant: Boolean(row.is_important),
    ...(mediaUrl ? { mediaUrl } : {}),
    ...(mediaType ? { mediaType } : {}),
    attachments,
  };
}

export function getAllNoticesFromSql(): SqliteNoticeRecord[] {
  initSqliteNoticesTable();
  const db = getSqliteDb();
  const rows = db
    .prepare(
      `SELECT id, title, content, tag, date, created_at, created_at_ms, is_important, media_url, media_type, attachments_json
       FROM platform_notices
       ORDER BY created_at_ms DESC`
    )
    .all();
  return rows.map(rowToRecord);
}

export function getNoticeByIdFromSql(id: string): SqliteNoticeRecord | null {
  initSqliteNoticesTable();
  const db = getSqliteDb();
  const row = db
    .prepare(
      `SELECT id, title, content, tag, date, created_at, created_at_ms, is_important, media_url, media_type, attachments_json
       FROM platform_notices WHERE id = ?`
    )
    .get(String(id || '').trim());
  return row ? rowToRecord(row) : null;
}

export function upsertNoticeInSql(input: Record<string, any>): SqliteNoticeRecord {
  initSqliteNoticesTable();
  const db = getSqliteDb();

  const id = String(input.id || `notice-${Date.now()}`).trim().slice(0, 80);
  const title = String(input.title || '').trim().slice(0, 300);
  const content = String(input.content || '').trim().slice(0, 4000);
  const tag = String(input.tag || input.type || 'Official').trim().slice(0, 60) || 'Official';
  const isImportant = Boolean(input.isImportant || Number(input.priority || 0) > 0);

  let createdAtMs = Date.now();
  if (input.createdAt) {
    const parsed =
      typeof input.createdAt === 'number'
        ? input.createdAt
        : Date.parse(String(input.createdAt));
    if (Number.isFinite(parsed) && parsed > 1600000000000) {
      createdAtMs = parsed;
    }
  }
  const createdAt = new Date(createdAtMs).toISOString();
  const date = createdAt;

  let attachments = sanitizeAttachments(input.attachments);
  if (attachments.length === 0 && typeof input.mediaUrl === 'string' && input.mediaUrl.trim()) {
    const fallbackUrl = input.mediaUrl.trim();
    if (fallbackUrl.startsWith('/api/notices/media/') || /^https?:\/\//i.test(fallbackUrl)) {
      const mType: 'image' | 'video' =
        input.mediaType === 'video' || /\.(mp4|webm|mov)(\?.*)?$/i.test(fallbackUrl)
          ? 'video'
          : 'image';
      attachments = [{ id: `nm-1`, type: mType, url: fallbackUrl }];
    }
  }

  const primaryMediaUrl = attachments[0]?.url || '';
  const primaryMediaType = attachments[0]?.type || '';

  db.prepare(
    `INSERT INTO platform_notices (id, title, content, tag, date, created_at, created_at_ms, is_important, media_url, media_type, attachments_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       title = excluded.title,
       content = excluded.content,
       tag = excluded.tag,
       date = excluded.date,
       created_at = excluded.created_at,
       created_at_ms = excluded.created_at_ms,
       is_important = excluded.is_important,
       media_url = excluded.media_url,
       media_type = excluded.media_type,
       attachments_json = excluded.attachments_json`
  ).run(
    id,
    title,
    content,
    tag,
    date,
    createdAt,
    createdAtMs,
    isImportant ? 1 : 0,
    primaryMediaUrl,
    primaryMediaType,
    JSON.stringify(attachments)
  );

  return {
    id,
    title,
    content,
    tag,
    date,
    createdAt,
    isImportant,
    ...(primaryMediaUrl ? { mediaUrl: primaryMediaUrl } : {}),
    ...(primaryMediaType ? { mediaType: primaryMediaType as 'image' | 'video' } : {}),
    attachments,
  };
}

export function deleteNoticeFromSql(id: string): boolean {
  initSqliteNoticesTable();
  const db = getSqliteDb();
  const res = db.prepare(`DELETE FROM platform_notices WHERE id = ?`).run(String(id || '').trim());
  return res.changes > 0;
}
